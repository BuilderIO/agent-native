import { createHash } from "node:crypto";

import type { H3App, H3Event } from "h3";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("./better-auth-instance.js", () => ({
  getBetterAuth: vi.fn(async () => ({
    handler: vi.fn(async () => new Response("{}")),
    api: {
      getSession: vi.fn(async () => null),
      signInEmail: vi.fn(),
      signUpEmail: vi.fn(),
      signOut: vi.fn(),
    },
  })),
  getBetterAuthSync: vi.fn(() => undefined),
  ensureGoogleAuthIdentity: vi.fn(async () => false),
  getAuthSecret: vi.fn(() => "qa-desktop-get-oauth-handoff-secret"),
}));

import {
  autoMountAuth,
  COOKIE_NAME,
  desktopOAuthHandoffResponse,
} from "./auth.js";
import { decodeOAuthState, encodeOAuthState } from "./google-oauth.js";

const ORIGIN = "https://labs.agent-native.com";
const CALLBACK = `${ORIGIN}/_agent-native/google/callback`;

function state(
  overrides: Parameters<typeof encodeOAuthState>[0] | object = {},
) {
  return encodeOAuthState({
    redirectUri: CALLBACK,
    owner: "qa-owner@example.test",
    app: "mail-2",
    scope: "user",
    provider: "gmail",
    flowId: "flow-1",
    handoffScheme: "t3code",
    ...overrides,
  });
}

function callbackEvent(
  query: string,
  options: { path?: string; cookie?: string } = {},
) {
  const url = new URL(`${options.path ?? CALLBACK}${query}`);
  return {
    url,
    req: new Request(url, {
      headers: options.cookie ? { cookie: options.cookie } : {},
    }),
    res: { status: 200, headers: new Headers() },
  } as unknown as H3Event;
}

const query = (stateValue: string) =>
  `?${new URLSearchParams({ code: "auth-code", state: stateValue, scope: "email" })}`;

function mockRouteEvent(opts: {
  method?: string;
  url: string;
  headers?: Record<string, string>;
}): H3Event {
  const parsed = new URL(opts.url);
  const method = opts.method ?? "GET";
  const requestHeaders = new Headers({
    host: parsed.host,
    ...(opts.headers ?? {}),
  });
  const pathWithQuery = `${parsed.pathname}${parsed.search}`;
  return {
    req: {
      method,
      url: parsed.href,
      headers: requestHeaders,
    },
    url: parsed,
    res: {
      status: 200,
      headers: new Headers(),
    },
    node: {
      req: {
        method,
        url: pathWithQuery,
        headers: Object.fromEntries(requestHeaders.entries()),
      },
      res: {
        setHeader: vi.fn(),
        getHeader: vi.fn(),
        appendHeader: vi.fn(),
      },
    },
    headers: requestHeaders,
    context: {},
    path: pathWithQuery,
  } as unknown as H3Event;
}

type RouteHandler = (event: H3Event) => Promise<unknown>;

function createRouteCaptureApp(): {
  app: H3App;
  handlerFor: (path: string) => RouteHandler;
} {
  const routes = new Map<string, RouteHandler>();
  const app = {
    use: vi.fn((pathOrHandler: unknown, maybeHandler?: unknown) => {
      if (
        typeof pathOrHandler === "string" &&
        typeof maybeHandler === "function"
      ) {
        routes.set(pathOrHandler, maybeHandler as RouteHandler);
      }
    }),
  } as unknown as H3App;
  return {
    app,
    handlerFor: (path: string) => {
      const handler = routes.get(path);
      if (!handler) {
        throw new Error(`Expected mounted route ${path}`);
      }
      return handler;
    },
  };
}

function requiredParam(url: URL, name: string): string {
  const value = url.searchParams.get(name);
  if (!value) {
    throw new Error(`Expected query parameter ${name} in ${url.href}`);
  }
  return value;
}

describe("desktop OAuth handoff", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("sends the system browser's callback back to the desktop app", async () => {
    const search = query(state());

    const response = desktopOAuthHandoffResponse(callbackEvent(search));

    expect(response?.status).toBe(200);
    expect(response?.headers.get("Cache-Control")).toBe("no-store");
    expect(await response?.text()).toContain(
      `t3code://app/oauth-callback?${search.slice(1).replaceAll("&", "&amp;")}`,
    );
  });

  it("lets the app session that holds the flow cookie finish the callback", () => {
    expect(
      desktopOAuthHandoffResponse(
        callbackEvent(query(state()), {
          cookie: "an_workspace_oauth_gmail_flow-1=sealed",
        }),
      ),
    ).toBeUndefined();
  });

  it("hands back only signed, desktop-marked Google connection flows", () => {
    for (const search of [
      query(state({ handoffScheme: undefined })),
      query(state({ flowId: undefined })),
      query(state({ provider: "jira" })),
      query(state({ provider: undefined })),
      query(`${state().slice(0, -2)}xx`),
      "",
      "?code=auth-code",
    ]) {
      expect(
        desktopOAuthHandoffResponse(callbackEvent(search)),
      ).toBeUndefined();
    }
  });

  it("returns browser-bound account sign-in to the signed desktop app", async () => {
    const binding = "b".repeat(43);
    const accountOptions = {
      provider: undefined,
      desktop: true,
      desktopVerifierHash: "v".repeat(43),
      desktopBrowserBindingHash: createHash("sha256")
        .update(binding)
        .digest("base64url"),
      handoffScheme: "agentnative-app",
    };
    const search = query(state(accountOptions));
    const detached = desktopOAuthHandoffResponse(callbackEvent(search));
    expect(detached?.status).toBe(200);
    expect(await detached?.text()).toContain(
      "agentnative-app://app/oauth-callback?",
    );
    expect(
      desktopOAuthHandoffResponse(
        callbackEvent(search, {
          cookie: `an_desktop_oauth_binding=${binding}`,
        }),
      ),
    ).toBeUndefined();

    for (const changes of [
      { provider: "jira" },
      { desktop: false },
      { mobile: true },
      { desktopVerifierHash: undefined },
      { desktopBrowserBindingHash: undefined },
    ]) {
      expect(
        desktopOAuthHandoffResponse(
          callbackEvent(query(state({ ...accountOptions, ...changes }))),
        ),
      ).toBeUndefined();
    }
  });

  it("returns browser-bound GET account sign-in without a flowId to the signed desktop app", async () => {
    const binding = "g".repeat(43);
    const getAccountOptions = {
      provider: undefined,
      flowId: undefined,
      desktop: true,
      desktopVerifierHash: undefined,
      desktopBrowserBindingHash: createHash("sha256")
        .update(binding)
        .digest("base64url"),
      handoffScheme: "agentnative-app",
    };
    const search = query(state(getAccountOptions));
    const detached = desktopOAuthHandoffResponse(callbackEvent(search));
    expect(detached?.status).toBe(200);
    expect(detached?.headers.get("Cache-Control")).toBe("no-store");
    expect(await detached?.text()).toContain(
      "agentnative-app://app/oauth-callback?",
    );
    expect(
      desktopOAuthHandoffResponse(
        callbackEvent(search, {
          cookie: `an_desktop_oauth_binding=${binding}`,
        }),
      ),
    ).toBeUndefined();
    const wrongCookie = desktopOAuthHandoffResponse(
      callbackEvent(search, {
        cookie: `an_desktop_oauth_binding=${"x".repeat(43)}`,
      }),
    );
    expect(wrongCookie?.status).toBe(200);

    for (const changes of [
      { provider: "jira" },
      { desktop: false },
      { mobile: true },
      { desktopVerifierHash: "v".repeat(43) },
      { desktopBrowserBindingHash: undefined },
      { handoffScheme: undefined },
    ]) {
      expect(
        desktopOAuthHandoffResponse(
          callbackEvent(query(state({ ...getAccountOptions, ...changes }))),
        ),
      ).toBeUndefined();
    }
  });

  it("answers only on the shared Google callback", () => {
    expect(
      desktopOAuthHandoffResponse(
        callbackEvent(query(state()), {
          path: `${ORIGIN}/_agent-native/connections/oauth/gmail/callback`,
        }),
      ),
    ).toBeUndefined();
  });

  it("hands GET Google sign-in (JSON and 302 redirect) to the desktop system browser and binds callback cookies", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("GOOGLE_CLIENT_ID", "google-client");
    vi.stubEnv("GOOGLE_CLIENT_SECRET", "google-secret");
    vi.stubEnv("OAUTH_STATE_SECRET", "qa-desktop-get-oauth-handoff-secret");
    vi.stubEnv("BETTER_AUTH_SECRET", "qa-desktop-get-oauth-handoff-secret");
    vi.stubEnv("ACCESS_TOKEN", "");
    vi.stubEnv("ACCESS_TOKENS", "");

    const providerFetch = vi.fn().mockImplementation(async (url: string) => {
      if (String(url).includes("oauth2.googleapis.com/token")) {
        return Response.json({ access_token: "qa-google-access-token" });
      }
      return Response.json({
        id: "qa-get-handoff-account",
        email: "desktop-get-qa@example.test",
        verified_email: true,
      });
    });
    vi.stubGlobal("fetch", providerFetch);

    const { app, handlerFor } = createRouteCaptureApp();
    await autoMountAuth(app);
    const authUrlHandler = handlerFor("/_agent-native/google/auth-url");
    const callbackHandler = handlerFor("/_agent-native/google/callback");

    // 1. JSON GET flow (useInlineSignIn / in-app sign-in)
    const jsonInitiator = mockRouteEvent({
      url: "https://127.0.0.1/_agent-native/google/auth-url?return=%2Ftasks-2%2Fmy-issues",
      headers: {
        "user-agent":
          "Mozilla/5.0 Electron/44.10.1 AgentNativeDesktop/0.2.1563",
        "x-agent-native-oauth-handoff": "agentnative-app",
      },
    });
    const jsonResult = (await authUrlHandler(jsonInitiator)) as {
      url: string;
    };
    const jsonStateValue = requiredParam(new URL(jsonResult.url), "state");
    const jsonState = decodeOAuthState(
      jsonStateValue,
      "https://127.0.0.1/_agent-native/google/callback",
    );
    expect(jsonState).toMatchObject({
      ok: true,
      desktop: true,
      flowId: undefined,
      handoffScheme: "agentnative-app",
    });
    expect(jsonState.desktopBrowserBindingHash).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const jsonBindingCookie = (
      jsonInitiator.res.headers.get("set-cookie") ?? ""
    ).match(/(?:^|, )an_desktop_oauth_binding=([^;]+)/)?.[1];
    expect(jsonBindingCookie).toMatch(/^[A-Za-z0-9_-]{43}$/);

    const buildCallback = (stateValue: string, cookie?: string) =>
      mockRouteEvent({
        url: `https://127.0.0.1/_agent-native/google/callback?${new URLSearchParams(
          {
            code: "qa-get-code",
            state: stateValue,
          },
        )}`,
        headers: {
          "sec-fetch-mode": "navigate",
          ...(cookie
            ? { cookie, "user-agent": "AgentNativeDesktop/0.2.1563" }
            : {}),
        },
      });

    // System browser lacks binding cookie -> hands back to desktop without exchanging code
    const systemHandoff = (await callbackHandler(
      buildCallback(jsonStateValue),
    )) as Response;
    expect(systemHandoff.status).toBe(200);
    expect(systemHandoff.headers.get("cache-control")).toBe("no-store");
    await expect(systemHandoff.text()).resolves.toContain(
      "agentnative-app://app/oauth-callback?",
    );
    expect(providerFetch).not.toHaveBeenCalled();

    // Direct callback without handoffScheme still enforces browser-binding cookie
    const boundWithoutHandoff = encodeOAuthState({
      redirectUri: "https://127.0.0.1/_agent-native/google/callback",
      desktop: true,
      desktopBrowserBindingHash: jsonState.desktopBrowserBindingHash,
    });
    const missingCookieCallback = (await callbackHandler(
      buildCallback(boundWithoutHandoff),
    )) as Response;
    expect(missingCookieCallback.status).toBe(400);
    const wrongCookieCallback = (await callbackHandler(
      buildCallback(
        boundWithoutHandoff,
        `an_desktop_oauth_binding=${"z".repeat(43)}`,
      ),
    )) as Response;
    expect(wrongCookieCallback.status).toBe(400);
    expect(providerFetch).not.toHaveBeenCalled();

    // Returning desktop webview carries the binding cookie -> completes sign-in
    const desktopReturn = (await callbackHandler(
      buildCallback(
        jsonStateValue,
        `an_desktop_oauth_binding=${jsonBindingCookie}`,
      ),
    )) as Response;
    expect(desktopReturn.status).toBe(200);
    expect(desktopReturn.headers.get("cache-control")).toBe("no-store");
    await expect(desktopReturn.text()).resolves.toContain(
      'location.replace("/tasks-2/my-issues")',
    );
    expect(desktopReturn.headers.getSetCookie()).toEqual(
      expect.arrayContaining([
        expect.stringMatching(new RegExp(`^${COOKIE_NAME}=[^;]+;.*HttpOnly`)),
      ]),
    );
    expect(providerFetch).toHaveBeenCalledTimes(2);

    // 2. 302 redirect GET flow (?redirect=1) forwards both binding and cleared attribution cookies
    const redirectInitiator = mockRouteEvent({
      url: "https://127.0.0.1/_agent-native/google/auth-url?return=%2Fmail-2&redirect=1",
      headers: {
        "user-agent":
          "Mozilla/5.0 Electron/44.10.1 AgentNativeDesktop/0.2.1563",
        "x-agent-native-oauth-handoff": "agentnative-app",
        cookie: "an_mcp_signup=stale-context",
      },
    });
    const redirectResponse = (await authUrlHandler(
      redirectInitiator,
    )) as Response;
    expect(redirectResponse.status).toBe(302);
    const redirectLocation = redirectResponse.headers.get("location");
    if (!redirectLocation) {
      throw new Error("Expected Location header on 302 Google redirect");
    }
    const redirectState = decodeOAuthState(
      requiredParam(new URL(redirectLocation), "state"),
      "https://127.0.0.1/_agent-native/google/callback",
    );
    expect(redirectState).toMatchObject({
      ok: true,
      desktop: true,
      handoffScheme: "agentnative-app",
    });
    expect(redirectState.desktopBrowserBindingHash).toMatch(
      /^[A-Za-z0-9_-]{43}$/,
    );
    const redirectCookies = redirectResponse.headers.getSetCookie();
    expect(redirectCookies).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/^an_desktop_oauth_binding=[A-Za-z0-9_-]{43};/),
        expect.stringMatching(/^an_mcp_signup=.*Path=\//),
      ]),
    );

    // 3. Reusing an existing binding cookie keeps the same binding hash without re-minting
    const existingInitiator = mockRouteEvent({
      url: "https://127.0.0.1/_agent-native/google/auth-url?return=%2Fmail-2",
      headers: {
        "user-agent":
          "Mozilla/5.0 Electron/44.10.1 AgentNativeDesktop/0.2.1563",
        "x-agent-native-oauth-handoff": "agentnative-app",
        cookie: `an_desktop_oauth_binding=${jsonBindingCookie}`,
      },
    });
    const existingResult = (await authUrlHandler(existingInitiator)) as {
      url: string;
    };
    const existingState = decodeOAuthState(
      requiredParam(new URL(existingResult.url), "state"),
      "https://127.0.0.1/_agent-native/google/callback",
    );
    expect(existingState.desktopBrowserBindingHash).toBe(
      jsonState.desktopBrowserBindingHash,
    );
    expect(existingState.handoffScheme).toBe("agentnative-app");

    // 3b. POST desktop-exchange flow with handoff header preserves verifier and binding hashes
    const postInitiator = mockRouteEvent({
      method: "POST",
      url: "https://127.0.0.1/_agent-native/google/auth-url?desktop=1&flow_id=post-flow-1&return=%2Ftasks-2",
      headers: {
        "user-agent":
          "Mozilla/5.0 Electron/44.10.1 AgentNativeDesktop/0.2.1563",
        "x-agent-native-desktop-verifier": "v".repeat(32),
        "x-agent-native-oauth-handoff": "agentnative-app",
        cookie: `an_desktop_oauth_binding=${jsonBindingCookie}`,
      },
    });
    const postResult = (await authUrlHandler(postInitiator)) as { url: string };
    const postState = decodeOAuthState(
      requiredParam(new URL(postResult.url), "state"),
      "https://127.0.0.1/_agent-native/google/callback",
    );
    expect(postState).toMatchObject({
      ok: true,
      desktop: true,
      flowId: "post-flow-1",
      handoffScheme: "agentnative-app",
      desktopBrowserBindingHash: jsonState.desktopBrowserBindingHash,
    });
    expect(postState.desktopVerifierHash).toMatch(/^[A-Za-z0-9_-]{43}$/);

    // 4. Non-desktop, mobile, and untrusted handoff schemes never bind or emit handoffScheme
    for (const rejected of [
      {
        url: "https://127.0.0.1/_agent-native/google/auth-url?return=%2Ftasks-2",
        headers: {
          "user-agent": "Mozilla/5.0 Chrome/130.0.0.0",
          "x-agent-native-oauth-handoff": "agentnative-app",
        },
      },
      {
        url: "https://127.0.0.1/_agent-native/google/auth-url?return=%2Ftasks-2&mobile=1",
        headers: {
          "user-agent":
            "Mozilla/5.0 Electron/44.10.1 AgentNativeDesktop/0.2.1563",
          "x-agent-native-oauth-handoff": "agentnative-app",
        },
      },
      {
        url: "https://127.0.0.1/_agent-native/google/auth-url?return=%2Ftasks-2",
        headers: {
          "user-agent":
            "Mozilla/5.0 Electron/44.10.1 AgentNativeDesktop/0.2.1563",
          "x-agent-native-oauth-handoff": "javascript",
        },
      },
    ]) {
      const event = mockRouteEvent(rejected);
      const res = (await authUrlHandler(event)) as { url: string };
      const decoded = decodeOAuthState(
        requiredParam(new URL(res.url), "state"),
        "https://127.0.0.1/_agent-native/google/callback",
      );
      expect(decoded.handoffScheme).toBeUndefined();
      expect(decoded.desktopBrowserBindingHash).toBeUndefined();
      expect(event.res.headers.getSetCookie()).toEqual([]);
    }
  });
});
