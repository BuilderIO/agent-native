// @vitest-environment happy-dom

import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  _resetSyncTransportRegistryForTests,
  isSyncStreamConnected,
  subscribeSyncEvents,
  useDbSync,
} from "./use-db-sync";

class FakeEventSource {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSED = 2;
  static instances: FakeEventSource[] = [];
  readyState = FakeEventSource.CONNECTING;
  onopen: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onmessage: ((message: { data: string }) => void) | null = null;
  addEventListener(): void {}
  constructor(readonly url: string) {
    FakeEventSource.instances.push(this);
  }
  close(): void {
    this.readyState = FakeEventSource.CLOSED;
  }
  open(): void {
    this.readyState = FakeEventSource.OPEN;
    this.onopen?.();
  }
  drop(): void {
    this.readyState = FakeEventSource.CLOSED;
    this.onerror?.();
  }
}

(
  globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

describe("sync stream state", () => {
  const polls: string[] = [];

  let heldPoll: Promise<void> | null = null;

  beforeEach(() => {
    vi.useFakeTimers();
    FakeEventSource.instances = [];
    polls.length = 0;
    heldPoll = null;
    _resetSyncTransportRegistryForTests();
    vi.stubGlobal("EventSource", FakeEventSource);
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        if (String(input).includes("/_agent-native/poll")) {
          polls.push(String(input));
          if (heldPoll) await heldPoll;
        }
        return Response.json({ version: 0, events: [] });
      }),
    );
  });

  afterEach(() => {
    _resetSyncTransportRegistryForTests();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("is live only while a useDbSync subscription's stream is open", async () => {
    const container = document.createElement("div");
    const root = createRoot(container);
    function Harness() {
      useDbSync({ realtime: { reason: "test stream state" } });
      return null;
    }
    await act(async () => root.render(<Harness />));
    await act(async () => vi.advanceTimersByTimeAsync(50));
    expect(isSyncStreamConnected()).toBe(false);

    await act(async () => FakeEventSource.instances[0]?.open());
    expect(isSyncStreamConnected()).toBe(true);

    await act(async () => root.unmount());
    expect(isSyncStreamConnected()).toBe(false);
  });

  it("is not live for a stream no useDbSync subscription turns into change versions", async () => {
    const unsub = subscribeSyncEvents({ onEvents: () => {} });
    await vi.advanceTimersByTimeAsync(50);
    FakeEventSource.instances[0]?.open();
    expect(isSyncStreamConnected()).toBe(false);
    unsub();
  });

  it("polls at once when a dropped local stream reopens", async () => {
    const unsub = subscribeSyncEvents({
      onEvents: () => {},
      interval: 600_000,
      fallbackInterval: 600_000,
    });
    await vi.advanceTimersByTimeAsync(50);
    FakeEventSource.instances[0]?.open();
    FakeEventSource.instances[0]?.drop();
    await vi.advanceTimersByTimeAsync(2_000);
    expect(FakeEventSource.instances).toHaveLength(2);

    const beforeReopen = polls.length;
    FakeEventSource.instances[1]?.open();
    await vi.advanceTimersByTimeAsync(0);
    expect(polls.length).toBe(beforeReopen + 1);
    unsub();
  });

  it("reads again after the startup read when the local stream first opens", async () => {
    let release = () => {};
    heldPoll = new Promise((resolve) => {
      release = resolve;
    });
    const unsub = subscribeSyncEvents({
      onEvents: () => {},
      interval: 600_000,
      fallbackInterval: 600_000,
    });
    await vi.advanceTimersByTimeAsync(50);
    const startup = polls.length;
    FakeEventSource.instances[0]?.open();
    heldPoll = null;
    release();
    await vi.advanceTimersByTimeAsync(0);
    expect(polls.length).toBe(startup + 1);
    unsub();
  });

  it("reads again after a read that was in flight when the local stream reopened", async () => {
    const unsub = subscribeSyncEvents({
      onEvents: () => {},
      interval: 600_000,
      fallbackInterval: 600_000,
    });
    await vi.advanceTimersByTimeAsync(50);
    FakeEventSource.instances[0]?.open();
    FakeEventSource.instances[0]?.drop();
    await vi.advanceTimersByTimeAsync(2_000);

    let release = () => {};
    heldPoll = new Promise((resolve) => {
      release = resolve;
    });
    window.dispatchEvent(new Event("focus"));
    await vi.advanceTimersByTimeAsync(0);
    const inFlight = polls.length;
    FakeEventSource.instances[1]?.open();
    await vi.advanceTimersByTimeAsync(0);
    expect(polls.length).toBe(inFlight);

    heldPoll = null;
    release();
    await vi.advanceTimersByTimeAsync(0);
    expect(polls.length).toBe(inFlight + 1);
    unsub();
  });
});
