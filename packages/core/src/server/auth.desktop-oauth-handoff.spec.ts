import { createHash } from "node:crypto";

import type { H3Event } from "h3";
import { describe, expect, it } from "vitest";

import { desktopOAuthHandoffResponse } from "./auth.js";
import { encodeOAuthState } from "./google-oauth.js";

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

describe("desktop OAuth handoff", () => {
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
});
