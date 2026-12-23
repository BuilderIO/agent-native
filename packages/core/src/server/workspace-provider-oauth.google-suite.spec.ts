import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { createTestPglite } from "../a2a/test-pglite.js";
import { resetAppConfigForTests } from "../app-config/index.js";

vi.mock("../db/client.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../db/client.js")>();
  return {
    ...actual,
    getDbExec: () => sharedClient,
    retryOnDdlRace: <T>(fn: () => Promise<T>) => fn(),
  };
});

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  getOrgContext: vi.fn(),
  resolveSecret: vi.fn(),
}));

vi.mock("./auth.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./auth.js")>();
  return {
    ...actual,
    getSession: (...args: unknown[]) => mocks.getSession(...args),
  };
});
vi.mock("../org/context.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../org/context.js")>();
  return {
    ...actual,
    getOrgContext: (...args: unknown[]) => mocks.getOrgContext(...args),
  };
});
vi.mock("./credential-provider.js", () => ({
  resolveSecret: (...args: unknown[]) => mocks.resolveSecret(...args),
}));

import { GOOGLE_SUITE_LAB, CORE_LABS } from "../labs/core-labs.js";
import { registerLabs } from "../labs/registry.js";
import { setUserLab } from "../labs/store.js";
import { getOAuthTokens } from "../oauth-tokens/store.js";
import { listGoogleAccountSummaries } from "../workspace-connections/google-account.js";
import {
  listWorkspaceConnections,
  resolveWorkspaceConnectionForApp,
  upsertWorkspaceConnection,
} from "../workspace-connections/store.js";
import { desktopOAuthHandoffResponse } from "./auth.js";
import { runWithRequestContext } from "./request-context.js";
import {
  handleWorkspaceProviderOAuthCallback,
  handleWorkspaceProviderOAuthStart,
} from "./workspace-provider-oauth.js";

interface FrameworkClient {
  execute(arg: string | { sql: string; args?: unknown[] }): Promise<{
    rows: Record<string, unknown>[];
    rowsAffected: number;
  }>;
}

let pglite: Awaited<ReturnType<typeof createTestPglite>>;
let sharedClient: FrameworkClient = {
  async execute() {
    return { rows: [], rowsAffected: 0 };
  },
};
let previousSecretsKey: string | undefined;

const OWNER = "qa-owner@example.test";
const ORG = "org-qa";
const GMAIL_API = "https://www.googleapis.com/auth/gmail.modify";
const CALENDAR_API = "https://www.googleapis.com/auth/calendar.events";
const DRIVE_API = "https://www.googleapis.com/auth/drive.readonly";

let googleHolds = new Set<string>();

function stubGoogle(input: {
  includeGranted: boolean;
  requested: string[];
  untick: string[];
}) {
  const granted = input.requested.filter((s) => !input.untick.includes(s));
  const scopes = input.includeGranted
    ? new Set([...googleHolds, ...granted])
    : new Set(granted);
  googleHolds = scopes;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string | URL) => {
      const href = String(url);
      if (href.includes("oauth2.googleapis.com/token")) {
        return new Response(
          JSON.stringify({
            access_token: "stub-access",
            refresh_token: "stub-refresh",
            expires_in: 3600,
            scope: [...scopes].join(" "),
          }),
          { status: 200 },
        );
      }
      if (href.includes("userinfo")) {
        return new Response(JSON.stringify({ email: OWNER }), { status: 200 });
      }
      throw new Error(`Unexpected request to ${href}`);
    }),
  );
}

function event(
  url: string,
  cookie?: string,
  headers: Record<string, string> = {},
) {
  return {
    url: new URL(url),
    req: new Request(url, {
      headers: { ...headers, ...(cookie ? { cookie } : {}) },
    }),
    res: { status: 200, headers: new Headers() },
  } as never;
}

async function startFromDesktop(handoff: string) {
  const started = (await handleWorkspaceProviderOAuthStart(
    event(
      "https://example.test/_agent-native/connections/oauth/gmail/start?appId=mail&scope=user",
      undefined,
      { "x-agent-native-oauth-handoff": handoff },
    ),
    "gmail",
  )) as Response;
  const location = new URL(
    required(started.headers.get("Location"), "Location header"),
  );
  const cookie = required(
    started.headers
      .getSetCookie()
      .find((c) => c.startsWith("an_workspace_oauth_")),
    "flow cookie",
  ).split(";", 1)[0];
  const callback = new URL(
    required(location.searchParams.get("redirect_uri"), "redirect_uri"),
  );
  callback.searchParams.set("code", "stub-code");
  callback.searchParams.set(
    "state",
    required(location.searchParams.get("state"), "state"),
  );
  return { location, cookie, callback };
}

async function connect(
  provider: "gmail" | "google_calendar" | "google_drive",
  options: { suite?: string; untick?: string[] } = {},
) {
  return connectWith(provider, options);
}

async function connectWith(
  provider: "gmail" | "google_calendar" | "google_drive",
  options: {
    suite?: string;
    untick?: string[];
    requestedScopes?: string[];
  } = {},
) {
  const url = new URL(
    `https://example.test/_agent-native/connections/oauth/${provider}/start`,
  );
  url.searchParams.set("appId", provider === "gmail" ? "mail" : "calendar");
  url.searchParams.set("scope", "user");
  if (options.suite) url.searchParams.set("suite", options.suite);
  if (options.requestedScopes) {
    url.searchParams.set("requestedScopes", options.requestedScopes.join(" "));
  }
  return runFlow(url.href, provider, options.untick ?? []);
}

async function runFlow(
  startUrl: string,
  provider: "gmail" | "google_calendar" | "google_drive",
  untick: string[],
) {
  const started = (await handleWorkspaceProviderOAuthStart(
    event(startUrl),
    provider,
  )) as Response;
  expect(started).toBeInstanceOf(Response);
  const location = new URL(
    required(started.headers.get("Location"), "Location header"),
  );
  const requested = required(location.searchParams.get("scope"), "scope").split(
    " ",
  );
  const cookie = required(
    started.headers
      .getSetCookie()
      .find((c) => c.startsWith("an_workspace_oauth_")),
    "flow cookie",
  ).split(";", 1)[0];
  stubGoogle({
    includeGranted:
      location.searchParams.get("include_granted_scopes") === "true",
    requested,
    untick,
  });
  const callback = new URL(
    required(location.searchParams.get("redirect_uri"), "redirect_uri"),
  );
  callback.searchParams.set("code", "stub-code");
  callback.searchParams.set(
    "state",
    required(location.searchParams.get("state"), "state"),
  );
  const response = await handleWorkspaceProviderOAuthCallback(
    event(callback.href, cookie),
    provider,
  );
  return { requested, location, response };
}

function required<T>(value: T | null | undefined, name: string): T {
  if (value === null || value === undefined) {
    throw new Error(`Expected ${name} in the OAuth flow`);
  }
  return value;
}

function readyFor(
  appId: string,
  provider: "gmail" | "google_calendar" | "google_drive",
): Promise<boolean> {
  return runWithRequestContext(
    { userEmail: OWNER, orgId: ORG },
    async () =>
      (
        await resolveWorkspaceConnectionForApp({
          appId,
          provider,
          requireConnected: true,
        })
      ).available,
  );
}

beforeAll(async () => {
  previousSecretsKey = process.env.SECRETS_ENCRYPTION_KEY;
  process.env.SECRETS_ENCRYPTION_KEY = "google-suite-test-key";
  pglite = await createTestPglite({ reuseEmptyBootstrap: true });
  sharedClient = {
    async execute(arg) {
      const sql = typeof arg === "string" ? arg : arg.sql;
      const args = typeof arg === "string" ? [] : (arg.args ?? []);
      const stmt = await pglite.prepare(sql);
      if (/^\s*select/i.test(sql)) {
        const rows = (await stmt.all(...args)) as Record<string, unknown>[];
        return { rows, rowsAffected: 0 };
      }
      const result = await stmt.run(...args);
      return { rows: [], rowsAffected: Number(result.changes) };
    },
  };
});

beforeEach(async () => {
  vi.stubEnv("BETTER_AUTH_SECRET", "google-suite-test-oauth-secret");
  registerLabs(CORE_LABS);
  googleHolds = new Set();
  mocks.getSession.mockResolvedValue({ email: OWNER });
  mocks.getOrgContext.mockResolvedValue({
    orgId: ORG,
    email: OWNER,
    role: "owner",
  });
  mocks.resolveSecret.mockResolvedValue("stub-client-value");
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

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  resetAppConfigForTests();
  vi.clearAllMocks();
});

afterAll(async () => {
  if (previousSecretsKey === undefined)
    delete process.env.SECRETS_ENCRYPTION_KEY;
  else process.env.SECRETS_ENCRYPTION_KEY = previousSecretsKey;
});

describe("one Google account across Mail, Calendar and Drive", () => {
  it("with the lab off, Calendar needs its own consent after Mail connects Gmail", async () => {
    await setUserLab(OWNER, GOOGLE_SUITE_LAB.key, false, { orgId: ORG });

    const { requested } = await connect("gmail");

    expect(requested).not.toContain(CALENDAR_API);
    expect(await readyFor("mail", "gmail")).toBe(true);
    expect(await readyFor("calendar", "google_calendar")).toBe(false);
  });

  it("with the lab on (the default), one Gmail consent also makes Calendar ready", async () => {
    const { requested } = await connect("gmail");

    expect(requested).toEqual(
      expect.arrayContaining([GMAIL_API, CALENDAR_API]),
    );
    expect(requested).not.toContain(DRIVE_API);
    expect(await readyFor("mail", "gmail")).toBe(true);
    expect(await readyFor("calendar", "google_calendar")).toBe(true);
    expect(await readyFor("content", "google_drive")).toBe(false);
  });

  it("works the other way round: Calendar first makes Gmail ready", async () => {
    await connect("google_calendar");

    expect(await readyFor("calendar", "google_calendar")).toBe(true);
    expect(await readyFor("mail", "gmail")).toBe(true);
  });

  it("serves a third consumer from the same consent when Drive is named", async () => {
    const { requested } = await connect("gmail", {
      suite: "gmail,google_calendar,google_drive",
    });

    expect(requested).toEqual(
      expect.arrayContaining([GMAIL_API, CALENDAR_API, DRIVE_API]),
    );
    expect(await readyFor("mail", "gmail")).toBe(true);
    expect(await readyFor("calendar", "google_calendar")).toBe(true);
    expect(await readyFor("content", "google_drive")).toBe(true);
    const tokens = await getOAuthTokens("google", OWNER, OWNER);
    expect(String(tokens?.scope)).toContain(DRIVE_API);
    const connections = await runWithRequestContext(
      { userEmail: OWNER, orgId: ORG },
      () => listWorkspaceConnections(),
    );
    expect(connections.map((c) => c.provider).sort()).toEqual([
      "gmail",
      "google_calendar",
      "google_drive",
    ]);
  });

  it("widens a connect that names its own scopes, as Mail does for Gmail", async () => {
    const { requested } = await connectWith("gmail", {
      requestedScopes: ["openid", "email", GMAIL_API],
    });

    expect(requested).toContain(CALENDAR_API);
    expect(await readyFor("mail", "gmail")).toBe(true);
    expect(await readyFor("calendar", "google_calendar")).toBe(true);
  });

  it("keeps each connection to its own scopes", async () => {
    await connect("gmail");

    const connections = await runWithRequestContext(
      { userEmail: OWNER, orgId: ORG },
      () => listWorkspaceConnections(),
    );
    const gmail = required(
      connections.find((c) => c.provider === "gmail"),
      "gmail connection",
    );
    const calendar = required(
      connections.find((c) => c.provider === "google_calendar"),
      "calendar connection",
    );
    expect(gmail.scopes).not.toContain(CALENDAR_API);
    expect(calendar.scopes).not.toContain(GMAIL_API);
  });

  it("does not mark a service ready when the user unticks its access", async () => {
    await connect("gmail", { untick: [CALENDAR_API] });

    expect(await readyFor("mail", "gmail")).toBe(true);
    expect(await readyFor("calendar", "google_calendar")).toBe(false);
    const [account] = await runWithRequestContext(
      { userEmail: OWNER, orgId: ORG },
      () => listGoogleAccountSummaries(OWNER),
    );
    expect(
      account.services.find((s) => s.providerId === "google_calendar")?.state,
    ).toBe("needs_access");
    expect(account.services.find((s) => s.providerId === "gmail")?.state).toBe(
      "connected",
    );
  });

  it("asks Google once more on the same account when Gmail is left unticked", async () => {
    const first = await connect("gmail", { untick: [GMAIL_API] });

    expect(await readyFor("mail", "gmail")).toBe(false);
    const retry = new URL(
      required(
        (first.response as Response).headers.get("Location"),
        "retry Location",
      ),
    );
    expect(retry.pathname).toBe("/_agent-native/connections/oauth/gmail/start");
    expect(retry.searchParams.get("targetAccountEmail")).toBe(OWNER);

    const second = await runFlow(retry.href, "gmail", []);

    expect(second.location.searchParams.get("login_hint")).toBe(OWNER);
    expect(second.location.searchParams.get("prompt")).toContain("consent");
    expect(await readyFor("mail", "gmail")).toBe(true);
    expect(
      new URL(
        required(
          (second.response as Response).headers.get("Location"),
          "return Location",
        ),
      ).pathname,
    ).not.toContain("/oauth/");
  });

  it("reports a failure when the second consent still leaves Gmail unticked", async () => {
    const first = await connect("gmail", { untick: [GMAIL_API] });
    const retry = required(
      (first.response as Response).headers.get("Location"),
      "retry Location",
    );

    const second = await runFlow(retry, "gmail", [GMAIL_API]);

    expect(second.response).toEqual({
      error: expect.stringContaining("Google did not grant the Gmail access"),
    });
    expect(await readyFor("mail", "gmail")).toBe(false);
  });

  it("hands a desktop-started consent from the system browser back to the app session", async () => {
    const { location, cookie, callback } = await startFromDesktop("t3code");
    expect(callback.pathname).toBe("/_agent-native/google/callback");

    const handoff = required(
      desktopOAuthHandoffResponse(event(callback.href)),
      "handoff page",
    );
    const html = await handoff.text();
    expect(handoff.headers.get("Cache-Control")).toBe("no-store");
    expect(html).toContain(
      `t3code://app/oauth-callback?${callback.search.slice(1).replaceAll("&", "&amp;")}`,
    );

    expect(desktopOAuthHandoffResponse(event(callback.href, cookie))).toBe(
      undefined,
    );
    stubGoogle({
      includeGranted: true,
      requested: required(location.searchParams.get("scope"), "scope").split(
        " ",
      ),
      untick: [],
    });
    await handleWorkspaceProviderOAuthCallback(
      event(callback.href, cookie),
      "gmail",
    );
    expect(await readyFor("mail", "gmail")).toBe(true);
  });

  it("never hands off to a link scheme outside the desktop app's own", async () => {
    const { callback } = await startFromDesktop("javascript");

    expect(desktopOAuthHandoffResponse(event(callback.href))).toBe(undefined);
  });

  it("leaves a connection the user disabled alone", async () => {
    await runWithRequestContext({ userEmail: OWNER, orgId: ORG }, () =>
      upsertWorkspaceConnection({
        provider: "google_calendar",
        accountId: OWNER,
        accountLabel: OWNER,
        status: "disabled",
        scopes: [],
        allowedUsers: [OWNER],
      }),
    );

    await connect("gmail");

    expect(await readyFor("calendar", "google_calendar")).toBe(false);
  });

  it("refuses a suite request that names a service outside Gmail, Calendar and Drive", async () => {
    const response = await handleWorkspaceProviderOAuthStart(
      event(
        "https://example.test/_agent-native/connections/oauth/gmail/start?appId=mail&scope=user&suite=gmail,bigquery",
      ),
      "gmail",
    );

    expect(response).toMatchObject({
      error: expect.stringContaining("Google suite"),
    });
  });

  it("refuses a suite request on a shared connection", async () => {
    const response = await handleWorkspaceProviderOAuthStart(
      event(
        "https://example.test/_agent-native/connections/oauth/gmail/start?appId=mail&scope=organization&suite=gmail,google_calendar",
      ),
      "gmail",
    );

    expect(response).toMatchObject({
      error: expect.stringContaining("personal"),
    });
  });
});
