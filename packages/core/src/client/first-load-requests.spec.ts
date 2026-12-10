import { afterEach, describe, expect, it, vi } from "vitest";

import {
  createFirstLoadRequestScheduler,
  FIRST_LOAD_MAX_IN_FLIGHT,
  FIRST_LOAD_MAX_WINDOW_MS,
  FIRST_LOAD_QUIET_MS,
  FIRST_LOAD_SLOT_RELEASE_MS,
} from "./first-load-requests.js";

const PAGE = "https://app.test/home";

function deferredFetch() {
  const pending: Array<{ url: string; resolve: (r: Response) => void }> = [];
  const fetch = vi.fn(
    (input: RequestInfo | URL) =>
      new Promise<Response>((resolve) => {
        pending.push({ url: String(input), resolve });
      }),
  ) as unknown as typeof globalThis.fetch;
  return { fetch, pending };
}

function nth<T>(items: T[], index: number): T {
  const item = items[index];
  if (item === undefined) throw new Error(`no item at ${index}`);
  return item;
}

async function flush() {
  for (let i = 0; i < 5; i += 1) await Promise.resolve();
}

describe("first-load request scheduler", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("keeps at most the cap in flight and sends low-priority reads last", async () => {
    vi.useFakeTimers();
    const { fetch, pending } = deferredFetch();
    const scheduled = createFirstLoadRequestScheduler({
      fetch,
      pageHref: () => PAGE,
    });

    for (let i = 0; i < FIRST_LOAD_MAX_IN_FLIGHT; i += 1) {
      void scheduled(`/_agent-native/page-${i}`);
    }
    void scheduled("/_agent-native/background", { priority: "low" });
    void scheduled("/_agent-native/actions/list-designs");

    expect(fetch).toHaveBeenCalledTimes(FIRST_LOAD_MAX_IN_FLIGHT);
    nth(pending, 0).resolve(new Response("ok"));
    await flush();
    expect(pending.map((p) => p.url).at(-1)).toBe(
      "/_agent-native/actions/list-designs",
    );
    nth(pending, 1).resolve(new Response("ok"));
    await flush();
    expect(pending.map((p) => p.url).at(-1)).toBe("/_agent-native/background");
  });

  it("sends requests outside the app server straight through", () => {
    vi.useFakeTimers();
    const { fetch } = deferredFetch();
    const scheduled = createFirstLoadRequestScheduler({
      fetch,
      pageHref: () => PAGE,
    });
    for (let i = 0; i < FIRST_LOAD_MAX_IN_FLIGHT; i += 1) {
      void scheduled(`/_agent-native/page-${i}`);
    }
    void scheduled("/assets/chunk.js");
    void scheduled("https://cdn.example.test/_agent-native/x");
    void scheduled("/_agent-native/stream", {
      headers: { accept: "text/event-stream" },
    });
    void scheduled("/_agent-native/poll?since=1");
    void scheduled("/_agent-native/events?live=1");
    void scheduled("/_agent-native/agent-chat/runs/latest");

    expect(fetch).toHaveBeenCalledTimes(FIRST_LOAD_MAX_IN_FLIGHT + 6);
  });

  it("sends a keepalive write at once and counts it against the cap", async () => {
    vi.useFakeTimers();
    const { fetch, pending } = deferredFetch();
    const scheduled = createFirstLoadRequestScheduler({
      fetch,
      pageHref: () => PAGE,
    });
    for (let i = 0; i < FIRST_LOAD_MAX_IN_FLIGHT; i += 1) {
      void scheduled(`/_agent-native/page-${i}`);
    }
    void scheduled("/_agent-native/application-state/__url__", {
      method: "PUT",
      keepalive: true,
    });
    expect(fetch).toHaveBeenCalledTimes(FIRST_LOAD_MAX_IN_FLIGHT + 1);

    void scheduled("/_agent-native/next");
    nth(pending, 0).resolve(new Response("ok"));
    await flush();
    expect(fetch).toHaveBeenCalledTimes(FIRST_LOAD_MAX_IN_FLIGHT + 1);
    nth(pending, 1).resolve(new Response("ok"));
    await flush();
    expect(fetch).toHaveBeenCalledTimes(FIRST_LOAD_MAX_IN_FLIGHT + 2);
  });

  it("frees the slot of a request that stays open", async () => {
    vi.useFakeTimers();
    const { fetch } = deferredFetch();
    const scheduled = createFirstLoadRequestScheduler({
      fetch,
      pageHref: () => PAGE,
    });
    for (let i = 0; i <= FIRST_LOAD_MAX_IN_FLIGHT; i += 1) {
      void scheduled(`/_agent-native/page-${i}`);
    }
    expect(fetch).toHaveBeenCalledTimes(FIRST_LOAD_MAX_IN_FLIGHT);

    vi.advanceTimersByTime(FIRST_LOAD_SLOT_RELEASE_MS);
    await flush();
    expect(fetch).toHaveBeenCalledTimes(FIRST_LOAD_MAX_IN_FLIGHT + 1);
  });

  it("rejects a queued request whose signal aborts, without sending it", async () => {
    vi.useFakeTimers();
    const { fetch } = deferredFetch();
    const scheduled = createFirstLoadRequestScheduler({
      fetch,
      pageHref: () => PAGE,
    });
    for (let i = 0; i < FIRST_LOAD_MAX_IN_FLIGHT; i += 1) {
      void scheduled(`/_agent-native/page-${i}`);
    }
    const controller = new AbortController();
    const queued = scheduled("/_agent-native/queued", {
      signal: controller.signal,
    });
    controller.abort();

    await expect(queued).rejects.toMatchObject({ name: "AbortError" });
    vi.advanceTimersByTime(FIRST_LOAD_SLOT_RELEASE_MS);
    await flush();
    expect(fetch).toHaveBeenCalledTimes(FIRST_LOAD_MAX_IN_FLIGHT);
  });

  it("steps aside once the page has gone quiet", async () => {
    vi.useFakeTimers();
    const { fetch, pending } = deferredFetch();
    const scheduled = createFirstLoadRequestScheduler({
      fetch,
      pageHref: () => PAGE,
    });
    void scheduled("/_agent-native/first");
    nth(pending, 0).resolve(new Response("ok"));
    await flush();
    vi.advanceTimersByTime(FIRST_LOAD_QUIET_MS);

    for (let i = 0; i < FIRST_LOAD_MAX_IN_FLIGHT * 2; i += 1) {
      void scheduled(`/_agent-native/later-${i}`);
    }
    expect(fetch).toHaveBeenCalledTimes(1 + FIRST_LOAD_MAX_IN_FLIGHT * 2);
  });

  it("does not close before the page sends anything", () => {
    vi.useFakeTimers();
    const { fetch } = deferredFetch();
    const scheduled = createFirstLoadRequestScheduler({
      fetch,
      pageHref: () => PAGE,
    });
    vi.advanceTimersByTime(FIRST_LOAD_QUIET_MS * 2);

    for (let i = 0; i <= FIRST_LOAD_MAX_IN_FLIGHT; i += 1) {
      void scheduled(`/_agent-native/page-${i}`);
    }
    expect(fetch).toHaveBeenCalledTimes(FIRST_LOAD_MAX_IN_FLIGHT);
  });

  it("releases everything queued when the window ends", async () => {
    vi.useFakeTimers();
    const { fetch } = deferredFetch();
    const scheduled = createFirstLoadRequestScheduler({
      fetch,
      pageHref: () => PAGE,
    });
    for (let i = 0; i < FIRST_LOAD_MAX_IN_FLIGHT + 3; i += 1) {
      void scheduled(`/_agent-native/page-${i}`, {
        priority: i % 2 === 0 ? "low" : "auto",
      });
    }
    vi.advanceTimersByTime(FIRST_LOAD_MAX_WINDOW_MS);
    await flush();
    expect(fetch).toHaveBeenCalledTimes(FIRST_LOAD_MAX_IN_FLIGHT + 3);
  });
});
