// @vitest-environment happy-dom

import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  sendToDesignAgentChat: vi.fn(() => "design-tab"),
  hostChat: { current: null as "desktop" | "mcp-app" | null },
}));

vi.mock("@/lib/agent-chat", () => ({
  sendToDesignAgentChat: mocks.sendToDesignAgentChat,
}));
vi.mock("@agent-native/core/client/host-chat", () => ({
  getHostChat: () => mocks.hostChat.current,
}));

import { useAgentGenerating } from "./use-agent-generating";

let latest: ReturnType<typeof useAgentGenerating> | null = null;

function Probe({
  onComplete,
  onFailed = () => {},
  onStale = () => {},
  onStopped,
  onRunConfirmed = () => {},
}: {
  onComplete: () => void;
  onFailed?: () => void;
  onStale?: () => void;
  onStopped: () => void;
  onRunConfirmed?: () => void;
}) {
  latest = useAgentGenerating({
    onComplete,
    onFailed,
    onStale,
    onStopped,
    onRunConfirmed,
  });
  return null;
}

describe("useAgentGenerating", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    mocks.sendToDesignAgentChat.mockClear();
    mocks.hostChat.current = null;
    latest = null;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("ends Design generation immediately without scheduling recovery after an explicit stop", async () => {
    const onComplete = vi.fn();
    const onStopped = vi.fn();
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(<Probe onComplete={onComplete} onStopped={onStopped} />);
    });
    await act(async () => {
      latest!.submit("Make a landing page", "Design id: design-1");
      window.dispatchEvent(
        new CustomEvent("agentNative.chatRunning", {
          detail: {
            isRunning: false,
            tabId: "design-tab",
            reason: "stopped",
          },
        }),
      );
    });

    expect(latest!.generating).toBe(false);
    expect(onStopped).toHaveBeenCalledWith("design-tab");

    await act(async () => {
      await vi.advanceTimersByTimeAsync(4_000);
    });
    expect(onComplete).not.toHaveBeenCalled();

    await act(async () => root.unmount());
    container.remove();
  });

  describe("in the Desktop host chat", () => {
    const chatRunning = (detail: Record<string, unknown>) =>
      window.dispatchEvent(
        new CustomEvent("agentNative.chatRunning", { detail }),
      );

    async function mount(handlers: {
      onComplete: () => void;
      onStale: () => void;
      onStopped: () => void;
    }) {
      const fetchMock = vi.fn();
      vi.stubGlobal("fetch", fetchMock);
      const container = document.createElement("div");
      document.body.appendChild(container);
      const root = createRoot(container);
      await act(async () => {
        root.render(<Probe {...handlers} />);
      });
      await act(async () => {
        latest!.submit("Make a landing page", "Design id: design-1");
      });
      return {
        fetchMock,
        cleanup: async () => {
          await act(async () => root.unmount());
          container.remove();
        },
      };
    }

    it("completes on the host's running-to-idle report without the app's run endpoints", async () => {
      mocks.hostChat.current = "desktop";
      const handlers = {
        onComplete: vi.fn(),
        onStale: vi.fn(),
        onStopped: vi.fn(),
      };
      const { fetchMock, cleanup } = await mount(handlers);

      await act(async () => {
        chatRunning({ isRunning: true, tabId: "design-tab" });
        await vi.advanceTimersByTimeAsync(120_000);
      });
      // A minute-plus run is not stale once the host reported it running.
      expect(handlers.onStale).not.toHaveBeenCalled();
      expect(latest!.generating).toBe(true);

      await act(async () => {
        chatRunning({ isRunning: false, tabId: "design-tab" });
      });
      expect(handlers.onComplete).toHaveBeenCalledWith("design-tab");
      expect(handlers.onStopped).not.toHaveBeenCalled();
      expect(latest!.generating).toBe(false);
      expect(fetchMock).not.toHaveBeenCalled();
      await cleanup();
    });

    it("completes a resumed run when the host's first state is already idle", async () => {
      mocks.hostChat.current = "desktop";
      const handlers = {
        onComplete: vi.fn(),
        onStale: vi.fn(),
        onStopped: vi.fn(),
      };
      const container = document.createElement("div");
      document.body.appendChild(container);
      const root = createRoot(container);
      await act(async () => {
        root.render(<Probe {...handlers} />);
      });
      await act(async () => {
        latest!.track("design-tab", {
          resumingStoredRun: true,
          hostManaged: true,
        });
        chatRunning({ isRunning: false, tabId: "design-tab" });
      });

      expect(handlers.onComplete).toHaveBeenCalledWith("design-tab");
      expect(latest!.generating).toBe(false);
      await act(async () => root.unmount());
      container.remove();
    });

    it("marks an unresolved resumed host run stale after the status-resolution window", async () => {
      mocks.hostChat.current = "desktop";
      const handlers = {
        onComplete: vi.fn(),
        onStale: vi.fn(),
        onStopped: vi.fn(),
      };
      const container = document.createElement("div");
      document.body.appendChild(container);
      const root = createRoot(container);
      await act(async () => {
        root.render(<Probe {...handlers} />);
      });
      await act(async () => {
        latest!.track("design-tab", {
          resumingStoredRun: true,
          hostManaged: true,
        });
        await vi.advanceTimersByTimeAsync(5 * 60_000);
      });

      expect(handlers.onStale).toHaveBeenCalledWith("design-tab");
      expect(handlers.onComplete).not.toHaveBeenCalled();
      await act(async () => root.unmount());
      container.remove();
    });

    it("keeps a resumed host run active after the host confirms it is running", async () => {
      mocks.hostChat.current = "desktop";
      const handlers = {
        onComplete: vi.fn(),
        onStale: vi.fn(),
        onStopped: vi.fn(),
      };
      const { cleanup } = await mount(handlers);

      await act(async () => {
        latest!.track("design-tab", {
          resumingStoredRun: true,
          hostManaged: true,
        });
        chatRunning({ isRunning: true, tabId: "design-tab" });
        await vi.advanceTimersByTimeAsync(5 * 60_000);
      });

      expect(handlers.onStale).not.toHaveBeenCalled();
      expect(latest!.generating).toBe(true);
      await act(async () => {
        chatRunning({ isRunning: false, tabId: "design-tab" });
      });
      expect(handlers.onComplete).toHaveBeenCalledWith("design-tab");
      await cleanup();
    });

    it.each(["failed", "run.failed", "run.cancelled"])(
      "routes the host's %s report to failure",
      async (reason) => {
        mocks.hostChat.current = "desktop";
        const handlers = {
          onComplete: vi.fn(),
          onFailed: vi.fn(),
          onStale: vi.fn(),
          onStopped: vi.fn(),
        };
        const { cleanup } = await mount(handlers);

        await act(async () => {
          chatRunning({ isRunning: true, tabId: "design-tab" });
          chatRunning({ isRunning: false, tabId: "design-tab", reason });
        });

        expect(handlers.onFailed).toHaveBeenCalledWith("design-tab");
        expect(handlers.onComplete).not.toHaveBeenCalled();
        await cleanup();
      },
    );

    it("routes a host start failure before running to failure", async () => {
      mocks.hostChat.current = "desktop";
      const handlers = {
        onComplete: vi.fn(),
        onFailed: vi.fn(),
        onStale: vi.fn(),
        onStopped: vi.fn(),
      };
      const { cleanup } = await mount(handlers);

      await act(async () => {
        chatRunning({
          isRunning: false,
          tabId: "design-tab",
          reason: "start_failed",
        });
      });

      expect(handlers.onFailed).toHaveBeenCalledWith("design-tab");
      expect(handlers.onComplete).not.toHaveBeenCalled();
      await cleanup();
    });

    it("ignores an idle report from before the host reported this run, and other tabs", async () => {
      mocks.hostChat.current = "desktop";
      const handlers = {
        onComplete: vi.fn(),
        onStale: vi.fn(),
        onStopped: vi.fn(),
      };
      const { cleanup } = await mount(handlers);

      await act(async () => {
        chatRunning({ isRunning: false, tabId: "design-tab" });
        chatRunning({ isRunning: true, tabId: "other-tab" });
        chatRunning({ isRunning: false, tabId: "other-tab" });
        chatRunning({ isRunning: false });
      });
      expect(handlers.onComplete).not.toHaveBeenCalled();
      expect(latest!.generating).toBe(true);
      await cleanup();
    });

    it("keeps a queued submission pending until the host reports terminal idle", async () => {
      mocks.hostChat.current = "desktop";
      const handlers = {
        onComplete: vi.fn(),
        onStale: vi.fn(),
        onStopped: vi.fn(),
      };
      const { cleanup } = await mount(handlers);

      await act(async () => {
        chatRunning({ isRunning: true, tabId: "design-tab" });
        chatRunning({
          isRunning: false,
          tabId: "design-tab",
          reason: "submission_queued",
        });
      });
      expect(handlers.onComplete).not.toHaveBeenCalled();
      expect(latest!.generating).toBe(true);

      await act(async () => {
        chatRunning({ isRunning: false, tabId: "design-tab" });
      });
      expect(handlers.onComplete).toHaveBeenCalledWith("design-tab");
      await cleanup();
    });

    it("ignores status events for other tabs while Desktop-managed", async () => {
      mocks.hostChat.current = "desktop";
      const handlers = {
        onComplete: vi.fn(),
        onFailed: vi.fn(),
        onStale: vi.fn(),
        onStopped: vi.fn(),
      };
      const { cleanup } = await mount(handlers);

      await act(async () => {
        chatRunning({ isRunning: true, tabId: "design-tab" });
        chatRunning({ isRunning: false, tabId: "other-tab", reason: "failed" });
        chatRunning({ isRunning: false, reason: "start_failed" });
      });
      expect(handlers.onComplete).not.toHaveBeenCalled();
      expect(handlers.onFailed).not.toHaveBeenCalled();
      expect(latest!.generating).toBe(true);

      await act(async () => {
        chatRunning({ isRunning: false, tabId: "design-tab" });
      });
      expect(handlers.onComplete).toHaveBeenCalledWith("design-tab");
      await cleanup();
    });

    it("still goes stale when the host never reports the run", async () => {
      mocks.hostChat.current = "desktop";
      const handlers = {
        onComplete: vi.fn(),
        onStale: vi.fn(),
        onStopped: vi.fn(),
      };
      const { cleanup } = await mount(handlers);

      await act(async () => {
        await vi.advanceTimersByTimeAsync(60_000);
      });
      expect(handlers.onStale).toHaveBeenCalledWith("design-tab");
      expect(handlers.onComplete).not.toHaveBeenCalled();
      await cleanup();
    });

    it("keeps polling the app's run endpoints outside the Desktop host", async () => {
      const handlers = {
        onComplete: vi.fn(),
        onStale: vi.fn(),
        onStopped: vi.fn(),
      };
      const { fetchMock, cleanup } = await mount(handlers);
      fetchMock.mockResolvedValue({ ok: false });

      await act(async () => {
        chatRunning({ isRunning: true, tabId: "design-tab" });
        chatRunning({ isRunning: false, tabId: "design-tab" });
        await vi.advanceTimersByTimeAsync(3_000);
      });
      expect(handlers.onComplete).not.toHaveBeenCalled();
      expect(fetchMock).toHaveBeenCalled();
      await cleanup();
    });
  });

  it("recovers when the chat completion event is lost", async () => {
    const onComplete = vi.fn();
    const onStopped = vi.fn();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: false })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          active: true,
          status: "running",
          runId: "design-run",
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ active: false, status: "idle" }),
      });
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ active: false, status: "idle" }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(<Probe onComplete={onComplete} onStopped={onStopped} />);
    });
    await act(async () => {
      latest!.submit("Make a landing page", "Design id: design-1");
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(3_000);
    });
    expect(latest!.generating).toBe(true);
    expect(onComplete).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_000);
    });
    expect(latest!.generating).toBe(true);
    expect(onComplete).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_000);
    });
    expect(latest!.generating).toBe(true);
    expect(onComplete).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_000);
    });
    expect(latest!.generating).toBe(false);
    expect(onComplete).toHaveBeenCalledWith("design-tab");
    expect(fetchMock).toHaveBeenCalledTimes(4);

    await act(async () => root.unmount());
    container.remove();
  });

  it("waits through initial idle snapshots until it observes the submitted run", async () => {
    const onComplete = vi.fn();
    const onRunConfirmed = vi.fn();
    const onStopped = vi.fn();
    const state = (active: boolean, status: string, runId?: string) => ({
      ok: true,
      json: async () => ({ active, status, ...(runId ? { runId } : {}) }),
    });
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(state(false, "idle"))
      .mockResolvedValueOnce(state(false, "idle"))
      .mockResolvedValueOnce(state(true, "running", "design-run"))
      .mockResolvedValueOnce(state(false, "idle"))
      .mockResolvedValueOnce(state(false, "idle"));
    vi.stubGlobal("fetch", fetchMock);

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(
        <Probe
          onComplete={onComplete}
          onRunConfirmed={onRunConfirmed}
          onStopped={onStopped}
        />,
      );
    });
    await act(async () => {
      latest!.submit("Make a landing page", "Design id: design-1");
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(3_000);
    });
    expect(latest!.generating).toBe(true);
    expect(onComplete).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_000);
    });
    expect(latest!.generating).toBe(true);
    expect(onComplete).not.toHaveBeenCalled();
    expect(onRunConfirmed).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_000);
    });
    expect(latest!.generating).toBe(true);
    expect(onComplete).not.toHaveBeenCalled();
    expect(onRunConfirmed).toHaveBeenCalledWith(
      "design-tab",
      "design-run",
      undefined,
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_000);
    });
    expect(latest!.generating).toBe(false);
    expect(onComplete).toHaveBeenCalledWith("design-tab");
    expect(fetchMock).toHaveBeenCalledTimes(5);

    await act(async () => root.unmount());
    container.remove();
  });

  it("keeps polling a restored run through transient status read failures", async () => {
    const onComplete = vi.fn();
    const onRunConfirmed = vi.fn();
    const onStale = vi.fn();
    const unavailable = { ok: false };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(unavailable)
      .mockResolvedValueOnce(unavailable)
      .mockResolvedValueOnce(unavailable)
      .mockResolvedValueOnce(unavailable)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          active: true,
          status: "running",
          runId: "restored-run",
        }),
      });
    vi.stubGlobal("fetch", fetchMock);

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(
        <Probe
          onComplete={onComplete}
          onRunConfirmed={onRunConfirmed}
          onStopped={vi.fn()}
          onStale={onStale}
        />,
      );
    });
    await act(async () => {
      latest!.track("design_tab", {
        currentRunId: "restored-run",
        resumingStoredRun: true,
      });
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(20_000);
    });
    expect(latest!.generating).toBe(true);
    expect(onStale).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(3_000);
    });
    expect(latest!.generating).toBe(true);
    expect(onRunConfirmed).toHaveBeenCalledWith(
      "design_tab",
      "restored-run",
      undefined,
    );
    expect(fetchMock).toHaveBeenCalledTimes(5);

    await act(async () => root.unmount());
    container.remove();
  });

  it("keeps polling an older restored generation without a run ID through transient failures", async () => {
    const onRunConfirmed = vi.fn();
    const onStale = vi.fn();
    const fetchMock = vi.fn();
    for (let index = 0; index < 13; index += 1) {
      fetchMock.mockResolvedValueOnce({ ok: false });
    }
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        active: true,
        status: "running",
        runId: "restored-legacy-run",
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(
        <Probe
          onComplete={vi.fn()}
          onRunConfirmed={onRunConfirmed}
          onStopped={vi.fn()}
          onStale={onStale}
        />,
      );
    });
    await act(async () => {
      latest!.track("design_tab", { resumingStoredRun: true });
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(65_000);
    });
    expect(latest!.generating).toBe(true);
    expect(onStale).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledTimes(13);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(3_000);
    });
    expect(onRunConfirmed).toHaveBeenCalledWith(
      "design_tab",
      "restored-legacy-run",
      undefined,
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5 * 60_000);
    });
    expect(onStale).not.toHaveBeenCalled();

    await act(async () => root.unmount());
    container.remove();
  });

  it("adopts only an active run when resuming a legacy record without a baseline", async () => {
    const onRunConfirmed = vi.fn();
    const onStale = vi.fn();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          active: false,
          status: "completed",
          runId: "unrelated-terminal-run",
          turnId: "unrelated-turn",
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          active: true,
          status: "running",
          runId: "restored-legacy-run",
          turnId: "restored-legacy-turn",
        }),
      });
    vi.stubGlobal("fetch", fetchMock);

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(
        <Probe
          onComplete={vi.fn()}
          onRunConfirmed={onRunConfirmed}
          onStale={onStale}
          onStopped={vi.fn()}
        />,
      );
    });
    await act(async () => {
      latest!.track("design_tab", {
        resumingStoredRun: true,
        ignorePreviousRun: true,
        previousRunBaselineVerified: false,
      });
      await vi.advanceTimersByTimeAsync(3_000);
    });

    expect(latest!.generating).toBe(true);
    expect(onRunConfirmed).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_000);
    });

    expect(latest!.generating).toBe(true);
    expect(onStale).not.toHaveBeenCalled();
    expect(onRunConfirmed).toHaveBeenCalledWith(
      "design_tab",
      "restored-legacy-run",
      "restored-legacy-turn",
    );
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("threadId=design_tab"),
      expect.objectContaining({ credentials: "same-origin" }),
    );

    await act(async () => root.unmount());
    container.remove();
  });

  it("surfaces a retry state when restored-run status stays unreadable", async () => {
    const onComplete = vi.fn();
    const onStale = vi.fn();
    const fetchMock = vi.fn().mockResolvedValue({ ok: false });
    vi.stubGlobal("fetch", fetchMock);

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(
        <Probe onComplete={onComplete} onStale={onStale} onStopped={vi.fn()} />,
      );
    });
    await act(async () => {
      latest!.track("design_tab", { resumingStoredRun: true });
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5 * 60_000 + 3_000);
    });

    expect(fetchMock.mock.calls.length).toBeGreaterThan(1);
    expect(latest!.generating).toBe(false);
    expect(onStale).toHaveBeenCalledOnce();
    expect(onComplete).not.toHaveBeenCalled();

    await act(async () => root.unmount());
    container.remove();
  });

  it("bounds restored polling when the active run is unrelated", async () => {
    const onComplete = vi.fn();
    const onRunConfirmed = vi.fn();
    const onStale = vi.fn();
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        active: true,
        status: "running",
        runId: "unrelated-run",
        turnId: "turn-b",
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(
        <Probe
          onComplete={onComplete}
          onRunConfirmed={onRunConfirmed}
          onStale={onStale}
          onStopped={vi.fn()}
        />,
      );
    });
    await act(async () => {
      latest!.track("design_tab", {
        currentRunId: "restored-run",
        currentTurnId: "turn-a",
        resumingStoredRun: true,
      });
      await vi.advanceTimersByTimeAsync(3_000);
    });

    expect(latest!.generating).toBe(true);
    expect(onStale).not.toHaveBeenCalled();
    expect(onRunConfirmed).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5 * 60_000);
    });

    expect(latest!.generating).toBe(false);
    expect(onStale).toHaveBeenCalledOnce();
    expect(onComplete).not.toHaveBeenCalled();
    expect(onRunConfirmed).not.toHaveBeenCalled();

    await act(async () => root.unmount());
    container.remove();
  });

  it("bounds restored polling when the terminal run is unrelated", async () => {
    const onComplete = vi.fn();
    const onRunConfirmed = vi.fn();
    const onStale = vi.fn();
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        active: false,
        status: "completed",
        runId: "unrelated-run",
        turnId: "turn-b",
        terminalReason: "done",
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(
        <Probe
          onComplete={onComplete}
          onRunConfirmed={onRunConfirmed}
          onStale={onStale}
          onStopped={vi.fn()}
        />,
      );
    });
    await act(async () => {
      latest!.track("design_tab", {
        currentRunId: "restored-run",
        currentTurnId: "turn-a",
        resumingStoredRun: true,
      });
      await vi.advanceTimersByTimeAsync(3_000);
    });

    expect(latest!.generating).toBe(true);
    expect(onStale).not.toHaveBeenCalled();
    expect(onRunConfirmed).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5 * 60_000);
    });

    expect(latest!.generating).toBe(false);
    expect(onStale).toHaveBeenCalledOnce();
    expect(onComplete).not.toHaveBeenCalled();
    expect(onRunConfirmed).not.toHaveBeenCalled();

    await act(async () => root.unmount());
    container.remove();
  });

  it("bounds restored polling when idle status carries an unrelated run ID", async () => {
    const onComplete = vi.fn();
    const onStale = vi.fn();
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        active: false,
        status: "idle",
        runId: "unrelated-run",
        turnId: "turn-b",
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(
        <Probe onComplete={onComplete} onStale={onStale} onStopped={vi.fn()} />,
      );
    });
    await act(async () => {
      latest!.track("design_tab", {
        currentRunId: "restored-run",
        currentTurnId: "turn-a",
        resumingStoredRun: true,
      });
      await vi.advanceTimersByTimeAsync(3_000);
    });

    expect(latest!.generating).toBe(true);
    expect(onStale).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5 * 60_000);
    });

    expect(latest!.generating).toBe(false);
    expect(onStale).toHaveBeenCalledOnce();
    expect(onComplete).not.toHaveBeenCalled();

    await act(async () => root.unmount());
    container.remove();
  });

  it("clears restored-run resolution timeout when the tracked run appears", async () => {
    const onRunConfirmed = vi.fn();
    const onStale = vi.fn();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          active: true,
          status: "running",
          runId: "unrelated-run",
          turnId: "turn-b",
        }),
      })
      .mockResolvedValue({
        ok: true,
        json: async () => ({
          active: true,
          status: "running",
          runId: "restored-run",
          turnId: "turn-a",
        }),
      });
    vi.stubGlobal("fetch", fetchMock);

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(
        <Probe
          onComplete={vi.fn()}
          onRunConfirmed={onRunConfirmed}
          onStale={onStale}
          onStopped={vi.fn()}
        />,
      );
    });
    await act(async () => {
      latest!.track("design_tab", {
        currentRunId: "restored-run",
        currentTurnId: "turn-a",
        resumingStoredRun: true,
      });
      await vi.advanceTimersByTimeAsync(8_000);
    });

    expect(latest!.generating).toBe(true);
    expect(onRunConfirmed).toHaveBeenCalledWith(
      "design_tab",
      "restored-run",
      "turn-a",
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5 * 60_000);
    });

    expect(latest!.generating).toBe(true);
    expect(onStale).not.toHaveBeenCalled();

    await act(async () => root.unmount());
    container.remove();
  });

  it("clears the restored-run status failure timeout on unmount", async () => {
    const onStale = vi.fn();
    const fetchMock = vi.fn().mockResolvedValue({ ok: false });
    vi.stubGlobal("fetch", fetchMock);

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(
        <Probe onComplete={vi.fn()} onStale={onStale} onStopped={vi.fn()} />,
      );
    });
    await act(async () => {
      latest!.track("design_tab", { resumingStoredRun: true });
      await vi.advanceTimersByTimeAsync(3_000);
    });

    expect(fetchMock).toHaveBeenCalledOnce();

    await act(async () => root.unmount());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5 * 60_000);
    });

    expect(onStale).not.toHaveBeenCalled();
    container.remove();
  });

  it("marks a restored run stale only after repeated authoritative idle reads", async () => {
    const onComplete = vi.fn();
    const onStale = vi.fn();
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ active: false, status: "idle" }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(
        <Probe onComplete={onComplete} onStale={onStale} onStopped={vi.fn()} />,
      );
    });
    await act(async () => {
      latest!.track("design_tab", {
        currentRunId: "missing-run",
        resumingStoredRun: true,
      });
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(28_000);
    });
    expect(latest!.generating).toBe(false);
    expect(onStale).toHaveBeenCalledTimes(1);
    expect(onComplete).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledTimes(4);

    await act(async () => root.unmount());
    container.remove();
  });

  it("waits across a continuation handoff and idle gap", async () => {
    const onComplete = vi.fn();
    const onStopped = vi.fn();
    const state = (
      active: boolean,
      status: string,
      runId?: string,
      terminalReason?: string,
      turnId?: string,
    ) => ({
      ok: true,
      json: async () => ({
        active,
        status,
        ...(runId ? { runId } : {}),
        ...(terminalReason ? { terminalReason } : {}),
        ...(turnId ? { turnId } : {}),
      }),
    });
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        state(false, "completed", "design-run-1", "stream_ended", "turn-1"),
      )
      .mockResolvedValueOnce(state(false, "idle"))
      .mockResolvedValueOnce(
        state(true, "running", "design-run-2", undefined, "turn-1"),
      )
      .mockResolvedValueOnce(
        state(false, "completed", "design-run-2", "done", "turn-1"),
      )
      .mockResolvedValueOnce(state(false, "idle"));
    vi.stubGlobal("fetch", fetchMock);

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(<Probe onComplete={onComplete} onStopped={onStopped} />);
    });
    await act(async () => {
      latest!.submit("Make a landing page", "Design id: design-1");
      window.dispatchEvent(
        new CustomEvent("agentNative.chatRunning", {
          detail: {
            isRunning: false,
            tabId: "design-tab",
            runId: "design-run-1",
            reason: "run.completed",
          },
        }),
      );
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(4_000);
    });
    expect(latest!.generating).toBe(true);
    expect(onComplete).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(9_000);
    });
    expect(latest!.generating).toBe(true);
    expect(onComplete).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_000);
    });
    expect(latest!.generating).toBe(false);
    expect(onComplete).toHaveBeenCalledWith("design-tab");
    expect(fetchMock).toHaveBeenCalledTimes(5);

    await act(async () => root.unmount());
    container.remove();
  });

  it("ignores the previous completed run when a continuation reuses its thread", async () => {
    const onComplete = vi.fn();
    const onFailed = vi.fn();
    const state = (
      active: boolean,
      status: string,
      runId?: string,
      terminalReason?: string,
      extra: Record<string, unknown> = {},
    ) => ({
      ok: true,
      json: async () => ({
        active,
        status,
        ...(runId ? { runId } : {}),
        ...(terminalReason ? { terminalReason } : {}),
        ...extra,
      }),
    });
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(state(false, "completed", "design-run-1", "done"))
      .mockResolvedValueOnce(state(false, "completed", "design-run-1", "done"))
      .mockResolvedValueOnce(
        state(true, "running", "design-run-2", undefined, {
          successorOfRunId: "design-run-1",
        }),
      )
      .mockResolvedValueOnce(
        state(false, "completed", "design-run-2", "done", {
          successorOfRunId: "design-run-1",
        }),
      )
      .mockResolvedValueOnce(state(false, "idle"));
    vi.stubGlobal("fetch", fetchMock);

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(
        <Probe
          onComplete={onComplete}
          onFailed={onFailed}
          onStopped={vi.fn()}
        />,
      );
    });
    await act(async () => {
      latest!.track("design_tab", {
        ignorePreviousRun: true,
        previousRunId: "design-run-1",
      });
      window.dispatchEvent(
        new CustomEvent("agentNative.chatRunning", {
          detail: {
            isRunning: false,
            tabId: "design_tab",
            runId: "design-run-1",
            reason: "run.failed",
          },
        }),
      );
      await vi.advanceTimersByTimeAsync(8_000);
    });
    expect(latest!.generating).toBe(true);
    expect(onComplete).not.toHaveBeenCalled();
    expect(onFailed).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(15_000);
    });
    expect(latest!.generating).toBe(false);
    expect(onComplete).toHaveBeenCalledWith("design_tab");
    expect(onFailed).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledTimes(5);

    await act(async () => root.unmount());
    container.remove();
  });

  it("waits for an active successor when a continuation baseline is unverified", async () => {
    const onComplete = vi.fn();
    const state = (
      active: boolean,
      status: string,
      runId?: string,
      terminalReason?: string,
      extra: Record<string, unknown> = {},
    ) => ({
      ok: true,
      json: async () => ({
        active,
        status,
        ...(runId ? { runId } : {}),
        ...(terminalReason ? { terminalReason } : {}),
        ...extra,
      }),
    });
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        state(false, "completed", "intermediate-run", "done"),
      )
      .mockResolvedValueOnce(state(false, "idle"))
      .mockResolvedValueOnce(
        state(true, "running", "new-run", undefined, {
          successorOfRunId: "old-run",
        }),
      )
      .mockResolvedValueOnce(
        state(false, "completed", "new-run", "done", {
          successorOfRunId: "old-run",
        }),
      )
      .mockResolvedValueOnce(state(false, "idle"));
    vi.stubGlobal("fetch", fetchMock);

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(<Probe onComplete={onComplete} onStopped={vi.fn()} />);
    });
    await act(async () => {
      latest!.track("design_tab", {
        ignorePreviousRun: true,
        previousRunId: "old-run",
        previousRunBaselineVerified: false,
      });
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(8_000);
    });
    expect(latest!.generating).toBe(true);
    expect(onComplete).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(15_000);
    });
    expect(latest!.generating).toBe(false);
    expect(onComplete).toHaveBeenCalledWith("design_tab");
    expect(fetchMock).toHaveBeenCalledTimes(5);

    await act(async () => root.unmount());
    container.remove();
  });

  it("ignores unrelated active activity when an unverified continuation has no run baseline", async () => {
    const onComplete = vi.fn();
    const onFailed = vi.fn();
    const state = (runId: string, extra: Record<string, unknown> = {}) => ({
      ok: true,
      json: async () => ({ active: true, status: "running", runId, ...extra }),
    });
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(state("unrelated-run"))
      .mockResolvedValueOnce(
        state("successor-run", {
          successorOfRunId: "previous-run",
        }),
      )
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          active: false,
          status: "completed",
          runId: "successor-run",
          successorOfRunId: "previous-run",
          terminalReason: "done",
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ active: false, status: "idle" }),
      });
    vi.stubGlobal("fetch", fetchMock);

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(
        <Probe
          onComplete={onComplete}
          onFailed={onFailed}
          onStopped={vi.fn()}
        />,
      );
    });
    await act(async () => {
      latest!.track("design_tab", {
        ignorePreviousRun: true,
        previousRunId: "previous-run",
        previousRunBaselineVerified: false,
      });
      await vi.advanceTimersByTimeAsync(8_000);
    });
    expect(latest!.generating).toBe(true);
    expect(onComplete).not.toHaveBeenCalled();
    expect(onFailed).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_000);
    });
    expect(latest!.generating).toBe(false);
    expect(onComplete).toHaveBeenCalledWith("design_tab");

    await act(async () => root.unmount());
    container.remove();
  });

  it("requires provenance for a different run when the tracked continuation turn is missing", async () => {
    const onComplete = vi.fn();
    const onFailed = vi.fn();
    const state = (
      active: boolean,
      status: string,
      runId: string,
      extra: Record<string, unknown> = {},
    ) => ({
      ok: true,
      json: async () => ({ active, status, runId, ...extra }),
    });
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(state(false, "truncated", "source-run"))
      .mockResolvedValueOnce(state(true, "running", "unrelated-run"))
      .mockResolvedValueOnce(
        state(true, "running", "successor-run", {
          successorOfRunId: "source-run",
        }),
      )
      .mockResolvedValueOnce(
        state(false, "completed", "successor-run", {
          terminalReason: "done",
        }),
      )
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ active: false, status: "idle" }),
      });
    vi.stubGlobal("fetch", fetchMock);

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(
        <Probe
          onComplete={onComplete}
          onFailed={onFailed}
          onStopped={vi.fn()}
        />,
      );
    });
    await act(async () => {
      latest!.track("design_tab", {
        ignorePreviousRun: true,
        previousRunId: "previous-run",
        previousRunBaselineVerified: false,
        currentRunId: "source-run",
      });
      await vi.advanceTimersByTimeAsync(28_000);
    });

    expect(latest!.generating).toBe(false);
    expect(onComplete).toHaveBeenCalledWith("design_tab");
    expect(onFailed).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledTimes(5);

    await act(async () => root.unmount());
    container.remove();
  });

  it("accepts a first-poll terminal successor when the server proves its predecessor", async () => {
    const onComplete = vi.fn();
    const state = (runId: string, successorOfRunId: string) => ({
      ok: true,
      json: async () => ({
        active: false,
        status: "completed",
        runId,
        successorOfRunId,
        terminalReason: "done",
      }),
    });
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(state("successor-run", "previous-run"))
      .mockResolvedValueOnce(state("successor-run", "previous-run"));
    vi.stubGlobal("fetch", fetchMock);

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(<Probe onComplete={onComplete} onStopped={vi.fn()} />);
    });
    await act(async () => {
      latest!.track("design_tab", {
        ignorePreviousRun: true,
        previousRunId: "previous-run",
        previousRunBaselineVerified: false,
      });
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(8_000);
    });

    expect(latest!.generating).toBe(false);
    expect(onComplete).toHaveBeenCalledWith("design_tab");
    expect(fetchMock).toHaveBeenCalledTimes(2);

    await act(async () => root.unmount());
    container.remove();
  });

  it.each(["user", "user_stuck_retry"])(
    "treats the requested abort reason %s as a user stop",
    async (reason) => {
      const onFailed = vi.fn();
      const onStopped = vi.fn();
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
          ok: true,
          json: async () => ({
            active: false,
            status: "aborted",
            runId: "design-run",
            terminalReason: `aborted:${reason}`,
          }),
        }),
      );

      const container = document.createElement("div");
      document.body.appendChild(container);
      const root = createRoot(container);
      await act(async () => {
        root.render(
          <Probe
            onComplete={vi.fn()}
            onFailed={onFailed}
            onStopped={onStopped}
          />,
        );
      });
      await act(async () => {
        latest!.submit("Make a landing page", "Design id: design-1");
        await vi.advanceTimersByTimeAsync(3_000);
      });

      expect(latest!.generating).toBe(false);
      expect(onStopped).toHaveBeenCalledWith("design-tab");
      expect(onFailed).not.toHaveBeenCalled();

      await act(async () => root.unmount());
      container.remove();
    },
  );

  it("surfaces a server abort as failure instead of treating it as a user stop", async () => {
    const onFailed = vi.fn();
    const onStopped = vi.fn();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          active: false,
          status: "aborted",
          runId: "design-run",
          terminalReason: "aborted:duplicate_submission",
        }),
      }),
    );

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(
        <Probe
          onComplete={vi.fn()}
          onFailed={onFailed}
          onStopped={onStopped}
        />,
      );
    });
    await act(async () => {
      latest!.submit("Make a landing page", "Design id: design-1");
      await vi.advanceTimersByTimeAsync(3_000);
    });

    expect(latest!.generating).toBe(false);
    expect(onFailed).toHaveBeenCalledWith("design-tab");
    expect(onStopped).not.toHaveBeenCalled();

    await act(async () => root.unmount());
    container.remove();
  });

  it.each([
    [false, { retryable: false }],
    [true, { retryable: true }],
  ])(
    "passes the server's retryable=%s verdict for an errored run",
    async (retryable, failure) => {
      const onFailed = vi.fn();
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
          ok: true,
          json: async () => ({
            active: false,
            status: "errored",
            runId: "design-run",
            terminalReason: "error:invalid_request",
            retryable,
          }),
        }),
      );

      const container = document.createElement("div");
      document.body.appendChild(container);
      const root = createRoot(container);
      await act(async () => {
        root.render(
          <Probe
            onComplete={vi.fn()}
            onFailed={onFailed}
            onStopped={vi.fn()}
          />,
        );
      });
      await act(async () => {
        latest?.submit("Make a landing page", "Design id: design-1");
        await vi.advanceTimersByTimeAsync(3_000);
      });

      expect(latest?.generating).toBe(false);
      expect(onFailed).toHaveBeenCalledWith("design-tab", failure);

      await act(async () => root.unmount());
      container.remove();
    },
  );

  it.each(["missing_api_key", "error:AGENT_CHAT_AI_SETUP_REQUIRED"])(
    "flags an errored run ended by %s as setup required",
    async (terminalReason) => {
      const onFailed = vi.fn();
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
          ok: true,
          json: async () => ({
            active: false,
            status: "errored",
            runId: "design-run",
            terminalReason,
            retryable: false,
          }),
        }),
      );

      const container = document.createElement("div");
      document.body.appendChild(container);
      const root = createRoot(container);
      await act(async () => {
        root.render(
          <Probe
            onComplete={vi.fn()}
            onFailed={onFailed}
            onStopped={vi.fn()}
          />,
        );
      });
      await act(async () => {
        latest?.submit("Make a landing page", "Design id: design-1");
        await vi.advanceTimersByTimeAsync(3_000);
      });

      expect(onFailed).toHaveBeenCalledWith("design-tab", {
        retryable: false,
        setupRequired: true,
      });

      await act(async () => root.unmount());
      container.remove();
    },
  );

  it("fails a start_failed event immediately with retryable generation state", async () => {
    const onFailed = vi.fn();
    const onStale = vi.fn();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ active: false, status: "idle" }),
      }),
    );
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(
        <Probe
          onComplete={vi.fn()}
          onFailed={onFailed}
          onStale={onStale}
          onStopped={vi.fn()}
        />,
      );
    });
    await act(async () => {
      latest!.submit("Make a landing page", "Design id: design-1");
      window.dispatchEvent(
        new CustomEvent("agentNative.chatRunning", {
          detail: {
            isRunning: false,
            tabId: "design-tab",
            reason: "start_failed",
          },
        }),
      );
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(latest!.generating).toBe(false);
    expect(onFailed).toHaveBeenCalledOnce();
    expect(onStale).not.toHaveBeenCalled();

    await act(async () => root.unmount());
    container.remove();
  });

  it("keeps tracking when status confirms a run after start_failed", async () => {
    const onFailed = vi.fn();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          active: true,
          status: "running",
          runId: "accepted-run",
        }),
      }),
    );
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(
        <Probe onComplete={vi.fn()} onFailed={onFailed} onStopped={vi.fn()} />,
      );
    });
    await act(async () => {
      latest!.submit("Make a landing page", "Design id: design-1");
      window.dispatchEvent(
        new CustomEvent("agentNative.chatRunning", {
          detail: {
            isRunning: false,
            tabId: "design-tab",
            reason: "start_failed",
          },
        }),
      );
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(latest!.generating).toBe(true);
    expect(onFailed).not.toHaveBeenCalled();

    await act(async () => root.unmount());
    container.remove();
  });

  it("bounds a continuation handoff that never produces a successor", async () => {
    const onFailed = vi.fn();
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        active: false,
        status: "truncated",
        runId: "truncated-run",
        terminalReason: "stream_ended",
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(
        <Probe onComplete={vi.fn()} onFailed={onFailed} onStopped={vi.fn()} />,
      );
    });
    await act(async () => {
      latest!.submit("Make a landing page", "Design id: design-1");
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5 * 60_000 + 3_000);
    });

    expect(latest!.generating).toBe(false);
    expect(onFailed).toHaveBeenCalledOnce();

    await act(async () => root.unmount());
    container.remove();
  });

  it("does not complete a legacy run_timeout status normalized as completed", async () => {
    const onComplete = vi.fn();
    const onFailed = vi.fn();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          active: false,
          status: "completed",
          runId: "legacy-timeout-run",
          terminalReason: "run_timeout",
        }),
      }),
    );

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(
        <Probe
          onComplete={onComplete}
          onFailed={onFailed}
          onStopped={vi.fn()}
        />,
      );
    });
    await act(async () => {
      latest!.submit("Make a landing page", "Design id: design-1");
      await vi.advanceTimersByTimeAsync(3_000);
    });

    expect(latest!.generating).toBe(true);
    expect(onComplete).not.toHaveBeenCalled();
    expect(onFailed).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5 * 60_000);
    });

    expect(latest!.generating).toBe(false);
    expect(onComplete).not.toHaveBeenCalled();
    expect(onFailed).toHaveBeenCalledOnce();

    await act(async () => root.unmount());
    container.remove();
  });

  it("keeps awaiting redispatch alive through the bounded handoff window", async () => {
    const onFailed = vi.fn();
    const onStale = vi.fn();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          active: false,
          status: "running",
          runId: "deferred-run",
          successorOfRunId: "previous-run",
          awaitingRedispatch: true,
        }),
      }),
    );

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(
        <Probe
          onComplete={vi.fn()}
          onFailed={onFailed}
          onStale={onStale}
          onStopped={vi.fn()}
        />,
      );
    });
    await act(async () => {
      latest!.track("design_tab", {
        ignorePreviousRun: true,
        previousRunId: "previous-run",
        previousRunBaselineVerified: false,
      });
      window.dispatchEvent(
        new CustomEvent("agentNative.chatRunning", {
          detail: {
            isRunning: false,
            tabId: "design_tab",
            reason: "start_failed",
          },
        }),
      );
      await vi.advanceTimersByTimeAsync(0);
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000);
    });

    expect(latest!.generating).toBe(true);
    expect(onStale).not.toHaveBeenCalled();
    expect(onFailed).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(4 * 60_000);
    });

    expect(latest!.generating).toBe(false);
    expect(onStale).not.toHaveBeenCalled();
    expect(onFailed).toHaveBeenCalledOnce();

    await act(async () => root.unmount());
    container.remove();
  });

  it("accepts awaitingRedispatch and clears its deadline when the successor runs", async () => {
    const onComplete = vi.fn();
    const onFailed = vi.fn();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          active: false,
          status: "running",
          runId: "successor-run",
          successorOfRunId: "previous-run",
          awaitingRedispatch: true,
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          active: true,
          status: "running",
          runId: "successor-run",
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          active: false,
          status: "completed",
          runId: "successor-run",
          terminalReason: "done",
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ active: false, status: "idle" }),
      });
    vi.stubGlobal("fetch", fetchMock);

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(
        <Probe
          onComplete={onComplete}
          onFailed={onFailed}
          onStopped={vi.fn()}
        />,
      );
    });
    await act(async () => {
      latest!.track("design_tab", {
        ignorePreviousRun: true,
        previousRunId: "previous-run",
        previousRunBaselineVerified: false,
      });
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(18_000);
    });
    expect(latest!.generating).toBe(false);
    expect(onComplete).toHaveBeenCalledWith("design_tab");
    expect(onFailed).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5 * 60_000);
    });
    expect(onFailed).not.toHaveBeenCalled();

    await act(async () => root.unmount());
    container.remove();
  });

  it("only follows a continuation successor from the same turn", async () => {
    const onComplete = vi.fn();
    const onFailed = vi.fn();
    const state = (
      active: boolean,
      status: string,
      runId: string,
      turnId: string,
      extra: Record<string, unknown> = {},
    ) => ({
      ok: true,
      json: async () => ({ active, status, runId, turnId, ...extra }),
    });
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(state(false, "truncated", "source-run", "turn-a"))
      .mockResolvedValueOnce(state(true, "running", "unrelated-run", "turn-b"))
      .mockResolvedValueOnce(state(true, "running", "successor-run", "turn-a"))
      .mockResolvedValueOnce(
        state(false, "completed", "successor-run", "turn-a", {
          terminalReason: "done",
        }),
      )
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ active: false, status: "idle" }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ active: false, status: "idle" }),
      });
    vi.stubGlobal("fetch", fetchMock);

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(
        <Probe
          onComplete={onComplete}
          onFailed={onFailed}
          onStopped={vi.fn()}
        />,
      );
    });
    await act(async () => {
      latest!.track("design_tab", {
        ignorePreviousRun: true,
        previousRunId: "previous-run",
        previousRunBaselineVerified: false,
        currentRunId: "source-run",
        currentTurnId: "turn-a",
      });
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(28_000);
    });

    expect(latest!.generating).toBe(false);
    expect(onComplete).toHaveBeenCalledWith("design_tab");
    expect(onFailed).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledTimes(5);

    await act(async () => root.unmount());
    container.remove();
  });

  it("requires successor provenance when only the predecessor baseline is saved", async () => {
    const onComplete = vi.fn();
    const onRunConfirmed = vi.fn();
    const state = (
      active: boolean,
      status: string,
      runId: string,
      extra: Record<string, unknown> = {},
    ) => ({
      ok: true,
      json: async () => ({ active, status, runId, ...extra }),
    });
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        state(false, "completed", "unrelated-run", {
          terminalReason: "done",
        }),
      )
      .mockResolvedValueOnce(
        state(false, "completed", "successor-run", {
          successorOfRunId: "previous-run",
          terminalReason: "done",
        }),
      )
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ active: false, status: "idle" }),
      });
    vi.stubGlobal("fetch", fetchMock);

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(
        <Probe
          onComplete={onComplete}
          onRunConfirmed={onRunConfirmed}
          onStopped={vi.fn()}
        />,
      );
    });
    await act(async () => {
      latest!.track("design_tab", {
        ignorePreviousRun: true,
        previousRunId: "previous-run",
        previousRunBaselineVerified: true,
      });
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(8_000);
    });
    expect(latest!.generating).toBe(true);
    expect(onRunConfirmed).toHaveBeenCalledTimes(1);
    expect(onRunConfirmed).toHaveBeenCalledWith(
      "design_tab",
      "successor-run",
      undefined,
    );
    expect(onComplete).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_000);
    });
    expect(latest!.generating).toBe(false);
    expect(onComplete).toHaveBeenCalledWith("design_tab");

    await act(async () => root.unmount());
    container.remove();
  });

  it("recovers the turn ID for a resumed generation before following its successor", async () => {
    const onComplete = vi.fn();
    let activePollCount = 0;
    const fetchMock = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.includes("/runs/latest?")) {
        return {
          ok: true,
          json: async () => ({ threadId: "design_tab", turnId: "turn-a" }),
        };
      }
      activePollCount += 1;
      if (activePollCount === 1) {
        return {
          ok: true,
          json: async () => ({
            active: false,
            status: "completed",
            runId: "successor-run",
            turnId: "turn-a",
            terminalReason: "done",
          }),
        };
      }
      return {
        ok: true,
        json: async () => ({ active: false, status: "idle" }),
      };
    });
    vi.stubGlobal("fetch", fetchMock);

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(<Probe onComplete={onComplete} onStopped={vi.fn()} />);
    });
    await act(async () => {
      latest!.track("design_tab", {
        ignorePreviousRun: true,
        previousRunId: "previous-run",
        previousRunBaselineVerified: false,
        currentRunId: "source-run",
      });
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(8_000);
    });

    expect(latest!.generating).toBe(false);
    expect(onComplete).toHaveBeenCalledWith("design_tab");
    expect(
      fetchMock.mock.calls.some(([request]) =>
        String(request).includes("/runs/latest?"),
      ),
    ).toBe(true);

    await act(async () => root.unmount());
    container.remove();
  });

  it("rejects an unrelated deferred run after a start failure", async () => {
    const onFailed = vi.fn();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          active: false,
          status: "running",
          runId: "unrelated-run",
          turnId: "turn-b",
          awaitingRedispatch: true,
        }),
      }),
    );

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(
        <Probe onComplete={vi.fn()} onFailed={onFailed} onStopped={vi.fn()} />,
      );
    });
    await act(async () => {
      latest!.track("design_tab", {
        ignorePreviousRun: true,
        previousRunId: "previous-run",
        previousRunBaselineVerified: false,
        currentRunId: "source-run",
        currentTurnId: "turn-a",
      });
      window.dispatchEvent(
        new CustomEvent("agentNative.chatRunning", {
          detail: {
            isRunning: false,
            tabId: "design_tab",
            reason: "start_failed",
          },
        }),
      );
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(latest!.generating).toBe(false);
    expect(onFailed).toHaveBeenCalledOnce();

    await act(async () => root.unmount());
    container.remove();
  });

  it("accepts a terminal successor after a verified idle baseline", async () => {
    const onComplete = vi.fn();
    const state = (
      active: boolean,
      status: string,
      runId?: string,
      terminalReason?: string,
    ) => ({
      ok: true,
      json: async () => ({
        active,
        status,
        ...(runId ? { runId } : {}),
        ...(terminalReason ? { terminalReason } : {}),
      }),
    });
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(state(false, "completed", "new-run", "done"))
      .mockResolvedValueOnce(state(false, "idle"));
    vi.stubGlobal("fetch", fetchMock);

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(<Probe onComplete={onComplete} onStopped={vi.fn()} />);
    });
    await act(async () => {
      latest!.track("design_tab", {
        ignorePreviousRun: true,
        previousRunBaselineVerified: true,
      });
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(8_000);
    });
    expect(latest!.generating).toBe(false);
    expect(onComplete).toHaveBeenCalledWith("design_tab");
    expect(fetchMock).toHaveBeenCalledTimes(2);

    await act(async () => root.unmount());
    container.remove();
  });

  it("does not reuse an observed run ID over a verified idle baseline", async () => {
    const onComplete = vi.fn();
    const onRunConfirmed = vi.fn();
    const state = (active: boolean, status: string, runId?: string) => ({
      ok: true,
      json: async () => ({ active, status, ...(runId ? { runId } : {}) }),
    });
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(state(true, "running", "observed-run"))
      .mockResolvedValueOnce(state(false, "completed", "observed-run"))
      .mockResolvedValueOnce(state(false, "idle"));
    vi.stubGlobal("fetch", fetchMock);

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(
        <Probe
          onComplete={onComplete}
          onRunConfirmed={onRunConfirmed}
          onStopped={vi.fn()}
        />,
      );
    });
    await act(async () => {
      latest!.track("design_tab");
      await vi.advanceTimersByTimeAsync(3_000);
    });
    expect(onRunConfirmed).toHaveBeenCalledTimes(1);

    await act(async () => {
      window.dispatchEvent(
        new CustomEvent("agentNative.chatRunning", {
          detail: { isRunning: false, tabId: "design_tab", reason: "stopped" },
        }),
      );
      latest!.track("design_tab", {
        ignorePreviousRun: true,
        previousRunBaselineVerified: true,
      });
      await vi.advanceTimersByTimeAsync(8_000);
    });

    expect(onRunConfirmed).toHaveBeenCalledTimes(2);
    expect(latest!.generating).toBe(false);
    expect(onComplete).toHaveBeenCalledWith("design_tab");

    await act(async () => root.unmount());
    container.remove();
  });

  it("follows the run a skipped question form submitted instead of going stale", async () => {
    const onComplete = vi.fn();
    const onStale = vi.fn();
    const onRunConfirmed = vi.fn();
    let skipRunFinished = false;
    let polls = 0;
    const fetchMock = vi.fn(async () => {
      polls += 1;
      const state =
        polls === 1
          ? {
              active: false,
              status: "completed",
              runId: "question-run",
              turnId: "question-turn",
              terminalReason: "done",
            }
          : !skipRunFinished
            ? {
                active: true,
                status: "running",
                runId: "skip-run",
                turnId: "skip-turn",
              }
            : polls % 2 === 0
              ? {
                  active: false,
                  status: "completed",
                  runId: "skip-run",
                  turnId: "skip-turn",
                  terminalReason: "done",
                }
              : { active: false, status: "idle" };
      return { ok: true, json: async () => state };
    });
    vi.stubGlobal("fetch", fetchMock);

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(
        <Probe
          onComplete={onComplete}
          onStale={onStale}
          onRunConfirmed={onRunConfirmed}
          onStopped={vi.fn()}
        />,
      );
    });
    await act(async () => {
      latest?.track("design_tab", {
        ignorePreviousRun: true,
        previousRunId: "question-run",
        previousRunBaselineVerified: true,
        currentTurnId: "question-turn",
      });
      window.dispatchEvent(
        new CustomEvent("agentNative.chatRunning", {
          detail: {
            isRunning: true,
            threadId: "design_tab",
            tabId: "design_tab",
          },
        }),
      );
      window.dispatchEvent(
        new CustomEvent("agentNative.chatRunning", {
          detail: {
            isRunning: true,
            threadId: "design_tab",
            tabId: "design_tab",
            runId: "skip-run",
            reason: "run.submitted",
          },
        }),
      );
      await vi.advanceTimersByTimeAsync(65_000);
    });

    expect(onStale).not.toHaveBeenCalled();
    expect(latest?.generating).toBe(true);
    expect(onRunConfirmed).toHaveBeenCalledWith(
      "design_tab",
      "skip-run",
      undefined,
    );

    skipRunFinished = true;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(15_000);
    });
    expect(onStale).not.toHaveBeenCalled();
    expect(onComplete).toHaveBeenCalledWith("design_tab");
    expect(latest?.generating).toBe(false);

    await act(async () => root.unmount());
    container.remove();
  });

  it("keeps a resumed run when another submitted run starts on its tab", async () => {
    const onRunConfirmed = vi.fn();
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        active: true,
        status: "running",
        runId: "tracked-run",
        turnId: "tracked-turn",
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(
        <Probe
          onComplete={vi.fn()}
          onRunConfirmed={onRunConfirmed}
          onStopped={vi.fn()}
        />,
      );
    });
    await act(async () => {
      latest?.track("design_tab", {
        currentRunId: "tracked-run",
        currentTurnId: "tracked-turn",
      });
      window.dispatchEvent(
        new CustomEvent("agentNative.chatRunning", {
          detail: {
            isRunning: true,
            threadId: "design_tab",
            tabId: "design_tab",
            runId: "other-run",
            reason: "run.submitted",
          },
        }),
      );
      await vi.advanceTimersByTimeAsync(4_000);
    });

    expect(onRunConfirmed).not.toHaveBeenCalledWith(
      "design_tab",
      "other-run",
      expect.anything(),
    );
    expect(onRunConfirmed).toHaveBeenCalledWith(
      "design_tab",
      "tracked-run",
      "tracked-turn",
    );

    await act(async () => root.unmount());
    container.remove();
  });

  it("clears an unconfirmed generation after the start timeout", async () => {
    const onComplete = vi.fn();
    const onStale = vi.fn();
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ active: false, status: "idle" }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(
        <Probe onComplete={onComplete} onStale={onStale} onStopped={vi.fn()} />,
      );
    });
    await act(async () => {
      latest!.submit("Make a landing page", "Design id: design-1");
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000);
    });
    expect(latest!.generating).toBe(false);
    expect(onStale).toHaveBeenCalledWith("design-tab");
    expect(onComplete).not.toHaveBeenCalled();

    await act(async () => root.unmount());
    container.remove();
  });

  it("surfaces an errored run instead of reporting successful completion", async () => {
    const onComplete = vi.fn();
    const onFailed = vi.fn();
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        active: false,
        status: "errored",
        runId: "design-run",
        terminalReason: "error:runtime_error",
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(
        <Probe
          onComplete={onComplete}
          onFailed={onFailed}
          onStopped={vi.fn()}
        />,
      );
    });
    await act(async () => {
      latest!.submit("Make a landing page", "Design id: design-1");
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(3_000);
    });
    expect(latest!.generating).toBe(false);
    expect(onFailed).toHaveBeenCalledWith("design-tab");
    expect(onComplete).not.toHaveBeenCalled();

    await act(async () => root.unmount());
    container.remove();
  });

  it("uses a run.failed chat event to check the authoritative run status", async () => {
    const onComplete = vi.fn();
    const onFailed = vi.fn();
    const onStopped = vi.fn();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          active: false,
          status: "errored",
          runId: "design-run",
          terminalReason: "error:runtime_error",
        }),
      }),
    );
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <Probe
          onComplete={onComplete}
          onFailed={onFailed}
          onStopped={onStopped}
        />,
      );
    });
    await act(async () => {
      latest!.submit("Make a landing page", "Design id: design-1");
      window.dispatchEvent(
        new CustomEvent("agentNative.chatRunning", {
          detail: {
            isRunning: false,
            tabId: "design-tab",
            runId: "design-run",
            reason: "run.failed",
          },
        }),
      );
    });

    expect(latest!.generating).toBe(true);
    expect(onFailed).not.toHaveBeenCalled();
    expect(onComplete).not.toHaveBeenCalled();
    expect(onStopped).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(3_000);
    });
    expect(latest!.generating).toBe(false);
    expect(onFailed).toHaveBeenCalledWith("design-tab");

    await act(async () => root.unmount());
    container.remove();
  });

  it("restarts status polling when a running event reactivates the tracked tab", async () => {
    type RunStateResponse = {
      ok: boolean;
      json: () => Promise<{ active: boolean; status: string }>;
    };
    let resolveFirstFetch!: (response: RunStateResponse) => void;
    const firstFetch = new Promise<RunStateResponse>((resolve) => {
      resolveFirstFetch = resolve;
    });
    const fetchMock = vi
      .fn()
      .mockReturnValueOnce(firstFetch)
      .mockResolvedValue({
        ok: true,
        json: async () => ({
          active: true,
          status: "running",
          runId: "design-run",
        }),
      });
    vi.stubGlobal("fetch", fetchMock);

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(<Probe onComplete={vi.fn()} onStopped={vi.fn()} />);
    });
    await act(async () => {
      latest!.submit("Make a landing page", "Design id: design-1");
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3_000);
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await act(async () => {
      window.dispatchEvent(
        new CustomEvent("agentNative.chatRunning", {
          detail: { isRunning: true, tabId: "design-tab" },
        }),
      );
      resolveFirstFetch({
        ok: true,
        json: async () => ({
          active: true,
          status: "running",
          runId: "design-run",
        }),
      });
      await vi.advanceTimersByTimeAsync(0);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3_000);
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);

    await act(async () => root.unmount());
    container.remove();
  });
});
