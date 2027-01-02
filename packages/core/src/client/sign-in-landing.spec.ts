import { afterEach, describe, expect, it, vi } from "vitest";

import {
  defineAppConfig,
  resetAppConfigForTests,
} from "../app-config/index.js";
import {
  decodeContinuation,
  signInJourney,
} from "../shared/sign-in-journey.js";
import { signInLandingLoader } from "./sign-in-landing.js";

describe("signInLandingLoader", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    resetAppConfigForTests();
  });

  it("opens the app's configured home when the loader runs on the server", () => {
    vi.stubEnv("VITE_AGENT_NATIVE_WORKSPACE", "1");
    vi.stubEnv("VITE_APP_BASE_PATH", "/triage-app");
    defineAppConfig({ app: { homePath: "/triage" } });

    const response = signInLandingLoader({
      request: new Request("https://workspace.example/triage-app"),
    });

    expect(response?.headers.get("location")).toBe("/triage-app/triage");
  });

  it("renders a server-side root home configured by the app in place", () => {
    vi.stubEnv("VITE_AGENT_NATIVE_WORKSPACE", "1");
    vi.stubEnv("VITE_APP_BASE_PATH", "/starter");
    defineAppConfig({ app: { homePath: "/" } });

    expect(
      signInLandingLoader({
        request: new Request("https://workspace.example/starter"),
      }),
    ).toBeNull();
  });

  it.each([
    "",
    "?filter=unread#item",
    "?return=/sample",
    "?c=nested&return=/sample",
    "?name=%E2%9C%93&filter=a%26b",
  ])("reaches auth first with root query treated as home data %s", (suffix) => {
    vi.stubEnv("VITE_AGENT_NATIVE_WORKSPACE", "1");
    vi.stubEnv("VITE_APP_BASE_PATH", "/sample");
    const response = signInLandingLoader({
      request: new Request(`https://workspace.example/sample${suffix}`),
      authFirst: true,
    });
    const location = new URL(
      response!.headers.get("location")!,
      "https://workspace.example",
    );
    expect(location.pathname).toBe("/sign-in");
    expect(decodeContinuation(location.searchParams.get("c"), "/sample")).toBe(
      `/sample/home${suffix}`,
    );
    expect(
      signInJourney({
        at: location.pathname + location.search,
        continuation: location.searchParams.get("c"),
        basePath: "/sample",
        homePath: "/home",
      }).resumeHref,
    ).toBe(`/sample/home${suffix}`);
    expect(response!.headers.get("X-Remix-Reload-Document")).toBe("true");
    expect(response!.headers.get("x-agent-native-ssr-key")).toBe("query");
  });

  it("bounds an oversized auth-first continuation at the configured home", () => {
    vi.stubEnv("VITE_AGENT_NATIVE_WORKSPACE", "1");
    vi.stubEnv("VITE_APP_BASE_PATH", "/sample");
    const response = signInLandingLoader({
      request: new Request(
        `https://workspace.example/sample?filter=${"x".repeat(600)}`,
      ),
      authFirst: true,
    });
    const location = new URL(
      response!.headers.get("location")!,
      "https://workspace.example",
    );
    expect(location.pathname).toBe("/sign-in");
    expect(decodeContinuation(location.searchParams.get("c"), "/sample")).toBe(
      "/sample/home",
    );
  });

  it("keeps an auth-first app's root home available", () => {
    vi.stubEnv("VITE_AGENT_NATIVE_WORKSPACE", "1");
    vi.stubEnv("VITE_APP_BASE_PATH", "/sample");
    vi.stubGlobal("window", {
      location: { pathname: "/sample" },
      __AGENT_NATIVE_CONFIG__: { appHomePath: "/" },
    });
    expect(signInLandingLoader({ authFirst: true })).toBeNull();
  });

  it("does not apply auth-first workspace handling to standalone entry", () => {
    vi.stubEnv("VITE_AGENT_NATIVE_WORKSPACE", "0");
    vi.stubEnv("VITE_APP_BASE_PATH", "/sample");
    expect(
      signInLandingLoader({ authFirst: true })!.headers.get("location"),
    ).toBe("/sign-in");
  });

  it("returns a router-relative document redirect for a mounted app", () => {
    vi.stubEnv("VITE_APP_BASE_PATH", "/account-expert");

    const response = signInLandingLoader();

    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("/sign-in");
    expect(response.headers.get("X-Remix-Reload-Document")).toBe("true");
  });

  it("opens the mounted home directly in a shared workspace", () => {
    vi.stubEnv("VITE_AGENT_NATIVE_WORKSPACE", "1");
    vi.stubEnv("VITE_APP_BASE_PATH", "/mail");

    const response = signInLandingLoader("/home");

    expect(response?.status).toBe(302);
    expect(response?.headers.get("location")).toBe("/home");
    expect(response?.headers.get("X-Remix-Reload-Document")).toBe("true");
  });

  it("uses the workspace home when React Router supplies loader arguments", () => {
    vi.stubEnv("VITE_AGENT_NATIVE_WORKSPACE", "1");
    vi.stubEnv("VITE_APP_BASE_PATH", "/sample");
    expect(
      signInLandingLoader({
        request: new Request("https://workspace.example/sample"),
      })!.headers.get("location"),
    ).toBe("/home");
  });

  it("drops the router's _routes param from the home handoff", () => {
    vi.stubEnv("VITE_AGENT_NATIVE_WORKSPACE", "1");
    vi.stubEnv("VITE_APP_BASE_PATH", "/sample");
    const response = signInLandingLoader({
      request: new Request(
        "https://workspace.example/sample.data?_routes=routes%2F_index&filter=unread",
      ),
    });
    expect(response?.headers.get("location")).toBe("/home?filter=unread");
  });

  it("preserves workspace entry queries and fragments in the direct home handoff", () => {
    vi.stubEnv("VITE_AGENT_NATIVE_WORKSPACE", "1");
    vi.stubEnv("VITE_APP_BASE_PATH", "/sample");
    const response = signInLandingLoader({
      request: new Request(
        "https://workspace.example/sample?filter=unread#item",
      ),
    });
    expect(response?.headers.get("location")).toBe("/home?filter=unread#item");
    expect(response!.headers.get("x-agent-native-ssr-key")).toBe("query");
  });

  it.each([
    ["/inbox", "/inbox"],
    ["/", null],
  ])(
    "resolves the injected workspace home %s without a separate auth document",
    (homePath, location) => {
      vi.stubEnv("VITE_AGENT_NATIVE_WORKSPACE", "1");
      vi.stubEnv("VITE_APP_BASE_PATH", "/sample");
      vi.stubGlobal("window", {
        location: { pathname: "/sample" },
        __AGENT_NATIVE_CONFIG__: { appHomePath: homePath },
      });
      expect(signInLandingLoader()?.headers.get("location") ?? null).toBe(
        location,
      );
    },
  );

  it("uses an app's workspace-manifest home without importing a template catalog", () => {
    vi.stubEnv("VITE_AGENT_NATIVE_WORKSPACE", "1");
    vi.stubEnv("VITE_APP_BASE_PATH", "/sample");
    vi.stubEnv("VITE_AGENT_NATIVE_WORKSPACE_APP_ID", "sample");
    vi.stubEnv(
      "VITE_AGENT_NATIVE_WORKSPACE_APPS_JSON",
      JSON.stringify({ apps: [{ id: "sample", homePath: "/inbox" }] }),
    );
    expect(signInLandingLoader()?.headers.get("location")).toBe("/inbox");
  });

  it("keeps standalone home entry on the sign-in journey", () => {
    vi.stubEnv("VITE_AGENT_NATIVE_WORKSPACE", "0");
    vi.stubEnv("VITE_APP_BASE_PATH", "/mail");
    expect(signInLandingLoader("/home")!.headers.get("location")).toBe(
      "/sign-in",
    );
  });

  it("preserves a workspace's explicit remote API sign-in journey", () => {
    vi.stubEnv("VITE_AGENT_NATIVE_WORKSPACE", "1");
    vi.stubEnv("VITE_APP_BASE_PATH", "/mail");
    vi.stubGlobal("__AGENT_NATIVE_APP_CONFIG__", {
      runtime: { apiBaseUrl: "https://api.example.test/mail" },
    });
    const response = signInLandingLoader(
      "/home",
      new Request("https://ui.example.test/mail"),
    );
    const target = new URL(response!.headers.get("location")!);
    expect(target.origin).toBe("https://api.example.test");
    expect(target.pathname).toBe("/mail/sign-in");
    const continuation = decodeContinuation(
      target.searchParams.get("c"),
      "/mail",
    );
    const uiReturn = new URL(continuation!, target.origin);
    expect(uiReturn.searchParams.get("to")).toBe(
      "https://ui.example.test/mail/home",
    );
  });

  it.each([
    "//outside.test/home",
    "/\\outside.test/home",
    "/home\nnext",
    "/home?next=outside",
    "/home#next",
    "/home\x7f",
  ])("does not use an unsafe workspace home %j", (home) => {
    vi.stubEnv("VITE_AGENT_NATIVE_WORKSPACE", "1");
    vi.stubEnv("VITE_APP_BASE_PATH", "/mail");
    expect(signInLandingLoader(home)?.headers.get("location")).toBe("/sign-in");
  });

  it("leaves the root route available when it is the configured app home", () => {
    expect(signInLandingLoader("/")).toBeNull();
  });
});
