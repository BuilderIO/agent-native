import { frameworkRoutePrefix } from "./api-path.js";
import { isBackendRequest } from "./backend-fetch.js";
import { markPassThroughFetch } from "./fetch-transport.js";

declare const __AGENT_NATIVE_FIRST_LOAD_REQUEST_CAP__: boolean | undefined;

export const FIRST_LOAD_MAX_IN_FLIGHT = 4;
const LONG_LIVED_ROUTES = ["/poll", "/events", "/agent-chat/"];
export const FIRST_LOAD_SLOT_RELEASE_MS = 6_000;
export const FIRST_LOAD_QUIET_MS = 1_500;
export const FIRST_LOAD_MAX_WINDOW_MS = 15_000;

type Job = { start: () => void };

let installed = false;

function requestPriority(
  input: RequestInfo | URL,
  init: RequestInit | undefined,
): RequestPriority | undefined {
  if (init?.priority) return init.priority;
  return typeof Request !== "undefined" && input instanceof Request
    ? (input as Request & { priority?: RequestPriority }).priority
    : undefined;
}

function isStream(
  input: RequestInfo | URL,
  init: RequestInit | undefined,
): boolean {
  const headers = new Headers(
    init?.headers ??
      (typeof Request !== "undefined" && input instanceof Request
        ? input.headers
        : undefined),
  );
  return (headers.get("accept") ?? "").includes("text/event-stream");
}

function isAppServerRequest(
  input: RequestInfo | URL,
  pageHref: string,
): boolean {
  const raw = input instanceof Request ? input.url : String(input);
  if (!URL.canParse(raw, pageHref)) return false;
  const url = new URL(raw, pageHref);
  const page = new URL(pageHref);
  if (url.origin !== page.origin && !isBackendRequest(input, pageHref)) {
    return false;
  }
  const prefix = frameworkRoutePrefix();
  const prefixAt = url.pathname.indexOf(`${prefix}/`);
  if (prefixAt >= 0) {
    const route = url.pathname.slice(prefixAt + prefix.length);
    return !LONG_LIVED_ROUTES.some((longLived) => route.startsWith(longLived));
  }
  return url.pathname.includes("/mcp/");
}

export function createFirstLoadRequestScheduler(options: {
  fetch: typeof fetch;
  wraps?: typeof fetch;
  pageHref: () => string;
  now?: () => number;
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (handle: unknown) => void;
}): typeof fetch {
  const inner = options.fetch;
  const setTimer = options.setTimer ?? ((fn, ms) => setTimeout(fn, ms));
  const clearTimer =
    options.clearTimer ??
    ((handle) => clearTimeout(handle as ReturnType<typeof setTimeout>));
  let open = true;
  let inFlight = 0;
  const normal: Job[] = [];
  const low: Job[] = [];
  let quietTimer: unknown;
  let started = false;

  const close = () => {
    open = false;
    pump();
  };
  setTimer(close, FIRST_LOAD_MAX_WINDOW_MS);

  function scheduleQuietCheck() {
    if (quietTimer !== undefined) clearTimer(quietTimer);
    quietTimer = undefined;
    if (!open || !started) return;
    if (inFlight > 0 || normal.length > 0 || low.length > 0) return;
    quietTimer = setTimer(close, FIRST_LOAD_QUIET_MS);
  }

  function pump() {
    while (!open || inFlight < FIRST_LOAD_MAX_IN_FLIGHT) {
      const job = normal.shift() ?? low.shift();
      if (!job) break;
      job.start();
    }
    scheduleQuietCheck();
  }

  function run(input: RequestInfo | URL, init: RequestInit | undefined) {
    started = true;
    inFlight += 1;
    let held = true;
    const release = () => {
      if (!held) return;
      held = false;
      inFlight -= 1;
      pump();
    };
    const slotTimer = setTimer(release, FIRST_LOAD_SLOT_RELEASE_MS);
    const settle = () => {
      clearTimer(slotTimer);
      release();
    };
    const request = inner(input, init);
    request.then(settle, settle);
    return request;
  }

  const scheduled = ((input: RequestInfo | URL, init?: RequestInit) => {
    if (
      !open ||
      isStream(input, init) ||
      !isAppServerRequest(input, options.pageHref())
    ) {
      return inner(input, init);
    }
    if (
      init?.keepalive ||
      (inFlight < FIRST_LOAD_MAX_IN_FLIGHT &&
        normal.length === 0 &&
        low.length === 0)
    ) {
      return run(input, init);
    }
    const signal =
      init?.signal ?? (input instanceof Request ? input.signal : undefined);
    return new Promise<Response>((resolve, reject) => {
      const queue = requestPriority(input, init) === "low" ? low : normal;
      const job: Job = {
        start: () => {
          signal?.removeEventListener("abort", onAbort);
          run(input, init).then(resolve, reject);
        },
      };
      function onAbort() {
        const index = queue.indexOf(job);
        if (index >= 0) queue.splice(index, 1);
        reject(signal?.reason ?? new DOMException("Aborted", "AbortError"));
        pump();
      }
      if (signal?.aborted) {
        onAbort();
        return;
      }
      signal?.addEventListener("abort", onAbort, { once: true });
      queue.push(job);
      scheduleQuietCheck();
    });
  }) as typeof fetch;
  markPassThroughFetch(scheduled, options.wraps ?? inner);
  return scheduled;
}

export function ensureFirstLoadRequestScheduler(): void {
  if (installed || typeof window === "undefined") return;
  if (
    typeof __AGENT_NATIVE_FIRST_LOAD_REQUEST_CAP__ === "undefined" ||
    !__AGENT_NATIVE_FIRST_LOAD_REQUEST_CAP__
  ) {
    return;
  }
  if (typeof window.fetch !== "function") return;
  const win = window;
  const pageFetch = win.fetch;
  const scheduled = createFirstLoadRequestScheduler({
    fetch: pageFetch.bind(win),
    wraps: pageFetch,
    pageHref: () => win.location.href,
  });
  try {
    win.fetch = scheduled;
  } catch {
    try {
      Object.defineProperty(win, "fetch", {
        configurable: true,
        value: scheduled,
        writable: true,
      });
    } catch {
      return;
    }
  }
  installed = true;
}

export function _resetFirstLoadRequestSchedulerForTests(): void {
  installed = false;
}
