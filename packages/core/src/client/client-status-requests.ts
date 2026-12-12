import {
  SESSION_BOOTSTRAP_ANSWERED_AT_GLOBAL,
  SESSION_BOOTSTRAP_TRANSPORT_GLOBAL,
} from "../shared/ssr-session-bootstrap.js";
import { agentNativePath } from "./api-path.js";
import { agentNativeApiDisabledReason } from "./api-surface.js";
import { fetchTransport } from "./fetch-transport.js";

export type ClientStatusResult<T> =
  | { state: "available"; value: T }
  | { state: "unavailable"; status?: number; stale?: boolean };

declare global {
  interface Window {
    __agentNativeSessionBootstrap?: Promise<ClientStatusResult<unknown>>;
  }
}

type CacheEntry = {
  url: string;
  expiresAt: number;
  result: ClientStatusResult<unknown>;
};

interface ClientStatusRequestOptions {
  fresh?: boolean;
  url?: string;
  fetch?: typeof fetch;
  headers?: HeadersInit;
  credentials?: RequestCredentials;
}

const RESULT_TTL_MS = 500;
const AGENT_ENGINE_STATUS_TTL_MS = 10_000;
const MAX_STATUS_CACHE_ENTRIES = 128;
/**
 * One signed-in session answer serves the whole page load: the shell's
 * bootstrap read, analytics, and every `useSession` consumer share it for this
 * long. Focus and visibility do not expire it here; `use-session` decides when
 * a session must be re-read (logout, a peer tab's invalidation, a 401, a stale
 * answer). A signed-out answer keeps the short TTL, because signing in
 * elsewhere is exactly what the next focus should pick up.
 */
export const SESSION_RESULT_LIFETIME_MS = 30_000;
const REQUEST_TIMEOUT_MS = 15_000;
const SESSION_STATUS_PATH = "/_agent-native/auth/session";
const AGENT_ENGINE_STATUS_PATH = "/_agent-native/agent-engine/status";
const cache = new Map<string, CacheEntry>();
const requests = new Map<string, Promise<ClientStatusResult<unknown>>>();
const requestUrls = new Map<string, string>();
const supersededRequests = new WeakSet<object>();
const freshRequests = new WeakSet<object>();
const requestControllers = new Map<string, AbortController>();
const requestSourceTokens = new WeakMap<object, number>();
let nextRequestSourceToken = 1;
// When the server gave each result: a cached answer's age counts from here.
const resultAnsweredAt = new WeakMap<object, number>();
let invalidationListenersInstalled = false;
// Endpoint statuses expire on focus and visibility; the session read only on
// a full invalidation, so it has its own generation.
let statusGeneration = 0;
let sessionGeneration = 0;

// Mirrors `use-session`: a body carrying `error` is a signed-out answer.
function isSignedInSession(value: unknown): boolean {
  return (
    typeof value === "object" &&
    value !== null &&
    !(value as { error?: unknown }).error
  );
}

function statusCacheKey(url: string): string {
  try {
    const base =
      typeof window === "undefined"
        ? "http://agent-native.invalid"
        : window.location.href;
    return new URL(url, base).toString();
  } catch {
    return url;
  }
}

function requestSourceToken(value: object): number {
  let token = requestSourceTokens.get(value);
  if (token === undefined) {
    token = nextRequestSourceToken++;
    requestSourceTokens.set(value, token);
  }
  return token;
}

function normalizedHeaderEntries(headers: HeadersInit): [string, string[]][] {
  const entries: [string, string][] = [];
  if (Array.isArray(headers)) {
    for (const [name, value] of headers) {
      entries.push([name.toLowerCase(), value.trim()]);
    }
  } else if (typeof (headers as Headers).forEach === "function") {
    (headers as Headers).forEach((value, name) => {
      entries.push([name.toLowerCase(), value.trim()]);
    });
  } else {
    for (const [name, value] of Object.entries(
      headers as Record<string, string>,
    )) {
      entries.push([name.toLowerCase(), value.trim()]);
    }
  }

  const valuesByName = new Map<string, string[]>();
  for (const [name, value] of entries) {
    const values = valuesByName.get(name) ?? [];
    values.push(value);
    valuesByName.set(name, values);
  }
  return [...valuesByName]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([name, values]) => [name, values]);
}

function headersCacheScope(headers: HeadersInit | undefined): string {
  if (headers === undefined) return "";
  try {
    return JSON.stringify(normalizedHeaderEntries(headers));
  } catch {
    return `identity:${requestSourceToken(headers as object)}`;
  }
}

// Reads share an answer only over the same transport. A wrapper that adds
// other credentials, like an embed token, is another identity; one that
// passes requests on unchanged, like session replay's, is seen through. A
// read with no `fetch` of its own goes out as the page's own unless the
// global fetch names other credentials, so a script that wraps
// `window.fetch` after the page mounts without marking it, such as error
// tracking, doesn't split the cache.
function requestTransportToken(
  fetcher: typeof fetch | undefined,
): number | null {
  const pageFetch = globalThis.fetch;
  const transport =
    typeof fetcher === "function"
      ? fetchTransport(fetcher)
      : typeof pageFetch === "function"
        ? fetchTransport(pageFetch)
        : undefined;
  if (!transport) return null;
  if (typeof fetcher !== "function" && typeof transport === "function") {
    return null;
  }
  return requestSourceToken(transport);
}

function statusRequestKey(
  url: string,
  options?: ClientStatusRequestOptions,
): string {
  const fetcherToken = requestTransportToken(options?.fetch);
  return JSON.stringify([
    url,
    fetcherToken,
    options?.credentials ?? "same-origin",
    headersCacheScope(options?.headers),
  ]);
}

function forgetSessionBootstrap(): void {
  delete window.__agentNativeSessionBootstrap;
  delete window[SESSION_BOOTSTRAP_TRANSPORT_GLOBAL];
  delete window[SESSION_BOOTSTRAP_ANSWERED_AT_GLOBAL];
}

/**
 * The shell's session read, taken once, by the first caller on the transport
 * it went out on. A caller on any other transport reads the session for
 * itself and leaves the shell's read for one that matches, for as long as a
 * cached session answer would last: an older answer is dropped, not taken.
 */
function takeSessionBootstrap(
  options?: ClientStatusRequestOptions,
): Promise<ClientStatusResult<unknown>> | undefined {
  const bootstrap = window.__agentNativeSessionBootstrap;
  if (!bootstrap) return undefined;
  const answeredAt = window[SESSION_BOOTSTRAP_ANSWERED_AT_GLOBAL];
  if (
    typeof answeredAt === "number" &&
    Date.now() - answeredAt >= SESSION_RESULT_LIFETIME_MS
  ) {
    forgetSessionBootstrap();
    return undefined;
  }
  // Resolved when the head sent the read: a wrapper's mark may answer for
  // other credentials by now.
  const bootstrapTransport = window[SESSION_BOOTSTRAP_TRANSPORT_GLOBAL];
  if (bootstrapTransport === undefined || bootstrapTransport === null) {
    forgetSessionBootstrap();
    return undefined;
  }
  const fetcher = options?.fetch ?? globalThis.fetch;
  if (
    typeof fetcher !== "function" ||
    bootstrapTransport !== fetchTransport(fetcher)
  ) {
    return undefined;
  }
  forgetSessionBootstrap();
  // Its age counts from when the head's read answered, which may be before it
  // is taken.
  return bootstrap.then((result) => {
    const at = answeredAt ?? window[SESSION_BOOTSTRAP_ANSWERED_AT_GLOBAL];
    delete window[SESSION_BOOTSTRAP_ANSWERED_AT_GLOBAL];
    if (typeof at === "number") resultAnsweredAt.set(result, at);
    return result;
  });
}

/** When the server gave `result`, if this module read it. */
export function statusResultAnsweredAt(result: object): number | undefined {
  return resultAnsweredAt.get(result);
}

function pruneExpiredStatusCache(now: number): void {
  for (const [key, entry] of cache) {
    if (entry.expiresAt <= now) cache.delete(key);
  }
  if (cache.size <= MAX_STATUS_CACHE_ENTRIES) return;
  const oldestEntries = [...cache.entries()].sort(
    (left, right) => left[1].expiresAt - right[1].expiresAt,
  );
  for (const [key] of oldestEntries) {
    if (cache.size <= MAX_STATUS_CACHE_ENTRIES) break;
    cache.delete(key);
  }
}

function expireClientStatusCache(): void {
  statusGeneration += 1;
  const sessionUrl = statusCacheKey(agentNativePath(SESSION_STATUS_PATH));
  const engineStatusUrl = statusCacheKey(
    agentNativePath(AGENT_ENGINE_STATUS_PATH),
  );
  for (const [key, entry] of cache) {
    if (entry.url !== sessionUrl && entry.url !== engineStatusUrl) {
      cache.delete(key);
    }
  }
}

function installInvalidationListeners(): void {
  if (
    invalidationListenersInstalled ||
    typeof window === "undefined" ||
    typeof document === "undefined"
  ) {
    return;
  }
  invalidationListenersInstalled = true;

  if (typeof window.addEventListener === "function") {
    window.addEventListener("focus", expireClientStatusCache);
    window.addEventListener(
      "agent-engine:configured-changed",
      invalidateClientStatusRequests,
    );
    window.addEventListener("agent-native:tool-done", (event) => {
      const detail = (
        event as CustomEvent<{
          tool?: unknown;
          isError?: unknown;
          completedSideEffect?: unknown;
        }>
      ).detail;
      if (
        detail?.tool === "manage-agent-engine" &&
        detail.completedSideEffect === true &&
        detail.isError !== true
      ) {
        window.dispatchEvent(new Event("agent-engine:configured-changed"));
      }
    });
  }
  if (typeof document.addEventListener === "function") {
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        expireClientStatusCache();
      }
    });
  }
}

async function fetchClientStatus<T>(
  path: string,
  options?: ClientStatusRequestOptions,
): Promise<ClientStatusResult<T>> {
  if (agentNativeApiDisabledReason()) return { state: "unavailable" };
  installInvalidationListeners();
  const url = options?.url ?? agentNativePath(path);
  const canonicalUrl = statusCacheKey(url);
  const key = statusRequestKey(canonicalUrl, options);
  pruneExpiredStatusCache(Date.now());
  const cached = cache.get(key);
  if (!options?.fresh && cached && cached.expiresAt > Date.now()) {
    return cached.result as ClientStatusResult<T>;
  }
  cache.delete(key);

  const pending = requests.get(key);
  if (pending && options?.fresh && freshRequests.has(pending)) {
    return pending as Promise<ClientStatusResult<T>>;
  }
  if (pending && !options?.fresh) {
    return pending as Promise<ClientStatusResult<T>>;
  }
  if (options?.fresh) {
    if (pending) supersededRequests.add(pending);
  }

  const sessionRead = path === SESSION_STATUS_PATH;
  const currentGeneration = () =>
    sessionRead ? sessionGeneration : statusGeneration;
  const requestGeneration = currentGeneration();
  const controller =
    typeof AbortController === "undefined" ? null : new AbortController();
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<ClientStatusResult<unknown>>((resolve) => {
    timeoutId = setTimeout(() => {
      controller?.abort();
      resolve({ state: "unavailable" });
    }, REQUEST_TIMEOUT_MS);
  });
  const bootstrappedSession =
    sessionRead && typeof window !== "undefined"
      ? takeSessionBootstrap(options)
      : undefined;
  const transport =
    bootstrappedSession ??
    (options?.fetch ?? fetch)(url, {
      cache: "no-store",
      credentials: options?.credentials ?? "same-origin",
      ...(sessionRead ? {} : { priority: "low" as const }),
      ...(options?.headers ? { headers: options.headers } : {}),
      ...(controller ? { signal: controller.signal } : {}),
    })
      .then(async (response): Promise<ClientStatusResult<unknown>> => {
        if (!response.ok) {
          return { state: "unavailable", status: response.status };
        }
        try {
          return { state: "available", value: await response.json() };
        } catch {
          return { state: "unavailable", status: response.status };
        }
      })
      .catch((): ClientStatusResult<unknown> => ({ state: "unavailable" }));
  const request = Promise.race([transport, timeout])
    .then((result) => {
      if (supersededRequests.has(request)) {
        return fetchClientStatus<T>(path, { ...options, fresh: false });
      }
      const answeredAt = resultAnsweredAt.get(result) ?? Date.now();
      resultAnsweredAt.set(result, answeredAt);
      if (
        currentGeneration() === requestGeneration &&
        result.state === "available"
      ) {
        cache.set(key, {
          url: canonicalUrl,
          expiresAt:
            answeredAt +
            (sessionRead && isSignedInSession(result.value)
              ? SESSION_RESULT_LIFETIME_MS
              : path === AGENT_ENGINE_STATUS_PATH
                ? AGENT_ENGINE_STATUS_TTL_MS
                : RESULT_TTL_MS),
          result,
        });
        pruneExpiredStatusCache(Date.now());
      }
      return result;
    })
    .finally(() => {
      if (timeoutId !== undefined) clearTimeout(timeoutId);
      if (requests.get(key) === request) {
        requests.delete(key);
        requestUrls.delete(key);
      }
      if (requestControllers.get(key) === controller) {
        requestControllers.delete(key);
      }
    });

  requests.set(key, request);
  requestUrls.set(key, canonicalUrl);
  if (options?.fresh) freshRequests.add(request);
  if (controller) requestControllers.set(key, controller);
  return request as Promise<ClientStatusResult<T>>;
}

export function invalidateClientStatusRequest(path: string): void {
  const url = agentNativePath(path);
  const canonicalUrl = statusCacheKey(url);
  if (path === SESSION_STATUS_PATH && typeof window !== "undefined") {
    forgetSessionBootstrap();
  }
  for (const [key, entry] of cache) {
    if (entry.url === canonicalUrl) cache.delete(key);
  }
  for (const [key, requestUrl] of requestUrls) {
    if (requestUrl !== canonicalUrl) continue;
    const pending = requests.get(key);
    if (pending) supersededRequests.add(pending);
    requestControllers.get(key)?.abort();
    requestControllers.delete(key);
    requests.delete(key);
    requestUrls.delete(key);
  }
}

/**
 * Drop a cached result without aborting a read already in flight, so callers
 * refreshing on the same event share that read instead of starting another.
 */
export function expireClientStatusResult(path: string): void {
  const url = statusCacheKey(agentNativePath(path));
  for (const [key, entry] of cache) {
    if (entry.url === url) cache.delete(key);
  }
}

export function invalidateClientStatusRequests(): void {
  statusGeneration += 1;
  sessionGeneration += 1;
  if (typeof window !== "undefined") forgetSessionBootstrap();
  cache.clear();
  // Callers already awaiting an aborted read get a new read, not a result
  // indistinguishable from an unreachable server.
  for (const pending of requests.values()) supersededRequests.add(pending);
  for (const controller of requestControllers.values()) {
    controller.abort();
  }
  requestControllers.clear();
  requests.clear();
  requestUrls.clear();
}

export function fetchAgentEngineStatus<T = unknown>(options?: {
  fresh?: boolean;
  url?: string;
  fetch?: typeof fetch;
  headers?: HeadersInit;
  credentials?: RequestCredentials;
}): Promise<ClientStatusResult<T>> {
  return fetchClientStatus<T>("/_agent-native/agent-engine/status", options);
}

export function fetchEnvironmentStatus<T = unknown>(): Promise<
  ClientStatusResult<T>
> {
  return fetchClientStatus<T>("/_agent-native/env-status");
}

export function fetchBuilderStatus<T = unknown>(): Promise<
  ClientStatusResult<T>
> {
  return fetchClientStatus<T>("/_agent-native/builder/status");
}

export function fetchFileUploadStatus<T = unknown>(): Promise<
  ClientStatusResult<T>
> {
  return fetchClientStatus<T>("/_agent-native/file-upload/status");
}

export function fetchAuthSessionStatus<T = unknown>(): Promise<
  ClientStatusResult<T>
> {
  return fetchClientStatus<T>(SESSION_STATUS_PATH);
}
