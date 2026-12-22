import { afterEach, describe, expect, it, vi } from "vitest";

import {
  getSsrSessionBootstrapScriptBody,
  hasSessionHint,
  isSessionNavigationPending,
  navigateForSession,
  SESSION_INVALIDATION_STORAGE_KEY,
  SESSION_NAVIGATION_RELEASED_EVENT,
  SESSION_NAVIGATION_STALL_MS,
  SSR_SESSION_BOOTSTRAP_TIMEOUT_MS,
} from "./ssr-session-bootstrap.js";

describe("navigateForSession", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("releases a claim the page did not leave on, so a later navigation can claim", () => {
    vi.useFakeTimers();
    const replace = vi.fn();
    const page = Object.assign(new EventTarget(), { location: { replace } });
    vi.stubGlobal("window", page);
    const released = vi.fn();
    page.addEventListener(SESSION_NAVIGATION_RELEASED_EVENT, released);

    expect(navigateForSession("/sign-in")).toBe(true);
    expect(navigateForSession("https://beta.example.com/")).toBe(false);

    vi.advanceTimersByTime(SESSION_NAVIGATION_STALL_MS - 1);
    expect(isSessionNavigationPending()).toBe(true);
    vi.advanceTimersByTime(1);
    expect(isSessionNavigationPending()).toBe(false);
    expect(released).toHaveBeenCalledTimes(1);

    expect(navigateForSession("/sign-in")).toBe(true);
    expect(replace).toHaveBeenCalledTimes(2);
  });

  it("lets the stall timer fire after the page's window is gone", () => {
    // What CI hit: a test environment removed window before the timer fired.
    vi.useFakeTimers();
    vi.stubGlobal(
      "window",
      Object.assign(new EventTarget(), { location: { replace: vi.fn() } }),
    );
    expect(navigateForSession("/sign-in")).toBe(true);
    vi.unstubAllGlobals();

    expect(typeof window).toBe("undefined");
    expect(() =>
      vi.advanceTimersByTime(SESSION_NAVIGATION_STALL_MS),
    ).not.toThrow();
  });
});

describe("getSsrSessionBootstrapScriptBody", () => {
  it("starts a hinted request with an abortable deadline", () => {
    const windowObject: { __agentNativeSessionBootstrap?: unknown } = {};
    const abort = vi.fn();
    let deadline: (() => void) | undefined;
    const fetch = vi.fn(() => new Promise(() => {}));

    class TestAbortController {
      signal = {};
      abort = abort;
    }

    const runScript = new Function(
      "window",
      "document",
      "AbortController",
      "setTimeout",
      "clearTimeout",
      "fetch",
      getSsrSessionBootstrapScriptBody("/session", "an_hint"),
    );

    runScript(
      windowObject,
      { cookie: "an_hint=1" },
      TestAbortController,
      (callback: () => void, timeout: number) => {
        expect(timeout).toBe(SSR_SESSION_BOOTSTRAP_TIMEOUT_MS);
        deadline = callback;
        return 1;
      },
      vi.fn(),
      fetch,
    );

    expect(fetch).toHaveBeenCalledWith(
      "/session",
      expect.objectContaining({ signal: expect.any(Object) }),
    );
    deadline?.();
    expect(abort).toHaveBeenCalledOnce();
  });

  it("records the stored invalidation marker as the read goes out", () => {
    const windowObject: {
      localStorage: { getItem: (key: string) => string | null };
      __agentNativeSessionBootstrapInvalidation?: string;
    } = {
      localStorage: {
        getItem: (key) =>
          key === SESSION_INVALIDATION_STORAGE_KEY ? "signed-in-earlier" : null,
      },
    };
    const recordedWhenSent: Array<string | undefined> = [];
    const fetch = vi.fn(() => {
      recordedWhenSent.push(
        windowObject.__agentNativeSessionBootstrapInvalidation,
      );
      return new Promise(() => {});
    });
    const runScript = new Function(
      "window",
      "document",
      "AbortController",
      "setTimeout",
      "clearTimeout",
      "fetch",
      getSsrSessionBootstrapScriptBody("/session", "an_hint"),
    );

    runScript(
      windowObject,
      { cookie: "an_hint=1" },
      class TestAbortController {
        signal = {};
        abort() {}
      },
      () => 1,
      vi.fn(),
      fetch,
    );

    expect(recordedWhenSent).toEqual(["signed-in-earlier"]);
  });

  it("records the transport the read goes out on, as it is sent, so only a caller on it takes the answer", () => {
    const runScript = (fetch: unknown) => {
      const windowObject: { __agentNativeSessionBootstrapTransport?: unknown } =
        {};
      new Function(
        "window",
        "document",
        "AbortController",
        "setTimeout",
        "clearTimeout",
        "fetch",
        getSsrSessionBootstrapScriptBody("/session", "an_hint"),
      )(
        windowObject,
        { cookie: "an_hint=1" },
        undefined,
        () => 1,
        vi.fn(),
        fetch,
      );
      return windowObject.__agentNativeSessionBootstrapTransport;
    };
    const fetch = vi.fn(() => new Promise(() => {}));
    expect(runScript(fetch)).toBe(fetch);
    expect(fetch).toHaveBeenCalledOnce();

    // A wrapper that signs with the token it holds now: the transport is that
    // token's, kept after the token changes.
    let token = "token-a";
    const transports = new Map([
      ["token-a", { token: "token-a" }],
      ["token-b", { token: "token-b" }],
    ]);
    const signed = Object.assign(
      vi.fn(() => new Promise(() => {})),
      {
        [Symbol.for("agent-native.fetch.transport")]: () =>
          transports.get(token),
      },
    );
    const recorded = runScript(signed);
    token = "token-b";
    expect(recorded).toBe(transports.get("token-a"));
  });

  it("does not read cookies from an opaque-origin frame", () => {
    let cookieReads = 0;
    const document = Object.defineProperty({}, "cookie", {
      get() {
        cookieReads++;
        throw new DOMException(
          "The document is sandboxed and lacks the allow-same-origin flag.",
          "SecurityError",
        );
      },
    });
    const fetch = vi.fn();
    const runScript = new Function(
      "window",
      "document",
      "AbortController",
      "setTimeout",
      "clearTimeout",
      "fetch",
      getSsrSessionBootstrapScriptBody("/session", "an_hint"),
    );

    expect(() =>
      runScript(
        { origin: "null" },
        document,
        undefined,
        vi.fn(),
        vi.fn(),
        fetch,
      ),
    ).not.toThrow();
    expect(cookieReads).toBe(0);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("does not schedule or fetch without the session hint", () => {
    let scheduled = false;
    const fetch = vi.fn();
    const runScript = new Function(
      "window",
      "document",
      "AbortController",
      "setTimeout",
      "clearTimeout",
      "fetch",
      getSsrSessionBootstrapScriptBody("/session", "an_hint"),
    );

    runScript(
      {},
      { cookie: "" },
      class TestAbortController {},
      () => {
        scheduled = true;
        return 1;
      },
      vi.fn(),
      fetch,
    );

    expect(scheduled).toBe(false);
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe("hasSessionHint", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function bootstrapFetches(cookie: string, name?: string) {
    const fetch = vi.fn(() => new Promise(() => {}));
    new Function(
      "window",
      "document",
      "AbortController",
      "setTimeout",
      "clearTimeout",
      "fetch",
      getSsrSessionBootstrapScriptBody("/session", name),
    )({}, { cookie }, undefined, () => 1, vi.fn(), fetch);
    return fetch.mock.calls.length > 0;
  }

  it.each([
    ["an_session_hint=1", undefined, true],
    ["theme=dark; an_session_content_hint=1", undefined, true],
    ["an_session_hint=0", undefined, false],
    ["an_session=token", undefined, false],
    ["other_hint=1", undefined, false],
    ["", undefined, false],
    ["an_hint=1", "an_hint", true],
    ["an_session_hint=1", "an_hint", false],
  ])("reads %j the way the early session read does", (cookie, name, hinted) => {
    vi.stubGlobal("document", { cookie });
    expect(hasSessionHint(name)).toBe(hinted);
    expect(bootstrapFetches(cookie, name)).toBe(hinted);
  });

  it("is false where there is no document", () => {
    expect(hasSessionHint()).toBe(false);
  });

  it("is false in a sandboxed frame that may not read cookies", () => {
    vi.stubGlobal("document", {
      get cookie(): string {
        throw new DOMException(
          "The document is sandboxed and lacks the allow-same-origin flag.",
          "SecurityError",
        );
      },
    });
    expect(hasSessionHint()).toBe(false);
  });
});
