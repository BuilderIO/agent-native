import { afterEach, describe, expect, it, vi } from "vitest";

import {
  collectOAuthRelayResult,
  getOAuthRelayEndpoints,
  openOAuthPopup,
  oauthPopupWaitingUrl,
  runOAuthRelayFlow,
  shouldUseOAuthRelay,
} from "./oauth-popup.js";

describe("OAuth popup", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("opens an HTTP waiting route instead of about:blank", () => {
    const open = vi.fn(() => ({}) as Window);
    vi.stubGlobal("window", {
      location: {
        href: "http://localhost:3000/content/settings",
        pathname: "/content/settings",
      },
      open,
    });

    expect(oauthPopupWaitingUrl()).toBe(
      "http://localhost:3000/_agent-native/oauth/popup",
    );
    expect(openOAuthPopup({ features: "width=640,height=760" })).not.toBeNull();
    expect(open).toHaveBeenCalledWith(
      "http://localhost:3000/_agent-native/oauth/popup",
      "_blank",
      "width=640,height=760",
    );
  });

  it("opens a caller-provided HTTP(S) start URL directly", () => {
    const open = vi.fn(() => ({}) as Window);
    vi.stubGlobal("window", {
      location: {
        href: "https://content.example.test/settings",
        pathname: "/settings",
      },
      open,
    });

    openOAuthPopup({ initialUrl: "/_agent-native/mcp/oauth/start" });

    expect(open).toHaveBeenCalledWith(
      "https://content.example.test/_agent-native/mcp/oauth/start",
      "_blank",
      undefined,
    );
  });

  it("does not open non-HTTP(S) URLs", () => {
    const open = vi.fn();
    vi.stubGlobal("window", {
      location: {
        href: "https://content.example.test/settings",
        pathname: "/settings",
      },
      open,
    });

    expect(openOAuthPopup({ initialUrl: "about:blank" })).toBeNull();
    expect(open).not.toHaveBeenCalled();
  });
});

const RELAY = {
  callbackUrl: "https://relay.example.test/oauth/relay/callback",
  resultUrl: "https://relay.example.test/oauth/relay/result",
};
const STATE = "relay-state-0123456789abcdefghijklmnop";

function relayAnswers(...bodies: Array<Record<string, unknown> | number>) {
  const queue = [...bodies];
  return vi.fn(async () => {
    const next = (queue.length > 1 ? queue.shift() : queue[0]) ?? 500;
    return typeof next === "number"
      ? new Response("{}", { status: next })
      : Response.json(next);
  });
}

function clock() {
  let at = 0;
  return {
    now: () => at,
    sleep: async (ms: number) => {
      at += ms;
    },
  };
}

describe("OAuth relay result collection", () => {
  it("polls past pending until the result is complete", async () => {
    const fetchImpl = relayAnswers(
      { status: "pending" },
      { status: "pending" },
      { status: "complete", code: "auth-code", iss: "https://issuer.test" },
    );
    const result = await collectOAuthRelayResult({
      resultUrl: RELAY.resultUrl,
      state: STATE,
      popup: { closed: false } as Window,
      fetchImpl,
      ...clock(),
    });

    expect(result).toEqual({
      status: "complete",
      code: "auth-code",
      iss: "https://issuer.test",
    });
    expect(fetchImpl).toHaveBeenCalledTimes(3);
    expect(fetchImpl).toHaveBeenCalledWith(
      RELAY.resultUrl,
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ state: STATE }),
        credentials: "omit",
      }),
    );
  });

  it("returns a provider error the relay stored", async () => {
    const result = await collectOAuthRelayResult({
      resultUrl: RELAY.resultUrl,
      state: STATE,
      popup: { closed: false } as Window,
      fetchImpl: relayAnswers({
        status: "error",
        error: "access_denied",
        errorDescription: "User said no",
      }),
      ...clock(),
    });

    expect(result).toEqual({
      status: "error",
      error: "access_denied",
      errorDescription: "User said no",
    });
  });

  it("keeps polling through the grace window after the popup closes", async () => {
    const popup = { closed: true } as Window;
    const fetchImpl = relayAnswers({ status: "pending" });
    const result = await collectOAuthRelayResult({
      resultUrl: RELAY.resultUrl,
      state: STATE,
      popup,
      fetchImpl,
      intervalMs: 1_000,
      closedGraceMs: 3_000,
      ...clock(),
    });

    expect(result).toEqual({ status: "closed" });
    expect(fetchImpl).toHaveBeenCalledTimes(4);
  });

  it("collects a result that lands just after the popup closes", async () => {
    const result = await collectOAuthRelayResult({
      resultUrl: RELAY.resultUrl,
      state: STATE,
      popup: { closed: true } as Window,
      fetchImpl: relayAnswers(
        { status: "pending" },
        { status: "complete", code: "late-code" },
      ),
      ...clock(),
    });

    expect(result).toEqual({ status: "complete", code: "late-code" });
  });

  it("times out when the relay stays pending, retrying transient failures", async () => {
    const fetchImpl = relayAnswers(503, 429, { status: "pending" });
    const result = await collectOAuthRelayResult({
      resultUrl: RELAY.resultUrl,
      state: STATE,
      popup: { closed: false } as Window,
      fetchImpl,
      intervalMs: 1_000,
      timeoutMs: 10_000,
      ...clock(),
    });

    expect(result).toEqual({ status: "timeout" });
    expect(fetchImpl).toHaveBeenCalledTimes(11);
  });

  it("stops when the relay refuses the state", async () => {
    const result = await collectOAuthRelayResult({
      resultUrl: RELAY.resultUrl,
      state: STATE,
      popup: { closed: false } as Window,
      fetchImpl: relayAnswers(400),
      ...clock(),
    });

    expect(result).toEqual({ status: "refused", httpStatus: 400 });
  });

  it("stops without another poll once the attempt is cancelled", async () => {
    let cancelled = false;
    const fetchImpl = vi.fn(async () => {
      cancelled = true;
      return Response.json({ status: "pending" });
    });
    const result = await collectOAuthRelayResult({
      resultUrl: RELAY.resultUrl,
      state: STATE,
      popup: { closed: false } as Window,
      fetchImpl,
      isCancelled: () => cancelled,
      ...clock(),
    });

    expect(result).toEqual({ status: "cancelled" });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
});

describe("OAuth relay flow", () => {
  function popupStub() {
    return {
      closed: false,
      location: { href: "about:blank" },
      close: vi.fn(),
    } as unknown as Window & { close: ReturnType<typeof vi.fn> };
  }

  it("navigates the popup, redeems the code on the app callback, and closes the popup", async () => {
    const popup = popupStub();
    const fetchImpl = vi.fn(async (url: string) =>
      url === RELAY.resultUrl
        ? Response.json({ status: "complete", code: "auth-code" })
        : Response.json({ ok: true }),
    );
    const result = await runOAuthRelayFlow({
      popup,
      relay: RELAY,
      start: async () => ({
        authorizationUrl: "https://auth.example.test/authorize",
        state: STATE,
      }),
      redeemUrl: "https://app.example.test/_agent-native/builder/callback",
      fetchImpl: fetchImpl as unknown as typeof fetch,
      ...clock(),
    });

    expect(result).toEqual({ status: "connected" });
    expect(popup.location.href).toBe("https://auth.example.test/authorize");
    expect(fetchImpl).toHaveBeenLastCalledWith(
      "https://app.example.test/_agent-native/builder/callback",
      expect.objectContaining({
        method: "POST",
        credentials: "include",
        body: JSON.stringify({ state: STATE, code: "auth-code" }),
      }),
    );
    expect(popup.close).toHaveBeenCalled();
  });

  it("reports the server's message when the app callback rejects the redeem", async () => {
    const popup = popupStub();
    const fetchImpl = vi.fn(async (url: string) =>
      url === RELAY.resultUrl
        ? Response.json({ status: "complete", code: "auth-code" })
        : Response.json(
            { error: "Builder.io setup could not be verified." },
            { status: 403 },
          ),
    );
    const result = await runOAuthRelayFlow({
      popup,
      relay: RELAY,
      start: async () => ({
        authorizationUrl: "https://auth.example.test/authorize",
        state: STATE,
      }),
      redeemUrl: "https://app.example.test/callback",
      fetchImpl: fetchImpl as unknown as typeof fetch,
      ...clock(),
    });

    expect(result).toEqual({
      status: "failed",
      stage: "redeem",
      message: "Builder.io setup could not be verified.",
    });
    expect(popup.close).toHaveBeenCalled();
  });

  it("closes the popup without polling when the start fails", async () => {
    const popup = popupStub();
    const fetchImpl = vi.fn();
    const result = await runOAuthRelayFlow({
      popup,
      relay: RELAY,
      start: async () => {
        throw new Error("OAuth start failed (403).");
      },
      redeemUrl: "https://app.example.test/callback",
      fetchImpl: fetchImpl as unknown as typeof fetch,
      ...clock(),
    });

    expect(result).toEqual({
      status: "failed",
      stage: "start",
      message: "OAuth start failed (403).",
    });
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(popup.close).toHaveBeenCalled();
  });
});

describe("OAuth relay selection", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function stubWindow(
    config: Record<string, unknown> | undefined,
    framed: boolean,
  ) {
    const self = {};
    vi.stubGlobal("window", {
      self,
      top: framed ? {} : self,
      __AGENT_NATIVE_CONFIG__: config,
    });
  }

  it("is off when the deployment projects no relay, even when framed", () => {
    stubWindow({ appHomePath: "/" }, true);
    expect(shouldUseOAuthRelay()).toBe(false);
  });

  it("is off for a top-level window even when a relay is configured", () => {
    stubWindow({ oauthRelayUrl: "https://relay.example.test/r" }, false);
    expect(shouldUseOAuthRelay()).toBe(false);
  });

  it("derives both endpoints from the projected base when framed", () => {
    stubWindow({ oauthRelayUrl: "https://relay.example.test/r/" }, true);
    expect(shouldUseOAuthRelay()).toBe(true);
    expect(getOAuthRelayEndpoints()).toEqual({
      callbackUrl: "https://relay.example.test/r/callback",
      resultUrl: "https://relay.example.test/r/result",
    });
  });

  it("ignores a non-HTTPS relay", () => {
    stubWindow({ oauthRelayUrl: "http://relay.example.test/r" }, true);
    expect(shouldUseOAuthRelay()).toBe(false);
  });
});
