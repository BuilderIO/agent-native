import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { createTestPglite } from "../a2a/test-pglite.js";
import type { DbExec } from "../db/client.js";

const emitResourceChange = vi.hoisted(() => vi.fn());
const emitResourceDelete = vi.hoisted(() => vi.fn());

vi.mock("./emitter.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./emitter.js")>()),
  emitResourceChange,
  emitResourceDelete,
}));

vi.mock("../db/client.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../db/client.js")>()),
  getEnclosingTransactionDbExec: () => undefined,
  getDbExec: () => sharedClient,
  isProductionServerlessFunctionRuntime: () => false,
  retryOnDdlRace: <T>(fn: () => Promise<T>) => fn(),
}));

const session = vi.hoisted(() => ({
  email: "erin@example.test",
  orgId: null as string | null,
}));

vi.mock("../server/auth.js", () => ({
  getSession: async () => ({ email: session.email }),
}));

vi.mock("../org/context.js", () => ({
  getOrgContext: async () => ({
    email: session.email,
    orgId: session.orgId,
    orgName: null,
    role: session.orgId ? "owner" : null,
  }),
}));

vi.mock("../org/orgless-access.js", () => ({
  canManageDeploymentWithoutOrg: () => true,
}));

interface FakeEvent {
  id: string;
  query?: Record<string, string>;
  body?: Record<string, unknown>;
  context: Record<string, unknown>;
}

let status = 200;

vi.mock("h3", async (importOriginal) => ({
  ...(await importOriginal<typeof import("h3")>()),
  getQuery: (event: FakeEvent) => event.query ?? {},
  getRouterParam: (event: FakeEvent) => event.id,
  readBody: async (event: FakeEvent) => event.body ?? {},
  setResponseStatus: (_event: unknown, code: number) => {
    status = code;
  },
}));

let pglite: Awaited<ReturnType<typeof createTestPglite>>;
let sharedClient: DbExec = {
  async execute() {
    return { rows: [], rowsAffected: 0 };
  },
};

beforeAll(async () => {
  pglite = await createTestPglite({ reuseEmptyBootstrap: true });
  sharedClient = {
    async execute(input) {
      if (typeof input === "string") {
        await pglite.exec(input);
        return { rows: [], rowsAffected: 0 };
      }
      const result = await pglite.query(input.sql, [...(input.args ?? [])]);
      return { rows: result.rows, rowsAffected: result.affectedRows ?? 0 };
    },
    transaction: pglite.transaction,
  };
  const { ensureResourceStoreReady } = await import("./store.js");
  await ensureResourceStoreReady();
});

afterAll(async () => {
  await pglite.close();
});

const OWNER = session.email;

const legacyOf = (scopeId: string) => ({
  source: "workspace-files",
  scope: "org",
  scopeId,
});

beforeEach(async () => {
  session.orgId = null;
  status = 200;
  await pglite.exec(`DELETE FROM resources`);
});

async function put(owner: string, path: string, metadata?: object) {
  const { resourcePut } = await import("./store.js");
  return resourcePut(
    owner,
    path,
    `content of ${path}`,
    "text/markdown",
    metadata ? { metadata: { ...metadata } } : undefined,
  );
}

async function paths(owner = OWNER) {
  const result = await pglite.query(
    `SELECT path FROM resources WHERE owner = $1 ORDER BY path`,
    [owner],
  );
  return result.rows.map((row) => (row as { path: string }).path);
}

async function remove(id: string, query: Record<string, string>) {
  const { handleDeleteResource } = await import("./handlers.js");
  status = 200;
  emitResourceChange.mockClear();
  emitResourceDelete.mockClear();
  return handleDeleteResource({ id, query, context: {} } as FakeEvent);
}

async function restore(id: string) {
  const { handleUpdateResource } = await import("./handlers.js");
  status = 200;
  return handleUpdateResource({
    id,
    body: { restoreSkill: true },
    context: {},
  } as FakeEvent);
}

async function seedArtSkill(owner = OWNER, metadata?: object) {
  const skill = await put(owner, "skills/art/SKILL.md", metadata);
  await put(owner, "skills/art/LICENSE.txt", metadata);
  await put(owner, "skills/art/templates/viewer.html", metadata);
  return skill;
}

describe("removing a skill", () => {
  it("deletes every file in the skill's folder and nothing else", async () => {
    const skill = await seedArtSkill();
    await put(OWNER, "skills/art-history/SKILL.md");
    await put(OWNER, "skills/art.md");
    await put("other@example.test", "skills/art/notes.md");

    await expect(remove(skill.id, { skillFolder: "true" })).resolves.toEqual({
      ok: true,
    });

    expect(await paths()).toEqual([
      "skills/art-history/SKILL.md",
      "skills/art.md",
    ]);
    expect(await paths("other@example.test")).toEqual(["skills/art/notes.md"]);
    expect(
      emitResourceDelete.mock.calls.map(([, path]) => String(path)).sort(),
    ).toEqual([
      "skills/art/LICENSE.txt",
      "skills/art/SKILL.md",
      "skills/art/templates/viewer.html",
    ]);
  });

  it("keeps a skill nested in the folder", async () => {
    const skill = await seedArtSkill();
    await put(OWNER, "skills/art/ink/SKILL.md");
    await put(OWNER, "skills/art/ink/brushes.md");

    await remove(skill.id, { skillFolder: "true" });

    expect(await paths()).toEqual([
      "skills/art/ink/SKILL.md",
      "skills/art/ink/brushes.md",
    ]);
  });

  it("deletes one file when the request is for that file only", async () => {
    const skill = await seedArtSkill();

    await remove(skill.id, {});

    expect(await paths()).toEqual([
      "skills/art/LICENSE.txt",
      "skills/art/templates/viewer.html",
    ]);
  });

  it("deletes only the file when it isn't a skill's SKILL.md", async () => {
    await seedArtSkill();
    const flat = await put(OWNER, "skills/review.md");
    await put(OWNER, "skills/research.md");
    const { resourceGetByPath } = await import("./store.js");
    const license = await resourceGetByPath(OWNER, "skills/art/LICENSE.txt");
    if (!license) throw new Error("LICENSE.txt was not seeded");

    await remove(flat.id, { skillFolder: "true" });
    await remove(license.id, { skillFolder: "true" });

    expect(await paths()).toEqual([
      "skills/art/SKILL.md",
      "skills/art/templates/viewer.html",
      "skills/research.md",
    ]);
  });

  it("deletes nothing when the skill changed after it was read", async () => {
    const skill = await seedArtSkill();
    await put(OWNER, "skills/art/SKILL.md", { edited: true });
    const { resourceDeleteSkillIfCurrent } = await import("./store.js");

    await expect(resourceDeleteSkillIfCurrent(skill)).resolves.toBe(false);
    expect(await paths()).toHaveLength(3);
  });

  it("leaves another organization's shared files from before organizations", async () => {
    const { SHARED_OWNER, resourceDeleteSkillIfCurrent } =
      await import("./store.js");
    const skill = await put(
      SHARED_OWNER,
      "skills/art/SKILL.md",
      legacyOf("org-1"),
    );
    await put(SHARED_OWNER, "skills/art/ours.md", legacyOf("org-1"));
    await put(SHARED_OWNER, "skills/art/theirs.md", legacyOf("org-2"));
    await put(SHARED_OWNER, "skills/art/everyone.md");

    await expect(
      resourceDeleteSkillIfCurrent(skill, { orgId: "org-1" }),
    ).resolves.toBe(true);

    expect(await paths(SHARED_OWNER)).toEqual([
      "skills/art/everyone.md",
      "skills/art/theirs.md",
    ]);
  });
});

describe("removing an organization's skill", () => {
  async function seedWithLegacyCopy() {
    const { SHARED_OWNER, organizationResourceOwner } =
      await import("./store.js");
    session.orgId = "org-1";
    const orgOwner = organizationResourceOwner("org-1");
    const skill = await seedArtSkill(orgOwner);
    await put(SHARED_OWNER, "skills/art/SKILL.md", legacyOf("org-1"));
    await put(SHARED_OWNER, "skills/art/old.md", legacyOf("org-1"));
    return { skill, orgOwner, SHARED_OWNER };
  }

  it("deletes the older shared copy with its files", async () => {
    const { skill, orgOwner, SHARED_OWNER } = await seedWithLegacyCopy();

    await remove(skill.id, { skillFolder: "true" });

    expect(await paths(orgOwner)).toEqual([]);
    expect(await paths(SHARED_OWNER)).toEqual([]);
  });

  it("keeps the older copy's other files when the skill goes to Trash", async () => {
    const { skill, orgOwner, SHARED_OWNER } = await seedWithLegacyCopy();

    await remove(skill.id, { trashSkill: "true" });

    expect(await paths(orgOwner)).toHaveLength(3);
    expect(await paths(SHARED_OWNER)).toEqual(["skills/art/old.md"]);
  });

  it("refuses to restore an app default for an organization", async () => {
    const { SHARED_OWNER } = await import("./store.js");
    const skill = await seedArtSkill(SHARED_OWNER);
    await remove(skill.id, { trashSkill: "true" });
    const trashed = await paths(SHARED_OWNER);
    expect(trashed).toHaveLength(3);

    session.orgId = "org-1";
    await restore(skill.id);

    expect(status).toBe(403);
    expect(await paths(SHARED_OWNER)).toEqual(trashed);
  });
});

describe("moving a skill to Trash", () => {
  it("moves the whole folder and restores it with every file", async () => {
    const skill = await seedArtSkill();
    const before = await paths();

    await expect(remove(skill.id, { trashSkill: "true" })).resolves.toEqual({
      ok: true,
    });
    expect(await paths()).toEqual(
      before.map((path) => `trash/skills/${skill.id}/${path}`),
    );
    expect(emitResourceChange).toHaveBeenCalledTimes(3);

    await restore(skill.id);
    expect(status).toBe(200);
    expect(await paths()).toEqual(before);
  });

  it("moves a skill kept as one file by itself", async () => {
    const flat = await put(OWNER, "skills/review.md");
    await put(OWNER, "skills/research.md");

    await remove(flat.id, { trashSkill: "true" });

    expect(await paths()).toEqual([
      "skills/research.md",
      `trash/skills/${flat.id}/skills/review.md`,
    ]);
  });

  it("moves nothing when the skill changed after it was read", async () => {
    const skill = await seedArtSkill();
    await put(OWNER, skill.path, { edited: true });
    const before = await paths();
    const { resourceMoveSkillIfCurrent } = await import("./store.js");

    await expect(
      resourceMoveSkillIfCurrent(
        skill,
        `trash/skills/${skill.id}/${skill.path}`,
      ),
    ).resolves.toBeNull();
    expect(await paths()).toEqual(before);
  });

  it("moves files in a folder whose name has an emoji", async () => {
    const skill = await put(OWNER, "skills/🎨 art/SKILL.md");
    await put(OWNER, "skills/🎨 art/palette.md");

    await remove(skill.id, { trashSkill: "true" });

    expect(await paths()).toEqual([
      `trash/skills/${skill.id}/skills/🎨 art/SKILL.md`,
      `trash/skills/${skill.id}/skills/🎨 art/palette.md`,
    ]);
  });

  it("leaves the skill in Trash when one of its paths is taken", async () => {
    const skill = await seedArtSkill();
    await remove(skill.id, { trashSkill: "true" });
    const trashed = await paths();
    await put(OWNER, "skills/art/LICENSE.txt");

    await restore(skill.id);

    expect(status).toBe(409);
    expect(await paths()).toEqual(["skills/art/LICENSE.txt", ...trashed]);
  });

  it("puts everything back when a file takes a path partway through", async () => {
    const skill = await seedArtSkill();
    const before = await paths();
    const { transaction } = sharedClient;
    if (!transaction) throw new Error("The test database has no transactions");
    const taken = `trash/skills/${skill.id}/skills/art/LICENSE.txt`;
    sharedClient.transaction = (run) =>
      transaction((tx) =>
        run({
          ...tx,
          execute: async (input) => {
            const text = typeof input === "string" ? input : input.sql;
            if (text.includes("substr(path")) {
              await tx.execute({
                sql: `UPDATE resources SET path = ? WHERE owner = ? AND path = ?`,
                args: [taken, OWNER, "notes.md"],
              });
            }
            return tx.execute(input);
          },
        }),
      );
    await put(OWNER, "notes.md");
    try {
      await remove(skill.id, { trashSkill: "true" });
    } finally {
      sharedClient.transaction = transaction;
    }

    expect(status).toBe(409);
    expect(await paths()).toEqual(["notes.md", ...before]);
  });

  it("restores only what it moved when another skill sits in its Trash folder", async () => {
    const skill = await seedArtSkill();
    const before = await paths();
    await remove(skill.id, { trashSkill: "true" });
    const trash = `trash/skills/${skill.id}/skills/art/ink`;
    await put(OWNER, `${trash}/SKILL.md`);
    await put(OWNER, `${trash}/brushes.md`);

    await restore(skill.id);

    expect(await paths()).toEqual([
      ...before,
      `${trash}/SKILL.md`,
      `${trash}/brushes.md`,
    ]);
  });

  it("frees the folder name for adding the skill again", async () => {
    const skill = await seedArtSkill();
    await remove(skill.id, { trashSkill: "true" });
    const { resourceList } = await import("./store.js");

    expect(await resourceList(OWNER, "skills/art/")).toEqual([]);
  });
});
