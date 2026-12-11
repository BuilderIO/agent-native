import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";

const statements = vi.hoisted(() => [] as string[]);

vi.mock("../db/request-telemetry.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../db/request-telemetry.js")>();
  return {
    ...actual,
    recordDatabaseQueryResult: (sql: string, rowsReturned: number) => {
      statements.push(sql);
      actual.recordDatabaseQueryResult(sql, rowsReturned);
    },
  };
});

const { closeDbExec, getDbExec } = await import("../db/client.js");
const {
  SHARED_OWNER,
  WORKSPACE_OWNER,
  resourceGetByPath,
  resourceList,
  withResourceReadSnapshot,
} = await import("./store.js");

const PERSONAL = "owner@example.test";
const OWNERS = [PERSONAL, SHARED_OWNER, WORKSPACE_OWNER];
const CONTENT_PATHS = ["AGENTS.md", "LEARNINGS.md"];
const PREFIXES = [undefined, "instructions/", "skills/", "trash/skills/"];

let nextId = 0;
async function seed(owner: string, path: string, visibility = "workspace") {
  nextId += 1;
  await getDbExec().execute({
    sql: `INSERT INTO resources (id, path, owner, content, mime_type, size, created_at, updated_at, created_by, visibility)
          VALUES (?, ?, ?, ?, 'text/markdown', ?, ?, ?, 'user', ?)
          ON CONFLICT (path, owner) DO NOTHING`,
    args: [
      `resource-${nextId}`,
      path,
      owner,
      `${owner} ${path}`,
      path.length,
      nextId,
      nextId,
      visibility,
    ],
  });
}

beforeAll(async () => {
  vi.stubEnv("NODE_ENV", "test");
  vi.stubEnv("DATABASE_URL", "pglite:memory://");
  await resourceList(PERSONAL);
  for (const owner of OWNERS) {
    await seed(owner, "AGENTS.md");
    await seed(owner, "LEARNINGS.md");
    await seed(owner, "instructions/a.md");
    await seed(owner, "instructions/b.md");
    await seed(owner, "skills/review/SKILL.md");
    await seed(owner, "trash/skills/old/SKILL.md");
    await seed(owner, "docs/reference.md");
    await seed(owner, "scratch/note.md", "agent_scratch");
  }
  await seed("someone-else@example.test", "AGENTS.md");
});

afterAll(async () => {
  await closeDbExec();
  vi.unstubAllEnvs();
});

beforeEach(() => {
  statements.length = 0;
});

const resourceStatements = () =>
  statements.filter((sql) => /\bresources\b/.test(sql));

it("lists every owner and prefix the same inside the snapshot, without querying", async () => {
  const cases = OWNERS.flatMap((owner) =>
    PREFIXES.flatMap((prefix) =>
      [false, true].map((includeAgentScratch) => ({
        owner,
        prefix,
        includeAgentScratch,
      })),
    ),
  );
  const direct = [];
  for (const { owner, prefix, includeAgentScratch } of cases) {
    direct.push(await resourceList(owner, prefix, { includeAgentScratch }));
  }

  const viaSnapshot = await withResourceReadSnapshot(
    OWNERS,
    CONTENT_PATHS,
    async () => {
      statements.length = 0;
      const listed = [];
      for (const { owner, prefix, includeAgentScratch } of cases) {
        listed.push(await resourceList(owner, prefix, { includeAgentScratch }));
      }
      expect(resourceStatements()).toEqual([]);
      return listed;
    },
  );

  expect(viaSnapshot).toEqual(direct);
  expect(
    direct.flat().some((meta) => meta.visibility === "agent_scratch"),
  ).toBe(true);
});

it("reads the snapshot's content paths by path the same, without querying", async () => {
  const direct = [];
  for (const owner of OWNERS) {
    for (const path of CONTENT_PATHS) {
      direct.push(await resourceGetByPath(owner, path));
    }
  }

  const viaSnapshot = await withResourceReadSnapshot(
    OWNERS,
    CONTENT_PATHS,
    async () => {
      statements.length = 0;
      const read = [];
      for (const owner of OWNERS) {
        for (const path of CONTENT_PATHS) {
          read.push(await resourceGetByPath(owner, path));
        }
      }
      expect(resourceStatements()).toEqual([]);
      return read;
    },
  );

  expect(viaSnapshot).toEqual(direct);
  expect(direct.every((resource) => resource?.content)).toBe(true);
});

it("goes to the database for owners and paths the snapshot does not hold", async () => {
  await withResourceReadSnapshot([PERSONAL], CONTENT_PATHS, async () => {
    statements.length = 0;
    const other = await resourceGetByPath(
      "someone-else@example.test",
      "AGENTS.md",
    );
    const uncovered = await resourceGetByPath(PERSONAL, "docs/reference.md");

    expect(other?.content).toBe("someone-else@example.test AGENTS.md");
    expect(uncovered?.content).toBe(`${PERSONAL} docs/reference.md`);
    expect(resourceStatements()).toHaveLength(2);
  });
});
