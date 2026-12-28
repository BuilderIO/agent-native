import { runInNewContext } from "node:vm";

import { describe, expect, it, vi } from "vitest";

import {
  CHUNK_RECOVERY_CACHE_BUSTER_PARAM,
  CHUNK_RECOVERY_ORIGINAL_HASH_PARAM,
  CHUNK_RECOVERY_PATH_SUFFIX,
  CHUNK_RECOVERY_QUERY_PARAM,
  EXTERNAL_EMBED_WINDOW_KEY,
  ROUTE_CHUNK_RECOVERY_BOOTSTRAP_SCRIPT,
  ROUTE_WARMUP_PRELOAD_ATTRIBUTE,
  STALE_CHUNK_EXHAUSTED_KEY,
  STALE_CHUNK_NAVIGATING_AT_KEY,
  STALE_CHUNK_RECOVERY_EXHAUSTED_EVENT,
  STALE_CHUNK_RELOAD_AT_KEY,
} from "./route-chunk-recovery-bootstrap.js";

type BootstrapResourceTarget = {
  getAttribute?: (name: string) => string | null;
  hasAttribute?: (name: string) => boolean;
  href?: string;
  rel?: string;
  src?: string;
  tagName: string;
  type?: string;
};

type BootstrapResourceError = {
  stopImmediatePropagation: () => void;
  target: BootstrapResourceTarget;
};

function installBootstrap(
  href = "https://example.test/apps?tab=activity#latest",
  userAgent = "Mozilla/5.0",
  sessionStorageThrows = false,
  onLine = true,
  readyState: DocumentReadyState = "loading",
  fetchRecovery: () => Promise<Response> = async () => new Response(),
) {
  const windowListeners = new Map<string, () => void>();
  let onError: ((event: BootstrapResourceError) => void) | undefined;
  const sessionValues = new Map<string, string>();
  const dispatchEvent = vi.fn();
  const windowState: Record<string, unknown> = {
    dispatchEvent,
    addEventListener: (type: string, listener: () => void) => {
      windowListeners.set(type, listener);
    },
  };
  const assign = vi.fn();
  const reload = vi.fn();
  const replace = vi.fn();
  const location = {
    assign,
    replace,
    reload,
    href,
    hostname: new URL(href).hostname,
  };

  runInNewContext(ROUTE_CHUNK_RECOVERY_BOOTSTRAP_SCRIPT, {
    CustomEvent,
    Date: { now: () => 2_000_000 },
    URL,
    URLSearchParams,
    fetch: fetchRecovery,
    window: windowState,
    document: {
      readyState,
      addEventListener: (
        _type: string,
        listener: (event: BootstrapResourceError) => void,
        _capture: boolean,
      ) => {
        onError = listener;
      },
    },
    location,
    navigator: { userAgent, onLine },
    sessionStorage: {
      getItem: (key: string) => {
        if (sessionStorageThrows)
          throw new Error("session storage unavailable");
        return sessionValues.get(key) ?? null;
      },
      setItem: (key: string, value: string) => sessionValues.set(key, value),
    },
  });

  if (!onError)
    throw new Error("Recovery bootstrap did not install its listener");

  return {
    assign,
    dispatchEvent,
    location,
    onError,
    reload,
    replace,
    sessionValues,
    windowListeners,
    windowState,
  };
}

function moduleScriptFailure(): BootstrapResourceError {
  return {
    target: {
      src: "https://example.test/assets/route.js",
      tagName: "SCRIPT",
      type: "module",
    },
    stopImmediatePropagation: vi.fn(),
  };
}

function stylesheetFailure(href: string): BootstrapResourceError {
  return {
    target: {
      getAttribute: (name) => (name === "rel" ? "stylesheet" : null),
      hasAttribute: () => false,
      href,
      rel: "stylesheet",
      tagName: "LINK",
    },
    stopImmediatePropagation: vi.fn(),
  };
}

describe("route chunk recovery bootstrap", () => {
  it("loads a fresh page once when the build's stylesheet is gone", async () => {
    const { onError, replace } = installBootstrap();

    onError(stylesheetFailure("https://example.test/assets/global-1a2b.css"));
    onError(stylesheetFailure("https://example.test/assets/tokens-3c4d.css"));

    await vi.waitFor(() => expect(replace).toHaveBeenCalledOnce());
    expect(new URL(replace.mock.calls[0]?.[0]).pathname).toBe(
      `/apps${CHUNK_RECOVERY_PATH_SUFFIX}`,
    );
  });

  it.each([
    ["answers with an error", async () => new Response(null, { status: 500 })],
    ["is rate limited", async () => new Response(null, { status: 429 })],
    [
      "can't be reached",
      async () => {
        throw new TypeError("Failed to fetch");
      },
    ],
  ])(
    "keeps the readable page when the fresh one %s",
    async (_name, fetchRecovery) => {
      const { assign, onError, replace, windowState } = installBootstrap(
        undefined,
        undefined,
        false,
        true,
        "loading",
        fetchRecovery,
      );

      onError(stylesheetFailure("https://example.test/assets/global-1a2b.css"));
      expect(windowState[STALE_CHUNK_NAVIGATING_AT_KEY]).toBeDefined();

      await vi.waitFor(() =>
        expect(windowState[STALE_CHUNK_NAVIGATING_AT_KEY]).toBeUndefined(),
      );
      expect(assign).not.toHaveBeenCalled();
      expect(replace).not.toHaveBeenCalled();
    },
  );

  it("does not retry a missing stylesheet on the recovery page, even once its address is restored", () => {
    const { location, onError, sessionValues } = installBootstrap(
      `https://example.test/apps${CHUNK_RECOVERY_PATH_SUFFIX}`,
    );
    location.href = "https://example.test/apps";

    onError(stylesheetFailure("https://example.test/assets/global-1a2b.css"));

    expect(sessionValues.has(STALE_CHUNK_RELOAD_AT_KEY)).toBe(false);
  });

  it("ignores stylesheets that are not the build's own", () => {
    const { onError, sessionValues } = installBootstrap();

    onError(stylesheetFailure("https://example.test/theme.css"));
    onError(stylesheetFailure("https://cdn.example/assets/global-1a2b.css"));

    expect(sessionValues.has(STALE_CHUNK_RELOAD_AT_KEY)).toBe(false);
  });

  it("does not reload a page already in use for a late stylesheet", () => {
    const { onError, sessionValues } = installBootstrap(
      undefined,
      undefined,
      false,
      true,
      "complete",
    );

    onError(stylesheetFailure("https://example.test/assets/dialog-1a2b.css"));

    expect(sessionValues.has(STALE_CHUNK_RELOAD_AT_KEY)).toBe(false);
  });

  it("keeps the page offline and retries the original URL once back online", () => {
    const {
      assign,
      onError,
      reload,
      sessionValues,
      windowListeners,
      windowState,
    } = installBootstrap(
      "https://example.test/apps?tab=activity#latest",
      "Mozilla/5.0",
      false,
      false,
    );

    onError({
      target: {
        getAttribute: (name) => (name === "rel" ? "modulepreload" : null),
        hasAttribute: () => false,
        rel: "modulepreload",
        tagName: "LINK",
      },
      stopImmediatePropagation: vi.fn(),
    });

    expect(assign).not.toHaveBeenCalled();
    expect(sessionValues.has(STALE_CHUNK_RELOAD_AT_KEY)).toBe(false);
    expect(windowState[STALE_CHUNK_RELOAD_AT_KEY]).toBeUndefined();
    expect(windowState[STALE_CHUNK_EXHAUSTED_KEY]).toBeUndefined();

    windowListeners.get("online")?.();
    expect(reload).toHaveBeenCalledOnce();
    expect(assign).not.toHaveBeenCalled();
  });

  it("drops the pending retry when the user navigated elsewhere while offline", () => {
    const { assign, location, onError, reload, windowListeners } =
      installBootstrap(undefined, undefined, false, false);

    onError(moduleScriptFailure());
    location.href = "https://example.test/settings";
    windowListeners.get("online")?.();

    expect(reload).not.toHaveBeenCalled();
    expect(assign).not.toHaveBeenCalled();
  });

  it("arms the online listener only once across repeated offline failures", () => {
    const { onError, windowState } = installBootstrap(
      undefined,
      undefined,
      false,
      false,
    );
    const addEventListener = vi.spyOn(windowState, "addEventListener");

    onError(moduleScriptFailure());
    onError(moduleScriptFailure());

    expect(addEventListener).toHaveBeenCalledOnce();
  });

  it("retries required module failures before client handlers can classify them", () => {
    const { assign, onError, sessionValues, windowState } = installBootstrap();
    const stopImmediatePropagation = vi.fn();

    onError({
      target: {
        getAttribute: (name) => (name === "rel" ? "modulepreload" : null),
        hasAttribute: () => false,
        rel: "modulepreload",
        tagName: "LINK",
      },
      stopImmediatePropagation,
    });

    expect(assign).toHaveBeenCalledOnce();
    const retryUrl = new URL(assign.mock.calls[0]?.[0]);
    expect(retryUrl.pathname).toBe(`/apps${CHUNK_RECOVERY_PATH_SUFFIX}`);
    expect(retryUrl.searchParams.get("tab")).toBe("activity");
    expect(retryUrl.searchParams.has(CHUNK_RECOVERY_QUERY_PARAM)).toBe(false);
    expect(retryUrl.searchParams.has(CHUNK_RECOVERY_CACHE_BUSTER_PARAM)).toBe(
      false,
    );
    const recoveryHash = new URLSearchParams(retryUrl.hash.slice(1));
    expect(recoveryHash.get(CHUNK_RECOVERY_CACHE_BUSTER_PARAM)).toBeTruthy();
    expect(recoveryHash.get(CHUNK_RECOVERY_ORIGINAL_HASH_PARAM)).toBe(
      "#latest",
    );
    expect(sessionValues.get(STALE_CHUNK_RELOAD_AT_KEY)).toBe("2000000");
    expect(windowState[STALE_CHUNK_NAVIGATING_AT_KEY]).toBe(2_000_000);
    expect(stopImmediatePropagation).toHaveBeenCalledOnce();
  });

  it("clears the navigating marker when the recovery navigation throws", () => {
    const { assign, onError, windowState } = installBootstrap();
    assign.mockImplementation(() => {
      throw new Error("blocked");
    });

    expect(() =>
      onError({
        target: {
          getAttribute: (name) => (name === "rel" ? "modulepreload" : null),
          hasAttribute: () => false,
          rel: "modulepreload",
          tagName: "LINK",
        },
        stopImmediatePropagation: vi.fn(),
      }),
    ).toThrow("blocked");
    expect(windowState[STALE_CHUNK_NAVIGATING_AT_KEY]).toBeUndefined();
  });

  it("replaces legacy arbitrary recovery markers with the fixed recovery path", () => {
    const { assign, onError } = installBootstrap(
      `https://example.test/apps?${CHUNK_RECOVERY_QUERY_PARAM}=arbitrary`,
    );

    onError({
      target: {
        getAttribute: (name) => (name === "rel" ? "modulepreload" : null),
        hasAttribute: () => false,
        rel: "modulepreload",
        tagName: "LINK",
      },
      stopImmediatePropagation: vi.fn(),
    });

    expect(assign).toHaveBeenCalledOnce();
    const recoveryUrl = new URL(assign.mock.calls[0]?.[0]);
    expect(recoveryUrl.pathname).toBe(`/apps${CHUNK_RECOVERY_PATH_SUFFIX}`);
    expect(recoveryUrl.searchParams.has(CHUNK_RECOVERY_QUERY_PARAM)).toBe(
      false,
    );
  });

  it("does not retry a failure while already on the recovery path", () => {
    for (const trailingSlash of ["", "/"]) {
      const { assign, onError } = installBootstrap(
        `https://example.test/apps${CHUNK_RECOVERY_PATH_SUFFIX}${trailingSlash}`,
      );

      onError({
        target: {
          getAttribute: (name) => (name === "rel" ? "modulepreload" : null),
          hasAttribute: () => false,
          rel: "modulepreload",
          tagName: "LINK",
        },
        stopImmediatePropagation: vi.fn(),
      });

      expect(assign).not.toHaveBeenCalled();
    }
  });

  it("keeps the reload cooldown when session storage is unavailable", () => {
    const { assign, onError, windowState } = installBootstrap(
      "https://example.test/apps",
      "Mozilla/5.0",
      true,
    );

    onError({
      target: {
        getAttribute: (name) => (name === "rel" ? "modulepreload" : null),
        hasAttribute: () => false,
        rel: "modulepreload",
        tagName: "LINK",
      },
      stopImmediatePropagation: vi.fn(),
    });

    expect(assign).toHaveBeenCalledOnce();
    expect(windowState[STALE_CHUNK_RELOAD_AT_KEY]).toBe(2_000_000);

    onError({
      target: {
        getAttribute: (name) => (name === "rel" ? "modulepreload" : null),
        hasAttribute: () => false,
        rel: "modulepreload",
        tagName: "LINK",
      },
      stopImmediatePropagation: vi.fn(),
    });

    expect(assign).toHaveBeenCalledOnce();
  });

  it("ignores speculative module preloads", () => {
    const { assign, onError } = installBootstrap();
    const stopImmediatePropagation = vi.fn();

    onError({
      target: {
        getAttribute: (name) => (name === "rel" ? "modulepreload" : null),
        hasAttribute: (name) => name === ROUTE_WARMUP_PRELOAD_ATTRIBUTE,
        rel: "modulepreload",
        tagName: "LINK",
      },
      stopImmediatePropagation,
    });

    expect(assign).not.toHaveBeenCalled();
    expect(stopImmediatePropagation).not.toHaveBeenCalled();
  });

  it("ignores module scripts and preloads that failed on another origin", () => {
    const { assign, onError } = installBootstrap(
      "https://example.test/docs/guide",
    );
    const stopImmediatePropagation = vi.fn();

    onError({
      target: {
        src: "https://static.cloudflareinsights.com/beacon.min.js",
        tagName: "SCRIPT",
        type: "module",
      },
      stopImmediatePropagation,
    });
    onError({
      target: {
        getAttribute: (name) => (name === "rel" ? "modulepreload" : null),
        hasAttribute: () => false,
        href: "https://example.test.cdn.example/docs/assets/guide-1a2b.js",
        rel: "modulepreload",
        tagName: "LINK",
      },
      stopImmediatePropagation,
    });

    expect(assign).not.toHaveBeenCalled();
    expect(stopImmediatePropagation).not.toHaveBeenCalled();
  });

  it("still recovers the app's own module files, including inline module scripts", () => {
    const ownChunk = installBootstrap("https://example.test/docs/guide");
    const inlineEntry = installBootstrap("https://example.test/docs/guide");

    ownChunk.onError({
      target: {
        src: "https://example.test/docs/assets/guide-1a2b.js",
        tagName: "SCRIPT",
        type: "module",
      },
      stopImmediatePropagation: vi.fn(),
    });
    inlineEntry.onError({
      target: { src: "", tagName: "SCRIPT", type: "module" },
      stopImmediatePropagation: vi.fn(),
    });

    expect(ownChunk.assign).toHaveBeenCalledOnce();
    expect(inlineEntry.assign).toHaveBeenCalledOnce();
  });

  it("leaves desktop and local development failures to their own recovery paths", () => {
    const desktop = installBootstrap(
      "https://example.test/apps",
      "Mozilla/5.0 AgentNativeDesktop/0.1.7",
    );
    const local = installBootstrap("http://localhost:5173/apps");
    const target = {
      tagName: "SCRIPT",
      type: "module",
    };

    desktop.onError({ target, stopImmediatePropagation: vi.fn() });
    local.onError({ target, stopImmediatePropagation: vi.fn() });

    expect(desktop.assign).not.toHaveBeenCalled();
    expect(local.assign).not.toHaveBeenCalled();
  });

  it("reports instead of navigating a transplanted MCP App embed to the host origin", () => {
    const { assign, dispatchEvent, onError, windowState } = installBootstrap(
      "https://abc123.claudemcpcontent.com/crm/records/1?embedded=1",
    );
    windowState[EXTERNAL_EMBED_WINDOW_KEY] = {
      origin: "https://app.example.test",
    };
    const stopImmediatePropagation = vi.fn();

    const failedPreload = {
      target: {
        getAttribute: (name: string) =>
          name === "rel" ? "modulepreload" : null,
        hasAttribute: () => false,
        rel: "modulepreload",
        tagName: "LINK",
      },
      stopImmediatePropagation,
    };

    onError(failedPreload);
    onError(failedPreload);

    expect(assign).not.toHaveBeenCalled();
    expect(stopImmediatePropagation).not.toHaveBeenCalled();
    // Recorded on the window for error capture to read once the client bundle
    // installs, and dispatched once for anything already listening.
    expect(windowState[STALE_CHUNK_EXHAUSTED_KEY]).toEqual({
      reason: "external-embed",
    });
    expect(dispatchEvent).toHaveBeenCalledTimes(1);
    const [event] = dispatchEvent.mock.calls[0];
    expect(event.type).toBe(STALE_CHUNK_RECOVERY_EXHAUSTED_EVENT);
    expect(event.detail).toEqual({ reason: "external-embed" });
  });

  it("in an MCP App embed, reports the app's own failed files but not another site's", () => {
    const embedUrl =
      "https://abc123.claudemcpcontent.com/crm/records/1?embedded=1";
    const beacon = installBootstrap(embedUrl);
    const ownChunk = installBootstrap(embedUrl);
    for (const { windowState } of [beacon, ownChunk]) {
      windowState[EXTERNAL_EMBED_WINDOW_KEY] = {
        origin: "https://app.example.test",
      };
    }

    beacon.onError({
      target: {
        src: "https://static.cloudflareinsights.com/beacon.min.js",
        tagName: "SCRIPT",
        type: "module",
      },
      stopImmediatePropagation: vi.fn(),
    });
    // The transplant points the app's root-relative links at its own origin.
    ownChunk.onError({
      target: {
        getAttribute: (name) => (name === "rel" ? "modulepreload" : null),
        hasAttribute: () => false,
        href: "https://app.example.test/assets/records-1a2b.js",
        rel: "modulepreload",
        tagName: "LINK",
      },
      stopImmediatePropagation: vi.fn(),
    });

    expect(beacon.windowState[STALE_CHUNK_EXHAUSTED_KEY]).toBeUndefined();
    expect(beacon.dispatchEvent).not.toHaveBeenCalled();
    expect(ownChunk.windowState[STALE_CHUNK_EXHAUSTED_KEY]).toEqual({
      reason: "external-embed",
    });
    expect(beacon.assign).not.toHaveBeenCalled();
    expect(ownChunk.assign).not.toHaveBeenCalled();
  });
});
