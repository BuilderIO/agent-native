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

let pglite: Awaited<ReturnType<typeof createTestPglite>>;

vi.mock("../db/client.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../db/client.js")>()),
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

const { googleSuiteScopes } = await import("../connections/google-suite.js");
const { CORE_LABS, GOOGLE_SUITE_LAB } = await import("../labs/core-labs.js");
const { registerLabs } = await import("../labs/registry.js");
const { setUserLab } = await import("../labs/store.js");
const { saveOAuthTokens } = await import("../oauth-tokens/store.js");
const { runWithRequestContext } = await import("../server/request-context.js");
const {
  googleSuiteSignInScopes,
  listGoogleAccountSummaries,
  reconcileGoogleSuiteAfterAppSignIn,
  reconcileGoogleSuiteConnections,
  syncGoogleSuiteConnections,
} = await import("./google-account.js");
const { listWorkspaceConnections, upsertWorkspaceConnection } =
  await import("./store.js");

const OWNER = "qa-owner@example.test";
const ACCOUNT = "qa-account@example.test";
const ORG = "org-google-account";

const GMAIL = googleSuiteScopes(["gmail"]);
const CALENDAR = googleSuiteScopes(["google_calendar"]);

function asOwner<T>(fn: () => Promise<T>): Promise<T> {
  return runWithRequestContext({ userEmail: OWNER, orgId: ORG }, fn);
}

async function holdToken(scopes: readonly string[]) {
  await saveOAuthTokens(
    "google",
    ACCOUNT,
    { access_token: "stub-access", scope: scopes.join(" ") },
    OWNER,
  );
}

async function recordedProviders(): Promise<string[]> {
  const rows = await asOwner(() =>
    listWorkspaceConnections({ includeDisabled: true }),
  );
  return rows.map((row) => row.provider).sort();
}

beforeAll(async () => {
  process.env.SECRETS_ENCRYPTION_KEY ??= "google-account-spec-key";
  pglite = await createTestPglite({ reuseEmptyBootstrap: true });
});

beforeEach(async () => {
  registerLabs(CORE_LABS);
  for (const table of [
    "workspace_connection_grants",
    "workspace_connections",
    "oauth_tokens",
    "settings",
  ]) {
    try {
      await pglite.prepare(`DELETE FROM ${table}`).run();
    } catch {}
  }
});

afterAll(() => {
  vi.unstubAllGlobals();
});

describe("reconcileGoogleSuiteConnections", () => {
  it("records a personal connection for each service the token holds, once", async () => {
    const input = {
      accountId: ACCOUNT,
      ownerEmail: OWNER,
      heldScopes: [...GMAIL, ...CALENDAR],
    };

    const first = await asOwner(() => reconcileGoogleSuiteConnections(input));
    const second = await asOwner(() => reconcileGoogleSuiteConnections(input));

    expect(first).toEqual({
      ok: true,
      connected: expect.arrayContaining(["gmail", "google_calendar"]),
    });
    expect(second).toEqual({ ok: true, connected: [] });
    expect(await recordedProviders()).toEqual(["gmail", "google_calendar"]);
  });

  it("never records a service the token lacks a required scope for", async () => {
    await asOwner(() =>
      reconcileGoogleSuiteConnections({
        accountId: ACCOUNT,
        ownerEmail: OWNER,
        heldScopes: CALENDAR,
      }),
    );

    expect(await recordedProviders()).toEqual(["google_calendar"]);
  });

  it("leaves a disabled connection disabled", async () => {
    await asOwner(() =>
      upsertWorkspaceConnection({
        provider: "gmail",
        accountId: ACCOUNT,
        status: "disabled",
        scopes: GMAIL,
        allowedUsers: [OWNER],
      }),
    );

    const result = await asOwner(() =>
      reconcileGoogleSuiteConnections({
        accountId: ACCOUNT,
        ownerEmail: OWNER,
        heldScopes: [...GMAIL, ...CALENDAR],
      }),
    );

    expect(result).toEqual({ ok: true, connected: ["google_calendar"] });
    const rows = await asOwner(() =>
      listWorkspaceConnections({ includeDisabled: true }),
    );
    expect(rows.find((row) => row.provider === "gmail")?.status).toBe(
      "disabled",
    );
  });

  it("skips the service the caller already recorded", async () => {
    const result = await asOwner(() =>
      reconcileGoogleSuiteConnections({
        accountId: ACCOUNT,
        ownerEmail: OWNER,
        heldScopes: [...GMAIL, ...CALENDAR],
        exceptProviderId: "gmail",
      }),
    );

    expect(result).toEqual({ ok: true, connected: ["google_calendar"] });
  });
});

describe("reconcileGoogleSuiteAfterAppSignIn", () => {
  it("makes Calendar ready when Mail's sign-in saved a token with both", async () => {
    await holdToken([...GMAIL, ...CALENDAR]);

    const result = await reconcileGoogleSuiteAfterAppSignIn({
      accountId: ACCOUNT,
      ownerEmail: OWNER,
      orgId: ORG,
    });

    expect(result).toEqual({
      ok: true,
      connected: expect.arrayContaining(["gmail", "google_calendar"]),
    });
    expect(await recordedProviders()).toEqual(["gmail", "google_calendar"]);
  });

  it("records only the service a Calendar-only token holds", async () => {
    await holdToken(CALENDAR);

    await reconcileGoogleSuiteAfterAppSignIn({
      accountId: ACCOUNT,
      ownerEmail: OWNER,
      orgId: ORG,
    });

    expect(await recordedProviders()).toEqual(["google_calendar"]);
  });

  it("records nothing while the lab is off", async () => {
    await holdToken([...GMAIL, ...CALENDAR]);
    await setUserLab(OWNER, GOOGLE_SUITE_LAB.key, false, { orgId: ORG });

    const result = await reconcileGoogleSuiteAfterAppSignIn({
      accountId: ACCOUNT,
      ownerEmail: OWNER,
      orgId: ORG,
    });

    expect(result).toEqual({ ok: true, connected: [], skipped: "lab_off" });
    expect(await recordedProviders()).toEqual([]);
  });

  it("says so when the token row is gone instead of reporting success", async () => {
    const result = await reconcileGoogleSuiteAfterAppSignIn({
      accountId: "someone-else@example.test",
      ownerEmail: OWNER,
      orgId: ORG,
    });

    expect(result).toEqual({
      ok: true,
      connected: [],
      skipped: "no_token_row",
    });
  });
});

describe("googleSuiteSignInScopes", () => {
  it("adds Gmail and Calendar scopes by default, even before a user is known", async () => {
    const known = await googleSuiteSignInScopes(OWNER, ORG);
    const anonymous = await googleSuiteSignInScopes(undefined);

    expect(known).toEqual(expect.arrayContaining([...GMAIL, ...CALENDAR]));
    expect(anonymous).toEqual(known);
  });

  it("adds nothing once the user turns the lab off", async () => {
    await setUserLab(OWNER, GOOGLE_SUITE_LAB.key, false, { orgId: ORG });

    expect(await googleSuiteSignInScopes(OWNER, ORG)).toEqual([]);
  });
});

describe("listGoogleAccountSummaries and syncGoogleSuiteConnections", () => {
  it("shows a token-only account as ready but unrecorded until it is synced", async () => {
    await holdToken([...GMAIL, ...CALENDAR]);

    const before = await asOwner(() => listGoogleAccountSummaries(OWNER));
    expect(
      before[0]?.services.map((s) => [s.providerId, s.state, s.recorded]),
    ).toEqual([
      ["gmail", "connected", false],
      ["google_calendar", "connected", false],
      ["google_drive", "needs_access", false],
    ]);

    const synced = await asOwner(() => syncGoogleSuiteConnections(OWNER));
    expect(synced.ok).toBe(true);

    const after = await asOwner(() => listGoogleAccountSummaries(OWNER));
    expect(after[0]?.services.map((s) => s.recorded)).toEqual([
      true,
      true,
      false,
    ]);
  });

  it("reports the scopes still missing for the service that needs access", async () => {
    await holdToken(CALENDAR);

    const accounts = await asOwner(() => listGoogleAccountSummaries(OWNER));
    const gmail = accounts
      .flatMap((account) => account.services)
      .find((s) => s.providerId === "gmail");

    expect(gmail?.state).toBe("needs_access");
    expect(gmail?.missingScopes.length).toBeGreaterThan(0);
  });
});
