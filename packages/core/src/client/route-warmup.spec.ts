// @vitest-environment happy-dom

import { beforeEach, describe, expect, it } from "vitest";

import { __routeWarmupInternalsForTests } from "./route-warmup.js";

const {
  getManifestRouteTree,
  hasReactRouterManifestRoutes,
  hasWarmableRouteAssets,
  isClientRouteUrl,
  parseBuildTimeRouteWarmupConfig,
  dataRouteUrlForHref,
  dataRouteUrlsForHref,
  renderWarmupLinksForSelector,
  routeAssetUrlsForHref,
  resetRouteWarmupCachesForTests,
  warmRouteAssetsForHref,
} = __routeWarmupInternalsForTests;

describe("route warmup runtime helpers", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
    delete window.__reactRouterManifest;
    delete window.__reactRouterContext;
    resetRouteWarmupCachesForTests();
  });

  it("parses JSON-injected route warmup config strings", () => {
    expect(
      parseBuildTimeRouteWarmupConfig(
        JSON.stringify({ strategy: "viewport", data: false }),
      ),
    ).toEqual({ strategy: "viewport", data: false });
    expect(parseBuildTimeRouteWarmupConfig(JSON.stringify("render"))).toBe(
      "render",
    );
    expect(parseBuildTimeRouteWarmupConfig("render")).toBe("render");
  });

  it("uses React Router single-fetch data endpoints", () => {
    expect(new URL(dataRouteUrlForHref("/")!).pathname).toBe("/_.data");
    expect(new URL(dataRouteUrlForHref("/docs/")!).pathname).toBe(
      "/docs/_.data",
    );

    window.__reactRouterContext = { basename: "/dispatch" };
    expect(new URL(dataRouteUrlForHref("/dispatch")!).pathname).toBe(
      "/dispatch/_.data",
    );
  });

  it("prefetches only server loaders, skipping clientLoader routes like React Router", () => {
    window.__reactRouterManifest = {
      routes: {
        root: {
          id: "root",
          path: "",
          hasLoader: true,
        },
        docs: {
          id: "docs",
          parentId: "root",
          path: "docs",
        },
        "routes/docs._index": {
          id: "routes/docs._index",
          parentId: "docs",
          index: true,
          hasLoader: true,
          clientLoaderModule: "/assets/docs._index.js",
        },
        "routes/docs.$slug": {
          id: "routes/docs.$slug",
          parentId: "docs",
          path: ":slug",
          hasLoader: true,
          clientLoaderModule: "/assets/docs.$slug.js",
        },
      },
    };

    expect(
      dataRouteUrlsForHref("/docs/?tab=cloud").map((href) => {
        const url = new URL(href);
        return `${url.pathname}?${url.searchParams.toString()}`;
      }),
    ).toEqual(["/docs/_.data?tab=cloud&_routes=root"]);

    expect(
      dataRouteUrlsForHref("/docs/getting-started?tab=cloud").map((href) => {
        const url = new URL(href);
        return `${url.pathname}?${url.searchParams.toString()}`;
      }),
    ).toEqual(["/docs/getting-started.data?tab=cloud&_routes=root"]);

    expect(
      new URL(dataRouteUrlsForHref("/docs/?index")[0]!).searchParams.has(
        "index",
      ),
    ).toBe(false);

    window.__reactRouterContext = { basename: "/dispatch" };
    expect(new URL(dataRouteUrlsForHref("/dispatch/docs/")[0]!).pathname).toBe(
      "/dispatch/docs/_.data",
    );
  });

  it("prefetches no data when every loader on the path is a clientLoader", () => {
    window.__reactRouterManifest = {
      routes: {
        root: { id: "root", path: "" },
        "routes/design.$id": {
          id: "routes/design.$id",
          parentId: "root",
          path: "design/:id",
          hasLoader: true,
          hasClientLoader: true,
        },
      },
    };

    expect(dataRouteUrlsForHref("/design/abc")).toEqual([]);
  });

  it("never warms paths the server answers, even under a catch-all route", () => {
    window.__reactRouterManifest = {
      routes: {
        root: { id: "root", path: "", hasLoader: true },
        "routes/$": {
          id: "routes/$",
          parentId: "root",
          path: "*",
          hasLoader: true,
        },
      },
    };
    const serverPaths = [
      "/mcp/connect",
      "/mcp",
      "/.well-known/agent-card.json",
      "/api/automations/trigger",
      "/_agent-native/actions/list-automations",
      "/cdn-cgi/trace",
    ];

    for (const path of serverPaths) {
      expect(dataRouteUrlsForHref(path), path).toEqual([]);
      expect(
        isClientRouteUrl(new URL(path, window.location.origin)),
        path,
      ).toBe(false);
    }
    expect(dataRouteUrlsForHref("/mcp-servers")).toHaveLength(1);

    window.__reactRouterContext = { basename: "/mail" };
    expect(dataRouteUrlsForHref("/mail/mcp/connect?locale=en")).toEqual([]);
    expect(dataRouteUrlsForHref("/mail/inbox")).toHaveLength(1);
  });

  it("refreshes the route tree when React Router patches manifest routes in place", () => {
    const manifest = {
      routes: {
        root: { id: "root", path: "/" },
      },
    };

    const initialTree = getManifestRouteTree(manifest);
    expect(initialTree[0]?.children).toBeUndefined();

    manifest.routes.docs = {
      id: "docs",
      parentId: "root",
      path: "docs",
    };

    const patchedTree = getManifestRouteTree(manifest);
    expect(patchedTree).not.toBe(initialTree);
    expect(patchedTree[0]?.children?.[0]).toMatchObject({
      id: "docs",
      path: "docs",
    });
  });

  it("requires a React Router manifest before route data warmup can run", () => {
    expect(hasReactRouterManifestRoutes()).toBe(false);

    window.__reactRouterManifest = { routes: {} };
    expect(hasReactRouterManifestRoutes()).toBe(false);

    window.__reactRouterManifest = {
      routes: {
        root: { id: "root", path: "/" },
      },
    };
    expect(hasReactRouterManifestRoutes()).toBe(true);
  });

  it("recognizes production route manifests without relying on import.meta.env", () => {
    window.__reactRouterManifest = {
      routes: {
        root: {
          id: "root",
          path: "",
          module: "/assets/root-AbC123.js",
          imports: ["/assets/vendor-DeF456.js"],
        },
        "routes/docs._index": {
          id: "routes/docs._index",
          parentId: "root",
          path: "docs",
          index: true,
          module: "/assets/docs._index-DNb8kxCk.js",
          imports: ["/assets/MarkdownRenderer-ri6QZniN.js"],
        },
      },
    };

    expect(hasWarmableRouteAssets()).toBe(true);
    expect(
      routeAssetUrlsForHref("/docs").map((href) => new URL(href).pathname),
    ).toEqual([
      "/assets/root-AbC123.js",
      "/assets/vendor-DeF456.js",
      "/assets/docs._index-DNb8kxCk.js",
      "/assets/MarkdownRenderer-ri6QZniN.js",
    ]);
    expect(isClientRouteUrl(new URL("/docs", window.location.origin))).toBe(
      true,
    );
    expect(
      isClientRouteUrl(new URL("/not-a-route", window.location.origin)),
    ).toBe(false);
    expect(
      isClientRouteUrl(
        new URL("/cdn-cgi/l/email-protection", window.location.origin),
      ),
    ).toBe(false);
  });

  it("does not warm dev source module ids from the route manifest", () => {
    window.__reactRouterManifest = {
      routes: {
        root: {
          id: "root",
          path: "",
          module: "/app/root.tsx",
          imports: ["/@fs/Users/example/app/components/Nav.tsx"],
        },
        "routes/docs._index": {
          id: "routes/docs._index",
          parentId: "root",
          path: "docs",
          index: true,
          module: "/app/routes/docs._index.tsx",
        },
      },
    };

    expect(hasWarmableRouteAssets()).toBe(false);
    expect(routeAssetUrlsForHref("/docs")).toEqual([]);
  });

  it("marks speculative module preloads so chunk recovery can ignore them", () => {
    window.__reactRouterManifest = {
      routes: {
        root: {
          id: "root",
          path: "",
          module: "/assets/root-AbC123.js",
        },
        "routes/docs._index": {
          id: "routes/docs._index",
          parentId: "root",
          path: "docs",
          index: true,
          module: "/assets/docs._index-DNb8kxCk.js",
        },
      },
    };

    warmRouteAssetsForHref("/docs");

    expect(
      document
        .querySelector('link[href$="/assets/docs._index-DNb8kxCk.js"]')
        ?.getAttribute("data-agent-native-route-warmup"),
    ).toBe("true");
  });

  it("finds render warmup links using the configured selector", () => {
    document.body.innerHTML = `
      <a href="/docs" class="warm">Docs</a>
      <span class="warm-wrapper"><a href="/templates">Templates</a></span>
      <a href="/skip">Skip</a>
    `;

    expect(
      renderWarmupLinksForSelector("a.warm[href], .warm-wrapper").map(
        (link) => new URL(link.href).pathname,
      ),
    ).toEqual(["/docs", "/templates"]);
  });

  it("ignores invalid custom selectors", () => {
    document.body.innerHTML = '<a href="/docs">Docs</a>';

    expect(renderWarmupLinksForSelector("[")).toEqual([]);
  });

  it("collects route CSS assets and excludes sibling workspace apps outside basename", () => {
    window.__reactRouterContext = { basename: "/fleet" };
    window.__reactRouterManifest = {
      routes: {
        root: { id: "root", path: "", module: "/fleet/assets/root-1.js" },
        "routes/settings": {
          id: "routes/settings",
          parentId: "root",
          path: "settings",
          module: "/fleet/assets/settings-2.js",
          css: ["/fleet/assets/settings-2.css"],
        },
      },
    };

    expect(
      __routeWarmupInternalsForTests
        .routeCssUrlsForHref("/fleet/settings")
        .map((href) => new URL(href).pathname),
    ).toEqual(["/fleet/assets/settings-2.css"]);
    expect(
      isClientRouteUrl(new URL("/fleet/settings", window.location.origin)),
    ).toBe(true);
    expect(
      isClientRouteUrl(new URL("/gtm/settings", window.location.origin)),
    ).toBe(false);
    expect(routeAssetUrlsForHref("/gtm/settings")).toEqual([]);
  });

  it("prioritizes interactive routes and skips share/embed/visual routes during idle manifest warmup", () => {
    window.__reactRouterManifest = {
      routes: {
        root: { id: "root", path: "", module: "/assets/root-1.js" },
        "routes/embed.$id": {
          id: "routes/embed.$id",
          parentId: "root",
          path: "embed/:id",
          module: "/assets/embed-1.js",
        },
        "routes/share.$token": {
          id: "routes/share.$token",
          parentId: "root",
          path: "share/:token",
          module: "/assets/share-1.js",
        },
        "routes/visual-week": {
          id: "routes/visual-week",
          parentId: "root",
          path: "visual-week",
          module: "/assets/visual-1.js",
        },
        "routes/misc": {
          id: "routes/misc",
          parentId: "root",
          path: "misc",
          module: "/assets/misc-1.js",
        },
        "routes/settings": {
          id: "routes/settings",
          parentId: "root",
          path: "settings",
          module: "/assets/settings-1.js",
          css: ["/assets/settings-1.css"],
        },
        "routes/page.$pageId": {
          id: "routes/page.$pageId",
          parentId: "root",
          path: "page/:pageId",
          module: "/assets/page-1.js",
        },
      },
    };

    const idle = __routeWarmupInternalsForTests.idleManifestAssets();
    expect(idle.modules.map((u) => new URL(u).pathname)).toEqual([
      "/assets/page-1.js",
      "/assets/settings-1.js",
      "/assets/misc-1.js",
    ]);
    expect(idle.css.map((u) => new URL(u).pathname)).toEqual([
      "/assets/settings-1.css",
    ]);
  });

  it("returns empty idle manifest assets when manifest is absent, deduplicates shared assets, and enforces the 32-asset cap", () => {
    expect(__routeWarmupInternalsForTests.idleManifestAssets()).toEqual({
      modules: [],
      css: [],
    });

    const routes: Record<
      string,
      {
        id: string;
        parentId?: string;
        path?: string;
        module?: string;
        imports?: string[];
        css?: string[];
      }
    > = {
      root: { id: "root", path: "", module: "/assets/root-1.js" },
    };
    for (let i = 0; i < 40; i++) {
      routes[`routes/page-${i}`] = {
        id: `routes/page-${i}`,
        parentId: "root",
        path: `page-${i}`,
        module: `/assets/page-${i}.js`,
        imports: ["/assets/shared-chunk.js"],
        css: ["/assets/shared-style.css"],
      };
    }
    window.__reactRouterManifest = { routes };

    const idle = __routeWarmupInternalsForTests.idleManifestAssets();
    expect(idle.modules).toHaveLength(32);
    expect(new Set(idle.modules).size).toBe(32);
    expect(idle.css).toHaveLength(1);
  });

  it("distinguishes WebKit from Chromium and Firefox user agents", () => {
    const setUa = (ua: string) => {
      Object.defineProperty(navigator, "userAgent", {
        configurable: true,
        get: () => ua,
      });
    };
    setUa(
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15",
    );
    expect(__routeWarmupInternalsForTests.isWebKitEngine()).toBe(true);
    setUa(
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
    );
    expect(__routeWarmupInternalsForTests.isWebKitEngine()).toBe(false);
    setUa(
      "Mozilla/5.0 (X11; Linux x86_64; rv:130.0) Gecko/20100101 Firefox/130.0",
    );
    expect(__routeWarmupInternalsForTests.isWebKitEngine()).toBe(false);
  });
});
