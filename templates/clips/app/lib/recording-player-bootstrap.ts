import { agentNativePath } from "@agent-native/core/client/api-path";
import { callAction } from "@agent-native/core/client/hooks";
import {
  EMBED_TOKEN_QUERY_PARAM,
  safeJsonForHtml,
} from "@agent-native/core/shared";
import type { QueryClient } from "@tanstack/react-query";

export const CLIPS_RECORDING_BOOTSTRAP_MARKER =
  'data-clips-recording-bootstrap="1"';

const CLIPS_RECORDING_BOOTSTRAP_GLOBAL = "__clipsRecordingBootstrap";
const BOOTSTRAP_TIMEOUT_MS = 15_000;
const BOOTSTRAP_FRESH_MS = 15_000;
const SESSION_INVALIDATION_STORAGE_KEY = "agent-native:session-invalidated";
const FETCH_TRANSPORT_SYMBOL_KEY = "agent-native.fetch.transport";
const MAX_FETCH_WRAPPER_DEPTH = 16;

export type ClipsRecordingBootstrapOutcome =
  | { state: "ok"; data: unknown; answeredAt: number }
  | { state: "error"; status: number; answeredAt: number }
  | { state: "unavailable"; answeredAt: number };

export interface ClipsRecordingBootstrapEntry {
  recordingId: string;
  startedAt: number;
  invalidationMarker: string;
  transport: unknown;
  consumed: boolean;
  settled?: ClipsRecordingBootstrapOutcome;
  promise: Promise<ClipsRecordingBootstrapOutcome>;
}

declare global {
  interface Window {
    [CLIPS_RECORDING_BOOTSTRAP_GLOBAL]?: ClipsRecordingBootstrapEntry;
  }
}

function readSessionInvalidationMarker(): string {
  try {
    return window.localStorage.getItem(SESSION_INVALIDATION_STORAGE_KEY) ?? "";
  } catch {
    // coercion-ok: unreadable storage carries no cross-tab invalidation marker.
    return "";
  }
}

function resolveFetchTransport(fetchFn: unknown): unknown {
  try {
    const key = Symbol.for(FETCH_TRANSPORT_SYMBOL_KEY);
    let current: unknown = fetchFn;
    for (let i = 0; i < MAX_FETCH_WRAPPER_DEPTH; i++) {
      if (typeof current !== "function") break;
      const mark = (current as unknown as Record<symbol, unknown>)[key];
      if (typeof mark !== "function") break;
      current = (mark as () => unknown)();
    }
    return current;
  } catch {
    // coercion-ok: an unreadable transport forces a fresh fetch rather than reusing bootstrap data.
    return undefined;
  }
}

function fetchTransportExpression(fetchExpression: string): string {
  // coercion-ok: unreadable transport forces a fresh fetch rather than reusing bootstrap data.
  return `(function(t){try{var k=Symbol.for(${JSON.stringify(FETCH_TRANSPORT_SYMBOL_KEY)});for(var i=0;i<${MAX_FETCH_WRAPPER_DEPTH};i++){if(typeof t!=="function")break;var m=t[k];if(typeof m!=="function")break;t=m()}return t}catch(e){return undefined}})(${fetchExpression})`;
}

/**
 * Static, impersonal inline `<head>` script for `/r/:recordingId` and
 * `/player/:recordingId`.
 *
 * Security: contains no clip IDs, video URLs, tokens, or user data so the
 * SSR HTML stays 100% public and CDN-cacheable. In the browser, it only starts
 * authenticated same-origin requests when the signed-in session hint cookie is
 * present, and the server enforces full session + private-clip access checks
 * before returning any recording payload or media URL.
 */
export function getClipsRecordingBootstrapScriptBody(options?: {
  actionPath?: string;
  sessionPath?: string;
}): string {
  const actionPath =
    options?.actionPath ??
    agentNativePath("/_agent-native/actions/get-recording-player-data");
  const sessionPath =
    options?.sessionPath ?? agentNativePath("/_agent-native/auth/session");

  return `(function __clipsRecordingBootstrapInit() {
  if (typeof window === "undefined" || window.origin === "null") return;
  if (window[${safeJsonForHtml(CLIPS_RECORDING_BOOTSTRAP_GLOBAL)}]) return;
  var pathname = window.location && window.location.pathname || "";
  var match = /(?:^|\\/)(r|player)\\/([^/?#]+)\\/?$/.exec(pathname);
  if (!match) return;
  var search = window.location && window.location.search || "";
  var hash = window.location && window.location.hash || "";
  if (
    (search && search.indexOf(${safeJsonForHtml(EMBED_TOKEN_QUERY_PARAM)}) !== -1) ||
    (hash && hash.indexOf(${safeJsonForHtml(EMBED_TOKEN_QUERY_PARAM)}) !== -1)
  ) return;
  var recordingId;
  try {
    recordingId = decodeURIComponent(match[2]);
  } catch (e) {
    return;
  }
  if (!recordingId) return;
  var hasSessionHint = false;
  try {
    hasSessionHint = document.cookie.split(";").some(function (cookie) {
      var entry = cookie.trim();
      var sep = entry.indexOf("=");
      if (sep < 1 || entry.slice(sep + 1) !== "1") return false;
      var name = entry.slice(0, sep);
      return name === "an_session_hint" ||
        (name.indexOf("an_session_") === 0 && name.endsWith("_hint"));
    });
  } catch (e) {
    return;
  }
  if (!hasSessionHint) return;
  var invalidationMarker = "";
  try {
    invalidationMarker = window.localStorage.getItem(${safeJsonForHtml(SESSION_INVALIDATION_STORAGE_KEY)}) || "";
  } catch (e) {
    invalidationMarker = "";
  }
  var fetchFn = window.fetch;
  if (typeof fetchFn !== "function") return;
  if (!window.__agentNativeSessionBootstrap) {
    var sessionController = typeof AbortController === "function" ? new AbortController() : null;
    var sessionTimer = setTimeout(function () {
      if (sessionController) sessionController.abort();
    }, ${BOOTSTRAP_TIMEOUT_MS});
    var sessionInit = {
      credentials: "same-origin",
      cache: "no-store",
      headers: { Accept: "application/json" }
    };
    if (sessionController) sessionInit.signal = sessionController.signal;
    window.__agentNativeSessionBootstrapInvalidation = invalidationMarker;
    window.__agentNativeSessionBootstrapTransport = ${fetchTransportExpression("fetchFn")};
    window.__agentNativeSessionBootstrap = fetchFn(${safeJsonForHtml(sessionPath)}, sessionInit).then(function (response) {
      if (!response.ok) return { state: "unavailable", status: response.status };
      return response.json().then(function (value) {
        return { state: "available", value: value };
      }, function () {
        return { state: "unavailable", status: response.status };
      });
    }).catch(function () {
      return { state: "unavailable" };
    }).finally(function () {
      clearTimeout(sessionTimer);
      window.__agentNativeSessionBootstrapAnsweredAt = Date.now();
    });
  }
  var playerController = typeof AbortController === "function" ? new AbortController() : null;
  var playerTimer = setTimeout(function () {
    if (playerController) playerController.abort();
  }, ${BOOTSTRAP_TIMEOUT_MS});
  var playerUrl = ${safeJsonForHtml(actionPath)} + "?recordingId=" + encodeURIComponent(recordingId);
  var playerInit = {
    credentials: "same-origin",
    cache: "no-store",
    priority: "high",
    headers: { Accept: "application/json" }
  };
  if (playerController) playerInit.signal = playerController.signal;
  var entry = {
    recordingId: recordingId,
    startedAt: Date.now(),
    invalidationMarker: invalidationMarker,
    transport: ${fetchTransportExpression("fetchFn")},
    consumed: false,
    settled: undefined,
    promise: null
  };
  entry.promise = fetchFn(playerUrl, playerInit).then(function (response) {
    if (!response.ok) {
      var errOutcome = { state: "error", status: response.status, answeredAt: Date.now() };
      entry.settled = errOutcome;
      return errOutcome;
    }
    return response.json().then(function (data) {
      if (!data || typeof data !== "object") {
        var badOutcome = { state: "unavailable", answeredAt: Date.now() };
        entry.settled = badOutcome;
        return badOutcome;
      }
      var okOutcome = { state: "ok", data: data, answeredAt: Date.now() };
      entry.settled = okOutcome;
      return okOutcome;
    }, function () {
      var parseOutcome = { state: "unavailable", answeredAt: Date.now() };
      entry.settled = parseOutcome;
      return parseOutcome;
    });
  }).catch(function () {
    var netOutcome = { state: "unavailable", answeredAt: Date.now() };
    entry.settled = netOutcome;
    return netOutcome;
  }).finally(function () {
    clearTimeout(playerTimer);
  });
  window[${safeJsonForHtml(CLIPS_RECORDING_BOOTSTRAP_GLOBAL)}] = entry;
})();`;
}

export function recordingPlayerDataQueryKey(recordingId: string) {
  return ["action", "get-recording-player-data", { recordingId }] as const;
}

function statusError(status: number): Error & { status: number } {
  const err = new Error(
    status === 403
      ? "Forbidden"
      : status === 404
        ? "Not found"
        : `HTTP ${status}`,
  ) as Error & { status: number };
  err.status = status;
  return err;
}

/**
 * Hands an early `<head>` `get-recording-player-data` response (or in-flight
 * promise) to TanStack Query before `useActionQuery` mounts so the player gets
 * its authorized `videoUrl` immediately without a duplicate HTTP request.
 *
 * Non-OK responses (`401`/`403`/`404`/errors) are never written to cache as data.
 */
export function primeRecordingPlayerDataFromBootstrap(
  queryClient: QueryClient,
  recordingId: string | undefined,
): boolean {
  if (typeof window === "undefined" || !recordingId) return false;
  const entry = window[CLIPS_RECORDING_BOOTSTRAP_GLOBAL];
  if (!entry || entry.consumed) return false;

  const isFresh = Date.now() - entry.startedAt <= BOOTSTRAP_FRESH_MS;
  const matchesRecording = entry.recordingId === recordingId;
  const currentTransport = resolveFetchTransport(window.fetch);
  const sameTransport =
    entry.transport !== undefined && entry.transport === currentTransport;
  const sameSessionInvalidation =
    entry.invalidationMarker === readSessionInvalidationMarker();

  if (!matchesRecording) {
    if (!isFresh || !sameTransport || !sameSessionInvalidation) {
      entry.consumed = true;
      delete window[CLIPS_RECORDING_BOOTSTRAP_GLOBAL];
    }
    return false;
  }

  entry.consumed = true;
  delete window[CLIPS_RECORDING_BOOTSTRAP_GLOBAL];

  if (!isFresh || !sameTransport || !sameSessionInvalidation) {
    return false;
  }

  const queryKey = recordingPlayerDataQueryKey(recordingId);
  if (queryClient.getQueryData(queryKey) !== undefined) {
    return false;
  }

  if (entry.settled) {
    if (entry.settled.state === "ok") {
      queryClient.setQueryData(queryKey, entry.settled.data, {
        updatedAt: entry.settled.answeredAt,
      });
      return true;
    }
    return false;
  }

  void queryClient
    .fetchQuery({
      queryKey,
      staleTime: 30_000,
      retry: false,
      queryFn: async () => {
        const outcome = await entry.promise;
        if (outcome.state === "ok") {
          return outcome.data;
        }
        if (
          outcome.state === "error" &&
          (outcome.status === 403 || outcome.status === 404)
        ) {
          throw statusError(outcome.status);
        }
        return callAction(
          "get-recording-player-data",
          { recordingId },
          { method: "GET", priority: "high" },
        );
      },
    })
    .catch(() => {
      // coercion-ok: React Query stores the error state on the query for observers to render.
    });

  return true;
}
