import { useEffect } from "react";
import { matchRoutes, type RouteObject } from "react-router";

import { ROUTE_WARMUP_PRELOAD_ATTRIBUTE } from "../shared/route-chunk-recovery-bootstrap.js";
import {
  mergeAgentNativeRouteWarmupConfig,
  type AgentNativeRouteWarmupConfigInput,
  type AgentNativeRouteWarmupResolvedConfig,
  type AgentNativeRouteWarmupStrategy,
} from "../shared/route-warmup-config.js";
import { isServerRoutePath } from "./api-path.js";

declare const __AGENT_NATIVE_ROUTE_WARMUP_CONFIG__:
  | AgentNativeRouteWarmupConfigInput
  | (string & {})
  | undefined;

type ReactRouterManifestRoute = {
  id: string;
  parentId?: string;
  path?: string;
  index?: boolean;
  module?: string;
  hasLoader?: boolean;
  hasClientLoader?: boolean;
  clientActionModule?: string;
  clientLoaderModule?: string;
  hydrateFallbackModule?: string;
  imports?: string[];
  css?: string[];
};

type ReactRouterManifest = {
  routes?: Record<string, ReactRouterManifestRoute>;
};

type WarmupRouteObject = {
  id: string;
  path?: string;
  index?: boolean;
  children?: WarmupRouteObject[];
};

type LinkWarmupMode = Exclude<AgentNativeRouteWarmupStrategy, "off" | "marked">;

type NetworkInformationLike = {
  saveData?: boolean;
  effectiveType?: string;
};

declare global {
  interface Window {
    __reactRouterContext?: { basename?: string };
    __reactRouterManifest?: ReactRouterManifest;
  }
}

const PREFETCH_ATTR = "data-an-prefetch";
const PREFETCH_HREF_ATTR = "data-an-prefetch-href";
// WebKit checks once, 3 seconds after the window's load event, for link
// preloads nothing has used yet, and logs "was preloaded using link preload but
// not used within a few seconds" for each one. Warmed route modules are for
// later navigations, so their modulepreload links wait until that check has
// run. Until then the module files are fetched into the HTTP cache instead:
// built assets are immutable, so an early click still skips the network, and
// WebKit only reports link preloads. Data warmup is a plain fetch and starts
// right away.
// A third-party script that never finishes can hold the load event back
// indefinitely. The hold lasts as long, since preloads added before a late load
// event would still be reported; the HTTP cache and intent preloads cover clicks
// meanwhile.
const MODULE_WARMUP_DELAY_AFTER_LOAD_MS = 4_000;
const IDLE_MANIFEST_LOAD_FALLBACK_MS = 2_500;
const IDLE_MANIFEST_BATCH_SIZE = 2;
const IDLE_MANIFEST_BATCH_DELAY_MS = 60;
const IDLE_MANIFEST_MAX_ASSETS = 32;
const VIEWPORT_OBSERVER_ROOT_MARGIN = "300px 0px";

const warmedDataRoutes = new Set<string>();
const warmedRouteAssets = new Set<string>();
const warmedCssAssets = new Set<string>();
const fetchedRouteAssets = new Set<string>();
// A later scan retries a failed fetch, at most twice and no sooner than 5
// seconds after the last failure, so page updates during an outage don't set
// the request rate.
const ROUTE_ASSET_FETCH_ATTEMPTS = 3;
const ROUTE_ASSET_RETRY_DELAY_MS = 5_000;
const failedRouteAssetFetches = new Map<
  string,
  { attempts: number; retryAt: number }
>();

let cachedManifest: ReactRouterManifest | undefined;
let cachedManifestRoutesSignature = "";
let cachedManifestRouteTree: WarmupRouteObject[] = [];

export interface AgentNativeRouteWarmupProps {
  config?: AgentNativeRouteWarmupConfigInput;
}

export interface WarmRouteOptions {
  data?: boolean;
  intent?: boolean;
}

function isWebKitEngine(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  return (
    /AppleWebKit/i.test(ua) &&
    !/Chrome|Chromium|CriOS|Edg|OPR|Firefox|FxiOS/i.test(ua)
  );
}

function isSlowOrSaveDataConnection(): boolean {
  if (typeof navigator === "undefined") return false;
  const connection = (
    navigator as Navigator & { connection?: NetworkInformationLike }
  ).connection;
  if (!connection) return false;
  if (connection.saveData) return true;
  return (
    connection.effectiveType === "2g" || connection.effectiveType === "slow-2g"
  );
}

function parseBuildTimeRouteWarmupConfig(
  raw: AgentNativeRouteWarmupConfigInput | (string & {}) | undefined,
): AgentNativeRouteWarmupConfigInput | undefined {
  if (typeof raw !== "string") return raw;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  try {
    return JSON.parse(trimmed) as AgentNativeRouteWarmupConfigInput;
  } catch {
    return raw as AgentNativeRouteWarmupConfigInput;
  }
}

function getBuildTimeRouteWarmupConfig():
  | AgentNativeRouteWarmupConfigInput
  | undefined {
  try {
    if (typeof __AGENT_NATIVE_ROUTE_WARMUP_CONFIG__ !== "undefined") {
      return parseBuildTimeRouteWarmupConfig(
        __AGENT_NATIVE_ROUTE_WARMUP_CONFIG__,
      );
    }
  } catch {
    // Some non-Vite test/runtime paths do not define the global.
  }
  return undefined;
}

function getRouteWarmupConfig(
  config: AgentNativeRouteWarmupConfigInput | undefined,
): AgentNativeRouteWarmupResolvedConfig {
  return mergeAgentNativeRouteWarmupConfig(
    getBuildTimeRouteWarmupConfig(),
    config,
  );
}

function normalizeBasename(basename: string | undefined): string {
  if (!basename || basename === "/") return "/";
  return basename.startsWith("/") ? basename.replace(/\/+$/, "") : "/";
}

function isWithinBasename(pathname: string): boolean {
  const basename = normalizeBasename(window.__reactRouterContext?.basename);
  if (basename === "/") return true;
  return pathname === basename || pathname.startsWith(`${basename}/`);
}

function stripBasename(pathname: string): string {
  const basename = normalizeBasename(window.__reactRouterContext?.basename);
  if (basename === "/") return pathname;
  if (pathname === basename) return "/";
  if (pathname.startsWith(`${basename}/`)) {
    return pathname.slice(basename.length) || "/";
  }
  return pathname;
}

function isServerServedPath(pathname: string): boolean {
  const appPath = stripBasename(pathname);
  return (
    isServerRoutePath(appPath) ||
    appPath === "/cdn-cgi" ||
    appPath.startsWith("/cdn-cgi/")
  );
}

function hrefUrl(href: string): URL | null {
  try {
    return new URL(href, window.location.href);
  } catch {
    return null;
  }
}

function isWarmableRouteUrl(url: URL): boolean {
  if (url.origin !== window.location.origin) return false;
  if (!isWithinBasename(url.pathname)) return false;
  if (url.pathname === window.location.pathname && url.hash) return false;
  if (isServerServedPath(url.pathname)) return false;
  if (/\.\w+$/.test(url.pathname)) return false;
  return true;
}

function hrefForWarmableElement(element: Element): string | null {
  if (element instanceof HTMLAnchorElement) {
    if (element.hasAttribute("download")) return null;
    if (element.target && element.target !== "_self") return null;
    const url = hrefUrl(element.href);
    return url && isWarmableRouteUrl(url) ? url.href : null;
  }
  const explicitHref = element.getAttribute(PREFETCH_HREF_ATTR)?.trim();
  if (!explicitHref) return null;
  const url = hrefUrl(explicitHref);
  return url && isWarmableRouteUrl(url) ? url.href : null;
}

function dataRouteUrlForHref(href: string): string | null {
  const url = hrefUrl(href);
  if (!url || !isWarmableRouteUrl(url)) return null;

  const basename = normalizeBasename(window.__reactRouterContext?.basename);
  if (basename !== "/" && url.pathname === basename) {
    url.pathname = `${basename}/_.data`;
  } else {
    url.pathname = url.pathname.endsWith("/")
      ? `${url.pathname}_.data`
      : `${url.pathname}.data`;
  }
  url.hash = "";
  return url.href;
}

function dataRouteUrlsForHref(href: string): string[] {
  const dataUrl = dataRouteUrlForHref(href);
  if (!dataUrl) return [];

  const manifest = window.__reactRouterManifest;
  if (!manifest?.routes) return [dataUrl];
  const routes = manifest.routes;

  const url = hrefUrl(href);
  if (!url) return [];
  const matches =
    matchRoutes(
      getManifestRouteTree(manifest) as unknown as RouteObject[],
      url.pathname,
      normalizeBasename(window.__reactRouterContext?.basename),
    ) ?? [];
  if (matches.length === 0) return [];

  const loaderRoutes = matches.filter((match) => {
    const routeId = match.route.id;
    return routeId ? routes[routeId]?.hasLoader === true : false;
  });
  if (loaderRoutes.length === 0) return [];

  const serverLoaderRoutes = loaderRoutes.filter((match) => {
    const routeId = match.route.id;
    const route = routeId ? routes[routeId] : undefined;
    if (!route) return false;
    return !route.hasClientLoader && !route.clientLoaderModule;
  });
  const clientLoaderRoutes = loaderRoutes.filter((match) => {
    const routeId = match.route.id;
    const route = routeId ? routes[routeId] : undefined;
    return (
      route?.hasClientLoader === true || Boolean(route?.clientLoaderModule)
    );
  });

  const routeDataUrls: string[] = [];
  const addRouteDataUrl = (routeIds?: string[]) => {
    const routeDataUrl = new URL(dataUrl);
    stripEmptyIndexParams(routeDataUrl);
    if (routeIds?.length) {
      routeDataUrl.searchParams.set("_routes", routeIds.join(","));
    }
    routeDataUrls.push(routeDataUrl.href);
  };

  if (serverLoaderRoutes.length > 0) {
    addRouteDataUrl(
      clientLoaderRoutes.length > 0
        ? serverLoaderRoutes
            .map((match) => match.route.id)
            .filter((routeId): routeId is string => Boolean(routeId))
        : undefined,
    );
  }

  for (const match of clientLoaderRoutes) {
    const routeId = match.route.id;
    if (!routeId) continue;
    const routeDataUrl = new URL(dataUrl);
    stripEmptyIndexParams(routeDataUrl);
    routeDataUrl.searchParams.set("_routes", routeId);
    routeDataUrls.push(routeDataUrl.href);
  }

  return routeDataUrls;
}

function stripEmptyIndexParams(url: URL): void {
  const indexValues = url.searchParams.getAll("index");
  if (!indexValues.some((value) => value === "")) return;
  url.searchParams.delete("index");
  for (const value of indexValues) {
    if (value) url.searchParams.append("index", value);
  }
}

function hasReactRouterManifestRoutes(): boolean {
  const routes = window.__reactRouterManifest?.routes;
  return Boolean(routes && Object.keys(routes).length > 0);
}

function manifestRoutesSignature(
  routes: Record<string, ReactRouterManifestRoute> | undefined,
): string {
  return Object.values(routes ?? {})
    .map((route) =>
      [
        route.id,
        route.parentId ?? "",
        route.path ?? "",
        route.index ? "1" : "0",
      ].join("\0"),
    )
    .sort()
    .join("\n");
}

function getManifestRouteTree(
  manifest: ReactRouterManifest,
): WarmupRouteObject[] {
  const routesSignature = manifestRoutesSignature(manifest.routes);
  if (
    manifest === cachedManifest &&
    routesSignature === cachedManifestRoutesSignature
  ) {
    return cachedManifestRouteTree;
  }

  const manifestRoutes = Object.values(manifest.routes ?? {});
  const nodes = new Map<string, WarmupRouteObject>();
  for (const route of manifestRoutes) {
    nodes.set(route.id, {
      id: route.id,
      path: route.path,
      index: route.index || undefined,
    });
  }

  const tree: WarmupRouteObject[] = [];
  for (const route of manifestRoutes) {
    const node = nodes.get(route.id);
    if (!node) continue;
    const parent = route.parentId ? nodes.get(route.parentId) : null;
    if (parent) {
      parent.children ??= [];
      parent.children.push(node);
    } else {
      tree.push(node);
    }
  }

  cachedManifest = manifest;
  cachedManifestRoutesSignature = routesSignature;
  cachedManifestRouteTree = tree;
  return tree;
}

export function isClientRouteUrl(url: URL): boolean {
  if (!isWarmableRouteUrl(url)) return false;
  const manifest = window.__reactRouterManifest;
  if (!manifest?.routes) return false;

  return Boolean(
    matchRoutes(
      getManifestRouteTree(manifest) as unknown as RouteObject[],
      url.pathname,
      normalizeBasename(window.__reactRouterContext?.basename),
    )?.length,
  );
}

const JS_ASSET_PATH_RE = /\/assets\/[^/?#]+\.m?js$/;
const CSS_ASSET_PATH_RE = /\/assets\/[^/?#]+\.css$/;

function assetUrlForManifestPath(
  assetPath: string,
  pattern: RegExp = JS_ASSET_PATH_RE,
): string | null {
  try {
    const url = new URL(assetPath, window.location.origin);
    if (url.origin !== window.location.origin) return null;
    if (!pattern.test(url.pathname)) return null;
    return url.href;
  } catch {
    return null;
  }
}

function moduleAssetUrlsForRoute(route: ReactRouterManifestRoute): string[] {
  const assetUrls: string[] = [];
  for (const assetPath of [
    route.module,
    route.clientActionModule,
    route.clientLoaderModule,
    route.hydrateFallbackModule,
    ...(route.imports ?? []),
  ]) {
    if (!assetPath) continue;
    const assetUrl = assetUrlForManifestPath(assetPath, JS_ASSET_PATH_RE);
    if (assetUrl) assetUrls.push(assetUrl);
  }
  return assetUrls;
}

function cssAssetUrlsForRoute(route: ReactRouterManifestRoute): string[] {
  const cssUrls: string[] = [];
  for (const assetPath of route.css ?? []) {
    if (!assetPath) continue;
    const cssUrl = assetUrlForManifestPath(assetPath, CSS_ASSET_PATH_RE);
    if (cssUrl) cssUrls.push(cssUrl);
  }
  return cssUrls;
}

function hasWarmableRouteAssets(): boolean {
  for (const route of Object.values(
    window.__reactRouterManifest?.routes ?? {},
  )) {
    if (moduleAssetUrlsForRoute(route).length > 0) return true;
  }
  return false;
}

function matchedManifestRoutesForHref(
  href: string,
): ReactRouterManifestRoute[] {
  const manifest = window.__reactRouterManifest;
  if (!manifest?.routes) return [];

  const url = hrefUrl(href);
  if (!url || !isWarmableRouteUrl(url)) return [];

  const basename = normalizeBasename(window.__reactRouterContext?.basename);
  const matches =
    matchRoutes(
      getManifestRouteTree(manifest) as unknown as RouteObject[],
      url.pathname,
      basename,
    ) ?? [];
  const matchedRoutes: ReactRouterManifestRoute[] = [];

  const routeMap = new Map(Object.entries(manifest.routes));
  for (const match of matches) {
    const routeId = match.route.id;
    if (!routeId) continue;
    const route = routeMap.get(routeId);
    if (route) matchedRoutes.push(route);
  }
  return matchedRoutes;
}

function routeAssetUrlsForHref(href: string): string[] {
  const assetUrls: string[] = [];
  for (const route of matchedManifestRoutesForHref(href)) {
    assetUrls.push(...moduleAssetUrlsForRoute(route));
  }
  return assetUrls;
}

function routeCssUrlsForHref(href: string): string[] {
  const cssUrls: string[] = [];
  for (const route of matchedManifestRoutesForHref(href)) {
    cssUrls.push(...cssAssetUrlsForRoute(route));
  }
  return cssUrls;
}

const IDLE_SKIP_ROUTE_RE =
  /(?:^|\/|\.)(?:embed|share|book|booking|visual-|p\.|p\/|sign-in|signin|login|reset-password|join|access-request|cdn-cgi|oauth|callback)/i;

const IDLE_PRIORITY_ROUTE_RE =
  /(?:^|\/|\.)(?:page|settings|home|inbox|thread|database|meeting|deck|design|chat|trash|library|tasks|calendar|documents|notes|projects|workspace)/i;

function idleManifestAssets(): { modules: string[]; css: string[] } {
  const manifest = window.__reactRouterManifest;
  if (!manifest?.routes) return { modules: [], css: [] };

  const routes = Object.values(manifest.routes).filter((route) => {
    if (route.id === "root") return false;
    const descriptor = `${route.id} ${route.path ?? ""}`;
    if (IDLE_SKIP_ROUTE_RE.test(descriptor)) return false;
    return true;
  });

  routes.sort((a, b) => {
    const aPri = IDLE_PRIORITY_ROUTE_RE.test(`${a.id} ${a.path ?? ""}`) ? 0 : 1;
    const bPri = IDLE_PRIORITY_ROUTE_RE.test(`${b.id} ${b.path ?? ""}`) ? 0 : 1;
    if (aPri !== bPri) return aPri - bPri;
    return a.id.localeCompare(b.id);
  });

  const modules: string[] = [];
  const seenModules = new Set<string>();
  const css: string[] = [];
  const seenCss = new Set<string>();

  for (const route of routes) {
    for (const assetUrl of moduleAssetUrlsForRoute(route)) {
      if (
        warmedRouteAssets.has(assetUrl) ||
        fetchedRouteAssets.has(assetUrl) ||
        seenModules.has(assetUrl)
      ) {
        continue;
      }
      seenModules.add(assetUrl);
      modules.push(assetUrl);
      if (modules.length >= IDLE_MANIFEST_MAX_ASSETS) break;
    }
    for (const cssUrl of cssAssetUrlsForRoute(route)) {
      if (warmedCssAssets.has(cssUrl) || seenCss.has(cssUrl)) continue;
      seenCss.add(cssUrl);
      css.push(cssUrl);
    }
    if (modules.length >= IDLE_MANIFEST_MAX_ASSETS) break;
  }

  return { modules, css };
}

function seedExistingDocumentAssets() {
  for (const link of document.querySelectorAll<HTMLLinkElement>(
    'link[rel="modulepreload"][href]',
  )) {
    warmedRouteAssets.add(link.href);
  }
  for (const script of document.querySelectorAll<HTMLScriptElement>(
    'script[type="module"][src]',
  )) {
    if (script.src) warmedRouteAssets.add(script.src);
  }
  for (const link of document.querySelectorAll<HTMLLinkElement>(
    'link[rel="stylesheet"][href]',
  )) {
    warmedCssAssets.add(link.href);
  }
}

function warmModuleAssetUrl(
  assetUrl: string,
  priority: "low" | "high" = "low",
) {
  if (warmedRouteAssets.has(assetUrl)) return;
  warmedRouteAssets.add(assetUrl);

  const link = document.createElement("link");
  link.rel = "modulepreload";
  link.href = assetUrl;
  link.setAttribute("fetchpriority", priority);
  link.setAttribute(ROUTE_WARMUP_PRELOAD_ATTRIBUTE, "true");
  document.head.appendChild(link);
}

function fetchAssetIntoHttpCache(
  assetUrl: string,
  seenSet: Set<string>,
  priority: "low" | "high" = "low",
): Promise<void> | undefined {
  if (seenSet.has(assetUrl)) return undefined;
  const failed = failedRouteAssetFetches.get(assetUrl);
  if (
    failed &&
    (failed.attempts >= ROUTE_ASSET_FETCH_ATTEMPTS ||
      Date.now() < failed.retryAt)
  ) {
    return undefined;
  }
  seenSet.add(assetUrl);
  const onFailure = () => {
    seenSet.delete(assetUrl);
    failedRouteAssetFetches.set(assetUrl, {
      attempts: (failed?.attempts ?? 0) + 1,
      retryAt: Date.now() + ROUTE_ASSET_RETRY_DELAY_MS,
    });
  };
  return window
    .fetch(assetUrl, { credentials: "same-origin", priority })
    .then((response) => {
      if (response.ok) {
        failedRouteAssetFetches.delete(assetUrl);
        return response.arrayBuffer().then(() => undefined);
      }
      onFailure();
    })
    .catch(onFailure);
}

function warmCssAssetUrl(cssUrl: string, priority: "low" | "high" = "low") {
  void fetchAssetIntoHttpCache(cssUrl, warmedCssAssets, priority);
}

function warmRouteAssetsForHref(href: string, fromIntent = false) {
  const priority = fromIntent ? "high" : "low";
  for (const assetUrl of routeAssetUrlsForHref(href)) {
    warmModuleAssetUrl(assetUrl, priority);
  }
  for (const cssUrl of routeCssUrlsForHref(href)) {
    warmCssAssetUrl(cssUrl, priority);
  }
}

function fetchRouteAssetsForHref(href: string) {
  for (const assetUrl of routeAssetUrlsForHref(href)) {
    if (warmedRouteAssets.has(assetUrl)) continue;
    void fetchAssetIntoHttpCache(assetUrl, fetchedRouteAssets, "low");
  }
  for (const cssUrl of routeCssUrlsForHref(href)) {
    warmCssAssetUrl(cssUrl, "low");
  }
}

/**
 * Imperatively warm a route's JS/CSS modules (and optionally its `.data`
 * loader) before navigation — useful for buttons, dropdown items, or shortcuts
 * that call `navigate()` instead of rendering an `<a href>`.
 */
export function warmRoute(href: string, options: WarmRouteOptions = {}): void {
  if (typeof window === "undefined") return;
  if (isSlowOrSaveDataConnection()) return;
  const url = hrefUrl(href);
  if (!url || !isWarmableRouteUrl(url)) return;
  if (!hasReactRouterManifestRoutes() || !hasWarmableRouteAssets()) return;

  seedExistingDocumentAssets();
  const intent = options.intent ?? true;
  if (!intent && isWebKitEngine()) {
    fetchRouteAssetsForHref(url.href);
  } else {
    warmRouteAssetsForHref(url.href, intent);
  }

  if (options.data) {
    for (const dataUrl of dataRouteUrlsForHref(url.href)) {
      if (warmedDataRoutes.has(dataUrl)) continue;
      warmedDataRoutes.add(dataUrl);
      void window
        .fetch(dataUrl, {
          credentials: "same-origin",
          cache: "force-cache",
          priority: intent ? "high" : "low",
        })
        .catch(() => {
          warmedDataRoutes.delete(dataUrl);
        });
    }
  }
}

function msSinceLoadEventEnd(): number {
  const [entry] = performance.getEntriesByType?.("navigation") ?? [];
  const loadEventEnd = (entry as PerformanceNavigationTiming | undefined)
    ?.loadEventEnd;
  return loadEventEnd ? Math.max(0, performance.now() - loadEventEnd) : 0;
}

function afterUnusedPreloadCheck(callback: () => void): () => void {
  let timer: number | undefined;
  const startTimer = () => {
    if (timer !== undefined) window.clearTimeout(timer);
    timer = window.setTimeout(
      callback,
      Math.max(0, MODULE_WARMUP_DELAY_AFTER_LOAD_MS - msSinceLoadEventEnd()),
    );
  };
  if (document.readyState === "complete") {
    startTimer();
  } else {
    window.addEventListener("load", startTimer, { once: true });
  }
  return () => {
    window.removeEventListener("load", startTimer);
    if (timer !== undefined) window.clearTimeout(timer);
  };
}

function scheduleIdleTask(callback: () => void): () => void {
  const ric = (
    window as Window & {
      requestIdleCallback?: (
        cb: () => void,
        opts?: { timeout?: number },
      ) => number;
      cancelIdleCallback?: (id: number) => void;
    }
  ).requestIdleCallback;
  const cic = (
    window as Window & {
      cancelIdleCallback?: (id: number) => void;
    }
  ).cancelIdleCallback;

  if (typeof ric === "function") {
    const id = ric(callback, { timeout: 1_500 });
    return () => {
      if (typeof cic === "function") cic(id);
    };
  }
  const timer = window.setTimeout(callback, 200);
  return () => window.clearTimeout(timer);
}

function linkWarmupMode(
  element: Element,
  strategy: AgentNativeRouteWarmupStrategy,
): LinkWarmupMode | "none" {
  const explicit = element.getAttribute(PREFETCH_ATTR)?.trim().toLowerCase();
  if (explicit === "none" || explicit === "off" || explicit === "false") {
    return "none";
  }
  if (
    explicit === "render" ||
    explicit === "intent" ||
    explicit === "viewport"
  ) {
    return explicit;
  }
  if (strategy === "off" || strategy === "marked") return "none";
  return strategy;
}

function selectorWarmupMode(link: Element): "render" | "none" {
  const explicit = link.getAttribute(PREFETCH_ATTR)?.trim().toLowerCase();
  return explicit === "none" || explicit === "off" || explicit === "false"
    ? "none"
    : "render";
}

function renderWarmupLinksForSelector(selector: string): HTMLAnchorElement[] {
  let elements: Element[];
  try {
    elements = Array.from(document.querySelectorAll(selector));
  } catch {
    return [];
  }

  const links: HTMLAnchorElement[] = [];
  const seen = new Set<HTMLAnchorElement>();
  for (const element of elements) {
    const link =
      element instanceof HTMLAnchorElement
        ? element
        : (element.querySelector<HTMLAnchorElement>("a[href]") ??
          element.closest<HTMLAnchorElement>("a[href]"));
    if (!link || seen.has(link)) continue;
    seen.add(link);
    links.push(link);
  }
  return links;
}

function resetRouteWarmupCachesForTests() {
  cachedManifest = undefined;
  cachedManifestRoutesSignature = "";
  cachedManifestRouteTree = [];
  warmedDataRoutes.clear();
  warmedRouteAssets.clear();
  warmedCssAssets.clear();
  fetchedRouteAssets.clear();
  failedRouteAssetFetches.clear();
}

export function AgentNativeRouteWarmup({
  config,
}: AgentNativeRouteWarmupProps) {
  useEffect(() => {
    const resolved = getRouteWarmupConfig(config);
    if (resolved.strategy === "off") {
      return;
    }
    if (isSlowOrSaveDataConnection()) return;

    const hasManifestRoutes = hasReactRouterManifestRoutes();
    const hasRouteAssets = hasManifestRoutes && hasWarmableRouteAssets();
    const warmData = resolved.data && hasRouteAssets;
    const warmModules = resolved.modules && hasRouteAssets;
    if (!warmData && !warmModules) return;

    if (warmModules) seedExistingDocumentAssets();

    const webkit = isWebKitEngine();
    const queue: Array<{ dataUrl: string; href: string; fromIntent: boolean }> =
      [];
    const queuedDataRoutes = new Set<string>();
    const dataRetryAttempts = new Map<string, number>();
    const retryTimers = new Set<number>();
    const observedElements = new WeakSet<Element>();
    const heldModuleHrefs = new Set<string>();
    const heldManifestAssetUrls = new Set<string>();
    let modulesHeld = warmModules && webkit;
    let active = 0;
    let stopped = false;
    let scheduleTimer: number | undefined;
    let idleLoadTimer: number | undefined;
    let idleBatchTimer: number | undefined;
    let cancelIdleStart: (() => void) | undefined;

    const scheduleDataRetry = (dataUrl: string, href: string) => {
      if (stopped) return;
      const attempt = (dataRetryAttempts.get(dataUrl) ?? 0) + 1;
      if (attempt > 3) {
        queuedDataRoutes.delete(dataUrl);
        return;
      }
      dataRetryAttempts.set(dataUrl, attempt);
      const timer = window.setTimeout(
        () => {
          retryTimers.delete(timer);
          if (stopped) return;
          queuedDataRoutes.delete(dataUrl);
          warmedDataRoutes.delete(dataUrl);
          warmHref(href);
        },
        500 * 2 ** (attempt - 1),
      );
      retryTimers.add(timer);
    };

    const pump = () => {
      if (stopped || !warmData) return;
      while (active < resolved.maxConcurrent && queue.length > 0) {
        const item = queue.shift();
        if (!item) continue;
        active += 1;
        window
          .fetch(item.dataUrl, {
            credentials: "same-origin",
            cache: "force-cache",
            priority: item.fromIntent ? "high" : "low",
          })
          .then((response) => {
            if (response.ok) {
              dataRetryAttempts.delete(item.dataUrl);
              return;
            }
            warmedDataRoutes.delete(item.dataUrl);
            if (response.status >= 500 || response.status === 429) {
              scheduleDataRetry(item.dataUrl, item.href);
            } else {
              queuedDataRoutes.delete(item.dataUrl);
              dataRetryAttempts.delete(item.dataUrl);
            }
          })
          .catch(() => {
            warmedDataRoutes.delete(item.dataUrl);
            scheduleDataRetry(item.dataUrl, item.href);
          })
          .finally(() => {
            active -= 1;
            window.setTimeout(pump, 50);
          });
      }
    };

    function warmHref(href: string, fromIntent = false) {
      if (modulesHeld && !fromIntent) {
        heldModuleHrefs.add(href);
        fetchRouteAssetsForHref(href);
      } else if (warmModules) {
        warmRouteAssetsForHref(href, fromIntent);
      }
      if (!warmData) return;
      for (const dataUrl of dataRouteUrlsForHref(href)) {
        if (warmedDataRoutes.has(dataUrl)) continue;
        warmedDataRoutes.add(dataUrl);
        if (queuedDataRoutes.has(dataUrl)) continue;
        queuedDataRoutes.add(dataUrl);
        if (fromIntent) {
          queue.unshift({ dataUrl, href, fromIntent });
        } else {
          queue.push({ dataUrl, href, fromIntent });
        }
      }
      pump();
    }

    const viewportObserver =
      typeof IntersectionObserver === "undefined"
        ? null
        : new IntersectionObserver(
            (entries) => {
              for (const entry of entries) {
                if (!entry.isIntersecting) continue;
                const element = entry.target;
                viewportObserver?.unobserve(element);
                const href = hrefForWarmableElement(element);
                if (href) warmHref(href);
              }
            },
            { rootMargin: VIEWPORT_OBSERVER_ROOT_MARGIN },
          );

    const scan = () => {
      if (warmModules) seedExistingDocumentAssets();

      for (const link of renderWarmupLinksForSelector(resolved.selector)) {
        const href = hrefForWarmableElement(link);
        if (!href) continue;
        const mode = selectorWarmupMode(link);
        if (mode === "none") continue;
        warmHref(href);
      }

      for (const element of document.querySelectorAll(
        `a[href], [${PREFETCH_HREF_ATTR}]`,
      )) {
        const href = hrefForWarmableElement(element);
        if (!href) continue;
        const mode = linkWarmupMode(element, resolved.strategy);
        if (mode === "none") continue;
        if (mode === "render") {
          warmHref(href);
          continue;
        }
        if (mode === "viewport") {
          if (!viewportObserver) {
            warmHref(href);
          } else if (!observedElements.has(element)) {
            observedElements.add(element);
            viewportObserver.observe(element);
          }
        }
      }
    };

    const schedule = () => {
      if (scheduleTimer !== undefined) window.clearTimeout(scheduleTimer);
      scheduleTimer = window.setTimeout(() => {
        scheduleTimer = undefined;
        scan();
      }, 0);
    };

    const warmFromIntent = (event: Event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const element = target.closest(`a[href], [${PREFETCH_HREF_ATTR}]`);
      if (!element) return;
      const href = hrefForWarmableElement(element);
      if (!href) return;
      const mode = linkWarmupMode(element, resolved.strategy);
      if (mode === "none") return;
      warmHref(href, true);
    };

    const cancelModuleHold =
      warmModules && webkit
        ? afterUnusedPreloadCheck(() => {
            modulesHeld = false;
            for (const href of heldModuleHrefs) warmRouteAssetsForHref(href);
            heldModuleHrefs.clear();
            for (const assetUrl of heldManifestAssetUrls) {
              warmModuleAssetUrl(assetUrl, "low");
            }
            heldManifestAssetUrls.clear();
          })
        : undefined;

    const shouldIdleWarmManifest =
      warmModules &&
      (resolved.strategy === "viewport" || resolved.strategy === "render");
    let idleStarted = false;
    const startIdleManifestWarmup = () => {
      if (stopped || idleStarted) return;
      idleStarted = true;
      if (idleLoadTimer !== undefined) {
        window.clearTimeout(idleLoadTimer);
        idleLoadTimer = undefined;
      }
      cancelIdleStart = scheduleIdleTask(() => {
        if (stopped) return;
        seedExistingDocumentAssets();
        const { modules, css } = idleManifestAssets();
        for (const cssUrl of css) warmCssAssetUrl(cssUrl, "low");

        let index = 0;
        const pumpIdleBatch = () => {
          if (stopped || index >= modules.length) return;
          const batch = modules.slice(index, index + IDLE_MANIFEST_BATCH_SIZE);
          index += batch.length;
          for (const assetUrl of batch) {
            if (modulesHeld) {
              heldManifestAssetUrls.add(assetUrl);
              if (!warmedRouteAssets.has(assetUrl)) {
                void fetchAssetIntoHttpCache(
                  assetUrl,
                  fetchedRouteAssets,
                  "low",
                );
              }
            } else {
              warmModuleAssetUrl(assetUrl, "low");
            }
          }
          if (index < modules.length) {
            idleBatchTimer = window.setTimeout(
              pumpIdleBatch,
              IDLE_MANIFEST_BATCH_DELAY_MS,
            );
          }
        };
        pumpIdleBatch();
      });
    };

    if (shouldIdleWarmManifest) {
      if (document.readyState === "complete") {
        startIdleManifestWarmup();
      } else {
        window.addEventListener("load", startIdleManifestWarmup, {
          once: true,
        });
        idleLoadTimer = window.setTimeout(
          startIdleManifestWarmup,
          IDLE_MANIFEST_LOAD_FALLBACK_MS,
        );
      }
    }

    schedule();
    const observer = new MutationObserver(schedule);
    observer.observe(document.documentElement, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: [PREFETCH_ATTR, PREFETCH_HREF_ATTR, "href"],
    });

    document.addEventListener("pointerover", warmFromIntent, {
      capture: true,
      passive: true,
    });
    document.addEventListener("pointerdown", warmFromIntent, {
      capture: true,
      passive: true,
    });
    document.addEventListener("touchstart", warmFromIntent, {
      capture: true,
      passive: true,
    });
    document.addEventListener("focusin", warmFromIntent, true);

    return () => {
      stopped = true;
      cancelModuleHold?.();
      cancelIdleStart?.();
      window.removeEventListener("load", startIdleManifestWarmup);
      if (scheduleTimer !== undefined) window.clearTimeout(scheduleTimer);
      if (idleLoadTimer !== undefined) window.clearTimeout(idleLoadTimer);
      if (idleBatchTimer !== undefined) window.clearTimeout(idleBatchTimer);
      for (const timer of retryTimers) window.clearTimeout(timer);
      retryTimers.clear();
      observer.disconnect();
      viewportObserver?.disconnect();
      document.removeEventListener("pointerover", warmFromIntent, true);
      document.removeEventListener("pointerdown", warmFromIntent, true);
      document.removeEventListener("touchstart", warmFromIntent, true);
      document.removeEventListener("focusin", warmFromIntent, true);
    };
  }, [config]);

  return null;
}

export const __routeWarmupInternalsForTests = {
  getManifestRouteTree,
  hasReactRouterManifestRoutes,
  hasWarmableRouteAssets,
  idleManifestAssets,
  isClientRouteUrl,
  isWebKitEngine,
  parseBuildTimeRouteWarmupConfig,
  dataRouteUrlForHref,
  dataRouteUrlsForHref,
  renderWarmupLinksForSelector,
  routeAssetUrlsForHref,
  routeCssUrlsForHref,
  resetRouteWarmupCachesForTests,
  warmRouteAssetsForHref,
};
