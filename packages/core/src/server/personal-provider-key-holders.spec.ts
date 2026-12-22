import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { createTestPglite } from "../a2a/test-pglite.js";

beforeAll(() => {
  process.env.SECRETS_ENCRYPTION_KEY = "key-holders-spec-encryption-key";
});

describe("listPersonalProviderKeyHolders", () => {
  let pglite: Awaited<ReturnType<typeof createTestPglite>> | undefined;

  afterEach(async () => {
    await pglite?.close();
    pglite = undefined;
    vi.resetModules();
    vi.doUnmock("../db/client.js");
    vi.doUnmock("./personal-provider-key-policy.js");
    vi.doUnmock("./builder-oauth.js");
  });

  it("finds keys under a member's subject_id, and under their email only when they have no subject", async () => {
    const db = await createTestPglite({ reuseEmptyBootstrap: true });
    pglite = db;
    const exec = {
      async execute(
        input: string | { sql: string; args?: readonly unknown[] },
      ) {
        if (typeof input === "string") {
          await db.exec(input);
          return { rows: [], rowsAffected: 0 };
        }
        const args = [...(input.args ?? [])];
        if (
          /^\s*(SELECT|WITH)\b/i.test(input.sql) ||
          /\bRETURNING\b/i.test(input.sql)
        )
          return {
            rows: await db.prepare(input.sql).all(...args),
            rowsAffected: 0,
          };
        const info = await db.prepare(input.sql).run(...args);
        return { rows: [], rowsAffected: info.changes };
      },
      transaction: db.transaction,
    };
    vi.doMock("../db/client.js", async (importOriginal) => ({
      ...(await importOriginal<typeof import("../db/client.js")>()),
      getEnclosingTransactionDbExec: () => undefined,
      getDbExec: () => exec,
      isProductionServerlessFunctionRuntime: () => false,
      isLocalDatabase: () => true,
    }));
    vi.doMock("./personal-provider-key-policy.js", async (importOriginal) => ({
      ...(await importOriginal<
        typeof import("./personal-provider-key-policy.js")
      >()),
      readOrgMemberRole: async () => "admin",
    }));
    vi.doMock("./builder-oauth.js", async (importOriginal) => ({
      ...(await importOriginal<typeof import("./builder-oauth.js")>()),
      listUsersWithStoredBuilderOAuthGrant: async () => new Set<string>(),
    }));
    await db.exec(`
      CREATE TABLE org_members (org_id TEXT, email TEXT, role TEXT, federation_removal_pending_at BIGINT);
      INSERT INTO org_members VALUES
        ('org-1', 'admin@example.test', 'admin', NULL),
        ('org-1', 'subject@example.test', 'member', NULL),
        ('org-1', 'legacy@example.test', 'member', NULL);
    `);
    const { writeAppSecret } = await import("../secrets/storage.js");
    await writeAppSecret({
      key: "OPENAI_API_KEY",
      scope: "user",
      scopeId: "subject@example.test",
      value: "example-subject-value",
    });
    await writeAppSecret({
      key: "ANTHROPIC_API_KEY",
      scope: "user",
      scopeId: "legacy@example.test",
      value: "example-legacy-value",
    });
    await writeAppSecret({
      key: "GEMINI_API_KEY",
      scope: "user",
      scopeId: "subject@example.test",
      value: "example-stale-value",
    });
    await db.exec(`
      UPDATE app_secrets SET scope_id = 'legacy@example.test' WHERE key = 'ANTHROPIC_API_KEY';
      DELETE FROM identity_subjects WHERE email = 'legacy@example.test';
      UPDATE app_secrets SET scope_id = 'subject@example.test' WHERE key = 'GEMINI_API_KEY';
    `);

    const { listPersonalProviderKeyHolders } =
      await import("./personal-provider-key-holders.js");
    const holders = await listPersonalProviderKeyHolders(
      "org-1",
      "admin@example.test",
    );

    expect(
      holders.map((holder) => ({
        email: holder.email,
        keys: holder.providers.flatMap((provider) => provider.keys),
      })),
    ).toEqual([
      { email: "legacy@example.test", keys: ["ANTHROPIC_API_KEY"] },
      { email: "subject@example.test", keys: ["OPENAI_API_KEY"] },
    ]);
  }, 30_000);
});
