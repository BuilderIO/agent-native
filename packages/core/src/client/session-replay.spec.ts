import { gunzipSync } from "node:zlib";

import { afterEach, describe, expect, it, vi } from "vitest";

import {
  SESSION_REPLAY_IFRAME_ATTRIBUTE,
  SESSION_REPLAY_IFRAME_PROBE,
  SESSION_REPLAY_IFRAME_START,
  SESSION_REPLAY_IFRAME_STOP,
} from "../session-replay-iframe-protocol.js";
import { SESSION_REPLAY_BLOCK_ATTRIBUTE } from "./session-replay-privacy.js";

const recordMock = vi.hoisted(() => vi.fn());
const sentryMock = vi.hoisted(() => ({
  init: vi.fn(),
  setTag: vi.fn(),
  setUser: vi.fn(),
}));
const amplitudeMock = vi.hoisted(() => ({
  init: vi.fn(),
  track: vi.fn(),
}));

vi.mock("@rrweb/record", () => ({ record: recordMock }));
vi.mock("@sentry/browser", () => sentryMock);
vi.mock("@amplitude/analytics-browser", () => amplitudeMock);

const replayStateKey = Symbol.for("agent-native.client.sessionReplay");
const pageviewStateKey = Symbol.for("agent-native.client.pageviewTracking");

async function tick() {
  await Promise.resolve();
  await Promise.resolve();
  await new Promise((resolve) => setTimeout(resolve, 0));
}

function deferred<T>() {
  let resolve!: (value: T | PromiseLike<T>) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

async function waitForAssertion(assertion: () => void): Promise<void> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 50; attempt += 1) {
    try {
      assertion();
      return;
    } catch (error) {
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
  }
  throw lastError;
}

function headerValue(
  headers: RequestInit["headers"],
  name: string,
): string | undefined {
  if (headers instanceof Headers) return headers.get(name) ?? undefined;
  if (Array.isArray(headers)) {
    const match = headers.find(([key]) => key.toLowerCase() === name);
    return match?.[1];
  }
  const lowerName = name.toLowerCase();
  return Object.entries(headers ?? {}).find(
    ([key]) => key.toLowerCase() === lowerName,
  )?.[1] as string | undefined;
}

async function requestBodyBuffer(body: RequestInit["body"]): Promise<Buffer> {
  if (typeof body === "string") return Buffer.from(body, "utf8");
  if (body instanceof Blob) return Buffer.from(await body.arrayBuffer());
  if (body instanceof ArrayBuffer) return Buffer.from(body);
  if (ArrayBuffer.isView(body)) {
    return Buffer.from(body.buffer, body.byteOffset, body.byteLength);
  }
  return Buffer.from(String(body ?? ""), "utf8");
}

async function parseReplayUpload(init: RequestInit): Promise<any> {
  let bytes = await requestBodyBuffer(init.body);
  if (headerValue(init.headers, "content-encoding") === "gzip") {
    bytes = gunzipSync(bytes);
  }
  return JSON.parse(bytes.toString("utf8"));
}

const REPLAY_BROADCAST_CHANNEL_NAME = "agent-native-session-replay";

function createFakeBroadcastChannelClass() {
  const registry = new Map<string, Set<InstanceType<typeof FakeChannel>>>();
  class FakeChannel {
    name: string;
    onmessage: ((event: { data: unknown }) => void) | null = null;
    closed = false;
    constructor(name: string) {
      this.name = name;
      const peers = registry.get(name) ?? new Set();
      peers.add(this);
      registry.set(name, peers);
    }
    postMessage(data: unknown) {
      if (this.closed) return;
      for (const peer of registry.get(this.name) ?? []) {
        if (peer === this || peer.closed) continue;
        queueMicrotask(() => peer.onmessage?.({ data }));
      }
    }
    close() {
      this.closed = true;
      registry.get(this.name)?.delete(this);
    }
  }
  return FakeChannel;
}

function setLocation(
  location: {
    href: string;
    origin: string;
    hostname: string;
    pathname: string;
    search: string;
    hash: string;
  },
  next: string,
) {
  const url = new URL(next, location.href);
  location.href = url.href;
  location.origin = url.origin;
  location.hostname = url.hostname;
  location.pathname = url.pathname;
  location.search = url.search;
  location.hash = url.hash;
}

function installBrowser(
  url = "https://app.agent-native.com/inbox",
  session: Record<string, unknown> = { error: "not authenticated" },
) {
  const parsed = new URL(url);
  const localStorageMap = new Map<string, string>();
  const sessionStorageMap = new Map<string, string>();
  const location = {
    href: parsed.href,
    origin: parsed.origin,
    hostname: parsed.hostname,
    pathname: parsed.pathname,
    search: parsed.search,
    hash: parsed.hash,
  };
  const windowListeners = new Map<string, Set<(event?: unknown) => void>>();
  const documentListeners = new Map<string, Set<() => void>>();
  const addWindowListener = (
    event: string,
    listener: (event?: unknown) => void,
  ) => {
    const set = windowListeners.get(event) ?? new Set();
    set.add(listener);
    windowListeners.set(event, set);
  };
  const removeWindowListener = (
    event: string,
    listener: (event?: unknown) => void,
  ) => {
    windowListeners.get(event)?.delete(listener);
  };
  const addDocumentListener = (event: string, listener: () => void) => {
    const set = documentListeners.get(event) ?? new Set();
    set.add(listener);
    documentListeners.set(event, set);
  };
  const removeDocumentListener = (event: string, listener: () => void) => {
    documentListeners.get(event)?.delete(listener);
  };
  const history = {
    pushState: vi.fn((_state: unknown, _title: string, next?: string | URL) => {
      if (next !== undefined) setLocation(location, String(next));
    }),
    replaceState: vi.fn(
      (_state: unknown, _title: string, next?: string | URL) => {
        if (next !== undefined) setLocation(location, String(next));
      },
    ),
  };
  const localStorage = {
    getItem: vi.fn((key: string) => localStorageMap.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => {
      localStorageMap.set(key, value);
    }),
    removeItem: vi.fn((key: string) => {
      localStorageMap.delete(key);
    }),
  };
  const sessionStorage = {
    getItem: vi.fn((key: string) => sessionStorageMap.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => {
      sessionStorageMap.set(key, value);
    }),
    removeItem: vi.fn((key: string) => {
      sessionStorageMap.delete(key);
    }),
  };
  const windowStub: Record<string, unknown> = {
    location,
    history,
    localStorage,
    sessionStorage,
    gtag: vi.fn(),
    addEventListener: vi.fn(addWindowListener),
    removeEventListener: vi.fn(removeWindowListener),
    setInterval,
    clearInterval,
    setTimeout,
    clearTimeout,
  };
  windowStub.parent = windowStub;
  vi.stubGlobal("window", windowStub);
  vi.stubGlobal("document", {
    referrer: "",
    title: "Inbox",
    get baseURI() {
      return location.href;
    },
    visibilityState: "visible",
    addEventListener: vi.fn(addDocumentListener),
    removeEventListener: vi.fn(removeDocumentListener),
    cookie: "",
  });
  vi.stubGlobal("navigator", { sendBeacon: vi.fn(() => false) });
  let idCounter = 0;
  vi.stubGlobal("crypto", {
    randomUUID: vi.fn(() => `00000000-0000-4000-8000-${++idCounter}`),
  });
  vi.stubGlobal("BroadcastChannel", undefined);
  const fetchMock = vi.fn(async (input: unknown) => {
    if (String(input).includes("/_agent-native/auth/session")) {
      return new Response(JSON.stringify(session), {
        headers: { "Content-Type": "application/json" },
      });
    }
    return new Response("{}");
  });
  vi.stubGlobal("fetch", fetchMock);
  return {
    fetchMock,
    history,
    location,
    storage: sessionStorageMap,
    localStorage: localStorageMap,
    windowStub,
    fireWindowEvent(event: string, payload?: unknown) {
      for (const listener of windowListeners.get(event) ?? []) {
        listener(payload);
      }
    },
  };
}

/** Custom events a test's own calls made; every recording also opens with its route. */
function customEventsExceptRoute(addCustomEvent: {
  mock: { calls: unknown[][] };
}) {
  return addCustomEvent.mock.calls.filter(
    ([tag]) => tag !== "agent-native.navigation",
  );
}

async function freshSessionReplay() {
  vi.resetModules();
  return import("./session-replay.js");
}

function mockMissingReplayRecorder() {
  vi.doMock("../shared/optional-peer.js", async (importOriginal) => {
    const optionalPeer =
      await importOriginal<typeof import("../shared/optional-peer.js")>();
    return {
      ...optionalPeer,
      loadOptionalPeer: async (packageName: string) => {
        throw new optionalPeer.OptionalPeerDependencyError(packageName);
      },
    };
  });
}

describe("session replay", () => {
  afterEach(() => {
    vi.doUnmock("../shared/optional-peer.js");
    vi.resetModules();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    delete (globalThis as any)[replayStateKey];
    delete (globalThis as any)[pageviewStateKey];
    recordMock.mockReset();
    delete (recordMock as typeof recordMock & { addCustomEvent?: unknown })
      .addCustomEvent;
    delete (recordMock as typeof recordMock & { takeFullSnapshot?: unknown })
      .takeFullSnapshot;
    sentryMock.init.mockReset();
    sentryMock.setTag.mockReset();
    sentryMock.setUser.mockReset();
    amplitudeMock.init.mockReset();
    amplitudeMock.track.mockReset();
  });

  it("does not import or start rrweb from configureTracking without replay config or an analytics key", async () => {
    installBrowser();
    const { configureTracking } = await import("./analytics.js");

    configureTracking({});
    await tick();

    expect(recordMock).not.toHaveBeenCalled();
  });

  it("returns import-failed and install guidance when the rrweb peer is missing", async () => {
    installBrowser();
    mockMissingReplayRecorder();
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const { startSessionReplay } = await freshSessionReplay();

    const result = await startSessionReplay({ publicKey: "anpk_test" });

    expect(result).toMatchObject({
      started: false,
      reason: "import-failed",
      sampled: true,
    });
    expect(consoleError).toHaveBeenCalledWith(
      "[agent-native] Session replay cannot start:",
      expect.stringContaining("pnpm add @rrweb/record"),
    );
  });

  it("logs install guidance when configured replay auto-start lacks the rrweb peer", async () => {
    installBrowser();
    mockMissingReplayRecorder();
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    vi.resetModules();
    const { configureTracking } = await import("./analytics.js");

    configureTracking({
      publicKey: "anpk_test",
      sessionReplay: { requireSignedInUser: false },
      pageviewTracking: false,
      llmConnectionStatus: false,
      authSessionRefresh: false,
    });

    await waitForAssertion(() =>
      expect(consoleError).toHaveBeenCalledWith(
        "[agent-native] Session replay cannot start:",
        expect.stringContaining("pnpm add @rrweb/record"),
      ),
    );
  });

  it("adds content-free agent-chat correlation markers to active replay", async () => {
    installBrowser("https://analytics.agent-native.com/ask");
    const addCustomEvent = vi.fn();
    (
      recordMock as typeof recordMock & {
        addCustomEvent: typeof addCustomEvent;
      }
    ).addCustomEvent = addCustomEvent;
    recordMock.mockReturnValue(vi.fn());
    const {
      emitSessionReplayAgentChatEvent,
      startSessionReplay,
      SESSION_REPLAY_AGENT_CHAT_EVENT_TAG,
    } = await freshSessionReplay();

    await startSessionReplay({
      publicKey: "anpk_test",
      endpoint: "https://analytics.example.test/session-replay",
    });
    emitSessionReplayAgentChatEvent({
      phase: "run-observed",
      surface: "sidebar",
      threadId: "thread-1",
      runId: "run-1",
      tabId: "tab-1",
    });

    expect(customEventsExceptRoute(addCustomEvent)).toHaveLength(1);
    expect(addCustomEvent).toHaveBeenCalledWith(
      SESSION_REPLAY_AGENT_CHAT_EVENT_TAG,
      {
        phase: "run-observed",
        surface: "sidebar",
        threadId: "thread-1",
        runId: "run-1",
        tabId: "tab-1",
      },
    );
  });

  it("marks each in-app route change once, without its query string", async () => {
    const { history } = installBrowser(
      "https://app.agent-native.com/inbox?secret=1",
    );
    const addCustomEvent = vi.fn();
    (
      recordMock as typeof recordMock & {
        addCustomEvent: typeof addCustomEvent;
      }
    ).addCustomEvent = addCustomEvent;
    recordMock.mockReturnValue(vi.fn());
    const { startSessionReplay, SESSION_REPLAY_NAVIGATION_EVENT_TAG } =
      await freshSessionReplay();

    await startSessionReplay({
      publicKey: "anpk_test",
      endpoint: "https://analytics.example.test/session-replay",
    });
    for (const next of [
      "/inbox?secret=2",
      "/deck/1?secret=3",
      "/deck/1?secret=4",
    ]) {
      (window.history as unknown as typeof history).pushState({}, "", next);
      await Promise.resolve();
    }

    expect(addCustomEvent.mock.calls).toEqual([
      [SESSION_REPLAY_NAVIGATION_EVENT_TAG, { path: "/inbox" }],
      [SESSION_REPLAY_NAVIGATION_EVENT_TAG, { path: "/deck/1" }],
    ]);
  });

  it("marks a failed agent run with its code, never its message", async () => {
    const { fireWindowEvent } = installBrowser(
      "https://analytics.agent-native.com/ask",
    );
    const addCustomEvent = vi.fn();
    (
      recordMock as typeof recordMock & {
        addCustomEvent: typeof addCustomEvent;
      }
    ).addCustomEvent = addCustomEvent;
    recordMock.mockReturnValue(vi.fn());
    const { startSessionReplay, SESSION_REPLAY_AGENT_CHAT_EVENT_TAG } =
      await freshSessionReplay();

    await startSessionReplay({
      publicKey: "anpk_test",
      endpoint: "https://analytics.example.test/session-replay",
    });
    fireWindowEvent("agent-chat:run-error", {
      detail: {
        message: "A private prompt failed",
        details: "stack with private data",
        errorCode: "provider_rejected",
        recoverable: true,
        runId: "run-1",
        tabId: "tab-1",
      },
    });

    expect(customEventsExceptRoute(addCustomEvent)).toEqual([
      [
        SESSION_REPLAY_AGENT_CHAT_EVENT_TAG,
        {
          phase: "run-failed",
          surface: "app",
          runId: "run-1",
          tabId: "tab-1",
          errorCode: "provider_rejected",
          recoverable: true,
        },
      ],
    ]);
  });

  it("marks tracked app events on the replay with only their name", async () => {
    installBrowser("https://clips.agent-native.com/library");
    const addCustomEvent = vi.fn();
    (
      recordMock as typeof recordMock & {
        addCustomEvent: typeof addCustomEvent;
      }
    ).addCustomEvent = addCustomEvent;
    recordMock.mockReturnValue(vi.fn());
    const {
      emitSessionReplayAnalyticsEvent,
      startSessionReplay,
      SESSION_REPLAY_ANALYTICS_EVENT_TAG,
    } = await freshSessionReplay();

    emitSessionReplayAnalyticsEvent("before_start");
    await startSessionReplay({
      publicKey: "anpk_test",
      endpoint: "https://analytics.example.test/session-replay",
    });
    emitSessionReplayAnalyticsEvent("  recording_started  ");
    emitSessionReplayAnalyticsEvent("   ");
    emitSessionReplayAnalyticsEvent("x".repeat(300));

    expect(customEventsExceptRoute(addCustomEvent)).toEqual([
      [SESSION_REPLAY_ANALYTICS_EVENT_TAG, { name: "recording_started" }],
      [SESSION_REPLAY_ANALYTICS_EVENT_TAG, { name: "x".repeat(120) }],
    ]);
  });

  it("marks page-view Web Vitals on the replay, leaving out unmeasured metrics", async () => {
    installBrowser("https://clips.agent-native.com/library");
    const addCustomEvent = vi.fn();
    (
      recordMock as typeof recordMock & {
        addCustomEvent: typeof addCustomEvent;
      }
    ).addCustomEvent = addCustomEvent;
    recordMock.mockReturnValue(vi.fn());
    const {
      emitSessionReplayWebVitals,
      startSessionReplay,
      SESSION_REPLAY_VITALS_EVENT_TAG,
    } = await freshSessionReplay();

    await startSessionReplay({
      publicKey: "anpk_test",
      endpoint: "https://analytics.example.test/session-replay",
    });
    emitSessionReplayWebVitals({
      route: "/r/:id",
      navigationType: "load",
      ttfbMs: 120,
      lcpMs: 2_600,
      inpMs: undefined,
      cls: Number.NaN,
    });

    expect(addCustomEvent).toHaveBeenCalledWith(
      SESSION_REPLAY_VITALS_EVENT_TAG,
      { route: "/r/:id", navigationType: "load", ttfbMs: 120, lcpMs: 2_600 },
    );
  });

  it("marks a slow request on the replay with only its operational fields", async () => {
    installBrowser("https://clips.agent-native.com/library");
    const addCustomEvent = vi.fn();
    (
      recordMock as typeof recordMock & {
        addCustomEvent: typeof addCustomEvent;
      }
    ).addCustomEvent = addCustomEvent;
    recordMock.mockReturnValue(vi.fn());
    const {
      emitSessionReplaySlowRequest,
      startSessionReplay,
      SESSION_REPLAY_SLOW_REQUEST_EVENT_TAG,
    } = await freshSessionReplay();

    await startSessionReplay({
      publicKey: "anpk_test",
      endpoint: "https://analytics.example.test/session-replay",
    });
    emitSessionReplaySlowRequest({
      action: "save-clip",
      method: "POST",
      duration_ms: 1_307,
      status_code: 500,
      outcome: "error",
      title: "Quarterly plan",
    } as Parameters<typeof emitSessionReplaySlowRequest>[0]);
    emitSessionReplaySlowRequest({ action: "list-clips" });

    expect(customEventsExceptRoute(addCustomEvent)).toHaveLength(1);
    expect(addCustomEvent).toHaveBeenCalledWith(
      SESSION_REPLAY_SLOW_REQUEST_EVENT_TAG,
      {
        action: "save-clip",
        method: "POST",
        duration_ms: 1_307,
        status_code: 500,
        outcome: "error",
        page_hidden: false,
      },
    );
  });

  it("caps app event markers per replay, across restarts and reloads", async () => {
    const { storage, fetchMock } = installBrowser(
      "https://clips.agent-native.com/library",
    );
    const addCustomEvent = vi.fn();
    (
      recordMock as typeof recordMock & {
        addCustomEvent: typeof addCustomEvent;
      }
    ).addCustomEvent = addCustomEvent;
    const recordOptions: any[] = [];
    recordMock.mockImplementation((options) => {
      recordOptions.push(options);
      return vi.fn();
    });
    const {
      emitSessionReplayAnalyticsEvent,
      startSessionReplay,
      stopSessionReplay,
    } = await freshSessionReplay();
    const options = {
      publicKey: "anpk_test",
      endpoint: "https://analytics.example.test/session-replay",
      maxEventsPerBatch: 1,
      flushIntervalMs: 100_000,
    };

    await startSessionReplay(options);
    for (let index = 0; index < 1_005; index += 1) {
      emitSessionReplayAnalyticsEvent("clip_viewed");
    }
    expect(customEventsExceptRoute(addCustomEvent)).toHaveLength(1_000);
    // An upload rewrites the stored replay session; the count must survive it.
    recordOptions[0].emit({ type: 3, data: { href: "/library" } });
    await waitForAssertion(() => expect(fetchMock).toHaveBeenCalledTimes(1));

    await stopSessionReplay();
    await startSessionReplay(options);
    emitSessionReplayAnalyticsEvent("clip_viewed");
    expect(customEventsExceptRoute(addCustomEvent)).toHaveLength(1_000);

    await stopSessionReplay();
    delete (globalThis as any)[replayStateKey];
    const reloaded = await freshSessionReplay();
    await reloaded.startSessionReplay(options);
    reloaded.emitSessionReplayAnalyticsEvent("clip_viewed");
    expect(customEventsExceptRoute(addCustomEvent)).toHaveLength(1_000);

    await reloaded.stopSessionReplay();
    storage.delete("agent-native.session_replay_id");
    await reloaded.startSessionReplay(options);
    reloaded.emitSessionReplayAnalyticsEvent("clip_viewed");
    expect(customEventsExceptRoute(addCustomEvent)).toHaveLength(1_001);
  });

  it("keeps numeric agent-chat marker metadata usable", async () => {
    installBrowser("https://analytics.agent-native.com/ask");
    const addCustomEvent = vi.fn();
    (
      recordMock as typeof recordMock & {
        addCustomEvent: typeof addCustomEvent;
      }
    ).addCustomEvent = addCustomEvent;
    recordMock.mockReturnValue(vi.fn());
    const {
      emitSessionReplayAgentChatEvent,
      startSessionReplay,
      SESSION_REPLAY_AGENT_CHAT_EVENT_TAG,
    } = await freshSessionReplay();

    await startSessionReplay({
      publicKey: "anpk_test",
      endpoint: "https://analytics.example.test/session-replay",
    });
    emitSessionReplayAgentChatEvent({
      phase: "run-stopped",
      surface: 7,
      threadId: 42,
      runId: 0,
      tabId: 9,
    });

    expect(addCustomEvent).toHaveBeenCalledWith(
      SESSION_REPLAY_AGENT_CHAT_EVENT_TAG,
      {
        phase: "run-stopped",
        surface: "7",
        threadId: "42",
        runId: "0",
        tabId: "9",
      },
    );
  });

  it("starts signed-in replay by default when first-party analytics is configured", async () => {
    const { fetchMock } = installBrowser("https://app.agent-native.com/inbox", {
      email: "dev@example.com",
      userId: "auth-user-1",
      name: "Dev User",
      orgId: "org_123",
    });
    vi.stubEnv("VITE_AGENT_NATIVE_ANALYTICS_PUBLIC_KEY", "anpk_test");
    let recordOptions: any;
    recordMock.mockImplementation((options) => {
      recordOptions = options;
      return vi.fn();
    });
    vi.resetModules();
    const { configureTracking, stopSessionReplay } =
      await import("./analytics.js");

    configureTracking({});
    await waitForAssertion(() => expect(recordOptions).toBeDefined());

    recordOptions.emit({ type: 3, data: { href: "/inbox" } });
    await stopSessionReplay();
    await waitForAssertion(() =>
      expect(
        fetchMock.mock.calls.some(([url]) =>
          String(url).includes("/api/analytics/replay"),
        ),
      ).toBe(true),
    );

    const replayCalls = fetchMock.mock.calls.filter(([url]) =>
      String(url).includes("/api/analytics/replay"),
    );
    expect(replayCalls).toHaveLength(1);
    expect(replayCalls[0][0]).toBe(
      "https://analytics.agent-native.com/api/analytics/replay",
    );
    const body = await parseReplayUpload(replayCalls[0][1] as RequestInit);
    expect(body).toMatchObject({
      publicKey: "anpk_test",
      userId: "dev@example.com",
      userEmail: "dev@example.com",
      properties: {
        userId: "dev@example.com",
        userEmail: "dev@example.com",
        userName: "Dev User",
        orgId: "org_123",
      },
    });
  });

  it("uploads a beta app's replay to beta Analytics", async () => {
    const { fetchMock } = installBrowser(
      "https://beta.clips.agent-native.com/library",
      { email: "dev@example.com", userId: "auth-user-1" },
    );
    vi.stubEnv("VITE_AGENT_NATIVE_ANALYTICS_PUBLIC_KEY", "anpk_test");
    let recordOptions: any;
    recordMock.mockImplementation((options) => {
      recordOptions = options;
      return vi.fn();
    });
    vi.resetModules();
    const { configureTracking, stopSessionReplay } =
      await import("./analytics.js");

    configureTracking({});
    await waitForAssertion(() => expect(recordOptions).toBeDefined());

    recordOptions.emit({ type: 3, data: { href: "/library" } });
    await stopSessionReplay();
    await waitForAssertion(() =>
      expect(
        fetchMock.mock.calls.some(([url]) =>
          String(url).includes("/api/analytics/replay"),
        ),
      ).toBe(true),
    );

    const replayCalls = fetchMock.mock.calls.filter(([url]) =>
      String(url).includes("/api/analytics/replay"),
    );
    expect(replayCalls[0][0]).toBe(
      "https://beta.analytics.agent-native.com/api/analytics/replay",
    );
  });

  it("reports the replay id once after rrweb starts, including active calls", async () => {
    installBrowser();
    recordMock.mockReturnValue(vi.fn());
    const onRecordingStarted = vi.fn();
    const { startSessionReplay } = await freshSessionReplay();

    const first = await startSessionReplay({
      publicKey: "anpk_test",
      onRecordingStarted,
    });
    const alreadyActive = await startSessionReplay({
      publicKey: "anpk_test",
      onRecordingStarted,
    });

    expect(first.started).toBe(true);
    expect(first.replayId).toBeDefined();
    expect(alreadyActive.reason).toBe("already-active");
    expect(recordMock).toHaveBeenCalledOnce();
    expect(onRecordingStarted).toHaveBeenCalledOnce();
    expect(onRecordingStarted).toHaveBeenCalledWith(first.replayId);
  });

  it("does not report a start when rrweb fails", async () => {
    installBrowser();
    recordMock.mockReturnValue(undefined);
    const onRecordingStarted = vi.fn();
    const { startSessionReplay } = await freshSessionReplay();

    const result = await startSessionReplay({
      publicKey: "anpk_test",
      onRecordingStarted,
    });

    expect(result).toMatchObject({ started: false, reason: "record-failed" });
    expect(onRecordingStarted).not.toHaveBeenCalled();
  });

  it("times out a hung replay upload and releases the flush lock", async () => {
    vi.useFakeTimers();
    try {
      const { fetchMock } = installBrowser(
        "https://app.agent-native.com/inbox",
      );
      let recordOptions: any;
      recordMock.mockImplementation((options) => {
        recordOptions = options;
        return vi.fn();
      });
      const replay = await freshSessionReplay();

      const result = await replay.startSessionReplay({
        publicKey: "anpk_test",
        endpoint: "https://analytics.example.test/session-replay",
        maxEventsPerBatch: 1,
        flushIntervalMs: 100_000,
      });
      expect(result.started).toBe(true);

      fetchMock.mockImplementation((_input, init) => {
        const signal = (init as RequestInit | undefined)?.signal;
        return new Promise<Response>((_resolve, reject) => {
          signal?.addEventListener(
            "abort",
            () => reject(new Error("replay upload aborted")),
            { once: true },
          );
        });
      });

      recordOptions.emit({ type: 3, data: { href: "/inbox" } });
      await vi.advanceTimersByTimeAsync(0);

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const firstInit = fetchMock.mock.calls[0]?.[1] as RequestInit;
      expect(firstInit.signal).toBeInstanceOf(AbortSignal);
      expect(firstInit.signal?.aborted).toBe(false);

      await vi.advanceTimersByTimeAsync(15_000);
      expect(firstInit.signal?.aborted).toBe(true);
      await vi.advanceTimersByTimeAsync(0);
      expect(recordMock).toHaveBeenCalledTimes(2);

      fetchMock.mockResolvedValue(new Response("{}"));
      await replay.flushSessionReplay("manual");
      expect(fetchMock).toHaveBeenCalledTimes(1);

      recordOptions.emit({ type: 2, data: { href: "/restarted" } });
      await vi.advanceTimersByTimeAsync(0);
      expect(fetchMock).toHaveBeenCalledTimes(2);

      const bodies = await Promise.all(
        fetchMock.mock.calls.map(([, init]) =>
          parseReplayUpload(init as RequestInit),
        ),
      );
      expect(bodies[1].replayId).not.toBe(bodies[0].replayId);
      expect(bodies[1].sequence).toBe(0);

      await replay.stopSessionReplay();
    } finally {
      vi.useRealTimers();
    }
  });

  it("clears the upload timeout when fetch throws synchronously", async () => {
    vi.useFakeTimers();
    try {
      const { fetchMock } = installBrowser(
        "https://app.agent-native.com/inbox",
      );
      let recordOptions: any;
      recordMock.mockImplementation((options) => {
        recordOptions = options;
        return vi.fn();
      });
      const replay = await freshSessionReplay();

      await replay.startSessionReplay({
        publicKey: "anpk_test",
        endpoint: "https://analytics.example.test/session-replay",
        maxEventsPerBatch: 1,
        flushIntervalMs: 100_000,
      });
      const recorderTimers = vi.getTimerCount();
      fetchMock.mockImplementation(() => {
        throw new TypeError("invalid replay request");
      });

      recordOptions.emit({ type: 3, data: { href: "/sync-fetch-error" } });
      await vi.advanceTimersByTimeAsync(0);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(vi.getTimerCount()).toBe(recorderTimers);

      await vi.advanceTimersByTimeAsync(15_000);
      expect(vi.getTimerCount()).toBe(recorderTimers);

      fetchMock.mockResolvedValue(new Response("{}"));
      await replay.stopSessionReplay();
    } finally {
      vi.useRealTimers();
    }
  });

  it("still times out a hung upload when AbortController is unavailable", async () => {
    vi.useFakeTimers();
    try {
      const { fetchMock } = installBrowser(
        "https://app.agent-native.com/inbox",
      );
      vi.stubGlobal("AbortController", undefined);
      let recordOptions: any;
      let firstStopRecorder: ReturnType<typeof vi.fn> | undefined;
      recordMock.mockImplementation((options) => {
        recordOptions = options;
        const stopRecorder = vi.fn();
        firstStopRecorder ??= stopRecorder;
        return stopRecorder;
      });
      const replay = await freshSessionReplay();

      const result = await replay.startSessionReplay({
        publicKey: "anpk_test",
        endpoint: "https://analytics.example.test/session-replay",
        maxEventsPerBatch: 1,
        flushIntervalMs: 100_000,
      });
      expect(result.started).toBe(true);

      let resolveUpload!: (response: Response) => void;
      fetchMock.mockImplementation(
        () =>
          new Promise<Response>((resolve) => {
            resolveUpload = resolve;
          }),
      );
      recordOptions.emit({ type: 3, data: { href: "/inbox" } });
      await vi.advanceTimersByTimeAsync(0);

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const firstInit = fetchMock.mock.calls[0]?.[1] as RequestInit;
      expect(firstInit.signal).toBeUndefined();

      await vi.advanceTimersByTimeAsync(15_000);

      fetchMock.mockResolvedValue(new Response("{}"));
      const blockedFlush = replay.flushSessionReplay("manual");
      await vi.advanceTimersByTimeAsync(0);
      expect(fetchMock).toHaveBeenCalledTimes(1);

      let teardownStart: Promise<unknown> | undefined;
      firstStopRecorder?.mockImplementation(() => {
        teardownStart = replay.startSessionReplay({
          publicKey: "anpk_test",
          endpoint: "https://analytics.example.test/restarted-replay",
          maxEventsPerBatch: 1,
          flushIntervalMs: 100_000,
        });
      });

      resolveUpload(new Response("{}"));
      await vi.advanceTimersByTimeAsync(0);
      await blockedFlush;
      expect(teardownStart).toBeDefined();
      await teardownStart;
      expect(recordMock).toHaveBeenCalledTimes(2);
      recordOptions.emit({ type: 2, data: { href: "/reanchored" } });
      await vi.advanceTimersByTimeAsync(0);
      expect(fetchMock).toHaveBeenCalledTimes(2);

      const bodies = await Promise.all(
        fetchMock.mock.calls.map(([, init]) =>
          parseReplayUpload(init as RequestInit),
        ),
      );
      expect(bodies[1].replayId).not.toBe(bodies[0].replayId);
      expect(bodies[1].sequence).toBe(0);
      expect(fetchMock.mock.calls[1]?.[0]).toBe(
        "https://analytics.example.test/restarted-replay",
      );
      expect(bodies[1].events).toHaveLength(1);
      expect(bodies[1].events[0].type).toBe(2);

      await replay.stopSessionReplay();
    } finally {
      vi.useRealTimers();
    }
  });

  it("does not make teardown wait for an uncancelable replay upload", async () => {
    vi.useFakeTimers();
    try {
      const { fetchMock } = installBrowser(
        "https://app.agent-native.com/inbox",
      );
      vi.stubGlobal("AbortController", undefined);
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      let recordOptions: any;
      recordMock.mockImplementation((options) => {
        recordOptions = options;
        return vi.fn();
      });
      const replay = await freshSessionReplay();

      await replay.startSessionReplay({
        publicKey: "anpk_test",
        endpoint: "https://analytics.example.test/session-replay",
        maxEventsPerBatch: 1,
        flushIntervalMs: 100_000,
      });

      let resolveUpload!: (response: Response) => void;
      fetchMock.mockImplementation(
        () =>
          new Promise<Response>((resolve) => {
            resolveUpload = resolve;
          }),
      );
      recordOptions.emit({ type: 3, data: { href: "/teardown" } });
      await vi.advanceTimersByTimeAsync(0);
      await vi.advanceTimersByTimeAsync(15_000);

      await replay.stopSessionReplay("manual");
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(warn).toHaveBeenCalledWith(
        "[session-replay] upload timed out; waiting for it to settle before restarting",
      );

      resolveUpload(new Response("{}"));
      await vi.advanceTimersByTimeAsync(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it("does not restart when explicitly stopped during timeout recovery teardown", async () => {
    vi.useFakeTimers();
    try {
      const { fetchMock } = installBrowser(
        "https://app.agent-native.com/inbox",
      );
      vi.stubGlobal("AbortController", undefined);
      let recordOptions: any;
      let firstStopRecorder: ReturnType<typeof vi.fn> | undefined;
      let explicitStop: Promise<void> | undefined;
      recordMock.mockImplementation((options) => {
        recordOptions = options;
        const stopRecorder = vi.fn();
        firstStopRecorder ??= stopRecorder;
        return stopRecorder;
      });
      const replay = await freshSessionReplay();

      await replay.startSessionReplay({
        publicKey: "anpk_test",
        endpoint: "https://analytics.example.test/session-replay",
        maxEventsPerBatch: 1,
        flushIntervalMs: 100_000,
      });

      let resolveUpload!: (response: Response) => void;
      fetchMock.mockImplementation(
        () =>
          new Promise<Response>((resolve) => {
            resolveUpload = resolve;
          }),
      );
      recordOptions.emit({ type: 3, data: { href: "/stop-race" } });
      await vi.advanceTimersByTimeAsync(0);
      await vi.advanceTimersByTimeAsync(15_000);

      firstStopRecorder?.mockImplementation(() => {
        explicitStop = replay.stopSessionReplay("manual");
      });
      resolveUpload(new Response("{}"));
      await vi.advanceTimersByTimeAsync(0);
      await explicitStop;

      expect(recordMock).toHaveBeenCalledTimes(1);
      await replay.stopSessionReplay();
    } finally {
      vi.useRealTimers();
    }
  });

  it("cancels a deferred restart when explicitly stopped", async () => {
    vi.useFakeTimers();
    try {
      const { fetchMock } = installBrowser(
        "https://app.agent-native.com/inbox",
      );
      vi.stubGlobal("AbortController", undefined);
      let recordOptions: any;
      recordMock.mockImplementation((options) => {
        recordOptions = options;
        return vi.fn();
      });
      const replay = await freshSessionReplay();

      await replay.startSessionReplay({
        publicKey: "anpk_test",
        endpoint: "https://analytics.example.test/session-replay",
        maxEventsPerBatch: 1,
        flushIntervalMs: 100_000,
      });

      let resolveUpload!: (response: Response) => void;
      fetchMock.mockImplementation(
        () =>
          new Promise<Response>((resolve) => {
            resolveUpload = resolve;
          }),
      );
      recordOptions.emit({ type: 3, data: { href: "/explicit-stop" } });
      await vi.advanceTimersByTimeAsync(0);
      await vi.advanceTimersByTimeAsync(15_000);

      fetchMock.mockResolvedValue(new Response("{}"));
      const pendingRestart = await replay.startSessionReplay({
        publicKey: "anpk_test",
        endpoint: "https://analytics.example.test/should-not-restart",
        maxEventsPerBatch: 1,
        flushIntervalMs: 100_000,
      });
      expect(pendingRestart).toMatchObject({
        started: false,
        reason: "already-active",
      });

      await replay.stopSessionReplay("manual");
      resolveUpload(new Response("{}"));
      await vi.advanceTimersByTimeAsync(0);
      expect(recordMock).toHaveBeenCalledTimes(1);

      await replay.stopSessionReplay();
    } finally {
      vi.useRealTimers();
    }
  });

  it("does not restart after a pagehide upload timeout", async () => {
    vi.useFakeTimers();
    try {
      const { fetchMock } = installBrowser(
        "https://app.agent-native.com/inbox",
      );
      vi.stubGlobal("AbortController", undefined);
      let recordOptions: any;
      recordMock.mockImplementation((options) => {
        recordOptions = options;
        return vi.fn();
      });
      const replay = await freshSessionReplay();

      await replay.startSessionReplay({
        publicKey: "anpk_test",
        endpoint: "https://analytics.example.test/session-replay",
        maxEventsPerBatch: 10,
        flushIntervalMs: 100_000,
      });

      let resolveUpload!: (response: Response) => void;
      fetchMock.mockImplementation(
        () =>
          new Promise<Response>((resolve) => {
            resolveUpload = resolve;
          }),
      );
      recordOptions.emit({ type: 3, data: { href: "/pagehide" } });
      await vi.advanceTimersByTimeAsync(0);
      const flush = replay.flushSessionReplay("pagehide");
      await vi.advanceTimersByTimeAsync(15_000);
      expect(recordMock).toHaveBeenCalledTimes(1);

      resolveUpload(new Response("{}"));
      await vi.advanceTimersByTimeAsync(0);
      await flush;
      expect(recordMock).toHaveBeenCalledTimes(1);

      await replay.stopSessionReplay();
    } finally {
      vi.useRealTimers();
    }
  });

  it("does not restart after terminal pagehide coalesces behind an active upload", async () => {
    vi.useFakeTimers();
    try {
      const { fetchMock } = installBrowser(
        "https://app.agent-native.com/inbox",
      );
      vi.stubGlobal("AbortController", undefined);
      let recordOptions: any;
      recordMock.mockImplementation((options) => {
        recordOptions = options;
        return vi.fn();
      });
      const replay = await freshSessionReplay();

      await replay.startSessionReplay({
        publicKey: "anpk_test",
        endpoint: "https://analytics.example.test/session-replay",
        maxEventsPerBatch: 10,
        flushIntervalMs: 100_000,
      });

      let resolveUpload!: (response: Response) => void;
      fetchMock.mockImplementation(
        () =>
          new Promise<Response>((resolve) => {
            resolveUpload = resolve;
          }),
      );
      recordOptions.emit({ type: 3, data: { href: "/terminal-pagehide" } });
      const visibilityFlush = replay.flushSessionReplay("visibility-hidden");
      await vi.advanceTimersByTimeAsync(0);
      const terminalFlush = replay.flushSessionReplay("pagehide");
      await vi.advanceTimersByTimeAsync(15_000);

      resolveUpload(new Response("{}"));
      await vi.advanceTimersByTimeAsync(0);
      await visibilityFlush;
      await terminalFlush;

      expect(recordMock).toHaveBeenCalledTimes(1);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      await replay.stopSessionReplay();
    } finally {
      vi.useRealTimers();
    }
  });

  it("restarts after a persisted pagehide upload timeout for BFCache", async () => {
    vi.useFakeTimers();
    try {
      const { fetchMock, fireWindowEvent } = installBrowser(
        "https://app.agent-native.com/inbox",
      );
      vi.stubGlobal("AbortController", undefined);
      let recordOptions: any;
      let waiterResolved = false;
      recordMock.mockImplementation((options) => {
        recordOptions = options;
        if (recordMock.mock.calls.length > 1) {
          // A late settlement may race the pageshow recovery, but it must not
          // resolve flush callers before the fresh recorder is active.
          expect(waiterResolved).toBe(false);
        }
        return vi.fn();
      });
      const replay = await freshSessionReplay();

      await replay.startSessionReplay({
        publicKey: "anpk_test",
        endpoint: "https://analytics.example.test/session-replay",
        maxEventsPerBatch: 10,
        flushIntervalMs: 100_000,
      });

      let resolveUpload!: (response: Response) => void;
      fetchMock.mockImplementation(
        () =>
          new Promise<Response>((resolve) => {
            resolveUpload = resolve;
          }),
      );
      recordOptions.emit({ type: 3, data: { href: "/bfcache" } });
      fireWindowEvent("pagehide", { persisted: true });
      await vi.advanceTimersByTimeAsync(0);
      const pendingFlush = replay.flushSessionReplay("manual").then(() => {
        waiterResolved = true;
      });
      await vi.advanceTimersByTimeAsync(15_000);
      expect(recordMock).toHaveBeenCalledTimes(1);

      fireWindowEvent("pageshow", { persisted: true });
      resolveUpload(new Response("{}"));
      await vi.advanceTimersByTimeAsync(0);
      expect(recordMock).toHaveBeenCalledTimes(2);
      expect(waiterResolved).toBe(true);

      fetchMock.mockResolvedValue(new Response("{}"));
      recordOptions.emit({ type: 2, data: { href: "/resumed" } });
      await vi.advanceTimersByTimeAsync(0);
      expect(fetchMock).toHaveBeenCalledTimes(2);

      await pendingFlush;

      await replay.stopSessionReplay();
    } finally {
      vi.useRealTimers();
    }
  });

  it("recovers when a BFCache upload times out after pageshow", async () => {
    vi.useFakeTimers();
    try {
      const { fetchMock, fireWindowEvent } = installBrowser(
        "https://app.agent-native.com/inbox",
      );
      vi.stubGlobal("AbortController", undefined);
      let recordOptions: any;
      recordMock.mockImplementation((options) => {
        recordOptions = options;
        return vi.fn();
      });
      const replay = await freshSessionReplay();

      await replay.startSessionReplay({
        publicKey: "anpk_test",
        endpoint: "https://analytics.example.test/session-replay",
        maxEventsPerBatch: 10,
        flushIntervalMs: 100_000,
      });

      let resolveUpload!: (response: Response) => void;
      fetchMock.mockImplementation(
        () =>
          new Promise<Response>((resolve) => {
            resolveUpload = resolve;
          }),
      );
      recordOptions.emit({
        type: 3,
        data: { href: "/bfcache-before-timeout" },
      });
      fireWindowEvent("pagehide", { persisted: true });
      await vi.advanceTimersByTimeAsync(0);
      expect(fetchMock).toHaveBeenCalledTimes(1);

      fireWindowEvent("pageshow", { persisted: true });
      await vi.advanceTimersByTimeAsync(0);
      expect(recordMock).toHaveBeenCalledTimes(1);

      await vi.advanceTimersByTimeAsync(15_000);
      await vi.advanceTimersByTimeAsync(0);
      expect(recordMock).toHaveBeenCalledTimes(2);

      fetchMock.mockResolvedValue(new Response("{}"));
      recordOptions.emit({ type: 2, data: { href: "/bfcache-recovered" } });
      await vi.advanceTimersByTimeAsync(0);
      expect(fetchMock).toHaveBeenCalledTimes(2);

      resolveUpload(new Response("{}"));
      await vi.advanceTimersByTimeAsync(0);
      expect(recordMock).toHaveBeenCalledTimes(2);

      await replay.stopSessionReplay();
    } finally {
      vi.useRealTimers();
    }
  });

  it("clears the BFCache marker after a coalesced persisted flush with no batch", async () => {
    vi.useFakeTimers();
    try {
      const { fetchMock, fireWindowEvent } = installBrowser(
        "https://app.agent-native.com/inbox",
      );
      vi.stubGlobal("AbortController", undefined);
      let recordOptions: any;
      recordMock.mockImplementation((options) => {
        recordOptions = options;
        return vi.fn();
      });
      const replay = await freshSessionReplay();

      await replay.startSessionReplay({
        publicKey: "anpk_test",
        endpoint: "https://analytics.example.test/session-replay",
        maxEventsPerBatch: 10,
        flushIntervalMs: 100_000,
      });

      let resolveFirstUpload!: (response: Response) => void;
      fetchMock.mockImplementation(
        () =>
          new Promise<Response>((resolve) => {
            resolveFirstUpload = resolve;
          }),
      );
      recordOptions.emit({ type: 3, data: { href: "/bfcache-coalesced" } });
      const firstFlush = replay.flushSessionReplay("visibility-hidden");
      await vi.advanceTimersByTimeAsync(0);
      fireWindowEvent("pagehide", { persisted: true });
      fireWindowEvent("pageshow", { persisted: true });
      resolveFirstUpload(new Response("{}"));
      await vi.advanceTimersByTimeAsync(0);
      await firstFlush;

      let resolveSecondUpload!: (response: Response) => void;
      fetchMock.mockImplementation(
        () =>
          new Promise<Response>((resolve) => {
            resolveSecondUpload = resolve;
          }),
      );
      recordOptions.emit({ type: 3, data: { href: "/after-bfcache" } });
      const secondFlush = replay.flushSessionReplay("interval");
      await vi.advanceTimersByTimeAsync(0);
      await vi.advanceTimersByTimeAsync(15_000);

      expect(recordMock).toHaveBeenCalledTimes(1);
      resolveSecondUpload(new Response("{}"));
      await vi.advanceTimersByTimeAsync(0);
      await secondFlush;
      expect(recordMock).toHaveBeenCalledTimes(2);

      await replay.stopSessionReplay();
    } finally {
      vi.useRealTimers();
    }
  });

  it("aborts a hung replay upload instead of holding the flush lock forever", async () => {
    const { fetchMock } = installBrowser("https://app.agent-native.com/inbox", {
      email: "dev@example.com",
      userId: "auth-user-1",
      name: "Dev User",
      orgId: "org_123",
    });
    vi.stubEnv("VITE_AGENT_NATIVE_ANALYTICS_PUBLIC_KEY", "anpk_test");
    let recordOptions: any;
    recordMock.mockImplementation((options) => {
      recordOptions = options;
      return vi.fn();
    });
    vi.resetModules();
    const { configureTracking, stopSessionReplay } =
      await import("./analytics.js");

    configureTracking({});
    await waitForAssertion(() => expect(recordOptions).toBeDefined());

    recordOptions.emit({ type: 3, data: { href: "/inbox" } });
    await stopSessionReplay();
    await waitForAssertion(() =>
      expect(
        fetchMock.mock.calls.some(([url]) =>
          String(url).includes("/api/analytics/replay"),
        ),
      ).toBe(true),
    );

    const replayCall = fetchMock.mock.calls.find(([url]) =>
      String(url).includes("/api/analytics/replay"),
    );
    const init = replayCall?.[1] as RequestInit | undefined;
    expect(init?.signal).toBeInstanceOf(AbortSignal);
    expect(init?.signal?.aborted).toBe(false);
  });

  it("lets explicit sessionReplay false override replay env vars", async () => {
    installBrowser();
    vi.stubEnv("VITE_AGENT_NATIVE_ANALYTICS_PUBLIC_KEY", "anpk_test");
    vi.stubEnv("VITE_AGENT_NATIVE_SESSION_REPLAY_ENABLED", "true");
    const { configureTracking } = await import("./analytics.js");

    configureTracking({ sessionReplay: false });
    await tick();

    expect(recordMock).not.toHaveBeenCalled();
  });

  it("does not start auth-required replay for anonymous sessions", async () => {
    const { fetchMock } = installBrowser("https://app.agent-native.com/inbox", {
      error: "not authenticated",
    });
    vi.resetModules();
    const { configureTracking } = await import("./analytics.js");

    configureTracking({
      key: "anpk_configured",
      endpoint: "https://analytics.example.test/api/analytics/track",
      sessionReplay: { enabled: true, requireSignedInUser: true },
    });
    await tick();

    expect(recordMock).not.toHaveBeenCalled();
    expect(
      fetchMock.mock.calls.some(([url]) =>
        String(url).includes("/api/analytics/replay"),
      ),
    ).toBe(false);
  });

  it("does not start auth-required replay without a session email", async () => {
    installBrowser("https://app.agent-native.com/inbox", {
      userId: "auth-user-1",
      name: "Dev User",
      orgId: "org_123",
    });
    vi.resetModules();
    const { configureTracking } = await import("./analytics.js");

    configureTracking({
      key: "anpk_configured",
      endpoint: "https://analytics.example.test/api/analytics/track",
      sessionReplay: { enabled: true, sampleRate: 1 },
    });
    await tick();

    expect(recordMock).not.toHaveBeenCalled();
  });

  it("cancels deferred replay startup when navigation enters a private route", async () => {
    const { history } = installBrowser("https://plan.agent-native.com/plans", {
      error: "not authenticated",
    });
    const authResponse = deferred<Response>();
    const fetchMock = vi.fn(async (input: unknown) => {
      if (String(input).includes("/_agent-native/auth/session")) {
        return authResponse.promise;
      }
      return new Response("{}");
    });
    vi.stubGlobal("fetch", fetchMock);
    vi.resetModules();
    const { configureTracking } = await import("./analytics.js");

    configureTracking({
      key: "anpk_configured",
      endpoint: "https://analytics.example.test/api/analytics/track",
      contentCaptureForPath: (pathname) =>
        !pathname.startsWith("/local-plans/"),
      sessionReplay: { enabled: true, requireSignedInUser: true },
    });
    history.pushState({}, "", "/local-plans/local#bridge=private-token");
    authResponse.resolve(
      new Response(
        JSON.stringify({ email: "dev@example.com", userId: "user-1" }),
        { headers: { "Content-Type": "application/json" } },
      ),
    );
    await tick();
    await tick();

    expect(recordMock).not.toHaveBeenCalled();
  });

  it("does not retry auth-required replay while content capture is disabled", async () => {
    const { history } = installBrowser("https://plan.agent-native.com/plans", {
      error: "not authenticated",
    });
    vi.resetModules();
    const { configureTracking, setSentryUser } = await import("./analytics.js");

    configureTracking({
      key: "anpk_configured",
      endpoint: "https://analytics.example.test/api/analytics/track",
      contentCaptureForPath: (pathname) =>
        !pathname.startsWith("/local-plans/"),
      sessionReplay: { enabled: true, requireSignedInUser: true },
    });
    await tick();
    history.pushState({}, "", "/local-plans/local#bridge=private-token");
    setSentryUser({ email: "dev@example.com", id: "user-1" });
    await tick();

    expect(recordMock).not.toHaveBeenCalled();
  });

  it("starts auth-required replay after browser identity is provided", async () => {
    const { fetchMock } = installBrowser("https://app.agent-native.com/inbox", {
      error: "not authenticated",
    });
    let recordOptions: any;
    recordMock.mockImplementation((options) => {
      recordOptions = options;
      return vi.fn();
    });
    vi.resetModules();
    const { configureTracking, setSentryUser, stopSessionReplay } =
      await import("./analytics.js");

    configureTracking({
      key: "anpk_configured",
      endpoint: "https://analytics.example.test/api/analytics/track",
      sessionReplay: { enabled: true, requireSignedInUser: true },
    });
    await tick();

    expect(recordOptions).toBeUndefined();
    setSentryUser(
      {
        email: "dev@example.com",
        id: "auth-user-1",
        username: "Dev User",
      },
      "org_123",
    );
    await waitForAssertion(() => expect(recordOptions).toBeDefined());

    recordOptions.emit({ type: 3, data: { href: "/inbox" } });
    await stopSessionReplay();
    await waitForAssertion(() =>
      expect(
        fetchMock.mock.calls.filter(([url]) =>
          String(url).includes("/api/analytics/replay"),
        ),
      ).toHaveLength(1),
    );

    const replayCalls = fetchMock.mock.calls.filter(([url]) =>
      String(url).includes("/api/analytics/replay"),
    );
    const [, init] = replayCalls[0] as [string, RequestInit];
    const body = await parseReplayUpload(init);
    expect(body).toMatchObject({
      userId: "dev@example.com",
      userEmail: "dev@example.com",
      properties: {
        userId: "dev@example.com",
        userEmail: "dev@example.com",
        userName: "Dev User",
        orgId: "org_123",
      },
    });
  });

  it("does not truncate the default replay at 30 minutes", async () => {
    vi.useFakeTimers();
    installBrowser("https://app.agent-native.com/", {
      email: "dev@example.com",
      userId: "auth-user-1",
    });
    const stopRecorder = vi.fn();
    recordMock.mockReturnValue(stopRecorder);
    try {
      const { startSessionReplay, stopSessionReplay } =
        await freshSessionReplay();
      const result = await startSessionReplay({
        publicKey: "anpk_test",
        endpoint: "https://analytics.example.test/session-replay",
        flushIntervalMs: 60 * 60 * 1000,
      });
      expect(result.started).toBe(true);
      expect(recordMock).toHaveBeenCalledOnce();

      await vi.advanceTimersByTimeAsync(31 * 60 * 1000);
      expect(stopRecorder).not.toHaveBeenCalled();
      await stopSessionReplay("manual");
      expect(stopRecorder).toHaveBeenCalledOnce();
    } finally {
      vi.useRealTimers();
    }
  });

  it("still honors an explicitly configured replay duration", async () => {
    vi.useFakeTimers();
    installBrowser("https://app.agent-native.com/", {
      email: "dev@example.com",
      userId: "auth-user-1",
    });
    const stopRecorder = vi.fn();
    recordMock.mockReturnValue(stopRecorder);
    try {
      const { startSessionReplay } = await freshSessionReplay();
      const result = await startSessionReplay({
        publicKey: "anpk_test",
        endpoint: "https://analytics.example.test/session-replay",
        maxDurationMs: 60_000,
        flushIntervalMs: 60 * 60 * 1000,
      });
      expect(result.started).toBe(true);
      expect(recordMock).toHaveBeenCalledOnce();

      await vi.advanceTimersByTimeAsync(60_000);
      expect(stopRecorder).toHaveBeenCalledOnce();
    } finally {
      vi.useRealTimers();
    }
  });

  it("stops at the Analytics per-recording chunk ceiling", async () => {
    const { fetchMock, storage, localStorage } = installBrowser(
      "https://app.agent-native.com/",
      { email: "dev@example.com", userId: "auth-user-1" },
    );
    const sessionId = "replay-cap-session";
    localStorage.set("agent-native.session_id", sessionId);
    localStorage.set("agent-native.session_last_activity", String(Date.now()));
    storage.set(
      "agent-native.session_replay_id",
      JSON.stringify({
        sessionId,
        replayId: "replay-near-chunk-cap",
        startedAtMs: Date.now(),
        sequence: 1998,
      }),
    );
    let emit!: (event: Record<string, unknown>) => void;
    const stopRecorder = vi.fn();
    recordMock.mockImplementation((options) => {
      emit = options.emit;
      return stopRecorder;
    });
    const replayUploads = () =>
      fetchMock.mock.calls.filter(([input]) =>
        String(input).includes("/session-replay"),
      );
    const { startSessionReplay } = await freshSessionReplay();

    const result = await startSessionReplay({
      publicKey: "anpk_test",
      endpoint: "https://analytics.example.test/session-replay",
      maxEventsPerBatch: 1,
      flushIntervalMs: 100_000,
    });
    expect(result).toMatchObject({ replayId: "replay-near-chunk-cap" });

    emit({ type: 3, data: { href: "/before-cap" } });
    await waitForAssertion(() => expect(replayUploads()).toHaveLength(1));
    emit({ type: 3, data: { href: "/at-cap" } });
    await waitForAssertion(() => expect(replayUploads()).toHaveLength(2));

    const bodies = await Promise.all(
      replayUploads().map(([, init]) => parseReplayUpload(init as RequestInit)),
    );
    expect(bodies.map((body) => body.sequence)).toEqual([1998, 1999]);
    expect(bodies[1]).toMatchObject({ status: "completed" });
    expect(bodies[1].events).toContainEqual(
      expect.objectContaining({
        type: 5,
        data: expect.objectContaining({
          tag: "agent-native.session_replay",
          payload: { outcome: "recording_capped", cap: "chunk_count" },
        }),
      }),
    );
    expect(stopRecorder).toHaveBeenCalledOnce();
  });

  it("keeps the framework text mask with an app-specific selector and class", async () => {
    installBrowser();
    recordMock.mockReturnValue(vi.fn());
    const { startSessionReplay } = await freshSessionReplay();

    const result = await startSessionReplay({
      publicKey: "anpk_test",
      maskTextSelector: ".customer-private, [data-app-secret]",
      maskTextClass: "customer-mask",
    });

    expect(result.started).toBe(true);
    expect(recordMock).toHaveBeenCalledWith(
      expect.objectContaining({
        maskTextClass: "customer-mask",
        maskTextSelector:
          "[data-an-mask], .customer-private, [data-app-secret]",
      }),
    );
  });

  it("starts rrweb with privacy defaults and uploads scrubbed replay batches", async () => {
    const { fetchMock } = installBrowser(
      "https://app.agent-native.com/all?code=secret&q=private.sender%40example.com&keep=1",
    );
    let recordOptions: any;
    const stop = vi.fn();
    recordMock.mockImplementation((options) => {
      recordOptions = options;
      return stop;
    });
    const { startSessionReplay, stopSessionReplay } =
      await freshSessionReplay();

    const result = await startSessionReplay({
      publicKey: "anpk_test",
      endpoint: "https://analytics.example.test/session-replay",
      sensitiveQueryParams: ["q"],
      maxEventsPerBatch: 1,
      flushIntervalMs: 100_000,
      extraProperties: {
        route: "/all?token=private&q=private.sender%40example.com",
      },
    });

    expect(result).toMatchObject({ started: true, sampled: true });
    expect(recordOptions).toMatchObject({
      blockSelector: expect.stringContaining("[data-an-private]"),
      maskTextClass: "an-mask",
      maskTextSelector: "[data-an-mask]",
      maskAllInputs: true,
      recordCanvas: false,
      recordCrossOriginIframes: true,
      collectFonts: false,
      inlineImages: false,
      inlineStylesheet: true,
      sampling: {
        mousemove: 50,
        mouseInteraction: true,
        scroll: 100,
        media: 800,
        input: "last",
      },
    });

    const eventTimestamp = Date.now() + 2_500;
    recordOptions.emit({
      type: 3,
      timestamp: eventTimestamp,
      data: {
        href: "https://app.agent-native.com/path?token=secret&q=private.sender%40example.com&ok=1",
        source: "/oauth/callback?code=private",
      },
    });
    await tick();

    await waitForAssertion(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://analytics.example.test/session-replay");
    expect(url).not.toContain("anpk_test");
    expect(headerValue(init.headers, "content-type")).toBe(
      "text/plain;charset=UTF-8",
    );
    expect(init.keepalive).toBe(true);
    expect(headerValue(init.headers, "content-encoding")).toBeUndefined();
    expect(
      headerValue(init.headers, "x-agent-native-analytics-key"),
    ).toBeUndefined();
    const body = await parseReplayUpload(init);
    expect(body).toMatchObject({
      publicKey: "anpk_test",
      type: "session_replay",
      reason: "max-events",
      sequence: 0,
      eventCount: 1,
      startedAt: expect.any(String),
      endedAt: new Date(eventTimestamp).toISOString(),
      durationMs: expect.any(Number),
      url: "https://app.agent-native.com/all?code=%3Credacted%3E&q=%3Credacted%3E&keep=%3Credacted%3E",
      properties: { route: "/all?token=%3Credacted%3E&q=%3Credacted%3E" },
    });
    expect(Date.parse(body.startedAt)).toBeLessThanOrEqual(
      Date.parse(body.endedAt),
    );
    expect(body.events[0].data.href).toBe(
      "https://app.agent-native.com/path?token=%3Credacted%3E&q=%3Credacted%3E&ok=%3Credacted%3E",
    );
    expect(body.events[0].data.source).toBe(
      "/oauth/callback?code=%3Credacted%3E",
    );

    stopSessionReplay();
    expect(stop).toHaveBeenCalled();
  });

  it("keeps local emission enabled when the app is embedded by a nonparticipating host", async () => {
    const { windowStub } = installBrowser();
    windowStub.parent = {};
    let recordOptions: any;
    recordMock.mockImplementation((options) => {
      recordOptions = options;
      return vi.fn();
    });
    const { startSessionReplay, stopSessionReplay } =
      await freshSessionReplay();

    await startSessionReplay({
      publicKey: "anpk_test",
      endpoint: "https://analytics.example.test/session-replay",
    });

    expect(recordOptions.recordCrossOriginIframes).toBe(false);
    await stopSessionReplay();
  });

  it("honors explicit cross-origin iframe overrides in top-level and embedded apps", async () => {
    const { windowStub } = installBrowser();
    let recordOptions: any;
    recordMock.mockImplementation((options) => {
      recordOptions = options;
      return vi.fn();
    });
    const replay = await freshSessionReplay();

    await replay.startSessionReplay({
      publicKey: "anpk_test",
      endpoint: "https://analytics.example.test/session-replay",
      recordCrossOriginIframes: false,
      blockSelector: ".custom-private-zone",
    });
    expect(recordOptions.recordCrossOriginIframes).toBe(false);
    expect(recordOptions.blockSelector).toContain(".custom-private-zone");
    expect(recordOptions.blockSelector).toContain(
      `iframe[${SESSION_REPLAY_IFRAME_ATTRIBUTE}]`,
    );
    expect(recordOptions.blockSelector).toContain(
      `[${SESSION_REPLAY_BLOCK_ATTRIBUTE}]`,
    );
    await replay.stopSessionReplay();

    windowStub.parent = {};
    await replay.startSessionReplay({
      publicKey: "anpk_test",
      endpoint: "https://analytics.example.test/session-replay",
      recordCrossOriginIframes: true,
    });
    expect(recordOptions.recordCrossOriginIframes).toBe(true);
    await replay.stopSessionReplay();
  });

  it("keeps the bare block markers when a custom selector only mentions one", async () => {
    installBrowser();
    let recordOptions: any;
    recordMock.mockImplementation((options) => {
      recordOptions = options;
      return vi.fn();
    });
    const replay = await freshSessionReplay();

    await replay.startSessionReplay({
      publicKey: "anpk_test",
      endpoint: "https://analytics.example.test/session-replay",
      blockSelector: `[${SESSION_REPLAY_BLOCK_ATTRIBUTE}] .app-secret`,
    });
    expect(recordOptions.blockSelector.split(", ")).toEqual([
      `[${SESSION_REPLAY_BLOCK_ATTRIBUTE}] .app-secret`,
      `iframe[${SESSION_REPLAY_IFRAME_ATTRIBUTE}]`,
      `[${SESSION_REPLAY_BLOCK_ATTRIBUTE}]`,
    ]);
    await replay.stopSessionReplay();
  });

  it("starts and stops only marked direct cooperative iframe recorders", async () => {
    const { fireWindowEvent } = installBrowser();
    const childWindow = { postMessage: vi.fn() };
    const unmarkedWindow = { postMessage: vi.fn() };
    const markedIframe = {
      contentWindow: childWindow,
      hasAttribute: (name: string) => name === SESSION_REPLAY_IFRAME_ATTRIBUTE,
    } as unknown as HTMLIFrameElement;
    (
      document as unknown as { querySelectorAll: ReturnType<typeof vi.fn> }
    ).querySelectorAll = vi.fn(() => [markedIframe]);
    let recordOptions: any;
    recordMock.mockImplementation((options) => {
      recordOptions = options;
      return vi.fn();
    });
    const replay = await freshSessionReplay();

    await replay.startSessionReplay({
      publicKey: "anpk_test",
      endpoint: "https://analytics.example.test/session-replay",
    });

    expect(recordOptions.recordCrossOriginIframes).toBe(true);
    expect(childWindow.postMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        type: SESSION_REPLAY_IFRAME_START,
        options: expect.objectContaining({
          blockSelector: expect.stringContaining("[data-an-private]"),
          maskAllInputs: true,
          maskInputOptions: expect.objectContaining({
            email: true,
            password: true,
          }),
          sampling: expect.objectContaining({ scroll: 100 }),
        }),
      }),
      "*",
    );

    childWindow.postMessage.mockClear();
    fireWindowEvent("message", {
      data: { type: SESSION_REPLAY_IFRAME_PROBE },
      source: unmarkedWindow,
    });
    expect(unmarkedWindow.postMessage).not.toHaveBeenCalled();
    expect(childWindow.postMessage).not.toHaveBeenCalled();

    fireWindowEvent("message", {
      data: { type: SESSION_REPLAY_IFRAME_PROBE },
      source: childWindow,
    });
    expect(childWindow.postMessage).toHaveBeenCalledWith(
      expect.objectContaining({ type: SESSION_REPLAY_IFRAME_START }),
      "*",
    );

    await replay.stopSessionReplay();
    expect(childWindow.postMessage).toHaveBeenLastCalledWith(
      { type: SESSION_REPLAY_IFRAME_STOP },
      "*",
    );
    childWindow.postMessage.mockClear();
    fireWindowEvent("message", {
      data: { type: SESSION_REPLAY_IFRAME_PROBE },
      source: childWindow,
    });
    expect(childWindow.postMessage).not.toHaveBeenCalled();
  });

  it("starts and stops marked iframe recorders as their marker changes", async () => {
    const { fireWindowEvent } = installBrowser();
    const childWindow = { postMessage: vi.fn() };
    let marked = false;
    const iframe = {
      localName: "iframe",
      nodeType: 1,
      hasAttribute: (name: string) =>
        name === SESSION_REPLAY_IFRAME_ATTRIBUTE && marked,
      contentWindow: childWindow,
      querySelectorAll: vi.fn(() => []),
    } as unknown as HTMLIFrameElement;
    let onMutation: MutationCallback | undefined;
    const disconnect = vi.fn();
    class FakeMutationObserver {
      constructor(callback: MutationCallback) {
        onMutation = callback;
      }
      observe = vi.fn();
      disconnect = disconnect;
    }
    vi.stubGlobal("MutationObserver", FakeMutationObserver);
    Object.assign(document, {
      documentElement: {},
      querySelectorAll: vi.fn(() => (marked ? [iframe] : [])),
    });
    const replay = await freshSessionReplay();

    expect(typeof MutationObserver).toBe("function");
    expect(document.documentElement).toBeDefined();
    let recordOptions: any;
    recordMock.mockImplementation((options) => {
      recordOptions = options;
      return vi.fn();
    });

    const result = await replay.startSessionReplay({
      publicKey: "anpk_test",
      endpoint: "https://analytics.example.test/session-replay",
    });

    expect(result.started).toBe(true);
    expect(recordOptions.recordCrossOriginIframes).toBe(true);
    expect(onMutation).toBeTypeOf("function");
    expect(childWindow.postMessage).not.toHaveBeenCalled();
    marked = true;
    onMutation?.(
      [
        {
          type: "attributes",
          target: iframe,
          attributeName: SESSION_REPLAY_IFRAME_ATTRIBUTE,
        } as MutationRecord,
      ],
      {} as MutationObserver,
    );
    expect(childWindow.postMessage).toHaveBeenCalledWith(
      expect.objectContaining({ type: SESSION_REPLAY_IFRAME_START }),
      "*",
    );

    childWindow.postMessage.mockClear();
    marked = false;
    onMutation?.(
      [
        {
          type: "attributes",
          target: iframe,
          attributeName: SESSION_REPLAY_IFRAME_ATTRIBUTE,
        } as MutationRecord,
      ],
      {} as MutationObserver,
    );
    expect(childWindow.postMessage).toHaveBeenCalledWith(
      { type: SESSION_REPLAY_IFRAME_STOP },
      "*",
    );

    await replay.stopSessionReplay();
    expect(disconnect).toHaveBeenCalledOnce();
    fireWindowEvent("message", {
      data: { type: SESSION_REPLAY_IFRAME_PROBE },
      source: childWindow,
    });
    expect(childWindow.postMessage).toHaveBeenCalledTimes(1);
  });

  it("stops a tracked iframe removed after its marker is cleared", async () => {
    installBrowser();
    const childWindow = { postMessage: vi.fn() };
    let marked = false;
    const iframe = {
      localName: "iframe",
      nodeType: 1,
      hasAttribute: (name: string) =>
        name === SESSION_REPLAY_IFRAME_ATTRIBUTE && marked,
      contentWindow: childWindow,
      querySelectorAll: vi.fn(() => []),
    } as unknown as HTMLIFrameElement;
    const wrapper = {
      localName: "div",
      nodeType: 1,
      querySelectorAll: vi.fn(() => [iframe]),
    } as unknown as Element;
    let onMutation: MutationCallback | undefined;
    class FakeMutationObserver {
      constructor(callback: MutationCallback) {
        onMutation = callback;
      }
      observe = vi.fn();
      disconnect = vi.fn();
    }
    vi.stubGlobal("MutationObserver", FakeMutationObserver);
    Object.assign(document, {
      documentElement: {},
      querySelectorAll: vi.fn(() => (marked ? [iframe] : [])),
    });
    recordMock.mockImplementation(() => vi.fn());
    const replay = await freshSessionReplay();

    await replay.startSessionReplay({
      publicKey: "anpk_test",
      endpoint: "https://analytics.example.test/session-replay",
    });
    marked = true;
    onMutation?.(
      [
        {
          type: "attributes",
          target: iframe,
          attributeName: SESSION_REPLAY_IFRAME_ATTRIBUTE,
        } as MutationRecord,
      ],
      {} as MutationObserver,
    );
    expect(childWindow.postMessage).toHaveBeenCalledWith(
      expect.objectContaining({ type: SESSION_REPLAY_IFRAME_START }),
      "*",
    );

    childWindow.postMessage.mockClear();
    marked = false;
    onMutation?.(
      [
        {
          type: "childList",
          target: document.documentElement,
          removedNodes: [wrapper] as unknown as NodeList,
          addedNodes: [] as unknown as NodeList,
        } as MutationRecord,
      ],
      {} as MutationObserver,
    );
    expect(childWindow.postMessage).toHaveBeenCalledWith(
      { type: SESSION_REPLAY_IFRAME_STOP },
      "*",
    );

    await replay.stopSessionReplay();
  });

  it("preserves signed DOM resources without leaking navigation secrets", async () => {
    const { fetchMock } = installBrowser();
    let recordOptions: any;
    recordMock.mockImplementation((options) => {
      recordOptions = options;
      return vi.fn();
    });
    const { flushSessionReplay, startSessionReplay } =
      await freshSessionReplay();
    await startSessionReplay({
      publicKey: "anpk_test",
      endpoint: "https://analytics.example.test/session-replay",
      maxEventsPerBatch: 1,
      flushIntervalMs: 100_000,
    });

    recordOptions.emit({
      type: 2,
      timestamp: Date.now(),
      data: {
        node: {
          type: 0,
          childNodes: [
            {
              type: 2,
              id: 12,
              tagName: "link",
              attributes: {
                rel: "stylesheet",
                href: "https://cdn.example.test/app.css?token=signed-style",
                _cssText:
                  '@import "https://fonts.example.test/css?family=Inter&token=signed-font";',
              },
            },
            {
              type: 2,
              id: 14,
              tagName: "img",
              attributes: {
                src: "https://cdn.example.test/hero.png?token=signed-image",
                srcset:
                  "https://cdn.example.test/hero-2x.png?token=signed-image-2x 2x",
              },
            },
            {
              type: 2,
              id: 13,
              tagName: "a",
              attributes: {
                href: "/oauth/callback?p=private&token=secret&keep=1",
              },
            },
            {
              type: 2,
              id: 15,
              tagName: "script",
              attributes: {
                src: "https://app.example.test/runtime.js?token=script-secret",
              },
            },
            {
              type: 2,
              id: 16,
              tagName: "iframe",
              attributes: {
                src: "https://app.example.test/embed?token=frame-secret",
              },
            },
            {
              type: 2,
              id: 17,
              tagName: "object",
              attributes: {
                data: "https://app.example.test/file?token=object-secret",
              },
            },
            {
              type: 2,
              id: 18,
              tagName: "video",
              attributes: {
                src: "https://cdn.example.test/demo.mp4?token=signed-video",
                poster:
                  "https://cdn.example.test/poster.png?token=signed-poster",
              },
            },
            {
              type: 2,
              id: 19,
              tagName: "link",
              attributes: {
                rel: "preload",
                as: "font",
                href: "https://cdn.example.test/inter.woff2?token=signed-font",
              },
            },
            {
              type: 2,
              id: 20,
              tagName: "link",
              attributes: {
                rel: "modulepreload",
                href: "https://app.example.test/chunk.js?token=module-secret",
              },
            },
          ],
        },
      },
    });
    await waitForAssertion(() => expect(fetchMock).toHaveBeenCalledTimes(1));

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const [
      stylesheet,
      image,
      anchor,
      script,
      iframe,
      object,
      video,
      fontPreload,
      modulePreload,
    ] = (await parseReplayUpload(init)).events[0].data.node.childNodes;
    expect(stylesheet.attributes).toEqual({
      rel: "stylesheet",
      href: "https://cdn.example.test/app.css?token=signed-style",
      _cssText:
        '@import "https://fonts.example.test/css?family=Inter&token=signed-font";',
    });
    expect(image.attributes).toEqual({
      src: "https://cdn.example.test/hero.png?token=signed-image",
      srcset: "https://cdn.example.test/hero-2x.png?token=signed-image-2x 2x",
    });
    expect(anchor.attributes.href).toBe(
      "/oauth/callback?p=%3Credacted%3E&token=%3Credacted%3E&keep=%3Credacted%3E",
    );
    expect(script.attributes.src).toBe(
      "https://app.example.test/runtime.js?token=%3Credacted%3E",
    );
    expect(iframe.attributes.src).toBe(
      "https://app.example.test/embed?token=%3Credacted%3E",
    );
    expect(object.attributes.data).toBe(
      "https://app.example.test/file?token=%3Credacted%3E",
    );
    expect(video.attributes).toMatchObject({
      src: "https://cdn.example.test/demo.mp4?token=signed-video",
      poster: "https://cdn.example.test/poster.png?token=signed-poster",
    });
    expect(fontPreload.attributes.href).toBe(
      "https://cdn.example.test/inter.woff2?token=signed-font",
    );
    expect(modulePreload.attributes.href).toBe(
      "https://app.example.test/chunk.js?token=%3Credacted%3E",
    );

    recordOptions.emit({
      type: 3,
      timestamp: Date.now() + 1,
      data: {
        source: 0,
        attributes: [
          {
            id: 12,
            attributes: {
              href: "https://cdn.example.test/app.css?token=rotated-signature",
            },
          },
          {
            id: 13,
            attributes: { href: "/next?p=private&token=secret" },
          },
          {
            id: 14,
            attributes: {
              src: "https://cdn.example.test/next.png?token=rotated-image",
            },
          },
          {
            id: 15,
            attributes: {
              src: "https://app.example.test/next.js?token=rotated-script",
            },
          },
          {
            id: 16,
            attributes: {
              src: "https://app.example.test/next?token=rotated-frame",
            },
          },
          {
            id: 17,
            attributes: {
              data: "https://app.example.test/next-file?token=rotated-object",
            },
          },
          {
            id: 18,
            attributes: {
              poster:
                "https://cdn.example.test/next-poster.png?token=rotated-poster",
            },
          },
          {
            id: 19,
            attributes: {
              href: "https://cdn.example.test/inter.woff2?token=rotated-font",
            },
          },
          {
            id: 12,
            attributes: {
              rel: "modulepreload",
              href: "https://app.example.test/next.js?token=changed-to-script",
            },
          },
        ],
      },
    });
    await flushSessionReplay("test");
    await waitForAssertion(() => expect(fetchMock).toHaveBeenCalledTimes(2));

    const [, mutationInit] = fetchMock.mock.calls[1] as [string, RequestInit];
    const [
      stylesheetMutation,
      anchorMutation,
      imageMutation,
      scriptMutation,
      iframeMutation,
      objectMutation,
      videoMutation,
      fontMutation,
      changedLinkMutation,
    ] = (await parseReplayUpload(mutationInit)).events[0].data.attributes;
    expect(stylesheetMutation.attributes.href).toBe(
      "https://cdn.example.test/app.css?token=rotated-signature",
    );
    expect(anchorMutation.attributes.href).toBe(
      "/next?p=%3Credacted%3E&token=%3Credacted%3E",
    );
    expect(imageMutation.attributes.src).toBe(
      "https://cdn.example.test/next.png?token=rotated-image",
    );
    expect(scriptMutation.attributes.src).toBe(
      "https://app.example.test/next.js?token=%3Credacted%3E",
    );
    expect(iframeMutation.attributes.src).toBe(
      "https://app.example.test/next?token=%3Credacted%3E",
    );
    expect(objectMutation.attributes.data).toBe(
      "https://app.example.test/next-file?token=%3Credacted%3E",
    );
    expect(videoMutation.attributes.poster).toBe(
      "https://cdn.example.test/next-poster.png?token=rotated-poster",
    );
    expect(fontMutation.attributes.href).toBe(
      "https://cdn.example.test/inter.woff2?token=rotated-font",
    );
    expect(changedLinkMutation.attributes.href).toBe(
      "https://app.example.test/next.js?token=%3Credacted%3E",
    );
  });

  it("redacts configured query parameters in preserved resource URLs", async () => {
    const { fetchMock } = installBrowser();
    let recordOptions: any;
    recordMock.mockImplementation((options) => {
      recordOptions = options;
      return vi.fn();
    });
    const { flushSessionReplay, startSessionReplay } =
      await freshSessionReplay();
    await startSessionReplay({
      publicKey: "anpk_test",
      endpoint: "https://analytics.example.test/session-replay",
      sensitiveQueryParams: ["q"],
      maxEventsPerBatch: 1,
      flushIntervalMs: 100_000,
    });

    recordOptions.emit({
      type: 2,
      data: {
        node: {
          type: 0,
          childNodes: [
            {
              type: 2,
              id: 1,
              tagName: "img",
              attributes: {
                src: "https://cdn.example.test/mail.png?token=signed-image&q=sender%40example.test,other%40example.test",
                srcset:
                  "https://cdn.example.test/mail-2x.png?token=signed-2x&q=sender%40example.test,other%40example.test 2x, https://cdn.example.test/mail-3x.png?token=signed-3x&q=third%40example.test 3x",
              },
            },
            {
              type: 2,
              id: 2,
              tagName: "link",
              attributes: {
                rel: "stylesheet",
                href: "https://cdn.example.test/mail.css?token=signed-style&q=sender%40example.test",
              },
            },
          ],
        },
      },
    });
    await waitForAssertion(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const snapshot = await parseReplayUpload(
      fetchMock.mock.calls[0][1] as RequestInit,
    );
    const [image, stylesheet] = snapshot.events[0].data.node.childNodes;
    expect(image.attributes.src).toBe(
      "https://cdn.example.test/mail.png?token=signed-image&q=%3Credacted%3E",
    );
    expect(image.attributes.srcset).toBe(
      "https://cdn.example.test/mail-2x.png?token=signed-2x&q=%3Credacted%3E 2x, https://cdn.example.test/mail-3x.png?token=signed-3x&q=%3Credacted%3E 3x",
    );
    expect(stylesheet.attributes.href).toBe(
      "https://cdn.example.test/mail.css?token=signed-style&q=%3Credacted%3E",
    );

    recordOptions.emit({
      type: 3,
      data: {
        source: 0,
        attributes: [
          {
            id: 1,
            attributes: {
              src: "https://cdn.example.test/next.png?token=rotated&q=private,also-private",
            },
          },
        ],
      },
    });
    await flushSessionReplay("test");
    await waitForAssertion(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    const mutation = await parseReplayUpload(
      fetchMock.mock.calls[1][1] as RequestInit,
    );
    expect(mutation.events[0].data.attributes[0].attributes.src).toBe(
      "https://cdn.example.test/next.png?token=rotated&q=%3Credacted%3E",
    );
  });

  it("does not force keepalive for oversized cross-origin replay batches", async () => {
    const { fetchMock } = installBrowser("https://app.agent-native.com/inbox");
    let recordOptions: any;
    recordMock.mockImplementation((options) => {
      recordOptions = options;
      return vi.fn();
    });
    const { startSessionReplay } = await freshSessionReplay();

    await startSessionReplay({
      publicKey: "anpk_test",
      endpoint: "https://analytics.example.test/session-replay",
      maxEventsPerBatch: 1,
      flushIntervalMs: 100_000,
    });
    recordOptions.emit({
      type: 3,
      data: { href: "/inbox", text: "x".repeat(70_000) },
    });
    await waitForAssertion(() => expect(fetchMock).toHaveBeenCalledTimes(1));

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(headerValue(init.headers, "content-type")).toBe(
      "text/plain;charset=UTF-8",
    );
    expect(init.keepalive).toBe(false);
    expect(headerValue(init.headers, "content-encoding")).toBeUndefined();
    expect(
      headerValue(init.headers, "x-agent-native-analytics-key"),
    ).toBeUndefined();
  });

  it("keeps gzip uploads for same-origin replay collectors", async () => {
    const { fetchMock } = installBrowser("https://app.agent-native.com/inbox");
    let recordOptions: any;
    recordMock.mockImplementation((options) => {
      recordOptions = options;
      return vi.fn();
    });
    const { startSessionReplay } = await freshSessionReplay();

    await startSessionReplay({
      publicKey: "anpk_test",
      endpoint: "/api/analytics/replay",
      maxEventsPerBatch: 1,
      flushIntervalMs: 100_000,
    });
    recordOptions.emit({ type: 3, data: { href: "/inbox" } });
    await waitForAssertion(() => expect(fetchMock).toHaveBeenCalledTimes(1));

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/analytics/replay");
    expect(headerValue(init.headers, "content-type")).toBe(
      "application/octet-stream",
    );
    expect(headerValue(init.headers, "content-encoding")).toBe("gzip");
    expect(headerValue(init.headers, "x-agent-native-analytics-key")).toBe(
      "anpk_test",
    );
    const body = await parseReplayUpload(init);
    expect(body).toMatchObject({
      publicKey: "anpk_test",
      type: "session_replay",
      eventCount: 1,
    });
    expect(body.events[0].data.href).toBe("/inbox");
  });

  it("deduplicates concurrent replay startup attempts", async () => {
    installBrowser("https://app.agent-native.com/inbox");
    const stop = vi.fn();
    const recordOptions: any[] = [];
    recordMock.mockImplementation((options) => {
      recordOptions.push(options);
      return stop;
    });
    const { startSessionReplay, stopSessionReplay } =
      await freshSessionReplay();
    const options = {
      publicKey: "anpk_test",
      endpoint: "https://analytics.example.test/session-replay",
      flushIntervalMs: 100_000,
    };

    const [first, second] = await Promise.all([
      startSessionReplay(options),
      startSessionReplay(options),
    ]);

    expect(recordMock).toHaveBeenCalledTimes(1);
    expect(recordOptions).toHaveLength(1);
    expect(first).toMatchObject({ started: true, sampled: true });
    expect(second).toMatchObject({
      started: true,
      sampled: true,
      replayId: first.replayId,
      sessionId: first.sessionId,
    });

    stopSessionReplay();
    expect(stop).toHaveBeenCalledTimes(1);
  });

  it("falls back to raw fetch uploads when gzip is unavailable", async () => {
    const { fetchMock } = installBrowser("https://app.agent-native.com/inbox");
    const sendBeacon = vi.fn(() => true);
    vi.stubGlobal("navigator", { sendBeacon });
    vi.stubGlobal("CompressionStream", undefined);
    let recordOptions: any;
    recordMock.mockImplementation((options) => {
      recordOptions = options;
      return vi.fn();
    });
    const { startSessionReplay } = await freshSessionReplay();

    await startSessionReplay({
      publicKey: "anpk_test",
      endpoint: "https://analytics.example.test/session-replay",
      maxEventsPerBatch: 1,
      flushIntervalMs: 100_000,
    });
    recordOptions.emit({ type: 3, data: { href: "/inbox" } });
    await waitForAssertion(() => expect(fetchMock).toHaveBeenCalledTimes(1));

    expect(sendBeacon).not.toHaveBeenCalled();
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://analytics.example.test/session-replay");
    expect(headerValue(init.headers, "content-type")).toBe(
      "text/plain;charset=UTF-8",
    );
    expect(init.keepalive).toBe(true);
    expect(headerValue(init.headers, "content-encoding")).toBeUndefined();
    const body = await parseReplayUpload(init);
    expect(body.events[0].data.href).toBe("/inbox");
  });

  it("does not use keepalive for large replay uploads", async () => {
    const { fetchMock } = installBrowser("https://app.agent-native.com/inbox");
    const sendBeacon = vi.fn(() => false);
    vi.stubGlobal("navigator", { sendBeacon });
    vi.stubGlobal("CompressionStream", undefined);
    let recordOptions: any;
    recordMock.mockImplementation((options) => {
      recordOptions = options;
      return vi.fn();
    });
    const { startSessionReplay } = await freshSessionReplay();

    await startSessionReplay({
      publicKey: "anpk_test",
      endpoint: "https://analytics.example.test/session-replay",
      maxEventsPerBatch: 1,
      flushIntervalMs: 100_000,
    });
    recordOptions.emit({
      type: 2,
      data: {
        node: {
          type: 2,
          tagName: "html",
          childNodes: [{ type: 3, textContent: "x".repeat(70 * 1024) }],
        },
      },
    });
    await waitForAssertion(() => expect(fetchMock).toHaveBeenCalledTimes(1));

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(sendBeacon).not.toHaveBeenCalled();
    expect(init.keepalive).toBe(false);
    const body = await parseReplayUpload(init);
    expect(body.events[0].type).toBe(2);
  });

  it("flushes full snapshots immediately even below the normal batch byte cap", async () => {
    const { fetchMock } = installBrowser("https://app.agent-native.com/inbox");
    vi.stubGlobal("CompressionStream", undefined);
    let recordOptions: any;
    recordMock.mockImplementation((options) => {
      recordOptions = options;
      return vi.fn();
    });
    const { startSessionReplay } = await freshSessionReplay();

    await startSessionReplay({
      publicKey: "anpk_test",
      endpoint: "https://analytics.example.test/session-replay",
      maxBatchBytes: 256 * 1024,
      maxEventsPerBatch: 50,
      flushIntervalMs: 100_000,
    });
    recordOptions.emit({
      type: 2,
      data: {
        node: {
          type: 2,
          tagName: "html",
          childNodes: [{ type: 3, textContent: "x".repeat(70 * 1024) }],
        },
      },
    });
    await waitForAssertion(() => expect(fetchMock).toHaveBeenCalledTimes(1));

    const body = await parseReplayUpload(
      fetchMock.mock.calls[0][1] as RequestInit,
    );
    expect(body.reason).toBe("full-snapshot");
    expect(body.events.map((event: any) => event.type)).toEqual([2]);
  });

  it("flushes oversized snapshots queued behind an active upload", async () => {
    const { fetchMock } = installBrowser("https://app.agent-native.com/inbox");
    vi.stubGlobal("CompressionStream", undefined);
    let recordOptions: any;
    recordMock.mockImplementation((options) => {
      recordOptions = options;
      return vi.fn();
    });
    const { startSessionReplay } = await freshSessionReplay();

    await startSessionReplay({
      publicKey: "anpk_test",
      endpoint: "/api/analytics/replay",
      maxBatchBytes: 1024,
      maxEventsPerBatch: 50,
      flushIntervalMs: 100_000,
    });
    recordOptions.emit({ type: 4, data: { href: "/inbox" } });
    recordOptions.emit({
      type: 2,
      data: {
        node: {
          type: 2,
          tagName: "html",
          childNodes: [{ type: 3, textContent: "x".repeat(70 * 1024) }],
        },
      },
    });
    await waitForAssertion(() => expect(fetchMock).toHaveBeenCalledTimes(2));

    const bodies = await Promise.all(
      fetchMock.mock.calls.map(([, init]) =>
        parseReplayUpload(init as RequestInit),
      ),
    );
    expect(bodies.map((body) => body.sequence)).toEqual([0, 1]);
    expect(bodies[0].events.map((event: any) => event.type)).toEqual([4]);
    expect(bodies[1].events.map((event: any) => event.type)).toEqual([2]);
  });

  it("keeps an in-flight backlog within the UTF-8 byte cap and in FIFO order", async () => {
    const { fetchMock } = installBrowser("https://app.agent-native.com/inbox");
    vi.stubGlobal("CompressionStream", undefined);
    const firstUpload = deferred<Response>();
    let uploadCalls = 0;
    fetchMock.mockImplementation((input: unknown) => {
      if (String(input).includes("/_agent-native/auth/session")) {
        return Promise.resolve(
          new Response(JSON.stringify({ error: "not authenticated" }), {
            headers: { "Content-Type": "application/json" },
          }),
        );
      }
      uploadCalls += 1;
      return uploadCalls === 1
        ? firstUpload.promise
        : Promise.resolve(new Response("{}"));
    });
    let recordOptions: any;
    recordMock.mockImplementation((options) => {
      recordOptions = options;
      return vi.fn();
    });
    const { flushSessionReplay, startSessionReplay } =
      await freshSessionReplay();

    await startSessionReplay({
      publicKey: "anpk_test",
      endpoint: "/api/analytics/replay",
      maxBatchBytes: 1024,
      maxEventsPerBatch: 50,
      flushIntervalMs: 100_000,
    });
    recordOptions.emit({ type: 2, data: { node: { type: 0 } } });
    await waitForAssertion(() => expect(fetchMock).toHaveBeenCalledTimes(1));

    for (let index = 1; index <= 4; index += 1) {
      recordOptions.emit({
        type: 3,
        data: { href: `/event-${index}`, text: "é".repeat(350) },
      });
    }
    firstUpload.resolve(new Response("{}"));
    await waitForAssertion(() => expect(fetchMock).toHaveBeenCalledTimes(4));
    await flushSessionReplay("manual");
    await waitForAssertion(() => expect(fetchMock).toHaveBeenCalledTimes(5));

    const bodies = await Promise.all(
      fetchMock.mock.calls.map(([, init]) =>
        parseReplayUpload(init as RequestInit),
      ),
    );
    expect(bodies.map((body) => body.sequence)).toEqual([0, 1, 2, 3, 4]);
    expect(bodies.slice(1).map((body) => body.events.length)).toEqual([
      1, 1, 1, 1,
    ]);
    for (const body of bodies.slice(1)) {
      expect(
        Buffer.byteLength(JSON.stringify(body.events[0]), "utf8"),
      ).toBeLessThanOrEqual(1024);
    }
    expect(bodies.slice(1).map((body) => body.events[0].data.href)).toEqual([
      "/event-1",
      "/event-2",
      "/event-3",
      "/event-4",
    ]);
  });

  it("bisects a 413 batch and retries both halves without duplicates", async () => {
    const { fetchMock, storage } = installBrowser(
      "https://app.agent-native.com/inbox",
    );
    vi.stubGlobal("CompressionStream", undefined);
    let uploadCalls = 0;
    fetchMock.mockImplementation((input: unknown) => {
      if (String(input).includes("/_agent-native/auth/session")) {
        return Promise.resolve(
          new Response(JSON.stringify({ error: "not authenticated" }), {
            headers: { "Content-Type": "application/json" },
          }),
        );
      }
      uploadCalls += 1;
      return Promise.resolve(
        uploadCalls === 1
          ? new Response("too large", { status: 413 })
          : new Response("{}"),
      );
    });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    let recordOptions: any;
    recordMock.mockImplementation((options) => {
      recordOptions = options;
      return vi.fn();
    });
    const { isSessionReplayActive, startSessionReplay } =
      await freshSessionReplay();

    await startSessionReplay({
      publicKey: "anpk_test",
      endpoint: "/api/analytics/replay",
      maxEventsPerBatch: 4,
      flushIntervalMs: 100_000,
    });
    for (let index = 1; index <= 4; index += 1) {
      recordOptions.emit({ type: 3, data: { href: `/event-${index}` } });
    }
    await waitForAssertion(() => expect(fetchMock).toHaveBeenCalledTimes(3));

    const bodies = await Promise.all(
      fetchMock.mock.calls.map(([, init]) =>
        parseReplayUpload(init as RequestInit),
      ),
    );
    expect(bodies.map((body) => body.sequence)).toEqual([0, 0, 1]);
    expect(
      bodies.map((body) => body.events.map((event: any) => event.data.href)),
    ).toEqual([
      ["/event-1", "/event-2", "/event-3", "/event-4"],
      ["/event-1", "/event-2"],
      ["/event-3", "/event-4"],
    ]);
    expect(
      JSON.parse(storage.get("agent-native.session_replay_id") ?? "{}")
        .sequence,
    ).toBe(2);
    expect(isSessionReplayActive()).toBe(true);
    expect(warn).toHaveBeenCalledWith(
      "[session-replay] splitting oversized upload (HTTP 413)",
      expect.any(Error),
    );
  });

  it("drops only an unsplittable 413 event and continues later retry halves", async () => {
    const { fetchMock, storage } = installBrowser(
      "https://app.agent-native.com/inbox",
    );
    vi.stubGlobal("CompressionStream", undefined);
    let uploadCalls = 0;
    fetchMock.mockImplementation(() => {
      uploadCalls += 1;
      return Promise.resolve(
        uploadCalls <= 3
          ? new Response("too large", { status: 413 })
          : new Response("{}"),
      );
    });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const onUploadRejected = vi.fn();
    let recordOptions: any;
    recordMock.mockImplementation((options) => {
      recordOptions = options;
      return vi.fn();
    });
    const replay = await freshSessionReplay();

    const started = await replay.startSessionReplay({
      publicKey: "anpk_test",
      endpoint: "/api/analytics/replay",
      maxEventsPerBatch: 4,
      flushIntervalMs: 100_000,
      onUploadRejected,
    });
    for (let index = 1; index <= 4; index += 1) {
      recordOptions.emit({ type: 3, data: { href: `/event-${index}` } });
    }
    await waitForAssertion(() => expect(fetchMock).toHaveBeenCalledTimes(5));

    const bodies = await Promise.all(
      fetchMock.mock.calls.map(([, init]) =>
        parseReplayUpload(init as RequestInit),
      ),
    );
    expect(bodies.map((body) => body.sequence)).toEqual([0, 0, 0, 0, 1]);
    expect(
      bodies.map((body) => body.events.map((event: any) => event.data.href)),
    ).toEqual([
      ["/event-1", "/event-2", "/event-3", "/event-4"],
      ["/event-1", "/event-2"],
      ["/event-1"],
      ["/event-2"],
      ["/event-3", "/event-4"],
    ]);
    expect(
      JSON.parse(storage.get("agent-native.session_replay_id") ?? "{}")
        .sequence,
    ).toBe(2);
    expect(replay.isSessionReplayActive()).toBe(true);
    expect(replay.getSessionReplayId()).toBe(started.replayId);
    expect(onUploadRejected).toHaveBeenCalledWith({
      status: 413,
      restartAttempted: false,
      restartSucceeded: false,
      failureReason: "oversized_event",
    });
    expect(warn).toHaveBeenCalledWith(
      "[session-replay] dropping oversized replay event (HTTP 413)",
      expect.any(Error),
    );
  });

  it("quarantines DOM-dependent events after an oversized snapshot until the next snapshot", async () => {
    const { fetchMock } = installBrowser("https://app.agent-native.com/inbox");
    vi.stubGlobal("CompressionStream", undefined);
    fetchMock
      .mockResolvedValueOnce(new Response("too large", { status: 413 }))
      .mockResolvedValue(new Response("{}"));
    vi.spyOn(console, "warn").mockImplementation(() => {});
    let recordOptions: any;
    recordMock.mockImplementation((options) => {
      recordOptions = options;
      return vi.fn();
    });
    const replay = await freshSessionReplay();

    await replay.startSessionReplay({
      publicKey: "anpk_test",
      endpoint: "/api/analytics/replay",
      flushIntervalMs: 100_000,
    });
    recordOptions.emit({
      type: 2,
      data: { node: { type: 0, id: "oversized-root" } },
    });
    await waitForAssertion(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    await tick();

    recordOptions.emit({
      type: 3,
      data: { source: 0, adds: [{ parentId: 1, node: { id: 2 } }] },
    });
    recordOptions.emit({ type: 5, data: { tag: "unsafe-tail" } });
    await tick();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    recordOptions.emit({
      type: 2,
      data: { node: { type: 0, id: "replacement-root" } },
    });
    await waitForAssertion(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    const recovered = await parseReplayUpload(
      fetchMock.mock.calls[1][1] as RequestInit,
    );
    expect(recovered.sequence).toBe(0);
    expect(recovered.events).toEqual([
      { type: 2, data: { node: { type: 0, id: "replacement-root" } } },
    ]);
    expect(replay.isSessionReplayActive()).toBe(true);
  });

  it.each(["pagehide", "manual", "max-duration"] as const)(
    "preserves the final %s reason and unload reservation through a 413 split",
    async (reason) => {
      const { fetchMock, storage } = installBrowser(
        "https://app.agent-native.com/inbox",
      );
      vi.stubGlobal("CompressionStream", undefined);
      let uploadCalls = 0;
      const sequenceAtRequest: number[] = [];
      fetchMock.mockImplementation((input: unknown) => {
        if (String(input).includes("/_agent-native/auth/session")) {
          return Promise.resolve(
            new Response(JSON.stringify({ error: "not authenticated" }), {
              headers: { "Content-Type": "application/json" },
            }),
          );
        }
        sequenceAtRequest.push(
          JSON.parse(storage.get("agent-native.session_replay_id") ?? "{}")
            .sequence ?? 0,
        );
        uploadCalls += 1;
        return Promise.resolve(
          uploadCalls === 1
            ? new Response("too large", { status: 413 })
            : new Response("{}"),
        );
      });
      vi.spyOn(console, "warn").mockImplementation(() => {});
      let recordOptions: any;
      recordMock.mockImplementation((options) => {
        recordOptions = options;
        return vi.fn();
      });
      const replay = await freshSessionReplay();

      await replay.startSessionReplay({
        publicKey: "anpk_test",
        endpoint: "/api/analytics/replay",
        maxEventsPerBatch: 10,
        flushIntervalMs: 100_000,
      });
      for (let index = 1; index <= 4; index += 1) {
        recordOptions.emit({ type: 3, data: { href: `/event-${index}` } });
      }

      if (reason === "pagehide") {
        await replay.flushSessionReplay(reason);
      } else {
        await replay.stopSessionReplay(reason);
      }
      expect(fetchMock).toHaveBeenCalledTimes(3);

      const bodies = await Promise.all(
        fetchMock.mock.calls.map(([, init]) =>
          parseReplayUpload(init as RequestInit),
        ),
      );
      expect(bodies.map((body) => body.sequence)).toEqual([0, 0, 1]);
      expect(bodies.map((body) => body.reason)).toEqual([
        reason,
        reason,
        reason,
      ]);
      expect(bodies.map((body) => body.status)).toEqual([
        "completed",
        "completed",
        "completed",
      ]);
      expect(fetchMock.mock.calls.map(([, init]) => init?.keepalive)).toEqual([
        true,
        true,
        true,
      ]);
      if (reason === "pagehide") {
        expect(sequenceAtRequest).toEqual([1, 1, 2]);
      }
      if (reason === "max-duration") {
        expect(storage.has("agent-native.session_replay_id")).toBe(false);
      } else {
        expect(
          JSON.parse(storage.get("agent-native.session_replay_id") ?? "{}")
            .sequence,
        ).toBe(2);
      }
    },
  );

  it.each([
    { reason: "manual", stop: true },
    { reason: "pagehide", stop: false },
  ] as const)(
    "drains a small $reason tail requested during an active upload",
    async ({ reason, stop }) => {
      const { fetchMock } = installBrowser(
        "https://app.agent-native.com/inbox",
      );
      vi.stubGlobal("CompressionStream", undefined);
      const firstUpload = deferred<Response>();
      fetchMock
        .mockImplementationOnce(() => firstUpload.promise)
        .mockResolvedValue(new Response("{}"));
      let recordOptions: any;
      recordMock.mockImplementation((options) => {
        recordOptions = options;
        return vi.fn();
      });
      const replay = await freshSessionReplay();

      await replay.startSessionReplay({
        publicKey: "anpk_test",
        endpoint: "/api/analytics/replay",
        maxEventsPerBatch: 1,
        flushIntervalMs: 100_000,
      });
      recordOptions.emit({ type: 3, data: { href: "/in-flight" } });
      await waitForAssertion(() => expect(fetchMock).toHaveBeenCalledTimes(1));
      recordOptions.emit({ type: 3, data: { href: "/final-tail" } });

      let settled = false;
      const finalFlush = (
        stop
          ? replay.stopSessionReplay(reason)
          : replay.flushSessionReplay(reason)
      ).then(() => {
        settled = true;
      });
      await tick();
      expect(settled).toBe(false);

      firstUpload.resolve(new Response("{}"));
      await finalFlush;
      expect(fetchMock).toHaveBeenCalledTimes(2);
      const bodies = await Promise.all(
        fetchMock.mock.calls.map(([, init]) =>
          parseReplayUpload(init as RequestInit),
        ),
      );
      expect(bodies.map((body) => body.reason)).toEqual(["max-events", reason]);
      expect(bodies.map((body) => body.status)).toEqual([
        "active",
        "completed",
      ]);
      expect(bodies[1].events[0].data.href).toBe("/final-tail");

      if (!stop) await replay.stopSessionReplay();
    },
  );

  it("retries failed batches without merging newly queued events", async () => {
    const { fetchMock } = installBrowser("https://app.agent-native.com/inbox");
    vi.stubGlobal("CompressionStream", undefined);
    const firstUpload = deferred<Response>();
    let uploadCalls = 0;
    fetchMock.mockImplementation((input: unknown) => {
      if (String(input).includes("/_agent-native/auth/session")) {
        return Promise.resolve(
          new Response(JSON.stringify({ error: "not authenticated" }), {
            headers: { "Content-Type": "application/json" },
          }),
        );
      }
      uploadCalls += 1;
      return uploadCalls === 1
        ? firstUpload.promise
        : Promise.resolve(new Response("{}"));
    });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    let recordOptions: any;
    recordMock.mockImplementation((options) => {
      recordOptions = options;
      return vi.fn();
    });
    const { startSessionReplay, flushSessionReplay } =
      await freshSessionReplay();

    await startSessionReplay({
      publicKey: "anpk_test",
      endpoint: "/api/analytics/replay",
      maxEventsPerBatch: 10,
      flushIntervalMs: 100_000,
    });
    recordOptions.emit({ type: 3, data: { href: "/first" } });
    const firstFlush = flushSessionReplay("max-events");
    await waitForAssertion(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    recordOptions.emit({ type: 3, data: { href: "/second" } });

    firstUpload.resolve(new Response("nope", { status: 500 }));
    await firstFlush;
    await flushSessionReplay("retry");
    await waitForAssertion(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    await flushSessionReplay("manual");
    await waitForAssertion(() => expect(fetchMock).toHaveBeenCalledTimes(3));

    const bodies = await Promise.all(
      fetchMock.mock.calls.map(([, init]) =>
        parseReplayUpload(init as RequestInit),
      ),
    );
    expect(bodies.map((body) => body.sequence)).toEqual([0, 0, 1]);
    expect(bodies[1].events.map((event: any) => event.data.href)).toEqual([
      "/first",
    ]);
    expect(bodies[2].events.map((event: any) => event.data.href)).toEqual([
      "/second",
    ]);
    expect(warn).toHaveBeenCalledWith(
      "[session-replay] upload failed",
      expect.any(Error),
    );
  });

  it("does not retry failed batches on every newly queued event", async () => {
    const { fetchMock } = installBrowser("https://app.agent-native.com/inbox");
    vi.stubGlobal("CompressionStream", undefined);
    fetchMock
      .mockResolvedValueOnce(new Response("nope", { status: 500 }))
      .mockResolvedValue(new Response("{}"));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    let recordOptions: any;
    recordMock.mockImplementation((options) => {
      recordOptions = options;
      return vi.fn();
    });
    const { startSessionReplay, flushSessionReplay } =
      await freshSessionReplay();

    await startSessionReplay({
      publicKey: "anpk_test",
      endpoint: "https://analytics.example.test/session-replay",
      maxEventsPerBatch: 1,
      flushIntervalMs: 100_000,
    });
    recordOptions.emit({ type: 3, data: { href: "/first" } });
    await waitForAssertion(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    await tick();

    recordOptions.emit({ type: 3, data: { href: "/second" } });
    await tick();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await flushSessionReplay("interval");
    await waitForAssertion(() =>
      expect(fetchMock.mock.calls.length).toBeGreaterThanOrEqual(2),
    );
    const bodies = await Promise.all(
      fetchMock.mock.calls.map(([, init]) =>
        parseReplayUpload(init as RequestInit),
      ),
    );
    expect(bodies.map((body) => body.sequence)).toEqual([0, 0, 1]);
    expect(bodies[1].events.map((event: any) => event.data.href)).toEqual([
      "/first",
    ]);
    expect(bodies[2].events.map((event: any) => event.data.href)).toEqual([
      "/second",
    ]);
    expect(warn).toHaveBeenCalledWith(
      "[session-replay] upload failed",
      expect.any(Error),
    );
  });

  it("reserves the next sequence before unload keepalive uploads", async () => {
    const { fetchMock, storage } = installBrowser(
      "https://app.agent-native.com/inbox",
    );
    vi.stubGlobal("CompressionStream", undefined);
    const upload = deferred<Response>();
    fetchMock.mockImplementation((input: unknown) => {
      if (String(input).includes("/_agent-native/auth/session")) {
        return Promise.resolve(
          new Response(JSON.stringify({ error: "not authenticated" }), {
            headers: { "Content-Type": "application/json" },
          }),
        );
      }
      return upload.promise;
    });
    let recordOptions: any;
    recordMock.mockImplementation((options) => {
      recordOptions = options;
      return vi.fn();
    });
    const { startSessionReplay, flushSessionReplay } =
      await freshSessionReplay();

    await startSessionReplay({
      publicKey: "anpk_test",
      endpoint: "https://analytics.example.test/session-replay",
      maxEventsPerBatch: 50,
      flushIntervalMs: 100_000,
    });
    recordOptions.emit({ type: 3, data: { href: "/leaving" } });
    const flush = flushSessionReplay("pagehide");
    await waitForAssertion(() => expect(fetchMock).toHaveBeenCalledTimes(1));

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(init.keepalive).toBe(true);
    expect(
      JSON.parse(storage.get("agent-native.session_replay_id") ?? "{}")
        .sequence,
    ).toBe(1);

    upload.resolve(new Response("{}"));
    await flush;
  });

  it("reserves the next sequence before visibility-hidden keepalive uploads", async () => {
    const { fetchMock, storage } = installBrowser(
      "https://app.agent-native.com/inbox",
    );
    vi.stubGlobal("CompressionStream", undefined);
    const upload = deferred<Response>();
    fetchMock.mockImplementation((input: unknown) => {
      if (String(input).includes("/_agent-native/auth/session")) {
        return Promise.resolve(
          new Response(JSON.stringify({ error: "not authenticated" }), {
            headers: { "Content-Type": "application/json" },
          }),
        );
      }
      return upload.promise;
    });
    let recordOptions: any;
    recordMock.mockImplementation((options) => {
      recordOptions = options;
      return vi.fn();
    });
    const { startSessionReplay, flushSessionReplay } =
      await freshSessionReplay();

    await startSessionReplay({
      publicKey: "anpk_test",
      endpoint: "https://analytics.example.test/session-replay",
      maxEventsPerBatch: 50,
      flushIntervalMs: 100_000,
    });
    recordOptions.emit({ type: 3, data: { href: "/hidden" } });
    const flush = flushSessionReplay("visibility-hidden");
    await waitForAssertion(() => expect(fetchMock).toHaveBeenCalledTimes(1));

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(init.keepalive).toBe(true);
    expect(
      JSON.parse(storage.get("agent-native.session_replay_id") ?? "{}")
        .sequence,
    ).toBe(1);

    upload.resolve(new Response("{}"));
    await flush;
  });

  it("rolls back and retries failed unload keepalive reservations", async () => {
    const { fetchMock, storage } = installBrowser(
      "https://app.agent-native.com/inbox",
    );
    vi.stubGlobal("CompressionStream", undefined);
    fetchMock
      .mockResolvedValueOnce(new Response("nope", { status: 500 }))
      .mockResolvedValue(new Response("{}"));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    let recordOptions: any;
    recordMock.mockImplementation((options) => {
      recordOptions = options;
      return vi.fn();
    });
    const { startSessionReplay, flushSessionReplay } =
      await freshSessionReplay();

    await startSessionReplay({
      publicKey: "anpk_test",
      endpoint: "https://analytics.example.test/session-replay",
      maxEventsPerBatch: 50,
      flushIntervalMs: 100_000,
    });
    recordOptions.emit({ type: 3, data: { href: "/bfcache" } });
    await flushSessionReplay("pagehide");
    expect(
      JSON.parse(storage.get("agent-native.session_replay_id") ?? "{}")
        .sequence,
    ).toBe(0);

    await flushSessionReplay("retry");
    await waitForAssertion(() => expect(fetchMock).toHaveBeenCalledTimes(2));

    const bodies = await Promise.all(
      fetchMock.mock.calls.map(([, init]) =>
        parseReplayUpload(init as RequestInit),
      ),
    );
    expect(bodies.map((body) => body.sequence)).toEqual([0, 0]);
    expect(bodies[1].events.map((event: any) => event.data.href)).toEqual([
      "/bfcache",
    ]);
    expect(
      JSON.parse(storage.get("agent-native.session_replay_id") ?? "{}")
        .sequence,
    ).toBe(1);
    expect(warn).toHaveBeenCalledWith(
      "[session-replay] upload failed",
      expect.any(Error),
    );
  });

  it.each([
    { reason: "interval", maxEventsPerBatch: 50 },
    { reason: "max-events", maxEventsPerBatch: 1 },
  ] as const)(
    "resumes past a $reason keepalive chunk still in flight when the page unloaded",
    async ({ reason, maxEventsPerBatch }) => {
      vi.useFakeTimers();
      try {
        const { fetchMock, fireWindowEvent } = installBrowser(
          "https://app.agent-native.com/inbox",
        );
        const recordOptions: any[] = [];
        recordMock.mockImplementation((options) => {
          recordOptions.push(options);
          return vi.fn();
        });
        const options = {
          publicKey: "anpk_test",
          endpoint: "https://analytics.example.test/session-replay",
          maxEventsPerBatch,
          flushIntervalMs: 5_000,
        };
        const first = await freshSessionReplay();
        await first.startSessionReplay(options);
        // The server stores this chunk, but the page navigates away before the
        // response arrives, so this page never sees it settle.
        fetchMock.mockImplementationOnce(() => new Promise<Response>(() => {}));

        recordOptions[0].emit({
          type: 3,
          data: { href: "/before-navigation" },
        });
        await vi.advanceTimersByTimeAsync(5_000);
        expect(fetchMock).toHaveBeenCalledTimes(1);
        const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
        expect(init.keepalive).toBe(true);

        recordOptions[0].emit({ type: 3, data: { href: "/navigating" } });
        fireWindowEvent("pagehide", { persisted: false });
        await vi.advanceTimersByTimeAsync(0);
        expect(fetchMock).toHaveBeenCalledTimes(1);

        delete (globalThis as any)[replayStateKey];
        const second = await freshSessionReplay();
        await second.startSessionReplay(options);
        recordOptions[1].emit({ type: 2, data: { href: "/next-page" } });
        await vi.advanceTimersByTimeAsync(0);
        expect(fetchMock).toHaveBeenCalledTimes(2);

        const bodies = await Promise.all(
          fetchMock.mock.calls.map(([, init]) =>
            parseReplayUpload(init as RequestInit),
          ),
        );
        expect(bodies.map((body) => body.reason)).toEqual([
          reason,
          "full-snapshot",
        ]);
        expect(bodies[1].replayId).toBe(bodies[0].replayId);
        expect(bodies.map((body) => body.sequence)).toEqual([0, 1]);

        await second.stopSessionReplay();
      } finally {
        vi.useRealTimers();
      }
    },
  );

  it("resumes past a chunk too large for keepalive still in flight when the page unloaded", async () => {
    vi.useFakeTimers();
    try {
      const { fetchMock, fireWindowEvent } = installBrowser(
        "https://app.agent-native.com/inbox",
      );
      const recordOptions: any[] = [];
      recordMock.mockImplementation((options) => {
        recordOptions.push(options);
        return vi.fn();
      });
      const options = {
        publicKey: "anpk_test",
        endpoint: "https://analytics.example.test/session-replay",
        maxEventsPerBatch: 50,
        flushIntervalMs: 5_000,
      };
      const first = await freshSessionReplay();
      await first.startSessionReplay(options);
      // Navigation cancels this request, but the server already has its body
      // and stores the chunk.
      fetchMock.mockImplementationOnce(() => new Promise<Response>(() => {}));

      recordOptions[0].emit({
        type: 2,
        data: {
          node: {
            type: 2,
            tagName: "html",
            childNodes: [{ type: 3, textContent: "x".repeat(70 * 1024) }],
          },
        },
      });
      await vi.advanceTimersByTimeAsync(0);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
      expect(init.keepalive).toBe(false);

      fireWindowEvent("pagehide", { persisted: false });
      await vi.advanceTimersByTimeAsync(0);

      delete (globalThis as any)[replayStateKey];
      const second = await freshSessionReplay();
      await second.startSessionReplay(options);
      recordOptions[1].emit({ type: 2, data: { href: "/next-page" } });
      await vi.advanceTimersByTimeAsync(0);
      expect(fetchMock).toHaveBeenCalledTimes(2);

      const bodies = await Promise.all(
        fetchMock.mock.calls.map(([, init]) =>
          parseReplayUpload(init as RequestInit),
        ),
      );
      expect(bodies[1].replayId).toBe(bodies[0].replayId);
      expect(bodies.map((body) => body.sequence)).toEqual([0, 1]);

      await second.stopSessionReplay();
    } finally {
      vi.useRealTimers();
    }
  });

  it.each(["pagehide", "pagehide-persisted", "visibility-hidden"])(
    "does not start a %s upload too large for keepalive",
    async (reason) => {
      const { fetchMock, storage } = installBrowser(
        "https://app.agent-native.com/inbox",
      );
      const storedSequence = () =>
        JSON.parse(storage.get("agent-native.session_replay_id") ?? "{}")
          .sequence;
      let recordOptions: any;
      recordMock.mockImplementation((options) => {
        recordOptions = options;
        return vi.fn();
      });
      const { startSessionReplay, flushSessionReplay } =
        await freshSessionReplay();

      await startSessionReplay({
        publicKey: "anpk_test",
        endpoint: "https://analytics.example.test/session-replay",
        maxBatchBytes: 256 * 1024,
        maxEventsPerBatch: 50,
        flushIntervalMs: 100_000,
      });
      recordOptions.emit({
        type: 3,
        data: { href: "/leaving", text: "x".repeat(70 * 1024) },
      });
      await flushSessionReplay(reason);

      expect(fetchMock).not.toHaveBeenCalled();
      expect(storedSequence()).toBe(0);

      // A page that survives sends the events under the same index.
      await flushSessionReplay("interval");
      expect(fetchMock).toHaveBeenCalledTimes(1);
      const upload = await parseReplayUpload(
        fetchMock.mock.calls[0]?.[1] as RequestInit,
      );
      expect(upload.sequence).toBe(0);
      expect(JSON.stringify(upload.events)).toContain("/leaving");
      expect(storedSequence()).toBe(1);
    },
  );

  it.each(["visibility-hidden", "pagehide"])(
    "does not start an upload too large for keepalive when %s arrives while it is compressed",
    async (reason) => {
      const { fetchMock, storage } = installBrowser(
        "https://app.agent-native.com/inbox",
      );
      vi.stubGlobal("CompressionStream", undefined);
      const storedSequence = () =>
        JSON.parse(storage.get("agent-native.session_replay_id") ?? "{}")
          .sequence;
      let recordOptions: any;
      recordMock.mockImplementation((options) => {
        recordOptions = options;
        return vi.fn();
      });
      const { startSessionReplay, flushSessionReplay } =
        await freshSessionReplay();

      await startSessionReplay({
        publicKey: "anpk_test",
        endpoint: "/api/analytics/replay",
        maxBatchBytes: 256 * 1024,
        maxEventsPerBatch: 50,
        flushIntervalMs: 100_000,
      });
      recordOptions.emit({
        type: 3,
        data: { href: "/leaving", text: "x".repeat(70 * 1024) },
      });
      const intervalFlush = flushSessionReplay("interval");
      const leaveFlush = flushSessionReplay(reason);
      await Promise.all([intervalFlush, leaveFlush]);

      expect(fetchMock).not.toHaveBeenCalled();
      expect(storedSequence()).toBe(0);
    },
  );

  it.each([
    ["visibility-hidden", "pagehide"],
    ["pagehide", "visibility-hidden"],
  ])(
    "leaves no gap when a page with an upload too large for keepalive fires %s, then %s",
    async (firstReason, secondReason) => {
      const { fetchMock } = installBrowser(
        "https://app.agent-native.com/inbox",
      );
      const recordOptions: any[] = [];
      recordMock.mockImplementation((options) => {
        recordOptions.push(options);
        return vi.fn();
      });
      const options = {
        publicKey: "anpk_test",
        endpoint: "https://analytics.example.test/session-replay",
        maxBatchBytes: 256 * 1024,
        maxEventsPerBatch: 50,
        flushIntervalMs: 100_000,
      };
      const first = await freshSessionReplay();
      await first.startSessionReplay(options);
      recordOptions[0].emit({
        type: 3,
        data: { href: "/leaving", text: "x".repeat(70 * 1024) },
      });
      await first.flushSessionReplay(firstReason);
      await first.flushSessionReplay(secondReason);
      expect(fetchMock).not.toHaveBeenCalled();

      delete (globalThis as any)[replayStateKey];
      const second = await freshSessionReplay();
      await second.startSessionReplay(options);
      recordOptions[1].emit({ type: 3, data: { href: "/next-page" } });
      await second.flushSessionReplay("interval");
      expect(fetchMock).toHaveBeenCalledTimes(1);
      const upload = await parseReplayUpload(
        fetchMock.mock.calls[0]?.[1] as RequestInit,
      );
      expect(upload.sequence).toBe(0);

      await second.stopSessionReplay();
    },
  );

  it.each([
    { kind: "keepalive", text: "", keepalive: true },
    { kind: "larger", text: "x".repeat(70 * 1024), keepalive: false },
  ])(
    "rolls back the reservation when a $kind upload fails in the page",
    async ({ text, keepalive }) => {
      const { fetchMock, storage } = installBrowser(
        "https://app.agent-native.com/inbox",
      );
      const storedSequence = () =>
        JSON.parse(storage.get("agent-native.session_replay_id") ?? "{}")
          .sequence;
      const firstUpload = deferred<Response>();
      fetchMock.mockImplementationOnce(() => firstUpload.promise);
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      let recordOptions: any;
      recordMock.mockImplementation((options) => {
        recordOptions = options;
        return vi.fn();
      });
      const { startSessionReplay, flushSessionReplay } =
        await freshSessionReplay();

      await startSessionReplay({
        publicKey: "anpk_test",
        endpoint: "https://analytics.example.test/session-replay",
        maxBatchBytes: 256 * 1024,
        maxEventsPerBatch: 50,
        flushIntervalMs: 100_000,
      });
      recordOptions.emit({ type: 3, data: { href: "/first", text } });
      const flush = flushSessionReplay("interval");
      await waitForAssertion(() => expect(fetchMock).toHaveBeenCalledTimes(1));
      expect((fetchMock.mock.calls[0]?.[1] as RequestInit).keepalive).toBe(
        keepalive,
      );
      expect(storedSequence()).toBe(1);

      firstUpload.reject(new TypeError("Failed to fetch"));
      await flush;
      expect(storedSequence()).toBe(0);

      await flushSessionReplay("interval");
      expect(fetchMock).toHaveBeenCalledTimes(2);
      const bodies = await Promise.all(
        fetchMock.mock.calls.map(([, init]) =>
          parseReplayUpload(init as RequestInit),
        ),
      );
      expect(bodies.map((body) => body.sequence)).toEqual([0, 0]);
      expect(bodies[1].events.map((event: any) => event.data.href)).toEqual([
        "/first",
      ]);
      expect(storedSequence()).toBe(1);
      expect(warn).toHaveBeenCalledWith(
        "[session-replay] upload failed",
        expect.any(Error),
      );
    },
  );

  it("passes custom rrweb event sampling through to the recorder", async () => {
    installBrowser("https://app.agent-native.com/inbox");
    let recordOptions: any;
    recordMock.mockImplementation((options) => {
      recordOptions = options;
      return vi.fn();
    });
    const { startSessionReplay, stopSessionReplay } =
      await freshSessionReplay();

    const sampling = { mousemove: false, scroll: 250, input: "last" };
    await startSessionReplay({
      publicKey: "anpk_test",
      endpoint: "https://analytics.example.test/session-replay",
      eventSampling: sampling,
    });

    expect(recordOptions.sampling).toBe(sampling);
    stopSessionReplay();
  });

  it("continues replay sequence across reloads for the same replay id", async () => {
    const { fetchMock } = installBrowser("https://app.agent-native.com/inbox", {
      email: "dev@example.com",
      userId: "auth-user-1",
      name: "Dev User",
      orgId: "org_123",
    });
    const recordOptions: any[] = [];
    recordMock.mockImplementation((options) => {
      recordOptions.push(options);
      return vi.fn();
    });
    const endpoint = "https://analytics.example.test/session-replay";
    const first = await freshSessionReplay();

    await first.startSessionReplay({
      publicKey: "anpk_test",
      endpoint,
      maxEventsPerBatch: 1,
      flushIntervalMs: 100_000,
    });
    recordOptions[0].emit({ type: 3, data: { href: "/first" } });
    await waitForAssertion(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    first.stopSessionReplay();
    await tick();

    delete (globalThis as any)[replayStateKey];
    const second = await freshSessionReplay();
    await second.startSessionReplay({
      publicKey: "anpk_test",
      endpoint,
      maxEventsPerBatch: 1,
      flushIntervalMs: 100_000,
    });
    recordOptions[1].emit({ type: 3, data: { href: "/second" } });
    await waitForAssertion(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    second.stopSessionReplay();

    const bodies = await Promise.all(
      fetchMock.mock.calls.map(([, init]) =>
        parseReplayUpload(init as RequestInit),
      ),
    );
    expect(bodies.map((body) => body.sequence)).toEqual([0, 1]);
    expect(new Set(bodies.map((body) => body.replayId)).size).toBe(1);
  });

  it("keeps replay identity per tab and clears the legacy shared record", async () => {
    const { localStorage, storage } = installBrowser();
    localStorage.set(
      "agent-native.session_replay_id",
      JSON.stringify({
        sessionId: "legacy-session",
        replayId: "legacy-shared-replay",
        startedAtMs: 1,
        sequence: 12,
      }),
    );
    recordMock.mockReturnValue(vi.fn());
    const { startSessionReplay } = await freshSessionReplay();

    const result = await startSessionReplay({ publicKey: "anpk_test" });

    expect(result.replayId).not.toBe("legacy-shared-replay");
    expect(localStorage.has("agent-native.session_replay_id")).toBe(false);
    expect(
      JSON.parse(storage.get("agent-native.session_replay_id") ?? "{}")
        .replayId,
    ).toBe(result.replayId);
  });

  it("restarts once with a fresh replay identity after a definitive 409 conflict", async () => {
    const { fetchMock, storage, localStorage } = installBrowser();
    localStorage.set("agent-native.session_id", "sample-in");
    localStorage.set("agent-native.session_last_activity", String(Date.now()));
    vi.stubGlobal("CompressionStream", undefined);
    const conflictResponse = deferred<Response>();
    fetchMock
      .mockImplementationOnce(() => conflictResponse.promise)
      .mockResolvedValue(new Response("{}"));
    const stops: Array<ReturnType<typeof vi.fn>> = [];
    const recordOptions: any[] = [];
    recordMock.mockImplementation((options) => {
      recordOptions.push(options);
      const stop = vi.fn();
      stops.push(stop);
      return stop;
    });
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const onUploadRejected = vi.fn();
    const onUploadRejectedWithAttemptId = vi.fn();
    const onRecordingStarted = vi.fn();
    const replay = await freshSessionReplay();
    const first = await replay.startSessionReplay({
      publicKey: "anpk_test",
      sampleRate: 0.5,
      maxEventsPerBatch: 1,
      flushIntervalMs: 100_000,
      console: { maxEvents: 7 },
      network: {
        maxEvents: 9,
        captureErrorBodies: false,
        maxErrorBodyLength: 123,
      },
      onUploadRejected,
      onUploadRejectedWithAttemptId,
      onRecordingStarted,
    });
    const initialNormalizedOptions = (globalThis as any)[replayStateKey]
      .options;

    recordOptions[0].emit({ type: 3, data: { href: "/conflicting" } });
    await waitForAssertion(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const rejectedUpload = await parseReplayUpload(
      fetchMock.mock.calls[0][1] as RequestInit,
    );
    expect(rejectedUpload.sessionId).toBe("sample-in");

    localStorage.set("agent-native.session_id", "a");
    localStorage.set("agent-native.session_last_activity", String(Date.now()));
    conflictResponse.resolve(new Response("conflict", { status: 409 }));

    await waitForAssertion(() => expect(recordOptions).toHaveLength(2));
    await waitForAssertion(() => expect(onUploadRejected).toHaveBeenCalled());

    expect(replay.isSessionReplayActive()).toBe(true);
    expect(stops[0]).toHaveBeenCalledTimes(1);
    const recoveredState = (globalThis as any)[replayStateKey];
    expect(recoveredState.options).toBe(initialNormalizedOptions);
    expect(recoveredState.options.console).toMatchObject({ maxEvents: 7 });
    expect(recoveredState.options.network).toMatchObject({
      maxEvents: 9,
      captureErrorBodies: false,
      maxErrorBodyLength: 123,
    });
    const restarted = JSON.parse(
      storage.get("agent-native.session_replay_id") ?? "{}",
    );
    expect(restarted.replayId).not.toBe(first.replayId);
    expect(onRecordingStarted).toHaveBeenNthCalledWith(1, first.replayId);
    expect(onRecordingStarted).toHaveBeenNthCalledWith(2, restarted.replayId);
    expect(onUploadRejected).toHaveBeenCalledWith({
      status: 409,
      restartAttempted: true,
      restartSucceeded: true,
    });
    expect(onUploadRejectedWithAttemptId).toHaveBeenCalledWith(
      {
        status: 409,
        restartAttempted: true,
        restartSucceeded: true,
      },
      rejectedUpload.replayId,
    );

    recordOptions[1].emit({ type: 3, data: { href: "/recovered" } });
    await waitForAssertion(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    const recoveredUpload = await parseReplayUpload(
      fetchMock.mock.calls[1][1] as RequestInit,
    );
    expect(recoveredUpload.sessionId).toBe("a");
  });

  it("does not loop automatic restarts when every fresh identity receives 409", async () => {
    const { fetchMock, storage } = installBrowser();
    vi.stubGlobal("CompressionStream", undefined);
    fetchMock.mockResolvedValue(new Response("conflict", { status: 409 }));
    const stops: Array<ReturnType<typeof vi.fn>> = [];
    const recordOptions: any[] = [];
    recordMock.mockImplementation((options) => {
      recordOptions.push(options);
      const stop = vi.fn();
      stops.push(stop);
      return stop;
    });
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const replay = await freshSessionReplay();
    await replay.startSessionReplay({
      publicKey: "anpk_test",
      maxEventsPerBatch: 1,
      flushIntervalMs: 100_000,
    });

    recordOptions[0].emit({ type: 3, data: { href: "/first-conflict" } });
    await waitForAssertion(() => expect(recordOptions).toHaveLength(2));
    recordOptions[1].emit({ type: 3, data: { href: "/second-conflict" } });
    await waitForAssertion(() =>
      expect(replay.isSessionReplayActive()).toBe(false),
    );

    expect(recordOptions).toHaveLength(2);
    expect(stops).toHaveLength(2);
    expect(stops.every((stop) => stop.mock.calls.length === 1)).toBe(true);
    expect(storage.has("agent-native.session_replay_id")).toBe(false);
  });

  it("allows a later caller-initiated recording episode to recover from one conflict", async () => {
    const { fetchMock } = installBrowser();
    vi.stubGlobal("CompressionStream", undefined);
    fetchMock.mockResolvedValue(new Response("conflict", { status: 409 }));
    const recordOptions: any[] = [];
    recordMock.mockImplementation((options) => {
      recordOptions.push(options);
      return vi.fn();
    });
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const replay = await freshSessionReplay();
    await replay.startSessionReplay({
      publicKey: "anpk_test",
      maxEventsPerBatch: 1,
      flushIntervalMs: 100_000,
    });

    recordOptions[0].emit({ type: 3, data: { href: "/episode-one" } });
    await waitForAssertion(() => expect(recordOptions).toHaveLength(2));
    recordOptions[1].emit({ type: 3, data: { href: "/episode-one-retry" } });
    await waitForAssertion(() =>
      expect(replay.isSessionReplayActive()).toBe(false),
    );

    await replay.startSessionReplay({
      publicKey: "anpk_test",
      maxEventsPerBatch: 1,
      flushIntervalMs: 100_000,
    });
    recordOptions[2].emit({ type: 3, data: { href: "/episode-two" } });

    await waitForAssertion(() => expect(recordOptions).toHaveLength(4));
    expect(replay.isSessionReplayActive()).toBe(true);
    await replay.stopSessionReplay();
  });

  it.each([
    { label: "an explicit stop", action: "stop" as const },
    { label: "a pagehide final flush", action: "pagehide" as const },
  ])("does not restart after a 409 during $label", async ({ action }) => {
    const { fetchMock, storage } = installBrowser();
    vi.stubGlobal("CompressionStream", undefined);
    fetchMock.mockResolvedValue(new Response("conflict", { status: 409 }));
    const stops: Array<ReturnType<typeof vi.fn>> = [];
    const recordOptions: any[] = [];
    recordMock.mockImplementation((options) => {
      recordOptions.push(options);
      const stop = vi.fn();
      stops.push(stop);
      return stop;
    });
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const onUploadRejected = vi.fn();
    const replay = await freshSessionReplay();
    await replay.startSessionReplay({
      publicKey: "anpk_test",
      flushIntervalMs: 100_000,
      onUploadRejected,
    });

    recordOptions[0].emit({ type: 3, data: { href: "/final" } });
    if (action === "stop") {
      await replay.stopSessionReplay();
    } else {
      await replay.flushSessionReplay("pagehide");
    }

    expect(recordOptions).toHaveLength(1);
    expect(stops).toHaveLength(1);
    expect(stops[0]).toHaveBeenCalledTimes(1);
    expect(replay.isSessionReplayActive()).toBe(false);
    expect(storage.has("agent-native.session_replay_id")).toBe(false);
    expect(onUploadRejected).toHaveBeenCalledWith({
      status: 409,
      restartAttempted: false,
      restartSucceeded: false,
    });
  });

  it("retries failed replay uploads without advancing the sequence", async () => {
    const { fetchMock, storage } = installBrowser(
      "https://app.agent-native.com/inbox",
    );
    fetchMock
      .mockResolvedValueOnce(new Response("nope", { status: 500 }))
      .mockResolvedValue(new Response("{}"));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    let recordOptions: any;
    recordMock.mockImplementation((options) => {
      recordOptions = options;
      return vi.fn();
    });
    const { startSessionReplay, flushSessionReplay } =
      await freshSessionReplay();

    await startSessionReplay({
      publicKey: "anpk_test",
      endpoint: "/api/analytics/replay",
      maxEventsPerBatch: 1,
      flushIntervalMs: 100_000,
    });
    recordOptions.emit({ type: 3, data: { href: "/first" } });
    await waitForAssertion(() => expect(fetchMock).toHaveBeenCalledTimes(1));

    await flushSessionReplay("retry");
    await waitForAssertion(() => expect(fetchMock).toHaveBeenCalledTimes(2));

    recordOptions.emit({ type: 3, data: { href: "/second" } });
    await waitForAssertion(() => expect(fetchMock).toHaveBeenCalledTimes(3));

    const bodies = await Promise.all(
      fetchMock.mock.calls.map(([, init]) =>
        parseReplayUpload(init as RequestInit),
      ),
    );
    expect(bodies.map((body) => body.sequence)).toEqual([0, 0, 1]);
    expect(bodies[1].events[0].data.href).toBe("/first");
    expect(bodies[2].events[0].data.href).toBe("/second");
    expect(
      JSON.parse(storage.get("agent-native.session_replay_id") ?? "{}")
        .sequence,
    ).toBe(2);
    expect(warn).toHaveBeenCalledWith(
      "[session-replay] upload failed",
      expect.any(Error),
    );
  });

  it("gives two tabs on the same analytics session different replayIds", async () => {
    const tab1 = installBrowser("https://app.agent-native.com/inbox");
    recordMock.mockImplementation(() => vi.fn());
    const first = await freshSessionReplay();
    const firstResult = await first.startSessionReplay({
      publicKey: "anpk_test",
      endpoint: "https://analytics.example.test/session-replay",
      flushIntervalMs: 100_000,
    });
    expect(firstResult.started).toBe(true);
    await first.stopSessionReplay();

    const sharedSessionId = tab1.localStorage.get("agent-native.session_id");
    const sharedLastActivity = tab1.localStorage.get(
      "agent-native.session_last_activity",
    );
    expect(sharedSessionId).toBeTruthy();

    delete (globalThis as any)[replayStateKey];
    const tab2 = installBrowser("https://app.agent-native.com/inbox");
    tab2.localStorage.set("agent-native.session_id", sharedSessionId!);
    tab2.localStorage.set(
      "agent-native.session_last_activity",
      sharedLastActivity!,
    );
    recordMock.mockImplementation(() => vi.fn());
    const second = await freshSessionReplay();
    const secondResult = await second.startSessionReplay({
      publicKey: "anpk_test",
      endpoint: "https://analytics.example.test/session-replay",
      flushIntervalMs: 100_000,
    });

    expect(secondResult.started).toBe(true);
    expect(secondResult.sessionId).toBe(firstResult.sessionId);
    expect(secondResult.replayId).toBeTruthy();
    expect(secondResult.replayId).not.toBe(firstResult.replayId);
    await second.stopSessionReplay();
  });

  it("resumes the same replayId from sessionStorage after a simulated reload in the same tab", async () => {
    const { storage } = installBrowser("https://app.agent-native.com/inbox");
    recordMock.mockImplementation(() => vi.fn());
    const first = await freshSessionReplay();
    const firstResult = await first.startSessionReplay({
      publicKey: "anpk_test",
      endpoint: "https://analytics.example.test/session-replay",
      flushIntervalMs: 100_000,
    });
    expect(firstResult.started).toBe(true);
    await first.stopSessionReplay();

    expect(
      JSON.parse(storage.get("agent-native.session_replay_id") ?? "{}")
        .replayId,
    ).toBe(firstResult.replayId);

    delete (globalThis as any)[replayStateKey];
    const second = await freshSessionReplay();
    const secondResult = await second.startSessionReplay({
      publicKey: "anpk_test",
      endpoint: "https://analytics.example.test/session-replay",
      flushIntervalMs: 100_000,
    });

    expect(secondResult.started).toBe(true);
    expect(secondResult.replayId).toBe(firstResult.replayId);
    await second.stopSessionReplay();
  });

  it("starts a separate signed-in replay when the same tab resumes after sign-in", async () => {
    const { fetchMock, location, storage } = installBrowser(
      "https://app.agent-native.com/signup",
    );
    const recordOptions: any[] = [];
    recordMock.mockImplementation((options) => {
      recordOptions.push(options);
      return vi.fn();
    });

    const first = await freshSessionReplay();
    const firstResult = await first.startSessionReplay({
      publicKey: "anpk_test",
      endpoint: "https://analytics.example.test/session-replay",
      extraProperties: {
        capture_context: "pre_auth",
        pre_auth_base_path: "/app",
        userId: "qa+auth@example.test",
        userEmail: "qa+auth@example.test",
        userName: "QA User",
        orgId: "org-123",
        safeProperty: "retained",
        nested: {
          email: "qa+auth@example.test",
          accountEmail: "account@example.test",
          recipientEmail: "recipient@example.test",
          customerId: "customer-123",
          password: "secret-password",
          accessToken: "secret-token",
          authResponse: { userId: "auth-user-1" },
          verificationCode: "one-time-code",
          callbackUrl: "https://app.example.test?code=one-time-code",
          nonce: "opaque-nonce",
          retained: "safe",
          arrayOfArrays: [
            [
              {
                userEmail: "qa+auth@example.test",
                accessToken: "secret-token",
                retained: "safe",
              },
            ],
          ],
        },
      },
      maxEventsPerBatch: 1,
      flushIntervalMs: 100_000,
    });
    expect(firstResult.started).toBe(true);
    recordOptions[0].emit({ type: 3, data: { href: "/signup" } });
    await waitForAssertion(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const firstBody = await parseReplayUpload(
      fetchMock.mock.calls[0]?.[1] as RequestInit,
    );
    expect(firstBody).toMatchObject({
      properties: {
        safeProperty: "retained",
        nested: {
          retained: "safe",
          arrayOfArrays: [[{ retained: "safe" }]],
        },
      },
    });
    expect(firstBody.properties).not.toHaveProperty("capture_context");
    expect(firstBody.properties).not.toHaveProperty("pre_auth_base_path");
    expect(firstBody).not.toHaveProperty("userId");
    expect(firstBody).not.toHaveProperty("userEmail");
    expect(JSON.stringify(firstBody)).not.toMatch(
      /qa\+auth@example\.test|QA User|org-123|account@example\.test|recipient@example\.test|customer-123|secret-password|secret-token|auth-user-1|one-time-code|opaque-nonce/,
    );
    await first.stopSessionReplay();

    const storedSession = JSON.parse(
      storage.get("agent-native.session_replay_id") ?? "{}",
    );
    expect(storedSession).toMatchObject({
      replayId: firstResult.replayId,
      captureContext: "pre_auth",
      suppressIdentityInProperties: true,
    });

    delete (globalThis as any)[replayStateKey];
    setLocation(location, "https://app.agent-native.com/inbox");
    const second = await freshSessionReplay();
    const secondResult = await second.startSessionReplay({
      publicKey: "anpk_test",
      endpoint: "https://analytics.example.test/session-replay",
      requireSignedInUser: true,
      extraProperties: {
        userId: "qa+auth@example.test",
        userEmail: "qa+auth@example.test",
        safeProperty: "retained",
      },
      maxEventsPerBatch: 1,
      flushIntervalMs: 100_000,
    });

    expect(secondResult.started).toBe(true);
    expect(secondResult.replayId).not.toBe(firstResult.replayId);
    recordOptions[1].emit({ type: 3, data: { href: "/inbox" } });
    await waitForAssertion(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    const secondBody = await parseReplayUpload(
      fetchMock.mock.calls[1]?.[1] as RequestInit,
    );

    expect(secondBody).toMatchObject({
      userId: "qa+auth@example.test",
      userEmail: "qa+auth@example.test",
      properties: {
        safeProperty: "retained",
      },
    });
    expect(secondBody.properties).not.toHaveProperty("capture_context");
    expect(JSON.stringify(secondBody.properties)).toContain(
      "qa+auth@example.test",
    );
    expect(
      JSON.parse(storage.get("agent-native.session_replay_id") ?? "{}"),
    ).not.toHaveProperty("captureContext");
    expect(
      JSON.parse(storage.get("agent-native.session_replay_id") ?? "{}"),
    ).not.toHaveProperty("suppressIdentityInProperties");
    await second.stopSessionReplay();
  });

  it("starts a separate pre-auth replay when the same tab enters auth", async () => {
    const { fetchMock, location, storage } = installBrowser(
      "https://app.agent-native.com/inbox",
    );
    const recordOptions: any[] = [];
    recordMock.mockImplementation((options) => {
      recordOptions.push(options);
      return vi.fn();
    });

    const first = await freshSessionReplay();
    const firstResult = await first.startSessionReplay({
      publicKey: "anpk_test",
      endpoint: "https://analytics.example.test/session-replay",
      requireSignedInUser: true,
      extraProperties: { userEmail: "qa+auth@example.test" },
      maxEventsPerBatch: 1,
      flushIntervalMs: 100_000,
    });
    expect(firstResult.started).toBe(true);
    recordOptions[0].emit({ type: 3, data: { href: "/inbox" } });
    await waitForAssertion(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    await first.stopSessionReplay();

    delete (globalThis as any)[replayStateKey];
    setLocation(location, "https://app.agent-native.com/signup");
    const second = await freshSessionReplay();
    const secondResult = await second.startSessionReplay({
      publicKey: "anpk_test",
      endpoint: "https://analytics.example.test/session-replay",
      extraProperties: { capture_context: "pre_auth" },
      maxEventsPerBatch: 1,
      flushIntervalMs: 100_000,
    });

    expect(secondResult.started).toBe(true);
    expect(secondResult.replayId).not.toBe(firstResult.replayId);
    expect(secondResult.sessionId).toBe(firstResult.sessionId);
    expect(
      JSON.parse(storage.get("agent-native.session_replay_id") ?? "{}"),
    ).toMatchObject({
      replayId: secondResult.replayId,
      captureContext: "pre_auth",
      suppressIdentityInProperties: true,
    });
    recordOptions[1].emit({ type: 3, data: { href: "/signup" } });
    await waitForAssertion(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    const resumedBody = await parseReplayUpload(
      fetchMock.mock.calls[1]?.[1] as RequestInit,
    );
    expect(resumedBody.properties).not.toHaveProperty("capture_context");
    expect(resumedBody.properties).not.toHaveProperty("pre_auth_base_path");
    expect(resumedBody.userId).toBeUndefined();
    expect(resumedBody.userEmail).toBeUndefined();
    await second.stopSessionReplay();
  });

  it("keeps the recorder's auth boundary when a stale pre-auth page flushes after bfcache restore", async () => {
    const { fetchMock, location, storage, fireWindowEvent } = installBrowser(
      "https://app.agent-native.com/signup",
    );
    const recordOptions: any[] = [];
    recordMock.mockImplementation((options) => {
      recordOptions.push(options);
      return vi.fn();
    });

    const stalePage = await freshSessionReplay();
    const anonymous = await stalePage.startSessionReplay({
      publicKey: "anpk_test",
      endpoint: "https://analytics.example.test/session-replay",
      extraProperties: { capture_context: "pre_auth" },
      maxEventsPerBatch: 1,
      flushIntervalMs: 100_000,
    });
    expect(anonymous.started).toBe(true);
    recordOptions[0].emit({ type: 3, data: { href: "/signup" } });
    await waitForAssertion(() => expect(fetchMock).toHaveBeenCalledTimes(1));

    storage.set(
      "agent-native.session_replay_id",
      JSON.stringify({
        sessionId: anonymous.sessionId,
        replayId: "newer-signed-in-replay",
        startedAtMs: Date.now(),
        sequence: 0,
      }),
    );
    setLocation(location, "https://app.agent-native.com/inbox");
    fireWindowEvent("pageshow", { persisted: true });
    recordOptions[0].emit({ type: 3, data: { href: "/signup-restored" } });
    await waitForAssertion(() => expect(fetchMock).toHaveBeenCalledTimes(2));

    expect(
      JSON.parse(storage.get("agent-native.session_replay_id") ?? "{}"),
    ).toMatchObject({
      replayId: "newer-signed-in-replay",
    });

    delete (globalThis as any)[replayStateKey];
    const signedInPage = await freshSessionReplay();
    const signedIn = await signedInPage.startSessionReplay({
      publicKey: "anpk_test",
      endpoint: "https://analytics.example.test/session-replay",
      requireSignedInUser: true,
      extraProperties: { userEmail: "qa+auth@example.test" },
      maxEventsPerBatch: 1,
      flushIntervalMs: 100_000,
    });

    expect(signedIn.started).toBe(true);
    expect(signedIn.replayId).toBe("newer-signed-in-replay");
    await signedInPage.stopSessionReplay();
    await stalePage.stopSessionReplay();
  });

  it("retains events queued during a failed replay upload", async () => {
    vi.useFakeTimers();
    try {
      const { fetchMock } = installBrowser(
        "https://app.agent-native.com/inbox",
      );
      const firstResponse = deferred<Response>();
      fetchMock
        .mockReturnValueOnce(firstResponse.promise)
        .mockResolvedValueOnce(new Response("{}"))
        .mockResolvedValueOnce(new Response("{}"));
      type ReplayTestEvent = { type: number; data: { href: string } };
      let emitReplayEvent = (_event: ReplayTestEvent) => {};
      recordMock.mockImplementation(
        (options: { emit: (event: ReplayTestEvent) => void }) => {
          emitReplayEvent = options.emit;
          return vi.fn();
        },
      );
      const replay = await freshSessionReplay();
      await replay.startSessionReplay({
        publicKey: "anpk_test",
        endpoint: "https://analytics.example.test/session-replay",
        maxEventsPerBatch: 1,
        flushIntervalMs: 100_000,
      });

      emitReplayEvent({ type: 3, data: { href: "/first" } });
      await vi.advanceTimersByTimeAsync(0);
      emitReplayEvent({ type: 3, data: { href: "/during-upload" } });
      firstResponse.resolve(
        new Response("service unavailable", {
          status: 503,
          headers: { "Retry-After": "60" },
        }),
      );
      await vi.advanceTimersByTimeAsync(0);
      expect(fetchMock).toHaveBeenCalledTimes(1);

      await vi.advanceTimersByTimeAsync(60_000);
      await vi.advanceTimersByTimeAsync(0);
      expect(fetchMock).toHaveBeenCalledTimes(3);
      const bodies = await Promise.all(
        fetchMock.mock.calls.map(([, init]) =>
          parseReplayUpload(init as RequestInit),
        ),
      );
      expect(bodies[1].events[0].data.href).toBe("/first");
      expect(bodies[2].events[0].data.href).toBe("/during-upload");
      await replay.stopSessionReplay();
    } finally {
      vi.useRealTimers();
    }
  });

  it("drops retained replay batches when auth clears during a 503 upload", async () => {
    vi.useFakeTimers();
    try {
      const { fetchMock } = installBrowser(
        "https://app.agent-native.com/inbox",
      );
      const firstResponse = deferred<Response>();
      fetchMock.mockReturnValueOnce(firstResponse.promise);
      type ReplayTestEvent = { type: number; data: { href: string } };
      let emitReplayEvent = (_event: ReplayTestEvent) => {};
      recordMock.mockImplementation(
        (options: { emit: (event: ReplayTestEvent) => void }) => {
          emitReplayEvent = options.emit;
          return vi.fn();
        },
      );
      const replay = await freshSessionReplay();
      await replay.startSessionReplay({
        publicKey: "anpk_test",
        endpoint: "https://analytics.example.test/session-replay",
        maxEventsPerBatch: 1,
        flushIntervalMs: 100_000,
      });

      emitReplayEvent({ type: 3, data: { href: "/private" } });
      await vi.advanceTimersByTimeAsync(0);
      const stop = replay.stopSessionReplay("auth-cleared");
      firstResponse.resolve(
        new Response("service unavailable", {
          status: 503,
          headers: { "Retry-After": "60" },
        }),
      );
      await vi.advanceTimersByTimeAsync(0);
      await stop;
      await vi.advanceTimersByTimeAsync(60_000);
      expect(fetchMock).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("does not enqueue another snapshot after each failed retry", async () => {
    vi.useFakeTimers();
    try {
      const { fetchMock } = installBrowser(
        "https://app.agent-native.com/inbox",
      );
      fetchMock
        .mockResolvedValueOnce(
          new Response("service unavailable", {
            status: 503,
            headers: { "Retry-After": "60" },
          }),
        )
        .mockResolvedValueOnce(
          new Response("service unavailable", {
            status: 503,
            headers: { "Retry-After": "60" },
          }),
        )
        .mockResolvedValueOnce(
          new Response("service unavailable", {
            status: 503,
            headers: { "Retry-After": "60" },
          }),
        )
        .mockResolvedValue(new Response("{}"));
      type ReplayTestEvent = { type: number; data: { href: string } };
      let emitReplayEvent = (_event: ReplayTestEvent) => {};
      recordMock.mockImplementation(
        (options: { emit: (event: ReplayTestEvent) => void }) => {
          emitReplayEvent = options.emit;
          return vi.fn();
        },
      );
      const takeFullSnapshot = vi.fn(() => {
        emitReplayEvent({ type: 2, data: { href: "/recovered" } });
      });
      Object.assign(recordMock, { takeFullSnapshot });
      const replay = await freshSessionReplay();
      await replay.startSessionReplay({
        publicKey: "anpk_test",
        endpoint: "https://analytics.example.test/session-replay",
        maxEventsPerBatch: 1,
        flushIntervalMs: 100_000,
      });

      emitReplayEvent({ type: 3, data: { href: "/before-pause" } });
      await vi.advanceTimersByTimeAsync(0);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(60_000);
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(takeFullSnapshot).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(60_000);
      expect(fetchMock).toHaveBeenCalledTimes(3);
      expect(takeFullSnapshot).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(60_000);
      await vi.advanceTimersByTimeAsync(0);
      expect(takeFullSnapshot).toHaveBeenCalledOnce();
      expect(fetchMock).toHaveBeenCalledTimes(5);
      await replay.stopSessionReplay();
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps auth clear across an inactive recorder and pending pagehide flush", async () => {
    vi.useFakeTimers();
    try {
      const { fetchMock } = installBrowser(
        "https://app.agent-native.com/inbox",
      );
      const firstResponse = deferred<Response>();
      fetchMock.mockReturnValueOnce(firstResponse.promise);
      type ReplayTestEvent = { type: number; data: { href: string } };
      let emitReplayEvent = (_event: ReplayTestEvent) => {};
      recordMock.mockImplementation(
        (options: { emit: (event: ReplayTestEvent) => void }) => {
          emitReplayEvent = options.emit;
          return vi.fn();
        },
      );
      const replay = await freshSessionReplay();
      await replay.startSessionReplay({
        publicKey: "anpk_test",
        endpoint: "https://analytics.example.test/session-replay",
        maxEventsPerBatch: 1,
        flushIntervalMs: 100_000,
      });

      emitReplayEvent({ type: 3, data: { href: "/private" } });
      await vi.advanceTimersByTimeAsync(0);
      const pagehideFlush = replay.flushSessionReplay("pagehide");
      const manualStop = replay.stopSessionReplay("manual");
      await replay.stopSessionReplay("auth-cleared");
      firstResponse.resolve(
        new Response("service unavailable", {
          status: 503,
          headers: { "Retry-After": "60" },
        }),
      );
      await vi.advanceTimersByTimeAsync(0);
      await Promise.all([pagehideFlush, manualStop]);
      await vi.advanceTimersByTimeAsync(60_000);
      expect(fetchMock).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("honors Retry-After values longer than five minutes", async () => {
    vi.useFakeTimers();
    try {
      const { fetchMock } = installBrowser(
        "https://app.agent-native.com/inbox",
      );
      fetchMock
        .mockResolvedValueOnce(
          new Response("service unavailable", {
            status: 503,
            headers: { "Retry-After": "360" },
          }),
        )
        .mockResolvedValue(new Response("{}"));
      type ReplayTestEvent = { type: number; data: { href: string } };
      let emitReplayEvent = (_event: ReplayTestEvent) => {};
      recordMock.mockImplementation(
        (options: { emit: (event: ReplayTestEvent) => void }) => {
          emitReplayEvent = options.emit;
          return vi.fn();
        },
      );
      const replay = await freshSessionReplay();
      await replay.startSessionReplay({
        publicKey: "anpk_test",
        endpoint: "https://analytics.example.test/session-replay",
        maxEventsPerBatch: 1,
        flushIntervalMs: 100_000,
      });

      emitReplayEvent({ type: 3, data: { href: "/long-retry-after" } });
      await vi.advanceTimersByTimeAsync(0);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(300_000);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(60_000);
      expect(fetchMock).toHaveBeenCalledTimes(2);
      await replay.stopSessionReplay();
    } finally {
      vi.useRealTimers();
    }
  });

  it("re-anchors the active recording when a server retry pause expires", async () => {
    vi.useFakeTimers();
    try {
      const { fetchMock } = installBrowser(
        "https://app.agent-native.com/inbox",
      );
      fetchMock
        .mockResolvedValueOnce(
          new Response("service unavailable", {
            status: 503,
            headers: { "Retry-After": "60" },
          }),
        )
        .mockResolvedValue(new Response("{}"));
      type ReplayTestEvent = { type: number; data: { href: string } };
      let emitReplayEvent = (_event: ReplayTestEvent) => {};
      recordMock.mockImplementation(
        (options: { emit: (event: ReplayTestEvent) => void }) => {
          emitReplayEvent = options.emit;
          return vi.fn();
        },
      );
      const takeFullSnapshot = vi.fn(() => {
        emitReplayEvent({ type: 2, data: { href: "/re-anchored" } });
      });
      Object.assign(recordMock, { takeFullSnapshot });
      const replay = await freshSessionReplay();
      await replay.startSessionReplay({
        publicKey: "anpk_test",
        endpoint: "https://analytics.example.test/session-replay",
        maxEventsPerBatch: 1,
        flushIntervalMs: 100_000,
      });

      emitReplayEvent({ type: 3, data: { href: "/before-pause" } });
      await vi.advanceTimersByTimeAsync(0);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      emitReplayEvent({ type: 3, data: { href: "/during-pause" } });
      await vi.advanceTimersByTimeAsync(60_000);
      await vi.advanceTimersByTimeAsync(0);
      expect(takeFullSnapshot).toHaveBeenCalledWith(true);
      expect(fetchMock).toHaveBeenCalledTimes(3);
      const snapshot = await parseReplayUpload(
        fetchMock.mock.calls[2]?.[1] as RequestInit,
      );
      expect(snapshot.events[0].type).toBe(2);
      await replay.stopSessionReplay();
    } finally {
      vi.useRealTimers();
    }
  });

  it("ignores a late 503 from a replay that has been replaced", async () => {
    vi.useFakeTimers();
    try {
      const { fetchMock, storage } = installBrowser(
        "https://app.agent-native.com/inbox",
      );
      const firstResponse = deferred<Response>();
      fetchMock.mockReturnValueOnce(firstResponse.promise);
      type ReplayTestEvent = { type: number; data: { href: string } };
      let emitReplayEvent = (_event: ReplayTestEvent) => {};
      recordMock.mockImplementation(
        (options: { emit: (event: ReplayTestEvent) => void }) => {
          emitReplayEvent = options.emit;
          return vi.fn();
        },
      );
      const replay = await freshSessionReplay();
      await replay.startSessionReplay({
        publicKey: "anpk_test",
        endpoint: "https://analytics.example.test/session-replay",
        maxEventsPerBatch: 1,
        flushIntervalMs: 100_000,
      });

      emitReplayEvent({ type: 3, data: { href: "/old-replay" } });
      await vi.advanceTimersByTimeAsync(0);
      const stopping = replay.stopSessionReplay("manual");
      const oldSession = JSON.parse(
        storage.get("agent-native.session_replay_id") ?? "{}",
      );
      storage.set(
        "agent-native.session_replay_id",
        JSON.stringify({
          ...oldSession,
          replayId: "replacement-replay",
          startedAtMs: Date.now(),
          sequence: 0,
        }),
      );
      await replay.startSessionReplay({
        publicKey: "anpk_test",
        endpoint: "https://analytics.example.test/session-replay",
        maxEventsPerBatch: 1,
        flushIntervalMs: 100_000,
      });

      emitReplayEvent({ type: 3, data: { href: "/replacement-replay" } });
      firstResponse.resolve(
        new Response("service unavailable", {
          status: 503,
          headers: { "Retry-After": "60" },
        }),
      );
      await vi.advanceTimersByTimeAsync(0);
      expect(fetchMock).toHaveBeenCalledTimes(2);
      const replacement = await parseReplayUpload(
        fetchMock.mock.calls[1]?.[1] as RequestInit,
      );
      expect(replacement.replayId).toBe("replacement-replay");
      expect(replacement.events[0].data.href).toBe("/replacement-replay");
      expect(replacement.status).toBe("active");
      await stopping;
      await replay.stopSessionReplay();
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps the retry wakeup when an event arrives after the deadline", async () => {
    vi.useFakeTimers();
    try {
      const { fetchMock } = installBrowser(
        "https://app.agent-native.com/inbox",
      );
      fetchMock
        .mockResolvedValueOnce(
          new Response("service unavailable", {
            status: 503,
            headers: { "Retry-After": "60" },
          }),
        )
        .mockResolvedValue(new Response("{}"));
      type ReplayTestEvent = { type: number; data: { href: string } };
      let emitReplayEvent = (_event: ReplayTestEvent) => {};
      recordMock.mockImplementation(
        (options: { emit: (event: ReplayTestEvent) => void }) => {
          emitReplayEvent = options.emit;
          return vi.fn();
        },
      );
      const takeFullSnapshot = vi.fn(() => {
        emitReplayEvent({ type: 2, data: { href: "/current-dom" } });
      });
      Object.assign(recordMock, { takeFullSnapshot });
      const replay = await freshSessionReplay();
      await replay.startSessionReplay({
        publicKey: "anpk_test",
        endpoint: "https://analytics.example.test/session-replay",
        maxEventsPerBatch: 1,
        flushIntervalMs: 100_000,
      });

      emitReplayEvent({ type: 3, data: { href: "/before-pause" } });
      await vi.advanceTimersByTimeAsync(0);
      await vi.advanceTimersByTimeAsync(59_999);
      vi.setSystemTime(Date.now() + 2);
      emitReplayEvent({ type: 3, data: { href: "/after-deadline" } });
      await vi.advanceTimersByTimeAsync(0);
      await vi.advanceTimersByTimeAsync(1);

      expect(fetchMock).toHaveBeenCalledTimes(3);
      const retry = await parseReplayUpload(
        fetchMock.mock.calls[1]?.[1] as RequestInit,
      );
      expect(retry.events[0].data.href).toBe("/before-pause");
      expect(takeFullSnapshot).toHaveBeenCalledWith(true);
      await replay.stopSessionReplay();
    } finally {
      vi.useRealTimers();
    }
  });

  it("uses an active retry reason after restarting a paused replay", async () => {
    vi.useFakeTimers();
    try {
      const { fetchMock } = installBrowser(
        "https://app.agent-native.com/inbox",
      );
      fetchMock
        .mockResolvedValueOnce(
          new Response("service unavailable", {
            status: 503,
            headers: { "Retry-After": "60" },
          }),
        )
        .mockResolvedValue(new Response("{}"));
      type ReplayTestEvent = { type: number; data: { href: string } };
      let emitReplayEvent = (_event: ReplayTestEvent) => {};
      recordMock.mockImplementation(
        (options: { emit: (event: ReplayTestEvent) => void }) => {
          emitReplayEvent = options.emit;
          return vi.fn();
        },
      );
      const replay = await freshSessionReplay();
      const options = {
        publicKey: "anpk_test",
        endpoint: "https://analytics.example.test/session-replay",
        maxEventsPerBatch: 1,
        flushIntervalMs: 100_000,
      };
      await replay.startSessionReplay(options);
      emitReplayEvent({ type: 3, data: { href: "/before-stop" } });
      await vi.advanceTimersByTimeAsync(0);
      await replay.stopSessionReplay("manual");
      await replay.startSessionReplay(options);

      await vi.advanceTimersByTimeAsync(60_000);
      await vi.advanceTimersByTimeAsync(0);
      const retried = await parseReplayUpload(
        fetchMock.mock.calls[1]?.[1] as RequestInit,
      );
      expect(retried.status).toBe("active");
      await replay.stopSessionReplay();
    } finally {
      vi.useRealTimers();
    }
  });

  it("resumes capture after retrying an opening full snapshot", async () => {
    vi.useFakeTimers();
    try {
      const { fetchMock } = installBrowser(
        "https://app.agent-native.com/inbox",
      );
      fetchMock
        .mockResolvedValueOnce(
          new Response("service unavailable", {
            status: 503,
            headers: { "Retry-After": "60" },
          }),
        )
        .mockResolvedValue(new Response("{}"));
      type ReplayTestEvent = { type: number; data: { href: string } };
      let emitReplayEvent = (_event: ReplayTestEvent) => {};
      recordMock.mockImplementation(
        (options: { emit: (event: ReplayTestEvent) => void }) => {
          emitReplayEvent = options.emit;
          return vi.fn();
        },
      );
      const takeFullSnapshot = vi.fn(() => {
        emitReplayEvent({ type: 2, data: { href: "/fresh-after-retry" } });
      });
      Object.assign(recordMock, { takeFullSnapshot });
      const replay = await freshSessionReplay();
      await replay.startSessionReplay({
        publicKey: "anpk_test",
        endpoint: "https://analytics.example.test/session-replay",
        maxEventsPerBatch: 1,
        flushIntervalMs: 100_000,
      });

      emitReplayEvent({ type: 2, data: { href: "/opening-snapshot" } });
      await vi.advanceTimersByTimeAsync(0);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(60_000);
      await vi.advanceTimersByTimeAsync(0);
      expect(fetchMock).toHaveBeenCalledTimes(3);
      expect(takeFullSnapshot).toHaveBeenCalledWith(true);

      emitReplayEvent({ type: 3, data: { href: "/after-retry" } });
      await vi.advanceTimersByTimeAsync(0);
      expect(fetchMock).toHaveBeenCalledTimes(4);
      const body = await parseReplayUpload(
        fetchMock.mock.calls[3]?.[1] as RequestInit,
      );
      expect(body.events[0].data.href).toBe("/after-retry");
      await replay.stopSessionReplay();
    } finally {
      vi.useRealTimers();
    }
  });

  it("retries a stopped replay after a temporary server failure", async () => {
    vi.useFakeTimers();
    try {
      const { fetchMock } = installBrowser(
        "https://app.agent-native.com/inbox",
      );
      fetchMock
        .mockResolvedValueOnce(
          new Response("service unavailable", {
            status: 503,
            headers: { "Retry-After": "60" },
          }),
        )
        .mockResolvedValue(new Response("{}"));
      type ReplayTestEvent = { type: number; data: { href: string } };
      let emitReplayEvent = (_event: ReplayTestEvent) => {};
      recordMock.mockImplementation(
        (options: { emit: (event: ReplayTestEvent) => void }) => {
          emitReplayEvent = options.emit;
          return vi.fn();
        },
      );
      const replay = await freshSessionReplay();
      await replay.startSessionReplay({
        publicKey: "anpk_test",
        endpoint: "https://analytics.example.test/session-replay",
        maxEventsPerBatch: 1,
        flushIntervalMs: 100_000,
      });

      emitReplayEvent({ type: 3, data: { href: "/final" } });
      await vi.advanceTimersByTimeAsync(0);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      await replay.stopSessionReplay("manual");
      expect(fetchMock).toHaveBeenCalledTimes(1);

      await vi.advanceTimersByTimeAsync(59_999);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(1);
      await vi.advanceTimersByTimeAsync(0);
      expect(fetchMock).toHaveBeenCalledTimes(2);
      const body = await parseReplayUpload(
        fetchMock.mock.calls[1]?.[1] as RequestInit,
      );
      expect(body.events[0].data.href).toBe("/final");
    } finally {
      vi.useRealTimers();
    }
  });

  it.each([401, 403, 404])(
    "keeps recording and retries a transient HTTP %s response",
    async (status) => {
      const { fetchMock } = installBrowser(
        "https://app.agent-native.com/inbox",
      );
      fetchMock
        .mockResolvedValueOnce(
          new Response("temporarily unavailable", { status }),
        )
        .mockResolvedValue(new Response("{}"));
      vi.spyOn(console, "warn").mockImplementation(() => {});
      let recordOptions: any;
      recordMock.mockImplementation((options) => {
        recordOptions = options;
        return vi.fn();
      });
      const replay = await freshSessionReplay();
      await replay.startSessionReplay({
        publicKey: "anpk_test",
        endpoint: "https://analytics.example.test/session-replay",
        maxEventsPerBatch: 1,
        flushIntervalMs: 100_000,
      });

      recordOptions.emit({ type: 3, data: { href: `/transient-${status}` } });
      await waitForAssertion(() => expect(fetchMock).toHaveBeenCalledTimes(1));
      expect(replay.isSessionReplayActive()).toBe(true);

      await replay.flushSessionReplay("retry");
      await waitForAssertion(() => expect(fetchMock).toHaveBeenCalledTimes(2));
      const lastBody = await parseReplayUpload(
        fetchMock.mock.calls[1][1] as RequestInit,
      );
      expect(lastBody.events[0].data.href).toBe(`/transient-${status}`);
      await replay.stopSessionReplay();
    },
  );

  it.each([401, 403, 404])(
    "bounds persistent HTTP %s retries and stops the rejected episode",
    async (status) => {
      const { fetchMock } = installBrowser(
        "https://app.agent-native.com/inbox",
      );
      fetchMock.mockResolvedValue(
        new Response("still unavailable", { status }),
      );
      vi.spyOn(console, "warn").mockImplementation(() => {});
      let recordOptions: any;
      recordMock.mockImplementation((options) => {
        recordOptions = options;
        return vi.fn();
      });
      const replay = await freshSessionReplay();
      await replay.startSessionReplay({
        publicKey: "anpk_test",
        endpoint: "https://analytics.example.test/session-replay",
        maxEventsPerBatch: 1,
        flushIntervalMs: 100_000,
      });

      recordOptions.emit({ type: 3, data: { href: `/persistent-${status}` } });
      await waitForAssertion(() => expect(fetchMock).toHaveBeenCalledTimes(1));
      await replay.flushSessionReplay("retry");
      await replay.flushSessionReplay("retry");

      expect(fetchMock).toHaveBeenCalledTimes(3);
      expect(replay.isSessionReplayActive()).toBe(false);
    },
  );

  it("mints a fresh replayId when a peer tab claims the resumed id over BroadcastChannel", async () => {
    const FakeBroadcastChannel = createFakeBroadcastChannelClass();
    const { storage } = installBrowser("https://app.agent-native.com/inbox");
    vi.stubGlobal("BroadcastChannel", FakeBroadcastChannel as any);
    recordMock.mockImplementation(() => vi.fn());

    const first = await freshSessionReplay();
    const firstResult = await first.startSessionReplay({
      publicKey: "anpk_test",
      endpoint: "https://analytics.example.test/session-replay",
      flushIntervalMs: 100_000,
    });
    expect(firstResult.started).toBe(true);
    await first.stopSessionReplay();
    const resumedReplayId = firstResult.replayId!;

    const peer = new FakeBroadcastChannel(REPLAY_BROADCAST_CHANNEL_NAME);
    peer.onmessage = (event: { data: any }) => {
      if (
        event.data?.type === "an-replay-claim" &&
        event.data.replayId === resumedReplayId
      ) {
        peer.postMessage({
          type: "an-replay-claim-taken",
          replayId: event.data.replayId,
        });
      }
    };

    delete (globalThis as any)[replayStateKey];
    const second = await freshSessionReplay();
    const secondResult = await second.startSessionReplay({
      publicKey: "anpk_test",
      endpoint: "https://analytics.example.test/session-replay",
      flushIntervalMs: 100_000,
    });

    expect(secondResult.started).toBe(true);
    expect(secondResult.replayId).toBeTruthy();
    expect(secondResult.replayId).not.toBe(resumedReplayId);
    expect(
      JSON.parse(storage.get("agent-native.session_replay_id") ?? "{}")
        .replayId,
    ).toBe(secondResult.replayId);
    await second.stopSessionReplay();
    peer.close();
  });

  it("arbitrates simultaneous duplicated-tab claims instead of letting both resume", async () => {
    const FakeBroadcastChannel = createFakeBroadcastChannelClass();
    installBrowser("https://app.agent-native.com/inbox");
    vi.stubGlobal("BroadcastChannel", FakeBroadcastChannel as any);
    recordMock.mockImplementation(() => vi.fn());

    const first = await freshSessionReplay();
    const firstResult = await first.startSessionReplay({
      publicKey: "anpk_test",
      flushIntervalMs: 100_000,
    });
    await first.stopSessionReplay();

    const peer = new FakeBroadcastChannel(REPLAY_BROADCAST_CHANNEL_NAME);
    peer.onmessage = (event: { data: any }) => {
      if (event.data?.type !== "an-replay-claim") return;
      peer.postMessage({
        type: "an-replay-claim",
        replayId: event.data.replayId,
        instanceNonce: "00000000-0000-4000-8000-0",
      });
    };

    delete (globalThis as any)[replayStateKey];
    const duplicate = await freshSessionReplay();
    const result = await duplicate.startSessionReplay({
      publicKey: "anpk_test",
      flushIntervalMs: 100_000,
    });

    expect(result.replayId).not.toBe(firstResult.replayId);
    await duplicate.stopSessionReplay();
    peer.close();
  });

  it("keeps the resumed replayId when no peer claims it within the claim timeout", async () => {
    vi.useFakeTimers();
    try {
      const FakeBroadcastChannel = createFakeBroadcastChannelClass();
      installBrowser("https://app.agent-native.com/inbox");
      vi.stubGlobal("BroadcastChannel", FakeBroadcastChannel as any);
      recordMock.mockImplementation(() => vi.fn());

      const first = await freshSessionReplay();
      const firstResult = await first.startSessionReplay({
        publicKey: "anpk_test",
        endpoint: "https://analytics.example.test/session-replay",
        flushIntervalMs: 100_000,
      });
      expect(firstResult.started).toBe(true);
      await first.stopSessionReplay();

      delete (globalThis as any)[replayStateKey];
      const second = await freshSessionReplay();
      const startPromise = second.startSessionReplay({
        publicKey: "anpk_test",
        endpoint: "https://analytics.example.test/session-replay",
        flushIntervalMs: 100_000,
      });
      await vi.advanceTimersByTimeAsync(500);
      const secondResult = await startPromise;

      expect(secondResult.started).toBe(true);
      expect(secondResult.replayId).toBe(firstResult.replayId);
      await second.stopSessionReplay();
    } finally {
      vi.useRealTimers();
    }
  });

  it("cancels a resumed recorder when stopped during the duplicate-tab probe", async () => {
    vi.useFakeTimers();
    try {
      const FakeBroadcastChannel = createFakeBroadcastChannelClass();
      installBrowser("https://app.agent-native.com/inbox");
      vi.stubGlobal("BroadcastChannel", FakeBroadcastChannel as any);
      recordMock.mockImplementation(() => vi.fn());

      const first = await freshSessionReplay();
      await first.startSessionReplay({
        publicKey: "anpk_test",
        flushIntervalMs: 100_000,
      });
      await first.stopSessionReplay();
      recordMock.mockClear();

      delete (globalThis as any)[replayStateKey];
      const second = await freshSessionReplay();
      const startPromise = second.startSessionReplay({
        publicKey: "anpk_test",
        flushIntervalMs: 100_000,
      });
      await vi.advanceTimersByTimeAsync(1);
      await second.stopSessionReplay();
      await vi.advanceTimersByTimeAsync(500);

      await expect(startPromise).resolves.toMatchObject({
        started: false,
        reason: "disabled",
      });
      expect(recordMock).not.toHaveBeenCalled();
      expect(second.isSessionReplayActive()).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it("blocks disallowed URLs before importing the recorder", async () => {
    installBrowser("https://app.agent-native.com/settings/billing");
    const { startSessionReplay } = await freshSessionReplay();

    const result = await startSessionReplay({
      publicKey: "anpk_test",
      blockUrls: ["/settings/billing"],
    });

    expect(result).toMatchObject({ started: false, reason: "url-blocked" });
    expect(recordMock).not.toHaveBeenCalled();
  });

  it.each([
    [
      "known track endpoint",
      "https://analytics.example.test/api/analytics/track",
      "https://app.agent-native.com/inbox",
      "https://analytics.example.test/api/analytics/replay",
    ],
    [
      "custom analytics path",
      "https://analytics.example.test/v1/events",
      "https://app.agent-native.com/inbox",
      "https://analytics.example.test/api/analytics/replay",
    ],
    [
      "path-relative analytics path",
      "analytics/track",
      "https://app.agent-native.com/workspace/",
      "https://app.agent-native.com/workspace/analytics/api/analytics/replay",
    ],
  ])(
    "derives the replay endpoint from the %s env endpoint",
    async (_label, analyticsEndpoint, browserUrl, expectedReplayEndpoint) => {
      const { fetchMock } = installBrowser(browserUrl);
      vi.stubEnv("VITE_AGENT_NATIVE_ANALYTICS_PUBLIC_KEY", "anpk_test");
      vi.stubEnv("VITE_AGENT_NATIVE_ANALYTICS_ENDPOINT", analyticsEndpoint);
      vi.stubEnv("VITE_AGENT_NATIVE_SESSION_REPLAY_SAMPLE_RATE", "1");
      let recordOptions: any;
      recordMock.mockImplementation((options) => {
        recordOptions = options;
        return vi.fn();
      });
      const { startSessionReplay, stopSessionReplay } =
        await freshSessionReplay();

      await startSessionReplay();
      recordOptions.emit({ type: 3, data: { href: "/inbox" } });
      stopSessionReplay();
      await waitForAssertion(() => expect(fetchMock).toHaveBeenCalledTimes(1));

      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(
        new URL(String(fetchMock.mock.calls[0][0]), document.baseURI).href,
      ).toBe(expectedReplayEndpoint);
    },
  );

  it("derives replay defaults from configureTracking key and endpoint", async () => {
    const { fetchMock } = installBrowser("https://app.agent-native.com/inbox", {
      email: "dev@example.com",
      userId: "auth-user-1",
      name: "Dev User",
      orgId: "org_123",
    });
    let recordOptions: any;
    recordMock.mockImplementation((options) => {
      recordOptions = options;
      return vi.fn();
    });
    vi.resetModules();
    const { configureTracking, stopSessionReplay } =
      await import("./analytics.js");

    configureTracking({
      key: "anpk_configured",
      endpoint: "https://analytics.example.test/api/analytics/track",
      sessionReplay: { enabled: true, sampleRate: 1 },
    });
    await waitForAssertion(() => expect(recordOptions).toBeDefined());

    recordOptions.emit({ type: 3, data: { href: "/inbox" } });
    await stopSessionReplay();
    await waitForAssertion(() =>
      expect(
        fetchMock.mock.calls.filter(([url]) =>
          String(url).includes("/api/analytics/replay"),
        ),
      ).toHaveLength(1),
    );

    const replayCalls = fetchMock.mock.calls.filter(([url]) =>
      String(url).includes("/api/analytics/replay"),
    );
    expect(replayCalls).toHaveLength(1);
    const [url, init] = replayCalls[0] as [string, RequestInit];
    expect(url).toBe("https://analytics.example.test/api/analytics/replay");
    expect(headerValue(init.headers, "content-type")).toBe(
      "text/plain;charset=UTF-8",
    );
    expect(
      headerValue(init.headers, "x-agent-native-analytics-key"),
    ).toBeUndefined();
  });

  it("applies configureTracking default props to replay metadata", async () => {
    const { fetchMock } = installBrowser("https://app.agent-native.com/inbox", {
      email: "dev@example.com",
      userId: "auth-user-1",
      name: "Dev User",
      orgId: "org_123",
    });
    let recordOptions: any;
    recordMock.mockImplementation((options) => {
      recordOptions = options;
      return vi.fn();
    });
    vi.resetModules();
    const { configureTracking, stopSessionReplay } =
      await import("./analytics.js");

    configureTracking({
      key: "anpk_configured",
      endpoint: "https://analytics.example.test/api/analytics/track",
      getDefaultProps: (_name, properties) => ({
        ...properties,
        app: "agent-native-test",
        userId: "user_123",
      }),
      sessionReplay: { enabled: true, sampleRate: 1 },
    });
    await waitForAssertion(() => expect(recordOptions).toBeDefined());

    recordOptions.emit({ type: 3, data: { href: "/inbox" } });
    await stopSessionReplay();
    await waitForAssertion(() =>
      expect(
        fetchMock.mock.calls.filter(([url]) =>
          String(url).includes("/api/analytics/replay"),
        ),
      ).toHaveLength(1),
    );

    const replayCalls = fetchMock.mock.calls.filter(([url]) =>
      String(url).includes("/api/analytics/replay"),
    );
    expect(replayCalls).toHaveLength(1);
    const [, init] = replayCalls[0] as [string, RequestInit];
    const body = await parseReplayUpload(init);
    expect(body.userId).toBe("dev@example.com");
    expect(body.properties).toMatchObject({
      app: "agent-native-test",
      userId: "user_123",
      userEmail: "dev@example.com",
    });
  });

  it("attaches signed-in session identity to replay metadata", async () => {
    const { fetchMock } = installBrowser("https://app.agent-native.com/inbox", {
      email: "dev@example.com",
      userId: "auth-user-1",
      name: "Dev User",
      orgId: "org_123",
    });
    let recordOptions: any;
    recordMock.mockImplementation((options) => {
      recordOptions = options;
      return vi.fn();
    });
    vi.resetModules();
    const { configureTracking, stopSessionReplay } =
      await import("./analytics.js");

    configureTracking({
      key: "anpk_configured",
      endpoint: "https://analytics.example.test/api/analytics/track",
      getDefaultProps: (_name, properties) => ({
        ...properties,
        app: "agent-native-clips",
      }),
      sessionReplay: {
        enabled: true,
        requireSignedInUser: true,
        sampleRate: 1,
      },
    });
    await waitForAssertion(() => expect(recordOptions).toBeDefined());

    recordOptions.emit({ type: 3, data: { href: "/inbox" } });
    await stopSessionReplay();
    await waitForAssertion(() =>
      expect(
        fetchMock.mock.calls.filter(([url]) =>
          String(url).includes("/api/analytics/replay"),
        ),
      ).toHaveLength(1),
    );

    const replayCalls = fetchMock.mock.calls.filter(([url]) =>
      String(url).includes("/api/analytics/replay"),
    );
    expect(replayCalls).toHaveLength(1);
    const [, init] = replayCalls[0] as [string, RequestInit];
    const body = await parseReplayUpload(init);
    expect(body.userId).toBe("dev@example.com");
    expect(body.properties).toMatchObject({
      app: "agent-native-clips",
      userId: "dev@example.com",
      userEmail: "dev@example.com",
      userName: "Dev User",
      orgId: "org_123",
    });
  });

  it.each([
    [
      "names the build's commit",
      "a".repeat(40),
      { commit_sha: "a".repeat(40) },
    ],
    ["sends no metadata for a build with no commit", "", undefined],
  ])("%s", async (_label, commitSha, metadata) => {
    const { fetchMock } = installBrowser("https://app.agent-native.com/inbox");
    vi.stubGlobal("__AGENT_NATIVE_COMMIT_SHA__", commitSha);
    const recordOptions: any[] = [];
    recordMock.mockImplementation((options) => {
      recordOptions.push(options);
      return vi.fn();
    });
    const { startSessionReplay } = await freshSessionReplay();

    await startSessionReplay({
      publicKey: "anpk_test",
      endpoint: "https://analytics.example.test/session-replay",
      maxEventsPerBatch: 1,
    });
    recordOptions[0].emit({ type: 3, data: { href: "/inbox" } });
    const replayCalls = () =>
      fetchMock.mock.calls.filter(([url]) =>
        String(url).includes("/session-replay"),
      );
    await waitForAssertion(() => expect(replayCalls()).toHaveLength(1));

    const [, init] = replayCalls()[0] as unknown as [string, RequestInit];
    const body = await parseReplayUpload(init);
    expect(body.metadata).toEqual(metadata);
  });

  it("flushes queued auth-required replay events when auth is cleared", async () => {
    const { fetchMock, storage } = installBrowser(
      "https://app.agent-native.com/inbox",
      {
        email: "dev@example.com",
        userId: "auth-user-1",
        name: "Dev User",
        orgId: "org_123",
      },
    );
    let recordOptions: any;
    const stop = vi.fn();
    recordMock.mockImplementation((options) => {
      recordOptions = options;
      return stop;
    });
    vi.resetModules();
    const { configureTracking, setSentryUser } = await import("./analytics.js");

    configureTracking({
      key: "anpk_configured",
      endpoint: "https://analytics.example.test/api/analytics/track",
      sessionReplay: {
        enabled: true,
        requireSignedInUser: true,
        sampleRate: 1,
        flushIntervalMs: 100_000,
      },
    });
    await waitForAssertion(() => expect(recordOptions).toBeDefined());
    const previousReplayId = JSON.parse(
      storage.get("agent-native.session_replay_id") ?? "{}",
    ).replayId;

    recordOptions.emit({ type: 3, data: { href: "/inbox" } });
    setSentryUser(null);

    await waitForAssertion(() =>
      expect(
        fetchMock.mock.calls.filter(([url]) =>
          String(url).includes("/api/analytics/replay"),
        ),
      ).toHaveLength(1),
    );
    await waitForAssertion(() =>
      expect(storage.has("agent-native.session_replay_id")).toBe(false),
    );

    expect(stop).toHaveBeenCalledTimes(1);
    const replayCalls = fetchMock.mock.calls.filter(([url]) =>
      String(url).includes("/api/analytics/replay"),
    );
    const [, init] = replayCalls[0] as [string, RequestInit];
    const body = await parseReplayUpload(init);
    expect(body).toMatchObject({
      userId: "dev@example.com",
      userEmail: "dev@example.com",
      reason: "auth-cleared",
      status: "completed",
      eventCount: 1,
      properties: {
        userId: "dev@example.com",
        userEmail: "dev@example.com",
        userName: "Dev User",
        orgId: "org_123",
      },
    });
    expect(body.events[0].data.href).toBe("/inbox");

    const replay = await import("./session-replay.js");
    const restarted = await replay.startSessionReplay({
      publicKey: "anpk_configured",
      endpoint: "https://analytics.example.test/api/analytics/replay",
      requireSignedInUser: false,
      extraProperties: { capture_context: "pre_auth" },
      flushIntervalMs: 100_000,
    });
    expect(restarted.started).toBe(true);
    expect(restarted.replayId).not.toBe(previousReplayId);
    expect(
      JSON.parse(storage.get("agent-native.session_replay_id") ?? "{}"),
    ).toMatchObject({
      replayId: restarted.replayId,
      captureContext: "pre_auth",
    });
    await replay.stopSessionReplay();
  });

  it("uses deterministic per-session sampling", async () => {
    const { shouldSampleSessionReplay, getSessionReplaySamplingScore } =
      await freshSessionReplay();

    const score = getSessionReplaySamplingScore("session-1", "salt-a");
    expect(getSessionReplaySamplingScore("session-1", "salt-a")).toBe(score);
    expect(shouldSampleSessionReplay("session-1", 0, "salt-a")).toBe(false);
    expect(shouldSampleSessionReplay("session-1", 1, "salt-a")).toBe(true);
    expect(
      shouldSampleSessionReplay("session-1", score + 0.001, "salt-a"),
    ).toBe(true);
    expect(
      shouldSampleSessionReplay("session-1", score - 0.001, "salt-a"),
    ).toBe(false);
  });
});
