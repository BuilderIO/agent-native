import { afterEach, describe, expect, it, vi } from "vitest";

const NOW = 1_000_000_000;

type Activation = { tabId: number; windowId?: number; lastActiveMs: number };
type MessageListener = (
  message: unknown,
  sender: object,
  respond: (response: unknown) => void,
) => boolean;

async function restoreRecording(
  activations: Activation[],
  windows: Record<number, number>,
  moveOnAttach?: number,
  failLookup?: (tabId: number, attached: number[]) => boolean,
  recordingFields: Record<string, unknown> = {},
) {
  vi.resetModules();
  vi.spyOn(Date, "now").mockReturnValue(NOW);
  const attached: number[] = [];
  const detached: number[] = [];
  const createdTabs: string[] = [];
  const failedDetaches = new Set<number>();
  const heldDetaches = new Set<number>();
  const pendingDetaches = new Map<number, () => void>();
  const debuggerTabs = new Set<number>();
  let onDetach: ((source: { tabId: number }) => void) | undefined;
  let lastError: { message: string } | undefined;
  let onMessage: MessageListener | undefined;
  let onExternalMessage: MessageListener | undefined;
  const activatedListeners: Array<
    (info: { tabId: number; windowId: number }) => void
  > = [];
  const attachedListeners: Array<() => void> = [];
  const event = () => ({ addListener: () => undefined });
  const stored = {
    activeNativeRecording: {
      sessionId: "session-1",
      recordingId: "recording-1",
      targetTabId: 1,
      startedAt: new Date(NOW).toISOString(),
      startedAtMs: NOW,
      includeDeveloperLogs: true,
      status: "recording",
      ...recordingFields,
    },
    recentTabActivations: activations,
  };
  vi.stubGlobal("chrome", {
    runtime: {
      get lastError() {
        return lastError;
      },
      getManifest: () => ({ update_url: "https://example.test/update" }),
      onInstalled: event(),
      onMessage: {
        addListener: (listener: MessageListener) => (onMessage = listener),
      },
      onMessageExternal: {
        addListener: (listener: MessageListener) =>
          (onExternalMessage = listener),
      },
      onConnect: event(),
      sendMessage: (_message: unknown, callback: (response: object) => void) =>
        callback({ ok: true }),
    },
    storage: {
      session: {
        get: (_keys: string[], callback: (value: typeof stored) => void) =>
          callback(stored),
        set: (value: Partial<typeof stored>, callback: () => void) => {
          Object.assign(stored, value);
          callback();
        },
        remove: (key: string, callback: () => void) => {
          Reflect.deleteProperty(stored, key);
          callback();
        },
      },
    },
    tabs: {
      create: ({ url }: { url: string }, callback?: () => void) => {
        createdTabs.push(url);
        callback?.();
      },
      get: async (tabId: number) => {
        if (failLookup?.(tabId, attached))
          throw new Error(`lookup failed: ${tabId}`);
        return { id: tabId, windowId: windows[tabId] };
      },
      query: async (
        { windowId }: { windowId?: number },
        callback?: (tabs: Array<{ id: number; windowId: number }>) => void,
      ) => {
        const tabs = Object.entries(windows)
          .filter(([, id]) => windowId === undefined || id === windowId)
          .map(([id, currentWindowId]) => ({
            id: Number(id),
            windowId: currentWindowId,
          }));
        callback?.(tabs);
        return tabs;
      },
      onAttached: {
        addListener: (listener: () => void) => attachedListeners.push(listener),
      },
      onActivated: {
        addListener: (
          listener: (info: { tabId: number; windowId: number }) => void,
        ) => activatedListeners.push(listener),
      },
      onRemoved: event(),
      onUpdated: event(),
    },
    windows: { WINDOW_ID_NONE: -1, onFocusChanged: event() },
    action: { onClicked: event(), setBadgeText: async () => undefined },
    contextMenus: {
      create: () => undefined,
      update: (_id: string, _props: object, callback?: () => void) =>
        callback?.(),
      removeAll: (callback?: () => void) => callback?.(),
      onClicked: event(),
    },
    debugger: {
      attach: (
        { tabId }: { tabId: number },
        _version: string,
        callback: () => void,
      ) => {
        attached.push(tabId);
        debuggerTabs.add(tabId);
        if (tabId === moveOnAttach) windows[tabId] = 2;
        callback();
      },
      detach: ({ tabId }: { tabId: number }, callback: () => void) => {
        detached.push(tabId);
        const finish = () => {
          if (failedDetaches.has(tabId))
            lastError = { message: `detach failed: ${tabId}` };
          else debuggerTabs.delete(tabId);
          callback();
          lastError = undefined;
        };
        if (heldDetaches.has(tabId)) pendingDetaches.set(tabId, finish);
        else finish();
      },
      sendCommand: (
        _target: object,
        _method: string,
        _params: object,
        callback: () => void,
      ) => callback(),
      onEvent: event(),
      onDetach: {
        addListener: (listener: (source: { tabId: number }) => void) =>
          (onDetach = listener),
      },
    },
  });
  await import("./background");
  if (!onMessage) throw new Error("background message listener not registered");
  await new Promise((resolve) => onMessage?.({ type: "test" }, {}, resolve));
  if (!onExternalMessage)
    throw new Error("external message listener not registered");
  const externalMessage = onExternalMessage;
  return {
    attached,
    detached,
    createdTabs,
    failedDetaches,
    heldDetaches,
    debuggerTabs,
    stored,
    releaseDetach: (tabId: number) => {
      const finish = pendingDetaches.get(tabId);
      if (!finish) throw new Error(`No pending detach for tab ${tabId}`);
      pendingDetaches.delete(tabId);
      finish();
    },
    browserDetach: (tabId: number) => {
      debuggerTabs.delete(tabId);
      onDetach?.({ tabId });
    },
    interaction: (tabId: number) =>
      new Promise((resolve) =>
        onMessage?.(
          { type: "CLIPS_DIAGNOSTIC_INTERACTION", kind: "click" },
          { tab: { id: tabId } },
          resolve,
        ),
      ),
    cancel: () =>
      new Promise((resolve) =>
        onMessage?.({ type: "CLIPS_OVERLAY_CANCEL" }, {}, resolve),
      ),
    restart: () =>
      new Promise((resolve) =>
        onMessage?.({ type: "CLIPS_OVERLAY_RESTART" }, {}, resolve),
      ),
    activate: (tabId: number, windowId: number) =>
      activatedListeners.forEach((listener) => listener({ tabId, windowId })),
    moved: () => attachedListeners.forEach((listener) => listener()),
    start: () =>
      new Promise((resolve) =>
        externalMessage(
          { type: "CLIPS_CAPTURE_START", sessionId: "session-1" },
          {},
          resolve,
        ),
      ),
  };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("background debugger restore", () => {
  it("selects recent tabs by their current window before applying the cap", async () => {
    const activations = [
      ...[2, 3, 4, 5, 6].map((tabId) => ({
        tabId,
        windowId: 2,
        lastActiveMs: NOW - tabId,
      })),
      { tabId: 7, windowId: 2, lastActiveMs: NOW - 100 },
      { tabId: 8, windowId: 1, lastActiveMs: NOW - 200 },
    ];
    const result = await restoreRecording(activations, {
      1: 1,
      2: 2,
      3: 2,
      4: 2,
      5: 2,
      6: 2,
      7: 1,
      8: 2,
    });
    expect(result.attached).toEqual([1, 7]);
    expect(result.detached).toEqual([]);
  });

  it("isolates a missing recent tab without reporting a target attach error", async () => {
    let failed = false;
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const result = await restoreRecording(
      [{ tabId: 2, windowId: 1, lastActiveMs: NOW - 100 }],
      { 1: 1, 2: 1 },
      undefined,
      (tabId) => tabId === 2 && !failed && (failed = true),
    );
    expect(await result.start()).toMatchObject({
      attached: true,
      attachError: null,
    });
    expect(warn).toHaveBeenCalledWith(
      expect.any(String),
      2,
      expect.objectContaining({ message: "lookup failed: 2" }),
    );
  });

  it("detaches a recent tab if its post-attach lookup fails", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    let failed = false;
    const result = await restoreRecording(
      [{ tabId: 2, windowId: 1, lastActiveMs: NOW - 100 }],
      { 1: 1, 2: 1 },
      undefined,
      (tabId, attached) =>
        tabId === 2 && attached.includes(2) && !failed && (failed = true),
    );
    expect(result.detached).toEqual([2]);
    expect(await result.start()).toMatchObject({
      attached: true,
      attachError: null,
    });
  });

  it("reports a failed target lookup as a session error", async () => {
    let failTarget = false;
    const result = await restoreRecording(
      [],
      { 1: 1, 2: 1 },
      undefined,
      (tabId) => failTarget && tabId === 1,
    );
    failTarget = true;
    expect(await result.start()).toMatchObject({
      attachError: expect.stringContaining("lookup failed: 1"),
    });
  });

  it("reports a target lookup failure while checking a recent tab and detaches it", async () => {
    let failed = false;
    const result = await restoreRecording(
      [{ tabId: 2, windowId: 1, lastActiveMs: NOW - 100 }],
      { 1: 1, 2: 1 },
      undefined,
      (tabId, attached) =>
        tabId === 1 && attached.includes(2) && !failed && (failed = true),
    );
    expect(result.detached).toEqual([2]);
    expect(await result.start()).toMatchObject({
      attachError: expect.stringContaining("lookup failed: 1"),
    });
  });

  it("detaches an activated tab when its post-attach lookup fails and follows later activations", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    let failed = false;
    const result = await restoreRecording(
      [],
      { 1: 1, 2: 1, 3: 1 },
      undefined,
      (tabId, attached) =>
        tabId === 2 && attached.includes(2) && !failed && (failed = true),
    );
    result.activate(2, 1);
    await vi.waitFor(() => expect(result.detached).toContain(2));
    expect(warn).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ message: "lookup failed: 2" }),
    );
    result.activate(3, 1);
    await vi.waitFor(() => expect(result.attached).toContain(3));
  });

  it("detaches an unknown tab and continues cleanup for a later moved tab", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const windows = { 1: 1, 2: 1, 3: 1 };
    let failTab = false;
    const result = await restoreRecording(
      [2, 3].map((tabId) => ({
        tabId,
        windowId: 1,
        lastActiveMs: NOW - tabId,
      })),
      windows,
      undefined,
      (tabId) => failTab && tabId === 2,
    );
    expect(result.attached).toEqual([1, 2, 3]);
    failTab = true;
    windows[3] = 2;
    result.moved();
    await vi.waitFor(() => expect(result.detached).toEqual([2, 3]));
    expect(warn).toHaveBeenCalledWith(
      expect.any(String),
      2,
      expect.objectContaining({ message: "lookup failed: 2" }),
    );
  });

  it("reports a failed detach, continues cleanup, and retries the still-attached tab", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const windows = { 1: 1, 2: 1, 3: 1 };
    const result = await restoreRecording(
      [2, 3].map((tabId) => ({
        tabId,
        windowId: 1,
        lastActiveMs: NOW - tabId,
      })),
      windows,
    );
    result.failedDetaches.add(2);
    windows[2] = 2;
    windows[3] = 2;
    result.moved();
    await vi.waitFor(() => expect(result.detached).toEqual([2, 3]));
    expect(warn).toHaveBeenCalledWith(
      expect.any(String),
      2,
      expect.objectContaining({ message: "detach failed: 2" }),
    );
    result.failedDetaches.delete(2);
    result.moved();
    await vi.waitFor(() => expect(result.detached).toEqual([2, 3, 2]));
  });

  it("finishes recording cancellation after detach failures and keeps ownership until onDetach", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const result = await restoreRecording(
      [2, 3].map((tabId) => ({
        tabId,
        windowId: 1,
        lastActiveMs: NOW - tabId,
      })),
      { 1: 1, 2: 1, 3: 1 },
    );
    result.failedDetaches.add(1);
    result.failedDetaches.add(3);
    result.heldDetaches.add(2);
    const cancellation = result.cancel();
    await vi.waitFor(() => expect(result.detached).toEqual([1, 2]));
    expect(result.debuggerTabs.has(1)).toBe(true);
    expect(await result.interaction(1)).toEqual({ ok: true });
    expect(warn).toHaveBeenCalledWith(
      expect.any(String),
      1,
      expect.objectContaining({ message: "detach failed: 1" }),
    );
    result.browserDetach(1);
    expect(await result.interaction(1)).toEqual({ ok: false });
    result.releaseDetach(2);
    expect(await cancellation).toEqual({
      ok: true,
      clipRemoved: false,
      clipError: expect.any(String),
    });
    expect(result.detached).toEqual([1, 2, 3]);
    expect([...result.debuggerTabs]).toEqual([3]);
    expect(result.stored).not.toHaveProperty("activeNativeRecording");
    expect(warn).toHaveBeenCalledWith(
      expect.any(String),
      3,
      expect.objectContaining({ message: "detach failed: 3" }),
    );
    result.browserDetach(3);
    expect([...result.debuggerTabs]).toEqual([]);
    expect(await result.start()).toMatchObject({
      ok: false,
      error: "Capture session not found.",
    });
  });

  it("detaches a selected tab if it moves while attaching", async () => {
    const result = await restoreRecording(
      [{ tabId: 7, windowId: 1, lastActiveMs: NOW - 100 }],
      { 1: 1, 7: 1 },
      7,
    );
    expect(result.attached).toEqual([1, 7]);
    expect(result.detached).toEqual([7]);
  });
});

describe("background saved take", () => {
  it.each([
    ["opens a person's saved Clip in a new tab", {}, 1],
    [
      "leaves the person's tabs alone when an agent take is saved",
      { agentCapture: true },
      0,
    ],
  ])("%s", async (_title, fields, opened) => {
    const harness = await restoreRecording(
      [{ tabId: 1, windowId: 1, lastActiveMs: NOW }],
      { 1: 1 },
      undefined,
      undefined,
      {
        ...fields,
        status: "complete",
        clipsBaseUrl: "https://clips.example.test",
      },
    );

    expect(harness.createdTabs).toHaveLength(opened);
    expect(harness.stored.activeNativeRecording).toBeUndefined();
  });
});

describe("background agent capture retake", () => {
  it("refuses Retake for an agent take so a replacement never reuses its identity", async () => {
    const harness = await restoreRecording(
      [{ tabId: 1, windowId: 1, lastActiveMs: NOW }],
      { 1: 1 },
      undefined,
      undefined,
      { agentCapture: true },
    );

    await expect(harness.restart()).resolves.toEqual({
      ok: false,
      error:
        "Retake is unavailable during an agent capture. Stop or discard this recording first.",
    });
    expect(harness.stored.activeNativeRecording).toMatchObject({
      sessionId: "session-1",
      recordingId: "recording-1",
      status: "recording",
    });
  });
});
