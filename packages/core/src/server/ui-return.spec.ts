import { mockEvent } from "h3";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  signInDestinationPath,
  trustedUiReturnUrl,
  uiReturnHandler,
} from "./ui-return.js";

async function run(url: string, method = "GET"): Promise<Response> {
  const result = await uiReturnHandler(mockEvent(new Request(url, { method })));
  if (result instanceof Response) return result;
  throw new Error(`expected a redirect, got ${JSON.stringify(result)}`);
}

describe("UI sign-in return", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("forwards only to origins trusted with credentialed responses", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("CORS_ALLOWED_ORIGINS", "app.example.com");
    expect(trustedUiReturnUrl("https://app.example.com/inbox?x=1#t")).toBe(
      "https://app.example.com/inbox?x=1#t",
    );
    for (const target of [
      "https://evil.example/inbox",
      "http://app.example.com/inbox",
      "https://user:pw@app.example.com/",
      "javascript:alert(1)",
      "/inbox",
      undefined,
      ["https://app.example.com/"],
    ]) {
      expect(trustedUiReturnUrl(target)).toBeNull();
    }
  });

  it("redirects a trusted target and refuses an untrusted one", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("CORS_ALLOWED_ORIGINS", "https://app.example.com");
    const ok = await run(
      `https://api.example.com/_agent-native/auth/ui-return?to=${encodeURIComponent("https://app.example.com/inbox")}`,
    );
    expect(ok.status).toBe(302);
    expect(ok.headers.get("location")).toBe("https://app.example.com/inbox");

    const refused = await uiReturnHandler(
      mockEvent(
        new Request(
          `https://api.example.com/_agent-native/auth/ui-return?to=${encodeURIComponent("https://evil.example/")}`,
        ),
      ),
    );
    expect(refused).toMatchObject({
      error: expect.stringContaining("CORS_ALLOWED_ORIGINS"),
    });
  });
});

describe("the page sign-in leads to", () => {
  const UI_RETURN = "/_agent-native/auth/ui-return";
  const uiReturn = (target: string, route = UI_RETURN) =>
    `${route}?${new URLSearchParams({ to: target })}`;

  beforeEach(() => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("CORS_ALLOWED_ORIGINS", "https://app.example.com");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each([
    ["the app's own page", "/design/x?a=1#n", "", "/design/x?a=1#n"],
    ["a page under the base path", "/studio/design/x", "/studio", "/design/x"],
    ["the base path itself", "/studio?a=1", "/studio", "/?a=1"],
  ])("is %s without the base path", (_name, resumeHref, basePath, page) => {
    expect(signInDestinationPath(resumeHref, basePath)).toBe(page);
  });

  it("is the UI's page when the UI is on another trusted origin", () => {
    expect(
      signInDestinationPath(
        uiReturn("https://app.example.com/design/x?a=1&b=2#n"),
        "",
      ),
    ).toBe("/design/x?a=1&b=2#n");
  });

  it.each([
    ["the server's", "https://app.example.com/design/x"],
    ["both", "https://app.example.com/studio/design/x"],
  ])("leaves out a base path that is %s", (_name, target) => {
    expect(
      signInDestinationPath(uiReturn(target, `/studio${UI_RETURN}`), "/studio"),
    ).toBe("/design/x");
  });

  it("reads the UI's page through a custom framework prefix", () => {
    vi.stubEnv(
      "AGENT_NATIVE_CONFIG_RUNTIME_FRAMEWORK_ROUTE_PREFIX",
      "/_platform",
    );
    expect(
      signInDestinationPath(
        uiReturn(
          "https://app.example.com/design/x",
          "/_platform/auth/ui-return",
        ),
        "",
      ),
    ).toBe("/design/x");
  });

  it.each([
    "https://evil.example/design/x",
    "http://app.example.com/design/x",
    "https://user:pw@app.example.com/design/x",
    "//evil.example/design/x",
    "javascript:alert(1)",
    "/design/x",
  ])("never reads a page out of the refused target %s", (target) => {
    expect(signInDestinationPath(uiReturn(target), "")).toBe(uiReturn(target));
  });

  it("ignores a target on any other route", () => {
    const resumeHref = "/inbox?to=https%3A%2F%2Fapp.example.com%2Fdesign%2Fx";
    expect(signInDestinationPath(resumeHref, "")).toBe(resumeHref);
  });
});
