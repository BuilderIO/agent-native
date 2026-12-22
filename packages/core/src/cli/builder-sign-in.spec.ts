import { beforeEach, describe, expect, it, vi } from "vitest";

const oauth = vi.hoisted(() => ({
  startBuilderOAuthSignIn: vi.fn(),
  exchangeBuilderOAuthSignIn: vi.fn(),
}));

vi.mock("../server/builder-oauth.js", () => oauth);

import { signInToBuilder } from "./builder-sign-in.js";

const ISSUER = "https://mcp.builder.io";
const REVOKE = `${ISSUER}/oauth/revoke`;

function credentials() {
  return {
    serverUrl: "https://api.builder.io",
    clientInformation: { client_id: "client-1" },
    discoveryState: {
      authorizationServerMetadata: { revocation_endpoint: REVOKE },
    },
    tokens: {
      access_token: "access-1",
      refresh_token: "refresh-1",
      token_type: "Bearer",
    },
  };
}

beforeEach(() => {
  oauth.startBuilderOAuthSignIn.mockReset();
  oauth.exchangeBuilderOAuthSignIn.mockReset();
  oauth.startBuilderOAuthSignIn.mockImplementation(
    async (input: { redirectUri: string; state: string }) => ({
      authorizationUrl: `${ISSUER}/oauth/authorize?${new URLSearchParams({
        redirect_uri: input.redirectUri,
        state: input.state,
      })}`,
      pending: { codeVerifier: "verifier", redirectUri: input.redirectUri },
    }),
  );
  oauth.exchangeBuilderOAuthSignIn.mockResolvedValue(credentials());
});

function callbackUrl(authorizationUrl: string, query: Record<string, string>) {
  const authorize = new URL(authorizationUrl);
  const back = new URL(authorize.searchParams.get("redirect_uri") ?? "");
  for (const [key, value] of Object.entries(query)) {
    back.searchParams.set(key, value);
  }
  return back;
}

function stateOf(authorizationUrl: string): string {
  return new URL(authorizationUrl).searchParams.get("state") ?? "";
}

describe("signInToBuilder", () => {
  it("opens Builder's sign-in and exchanges the code its page sends back", async () => {
    let page: Promise<Response> | undefined;
    const signIn = await signInToBuilder({
      log: vi.fn(),
      openUrl: (url) => {
        page = fetch(
          callbackUrl(url, {
            code: "code-1",
            state: stateOf(url),
            iss: ISSUER,
          }),
        );
      },
    });

    expect(signIn.token).toBe("access-1");
    const back = await page;
    expect(back?.status).toBe(200);
    expect(await back?.text()).toContain("Signed in to Builder");
    expect(oauth.startBuilderOAuthSignIn).toHaveBeenCalledWith({
      redirectUri: expect.stringMatching(
        /^http:\/\/127\.0\.0\.1:\d+\/callback$/,
      ),
      state: expect.any(String),
    });
    expect(oauth.exchangeBuilderOAuthSignIn).toHaveBeenCalledWith({
      code: "code-1",
      iss: ISSUER,
      pending: expect.objectContaining({ codeVerifier: "verifier" }),
    });
  });

  it("turns away a callback with another state and waits for the real one", async () => {
    let strayStatus = 0;
    await signInToBuilder({
      log: vi.fn(),
      openUrl: (url) => {
        void (async () => {
          const stray = await fetch(
            callbackUrl(url, { code: "forged", state: "someone-else" }),
          );
          strayStatus = stray.status;
          await fetch(
            callbackUrl(url, { code: "code-2", state: stateOf(url) }),
          );
        })();
      },
    });

    expect(strayStatus).toBe(400);
    expect(oauth.exchangeBuilderOAuthSignIn).toHaveBeenCalledOnce();
    expect(oauth.exchangeBuilderOAuthSignIn).toHaveBeenCalledWith(
      expect.objectContaining({ code: "code-2" }),
    );
  });

  it("stops when the person cancels on Builder's page", async () => {
    await expect(
      signInToBuilder({
        log: vi.fn(),
        openUrl: (url) => {
          void fetch(
            callbackUrl(url, { error: "access_denied", state: stateOf(url) }),
          );
        },
      }),
    ).rejects.toThrow("Builder sign-in didn't finish (access_denied).");
    expect(oauth.exchangeBuilderOAuthSignIn).not.toHaveBeenCalled();
  });

  it("gives up when Builder's page never comes back", async () => {
    await expect(
      signInToBuilder({ log: vi.fn(), openUrl: () => {}, timeoutMs: 50 }),
    ).rejects.toThrow("Builder's sign-in didn't come back");
  });

  it("revokes the refresh token and then the access token", async () => {
    const posts: URLSearchParams[] = [];
    const fetchImpl = vi.fn(
      async (url: string | URL | Request, init?: RequestInit) => {
        expect(String(url)).toBe(REVOKE);
        posts.push(new URLSearchParams(String(init?.body)));
        return new Response(null, { status: 200 });
      },
    ) as unknown as typeof fetch;
    const signIn = await signInToBuilder({
      log: vi.fn(),
      fetchImpl,
      openUrl: (url) => {
        void fetch(callbackUrl(url, { code: "code-3", state: stateOf(url) }));
      },
    });

    await signIn.revoke();
    expect(posts.map((body) => Object.fromEntries(body))).toEqual([
      {
        token: "refresh-1",
        token_type_hint: "refresh_token",
        client_id: "client-1",
      },
      {
        token: "access-1",
        token_type_hint: "access_token",
        client_id: "client-1",
      },
    ]);
  });

  it("reports a revoke Builder refuses", async () => {
    const fetchImpl = vi.fn(
      async () => new Response("nope", { status: 400 }),
    ) as unknown as typeof fetch;
    const signIn = await signInToBuilder({
      log: vi.fn(),
      fetchImpl,
      openUrl: (url) => {
        void fetch(callbackUrl(url, { code: "code-4", state: stateOf(url) }));
      },
    });

    await expect(signIn.revoke()).rejects.toThrow(
      "Builder refused to revoke the sign-in (400)",
    );
  });
});
