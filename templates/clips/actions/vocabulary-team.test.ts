import { readOrgMemberRole } from "@agent-native/core/server";
import { runWithRequestContext } from "@agent-native/core/server/request-context";
import { PGlite } from "@electric-sql/pglite";
import { sql, type SQLWrapper } from "drizzle-orm";
import { getTableConfig } from "drizzle-orm/pg-core";
import { drizzle } from "drizzle-orm/pglite";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import * as schema from "../server/db/schema.js";

type Role = "owner" | "admin" | "member";

const members: Partial<Record<string, { orgId: string; role: Role }>> = {
  "admin@acme.test": { orgId: "org-acme", role: "admin" },
  "owner@acme.test": { orgId: "org-acme", role: "owner" },
  "zoe@acme.test": { orgId: "org-acme", role: "member" },
  "outsider@other.test": { orgId: "org-other", role: "admin" },
};

vi.mock("@agent-native/core/server", () => ({
  readOrgMemberRole: vi.fn(async (orgId: string, email: string) => {
    const member = members[email];
    return member?.orgId === orgId ? member.role : null;
  }),
}));

let counter = 0;
vi.mock("../server/db/index.js", async () => ({
  getDb: () => db,
  schema: await import("../server/db/schema.js"),
}));
vi.mock("../server/lib/recordings.js", () => ({
  nanoid: () => `n${++counter}`,
  ownerEmailMatches: (column: SQLWrapper, email: string) =>
    sql`lower(${column}) = ${email.trim().toLowerCase()}`,
}));

import { teamVocabularyMigration } from "../server/lib/vocabulary-schema.js";
import { MAX_TEAM_VOCABULARY } from "../server/lib/vocabulary.js";
import addTerm from "./add-vocabulary-term.js";
import importTeam from "./import-team-vocabulary.js";
import listVocabulary from "./list-vocabulary.js";
import removeTerm from "./remove-vocabulary-term.js";

const client = new PGlite();
const db = drizzle(client, { schema });

function as<T>(email: string, fn: () => Promise<T>): Promise<T> {
  return runWithRequestContext(
    { userEmail: email, orgId: members[email]?.orgId },
    fn,
  ) as Promise<T>;
}

type Listed = {
  vocabulary: Array<{
    id: string;
    term: string;
    replacement: string;
    scope: string;
  }>;
  team: Array<{ id: string; term: string }>;
  canManageTeam: boolean;
};
const list = (email: string, limit = 500) =>
  as(email, () => listVocabulary.run({ limit }) as Promise<Listed>);
const add = (
  email: string,
  args: {
    term: string;
    replacement: string;
    scope?: "personal" | "team";
    recordUse?: boolean;
  },
) =>
  as(
    email,
    () => addTerm.run(addTerm.schema.parse(args)) as Promise<{ id: string }>,
  );

describe("team vocabulary", () => {
  beforeAll(async () => {
    for (const table of [schema.vocabulary, schema.vocabularyShares]) {
      const config = getTableConfig(table);
      const quote = (value: string) => `"${value.replaceAll('"', '""')}"`;
      await client.exec(
        `create table ${quote(config.name)} (${config.columns.map((column) => `${quote(column.name)} ${column.getSQLType()}`).join(", ")})`,
      );
    }
  });
  let keptAfterMigration: Array<{ id: string; replacement: string }> = [];
  beforeAll(async () => {
    const row = (
      id: string,
      term: string,
      replacement: string,
      updatedAt: string,
    ) => ({
      id,
      term,
      replacement,
      confidence: 1,
      usesCount: 1,
      createdAt: updatedAt,
      updatedAt,
      ownerEmail: "admin@acme.test",
      orgId: "org-acme",
      visibility: "org" as const,
    });
    await db.insert(schema.vocabulary).values([
      row("old", "Zoe", "Zoe", "2026-11-11T10:00:00.000Z"),
      row("new", "zoe", "Zoë", "2026-11-11T11:00:00.000Z"),
      {
        ...row("other-org", "Zoe", "Zoe", "2026-11-11T09:00:00.000Z"),
        orgId: "org-other",
      },
    ]);
    await client.exec(teamVocabularyMigration.sql);
    keptAfterMigration = (await db.select().from(schema.vocabulary)).map(
      (r) => ({
        id: r.id,
        replacement: r.replacement,
      }),
    );
  });
  beforeEach(async () => {
    await db.delete(schema.vocabulary);
  });
  afterAll(async () => {
    await client.close();
  });

  it("requires approval and marks team imports as overwrites", () => {
    expect(importTeam).toMatchObject({
      needsApproval: true,
      mcpAnnotations: {
        readOnlyHint: false,
        destructiveHint: true,
        openWorldHint: false,
      },
    });
  });

  it("writes a personal word by default that nobody else sees", async () => {
    await add("zoe@acme.test", { term: "Malu", replacement: "Ines" });
    const [stored] = await db.select().from(schema.vocabulary);
    expect(stored).toMatchObject({ visibility: "private", orgId: null });

    expect((await list("zoe@acme.test")).vocabulary).toMatchObject([
      { term: "Malu", scope: "personal" },
    ]);
    expect((await list("admin@acme.test")).vocabulary).toEqual([]);
  });

  it("counts a personal import once even when a lost response prompts a retry", async () => {
    const email = "zoe@acme.test";
    const entry = {
      term: "blue bird",
      replacement: "Bluebird",
      recordUse: false,
    };
    await Promise.all([add(email, entry), add(email, entry)]);
    await add(email, entry);
    expect(await db.select().from(schema.vocabulary)).toMatchObject([
      { usesCount: 1 },
    ]);
    await add(email, { ...entry, recordUse: true });
    expect(await db.select().from(schema.vocabulary)).toMatchObject([
      { usesCount: 2 },
    ]);
  });

  it("shares a team word with every member of the same organization only", async () => {
    await add("admin@acme.test", {
      term: "Zoe",
      replacement: "Zoë",
      scope: "team",
    });
    const [stored] = await db.select().from(schema.vocabulary);
    expect(stored).toMatchObject({ visibility: "org", orgId: "org-acme" });

    const zoe = await list("zoe@acme.test");
    expect(zoe.vocabulary).toMatchObject([
      { term: "Zoe", replacement: "Zoë", scope: "team" },
    ]);
    expect(zoe.team).toHaveLength(1);
    expect(zoe.canManageTeam).toBe(false);
    expect((await list("owner@acme.test")).canManageTeam).toBe(true);

    const outsider = await list("outsider@other.test");
    expect(outsider.vocabulary).toEqual([]);
    expect(outsider.team).toEqual([]);
  });

  it("surfaces a failed membership read instead of reporting read-only access", async () => {
    vi.mocked(readOrgMemberRole).mockRejectedValueOnce(
      new Error("Role lookup failed"),
    );
    await expect(list("admin@acme.test")).rejects.toThrow("Role lookup failed");
    vi.mocked(readOrgMemberRole).mockRejectedValueOnce(
      new Error("Role lookup failed"),
    );
    await expect(
      add("admin@acme.test", {
        term: "Zoe",
        replacement: "Zoë",
        scope: "team",
      }),
    ).rejects.toThrow("Role lookup failed");
  });

  it("refuses team words from a plain member", async () => {
    await expect(
      add("zoe@acme.test", {
        term: "Linnea",
        replacement: "Linnea",
        scope: "team",
      }),
    ).rejects.toMatchObject({ statusCode: 403 });
    expect(await db.select().from(schema.vocabulary)).toEqual([]);
  });

  it("lets a personal word win over the team word with the same term", async () => {
    await add("admin@acme.test", {
      term: "Omar",
      replacement: "Omar",
      scope: "team",
    });
    await add("zoe@acme.test", { term: "omar", replacement: "Omer" });

    const zoe = await list("zoe@acme.test");
    expect(zoe.vocabulary).toMatchObject([
      { term: "omar", replacement: "Omer", scope: "personal" },
    ]);
    expect(zoe.team).toMatchObject([{ term: "Omar" }]);
    expect((await list("owner@acme.test")).vocabulary).toMatchObject([
      { term: "Omar", scope: "team" },
    ]);
  });

  it("returns the personal correction beyond the first page without dropping the frequent term", async () => {
    await add("admin@acme.test", {
      term: "Omar",
      replacement: "Omar",
      scope: "team",
    });
    await add("zoe@acme.test", { term: "omar", replacement: "Omer" });
    for (let i = 0; i < 2; i++)
      await add("zoe@acme.test", { term: "often", replacement: "Often" });
    const first = await list("zoe@acme.test", 1);
    expect(first.vocabulary).toMatchObject([
      { term: "often", scope: "personal" },
      { term: "omar", replacement: "Omer", scope: "personal" },
    ]);
    expect(first.team).toMatchObject([{ term: "Omar" }]);
  });

  it("keeps an admin's personal and team word with the same term apart", async () => {
    await add("admin@acme.test", {
      term: "Priya",
      replacement: "Priya",
      scope: "team",
    });
    await add("admin@acme.test", { term: "Priya", replacement: "Pria" });
    const rows = await db.select().from(schema.vocabulary);
    expect(rows.map((row) => [row.visibility, row.replacement]).sort()).toEqual(
      [
        ["org", "Priya"],
        ["private", "Pria"],
      ],
    );
  });

  it("only lets org admins remove team words", async () => {
    const { id } = await add("admin@acme.test", {
      term: "Zoe",
      replacement: "Zoë",
      scope: "team",
    });
    await expect(
      as("zoe@acme.test", () => removeTerm.run({ id })),
    ).rejects.toMatchObject({ statusCode: 403 });
    await expect(
      as("outsider@other.test", () => removeTerm.run({ id })),
    ).rejects.toMatchObject({ statusCode: 404 });
    await as("owner@acme.test", () => removeTerm.run({ id }));
    expect(await db.select().from(schema.vocabulary)).toEqual([]);
  });

  it("matches Greek final sigma across a single add, bulk update and personal override", async () => {
    await add("admin@acme.test", {
      term: "ΚΟΣ",
      replacement: "original",
      scope: "team",
    });
    await expect(
      as("owner@acme.test", () =>
        importTeam.run({ entries: [{ term: "κος", replacement: "updated" }] }),
      ),
    ).resolves.toMatchObject({ created: 0, updated: 1 });
    await add("zoe@acme.test", { term: "κοσ", replacement: "personal" });
    expect((await list("zoe@acme.test")).vocabulary).toMatchObject([
      { replacement: "personal" },
    ]);
  });

  it("bulk-imports team words and updates ones that exist", async () => {
    await add("admin@acme.test", {
      term: "Zoe",
      replacement: "Zoe",
      scope: "team",
    });
    const result = await as("admin@acme.test", () =>
      importTeam.run({
        entries: [
          { term: "zoe", replacement: "Zoë" },
          { term: "Ines" },
          { term: "Linnea" },
        ],
      }),
    );
    expect(result).toMatchObject({ created: 2, updated: 1, skipped: 0 });
    expect(
      await as("admin@acme.test", () =>
        importTeam.run({
          entries: [
            { term: "zoe", replacement: "Zoë" },
            { term: "Ines" },
            { term: "Linnea" },
          ],
        }),
      ),
    ).toMatchObject({ created: 0, updated: 0, unchanged: 3 });
    const zoe = await list("zoe@acme.test");
    expect(
      zoe.vocabulary.map((entry) => [entry.term, entry.replacement]),
    ).toEqual(
      expect.arrayContaining([
        ["Zoe", "Zoë"],
        ["Ines", "Ines"],
        ["Linnea", "Linnea"],
      ]),
    );
    await expect(
      as("zoe@acme.test", () =>
        importTeam.run({ entries: [{ term: "Nope" }] }),
      ),
    ).rejects.toMatchObject({ statusCode: 403 });
  });

  it("keeps team words in the list however many personal words there are", async () => {
    await add("admin@acme.test", {
      term: "Priya",
      replacement: "Priya",
      scope: "team",
    });
    for (const term of ["one", "two", "three"]) {
      await add("zoe@acme.test", { term, replacement: term.toUpperCase() });
    }
    const zoe = await list("zoe@acme.test", 2);
    expect(
      zoe.vocabulary.filter((entry) => entry.scope === "team"),
    ).toMatchObject([{ term: "Priya" }]);
    expect(zoe.team).toHaveLength(1);
  });

  it("stores one team word when two admins add it at the same time", async () => {
    const results = await Promise.all([
      add("admin@acme.test", {
        term: "Ines",
        replacement: "Ines",
        scope: "team",
      }),
      add("owner@acme.test", {
        term: "ines",
        replacement: "Ines",
        scope: "team",
      }),
      add("owner@acme.test", {
        term: "INES",
        replacement: "Ines",
        scope: "team",
      }),
    ]);
    expect(new Set(results.map((result) => result.id)).size).toBe(1);
    expect(await db.select().from(schema.vocabulary)).toHaveLength(1);
  });

  it("the team-vocabulary-unique-term migration keeps the newest of duplicate team words per organization", () => {
    expect(keptAfterMigration.map((r) => r.id).sort()).toEqual([
      "new",
      "other-org",
    ]);
  });

  it.each(["add", "import"])(
    "grants the last slot to just one simultaneous writer (%s)",
    async (operation) => {
      await client.exec(`INSERT INTO clips_vocabulary
      (id,term,replacement,owner_email,org_id,visibility,uses_count)
      SELECT 'v'||i,'word-'||i,'original','admin@acme.test','org-acme','org',1
      FROM generate_series(1,999) i`);
      const results = await Promise.allSettled([
        add("admin@acme.test", {
          term: "last",
          replacement: "Last",
          scope: "team",
        }),
        operation === "add"
          ? add("owner@acme.test", {
              term: "another",
              replacement: "Another",
              scope: "team",
            })
          : as("owner@acme.test", () =>
              importTeam.run({
                entries: [
                  { term: "word-1", replacement: "updated" },
                  { term: "another" },
                ],
              }),
            ),
      ]);
      expect(results.filter((r) => r.status === "rejected")).toMatchObject([
        { reason: { statusCode: 409 } },
      ]);
      const rows = await db.select().from(schema.vocabulary);
      expect(rows).toHaveLength(1000);
      expect(rows.find((row) => row.term === "word-1")?.replacement).toBe(
        operation === "import" && results[1].status === "fulfilled"
          ? "updated"
          : "original",
      );
    },
  );

  it("refuses team words past the organization's limit", async () => {
    const entries = (from: number, count: number) =>
      Array.from({ length: count }, (_, i) => ({ term: `word-${from + i}` }));
    const exported = entries(0, MAX_TEAM_VOCABULARY);
    const half = MAX_TEAM_VOCABULARY / 2;
    await as("admin@acme.test", () =>
      importTeam.run({ entries: entries(0, half) }),
    );
    await as("admin@acme.test", () =>
      importTeam.run({ entries: entries(half, half) }),
    );
    await expect(
      as("admin@acme.test", () =>
        importTeam.run(importTeam.schema.parse({ entries: exported })),
      ),
    ).resolves.toMatchObject({ unchanged: 1000 });
    await expect(
      add("admin@acme.test", {
        term: "one-more",
        replacement: "one-more",
        scope: "team",
      }),
    ).rejects.toMatchObject({ statusCode: 409 });
    await expect(
      as("admin@acme.test", () =>
        importTeam.run({ entries: [{ term: "word-0" }, { term: "new-one" }] }),
      ),
    ).rejects.toMatchObject({ statusCode: 409 });
    await add("admin@acme.test", {
      term: "word-1",
      replacement: "Word 1",
      scope: "team",
    });
    expect((await list("zoe@acme.test")).team).toHaveLength(
      MAX_TEAM_VOCABULARY,
    );
  });
});
