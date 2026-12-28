import { afterAll, beforeAll, expect, it, vi } from "vitest";

import { resetAppConfigForTests } from "../app-config/index.js";

const { execute } = vi.hoisted(() => ({
  execute: vi.fn(
    async (_query: string | { sql: string; args?: unknown[] }) => ({
      rows: [] as Record<string, unknown>[],
    }),
  ),
}));

vi.mock("../db/client.js", async (original) => {
  const executor = { execute };
  return {
    ...(await original<typeof import("../db/client.js")>()),
    getEnclosingTransactionDbExec: () => undefined,
    getDbExec: () => executor,
  };
});

let getSessionEmail: typeof import("./auth.js").getSessionEmail;

beforeAll(async () => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("AGENT_NATIVE_BUILD_PRODUCTION_SERVER", "true");
  vi.stubEnv("AGENT_NATIVE_RELEASE_MIGRATIONS", "1");
  for (const name of [
    "NETLIFY",
    "NETLIFY_FUNCTION_NAME",
    "NETLIFY_LOCAL",
    "VERCEL",
    "VERCEL_FUNCTION_ID",
    "VERCEL_REGION",
    "AWS_LAMBDA_FUNCTION_NAME",
    "AWS_LAMBDA_FUNCTION_VERSION",
    "AWS_EXECUTION_ENV",
    "AWS_SAM_LOCAL",
    "LAMBDA_TASK_ROOT",
  ])
    vi.stubEnv(name, "");
  resetAppConfigForTests();
  ({ getSessionEmail } = await import("./auth.js"));
}, 30_000);

afterAll(() => {
  vi.unstubAllEnvs();
  resetAppConfigForTests();
});

it("retries the release ledger once before reading a legacy session without issuing DDL", async () => {
  let reads = 0;
  const queries: string[] = [];
  execute.mockImplementation(async (query) => {
    const sql = typeof query === "string" ? query : query.sql;
    if (sql.includes("SELECT store_id, name FROM _an_store_migrations")) {
      queries.push("ledger");
      if (++reads === 1)
        throw new Error("server login has been failing (server_login_retry)");
      return {
        rows: [
          { store_id: "auth_sessions", name: "baseline" },
          { store_id: "auth_sessions", name: "widen-bigint" },
        ],
      };
    }
    if (
      sql.includes("SELECT email, created_at FROM sessions WHERE token = ?")
    ) {
      queries.push("session");
      return {
        rows: [{ email: "ledger@example.test", created_at: Date.now() }],
      };
    }
    throw new Error("Unexpected database operation during session read");
  });
  await expect(getSessionEmail("test-session")).resolves.toBe(
    "ledger@example.test",
  );
  expect(queries).toEqual(["ledger", "ledger", "session"]);
  expect(execute).toHaveBeenLastCalledWith(
    expect.objectContaining({ args: ["test-session"] }),
  );
});
