// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";

import {
  CHUNK_RECOVERY_CACHE_BUSTER_PARAM,
  CHUNK_RECOVERY_ORIGINAL_HASH_PARAM,
  CHUNK_RECOVERY_PATH_SUFFIX,
  CHUNK_RECOVERY_QUERY_PARAM,
  CHUNK_RECOVERY_QUERY_VALUE,
  EXTERNAL_EMBED_WINDOW_KEY,
  STALE_CHUNK_NAVIGATING_AT_KEY,
  STALE_CHUNK_RELOAD_AT_KEY,
} from "../shared/route-chunk-recovery-bootstrap.js";
import {
  createRouteChunkRecoveryState,
  getFreshIntendedNavigation,
  installRouteChunkRecovery,
  intendedHrefFromClick,
  isDynamicImportFailureMessage,
  isRouteModuleReloadMessage,
  readStaleChunkRecoveryExhausted,
  recoverFromStaleChunkError,
  reloadForStaleChunk,
  rememberIntendedNavigation,
  rememberRouteChunkRecoveryNavigation,
  STALE_CHUNK_RECOVERY_EXHAUSTED_EVENT,
} from "./route-chunk-recovery.js";

function createFakeWindow(
  startHref = "https://example.com/dispatch/apps",
  opts: {
    lockReload?: boolean;
    sessionStorageGetterThrows?: boolean;
    sessionStorageThrows?: boolean;
    onLine?: boolean;
    userAgent?: string;
    viteDevRecovery?: boolean;
  } = {},
) {
  const documentListeners = new Map<string, EventListener[]>();
  const windowListeners = new Map<string, EventListener[]>();
  const originalReload = vi.fn();
  const fakeLocation = {
    href: startHref,
    get origin() {
      return new URL(fakeLocation.href).origin;
    },
    get hostname() {
      return new URL(fakeLocation.href).hostname;
    },
    assign: vi.fn((href: string) => {
      fakeLocation.href = href;
    }),
    reload: originalReload,
  };
  if (opts.lockReload) {
    Object.defineProperty(fakeLocation, "reload", {
      configurable: false,
      enumerable: true,
      value: originalReload,
      writable: false,
    });
  }
  const originalPushState = vi.fn(
    (state: unknown, _title: string, url?: string | URL | null) => {
      fakeHistory.state = state;
      if (url) fakeLocation.href = new URL(String(url), fakeLocation.href).href;
    },
  );
  const originalReplaceState = vi.fn(
    (state: unknown, _title: string, url?: string | URL | null) => {
      fakeHistory.state = state;
      if (url) fakeLocation.href = new URL(String(url), fakeLocation.href).href;
    },
  );
  const fakeHistory = {
    state: null as unknown,
    pushState: originalPushState,
    replaceState: originalReplaceState,
  };
  const sessionStore = new Map<string, string>();
  const sessionStorage = {
    getItem: vi.fn((key: string) => {
      if (opts.sessionStorageThrows)
        throw new Error("session storage unavailable");
      return sessionStore.get(key) ?? null;
    }),
    setItem: vi.fn((key: string, value: string) => {
      if (opts.sessionStorageThrows)
        throw new Error("session storage unavailable");
      sessionStore.set(key, value);
    }),
    removeItem: vi.fn((key: string) => {
      sessionStore.delete(key);
    }),
  };
  const fakeWindow = {
    document: {
      addEventListener: vi.fn((type: string, listener: EventListener) => {
        documentListeners.set(type, [
          ...(documentListeners.get(type) ?? []),
          listener,
        ]);
      }),
    },
    location: fakeLocation,
    history: fakeHistory,
    sessionStorage,
    navigator: {
      userAgent: opts.userAgent ?? "Mozilla/5.0",
      onLine: opts.onLine ?? true,
    },
    console: {
      error: vi.fn(),
    },
    addEventListener: vi.fn((type: string, listener: EventListener) => {
      windowListeners.set(type, [
        ...(windowListeners.get(type) ?? []),
        listener,
      ]);
    }),
    ...(opts.viteDevRecovery
      ? { __agentNativeViteDevRecoveryInstalled: true }
      : {}),
  } as unknown as Window;
  if (opts.sessionStorageGetterThrows) {
    Object.defineProperty(fakeWindow, "sessionStorage", {
      configurable: true,
      get() {
        throw new Error("session storage unavailable");
      },
    });
  }

  return {
    fakeWindow,
    fakeLocation,
    fakeHistory,
    originalPushState,
    originalReplaceState,
    originalReload,
    dispatchDocument(type: string, event: Event) {
      for (const listener of documentListeners.get(type) ?? []) listener(event);
    },
    dispatchWindow(type: string, event: Event) {
      for (const listener of windowListeners.get(type) ?? []) listener(event);
    },
  };
}

function expectRecoveryNavigation(
  fakeLocation: ReturnType<typeof createFakeWindow>["fakeLocation"],
  expectedHref: string,
): void {
  const assignedHref = fakeLocation.assign.mock.calls.at(-1)?.[0];
  expect(assignedHref).toBeDefined();

  const actual = new URL(assignedHref ?? "");
  const expected = new URL(expectedHref);
  expect(actual.origin).toBe(expected.origin);
  const trailingSlash = expected.pathname.endsWith("/") ? "/" : "";
  const routePath = trailingSlash
    ? expected.pathname.slice(0, -trailingSlash.length)
    : expected.pathname;
  expect(actual.pathname).toBe(
    `${routePath === "/" ? "" : routePath}${CHUNK_RECOVERY_PATH_SUFFIX}${trailingSlash}`,
  );
  expect(actual.search).toBe(expected.search);
  const recoveryHash = new URLSearchParams(actual.hash.slice(1));
  expect(recoveryHash.get(CHUNK_RECOVERY_CACHE_BUSTER_PARAM)).toBeTruthy();
  expect(recoveryHash.get(CHUNK_RECOVERY_ORIGINAL_HASH_PARAM)).toBe(
    expected.hash,
  );
}

describe("route chunk recovery", () => {
  it("detects React Router and dynamic import failures", () => {
    expect(
      isRouteModuleReloadMessage(
        "Error loading route module `/dispatch/assets/new-app-abc.js`, reloading page...",
      ),
    ).toBe(true);
    expect(
      isRouteModuleReloadMessage(
        "Failed to fetch dynamically imported module: /assets/foo.js",
      ),
    ).toBe(false);
    expect(
      isDynamicImportFailureMessage(
        "Failed to fetch dynamically imported module: https://example.com/assets/foo.js",
      ),
    ).toBe(true);
    expect(
      isDynamicImportFailureMessage(
        "Importing a module script failed: https://example.com/assets/foo.js",
      ),
    ).toBe(true);
    expect(
      isDynamicImportFailureMessage(
        "Failed to fetch dynamically imported sql-dashboard chunk",
      ),
    ).toBe(true);
    expect(isDynamicImportFailureMessage("plain network error")).toBe(false);
  });

  it("recovers local route failures without a transformed module env", () => {
    const { fakeWindow, fakeLocation, originalReload } = createFakeWindow(
      "http://127.0.0.1:9327/chat/chat-new",
    );

    installRouteChunkRecovery(fakeWindow);
    fakeWindow.console.error(
      "Error loading route module `/chat/assets/route.js`, reloading page...",
    );
    fakeWindow.location.reload();

    expect(fakeLocation.assign).toHaveBeenCalledWith(
      "http://127.0.0.1:9327/chat/chat-new",
    );
    expect(originalReload).not.toHaveBeenCalled();
  });

  it("preserves trailing slashes while normalizing recovery before hydration", () => {
    const { fakeWindow, fakeLocation } = createFakeWindow(
      "https://example.com/dispatch/apps/",
    );

    expect(reloadForStaleChunk(fakeWindow, 1_000)).toBe(true);
    expectRecoveryNavigation(
      fakeLocation,
      "https://example.com/dispatch/apps/",
    );

    const recoveryHref = fakeLocation.assign.mock.calls[0]?.[0];
    const nextPage = createFakeWindow(recoveryHref ?? "");
    installRouteChunkRecovery(nextPage.fakeWindow);

    expect(new URL(nextPage.fakeLocation.href).pathname).toBe(
      "/dispatch/apps/",
    );
  });

  it("keeps a fresh intended navigation target for recovery", () => {
    const state = createRouteChunkRecoveryState();
    rememberIntendedNavigation(
      state,
      "https://agent-workspace.builder.io/dispatch/new-app",
      1_000,
    );

    expect(
      getFreshIntendedNavigation(
        state,
        "https://agent-workspace.builder.io/dispatch/apps",
        5_000,
      ),
    ).toBe("https://agent-workspace.builder.io/dispatch/new-app");
    expect(
      getFreshIntendedNavigation(
        state,
        "https://agent-workspace.builder.io/dispatch/apps",
        20_001,
      ),
    ).toBe(null);
    expect(
      getFreshIntendedNavigation(
        state,
        "https://agent-workspace.builder.io/dispatch/new-app",
        5_000,
      ),
    ).toBe(null);
  });

  it("remembers only plain same-origin link clicks", () => {
    window.history.replaceState({}, "", "/dispatch/apps");
    document.body.innerHTML = `
      <a id="same" href="/dispatch/new-app"><span>New app</span></a>
      <a id="external" href="https://other.example/new-app">External</a>
      <a id="blank" href="/dispatch/new-app" target="_blank">Blank</a>
    `;

    const sameSpan = document.querySelector("#same span")!;
    const sameEvent = new MouseEvent("click", {
      bubbles: true,
      button: 0,
    });
    Object.defineProperty(sameEvent, "target", { value: sameSpan });

    const external = document.querySelector("#external")!;
    const externalEvent = new MouseEvent("click", {
      bubbles: true,
      button: 0,
    });
    Object.defineProperty(externalEvent, "target", { value: external });

    const blank = document.querySelector("#blank")!;
    const blankEvent = new MouseEvent("click", {
      bubbles: true,
      button: 0,
    });
    Object.defineProperty(blankEvent, "target", { value: blank });

    const modifiedEvent = new MouseEvent("click", {
      bubbles: true,
      button: 0,
      metaKey: true,
    });
    Object.defineProperty(modifiedEvent, "target", { value: sameSpan });

    expect(intendedHrefFromClick(window, sameEvent)).toBe(
      "http://localhost:3000/dispatch/new-app",
    );
    expect(intendedHrefFromClick(window, externalEvent)).toBe(null);
    expect(intendedHrefFromClick(window, blankEvent)).toBe(null);
    expect(intendedHrefFromClick(window, modifiedEvent)).toBe(null);
  });

  it("tracks same-origin pushState and replaceState targets", () => {
    const {
      fakeWindow,
      fakeLocation,
      originalPushState,
      originalReplaceState,
    } = createFakeWindow();

    installRouteChunkRecovery(fakeWindow);

    fakeWindow.history.pushState({}, "", "/dispatch/new-app");
    expect(originalPushState).toHaveBeenCalledWith({}, "", "/dispatch/new-app");
    expect(fakeLocation.href).toBe("https://example.com/dispatch/new-app");

    fakeWindow.history.replaceState({}, "", "https://example.com/starter");
    expect(originalReplaceState).toHaveBeenCalledWith(
      {},
      "",
      "https://example.com/starter",
    );
    expect(fakeLocation.href).toBe("https://example.com/starter");
  });

  it("reloads the clicked address, query and hash included, when a preload fails", () => {
    const { fakeWindow, fakeLocation, dispatchDocument } = createFakeWindow();
    installRouteChunkRecovery(fakeWindow);

    dispatchDocument("click", {
      button: 0,
      target: {
        tagName: "A",
        href: "https://example.com/reviews?q=1#pricing",
        hasAttribute: () => false,
        getAttribute: () => null,
      },
    } as unknown as MouseEvent);
    // A filter rewriting the current address must not replace the target.
    fakeWindow.history.replaceState({}, "", "/dispatch/apps?tab=all");

    expect(reloadForStaleChunk(fakeWindow)).toBe(true);
    const next = new URL(fakeLocation.assign.mock.calls.at(-1)?.[0] ?? "");
    expect(next.pathname).toBe("/reviews" + CHUNK_RECOVERY_PATH_SUFFIX);
    expect(next.searchParams.get("q")).toBe("1");
    expect(
      new URLSearchParams(next.hash.slice(1)).get(
        CHUNK_RECOVERY_ORIGINAL_HASH_PARAM,
      ),
    ).toBe("#pricing");
  });

  it("recovers a new click after a recent reload, but not an automatic retry", () => {
    const { fakeWindow, dispatchDocument } = createFakeWindow();
    installRouteChunkRecovery(fakeWindow);
    const start = Date.now() - 1_000;
    expect(reloadForStaleChunk(fakeWindow, start)).toBe(true);
    delete (fakeWindow as unknown as Record<string, unknown>)[
      STALE_CHUNK_NAVIGATING_AT_KEY
    ];
    expect(reloadForStaleChunk(fakeWindow, start + 100)).toBe(false);

    dispatchDocument("click", {
      button: 0,
      target: {
        tagName: "A",
        href: "https://example.com/benchmarks",
        hasAttribute: () => false,
        getAttribute: () => null,
      },
    } as unknown as MouseEvent);
    expect(reloadForStaleChunk(fakeWindow)).toBe(true);
  });

  const clickLink = (href: string) =>
    ({
      button: 0,
      target: {
        tagName: "A",
        href,
        hasAttribute: () => false,
        getAttribute: () => null,
      },
    }) as unknown as MouseEvent;

  it("stays on the page Back went to instead of replaying the earlier click", () => {
    const { fakeWindow, fakeLocation, dispatchDocument, dispatchWindow } =
      createFakeWindow();
    installRouteChunkRecovery(fakeWindow);
    dispatchDocument("click", clickLink("https://example.com/benchmarks"));
    dispatchWindow("popstate", new Event("popstate"));

    expect(reloadForStaleChunk(fakeWindow)).toBe(true);
    expectRecoveryNavigation(fakeLocation, "https://example.com/dispatch/apps");
  });

  it("does not return to a reached page's first address after it is rewritten", () => {
    const { fakeWindow, fakeLocation, dispatchDocument } = createFakeWindow();
    installRouteChunkRecovery(fakeWindow);
    dispatchDocument("click", clickLink("https://example.com/reviews"));
    fakeWindow.history.pushState({}, "", "/reviews");
    fakeWindow.history.replaceState({}, "", "/reviews?sort=new");

    expect(reloadForStaleChunk(fakeWindow)).toBe(true);
    expectRecoveryNavigation(
      fakeLocation,
      "https://example.com/reviews?sort=new",
    );
  });

  it("keeps a slow navigation's target for as long as it is renewed", () => {
    vi.useFakeTimers();
    try {
      const { fakeWindow, fakeLocation, dispatchDocument } = createFakeWindow();
      installRouteChunkRecovery(fakeWindow);
      dispatchDocument("click", clickLink("https://example.com/benchmarks"));
      vi.advanceTimersByTime(12_000);
      rememberRouteChunkRecoveryNavigation("/benchmarks", fakeWindow);
      vi.advanceTimersByTime(12_000);

      expect(reloadForStaleChunk(fakeWindow)).toBe(true);
      expectRecoveryNavigation(fakeLocation, "https://example.com/benchmarks");
    } finally {
      vi.useRealTimers();
    }
  });

  it("hard-navigates to the intended target when React Router would reload the current page", () => {
    const { fakeWindow, fakeLocation, originalReload, dispatchDocument } =
      createFakeWindow();

    installRouteChunkRecovery(fakeWindow);

    const anchor = {
      tagName: "A",
      href: "https://example.com/dispatch/new-app",
      hasAttribute: () => false,
      getAttribute: () => null,
      parentElement: null,
    };
    dispatchDocument("click", {
      defaultPrevented: false,
      button: 0,
      metaKey: false,
      ctrlKey: false,
      shiftKey: false,
      altKey: false,
      target: anchor,
    } as unknown as MouseEvent);

    fakeWindow.console.error(
      "Error loading route module `/dispatch/assets/new-app-stale.js`, reloading page...",
    );

    expectRecoveryNavigation(
      fakeLocation,
      "https://example.com/dispatch/new-app",
    );
    expect(new URL(fakeLocation.href).pathname).toBe(
      `/dispatch/new-app${CHUNK_RECOVERY_PATH_SUFFIX}`,
    );

    fakeLocation.reload();
    expect(fakeLocation.assign).toHaveBeenCalledOnce();
    expect(originalReload).not.toHaveBeenCalled();
  });

  it("preserves programmatic router targets when their route module fails before history commits", () => {
    const { fakeWindow, fakeLocation } = createFakeWindow(
      "https://example.com/home",
    );

    installRouteChunkRecovery(fakeWindow);
    rememberRouteChunkRecoveryNavigation(
      "https://example.com/settings/account",
      fakeWindow,
    );

    fakeWindow.console.error(
      "Error loading route module `/assets/settings.js`, reloading page...",
    );

    expectRecoveryNavigation(
      fakeLocation,
      "https://example.com/settings/account",
    );
    expect(new URL(fakeLocation.href).pathname).toBe(
      `/settings/account${CHUNK_RECOVERY_PATH_SUFFIX}`,
    );
  });

  it("recovers the intended route inside Agent-Native desktop", () => {
    const { fakeWindow, fakeLocation, originalReload, dispatchDocument } =
      createFakeWindow("https://example.com/dispatch/apps", {
        userAgent: "Mozilla/5.0 Electron/41.2.2 AgentNativeDesktop/0.1.7",
      });

    installRouteChunkRecovery(fakeWindow);

    const anchor = {
      tagName: "A",
      href: "https://example.com/dispatch/new-app",
      hasAttribute: () => false,
      getAttribute: () => null,
      parentElement: null,
    };
    dispatchDocument("click", {
      defaultPrevented: false,
      button: 0,
      metaKey: false,
      ctrlKey: false,
      shiftKey: false,
      altKey: false,
      target: anchor,
    } as unknown as MouseEvent);

    fakeWindow.console.error(
      "Error loading route module `/dispatch/assets/new-app-stale.js`, reloading page...",
    );
    fakeLocation.reload();

    expect(fakeLocation.assign).toHaveBeenCalledWith(
      "https://example.com/dispatch/new-app",
    );
    expect(originalReload).not.toHaveBeenCalled();
    expect(fakeLocation.href).toBe("https://example.com/dispatch/new-app");
  });

  it("recovers desktop navigation after React Router commits the target URL", () => {
    const { fakeWindow, fakeLocation, originalReload, dispatchDocument } =
      createFakeWindow("https://example.com/dispatch/apps", {
        userAgent: "Mozilla/5.0 Electron/41.2.2 AgentNativeDesktop/0.1.7",
      });

    installRouteChunkRecovery(fakeWindow);

    const anchor = {
      tagName: "A",
      href: "https://example.com/dispatch/new-app",
      hasAttribute: () => false,
      getAttribute: () => null,
      parentElement: null,
    };
    dispatchDocument("click", {
      defaultPrevented: false,
      button: 0,
      metaKey: false,
      ctrlKey: false,
      shiftKey: false,
      altKey: false,
      target: anchor,
    } as unknown as MouseEvent);
    fakeWindow.history.pushState({}, "", "/dispatch/new-app");

    fakeWindow.console.error(
      "Error loading route module `/dispatch/assets/new-app-stale.js`, reloading page...",
    );
    fakeLocation.reload();

    expect(fakeLocation.assign).toHaveBeenCalledWith(
      "https://example.com/dispatch/new-app",
    );
    expect(originalReload).not.toHaveBeenCalled();
  });

  it("recovers unhandled dynamic import rejections using the intended target", () => {
    const { fakeWindow, fakeLocation, dispatchDocument, dispatchWindow } =
      createFakeWindow();

    installRouteChunkRecovery(fakeWindow);

    const anchor = {
      tagName: "A",
      href: "https://example.com/dispatch/new-app",
      hasAttribute: () => false,
      getAttribute: () => null,
      parentElement: null,
    };
    dispatchDocument("click", {
      defaultPrevented: false,
      button: 0,
      metaKey: false,
      ctrlKey: false,
      shiftKey: false,
      altKey: false,
      target: anchor,
    } as unknown as MouseEvent);

    const preventDefault = vi.fn();
    dispatchWindow("unhandledrejection", {
      reason: new Error(
        "Failed to fetch dynamically imported module: https://example.com/dispatch/assets/new-app-stale.js",
      ),
      preventDefault,
    } as unknown as PromiseRejectionEvent);

    expectRecoveryNavigation(
      fakeLocation,
      "https://example.com/dispatch/new-app",
    );
    expect(preventDefault).toHaveBeenCalled();

    const unrelatedPreventDefault = vi.fn();
    dispatchWindow("error", {
      message: "Unexpected application error",
      preventDefault: unrelatedPreventDefault,
    } as unknown as ErrorEvent);

    expect(unrelatedPreventDefault).not.toHaveBeenCalled();
    expect(fakeLocation.assign).toHaveBeenCalledOnce();
  });

  it("stays on the current page while offline and navigates to the clicked target once online", () => {
    const { fakeWindow, fakeLocation, dispatchDocument, dispatchWindow } =
      createFakeWindow(undefined, { onLine: false });
    installRouteChunkRecovery(fakeWindow);

    dispatchDocument("click", {
      defaultPrevented: false,
      button: 0,
      metaKey: false,
      ctrlKey: false,
      shiftKey: false,
      altKey: false,
      target: {
        tagName: "A",
        href: "https://example.com/dispatch/new-app?x=1#top",
        hasAttribute: () => false,
        getAttribute: () => null,
        parentElement: null,
      },
    } as unknown as MouseEvent);

    const preventDefault = vi.fn();
    dispatchWindow("unhandledrejection", {
      reason: new Error(
        "Failed to fetch dynamically imported module: https://example.com/dispatch/assets/new-app.js",
      ),
      preventDefault,
    } as unknown as PromiseRejectionEvent);

    expect(preventDefault).toHaveBeenCalled();
    expect(fakeLocation.assign).not.toHaveBeenCalled();
    expect(fakeWindow.sessionStorage.setItem).not.toHaveBeenCalled();
    expect(readStaleChunkRecoveryExhausted(fakeWindow)).toBeUndefined();

    dispatchWindow("online", new Event("online"));
    expect(fakeLocation.assign).toHaveBeenCalledExactlyOnceWith(
      "https://example.com/dispatch/new-app?x=1#top",
    );
  });

  function offlineClick(
    harness: ReturnType<typeof createFakeWindow>,
    href: string,
  ) {
    rememberRouteChunkRecoveryNavigation(href, harness.fakeWindow);
    harness.dispatchWindow("unhandledrejection", {
      reason: new Error(
        "Failed to fetch dynamically imported module: https://example.com/dispatch/assets/x.js",
      ),
      preventDefault: vi.fn(),
    } as unknown as PromiseRejectionEvent);
  }

  it("retries only the latest offline click", () => {
    const harness = createFakeWindow(undefined, { onLine: false });
    installRouteChunkRecovery(harness.fakeWindow);

    offlineClick(harness, "https://example.com/dispatch/a");
    offlineClick(harness, "https://example.com/dispatch/b");
    harness.dispatchWindow("online", new Event("online"));
    harness.dispatchWindow("online", new Event("online"));

    expect(harness.fakeLocation.assign).toHaveBeenCalledExactlyOnceWith(
      "https://example.com/dispatch/b",
    );
  });

  it("drops the pending retry when the user navigated elsewhere while offline", () => {
    const harness = createFakeWindow(undefined, { onLine: false });
    installRouteChunkRecovery(harness.fakeWindow);

    offlineClick(harness, "https://example.com/dispatch/a");
    harness.fakeLocation.href = "https://example.com/dispatch/loaded";
    harness.dispatchWindow("online", new Event("online"));

    expect(harness.fakeLocation.assign).not.toHaveBeenCalled();
    expect(harness.originalReload).not.toHaveBeenCalled();
  });

  it("reloads the document instead of assigning when the retry target is the current page with a fragment", () => {
    const harness = createFakeWindow("https://example.com/dispatch/apps#top", {
      onLine: false,
    });

    expect(reloadForStaleChunk(harness.fakeWindow, 1_000)).toBe(true);
    harness.dispatchWindow("online", new Event("online"));

    expect(harness.originalReload).toHaveBeenCalledOnce();
    expect(harness.fakeLocation.assign).not.toHaveBeenCalled();
  });

  it("never queues an offline retry inside an external embed", () => {
    const harness = createFakeWindow(undefined, { onLine: false });
    (harness.fakeWindow as unknown as Record<string, unknown>)[
      EXTERNAL_EMBED_WINDOW_KEY
    ] = { origin: "https://app.example.com" };

    expect(reloadForStaleChunk(harness.fakeWindow, 1_000)).toBe(false);
    harness.dispatchWindow("online", new Event("online"));

    expect(harness.fakeLocation.assign).not.toHaveBeenCalled();
    expect(harness.originalReload).not.toHaveBeenCalled();
    expect(readStaleChunkRecoveryExhausted(harness.fakeWindow)).toEqual({
      reason: "external-embed",
    });
  });

  it("reports desktop exhaustion instead of arming an offline retry", () => {
    const harness = createFakeWindow(undefined, {
      onLine: false,
      userAgent: "Mozilla/5.0 AgentNativeDesktop/1.0",
    });

    expect(reloadForStaleChunk(harness.fakeWindow, 1_000)).toBe(false);
    harness.dispatchWindow("online", new Event("online"));

    expect(harness.fakeLocation.assign).not.toHaveBeenCalled();
    expect(harness.originalReload).not.toHaveBeenCalled();
    expect(readStaleChunkRecoveryExhausted(harness.fakeWindow)).toEqual({
      reason: "desktop",
    });
  });

  it("arms the retry from the console hook when reload cannot be patched offline", () => {
    const harness = createFakeWindow(undefined, {
      onLine: false,
      lockReload: true,
    });
    installRouteChunkRecovery(harness.fakeWindow);
    rememberRouteChunkRecoveryNavigation(
      "https://example.com/dispatch/a",
      harness.fakeWindow,
    );

    harness.fakeWindow.console.error(
      "Error loading route module `/dispatch/assets/a.js`, reloading page...",
    );

    expect(harness.fakeLocation.assign).not.toHaveBeenCalled();
    expect(readStaleChunkRecoveryExhausted(harness.fakeWindow)).toBeUndefined();
    harness.dispatchWindow("online", new Event("online"));
    expect(harness.fakeLocation.assign).toHaveBeenCalledExactlyOnceWith(
      "https://example.com/dispatch/a",
    );
  });

  it("recovers global dynamic import errors using the intended target", () => {
    const { fakeWindow, fakeLocation, dispatchDocument, dispatchWindow } =
      createFakeWindow();

    installRouteChunkRecovery(fakeWindow);

    const anchor = {
      tagName: "A",
      href: "https://example.com/dispatch/new-app",
      hasAttribute: () => false,
      getAttribute: () => null,
      parentElement: null,
    };
    dispatchDocument("click", {
      defaultPrevented: false,
      button: 0,
      metaKey: false,
      ctrlKey: false,
      shiftKey: false,
      altKey: false,
      target: anchor,
    } as unknown as MouseEvent);

    const preventDefault = vi.fn();
    dispatchWindow("error", {
      error: new TypeError("Importing a module script failed."),
      message: "Importing a module script failed.",
      preventDefault,
    } as unknown as ErrorEvent);

    expectRecoveryNavigation(
      fakeLocation,
      "https://example.com/dispatch/new-app",
    );
    expect(preventDefault).toHaveBeenCalled();
  });

  it("recovers unhandled dynamic import navigation inside Agent-Native desktop", () => {
    const { fakeWindow, fakeLocation, dispatchDocument, dispatchWindow } =
      createFakeWindow("https://example.com/dispatch/apps", {
        userAgent: "Mozilla/5.0 Electron/41.2.2 AgentNativeDesktop/0.1.7",
      });

    installRouteChunkRecovery(fakeWindow);

    const anchor = {
      tagName: "A",
      href: "https://example.com/dispatch/new-app",
      hasAttribute: () => false,
      getAttribute: () => null,
      parentElement: null,
    };
    dispatchDocument("click", {
      defaultPrevented: false,
      button: 0,
      metaKey: false,
      ctrlKey: false,
      shiftKey: false,
      altKey: false,
      target: anchor,
    } as unknown as MouseEvent);

    const preventDefault = vi.fn();
    dispatchWindow("unhandledrejection", {
      reason: new Error(
        "Failed to fetch dynamically imported module: https://example.com/dispatch/assets/new-app-stale.js",
      ),
      preventDefault,
    } as unknown as PromiseRejectionEvent);

    expect(fakeLocation.assign).toHaveBeenCalledWith(
      "https://example.com/dispatch/new-app",
    );
    expect(fakeLocation.href).toBe("https://example.com/dispatch/new-app");
    expect(preventDefault).toHaveBeenCalled();
  });

  it("moves the current URL before reload when the browser will not let reload be patched", () => {
    const { fakeWindow, fakeLocation, originalReload, dispatchDocument } =
      createFakeWindow("https://example.com/dispatch/apps", {
        lockReload: true,
      });

    installRouteChunkRecovery(fakeWindow);

    const anchor = {
      tagName: "A",
      href: "https://example.com/dispatch/new-app",
      hasAttribute: () => false,
      getAttribute: () => null,
      parentElement: null,
    };
    dispatchDocument("click", {
      defaultPrevented: false,
      button: 0,
      metaKey: false,
      ctrlKey: false,
      shiftKey: false,
      altKey: false,
      target: anchor,
    } as unknown as MouseEvent);

    fakeWindow.console.error(
      "Error loading route module `/dispatch/assets/new-app-stale.js`, reloading page...",
    );
    fakeLocation.reload();

    expectRecoveryNavigation(
      fakeLocation,
      "https://example.com/dispatch/new-app",
    );
    expect(new URL(fakeLocation.href).pathname).toBe(
      `/dispatch/new-app${CHUNK_RECOVERY_PATH_SUFFIX}`,
    );
    expect(originalReload).toHaveBeenCalledOnce();
  });

  it("installs only once per window", () => {
    const { fakeWindow } = createFakeWindow();

    installRouteChunkRecovery(fakeWindow);
    installRouteChunkRecovery(fakeWindow);

    expect(fakeWindow.document.addEventListener).toHaveBeenCalledTimes(2);
    // oracle-change: a third window listener, popstate, drops the pending
    // target so that Back is never undone by recovery.
    expect(fakeWindow.addEventListener).toHaveBeenCalledTimes(3);
  });

  it("reloads for a failed module preload while ignoring other resource errors", () => {
    const { fakeWindow, fakeLocation, dispatchDocument } = createFakeWindow(
      "https://example.com/dispatch/apps?tab=activity#latest",
    );

    installRouteChunkRecovery(fakeWindow);

    dispatchDocument("error", {
      target: { tagName: "IMG", src: "https://example.com/avatar.png" },
    } as unknown as Event);
    expect(fakeLocation.assign).not.toHaveBeenCalled();

    dispatchDocument("error", {
      target: {
        tagName: "LINK",
        rel: "modulepreload",
        hasAttribute: (name: string) =>
          name === "data-agent-native-route-warmup",
        getAttribute: (name: string) =>
          name === "rel" ? "modulepreload" : null,
      },
    } as unknown as Event);
    expect(fakeLocation.assign).not.toHaveBeenCalled();

    dispatchDocument("error", {
      target: {
        tagName: "LINK",
        rel: "modulepreload",
        getAttribute: (name: string) =>
          name === "rel" ? "modulepreload" : null,
      },
    } as unknown as Event);

    expectRecoveryNavigation(
      fakeLocation,
      "https://example.com/dispatch/apps?tab=activity#latest",
    );
    expect(fakeLocation.assign).toHaveBeenCalledOnce();
  });

  it("ignores module scripts and preloads that failed on another origin", () => {
    const { fakeWindow, fakeLocation, dispatchDocument } = createFakeWindow(
      "https://example.com/docs/guide",
    );

    installRouteChunkRecovery(fakeWindow);

    dispatchDocument("error", {
      target: {
        tagName: "SCRIPT",
        type: "module",
        src: "https://static.cloudflareinsights.com/beacon.min.js",
      },
    } as unknown as Event);
    dispatchDocument("error", {
      target: {
        tagName: "LINK",
        rel: "modulepreload",
        href: "https://example.com.cdn.example/docs/assets/guide-1a2b.js",
        getAttribute: (name: string) =>
          name === "rel" ? "modulepreload" : null,
      },
    } as unknown as Event);
    expect(fakeLocation.assign).not.toHaveBeenCalled();

    dispatchDocument("error", {
      target: {
        tagName: "SCRIPT",
        type: "module",
        src: "https://example.com/docs/assets/guide-1a2b.js",
      },
    } as unknown as Event);

    expectRecoveryNavigation(fakeLocation, "https://example.com/docs/guide");
    expect(fakeLocation.assign).toHaveBeenCalledOnce();
  });

  it("recovers a failed inline module script, which has no src", () => {
    const { fakeWindow, fakeLocation, dispatchDocument } = createFakeWindow(
      "https://example.com/docs/guide",
    );

    installRouteChunkRecovery(fakeWindow);

    dispatchDocument("error", {
      target: { tagName: "SCRIPT", type: "module", src: "" },
    } as unknown as Event);

    expectRecoveryNavigation(fakeLocation, "https://example.com/docs/guide");
  });

  it("removes the browser cache buster after the fresh app shell loads", () => {
    const startUrl = new URL(
      "https://example.com/dispatch/apps?tab=activity#latest",
    );
    startUrl.searchParams.set(
      CHUNK_RECOVERY_QUERY_PARAM,
      CHUNK_RECOVERY_QUERY_VALUE,
    );
    startUrl.searchParams.set(CHUNK_RECOVERY_CACHE_BUSTER_PARAM, "cached");
    const { fakeWindow, fakeLocation, originalReplaceState } = createFakeWindow(
      startUrl.href,
    );

    installRouteChunkRecovery(fakeWindow);

    expect(originalReplaceState).toHaveBeenCalledWith(
      null,
      "",
      "/dispatch/apps?tab=activity#latest",
    );
    expect(fakeLocation.href).toBe(
      "https://example.com/dispatch/apps?tab=activity#latest",
    );
  });

  it("cleans the recovery path and keeps a cooldown when session storage is unavailable", () => {
    for (const storageOptions of [
      { sessionStorageThrows: true },
      { sessionStorageGetterThrows: true },
    ]) {
      const startUrl = new URL(
        `https://example.com/dispatch/apps${CHUNK_RECOVERY_PATH_SUFFIX}`,
      );
      const recoveryHash = new URLSearchParams();
      recoveryHash.set(
        CHUNK_RECOVERY_CACHE_BUSTER_PARAM,
        Date.now().toString(36),
      );
      recoveryHash.set(CHUNK_RECOVERY_ORIGINAL_HASH_PARAM, "");
      startUrl.hash = recoveryHash.toString();
      const { fakeWindow, fakeLocation, dispatchDocument } = createFakeWindow(
        startUrl.href,
        storageOptions,
      );

      installRouteChunkRecovery(fakeWindow);
      expect(new URL(fakeLocation.href).pathname).toBe("/dispatch/apps");
      expect(new URL(fakeLocation.href).hash).toBe("");

      dispatchDocument("error", {
        target: { tagName: "SCRIPT", type: "module" },
      } as unknown as Event);

      expect(fakeLocation.assign).not.toHaveBeenCalled();
      expect(readStaleChunkRecoveryExhausted(fakeWindow)).toEqual({
        reason: "cooldown",
      });
    }
  });

  it("preserves the storage-unavailable cooldown across a recovery navigation", () => {
    const firstPage = createFakeWindow("https://example.com/dispatch/apps", {
      sessionStorageThrows: true,
    });

    expect(reloadForStaleChunk(firstPage.fakeWindow, 1_000)).toBe(true);
    const recoveryUrl = firstPage.fakeLocation.assign.mock.calls[0]?.[0];
    expect(recoveryUrl).toBeDefined();
    const recoveryNavigation = new URL(recoveryUrl ?? "");
    expect(recoveryNavigation.pathname).toBe(
      `/dispatch/apps${CHUNK_RECOVERY_PATH_SUFFIX}`,
    );
    expect(
      new URLSearchParams(recoveryNavigation.hash.slice(1)).get(
        CHUNK_RECOVERY_CACHE_BUSTER_PARAM,
      ),
    ).toBe((1_000).toString(36));

    const nextPage = createFakeWindow(recoveryUrl ?? "", {
      sessionStorageThrows: true,
    });
    installRouteChunkRecovery(nextPage.fakeWindow);

    expect(reloadForStaleChunk(nextPage.fakeWindow, 5_000)).toBe(false);
    expect(readStaleChunkRecoveryExhausted(nextPage.fakeWindow)).toEqual({
      reason: "cooldown",
    });
    expect(nextPage.fakeLocation.assign).not.toHaveBeenCalled();

    expect(reloadForStaleChunk(nextPage.fakeWindow, 12_000)).toBe(true);
    expect(nextPage.fakeLocation.assign).toHaveBeenCalledOnce();
  });

  it("bounds same-route React Router reloads when there is no fresh target", () => {
    const { fakeWindow, fakeLocation, originalReload } = createFakeWindow();

    installRouteChunkRecovery(fakeWindow);

    fakeWindow.console.error(
      "Error loading route module `/dispatch/assets/new-app-stale.js`, reloading page...",
    );
    fakeLocation.reload();
    fakeWindow.console.error(
      "Error loading route module `/dispatch/assets/new-app-stale.js`, reloading page...",
    );
    fakeLocation.reload();

    expect(fakeLocation.assign).toHaveBeenCalledOnce();
    expectRecoveryNavigation(fakeLocation, "https://example.com/dispatch/apps");
    expect(originalReload).not.toHaveBeenCalled();
  });

  it("reloads the current page once for a stale chunk, then respects the cooldown", () => {
    const { fakeWindow, fakeLocation } = createFakeWindow(
      "https://example.com/dispatch/apps",
    );

    expect(reloadForStaleChunk(fakeWindow, 1_000)).toBe(true);
    expectRecoveryNavigation(fakeLocation, "https://example.com/dispatch/apps");

    expect(reloadForStaleChunk(fakeWindow, 5_000)).toBe(true);
    expect(fakeLocation.assign).toHaveBeenCalledTimes(1);

    expect(reloadForStaleChunk(fakeWindow, 20_000)).toBe(true);
    expect(fakeLocation.assign).toHaveBeenCalledTimes(2);
  });

  it("reloads the current page when an unhandled dynamic import rejection has no fresh target", () => {
    const { fakeWindow, fakeLocation, dispatchWindow } = createFakeWindow(
      "https://example.com/dispatch/apps",
    );

    installRouteChunkRecovery(fakeWindow);

    const preventDefault = vi.fn();
    dispatchWindow("unhandledrejection", {
      reason: new Error(
        "Failed to fetch dynamically imported module: https://example.com/dispatch/assets/AnalysisDetail-stale.js",
      ),
      preventDefault,
    } as unknown as PromiseRejectionEvent);

    expectRecoveryNavigation(fakeLocation, "https://example.com/dispatch/apps");
    expect(preventDefault).toHaveBeenCalled();
  });

  it("leaves Vite dev dynamic import recovery to the Vite handler", () => {
    const { fakeWindow, fakeLocation, dispatchWindow } = createFakeWindow(
      "https://example.com/dispatch/apps",
      { viteDevRecovery: true },
    );

    installRouteChunkRecovery(fakeWindow);

    const preventDefault = vi.fn();
    dispatchWindow("unhandledrejection", {
      reason: new Error(
        "Failed to fetch dynamically imported module: https://example.com/node_modules/.vite/deps/react.js",
      ),
      preventDefault,
    } as unknown as PromiseRejectionEvent);

    expect(fakeLocation.assign).not.toHaveBeenCalled();
    expect(preventDefault).not.toHaveBeenCalled();
  });

  it("leaves local Vite module asset errors to the dev server", () => {
    const { fakeWindow, fakeLocation, dispatchDocument } = createFakeWindow(
      "http://localhost:5173/dispatch/apps",
    );

    installRouteChunkRecovery(fakeWindow);
    dispatchDocument("error", {
      target: { tagName: "SCRIPT", type: "module" },
    } as unknown as Event);

    expect(fakeLocation.assign).not.toHaveBeenCalled();
  });

  it("reloads the current route for React Router failures in Vite dev", () => {
    const { fakeWindow, fakeLocation, originalReload } = createFakeWindow(
      "https://example.com/dispatch/apps",
      { viteDevRecovery: true },
    );

    installRouteChunkRecovery(fakeWindow);

    fakeWindow.console.error(
      "Error loading route module `/dispatch/assets/apps-stale.js`, reloading page...",
    );
    fakeLocation.reload();
    fakeWindow.console.error(
      "Error loading route module `/dispatch/assets/apps-stale.js`, reloading page...",
    );
    fakeLocation.reload();

    expect(fakeLocation.assign).toHaveBeenCalledWith(
      "https://example.com/dispatch/apps",
    );
    expect(originalReload).not.toHaveBeenCalled();
  });

  it("does not replay a stale navigation target for Vite route failures", () => {
    const { fakeWindow, fakeLocation, dispatchDocument } = createFakeWindow(
      "https://example.com/home",
      { viteDevRecovery: true },
    );

    installRouteChunkRecovery(fakeWindow);

    const anchor = {
      tagName: "A",
      href: "https://example.com/chat/chat-new",
      hasAttribute: () => false,
      getAttribute: () => null,
      parentElement: null,
    };
    dispatchDocument("click", {
      defaultPrevented: false,
      button: 0,
      metaKey: false,
      ctrlKey: false,
      shiftKey: false,
      altKey: false,
      target: anchor,
    } as unknown as MouseEvent);

    fakeWindow.console.error(
      "Error loading route module `/chat/assets/route.js`, reloading page...",
    );
    fakeLocation.reload();

    expect(fakeLocation.assign).toHaveBeenCalledWith(
      "https://example.com/home",
    );
  });

  it("recoverFromStaleChunkError only recovers dynamic import failures", () => {
    const { fakeWindow, fakeLocation } = createFakeWindow();

    expect(
      recoverFromStaleChunkError(new Error("totally unrelated"), fakeWindow),
    ).toBe(false);
    expect(fakeLocation.assign).not.toHaveBeenCalled();

    expect(
      recoverFromStaleChunkError(
        new Error(
          "Failed to fetch dynamically imported module: https://example.com/dispatch/assets/x.js",
        ),
        fakeWindow,
      ),
    ).toBe(true);
    expect(fakeLocation.assign).toHaveBeenCalledOnce();
  });

  it("does not auto-reload stale chunks inside Agent-Native desktop", () => {
    const { fakeWindow, fakeLocation } = createFakeWindow(
      "https://example.com/dispatch/apps",
      { userAgent: "Mozilla/5.0 Electron/41.2.2 AgentNativeDesktop/0.1.7" },
    );

    expect(reloadForStaleChunk(fakeWindow, 1_000)).toBe(false);
    expect(
      recoverFromStaleChunkError(
        new Error(
          "Failed to fetch dynamically imported module: https://example.com/dispatch/assets/x.js",
        ),
        fakeWindow,
      ),
    ).toBe(false);
    expect(fakeLocation.assign).not.toHaveBeenCalled();
  });
  describe("when a reload cannot recover the stale chunk", () => {
    const staleChunk = new Error(
      "Failed to fetch dynamically imported module: https://example.com/dispatch/assets/x.js",
    );

    it("stays silent while a reload is actually attempted", () => {
      const { fakeWindow } = createFakeWindow();
      const dispatchEvent = vi.fn();
      (fakeWindow as unknown as { dispatchEvent: unknown }).dispatchEvent =
        dispatchEvent;

      expect(recoverFromStaleChunkError(staleChunk, fakeWindow)).toBe(true);

      expect(readStaleChunkRecoveryExhausted(fakeWindow)).toBeUndefined();
      expect(dispatchEvent).not.toHaveBeenCalled();
    });

    it("stays silent for chunks that fail while this page's own recovery reload is unloading", () => {
      const { fakeWindow, fakeLocation } = createFakeWindow();
      const dispatchEvent = vi.fn();
      (fakeWindow as unknown as { dispatchEvent: unknown }).dispatchEvent =
        dispatchEvent;

      expect(reloadForStaleChunk(fakeWindow, 1_000)).toBe(true);
      expect(reloadForStaleChunk(fakeWindow, 1_050)).toBe(true);
      expect(reloadForStaleChunk(fakeWindow, 3_000)).toBe(true);

      expect(fakeLocation.assign).toHaveBeenCalledOnce();
      expect(readStaleChunkRecoveryExhausted(fakeWindow)).toBeUndefined();
      expect(dispatchEvent).not.toHaveBeenCalled();
    });

    it("keeps suppressing through the full cooldown but not past it", () => {
      const { fakeWindow, fakeLocation } = createFakeWindow();
      expect(reloadForStaleChunk(fakeWindow, 1_000)).toBe(true);
      expect(reloadForStaleChunk(fakeWindow, 11_000)).toBe(true);
      expect(fakeLocation.assign).toHaveBeenCalledOnce();
      expect(reloadForStaleChunk(fakeWindow, 11_001)).toBe(true);
      expect(fakeLocation.assign).toHaveBeenCalledTimes(2);
      expect(readStaleChunkRecoveryExhausted(fakeWindow)).toBeUndefined();
    });

    it("reports exhaustion when the navigating marker is stale or malformed", () => {
      const stale = createFakeWindow();
      const win = stale.fakeWindow as unknown as Record<string, unknown>;
      win[STALE_CHUNK_RELOAD_AT_KEY] = 999_900;
      win[STALE_CHUNK_NAVIGATING_AT_KEY] = 1_000;
      expect(reloadForStaleChunk(stale.fakeWindow, 1_000_000)).toBe(false);
      expect(readStaleChunkRecoveryExhausted(stale.fakeWindow)).toEqual({
        reason: "cooldown",
      });

      const malformed = createFakeWindow();
      const mWin = malformed.fakeWindow as unknown as Record<string, unknown>;
      mWin[STALE_CHUNK_RELOAD_AT_KEY] = 1_000;
      mWin[STALE_CHUNK_NAVIGATING_AT_KEY] = "1000";
      expect(reloadForStaleChunk(malformed.fakeWindow, 1_050)).toBe(false);
    });

    it("clears the navigating marker when both navigation attempts throw", () => {
      const { fakeWindow, fakeLocation } = createFakeWindow();
      fakeLocation.assign.mockImplementation(() => {
        throw new Error("blocked");
      });
      Object.defineProperty(fakeLocation, "href", {
        configurable: true,
        get: () => "https://example.com/dispatch/apps",
        set: () => {
          throw new Error("blocked");
        },
      });

      expect(() => reloadForStaleChunk(fakeWindow, 1_000)).toThrow("blocked");
      expect(
        (fakeWindow as unknown as Record<string, unknown>)[
          STALE_CHUNK_NAVIGATING_AT_KEY
        ],
      ).toBeUndefined();
      expect(reloadForStaleChunk(fakeWindow, 1_050)).toBe(false);
    });

    it("falls back to href assignment when assign throws once", () => {
      const { fakeWindow, fakeLocation } = createFakeWindow();
      fakeLocation.assign.mockImplementation(() => {
        throw new Error("assign blocked");
      });

      expect(reloadForStaleChunk(fakeWindow, 1_000)).toBe(true);
      expect(fakeLocation.href).toContain(CHUNK_RECOVERY_QUERY_PARAM);
    });

    it("reports exactly once when a reloaded page still hits the cooldown", () => {
      const first = createFakeWindow();
      expect(reloadForStaleChunk(first.fakeWindow, Date.now())).toBe(true);
      const recoveryUrl = first.fakeLocation.assign.mock.calls[0]?.[0];

      const { fakeWindow } = createFakeWindow(recoveryUrl);
      const dispatchEvent = vi.fn();
      (fakeWindow as unknown as { dispatchEvent: unknown }).dispatchEvent =
        dispatchEvent;
      installRouteChunkRecovery(fakeWindow);

      expect(reloadForStaleChunk(fakeWindow, Date.now())).toBe(false);
      expect(reloadForStaleChunk(fakeWindow, Date.now())).toBe(false);

      expect(readStaleChunkRecoveryExhausted(fakeWindow)).toEqual({
        reason: "cooldown",
      });
      expect(dispatchEvent).toHaveBeenCalledTimes(1);
      const event = dispatchEvent.mock.calls[0][0] as CustomEvent;
      expect(event.type).toBe(STALE_CHUNK_RECOVERY_EXHAUSTED_EVENT);
      expect(event.detail).toEqual({ reason: "cooldown" });
    });

    it("reports exactly once on desktop, where it never reloads", () => {
      const { fakeWindow, fakeLocation, dispatchWindow } = createFakeWindow(
        "https://example.com/dispatch/apps",
        { userAgent: "Mozilla/5.0 Electron/41.2.2 AgentNativeDesktop/0.1.7" },
      );
      const dispatchEvent = vi.fn();
      (fakeWindow as unknown as { dispatchEvent: unknown }).dispatchEvent =
        dispatchEvent;
      installRouteChunkRecovery(fakeWindow);

      for (let i = 0; i < 3; i += 1) {
        dispatchWindow("unhandledrejection", {
          reason: staleChunk,
          preventDefault: vi.fn(),
        } as unknown as PromiseRejectionEvent);
      }

      expect(fakeLocation.assign).not.toHaveBeenCalled();
      expect(readStaleChunkRecoveryExhausted(fakeWindow)).toEqual({
        reason: "desktop",
      });
      expect(dispatchEvent).toHaveBeenCalledTimes(1);
    });

    it("reports once and never navigates inside a transplanted MCP App embed", () => {
      const {
        fakeWindow,
        fakeLocation,
        originalReplaceState,
        dispatchDocument,
        dispatchWindow,
      } = createFakeWindow(
        "https://abc123.claudemcpcontent.com/crm/records/1?embedded=1",
      );
      (fakeWindow as unknown as Record<string, unknown>)[
        EXTERNAL_EMBED_WINDOW_KEY
      ] = { origin: "https://app.example.test" };
      const dispatchEvent = vi.fn();
      (fakeWindow as unknown as { dispatchEvent: unknown }).dispatchEvent =
        dispatchEvent;
      installRouteChunkRecovery(fakeWindow);
      fakeWindow.history.pushState(null, "", "/crm/records/2");
      originalReplaceState.mockClear();

      dispatchDocument("error", {
        target: {
          getAttribute: (name: string) =>
            name === "rel" ? "modulepreload" : null,
          hasAttribute: () => false,
          rel: "modulepreload",
          tagName: "LINK",
        },
      } as unknown as Event);
      dispatchWindow("unhandledrejection", {
        reason: staleChunk,
        preventDefault: vi.fn(),
      } as unknown as PromiseRejectionEvent);

      expect(fakeLocation.assign).not.toHaveBeenCalled();
      expect(originalReplaceState).not.toHaveBeenCalled();
      expect(readStaleChunkRecoveryExhausted(fakeWindow)).toEqual({
        reason: "external-embed",
      });
      expect(dispatchEvent).toHaveBeenCalledTimes(1);
    });

    it("in an MCP App embed, reports the app's own failed files but not another site's", () => {
      const { fakeWindow, fakeLocation, dispatchDocument } = createFakeWindow(
        "https://abc123.claudemcpcontent.com/crm/records/1?embedded=1",
      );
      (fakeWindow as unknown as Record<string, unknown>)[
        EXTERNAL_EMBED_WINDOW_KEY
      ] = { origin: "https://app.example.test" };
      installRouteChunkRecovery(fakeWindow);

      dispatchDocument("error", {
        target: {
          tagName: "SCRIPT",
          type: "module",
          src: "https://static.cloudflareinsights.com/beacon.min.js",
        },
      } as unknown as Event);
      expect(readStaleChunkRecoveryExhausted(fakeWindow)).toBeUndefined();

      // The transplant points the app's root-relative links at its own origin.
      dispatchDocument("error", {
        target: {
          tagName: "LINK",
          rel: "modulepreload",
          href: "https://app.example.test/assets/records-1a2b.js",
          getAttribute: (name: string) =>
            name === "rel" ? "modulepreload" : null,
          hasAttribute: () => false,
        },
      } as unknown as Event);

      expect(fakeLocation.assign).not.toHaveBeenCalled();
      expect(readStaleChunkRecoveryExhausted(fakeWindow)).toEqual({
        reason: "external-embed",
      });
    });
  });
});
