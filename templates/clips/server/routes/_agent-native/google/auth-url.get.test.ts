import { beforeEach, describe, expect, it, vi } from "vitest";

const h3 = vi.hoisted(() => ({
  getQuery: vi.fn(),
  getHeader: vi.fn(),
  getMethod: vi.fn(),
}));

vi.mock("@agent-native/core/server", () => ({
  startGoogleVerification: vi.fn(
    async () => new Response(null, { status: 403 }),
  ),
  DESKTOP_OAUTH_HANDOFF_HEADER: "x-agent-native-oauth-handoff",
  desktopOAuthHandoffScheme: (value: unknown) =>
    value === "agentnative-app" ? value : undefined,
  encodeOAuthState: vi.fn(() => "encoded-state"),
  getSession: vi.fn(async () => null),
  isElectron: vi.fn(() => true),
  resolveGoogleSignInCredentials: vi.fn(() => ({
    clientId: "client-id",
    clientSecret: "client-secret",
  })),
  resolveOAuthRedirectUri: vi.fn(
    () => "https://labs.agent-native.com/_agent-native/google/callback",
  ),
  wrapNetlifyPreviewGoogleOAuthState: vi.fn((_event, state) => state),
  registerDesktopExchange: vi.fn(async () => "verifier-hash"),
  prepareDesktopOAuthBrowserBinding: vi.fn(() => "binding-hash"),
  safeReturnPath: vi.fn((value: string) => value),
}));

vi.mock("h3", () => ({
  defineEventHandler: (handler: unknown) => handler,
  getQuery: h3.getQuery,
  getHeader: h3.getHeader,
  getMethod: h3.getMethod,
  setResponseStatus: vi.fn(),
}));

vi.mock("../../../lib/google-calendar-client.js", () => ({
  GOOGLE_AUTH_URL: "https://accounts.google.com/o/oauth2/v2/auth",
  GOOGLE_CALENDAR_SCOPES: [],
  resolveGoogleOAuthCredentialCandidates: vi.fn(async () => []),
}));

vi.mock("../../../lib/google-calendar-oauth.js", () => ({
  CLIPS_GOOGLE_OAUTH_APP_ID: "clips",
}));

const { default: authUrl } = await import("./auth-url.get.js");
const core = await import("@agent-native/core/server");

function request(
  headers: Record<string, string>,
  query: Record<string, string>,
) {
  h3.getMethod.mockReturnValue("POST");
  h3.getQuery.mockReturnValue({ desktop: "1", flow_id: "flow-1", ...query });
  h3.getHeader.mockImplementation((_event: unknown, name: string) =>
    name === "x-agent-native-desktop-verifier"
      ? "verifier"
      : headers[name.toLowerCase()],
  );
}

describe("Clips Google sign-in start from Desktop", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("delegates verification without starting a normal sign-in", async () => {
    h3.getMethod.mockReturnValue("GET");
    h3.getQuery.mockReturnValue({ verification: "1" });
    const response = await authUrl({} as never);
    expect(response).toMatchObject({ status: 403 });
    expect(core.startGoogleVerification).toHaveBeenCalledOnce();
    expect(core.resolveGoogleSignInCredentials).not.toHaveBeenCalled();
  });
  it("marks a Desktop flow for the system browser and binds it to the app view", async () => {
    request({ "x-agent-native-oauth-handoff": "agentnative-app" }, {});
    await authUrl({} as never);
    expect(core.prepareDesktopOAuthBrowserBinding).toHaveBeenCalledOnce();
    expect(core.registerDesktopExchange).toHaveBeenCalledWith(
      "flow-1",
      "verifier",
      "binding-hash",
    );
    expect(core.encodeOAuthState).toHaveBeenCalledWith(
      expect.objectContaining({
        desktopVerifierHash: "verifier-hash",
        desktopBrowserBindingHash: "binding-hash",
        handoffScheme: "agentnative-app",
      }),
    );
  });

  it("keeps other desktop clients and unknown schemes on the existing flow", async () => {
    request({}, {});
    await authUrl({} as never);
    request({ "x-agent-native-oauth-handoff": "evil-scheme" }, {});
    await authUrl({} as never);
    expect(core.prepareDesktopOAuthBrowserBinding).not.toHaveBeenCalled();
    expect(core.registerDesktopExchange).toHaveBeenCalledWith(
      "flow-1",
      "verifier",
    );
    const calls = vi.mocked(core.encodeOAuthState).mock.calls as unknown as [
      Record<string, unknown>,
    ][];
    expect(calls).toHaveLength(2);
    for (const [state] of calls) {
      expect(state.handoffScheme).toBeUndefined();
      expect(state.desktopBrowserBindingHash).toBeUndefined();
    }
  });

  it("does not hand off the embedded webview flow", async () => {
    request(
      { "x-agent-native-oauth-handoff": "agentnative-app" },
      { webview: "1" },
    );
    await authUrl({} as never);
    expect(core.encodeOAuthState).toHaveBeenCalledWith(
      expect.objectContaining({
        desktopWebview: true,
        desktopBrowserBindingHash: "binding-hash",
        handoffScheme: undefined,
      }),
    );
  });
});
