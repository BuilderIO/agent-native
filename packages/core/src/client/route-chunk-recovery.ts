import {
  CHUNK_RECOVERY_CACHE_BUSTER_PARAM,
  CHUNK_RECOVERY_ORIGINAL_HASH_PARAM,
  CHUNK_RECOVERY_PATH_SUFFIX,
  CHUNK_RECOVERY_QUERY_PARAM,
  CHUNK_RECOVERY_QUERY_VALUE,
  EXTERNAL_EMBED_WINDOW_KEY,
  INTENDED_NAVIGATION_KEY,
  INTENDED_NAVIGATION_MAX_AGE_MS,
  OFFLINE_RETRY_KEY,
  OFFLINE_RETRY_LISTENING_KEY,
  ROUTE_WARMUP_PRELOAD_ATTRIBUTE,
  STALE_CHUNK_EXHAUSTED_KEY,
  STALE_CHUNK_NAVIGATING_AT_KEY,
  STALE_CHUNK_RECOVERY_EXHAUSTED_EVENT,
  STALE_CHUNK_RELOAD_AT_KEY,
  STALE_CHUNK_RELOAD_COOLDOWN_MS,
} from "../shared/route-chunk-recovery-bootstrap.js";
import { recordNav } from "./recorder.js";

const INSTALL_KEY = "__agentNativeRouteChunkRecoveryInstalled";
const recoveryStates = new WeakMap<Window, RouteChunkRecoveryState>();

export { STALE_CHUNK_RECOVERY_EXHAUSTED_EVENT };

export type StaleChunkRecoveryExhaustedReason =
  | "cooldown"
  | "desktop"
  | "external-embed";

export interface StaleChunkRecoveryExhausted {
  reason: StaleChunkRecoveryExhaustedReason;
}

export interface RouteChunkRecoveryState {
  intendedHref: string | null;
  intendedAt: number;
  /** When the visitor last clicked a link, as opposed to code navigating. */
  clickedAt: number;
  routeModuleFailureAt: number;
  recoveryHref: string | null;
  recovering: boolean;
}

export function createRouteChunkRecoveryState(): RouteChunkRecoveryState {
  return {
    intendedHref: null,
    intendedAt: 0,
    clickedAt: 0,
    routeModuleFailureAt: 0,
    recoveryHref: null,
    recovering: false,
  };
}

export function isRouteModuleReloadMessage(value: unknown): boolean {
  return (
    typeof value === "string" &&
    /Error loading route module `[^`]+`, reloading page\.\.\./.test(value)
  );
}

export function isDynamicImportFailureMessage(value: unknown): boolean {
  if (typeof value !== "string") return false;
  const message = value.toLowerCase();
  return (
    message.includes("failed to fetch dynamically imported module") ||
    message.includes("error loading dynamically imported module") ||
    message.includes("importing a module script failed") ||
    message.includes("failed to fetch dynamically imported")
  );
}

export function rememberIntendedNavigation(
  state: RouteChunkRecoveryState,
  href: string,
  now = Date.now(),
): void {
  state.intendedHref = href;
  state.intendedAt = now;
}

function rememberPendingNavigation(
  win: Window,
  state: RouteChunkRecoveryState,
  href: string,
): void {
  rememberIntendedNavigation(state, href);
  (win as unknown as Record<string, unknown>)[INTENDED_NAVIGATION_KEY] = {
    href,
    at: state.intendedAt,
    clickedAt: state.clickedAt,
  };
}

// The address already shows where the visitor went, so an earlier target would
// send recovery somewhere else.
function forgetPendingNavigation(
  win: Window,
  state: RouteChunkRecoveryState,
): void {
  state.intendedHref = null;
  state.intendedAt = 0;
  delete (win as unknown as Record<string, unknown>)[INTENDED_NAVIGATION_KEY];
}

/** Preserve router-driven targets whose route module fails before history commits. */
export function rememberRouteChunkRecoveryNavigation(
  href: string,
  win: Window | undefined = typeof window === "undefined" ? undefined : window,
): void {
  if (!win) return;
  const state = recoveryStates.get(win);
  const sameOrigin = sameOriginHref(win, href);
  if (state && sameOrigin) rememberPendingNavigation(win, state, sameOrigin);
}

export function getFreshIntendedNavigation(
  state: RouteChunkRecoveryState,
  currentHref: string,
  now = Date.now(),
): string | null {
  if (!state.intendedHref) return null;
  if (now - state.intendedAt > INTENDED_NAVIGATION_MAX_AGE_MS) return null;
  if (state.intendedHref === currentHref) return null;
  return state.intendedHref;
}

function anchorFromTarget(
  target: EventTarget | null,
): HTMLAnchorElement | null {
  let node = target as HTMLElement | null;
  while (node) {
    if (
      node.tagName?.toUpperCase() === "A" &&
      typeof (node as HTMLAnchorElement).href === "string"
    ) {
      return node as HTMLAnchorElement;
    }
    node = node.parentElement;
  }
  return null;
}

function sameOriginHref(win: Window, href: string): string | null {
  try {
    const url = new URL(href, win.location.href);
    return url.origin === win.location.origin ? url.href : null;
  } catch {
    return null;
  }
}

export function intendedHrefFromClick(
  win: Window,
  event: MouseEvent,
): string | null {
  if (event.defaultPrevented) return null;
  if (event.button !== 0) return null;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
    return null;
  }

  const anchor = anchorFromTarget(event.target);
  if (!anchor) return null;
  if (anchor.hasAttribute("download")) return null;
  const target = anchor.getAttribute("target");
  if (target && target !== "_self") return null;
  return sameOriginHref(win, anchor.href);
}

function hardNavigate(win: Window, href: string, now = Date.now()): void {
  (win as unknown as Record<string, unknown>)[STALE_CHUNK_NAVIGATING_AT_KEY] =
    now;
  try {
    win.location.assign(href);
  } catch {
    try {
      win.location.href = href;
    } catch (error) {
      delete (win as unknown as Record<string, unknown>)[
        STALE_CHUNK_NAVIGATING_AT_KEY
      ];
      throw error;
    }
  }
}

function withChunkRecoveryCacheBuster(
  win: Window,
  href: string,
  now = Date.now(),
): string {
  const url = new URL(href, win.location.href);
  if (
    !url.pathname.endsWith(CHUNK_RECOVERY_PATH_SUFFIX) &&
    !url.pathname.endsWith(`${CHUNK_RECOVERY_PATH_SUFFIX}/`)
  ) {
    const trailingSlash = url.pathname.endsWith("/") ? "/" : "";
    const routePath = trailingSlash
      ? url.pathname.slice(0, -trailingSlash.length)
      : url.pathname;
    url.pathname =
      (routePath === "/" ? "" : routePath) +
      CHUNK_RECOVERY_PATH_SUFFIX +
      trailingSlash;
  }
  const originalHash = url.hash;
  const recoveryHash = new URLSearchParams();
  recoveryHash.set(CHUNK_RECOVERY_CACHE_BUSTER_PARAM, now.toString(36));
  recoveryHash.set(CHUNK_RECOVERY_ORIGINAL_HASH_PARAM, originalHash);
  url.searchParams.delete(CHUNK_RECOVERY_QUERY_PARAM);
  url.searchParams.delete(CHUNK_RECOVERY_CACHE_BUSTER_PARAM);
  url.hash = recoveryHash.toString();
  return url.href;
}

function readRecoveryAttemptAt(win: Window): number {
  const url = new URL(win.location.href);
  const recoveryHash = new URLSearchParams(url.hash.slice(1));
  const hashTimestamp = recoveryHash.get(CHUNK_RECOVERY_CACHE_BUSTER_PARAM);
  const isLegacyRecovery =
    url.searchParams.get(CHUNK_RECOVERY_QUERY_PARAM) ===
    CHUNK_RECOVERY_QUERY_VALUE;
  if (
    !url.pathname.endsWith(CHUNK_RECOVERY_PATH_SUFFIX) &&
    !url.pathname.endsWith(`${CHUNK_RECOVERY_PATH_SUFFIX}/`) &&
    hashTimestamp === null &&
    !isLegacyRecovery
  ) {
    return 0;
  }
  const timestamp =
    hashTimestamp ??
    url.searchParams.get(CHUNK_RECOVERY_CACHE_BUSTER_PARAM)?.split("-", 1)[0] ??
    "";
  if (!/^[0-9a-z]+$/i.test(timestamp)) return 0;
  const parsed = Number.parseInt(timestamp, 36);
  return Number.isSafeInteger(parsed) && parsed <= Date.now() ? parsed : 0;
}

function clearChunkRecoveryCacheBuster(win: Window): void {
  const url = new URL(win.location.href);
  const isRecoveryPath =
    url.pathname.endsWith(CHUNK_RECOVERY_PATH_SUFFIX) ||
    url.pathname.endsWith(`${CHUNK_RECOVERY_PATH_SUFFIX}/`);
  const isLegacyRecovery =
    url.searchParams.get(CHUNK_RECOVERY_QUERY_PARAM) ===
    CHUNK_RECOVERY_QUERY_VALUE;
  const recoveryHash = new URLSearchParams(url.hash.slice(1));
  const hasRecoveryHash = recoveryHash.has(CHUNK_RECOVERY_CACHE_BUSTER_PARAM);
  if (!isRecoveryPath && !isLegacyRecovery && !hasRecoveryHash) {
    return;
  }
  const recoveryStartedAt = readRecoveryAttemptAt(win);
  markStaleChunkReload(win, recoveryStartedAt || Date.now());
  if (isRecoveryPath) {
    const suffixWithTrailingSlash = `${CHUNK_RECOVERY_PATH_SUFFIX}/`;
    if (url.pathname.endsWith(suffixWithTrailingSlash)) {
      const path = url.pathname.slice(0, -suffixWithTrailingSlash.length);
      url.pathname = path ? `${path}/` : "/";
    } else {
      const path = url.pathname.slice(0, -CHUNK_RECOVERY_PATH_SUFFIX.length);
      url.pathname = path || "/";
    }
  }
  url.searchParams.delete(CHUNK_RECOVERY_QUERY_PARAM);
  url.searchParams.delete(CHUNK_RECOVERY_CACHE_BUSTER_PARAM);
  const originalHash = recoveryHash.get(CHUNK_RECOVERY_ORIGINAL_HASH_PARAM);
  if (hasRecoveryHash && originalHash !== null) url.hash = originalHash;
  win.history.replaceState(
    win.history.state,
    "",
    `${url.pathname}${url.search}${url.hash}`,
  );
}

// The app's own files are on the page's origin, or in an MCP App embed on the
// app origin embedApp records, because the embed document runs on the host's.
function isAppAssetHref(win: Window, href: string): boolean {
  if (sameOriginHref(win, href)) return true;
  const embed = (win as unknown as Record<string, unknown>)[
    EXTERNAL_EMBED_WINDOW_KEY
  ] as { origin?: unknown } | undefined;
  // embedApp records it as a URL origin, so a prefix match is exact.
  return (
    typeof embed?.origin === "string" &&
    embed.origin !== "" &&
    href.startsWith(`${embed.origin}/`)
  );
}

function isModuleAssetLoadFailure(win: Window, event: Event): boolean {
  const target = event.target as
    | (EventTarget & {
        hasAttribute?: (name: string) => boolean;
        getAttribute?: (name: string) => string | null;
        href?: string;
        rel?: string;
        src?: string;
        tagName?: string;
        type?: string;
      })
    | null;
  const tagName = target?.tagName?.toUpperCase();
  if (tagName === "LINK" && target) {
    if (target.hasAttribute?.(ROUTE_WARMUP_PRELOAD_ATTRIBUTE)) return false;
    if (target.href && !isAppAssetHref(win, target.href)) return false;
    return /(?:^|\s)modulepreload(?:\s|$)/i.test(
      target.getAttribute?.("rel") ?? target.rel ?? "",
    );
  }
  if (tagName !== "SCRIPT" || target?.type?.toLowerCase() !== "module") {
    return false;
  }
  // Inline module scripts have no src and are the app's own.
  return !target.src || isAppAssetHref(win, target.src);
}

function isAgentNativeDesktop(win: Window): boolean {
  return /AgentNativeDesktop/i.test(win.navigator?.userAgent || "");
}

function isExternalEmbed(win: Window): boolean {
  return Boolean(
    (win as unknown as Record<string, unknown>)[EXTERNAL_EMBED_WINDOW_KEY],
  );
}

function hasViteDevRecovery(win: Window): boolean | undefined {
  if (
    (win as unknown as Record<string, unknown>)[
      "__agentNativeViteDevRecoveryInstalled"
    ] === true
  ) {
    return true;
  }

  try {
    const hostname = win.location.hostname;
    const isLocalDevOrigin =
      hostname === "localhost" ||
      hostname === "127.0.0.1" ||
      hostname === "[::1]" ||
      hostname === "::1";
    if (!isLocalDevOrigin) return false;

    return true;
  } catch (error) {
    void error;
    return undefined;
  }
}

function isViteOptimizerFailureMessage(message: string): boolean {
  return (
    message.includes("Outdated Optimize Dep") ||
    message.includes("Optimize Deps Processing Error") ||
    message.includes("/node_modules/.vite/deps/") ||
    message.includes("/@id/") ||
    message.includes("/@fs/")
  );
}

function readStaleChunkReloadAt(win: Window): number {
  const mem = (win as unknown as Record<string, unknown>)[
    STALE_CHUNK_RELOAD_AT_KEY
  ];
  const fallback = Math.max(
    typeof mem === "number" && Number.isFinite(mem) ? mem : 0,
    readRecoveryAttemptAt(win),
  );
  try {
    const raw = (
      win as unknown as { sessionStorage?: Storage }
    ).sessionStorage?.getItem(STALE_CHUNK_RELOAD_AT_KEY);
    const parsed = raw == null ? NaN : Number(raw);
    if (Number.isFinite(parsed)) return Math.max(fallback, parsed);
  } catch {
    return fallback;
  }
  return fallback;
}

function markStaleChunkReload(win: Window, now: number): true | "unavailable" {
  const winState = win as unknown as Record<string, unknown>;
  winState[STALE_CHUNK_RELOAD_AT_KEY] = now;
  try {
    const storage = (win as unknown as { sessionStorage?: Storage })
      .sessionStorage;
    if (!storage) return "unavailable";
    storage.setItem(STALE_CHUNK_RELOAD_AT_KEY, String(now));
    return true;
  } catch {
    return "unavailable";
  }
}

/** The recorded exhaustion for this page session, if recovery ever gave up. */
export function readStaleChunkRecoveryExhausted(
  win: Window | undefined = typeof window === "undefined" ? undefined : window,
): StaleChunkRecoveryExhausted | undefined {
  if (!win) return undefined;
  return (win as unknown as Record<string, unknown>)[
    STALE_CHUNK_EXHAUSTED_KEY
  ] as StaleChunkRecoveryExhausted | undefined;
}

// Recorded on the window as well as dispatched: the first failing chunk is
// usually the route module at hydration, before error capture has installed.
function reportStaleChunkRecoveryExhausted(
  win: Window,
  reason: StaleChunkRecoveryExhaustedReason,
): void {
  if (readStaleChunkRecoveryExhausted(win)) return;
  const detail: StaleChunkRecoveryExhausted = { reason };
  (win as unknown as Record<string, unknown>)[STALE_CHUNK_EXHAUSTED_KEY] =
    detail;
  if (typeof win.dispatchEvent !== "function") return;
  if (typeof CustomEvent !== "function") return;
  win.dispatchEvent(
    new CustomEvent(STALE_CHUNK_RECOVERY_EXHAUSTED_EVENT, { detail }),
  );
}

interface OfflineRetry {
  href: string;
  from: string;
  at: number;
}

function isOffline(win: Window): boolean {
  return win.navigator.onLine === false;
}

function retryNavigationWhenOnline(
  win: Window,
  target: string,
  now: number,
): void {
  const flags = win as unknown as Record<string, unknown>;
  flags[OFFLINE_RETRY_KEY] = {
    href: target,
    from: win.location.href,
    at: now,
  } satisfies OfflineRetry;
  if (flags[OFFLINE_RETRY_LISTENING_KEY]) return;
  flags[OFFLINE_RETRY_LISTENING_KEY] = true;
  win.addEventListener("online", () => {
    const pending = flags[OFFLINE_RETRY_KEY] as OfflineRetry | undefined;
    delete flags[OFFLINE_RETRY_KEY];
    if (!pending || isExternalEmbed(win) || isAgentNativeDesktop(win)) return;
    if (win.location.href !== pending.from) return;
    if (pending.href.split("#")[0] === win.location.href.split("#")[0]) {
      win.location.reload();
      return;
    }
    hardNavigate(win, pending.href);
  });
}

export function reloadForStaleChunk(
  win: Window | undefined = typeof window === "undefined" ? undefined : window,
  now = Date.now(),
): boolean {
  if (!win?.location) return false;
  if (isOffline(win) && !isExternalEmbed(win) && !isAgentNativeDesktop(win)) {
    const state = recoveryStates.get(win);
    retryNavigationWhenOnline(
      win,
      (state && getFreshIntendedNavigation(state, win.location.href, now)) ||
        win.location.href,
      now,
    );
    return true;
  }
  if (isAgentNativeDesktop(win)) {
    reportStaleChunkRecoveryExhausted(win, "desktop");
    return false;
  }
  if (isExternalEmbed(win)) {
    reportStaleChunkRecoveryExhausted(win, "external-embed");
    return false;
  }
  const state = recoveryStates.get(win);
  // Under Vite dev a failure is not a publish, so reload where the visitor is.
  const intended =
    state && hasViteDevRecovery(win) !== true
      ? getFreshIntendedNavigation(state, win.location.href, now)
      : null;
  const lastReloadAt = readStaleChunkReloadAt(win);
  if (
    lastReloadAt > 0 &&
    now - lastReloadAt <= STALE_CHUNK_RELOAD_COOLDOWN_MS &&
    // A click made since the last reload is a new attempt, not a reload loop.
    !(intended && state && state.clickedAt > lastReloadAt)
  ) {
    const navigatingAt = (win as unknown as Record<string, unknown>)[
      STALE_CHUNK_NAVIGATING_AT_KEY
    ];
    if (
      typeof navigatingAt === "number" &&
      now - navigatingAt <= STALE_CHUNK_RELOAD_COOLDOWN_MS
    ) {
      return true;
    }
    reportStaleChunkRecoveryExhausted(win, "cooldown");
    return false;
  }
  markStaleChunkReload(win, now);
  const target = intended || win.location.href;
  hardNavigate(
    win,
    hasViteDevRecovery(win) === true
      ? target
      : withChunkRecoveryCacheBuster(win, target, now),
    now,
  );
  return true;
}

export function recoverFromStaleChunkError(
  error: unknown,
  win: Window | undefined = typeof window === "undefined" ? undefined : window,
): boolean {
  const message = error instanceof Error ? error.message : String(error ?? "");
  if (!isDynamicImportFailureMessage(message)) return false;
  return reloadForStaleChunk(win);
}

function recoverToIntendedNavigation(
  win: Window,
  state: RouteChunkRecoveryState,
): boolean {
  if (isExternalEmbed(win) || isOffline(win)) return false;
  const target = getFreshIntendedNavigation(state, win.location.href);
  const sameCurrentTarget =
    isAgentNativeDesktop(win) &&
    !target &&
    state.intendedHref === win.location.href &&
    Date.now() - state.intendedAt <= INTENDED_NAVIGATION_MAX_AGE_MS
      ? state.intendedHref
      : null;
  const recoveryTarget = target ?? sameCurrentTarget;
  if (!recoveryTarget) return false;
  state.recovering = true;
  state.recoveryHref = recoveryTarget;
  if (isAgentNativeDesktop(win)) {
    hardNavigate(win, recoveryTarget);
    return true;
  }
  try {
    win.history.replaceState(win.history.state, "", recoveryTarget);
  } catch {}
  hardNavigate(
    win,
    hasViteDevRecovery(win) === true
      ? recoveryTarget
      : withChunkRecoveryCacheBuster(win, recoveryTarget),
  );
  return true;
}

function recoverFromDynamicImportFailure(
  win: Window,
  state: RouteChunkRecoveryState,
  message: string,
): boolean {
  if (!isDynamicImportFailureMessage(message)) return false;
  if (
    hasViteDevRecovery(win) === true &&
    isViteOptimizerFailureMessage(message)
  ) {
    return false;
  }
  state.routeModuleFailureAt = Date.now();
  if (recoverToIntendedNavigation(win, state)) return true;
  return reloadForStaleChunk(win);
}

function patchHistoryMethod(
  win: Window,
  state: RouteChunkRecoveryState,
  method: "pushState" | "replaceState",
): void {
  const original = win.history[method];
  win.history[method] = function patchedHistoryMethod(...args) {
    // Rewriting the address of a page the visitor reached ends that navigation.
    // Keeping its target would later send them back to the earlier address.
    if (method === "replaceState" && state.intendedHref === win.location.href) {
      forgetPendingNavigation(win, state);
    }
    if (typeof args[2] === "string" || args[2] instanceof URL) {
      const href = sameOriginHref(win, String(args[2]));
      // A router pushes once it has the page. A replace only rewrites the
      // address showing now, and must not overwrite a navigation in progress.
      if (href && method === "pushState") {
        rememberPendingNavigation(win, state, href);
      }
    }
    const result = original.apply(this, args);
    recordNav();
    return result;
  };
}

function patchReload(win: Window, state: RouteChunkRecoveryState): void {
  const originalReload = win.location.reload;
  if (typeof originalReload !== "function") return;
  const boundReload = originalReload.bind(win.location);
  const patchedReload = function patchedReload() {
    if (Date.now() - state.routeModuleFailureAt <= 1_000) {
      if (state.recovering) return;
      if (hasViteDevRecovery(win) !== true) {
        if (recoverToIntendedNavigation(win, state)) {
          return;
        }
      }
      // reloadForStaleChunk reports a desktop window that cannot reload.
      reloadForStaleChunk(win);
      return;
    }
    boundReload();
  };

  try {
    Object.defineProperty(win.location, "reload", {
      configurable: true,
      value: patchedReload,
    });
  } catch {
    try {
      win.location.reload = patchedReload;
    } catch {}
  }
}

export function installRouteChunkRecovery(
  win: Window | undefined = typeof window === "undefined" ? undefined : window,
) {
  const consoleRef = (win as unknown as { console?: Console } | undefined)
    ?.console;
  if (
    !win?.document ||
    !win.location ||
    !win.history ||
    typeof win.addEventListener !== "function" ||
    !consoleRef
  ) {
    return;
  }

  const installedTarget = win as unknown as Record<string, boolean>;
  if (installedTarget[INSTALL_KEY]) return;
  installedTarget[INSTALL_KEY] = true;

  clearChunkRecoveryCacheBuster(win);

  const state = createRouteChunkRecoveryState();
  recoveryStates.set(win, state);

  win.document.addEventListener(
    "click",
    (event) => {
      const href = intendedHrefFromClick(win, event);
      if (!href) return;
      state.clickedAt = Date.now();
      rememberPendingNavigation(win, state, href);
    },
    true,
  );

  // Back and forward change the address before their page loads.
  win.addEventListener("popstate", () => forgetPendingNavigation(win, state));

  win.document.addEventListener(
    "error",
    (event) => {
      if (
        isModuleAssetLoadFailure(win, event) &&
        hasViteDevRecovery(win) !== true
      ) {
        reloadForStaleChunk(win);
      }
    },
    true,
  );

  patchHistoryMethod(win, state, "pushState");
  patchHistoryMethod(win, state, "replaceState");
  patchReload(win, state);

  win.addEventListener("unhandledrejection", (event) => {
    const reason = (event as PromiseRejectionEvent).reason;
    const message = String(reason?.message || reason || "");
    if (recoverFromDynamicImportFailure(win, state, message)) {
      event.preventDefault();
    }
  });

  win.addEventListener("error", (event) => {
    const errorEvent = event as ErrorEvent;
    const message = String(
      errorEvent.error?.message || errorEvent.message || "",
    );
    if (recoverFromDynamicImportFailure(win, state, message)) {
      event.preventDefault();
    }
  });

  const originalError = consoleRef.error.bind(consoleRef);
  try {
    consoleRef.error = (...args: unknown[]) => {
      if (args.some(isRouteModuleReloadMessage)) {
        state.routeModuleFailureAt = Date.now();
        if (isOffline(win)) {
          reloadForStaleChunk(win);
        } else if (hasViteDevRecovery(win) !== true) {
          recoverToIntendedNavigation(win, state);
        }
      }
      originalError(...args);
    };
  } catch {}
}
