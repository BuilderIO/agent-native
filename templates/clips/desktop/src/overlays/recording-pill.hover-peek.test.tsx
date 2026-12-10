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
  listeners: new Map<string, (event: { payload?: unknown }) => void>(),
  invoke: vi.fn(async (..._args: unknown[]) => null),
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

vi.mock("@tauri-apps/api/core", () => ({
  invoke: (...args: unknown[]) => mocks.invoke(...args),
}));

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

describe("meeting pill hover", () => {
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    mocks.assistantChats.mockReset();
    mocks.changeTranscript = null;
    mocks.sendMessages.mockReset();
    mocks.listeners.clear();
    mocks.invoke.mockClear();
    Object.defineProperty(window, "__TAURI_INTERNALS__", {
      configurable: true,
      value: {},
    });
    vi.stubGlobal(
      "requestAnimationFrame",
      vi.fn(() => 0),
    );
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => ({ configured: true, chatEligible: false }),
      })),
    );
    vi.stubGlobal("cancelAnimationFrame", vi.fn());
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
  });

  async function renderMeetingPill() {
    const { MeetingPill } = await import("./recording-pill");
    await act(async () => root.render(createElement(MeetingPill)));
    await act(async () => {
      mocks.listeners.get("clips:pill-context")?.({
        payload: { mode: "meeting", meetingId: "meeting-1" },
      });
      await Promise.resolve();
      await Promise.resolve();
    });
  }

  const transcriptVisible = () => {
    const area = host.querySelector<HTMLElement>(".pill-transcript-area");
    return area?.parentElement?.style.display !== "none";
  };

  const hover = (hovered: boolean) =>
    act(async () => {
      mocks.listeners.get("clips:pill-hover")?.({ payload: { hovered } });
    });

  const expandCalls = () =>
    mocks.invoke.mock.calls.filter(([cmd]) => cmd === "recording_pill_expand");

  it("reveals the live transcript while the pointer rests on the pill and hides it after it leaves", async () => {
    await renderMeetingPill();
    expect(transcriptVisible()).toBe(false);

    await hover(true);
    await act(async () => vi.advanceTimersByTime(200));
    expect(transcriptVisible()).toBe(true);
    expect(expandCalls().slice(-1)[0]).toEqual([
      "recording_pill_expand",
      { expanded: true },
    ]);

    await hover(false);
    await act(async () => vi.advanceTimersByTime(400));
    expect(transcriptVisible()).toBe(false);
    expect(expandCalls().slice(-1)[0]).toEqual([
      "recording_pill_expand",
      { expanded: false },
    ]);
  });

  it("keeps a transcript the user clicked into open after the pointer leaves", async () => {
    await renderMeetingPill();
    await hover(true);
    await act(async () => vi.advanceTimersByTime(200));
    await act(async () => {
      const pill = host.querySelector(".pill-inner");
      pill?.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
      pill?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    await hover(false);
    await act(async () => vi.advanceTimersByTime(1_000));
    expect(transcriptVisible()).toBe(true);
  });

  const mouse = (selector: string, type: string, x = 100) =>
    act(async () => {
      host.querySelector(selector)?.dispatchEvent(
        new MouseEvent(type, {
          bubbles: true,
          detail: 1,
          screenX: x,
          screenY: 100,
        }),
      );
    });

  const dragCalls = () =>
    mocks.invoke.mock.calls.filter(
      ([cmd]) => cmd === "recording_pill_start_drag",
    ).length;

  async function peek(restMs: number) {
    await renderMeetingPill();
    await hover(true);
    await act(async () => vi.advanceTimersByTime(150 + restMs));
    expect(transcriptVisible()).toBe(true);
  }

  it.each([200, 5_000])(
    "moves the pill when a press lands on the collapse button %i ms after it opened",
    async (restMs) => {
      await peek(restMs);
      await mouse(".pill-expand-btn", "mousedown");
      expect(dragCalls()).toBe(1);
      await mouse(".pill-expand-btn", "click", 300);
      expect(transcriptVisible()).toBe(true);

      await hover(false);
      await act(async () => vi.advanceTimersByTime(1_000));
      expect(transcriptVisible()).toBe(false);
    },
  );

  it("keeps the pill open when a click lands just after it opened under the pointer", async () => {
    await peek(200);
    await mouse(".pill-expand-btn", "mousedown");
    await mouse(".pill-expand-btn", "click");
    await hover(false);
    await act(async () => vi.advanceTimersByTime(1_000));
    expect(transcriptVisible()).toBe(true);
  });

  it("collapses on a click once the pill has been open for a moment", async () => {
    await peek(5_000);
    await mouse(".pill-expand-btn", "mousedown");
    await mouse(".pill-expand-btn", "click");
    expect(transcriptVisible()).toBe(false);
  });

  it("moves the pill when a press lands on the ask box just after it opened", async () => {
    await peek(200);
    await mouse(".pill-ask-sheet", "mousedown");
    expect(dragCalls()).toBe(1);

    await act(async () => vi.advanceTimersByTime(1_000));
    await mouse(".pill-ask-sheet", "mousedown");
    expect(dragCalls()).toBe(1);
  });
});
