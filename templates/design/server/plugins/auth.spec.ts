import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  corePlugin: vi.fn(),
  createAuthPlugin: vi.fn((_options) => mocks.corePlugin),
  registerAuthPublicPaths: vi.fn(),
}));

vi.mock("@agent-native/core/server", () => ({
  createAuthPlugin: mocks.createAuthPlugin,
  registerAuthPublicPaths: mocks.registerAuthPublicPaths,
  registerBuilderBranchProject: vi.fn(),
  registerDelegatedBuilderCredentials: vi.fn(),
}));

import authPlugin from "./auth.js";

describe("design auth plugin", () => {
  it("lets signed-out viewers open presentation routes", () => {
    const nitroApp = { hooks: { hook: vi.fn() } };
    void authPlugin(nitroApp);
    expect(mocks.corePlugin).toHaveBeenCalledWith(nitroApp);
    expect(mocks.createAuthPlugin).toHaveBeenCalledWith(
      expect.objectContaining({
        workspaceAppPublicPaths: expect.arrayContaining(["/present"]),
      }),
    );
  });

  // oracle-change: Design's own access-status action is gone; the framework's status action answers signed-out viewers without a public path.
  it("lets signed-out viewers read designs, assets, and review comments", () => {
    expect(mocks.createAuthPlugin).toHaveBeenCalledWith(
      expect.objectContaining({
        publicPaths: expect.arrayContaining([
          "/_agent-native/actions/get-design",
          "/_agent-native/actions/list-design-native-assets",
          "/_agent-native/actions/list-review-comments",
        ]),
      }),
    );
  });

  it("lets cookie-less canvas frames load images through the proxy route", () => {
    expect(mocks.createAuthPlugin).toHaveBeenCalledWith(
      expect.objectContaining({
        publicPaths: expect.arrayContaining(["/api/canvas-image"]),
      }),
    );
  });

  it("lets a session-less external agent reach the agent-context endpoint", () => {
    expect(mocks.createAuthPlugin).toHaveBeenCalledWith(
      expect.objectContaining({
        publicPaths: expect.arrayContaining(["/api/design-agent-context.json"]),
      }),
    );
  });

  it("registers only the storyboard upload route for its own A2A verifier", () => {
    expect(mocks.registerAuthPublicPaths).toHaveBeenCalledOnce();
    expect(mocks.registerAuthPublicPaths).toHaveBeenCalledWith([
      "/api/session-replay-storyboard",
    ]);

    const options = mocks.createAuthPlugin.mock.calls[0]?.[0];
    expect(options.publicPaths).not.toContain("/api/session-replay-storyboard");
  });

  it("does not expose review comment mutations", () => {
    const options = mocks.createAuthPlugin.mock.calls[0]?.[0];

    expect(options.publicPaths).not.toEqual(
      expect.arrayContaining([
        "/_agent-native/actions/create-review-comment",
        "/_agent-native/actions/reply-review-comment",
        "/_agent-native/actions/resolve-review-thread",
        "/_agent-native/actions/delete-review-comment",
      ]),
    );
  });

  it("adds Builder identity without replacing Design's own sessions", async () => {
    vi.resetModules();
    vi.stubEnv("BUILDER_IDENTITY", "1");
    mocks.createAuthPlugin.mockClear();
    try {
      const { getBuilderIdentitySession } =
        await import("../lib/builder-identity.js");
      await import("./auth.js");
      const options = mocks.createAuthPlugin.mock.calls[0]?.[0];
      // A custom getSession would take over every session and the sign-in
      // routes, locking out everyone who is not a Builder user.
      expect(options.getSession).toBeUndefined();
      expect(options.getBrowserSession).toBeUndefined();
      expect(options.getAdditionalSession).toBe(getBuilderIdentitySession);
      expect(options.getAdditionalBrowserSession).toBe(
        getBuilderIdentitySession,
      );
      expect(options.clearAdditionalSession).toBeTypeOf("function");
    } finally {
      vi.unstubAllEnvs();
      vi.resetModules();
    }
  });
});
