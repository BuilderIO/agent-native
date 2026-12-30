// @vitest-environment jsdom
import type { AssistantChatHandle } from "@agent-native/toolkit/app/chat";
import {
  act,
  createElement,
  forwardRef,
  useImperativeHandle,
  type ReactNode,
} from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  assistantChats: vi.fn(),
  changeTranscript: null as null | ((lines: unknown[]) => void),
  sendMessages: vi.fn(),
  stopClicks: vi.fn(),
  listeners: new Map<string, (event: { payload?: unknown }) => void>(),
}));

vi.mock("@agent-native/toolkit/app/chat", () => ({
  AgentKitAssistantChat: forwardRef<
    AssistantChatHandle,
    Record<string, unknown>
  >((props, ref) => {
    mocks.assistantChats(props);
    useImperativeHandle(
      ref,
      () =>
        ({
          sendMessage: (...args: unknown[]) => {
            mocks.sendMessages(...args);
            return Promise.resolve({ status: "submitted" as const });
          },
          isRunning: () => false,
          exportThreadSnapshot: () => {
            return {
              threadData: JSON.stringify({ messages: [{ role: "user" }] }),
            };
          },
          setComposerContextItem: () => undefined,
          clearComposerContextItems: () => undefined,
        }) as unknown as AssistantChatHandle,
    );
    return createElement(
      "div",
      null,
      createElement("button", {
        type: "button",
        "data-agent-composer-slot": "stop-button",
        onClick: () => mocks.stopClicks(),
      }),
      props.isActiveComposer === true
        ? (props.composerSlot as ReactNode)
        : null,
    );
  }),
}));

vi.mock("@agent-native/core/client/agent-chat", () => ({
  generateTabId: () => "test-thread",
}));

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) =>
    key === "meetingAsk.resizeOrDismissAnswers"
      ? "Resize or dismiss answers"
      : key,
}));

vi.mock("@tauri-apps/api/core", () => ({ invoke: async () => null }));

vi.mock("@tauri-apps/api/dpi", () => ({
  PhysicalSize: class {
    constructor(
      public width: number,
      public height: number,
    ) {}
  },
}));

vi.mock("@tauri-apps/api/event", () => ({
  emit: async () => undefined,
  listen: (name: string, handler: (event: { payload?: unknown }) => void) => {
    mocks.listeners.set(name, handler);
    return Promise.resolve(() => {});
  },
}));

vi.mock("@tauri-apps/api/window", () => ({
  getCurrentWindow: () => ({
    outerSize: async () => ({ width: 0, height: 0 }),
    scaleFactor: async () => 1,
    setSize: async () => undefined,
    onResized: async () => () => {},
    startDragging: async () => undefined,
  }),
}));

vi.mock("../components/live-waveform", () => ({ LiveWaveform: () => null }));
vi.mock("../lib/url", () => ({
  loadStoredServerUrl: () => "https://example.test",
}));
vi.mock("./live-transcript", () => ({
  LiveTranscript: ({
    onLinesChange,
  }: {
    onLinesChange: (lines: unknown[]) => void;
  }) => {
    mocks.changeTranscript = onLinesChange;
    return null;
  },
}));
vi.mock("./pill-logo", () => ({ PillLogo: () => null }));

vi.mock("@tauri-apps/plugin-shell", () => ({ open: vi.fn() }));

describe("meeting pill AI readiness retry", () => {
  let host: HTMLDivElement;
  let root: Root;
  let statusResponses: Array<
    | { ok: false; status: number }
    | { ok: true; json: () => Promise<{ chatEligible: boolean }> }
  >;
  let fetchMock: ReturnType<typeof vi.fn>;
  let statusHangs: boolean;

  const eligible = () => ({
    ok: true as const,
    json: async () => ({ chatEligible: true }),
  });
  const unavailable = () => ({ ok: false as const, status: 503 });

  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    mocks.assistantChats.mockReset();
    mocks.changeTranscript = null;
    mocks.sendMessages.mockReset();
    mocks.stopClicks.mockReset();
    mocks.listeners.clear();
    Object.defineProperty(window, "__TAURI_INTERNALS__", {
      configurable: true,
      value: {},
    });
    vi.stubGlobal(
      "requestAnimationFrame",
      vi.fn(() => 0),
    );
    vi.stubGlobal("cancelAnimationFrame", vi.fn());
    vi.spyOn(console, "warn").mockImplementation(() => {});
    statusResponses = [];
    statusHangs = false;
    fetchMock = vi.fn(
      async (_url: string, init?: { signal?: AbortSignal | null }) => {
        if (!statusHangs) return statusResponses.shift() ?? eligible();
        return new Promise<never>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(new DOMException("Aborted", "AbortError"));
          });
        });
      },
    );
    vi.stubGlobal("fetch", fetchMock);
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    host.remove();
    delete (window as Window & { __TAURI_INTERNALS__?: unknown })
      .__TAURI_INTERNALS__;
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const flush = () =>
    act(async () => {
      for (let i = 0; i < 6; i += 1) await Promise.resolve();
    });

  async function renderExpandedMeetingPill() {
    const { MeetingPill } = await import("./recording-pill");
    await act(async () => root.render(createElement(MeetingPill)));
    await act(async () => {
      mocks.listeners.get("clips:pill-context")?.({
        payload: { mode: "meeting", meetingId: "meeting-1" },
      });
    });
    await flush();
    await act(async () =>
      host.querySelector<HTMLButtonElement>('[aria-label="Expand"]')?.click(),
    );
    await flush();
  }

  const activeChatProps = () => {
    const active = mocks.assistantChats.mock.calls
      .map(([props]) => props)
      .filter((props) => props.isActiveComposer === true);
    return active[active.length - 1];
  };

  const showSuggestions = () =>
    act(async () => activeChatProps().onMessageCountChange(1));

  const suggestionsBlocked = () =>
    host.querySelector<HTMLButtonElement>(".pill-ask-suggestions button")
      ?.disabled;

  const statusCalls = () =>
    fetchMock.mock.calls.filter(([url]) =>
      String(url).endsWith("/_agent-native/agent-engine/status"),
    ).length;

  it("clears a failed check at meeting start without anyone clicking Retry", async () => {
    statusResponses.push(unavailable(), unavailable());
    await renderExpandedMeetingPill();
    await showSuggestions();
    expect(suggestionsBlocked()).toBe(true);

    await act(async () => vi.advanceTimersByTime(2_000));
    await flush();

    expect(suggestionsBlocked()).toBe(false);
    expect(statusCalls()).toBe(3);
  });

  it("leaves the failed check's warning and Retry to the chat", async () => {
    statusResponses.push(unavailable(), unavailable(), unavailable());
    await renderExpandedMeetingPill();
    expect(host.querySelector(".pill-ask-provider-status")).toBeNull();
    expect(activeChatProps().composerDisabled).toBe(false);
    expect(activeChatProps().composerSubmissionDisabled).toBe(false);

    const before = statusCalls();
    await act(async () => {
      window.dispatchEvent(new Event("agent-engine:configured-changed"));
    });
    await flush();
    expect(statusCalls()).toBe(before + 1);
  });

  it("keeps checking in the background, then backs off", async () => {
    statusResponses.push(
      unavailable(),
      unavailable(),
      unavailable(),
      unavailable(),
    );
    await renderExpandedMeetingPill();
    await showSuggestions();

    await act(async () => vi.advanceTimersByTime(2_000));
    await flush();
    expect(suggestionsBlocked()).toBe(true);
    expect(statusCalls()).toBe(3);

    await act(async () => vi.advanceTimersByTime(4_999));
    await flush();
    expect(statusCalls()).toBe(3);

    await act(async () => vi.advanceTimersByTime(1));
    await flush();
    expect(statusCalls()).toBe(4);
    expect(suggestionsBlocked()).toBe(true);

    await act(async () => vi.advanceTimersByTime(15_000));
    await flush();
    expect(statusCalls()).toBe(5);
    expect(suggestionsBlocked()).toBe(false);
  });

  it("stops retrying once the meeting ends and the pill hides", async () => {
    statusResponses.push(unavailable(), unavailable());
    await renderExpandedMeetingPill();
    expect(statusCalls()).toBe(2);

    await act(async () => {
      mocks.listeners.get("clips:pill-hidden")?.({ payload: null });
    });
    await act(async () => vi.advanceTimersByTime(120_000));
    await flush();

    expect(statusCalls()).toBe(2);
  });

  it("treats a check that never answers as a failure", async () => {
    statusHangs = true;
    await renderExpandedMeetingPill();
    const before = statusCalls();

    await act(async () => vi.advanceTimersByTime(15_000));
    await flush();
    await act(async () => vi.advanceTimersByTime(2_000));
    await flush();

    expect(statusCalls()).toBe(before + 1);
  });

  it("checks again when the same meeting's pill is shown after hiding", async () => {
    await renderExpandedMeetingPill();
    const before = statusCalls();

    await act(async () => {
      mocks.listeners.get("clips:pill-hidden")?.({ payload: null });
    });
    await act(async () => {
      mocks.listeners.get("clips:pill-context")?.({
        payload: { mode: "meeting", meetingId: "meeting-1" },
      });
    });
    await flush();
    expect(statusCalls()).toBe(before);

    await act(async () => {
      mocks.listeners.get("clips:pill-context")?.({
        payload: { mode: "meeting", meetingId: "meeting-1", shown: true },
      });
    });
    await flush();
    expect(statusCalls()).toBe(before + 1);
  });

  const send = (name: string, payload: unknown) =>
    act(async () => {
      mocks.listeners.get(name)?.({ payload });
    });

  it("keeps the starting state when a new meeting's context beats its show", async () => {
    await renderExpandedMeetingPill();
    await send("clips:pill-hidden", null);
    await send("clips:pill-context", {
      mode: "meeting",
      meetingId: "meeting-2",
      starting: true,
    });
    await send("clips:pill-context", {
      mode: "meeting",
      meetingId: "meeting-2",
      shown: true,
    });
    await flush();

    expect(host.querySelector(".pill-timer-starting")).not.toBeNull();
  });

  it("ignores a late stop from the meeting before", async () => {
    await renderExpandedMeetingPill();
    await send("clips:pill-hidden", null);
    await send("clips:pill-context", {
      mode: "meeting",
      meetingId: "meeting-2",
      shown: true,
    });
    await flush();

    await send("meetings:transcription-stopped", { meetingId: "meeting-1" });
    await flush();
    expect(host.querySelector('[aria-label="Dismiss"]')).toBeNull();

    await send("meetings:transcription-stopped", { meetingId: "meeting-2" });
    await flush();
    expect(host.querySelector('[aria-label="Dismiss"]')).not.toBeNull();
  });

  it("stops checking once the meeting finishes", async () => {
    statusResponses.push(unavailable(), unavailable());
    await renderExpandedMeetingPill();
    expect(statusCalls()).toBe(2);

    await send("meetings:transcription-stopped", { meetingId: "meeting-1" });
    await flush();
    await act(async () => {
      window.dispatchEvent(new Event("focus"));
    });
    await act(async () => vi.advanceTimersByTime(120_000));
    await flush();

    expect(statusCalls()).toBe(2);
  });

  it("stops the pill's AI chats when it hides", async () => {
    await renderExpandedMeetingPill();
    const before = mocks.stopClicks.mock.calls.length;

    await send("clips:pill-hidden", null);

    expect(mocks.stopClicks.mock.calls.length).toBeGreaterThan(before);
  });

  it("logs why the check failed", async () => {
    statusResponses.push(unavailable());
    await renderExpandedMeetingPill();
    expect(console.warn).toHaveBeenCalledWith(
      "[clips-pill] AI readiness check failed:",
      "HTTP 503",
    );
  });
});
