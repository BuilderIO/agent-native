// @vitest-environment happy-dom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  AgentNativeRouteWarmup,
  warmRoute,
  __routeWarmupInternalsForTests,
} from "./route-warmup.js";

const WARMUP_SELECTOR = "link[data-agent-native-route-warmup]";

const SAFARI_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15";
const CHROME_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36";

function setUserAgent(ua: string) {
  Object.defineProperty(navigator, "userAgent", {
    configurable: true,
    get: () => ua,
  });
}

function setReadyState(value: DocumentReadyState) {
  Object.defineProperty(document, "readyState", {
    configurable: true,
    get: () => value,
  });
}

describe("AgentNativeRouteWarmup", () => {
  let root: Root | null = null;
  let container: HTMLDivElement;
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.useFakeTimers();
    setUserAgent(SAFARI_UA);
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    __routeWarmupInternalsForTests.resetRouteWarmupCachesForTests();
    document.head.innerHTML = "";
    document.body.innerHTML =
      '<a href="/screenshots" data-an-prefetch="render">Screenshots</a>';
    window.__reactRouterManifest = {
      routes: {
        root: { id: "root", path: "", module: "/assets/root-AbC123.js" },
        "routes/screenshots": {
          id: "routes/screenshots",
          parentId: "root",
          path: "screenshots",
          hasLoader: true,
          module: "/assets/screenshots-DeF456.js",
          imports: ["/assets/IconCamera-GhI789.js"],
        },
      },
    };
    fetchMock = vi.fn(async () => new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(performance, "getEntriesByType").mockReturnValue([]);
    container = document.createElement("div");
    document.body.appendChild(container);
  });

  afterEach(async () => {
    await act(async () => root?.unmount());
    root = null;
    delete (document as { readyState?: DocumentReadyState }).readyState;
    delete window.__reactRouterManifest;
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  async function mount() {
    await act(async () => {
      root = createRoot(container);
      root.render(<AgentNativeRouteWarmup config={{ strategy: "render" }} />);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
  }

  function fetchedPaths(): string[] {
    return fetchMock.mock.calls
      .map(([input]) => new URL(String(input), window.location.href).pathname)
      .sort();
  }

  function warmedModulePaths(): string[] {
    return Array.from(
      document.querySelectorAll<HTMLLinkElement>(WARMUP_SELECTOR),
    ).map((link) => new URL(link.href).pathname);
  }

  it("holds module preloads until WebKit's unused-preload check after load has run", async () => {
    setReadyState("complete");
    await mount();

    expect(warmedModulePaths()).toEqual([]);
    // The module files go into the HTTP cache with plain fetches meanwhile.
    expect(fetchedPaths()).toEqual([
      "/assets/IconCamera-GhI789.js",
      "/assets/root-AbC123.js",
      "/assets/screenshots-DeF456.js",
      "/screenshots.data",
    ]);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(3_999);
    });
    expect(warmedModulePaths()).toEqual([]);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(warmedModulePaths()).toEqual([
      "/assets/root-AbC123.js",
      "/assets/screenshots-DeF456.js",
      "/assets/IconCamera-GhI789.js",
    ]);
  });

  it("starts the hold at the load event when the page is still loading", async () => {
    setReadyState("loading");
    await mount();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(9_000);
    });
    expect(warmedModulePaths()).toEqual([]);

    setReadyState("complete");
    await act(async () => {
      window.dispatchEvent(new Event("load"));
      await vi.advanceTimersByTimeAsync(3_999);
    });
    expect(warmedModulePaths()).toEqual([]);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(warmedModulePaths()).toHaveLength(3);
  });

  it("keeps holding module preloads while the load event is late", async () => {
    setReadyState("loading");
    await mount();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000);
    });
    expect(warmedModulePaths()).toEqual([]);
    expect(fetchedPaths()).toContain("/assets/screenshots-DeF456.js");

    setReadyState("complete");
    await act(async () => {
      window.dispatchEvent(new Event("load"));
      await vi.advanceTimersByTimeAsync(4_000);
    });
    expect(warmedModulePaths()).toHaveLength(3);
  });

  it("retries a failed module fetch during the hold after a delay, at most three times", async () => {
    let screenshotFetches = 0;
    fetchMock.mockImplementation(async (input: unknown) => {
      const path = new URL(String(input), window.location.href).pathname;
      if (path === "/assets/screenshots-DeF456.js") {
        screenshotFetches++;
        return new Response("", { status: 503 });
      }
      return new Response("{}", { status: 200 });
    });
    setReadyState("loading");
    await mount();
    expect(screenshotFetches).toBe(1);

    async function rescanAfter(ms: number) {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(ms);
        document.body.appendChild(document.createElement("div"));
        await vi.advanceTimersByTimeAsync(0);
      });
    }
    await rescanAfter(0);
    await rescanAfter(4_000);
    expect(screenshotFetches).toBe(1);
    await rescanAfter(1_000);
    expect(screenshotFetches).toBe(2);
    await rescanAfter(5_000);
    expect(screenshotFetches).toBe(3);
    await rescanAfter(60_000);
    expect(screenshotFetches).toBe(3);
    expect(
      fetchedPaths().filter((path) => path === "/assets/root-AbC123.js"),
    ).toHaveLength(1);
  });

  it("preloads at once when the load event ended long enough ago", async () => {
    setReadyState("complete");
    vi.spyOn(performance, "now").mockReturnValue(20_000);
    vi.spyOn(performance, "getEntriesByType").mockReturnValue([
      { loadEventEnd: 1_000 } as PerformanceNavigationTiming,
    ]);
    await mount();

    expect(warmedModulePaths()).toHaveLength(3);
  });

  it.each([
    ["pointerover", () => new Event("pointerover", { bubbles: true })],
    ["touchstart", () => new Event("touchstart", { bubbles: true })],
    ["focusin", () => new FocusEvent("focusin", { bubbles: true })],
  ])(
    "preloads a link right away on %s, even during the hold",
    async (_name, intentEvent) => {
      setReadyState("complete");
      document.body.innerHTML = '<a href="/screenshots">Screenshots</a>';
      container = document.createElement("div");
      document.body.appendChild(container);
      await act(async () => {
        root = createRoot(container);
        root.render(<AgentNativeRouteWarmup config={{ strategy: "intent" }} />);
      });
      expect(warmedModulePaths()).toEqual([]);

      const link = document.querySelector("a")!;
      await act(async () => {
        link.dispatchEvent(intentEvent());
      });
      expect(warmedModulePaths()).toEqual([
        "/assets/root-AbC123.js",
        "/assets/screenshots-DeF456.js",
        "/assets/IconCamera-GhI789.js",
      ]);
      expect(fetchedPaths()).toEqual(["/screenshots.data"]);
    },
  );

  it("tells the app about each link it warms, using its latest callback", async () => {
    setReadyState("complete");
    document.body.innerHTML = '<a href="/screenshots">Screenshots</a>';
    container = document.createElement("div");
    document.body.appendChild(container);
    const first = vi.fn();
    const latest = vi.fn();
    const config = { strategy: "intent" } as const;
    await act(async () => {
      root = createRoot(container);
      root.render(<AgentNativeRouteWarmup config={config} onWarm={first} />);
    });
    await act(async () => {
      root?.render(<AgentNativeRouteWarmup config={config} onWarm={latest} />);
    });
    const link = document.querySelector("a");
    await act(async () => {
      link?.dispatchEvent(new Event("pointerover", { bubbles: true }));
    });
    expect(first).not.toHaveBeenCalled();
    expect(latest).toHaveBeenCalledWith(link?.href, true);
  });

  it("drops the hold when it unmounts", async () => {
    setReadyState("complete");
    await mount();
    await act(async () => root?.unmount());
    root = null;

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_000);
    });
    expect(warmedModulePaths()).toEqual([]);
  });

  it("drops the hold when it unmounts before the load event", async () => {
    setReadyState("loading");
    await mount();
    await act(async () => root?.unmount());
    root = null;

    setReadyState("complete");
    await act(async () => {
      window.dispatchEvent(new Event("load"));
      await vi.advanceTimersByTimeAsync(5_000);
    });
    expect(warmedModulePaths()).toEqual([]);
  });

  it("emits low-priority modulepreload immediately on Chromium without the WebKit hold", async () => {
    setUserAgent(CHROME_UA);
    setReadyState("complete");
    await mount();

    expect(warmedModulePaths()).toEqual([
      "/assets/root-AbC123.js",
      "/assets/screenshots-DeF456.js",
      "/assets/IconCamera-GhI789.js",
    ]);
    for (const link of document.querySelectorAll<HTMLLinkElement>(
      WARMUP_SELECTOR,
    )) {
      expect(link.getAttribute("fetchpriority")).toBe("low");
    }
  });

  it("warms on pointerdown and supports data-an-prefetch-href elements", async () => {
    setReadyState("complete");
    document.body.innerHTML =
      '<button type="button" data-an-prefetch-href="/screenshots">Open</button>';
    container = document.createElement("div");
    document.body.appendChild(container);
    await act(async () => {
      root = createRoot(container);
      root.render(<AgentNativeRouteWarmup config={{ strategy: "intent" }} />);
    });
    expect(warmedModulePaths()).toEqual([]);

    const button = document.querySelector("button");
    expect(button).not.toBeNull();
    await act(async () => {
      button?.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    });
    expect(warmedModulePaths()).toEqual([
      "/assets/root-AbC123.js",
      "/assets/screenshots-DeF456.js",
      "/assets/IconCamera-GhI789.js",
    ]);
    expect(
      document
        .querySelector<HTMLLinkElement>(WARMUP_SELECTOR)
        ?.getAttribute("fetchpriority"),
    ).toBe("high");
  });

  it("trickle-warms interactive manifest routes during idle even without links in the DOM", async () => {
    setUserAgent(CHROME_UA);
    setReadyState("complete");
    document.body.innerHTML = "<div>No links yet</div>";
    window.__reactRouterManifest = {
      routes: {
        root: { id: "root", path: "", module: "/assets/root-AbC123.js" },
        "routes/page.$pageId": {
          id: "routes/page.$pageId",
          parentId: "root",
          path: "page/:pageId",
          module: "/assets/page-XyZ111.js",
          css: ["/assets/page-XyZ111.css"],
        },
        "routes/settings": {
          id: "routes/settings",
          parentId: "root",
          path: "settings",
          module: "/assets/settings-QwE222.js",
        },
      },
    };
    container = document.createElement("div");
    document.body.appendChild(container);
    await act(async () => {
      root = createRoot(container);
      root.render(<AgentNativeRouteWarmup config={{ strategy: "viewport" }} />);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });

    expect(warmedModulePaths()).toEqual([
      "/assets/page-XyZ111.js",
      "/assets/settings-QwE222.js",
    ]);
    expect(fetchedPaths()).toContain("/assets/page-XyZ111.css");
  });

  it("exposes warmRoute for imperative navigation triggers", () => {
    setUserAgent(CHROME_UA);
    warmRoute("/screenshots", { data: true });

    expect(warmedModulePaths()).toEqual([
      "/assets/root-AbC123.js",
      "/assets/screenshots-DeF456.js",
      "/assets/IconCamera-GhI789.js",
    ]);
    expect(fetchedPaths()).toEqual(["/screenshots.data"]);
  });

  it("skips already loaded document scripts/stylesheets and respects saveData / 2g connections", async () => {
    setUserAgent(CHROME_UA);
    setReadyState("complete");
    document.head.innerHTML =
      '<link rel="modulepreload" href="/assets/root-AbC123.js">' +
      '<link rel="stylesheet" href="/assets/screenshots-DeF456.css">';
    window.__reactRouterManifest = {
      routes: {
        root: { id: "root", path: "", module: "/assets/root-AbC123.js" },
        "routes/screenshots": {
          id: "routes/screenshots",
          parentId: "root",
          path: "screenshots",
          module: "/assets/screenshots-DeF456.js",
          css: ["/assets/screenshots-DeF456.css"],
        },
      },
    };
    await mount();
    expect(warmedModulePaths()).toEqual(["/assets/screenshots-DeF456.js"]);
    expect(fetchedPaths()).not.toContain("/assets/screenshots-DeF456.css");

    await act(async () => root?.unmount());
    root = null;
    __routeWarmupInternalsForTests.resetRouteWarmupCachesForTests();
    document.head.innerHTML = "";
    Object.defineProperty(navigator, "connection", {
      configurable: true,
      value: { effectiveType: "2g" },
    });
    warmRoute("/screenshots");
    expect(warmedModulePaths()).toEqual([]);
    Object.defineProperty(navigator, "connection", {
      configurable: true,
      value: undefined,
    });
  });

  it("batches idle manifest warmup on WebKit during hold, upgrades after hold, and cleans up on unmount", async () => {
    setUserAgent(SAFARI_UA);
    setReadyState("complete");
    document.body.innerHTML = "<div>Empty</div>";
    window.__reactRouterManifest = {
      routes: {
        root: { id: "root", path: "", module: "/assets/root-AbC123.js" },
        "routes/page.$id": {
          id: "routes/page.$id",
          parentId: "root",
          path: "page/:id",
          module: "/assets/page-1.js",
        },
        "routes/settings": {
          id: "routes/settings",
          parentId: "root",
          path: "settings",
          module: "/assets/settings-1.js",
        },
        "routes/trash": {
          id: "routes/trash",
          parentId: "root",
          path: "trash",
          module: "/assets/trash-1.js",
        },
      },
    };
    const ricCallbacks: Array<() => void> = [];
    const cancelIdleCallback = vi.fn();
    Object.defineProperty(window, "requestIdleCallback", {
      configurable: true,
      value: (cb: () => void) => {
        ricCallbacks.push(cb);
        return 42;
      },
    });
    Object.defineProperty(window, "cancelIdleCallback", {
      configurable: true,
      value: cancelIdleCallback,
    });

    container = document.createElement("div");
    document.body.appendChild(container);
    await act(async () => {
      root = createRoot(container);
      root.render(<AgentNativeRouteWarmup config={{ strategy: "viewport" }} />);
    });
    expect(ricCallbacks).toHaveLength(1);
    await act(async () => {
      ricCallbacks[0]?.();
      await vi.advanceTimersByTimeAsync(100);
    });
    expect(warmedModulePaths()).toEqual([]);
    expect(fetchedPaths()).toEqual([
      "/assets/page-1.js",
      "/assets/settings-1.js",
      "/assets/trash-1.js",
    ]);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(4_000);
    });
    expect(warmedModulePaths()).toEqual([
      "/assets/page-1.js",
      "/assets/settings-1.js",
      "/assets/trash-1.js",
    ]);

    await act(async () => root?.unmount());
    root = null;
    expect(cancelIdleCallback).toHaveBeenCalledWith(42);
    delete (window as { requestIdleCallback?: unknown }).requestIdleCallback;
    delete (window as { cancelIdleCallback?: unknown }).cancelIdleCallback;
  });

  it("handles warmRoute intent=false on WebKit and retries failed data fetches", async () => {
    setUserAgent(SAFARI_UA);
    let dataAttempts = 0;
    const customFetch = vi.fn(async (input: unknown) => {
      const pathname = new URL(String(input), window.location.href).pathname;
      if (pathname === "/screenshots.data") {
        dataAttempts += 1;
        if (dataAttempts === 1) {
          throw new Error("offline");
        }
      }
      return new Response("{}", { status: 200 });
    });
    vi.stubGlobal("fetch", customFetch);
    warmRoute("/screenshots", { data: true, intent: false });
    await act(async () => {
      await Promise.resolve();
    });
    expect(warmedModulePaths()).toEqual([]);
    const customPaths = customFetch.mock.calls.map(
      ([input]) => new URL(String(input), window.location.href).pathname,
    );
    expect(customPaths).toContain("/assets/screenshots-DeF456.js");

    warmRoute("/screenshots", { data: true, intent: true });
    expect(warmedModulePaths()).toContain("/assets/screenshots-DeF456.js");
    expect(dataAttempts).toBe(2);
  });
});
