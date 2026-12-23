import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createTestPglite } from "../a2a/test-pglite.js";
import { sql } from "../db/sql.js";
import { __resetStoreLedgerSnapshotForTests } from "../db/store-registry.js";
import { appSecretsStore } from "../secrets/storage.js";
import { identityRekeysStore } from "./rekey-ledger.js";
import * as mod from "./subjects.js";

type Pglite = Awaited<ReturnType<typeof createTestPglite>>;
type Exec = {
  execute(
    input: string | { sql: string; args?: readonly unknown[] },
  ): Promise<{ rows: Record<string, unknown>[]; rowsAffected: number }>;
  transaction?: Pglite["transaction"];
};

const db = vi.hoisted(() => ({ exec: undefined as unknown }));

vi.mock("../db/client.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../db/client.js")>()),
  getEnclosingTransactionDbExec: () => undefined,
  getDbExec: () => db.exec,
  isProductionServerlessFunctionRuntime: () => false,
  isLocalDatabase: () => true,
}));

let pglite: Pglite;
let exec: Exec;

function pgliteExec(target: Pglite): Exec {
  return {
    async execute(input) {
      if (typeof input === "string") {
        await target.exec(input);
        return { rows: [], rowsAffected: 0 };
      }
      const result = await target.query(input.sql, [...(input.args ?? [])]);
      return {
        rows: result.rows as Record<string, unknown>[],
        rowsAffected: result.affectedRows ?? 0,
      };
    },
    transaction: target.transaction,
  };
}

async function retire(email: string, heldByNewAccount: boolean) {
  await mod.ensureIdentitySubjectsTable();
  await pglite.query(
    "INSERT INTO identity_retired_emails (email, retired_at) VALUES (?, ?)",
    [email, 1],
  );
  await pglite.exec(
    'CREATE TABLE IF NOT EXISTS "user" (id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL, updated_at TIMESTAMPTZ NOT NULL)',
  );
  if (heldByNewAccount)
    await pglite.query(
      "INSERT INTO \"user\" (id, name, email, created_at, updated_at) VALUES (?, '', ?, now(), now())",
      ["user-new", email],
    );
}

async function pendingRekey(oldEmail: string, newEmail: string) {
  await pglite.query(
    "INSERT INTO identity_rekeys (id, old_email, new_email, status, created_at, updated_at) VALUES (?, ?, ?, 'pending', 1, 1)",
    [`rekey-${oldEmail}`, oldEmail, newEmail],
  );
}

async function ensureAppSecrets(): Promise<void> {
  await appSecretsStore.ready();
}

let nextId = 0;
async function insertSecret(
  scopeId: string,
  key: string,
  updatedAt: number,
): Promise<string> {
  const id = `secret-${++nextId}`;
  await pglite.query(
    `INSERT INTO app_secrets (id, scope, scope_id, key, encrypted_value, created_at, updated_at)
     VALUES (?, 'user', ?, ?, 'ciphertext', ?, ?)`,
    [id, scopeId, key, updatedAt, updatedAt],
  );
  return id;
}

async function scopeIdOf(id: string): Promise<unknown> {
  const { rows } = await pglite.query(
    "SELECT scope_id FROM app_secrets WHERE id = ?",
    [id],
  );
  return (rows[0] as { scope_id?: unknown } | undefined)?.scope_id;
}

async function subjects(): Promise<Record<string, unknown>[]> {
  const { rows } = await pglite.query(
    "SELECT email, subject_id FROM identity_subjects ORDER BY email",
  );
  return rows as Record<string, unknown>[];
}

beforeEach(async () => {
  pglite = await createTestPglite({ reuseEmptyBootstrap: true });
  exec = pgliteExec(pglite);
  db.exec = exec;
  appSecretsStore.reset();
  mod.identitySubjectsStore.reset();
  identityRekeysStore.reset();
  __resetStoreLedgerSnapshotForTests();
});

afterEach(async () => {
  await pglite.db.close();
});

describe("normalizeSubjectEmail", () => {
  it("trims and lowercases", () => {
    expect(mod.normalizeSubjectEmail("  Alice@Example.TEST ")).toBe(
      "alice@example.test",
    );
  });
});

describe("userScopeMatch", () => {
  const matched = async (email: string) =>
    (
      await exec.execute(
        sql`SELECT id FROM app_secrets WHERE scope = 'user' AND ${mod.userScopeMatch(email)} ORDER BY id`,
      )
    ).rows.map((row) => row.id);

  beforeEach(async () => {
    await ensureAppSecrets();
    await mod.ensureIdentitySubjectsTable();
  });

  it("matches email-keyed rows in the given casing or lowercase until the user has a subject, then only the subject's", async () => {
    const lower = await insertSecret("alice@example.test", "A", 1);
    const given = await insertSecret("Alice@Example.test", "B", 1);
    await insertSecret("ALICE@EXAMPLE.TEST", "C", 1);

    expect(await matched("Alice@Example.test")).toEqual([lower, given]);
    const subjectId = await mod.resolveSubjectId("alice@example.test");
    const own = await insertSecret(subjectId, "D", 2);
    const stray = await insertSecret("alice@example.test", "E", 3);
    const result = await matched(" Alice@Example.test ");
    expect(result).toContain(own);
    expect(result).not.toContain(stray);
  });

  it("matches nothing for a retired address", async () => {
    await retire("old@example.test", true);
    await insertSecret("old@example.test", "A", 1);
    expect(await matched("Old@example.test")).toEqual([]);
  });

  it("matches nothing for the old address of a pending rekey, even with a subject", async () => {
    const subjectId = await mod.resolveSubjectId("old@example.test");
    await insertSecret(subjectId, "A", 1);
    await pendingRekey("old@example.test", "new@example.test");

    expect(await matched("old@example.test")).toEqual([]);
    expect(await mod.findSubjectId("old@example.test")).toBeNull();
  });
});

describe("resolveSubjectId", () => {
  beforeEach(async () => {
    await ensureAppSecrets();
    await mod.ensureIdentitySubjectsTable();
  });

  it("refuses an empty email", async () => {
    await expect(mod.resolveSubjectId("   ")).rejects.toThrow(
      "resolveSubjectId requires an email",
    );
    expect(await subjects()).toEqual([]);
  });

  it("creates one subject per normalized email and returns it again", async () => {
    expect(await mod.findSubjectId("alice@example.test")).toBeNull();

    const first = await mod.resolveSubjectId("Alice@Example.test");
    const second = await mod.resolveSubjectId(" alice@example.test ");

    expect(first).toMatch(/^[0-9a-f-]{36}$/);
    expect(second).toBe(first);
    expect(await mod.findSubjectId("ALICE@example.test")).toBe(first);
    expect(await subjects()).toEqual([
      { email: "alice@example.test", subject_id: first },
    ]);
  });

  it("moves the newest email-keyed row per key onto the new subject and leaves other users' rows", async () => {
    const older = await insertSecret("alice@example.test", "OPENAI_API_KEY", 1);
    const newer = await insertSecret("Alice@Example.test", "OPENAI_API_KEY", 2);
    const slack = await insertSecret("alice@example.test", "SLACK_TOKEN", 1);
    const bob = await insertSecret("bob@example.test", "OPENAI_API_KEY", 3);

    const subjectId = await mod.resolveSubjectId("alice@example.test");

    expect(await scopeIdOf(newer)).toBe(subjectId);
    expect(await scopeIdOf(slack)).toBe(subjectId);
    expect(await scopeIdOf(older)).toBe("alice@example.test");
    expect(await scopeIdOf(bob)).toBe("bob@example.test");
  });

  it("adopts nothing once the subject exists", async () => {
    const subjectId = await mod.resolveSubjectId("alice@example.test");
    const later = await insertSecret("alice@example.test", "OPENAI_API_KEY", 5);

    expect(await mod.resolveSubjectId("alice@example.test")).toBe(subjectId);
    expect(await scopeIdOf(later)).toBe("alice@example.test");
  });

  it("fails loudly on a subject row it cannot read", async () => {
    await pglite.query(
      "INSERT INTO identity_subjects (email, subject_id, created_at) VALUES ('alice@example.test', '', 0)",
    );

    await expect(mod.findSubjectId("alice@example.test")).rejects.toThrow(
      "identity_subjects.subject_id is unreadable.",
    );
    await expect(mod.resolveSubjectId("alice@example.test")).rejects.toThrow(
      "identity_subjects.subject_id is unreadable.",
    );
  });

  it("returns the subject a concurrent writer created first", async () => {
    const raced = "subject-from-another-writer";
    const racing: Exec = {
      ...exec,
      async execute(input) {
        const result = await exec.execute(input);
        const text = typeof input === "string" ? input : input.sql;
        if (/^SELECT subject_id FROM identity_subjects/.test(text.trim()))
          await pglite.query(
            "INSERT INTO identity_subjects (email, subject_id, created_at) VALUES ('alice@example.test', ?, 0) ON CONFLICT DO NOTHING",
            [raced],
          );
        return result;
      },
    };
    db.exec = racing;

    expect(await mod.resolveSubjectId("alice@example.test")).toBe(raced);
    expect(await subjects()).toEqual([
      { email: "alice@example.test", subject_id: raced },
    ]);
  });

  it("refuses a retired address that no account holds", async () => {
    await retire("old@example.test", false);
    const id = await insertSecret("old@example.test", "API_KEY", 1);

    await expect(mod.resolveSubjectId("old@example.test")).rejects.toThrow(
      "moved to another account",
    );
    expect(await subjects()).toEqual([]);
    expect(await scopeIdOf(id)).toBe("old@example.test");
  });

  it("gives a new holder of a retired address a subject without the rows left under it", async () => {
    await retire("old@example.test", true);
    const id = await insertSecret("old@example.test", "API_KEY", 1);

    const subjectId = await mod.resolveSubjectId("old@example.test");

    expect(await subjects()).toEqual([
      { email: "old@example.test", subject_id: subjectId },
    ]);
    expect(await scopeIdOf(id)).toBe("old@example.test");
  });

  it("refuses both addresses of a pending rekey", async () => {
    await pendingRekey("old@example.test", "new@example.test");
    for (const email of ["old@example.test", "New@example.test"])
      await expect(mod.resolveSubjectId(email)).rejects.toThrow(
        "An email change for this address is still being applied.",
      );
    expect(await subjects()).toEqual([]);
  });

  it("creates the subject inside a transaction handle it is given", async () => {
    await pglite.transaction(async (tx) => {
      db.exec = tx;
      const subjectId = await mod.resolveSubjectId("alice@example.test");
      expect(await mod.findSubjectId("alice@example.test")).toBe(subjectId);
    });
    db.exec = exec;
    expect((await subjects()).length).toBe(1);
  });
});

describe("backfillUserSecretSubjects", () => {
  it("does nothing on a database with no app_secrets table", async () => {
    await expect(
      mod.backfillUserSecretSubjects(exec as never),
    ).resolves.toBeUndefined();
  });

  it("fails loudly when it cannot tell whether app_secrets exists", async () => {
    const blind: Exec = {
      async execute() {
        return { rows: [], rowsAffected: 0 };
      },
    };

    await expect(
      mod.backfillUserSecretSubjects(blind as never),
    ).rejects.toThrow("Could not tell whether app_secrets exists.");
  });

  it("gives each email-keyed user a subject, moves the newest row per key, and keeps a key the subject already holds", async () => {
    await ensureAppSecrets();
    await mod.ensureIdentitySubjectsTable();
    const aliceOlder = await insertSecret(
      "alice@example.test",
      "OPENAI_API_KEY",
      1,
    );
    const aliceNewer = await insertSecret(
      "Alice@Example.test",
      "OPENAI_API_KEY",
      2,
    );
    const bob = await insertSecret("bob@example.test", "OPENAI_API_KEY", 1);
    const dave = await mod.resolveSubjectId("dave@example.test");
    const daveOwn = await insertSecret(dave, "OPENAI_API_KEY", 1);
    const daveStale = await insertSecret(
      "dave@example.test",
      "OPENAI_API_KEY",
      9,
    );
    const daveSlack = await insertSecret("dave@example.test", "SLACK_TOKEN", 1);
    await pglite.query(
      `INSERT INTO app_secrets (id, scope, scope_id, key, encrypted_value, created_at, updated_at)
       VALUES ('org-row', 'org', 'org-1', 'OPENAI_API_KEY', 'ciphertext', 1, 1)`,
    );

    await mod.backfillUserSecretSubjects(exec as never);
    const afterFirst = await subjects();
    await mod.backfillUserSecretSubjects(exec as never);

    expect(await subjects()).toEqual(afterFirst);
    const subjectOf = (email: string) =>
      afterFirst.find((row) => row.email === email)?.subject_id;
    expect(afterFirst.map((row) => row.email)).toEqual([
      "alice@example.test",
      "bob@example.test",
      "dave@example.test",
    ]);
    expect(subjectOf("dave@example.test")).toBe(dave);
    expect(await scopeIdOf(aliceNewer)).toBe(subjectOf("alice@example.test"));
    expect(await scopeIdOf(aliceOlder)).toBe("alice@example.test");
    expect(await scopeIdOf(bob)).toBe(subjectOf("bob@example.test"));
    expect(await scopeIdOf(daveOwn)).toBe(dave);
    expect(await scopeIdOf(daveStale)).toBe("dave@example.test");
    expect(await scopeIdOf(daveSlack)).toBe(dave);
    expect(await scopeIdOf("org-row")).toBe("org-1");
  });

  it("gives a retired address with a leftover row no subject", async () => {
    await ensureAppSecrets();
    await retire("gone@example.test", true);
    const leftover = await insertSecret(
      "gone@example.test",
      "OPENAI_API_KEY",
      1,
    );

    await mod.backfillUserSecretSubjects(exec as never);

    expect(await subjects()).toEqual([]);
    expect(await scopeIdOf(leftover)).toBe("gone@example.test");
  });
});
