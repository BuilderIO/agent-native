// @vitest-environment jsdom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const emitted: Array<{ name: string; payload?: unknown }> = [];
  const listeners = new Map<string, (event: { payload?: unknown }) => void>();
  return {
    emitted,
    listeners,
    emit: vi.fn(async (name: string, payload?: unknown) => {
      emitted.push({ name, payload });
    }),
    invoke: vi.fn(async () => undefined),
    writeText: vi.fn(async () => undefined),
  };
});

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) =>
    key === "dictateRoute.flowBusy"
      ? "Finishing the previous dictation…"
      : key === "dictateRoute.flowMeetingCaptureActive"
        ? "Stop the meeting recording before dictating"
        : key,
}));
vi.mock("@tauri-apps/api/core", () => ({ invoke: mocks.invoke }));
vi.mock("@tauri-apps/api/event", () => ({
  emit: mocks.emit,
  listen: vi.fn(
    (name: string, listener: (event: { payload?: unknown }) => void) => {
      mocks.listeners.set(name, listener);
      return Promise.resolve(() => mocks.listeners.delete(name));
    },
  ),
}));
vi.mock("@tauri-apps/plugin-clipboard-manager", () => ({
  writeText: mocks.writeText,
}));
vi.mock("../components/live-waveform", () => ({ LiveWaveform: () => null }));

import { FlowBar } from "./flow-bar";

const addButton = () =>
  [...document.querySelectorAll("button")].find(
    (button) =>
      button.getAttribute("aria-label") === "dictateRoute.flowLearnWordAdd",
  );

async function fire(name: string, payload: unknown) {
  const listener = mocks.listeners.get(name);
  expect(listener).toBeDefined();
  await act(async () => {
    listener?.({ payload });
    await Promise.resolve();
  });
}

describe("FlowBar", () => {
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(async () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    mocks.emitted.length = 0;
    mocks.listeners.clear();
    mocks.emit.mockClear();
    mocks.invoke.mockClear().mockResolvedValue(undefined);
    mocks.writeText.mockClear().mockResolvedValue(undefined);
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    await act(async () => {
      root.render(<FlowBar />);
      await Promise.resolve();
      await Promise.resolve();
    });
    const onStateChange = mocks.listeners.get("voice:state-change");
    expect(onStateChange).toBeDefined();
    await act(async () => {
      onStateChange?.({
        payload: {
          state: "error",
          runId: 123,
          failure: "history-save",
          recoverable: true,
          historySaved: false,
          retryHistory: true,
          transcript: "recovered words",
        },
      });
      await Promise.resolve();
    });
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    vi.useRealTimers();
    host.remove();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("keeps retry state after copy and emits a run-scoped dismiss from X", async () => {
    const copy = host.querySelector<HTMLButtonElement>(".flow-bar-copy-action");
    expect(copy).not.toBeNull();
    await act(async () => {
      copy?.click();
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(mocks.writeText).toHaveBeenCalledWith("recovered words");
    expect(mocks.emit).not.toHaveBeenCalledWith(
      "voice:dismiss-recovery",
      expect.anything(),
    );
    expect(
      host.querySelectorAll(".flow-bar-recovery-actions .flow-bar-action"),
    ).toHaveLength(2);

    const dismiss = host.querySelector<HTMLButtonElement>(
      ".flow-bar-error-heading .flow-bar-dismiss",
    );
    expect(dismiss).not.toBeNull();
    await act(async () => {
      dismiss?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(mocks.emit).toHaveBeenCalledWith("voice:dismiss-recovery", {
      runId: 123,
    });
    expect(mocks.invoke).toHaveBeenCalledWith("hide_flow_bar");
  });

  it("shows an explicit busy message when another dictation is requested", async () => {
    const onStateChange = mocks.listeners.get("voice:state-change");
    await act(async () => {
      onStateChange?.({
        payload: {
          state: "processing",
          stage: "pasting",
          runId: 124,
          busyAcknowledgement: true,
        },
      });
      await Promise.resolve();
    });

    expect(host.querySelector(".flow-bar-processing")?.textContent).toBe(
      "Finishing the previous dictation…",
    );
  });

  it("shows how to resolve a meeting-owned speech engine error", async () => {
    const onStateChange = mocks.listeners.get("voice:state-change");
    await act(async () => {
      onStateChange?.({
        payload: {
          state: "error",
          runId: 125,
          failure: "meeting-capture-active",
        },
      });
      await Promise.resolve();
    });

    expect(
      host.querySelector(".flow-bar-error-heading strong")?.textContent,
    ).toBe("Stop the meeting recording before dictating");
  });

  it("says when a dictation ran on Apple Speech and why", async () => {
    const onStateChange = mocks.listeners.get("voice:state-change");
    await act(async () => {
      onStateChange?.({
        payload: {
          state: "complete",
          runId: 126,
          insertion: "inserted",
          historySaved: true,
          engineFallback: "busy",
        },
      });
      await Promise.resolve();
    });

    const notes = [...host.querySelectorAll(".flow-bar-result-copy span")].map(
      (note) => note.textContent,
    );
    expect(notes).toContain("dictateRoute.flowAppleSpeechParakeetBusy");

    await act(async () => {
      onStateChange?.({
        payload: { state: "complete", runId: 127, insertion: "inserted" },
      });
      await Promise.resolve();
    });
    expect(
      host.querySelector(".flow-bar-result-copy")?.textContent,
    ).not.toContain("AppleSpeech");
  });

  it("asks before learning a corrected word and sends the answer", async () => {
    const onStateChange = mocks.listeners.get("voice:state-change");
    await act(async () => {
      onStateChange?.({ payload: { state: "complete", runId: 124 } });
      await Promise.resolve();
    });
    const onSuggestion = mocks.listeners.get("voice:vocab-suggestion");
    expect(onSuggestion).toBeDefined();
    await act(async () => {
      onSuggestion?.({
        payload: {
          id: 7,
          term: "kublectl",
          replacement: "kubectl",
          expiresAt: Date.now() + 12_000,
        },
      });
      await Promise.resolve();
    });
    expect(host.textContent).toContain("dictateRoute.flowLearnWordQuestion");
    expect(host.textContent).toContain("kublectl → kubectl");

    const add = addButton();
    await act(async () => {
      add?.click();
      await Promise.resolve();
    });
    expect(mocks.emitted).toContainEqual({
      name: "voice:vocab-suggestion-answer",
      payload: { id: 7, accept: true },
    });
    expect(host.textContent).not.toContain(
      "dictateRoute.flowLearnWordQuestion",
    );
    expect(host.textContent).toContain("dictateRoute.flowLearnWordSaving");

    const onSaved = mocks.listeners.get("voice:vocab-suggestion-saved");
    await act(async () => {
      onSaved?.({ payload: { id: 6, saved: true } });
      await Promise.resolve();
    });
    expect(host.textContent).toContain("dictateRoute.flowLearnWordSaving");
    await act(async () => {
      onSaved?.({ payload: { id: 7, saved: false } });
      await Promise.resolve();
    });
    expect(host.textContent).toContain("dictateRoute.flowLearnWordFailed");

    await act(async () => {
      onSuggestion?.({
        payload: {
          id: 8,
          term: "Nevel",
          replacement: "Nevil",
          expiresAt: Date.now() + 12_000,
        },
      });
      await Promise.resolve();
    });
    await act(async () => {
      onSaved?.({ payload: { id: 7, saved: true } });
      await Promise.resolve();
    });
    expect(host.textContent).toContain("Nevel → Nevil");
    expect(host.textContent).not.toContain("dictateRoute.flowLearnWordSaved");

    await act(async () => {
      onSuggestion?.({
        payload: {
          id: 7,
          term: "kublectl",
          replacement: "kubectl",
          expiresAt: Date.now() + 12_000,
        },
      });
      await Promise.resolve();
    });
    expect(host.textContent).toContain("Nevel → Nevil");
  });

  it("takes Add away when the suggestion expires, also for a late replay", async () => {
    vi.useFakeTimers();
    await fire("voice:state-change", { state: "idle", runId: 130 });
    await fire("voice:vocab-suggestion", {
      id: 20,
      term: "kublectl",
      replacement: "kubectl",
      expiresAt: Date.now() - 1,
    });
    expect(addButton()).toBeUndefined();

    await fire("voice:vocab-suggestion", {
      id: 21,
      term: "kublectl",
      replacement: "kubectl",
      expiresAt: Date.now() + 2_000,
    });
    expect(addButton()).toBeDefined();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2_000);
    });
    expect(addButton()).toBeUndefined();
    expect(mocks.invoke).toHaveBeenCalledWith("hide_flow_bar");
  });

  it("does not send an Add clicked after the deadline", async () => {
    vi.useFakeTimers();
    await fire("voice:state-change", { state: "idle", runId: 133 });
    await fire("voice:vocab-suggestion", {
      id: 40,
      term: "kublectl",
      replacement: "kubectl",
      expiresAt: Date.now() + 1_000,
    });
    vi.setSystemTime(Date.now() + 1_001);
    await act(async () => {
      addButton()?.click();
      await Promise.resolve();
    });

    expect(mocks.emitted).not.toContainEqual(
      expect.objectContaining({ name: "voice:vocab-suggestion-answer" }),
    );
    expect(addButton()).toBeUndefined();
  });

  it("lets a new dictation's result replace a pending save", async () => {
    await fire("voice:state-change", { state: "idle", runId: 131 });
    await fire("voice:vocab-suggestion", {
      id: 30,
      term: "kublectl",
      replacement: "kubectl",
      expiresAt: Date.now() + 12_000,
    });
    await act(async () => {
      addButton()?.click();
      await Promise.resolve();
    });
    expect(host.textContent).toContain("dictateRoute.flowLearnWordSaving");

    await fire("voice:state-change", { state: "recording", runId: 132 });
    await fire("voice:vocab-suggestion-saved", { id: 30, saved: true });
    await fire("voice:state-change", {
      state: "complete",
      runId: 132,
      insertion: "inserted",
    });

    expect(host.textContent).not.toContain("dictateRoute.flowLearnWordSaved");
    expect(
      host.querySelector(
        ".flow-bar-complete-content:not(.flow-bar-suggestion)",
      ),
    ).not.toBeNull();
  });

  it("tells a new flow bar's suggestion listener is ready", () => {
    expect(mocks.emitted.map((e) => e.name)).toContain(
      "voice:vocab-suggestion-ready",
    );
  });
});
