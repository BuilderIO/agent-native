import { afterAll, beforeAll, expect, it, vi } from "vitest";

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

const { closeDbExec } = await import("../db/client.js");
const { runWithRequestContext } = await import("../server/request-context.js");
const { createRequestMemo } = await import("../server/request-memo.js");
const { deleteOAuthTokens, ensureTable, getOAuthTokens, saveOAuthTokens } =
  await import("./store.js");

const owner = "user:owner@example.test";

function tokenReads(): number {
  return statements.filter((sql) => sql.startsWith("SELECT tokens FROM"))
    .length;
}

beforeAll(async () => {
  vi.stubEnv("NODE_ENV", "test");
  vi.stubEnv("DATABASE_URL", "pglite:memory://");
  vi.stubEnv("SECRETS_ENCRYPTION_KEY", "oauth-request-reads-test-key");
  await ensureTable();
  await saveOAuthTokens("mcp", "builder", { access_token: "first" }, owner);
});

afterAll(async () => {
  await closeDbExec();
  vi.unstubAllEnvs();
});

it("reads a token row once per request until that request writes tokens", async () => {
  statements.length = 0;
  await runWithRequestContext(
    { userEmail: "owner@example.test", requestMemo: createRequestMemo() },
    async () => {
      expect(await getOAuthTokens("mcp", "builder", owner)).toEqual({
        access_token: "first",
      });
      await getOAuthTokens("mcp", "builder", owner);
      expect(tokenReads()).toBe(1);

      await saveOAuthTokens(
        "mcp",
        "builder",
        { access_token: "second" },
        owner,
      );
      expect(await getOAuthTokens("mcp", "builder", owner)).toEqual({
        access_token: "second",
      });

      await deleteOAuthTokens("mcp", "builder", owner);
      expect(await getOAuthTokens("mcp", "builder", owner)).toBeNull();
      expect(tokenReads()).toBe(3);
    },
  );
});
