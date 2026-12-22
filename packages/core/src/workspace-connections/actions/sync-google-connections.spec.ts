import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { createTestPglite } from "../../a2a/test-pglite.js";

let pglite: Awaited<ReturnType<typeof createTestPglite>>;

vi.mock("../../db/client.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../db/client.js")>()),
  getDbExec: () => ({
    execute: async (input: string | { sql: string; args?: unknown[] }) => {
      if (typeof input === "string") {
        await pglite.exec(input);
        return { rows: [], rowsAffected: 0 };
      }
      const args = (input.args ?? []) as unknown[];
      if (/^\s*(SELECT|WITH)\b/i.test(input.sql)) {
        const rows = await pglite.prepare(input.sql).all(...args);
        return { rows, rowsAffected: 0 };
      }
      const { changes } = await pglite.prepare(input.sql).run(...args);
      return { rows: [], rowsAffected: changes };
    },
  }),
  retryOnDdlRace: <T>(fn: () => Promise<T>) => fn(),
}));

const { googleSuiteScopes } = await import("../../connections/google-suite.js");
const { CORE_LABS, GOOGLE_SUITE_LAB } = await import("../../labs/core-labs.js");
const { registerLabs } = await import("../../labs/registry.js");
const { setUserLab } = await import("../../labs/store.js");
const { saveOAuthTokens } = await import("../../oauth-tokens/store.js");
const { runWithRequestContext } =
  await import("../../server/request-context.js");
const { listWorkspaceConnections } = await import("../store.js");
const { default: action } = await import("./sync-google-connections.js");

const OWNER = "qa-sync@example.test";
const ORG = "org-sync-google";

function run(userEmail: string | undefined) {
  return runWithRequestContext({ userEmail, orgId: ORG }, () =>
    action.run({}, {
      actionName: "sync-google-connections",
      caller: "tool",
      userEmail,
    } as never),
  );
}

beforeAll(async () => {
  process.env.SECRETS_ENCRYPTION_KEY ??= "sync-google-connections-key";
  pglite = await createTestPglite({ reuseEmptyBootstrap: true });
});

beforeEach(async () => {
  registerLabs(CORE_LABS);
  for (const table of ["workspace_connections", "oauth_tokens", "settings"]) {
    try {
      await pglite.prepare(`DELETE FROM ${table}`).run();
    } catch {}
  }
  await saveOAuthTokens(
    "google",
    OWNER,
    {
      access_token: "stub-access",
      scope: googleSuiteScopes(["gmail", "google_calendar"]).join(" "),
    },
    OWNER,
  );
});

afterAll(() => {
  vi.unstubAllGlobals();
});

function recorded() {
  return runWithRequestContext({ userEmail: OWNER, orgId: ORG }, () =>
    listWorkspaceConnections({ includeDisabled: true }),
  );
}

describe("sync-google-connections", () => {
  it("records the services an already-connected account holds", async () => {
    const result = await run(OWNER);

    expect(result.connected.sort()).toEqual(["gmail", "google_calendar"]);
    expect((await recorded()).map((row) => row.provider).sort()).toEqual([
      "gmail",
      "google_calendar",
    ]);
  });

  it("writes nothing while the lab is off", async () => {
    await setUserLab(OWNER, GOOGLE_SUITE_LAB.key, false, { orgId: ORG });

    expect(await run(OWNER)).toEqual({ connected: [] });
    expect(await recorded()).toEqual([]);
  });

  it("refuses a caller without a signed-in user", async () => {
    await expect(run(undefined)).rejects.toMatchObject({
      errorCode: "unauthorized",
      statusCode: 401,
    });
  });
});
