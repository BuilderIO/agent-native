import type { Dispatch, SetStateAction } from "react";
// @vitest-environment happy-dom
import { act, type ComponentProps, createElement, useState } from "react";
import { createRoot } from "react-dom/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

const callActionMock = vi.hoisted(() => vi.fn());
const sendDesignSourceHandoffAndConfirmMock = vi.hoisted(() =>
  vi.fn(() => Promise.resolve({ target: "local", delivered: true })),
);

vi.mock("@agent-native/core/client/agent-chat", () => ({
  AGENT_CHAT_SUBMIT_TARGET_EVENT: "agentNative.chatSubmitTarget",
}));
vi.mock("@agent-native/core/client/hooks", () => ({
  callAction: callActionMock,
}));
vi.mock("@/lib/agent-chat", () => ({
  sendDesignSourceHandoffAndConfirm: sendDesignSourceHandoffAndConfirmMock,
}));
vi.mock("@agent-native/toolkit/ui/base-ui/toast", async () => {
  const { sonnerShapedToast } =
    await import("@/test-support/sonner-shaped-toast");
  const recorded = (() => ({
    toast: { error: vi.fn(), success: vi.fn() },
  }))();
  return { toast: sonnerShapedToast(recorded.toast) };
});
const writeClipboardTextMock = vi.hoisted(() =>
  vi.fn((_text: string) => Promise.resolve(true)),
);
vi.mock("@agent-native/toolkit/clipboard", () => ({
  writeClipboardText: writeClipboardTextMock,
}));

import type { PendingStructureVerificationSession } from "@/pages/design-editor/command-types";
import type { PendingLiveStructureEdit } from "@/pages/design-editor/pending-edits";
import type { PendingVisualStyleEdit } from "@/pages/design-editor/pending-edits";

import {
  HOST_TURN_START_TIMEOUT_MS,
  PENDING_STRUCTURE_HARD_TIMEOUT_MS,
  PENDING_STRUCTURE_RUNTIME_POLL_MS,
} from "../editor-constants";
import { handleHostChatState } from "../host-chat-state";
import { formatTweakHandoffPrompt } from "../tweak-handoff";
import {
  shouldShowVisualEditApplyHint,
  VisualEditApplyHint,
} from "../view/visual-edit-apply-hint";
import { runApplyPendingVisualStylesWithAgent } from "./apply-pending-visual-styles-with-agent";

function structureEdit(index: number): PendingLiveStructureEdit {
  return {
    kind: "structure",
    screenId: `screen-${index}`,
    filename: `screen-${index}.html`,
    screenName: `Screen ${index}`,
    selector: `[data-node="subject-${index}"]`,
    sourceId: `subject-${index}`,
    sourceAnchor: { relPath: `screen-${index}.html` },
    anchorSelector: "",
    anchorSourceId: null,
    placement: "inside",
    removed: true,
    updatedAt: index,
    requestId: `request-${index}`,
  };
}

function argsFor(
  edits: PendingLiveStructureEdit[],
  snapshots: Map<number, Record<string, { html: string; nodeCount: number }>>,
  options: { hangReads?: boolean } = {},
) {
  const sessionRef = {
    current: undefined,
  } as { current: PendingStructureVerificationSession | undefined };
  const pendingEditsRef = { current: edits };
  const pendingStyleEditsRef = { current: [] as PendingVisualStyleEdit[] };
  const stagedSourceHandoffRef = {
    current: "idle" as "idle" | "awaiting-start" | "running",
  };
  const applyHintDismissedRef = { current: false };
  const setApplyHintDismissed = vi.fn((next: boolean) => {
    applyHintDismissedRef.current = next;
  });
  const stagedHandoffStartedRef = {
    current: undefined as (() => void) | undefined,
  };
  const sourceVersions = new Map(
    edits.map((edit) => [edit.sourceAnchor!.relPath, "v0"]),
  );
  const runtimeRequests: number[] = [];
  const ackRequests: Array<{
    requestId: number;
    acks: Array<{ screenId: string; requestId: string; applied: boolean }>;
  }> = [];
  type AckState = (typeof ackRequests)[number] | null;
  const setPendingStructureAckRequest: Dispatch<SetStateAction<AckState>> = (
    value,
  ) => {
    const next = typeof value === "function" ? value(null) : value;
    if (next) ackRequests.push(next);
  };
  type RuntimeRequest = { requestId: number; screenIds: string[] };
  const setRuntimeStructureVerificationRequest: Dispatch<
    SetStateAction<RuntimeRequest | null>
  > = (value) => {
    const next = typeof value === "function" ? value(null) : value;
    if (!next) return;
    runtimeRequests.push(next.requestId);
    const edit = edits[runtimeRequests.length - 1];
    if (edit) {
      snapshots.set(next.requestId, {
        [edit.screenId]: { html: "<body></body>", nodeCount: 1 },
      });
    }
  };
  const clearPendingLiveEditState = vi.fn();
  const cancelPendingStructureVerification = vi.fn(() => {
    const session = sessionRef.current;
    if (!session) return;
    session.cancelled = true;
    session.abortController.abort();
  });

  callActionMock.mockImplementation(async (_action, input, callOptions) => {
    if (options.hangReads) {
      return new Promise((_resolve, reject) => {
        const signal = (callOptions as { signal?: AbortSignal } | undefined)
          ?.signal;
        const abort = () => {
          const error = new Error("aborted");
          error.name = "AbortError";
          reject(error);
        };
        if (signal?.aborted) abort();
        else signal?.addEventListener("abort", abort, { once: true });
      });
    }
    const path = (input as { path: string }).path;
    const index = Number(path.match(/screen-(\d+)/)?.[1]);
    const writeAt = index === 1 ? 65_000 : index === 2 ? 100_000 : 155_000;
    if (Date.now() >= writeAt) sourceVersions.set(path, "v1");
    return { versionHash: sourceVersions.get(path) };
  });

  return {
    args: {
      cancelPendingStructureVerification,
      clearPendingLiveEditState,
      id: "design",
      overviewScreens: edits.map((edit) => ({
        id: edit.screenId,
        filename: edit.filename,
        content: "",
        updatedAt: "1",
        connectionId: `connection-${edit.screenId}`,
        heightPinned: false,
      })),
      applyHintDismissedRef,
      setApplyHintDismissed,
      pendingAgentHandoffBusyRef: { current: false },
      pendingLiveNonStyleEdits: edits,
      stagedHandoffStartTimerRef: { current: undefined },
      stagedSourceHandoffRef,
      stagedHandoffStartedRef,
      pendingStructureVerificationRevisionRef: { current: 0 },
      pendingStructureVerificationSessionRef: sessionRef,
      pendingLiveNonStyleEditsRef: pendingEditsRef,
      pendingVisualStyleEditsRef: pendingStyleEditsRef,
      pendingStructureVerificationSnapshotsRef: { current: snapshots },
      pendingStructureVerificationStatus: "idle" as const,
      pendingVisualStyleEdits: [] as PendingVisualStyleEdit[],
      pendingVisualStylePrompt: "Apply the pending structure edits.",
      includedVisualEditIds: edits.length ? ["local-visual-edits"] : [],
      finalizeIncludedHistory: vi.fn(),
      hasStandalonePrompt: false,
      setActiveLeftPanel: vi.fn(),
      setApplyingViaHost: vi.fn(),
      setPendingAgentHandoffBusy: vi.fn(),
      setPendingLiveNonStyleEdits: vi.fn(),
      setPendingVisualStyleEdits: vi.fn(),
      setPendingStructureAckRequest,
      setPendingStructureVerificationStatus: vi.fn(),
      setPendingVisualStyleBaselineResetRequest: vi.fn(),
      setPendingVisualStyleRevertRequest: vi.fn(),
      setRuntimeStructureVerificationRequest,
      t: (key: string) => key,
    },
    ackRequests,
    applyHintDismissedRef,
    cancelPendingStructureVerification,
    clearPendingLiveEditState,
    pendingStyleEditsRef,
    stagedHandoffStartedRef,
    runtimeRequests,
  };
}

describe("runApplyPendingVisualStylesWithAgent", () => {
  beforeEach(() => {
    vi.useRealTimers();
    vi.useFakeTimers();
    vi.setSystemTime(0);
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    callActionMock.mockReset();
    sendDesignSourceHandoffAndConfirmMock.mockClear();
    writeClipboardTextMock.mockClear();
  });

  const tweakPrompt = formatTweakHandoffPrompt({
    designId: "design",
    changes: [
      {
        id: "twist",
        label: "Twist",
        oldValue: 1,
        newValue: 1.67,
        cssVar: "--sail-twist",
      },
    ],
    sourceFiles: ["Remix.html"],
  });
  if (!tweakPrompt) throw new Error("a tweak change formats a prompt");

  it("sends a tweak-only Apply prompt to the MCP App host chat", async () => {
    sendDesignSourceHandoffAndConfirmMock.mockResolvedValueOnce({
      target: "host",
      delivered: true,
    });
    const setup = argsFor([], new Map());

    await runApplyPendingVisualStylesWithAgent({
      ...setup.args,
      pendingVisualStylePrompt: tweakPrompt,
      hasPendingTweakChanges: true,
    });

    expect(sendDesignSourceHandoffAndConfirmMock).toHaveBeenCalledWith(
      expect.objectContaining({
        context: expect.stringContaining(
          "Twist (id: `twist`): 1 → 1.67; CSS variable: `--sail-twist`",
        ),
        submit: true,
      }),
      { timeoutMs: 10_000, submitMessageId: expect.any(String) },
    );
    expect(writeClipboardTextMock).not.toHaveBeenCalled();
    expect(setup.clearPendingLiveEditState).not.toHaveBeenCalled();
  });

  it("copies the Apply prompt when no host or agent chat takes it", async () => {
    sendDesignSourceHandoffAndConfirmMock.mockResolvedValueOnce({
      target: "host",
      delivered: false,
      reason: "host-rejected",
    } as never);
    const setup = argsFor([], new Map());

    await runApplyPendingVisualStylesWithAgent({
      ...setup.args,
      pendingVisualStylePrompt: tweakPrompt,
      hasPendingTweakChanges: true,
      includedVisualEditIds: [],
    });

    expect(writeClipboardTextMock).toHaveBeenCalledExactlyOnceWith(tweakPrompt);
    expect(setup.clearPendingLiveEditState).not.toHaveBeenCalled();
  });

  it("finalizes only delivered edits after the host turn starts", async () => {
    sendDesignSourceHandoffAndConfirmMock.mockResolvedValueOnce({
      target: "host",
      delivered: true,
      awaitingHostTurn: true,
    } as never);
    const setup = argsFor([], new Map());
    const edits: PendingVisualStyleEdit[] = [
      {
        screenId: "screen-1",
        filename: "screen.html",
        screenName: "Screen",
        selector: ".delivered",
        classes: [],
        styles: { color: "red" },
        originalStyles: {},
        updatedAt: 1,
      },
      {
        screenId: "screen-1",
        filename: "screen.html",
        screenName: "Screen",
        selector: ".later",
        classes: [],
        styles: { color: "blue" },
        originalStyles: {},
        updatedAt: 2,
      },
    ];
    setup.pendingStyleEditsRef.current = edits;
    setup.args.pendingVisualStyleEdits = edits;
    setup.args.includedVisualEditIds = ["style:screen-1:.delivered:1"];
    setup.args.pendingVisualStylePrompt = "Apply delivered edit.";

    await runApplyPendingVisualStylesWithAgent(setup.args);
    expect(setup.args.setPendingVisualStyleEdits).not.toHaveBeenCalled();

    const hostChatGeneratingRef = { current: false };
    const applyingStates: boolean[] = [];
    handleHostChatState({
      next: "generating",
      hostChatGeneratingRef,
      stagedSourceHandoffRef: setup.args.stagedSourceHandoffRef,
      stagedHandoffStartedRef: setup.stagedHandoffStartedRef,
      clearStartTimer: vi.fn(),
      setApplyingViaHost: (value) => {
        if (typeof value === "boolean") applyingStates.push(value);
      },
      reloadRunningAppPreviewFrames: vi.fn(),
    });

    expect(setup.pendingStyleEditsRef.current).toEqual([edits[1]]);
    expect(setup.args.setPendingVisualStyleEdits).toHaveBeenLastCalledWith([
      edits[1],
    ]);

    handleHostChatState({
      next: "idle",
      hostChatGeneratingRef,
      stagedSourceHandoffRef: setup.args.stagedSourceHandoffRef,
      stagedHandoffStartedRef: setup.stagedHandoffStartedRef,
      clearStartTimer: vi.fn(),
      setApplyingViaHost: (value) => {
        if (typeof value === "boolean") applyingStates.push(value);
      },
      reloadRunningAppPreviewFrames: vi.fn(),
    });
    expect(applyingStates).toEqual([false]);
    expect(setup.args.stagedSourceHandoffRef.current).toBe("idle");
  });

  it("waits for host start and removes only included local visual edits", async () => {
    const setup = argsFor([], new Map());
    const localEdit = {
      screenId: "screen-1",
      filename: "index.html",
      screenName: "Home",
      selector: "button",
      classes: [],
      styles: { color: "red" },
      originalStyles: { color: "blue" },
      updatedAt: 1,
    } satisfies PendingVisualStyleEdit;

    setup.pendingStyleEditsRef.current = [localEdit];
    sendDesignSourceHandoffAndConfirmMock.mockResolvedValueOnce({
      target: "host",
      delivered: true,
      awaitingHostTurn: true,
    } as never);
    await runApplyPendingVisualStylesWithAgent({
      ...setup.args,
      pendingVisualStyleEdits: [localEdit],
      pendingVisualStylePrompt: "Remote instructions\n\nLocal visual edits",
      includedVisualEditIds: ["style:screen-1:button:1"],
      hasStandalonePrompt: true,
    });

    expect(sendDesignSourceHandoffAndConfirmMock).toHaveBeenCalledWith(
      expect.objectContaining({
        context: expect.stringContaining("Remote instructions"),
      }),
      { timeoutMs: 10_000, submitMessageId: expect.any(String) },
    );
    expect(setup.clearPendingLiveEditState).not.toHaveBeenCalled();
    expect(setup.stagedHandoffStartedRef.current).toBeTypeOf("function");
    setup.stagedHandoffStartedRef.current?.();
    expect(setup.args.setPendingVisualStyleEdits).toHaveBeenCalledWith([]);
    expect(setup.args.finalizeIncludedHistory).toHaveBeenCalledWith([
      "style:screen-1:button:1",
    ]);
  });

  it("preserves edits created while delivery is waiting", async () => {
    const setup = argsFor([], new Map());
    const included = {
      screenId: "s",
      filename: "a",
      screenName: "A",
      selector: "a",
      classes: [],
      styles: { color: "red" },
      originalStyles: {},
      updatedAt: 1,
    } satisfies PendingVisualStyleEdit;
    const later = { ...included, selector: "b", updatedAt: 2 };
    setup.pendingStyleEditsRef.current = [included];
    let resolveDelivery!: (value: {
      target: string;
      delivered: boolean;
      awaitingHostTurn: boolean;
    }) => void;
    sendDesignSourceHandoffAndConfirmMock.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveDelivery = resolve;
      }) as never,
    );
    const apply = runApplyPendingVisualStylesWithAgent({
      ...setup.args,
      pendingVisualStyleEdits: [included],
      includedVisualEditIds: ["style:s:a:1"],
      hasStandalonePrompt: true,
    });
    setup.pendingStyleEditsRef.current = [included, later];
    resolveDelivery({
      target: "host",
      delivered: true,
      awaitingHostTurn: true,
    });
    await apply;
    setup.stagedHandoffStartedRef.current?.();
    expect(setup.args.setPendingVisualStyleEdits).toHaveBeenCalledWith([later]);
  });

  it("removes nothing when the host does not start the accepted turn", async () => {
    const setup = argsFor([], new Map());
    const edit = {
      screenId: "s",
      filename: "a",
      screenName: "A",
      selector: "a",
      classes: [],
      styles: { color: "red" },
      originalStyles: {},
      updatedAt: 1,
    } satisfies PendingVisualStyleEdit;
    setup.pendingStyleEditsRef.current = [edit];
    sendDesignSourceHandoffAndConfirmMock.mockResolvedValueOnce({
      target: "host",
      delivered: true,
      awaitingHostTurn: true,
    } as never);
    await runApplyPendingVisualStylesWithAgent({
      ...setup.args,
      pendingVisualStyleEdits: [edit],
      includedVisualEditIds: ["style:s:a:1"],
      hasStandalonePrompt: true,
    });
    await vi.advanceTimersByTimeAsync(20_000);
    expect(setup.args.setPendingVisualStyleEdits).not.toHaveBeenCalled();
  });

  it("records the tweak baseline only after confirmed delivery", async () => {
    const setup = argsFor([], new Map());
    sendDesignSourceHandoffAndConfirmMock.mockResolvedValueOnce({
      target: "host",
      delivered: false,
      reason: "host-rejected",
    } as never);

    await runApplyPendingVisualStylesWithAgent({
      ...setup.args,
      pendingVisualStylePrompt: tweakPrompt,
      hasPendingTweakChanges: true,
    });

    expect(setup.clearPendingLiveEditState).not.toHaveBeenCalled();
  });

  it("hands off a shared prompt without clearing it before source acknowledgement", async () => {
    const setup = argsFor([], new Map());

    await runApplyPendingVisualStylesWithAgent({
      ...setup.args,
      pendingVisualStylePrompt: "Shared canvas changes",
      includedVisualEditIds: [],
      hasStandalonePrompt: true,
    });

    expect(sendDesignSourceHandoffAndConfirmMock).toHaveBeenCalledWith(
      expect.objectContaining({
        context: "Shared canvas changes",
        submit: true,
      }),
      { timeoutMs: 10_000, submitMessageId: expect.any(String) },
    );
    expect(setup.clearPendingLiveEditState).not.toHaveBeenCalled();
  });

  it("allows long source-write gaps and drains each edit", async () => {
    const edits = [structureEdit(1), structureEdit(2), structureEdit(3)];
    const snapshots = new Map();
    const setup = argsFor(edits, snapshots);
    setup.args.includedVisualEditIds = edits.map(
      (edit) =>
        `live:structure:${edit.screenId}:${edit.selector}:${edit.updatedAt}`,
    );
    const applyPromise = runApplyPendingVisualStylesWithAgent(setup.args);

    const wakeAt = async (time: number) => {
      vi.setSystemTime(time);
      await vi.advanceTimersByTimeAsync(PENDING_STRUCTURE_RUNTIME_POLL_MS);
    };
    await vi.advanceTimersByTimeAsync(0);
    await wakeAt(65_000);
    await wakeAt(65_150);
    await wakeAt(100_000);
    await wakeAt(100_150);
    await wakeAt(155_000);
    await wakeAt(155_150);
    await expect(applyPromise).resolves.toBeUndefined();

    expect(setup.cancelPendingStructureVerification).not.toHaveBeenCalled();
    expect(setup.clearPendingLiveEditState).not.toHaveBeenCalled();
    expect(setup.args.setPendingLiveNonStyleEdits).toHaveBeenLastCalledWith([]);
    expect(setup.runtimeRequests).toHaveLength(3);
    expect(setup.ackRequests).toHaveLength(3);
    expect(setup.ackRequests.flatMap((request) => request.acks)).toEqual(
      edits.map((edit) => ({
        screenId: edit.screenId,
        requestId: edit.requestId,
        applied: true,
      })),
    );
  });

  it("keeps verification bounded by the hard deadline", async () => {
    const edits = [structureEdit(1)];
    const snapshots = new Map();
    const setup = argsFor(edits, snapshots);
    const applyPromise = runApplyPendingVisualStylesWithAgent(setup.args);

    await vi.advanceTimersByTimeAsync(0);
    vi.setSystemTime(PENDING_STRUCTURE_HARD_TIMEOUT_MS);
    await vi.advanceTimersByTimeAsync(PENDING_STRUCTURE_RUNTIME_POLL_MS);
    await expect(applyPromise).resolves.toBeUndefined();

    expect(setup.cancelPendingStructureVerification).toHaveBeenCalledWith(
      "conflict",
    );
    expect(setup.clearPendingLiveEditState).not.toHaveBeenCalled();
  });

  describe("one submission per pending batch", () => {
    const chatRunning = (isRunning: boolean, tabId = "chat-1") =>
      (
        globalThis as unknown as {
          window: { dispatchEvent: (event: Event) => boolean };
        }
      ).window.dispatchEvent(
        new CustomEvent("agentNative.chatRunning", {
          detail: { isRunning, tabId },
        }),
      );
    const fakeWindow = () =>
      (
        globalThis as unknown as {
          window: { dispatchEvent: (event: Event) => boolean };
        }
      ).window;
    // The chat reports the thread it routed a submit to, which can be an
    // existing thread rather than the tab id the submit was created with.
    const routeSubmit = (submitMessageId: string, threadId: string) =>
      fakeWindow().dispatchEvent(
        new CustomEvent("agentNative.chatSubmitTarget", {
          detail: { submitMessageId, tabId: threadId },
        }),
      );
    const lastSubmitMessageId = () => {
      const calls = sendDesignSourceHandoffAndConfirmMock.mock
        .calls as unknown as Array<[unknown, { submitMessageId: string }]>;
      const call = calls[calls.length - 1];
      if (!call) throw new Error("no handoff was sent");
      return call[1].submitMessageId;
    };
    const localAccepted = (threadId = "chat-1") =>
      sendDesignSourceHandoffAndConfirmMock.mockImplementationOnce(((
        _opts: unknown,
        options: { submitMessageId: string },
      ) => {
        routeSubmit(options.submitMessageId, threadId);
        return Promise.resolve({
          target: "local",
          delivered: true,
          tabId: "generated-tab",
        });
      }) as never);
    const tweakArgs = () => argsFor([], new Map());
    const run = (setup: ReturnType<typeof tweakArgs>) =>
      runApplyPendingVisualStylesWithAgent({
        ...setup.args,
        pendingVisualStylePrompt: tweakPrompt,
        hasPendingTweakChanges: true,
        includedVisualEditIds: [],
      });

    it("keeps Apply and Discard disabled through the routed agent turn", async () => {
      localAccepted();
      const setup = tweakArgs();
      const clear = vi.fn();
      const copy = vi.fn();
      const dismissedRef = { current: false };
      let applyPromise: Promise<void> | undefined;

      function Harness() {
        const [handoffBusy, setHandoffBusy] = useState(false);
        const [applying, setApplying] = useState(false);
        const [dismissed, setDismissed] = useState(false);
        const apply = () =>
          runApplyPendingVisualStylesWithAgent({
            ...setup.args,
            applyHintDismissedRef: dismissedRef,
            setApplyHintDismissed: (next) => {
              dismissedRef.current = next;
              setDismissed(next);
            },
            setApplyingViaHost: setApplying,
            setPendingAgentHandoffBusy: setHandoffBusy,
            pendingVisualStylePrompt: tweakPrompt,
            hasPendingTweakChanges: true,
            includedVisualEditIds: [],
          });
        const props = {
          editorCore: {
            isVisualEditSurface: false,
            hostEmbeddedEditor: false,
            pendingStructureVerificationStatus: "idle",
            shellMode: false,
            pendingVisualEditRecoveryVisible: false,
            t: (key: string) => key,
          },
          editorHistory: {
            applyingViaHost: applying,
            applyHintDismissed: dismissed,
            pendingVisualStyleEdits: [],
            pendingLiveNonStyleEdits: [],
          },
          editorFilesAndSaving: {
            remoteVisualEditPending: false,
            remoteVisualEditSuggestion: null,
            visualEditPendingQuery: { data: undefined },
            pendingTweakChanges: [{}],
          },
          editorModes: { handleClearPendingVisualEdits: clear },
          editorExportAndHandoff: {
            pendingAgentHandoffBusy: handoffBusy,
            showPendingVisualStyleApply: true,
            handleApplyPendingVisualStylesWithAgent: () => {
              applyPromise = apply();
            },
            handleCopyPendingVisualStylePrompt: copy,
          },
          canApplyPendingVisualEditsWithAgent: true,
        } as unknown as ComponentProps<typeof VisualEditApplyHint>;
        return shouldShowVisualEditApplyHint(props)
          ? createElement(VisualEditApplyHint, props)
          : null;
      }

      const host = document.createElement("div");
      document.body.appendChild(host);
      const root = createRoot(host);
      await act(async () => root.render(createElement(Harness)));
      const findButton = (label: string) =>
        Array.from(host.querySelectorAll("button")).find(
          (button) => button.textContent === label,
        );
      const applyLabel = "designEditor.pendingVisualStyles.applyDesignUpdates";
      const discardLabel = "designEditor.pendingVisualStyles.clearEdits";
      await act(async () => {
        findButton(applyLabel)?.click();
        await applyPromise;
      });
      expect(sendDesignSourceHandoffAndConfirmMock).toHaveBeenCalledOnce();

      chatRunning(true);
      await act(async () => {
        findButton(applyLabel)?.click();
        findButton(discardLabel)?.click();
      });
      expect(sendDesignSourceHandoffAndConfirmMock).toHaveBeenCalledOnce();
      expect(clear).not.toHaveBeenCalled();
      expect(findButton(applyLabel)?.disabled).toBe(true);
      expect(findButton(discardLabel)?.disabled).toBe(true);
      expect(findButton(applyLabel)?.getAttribute("aria-busy")).toBe("true");

      await act(async () => chatRunning(false));
      expect(dismissedRef.current).toBe(true);
      expect(
        host.querySelector("[data-design-pending-visual-style-toolbar]"),
      ).toBeNull();
      await act(async () => root.unmount());
      host.remove();
    });

    it("does not re-send the prompt while the accepted agent turn is in flight", async () => {
      localAccepted();
      const setup = tweakArgs();
      await run(setup);
      await run(setup);
      chatRunning(true);
      await run(setup);

      expect(sendDesignSourceHandoffAndConfirmMock).toHaveBeenCalledTimes(1);
      expect(setup.args.setApplyingViaHost).toHaveBeenCalledWith(true);
    });

    it("dismisses the batch once the agent turn completes and refuses a re-send", async () => {
      localAccepted();
      const setup = tweakArgs();
      await run(setup);
      chatRunning(true);
      expect(setup.args.setApplyHintDismissed).not.toHaveBeenCalled();
      chatRunning(false, "another-chat");
      expect(setup.args.setApplyHintDismissed).not.toHaveBeenCalled();
      chatRunning(false);

      expect(setup.args.setApplyHintDismissed).toHaveBeenCalledWith(true);
      expect(setup.args.setApplyingViaHost).toHaveBeenLastCalledWith(false);
      expect(setup.args.stagedSourceHandoffRef.current).toBe("idle");
      await run(setup);
      expect(sendDesignSourceHandoffAndConfirmMock).toHaveBeenCalledTimes(1);
    });

    it("follows the existing thread the chat routed to, not the generated submit tab id", async () => {
      localAccepted("existing-thread");
      const setup = tweakArgs();
      await run(setup);

      chatRunning(true, "generated-tab");
      chatRunning(false, "generated-tab");
      expect(setup.args.stagedSourceHandoffRef.current).toBe("awaiting-start");
      expect(setup.args.setApplyHintDismissed).not.toHaveBeenCalled();

      chatRunning(true, "existing-thread");
      expect(setup.args.stagedSourceHandoffRef.current).toBe("running");
      await vi.advanceTimersByTimeAsync(HOST_TURN_START_TIMEOUT_MS * 2);
      expect(setup.args.stagedSourceHandoffRef.current).toBe("running");
      expect(setup.args.setApplyingViaHost).not.toHaveBeenLastCalledWith(false);
      await run(setup);
      expect(sendDesignSourceHandoffAndConfirmMock).toHaveBeenCalledOnce();

      chatRunning(false, "existing-thread");
      expect(setup.args.setApplyHintDismissed).toHaveBeenCalledExactlyOnceWith(
        true,
      );
      expect(setup.args.setApplyingViaHost).toHaveBeenLastCalledWith(false);
      await run(setup);
      expect(sendDesignSourceHandoffAndConfirmMock).toHaveBeenCalledOnce();
    });

    it("matches a run that reports the routed thread as threadId", async () => {
      localAccepted("existing-thread");
      const setup = tweakArgs();
      await run(setup);
      const report = (isRunning: boolean) =>
        fakeWindow().dispatchEvent(
          new CustomEvent("agentNative.chatRunning", {
            detail: {
              isRunning,
              threadId: "existing-thread",
              tabId: "browser-tab",
            },
          }),
        );
      report(true);
      expect(setup.args.stagedSourceHandoffRef.current).toBe("running");
      report(false);
      expect(setup.args.setApplyHintDismissed).toHaveBeenCalledExactlyOnceWith(
        true,
      );
    });

    it("ignores a run that was already going on the routed thread before this submit", async () => {
      const resolve = deferredDelivery();
      const setup = tweakArgs();
      const first = run(setup);
      chatRunning(true, "existing-thread");
      routeSubmit(lastSubmitMessageId(), "existing-thread");
      chatRunning(false, "existing-thread");
      resolve({ target: "local", delivered: true, tabId: "generated-tab" });
      await first;

      expect(setup.args.stagedSourceHandoffRef.current).toBe("awaiting-start");
      expect(setup.args.setApplyHintDismissed).not.toHaveBeenCalled();
    });

    it("ignores another submit's route", async () => {
      const resolve = deferredDelivery();
      const setup = tweakArgs();
      const first = run(setup);
      routeSubmit("someone-else", "other-thread");
      resolve({ target: "local", delivered: true, tabId: "generated-tab" });
      await first;
      chatRunning(true, "other-thread");
      chatRunning(false, "other-thread");

      // No route for this submit: nothing observable, so the accepted prompt is
      // the submission.
      expect(setup.args.stagedSourceHandoffRef.current).toBe("idle");
      expect(setup.args.setApplyHintDismissed).toHaveBeenCalledExactlyOnceWith(
        true,
      );
    });

    it("allows a new batch once the dismissal is reset", async () => {
      localAccepted();
      const setup = tweakArgs();
      await run(setup);
      chatRunning(true);
      chatRunning(false);
      setup.applyHintDismissedRef.current = false;
      localAccepted();
      await run(setup);

      expect(sendDesignSourceHandoffAndConfirmMock).toHaveBeenCalledTimes(2);
    });

    it("keeps retry available when the handoff was rejected", async () => {
      for (let attempt = 0; attempt < 2; attempt += 1) {
        sendDesignSourceHandoffAndConfirmMock.mockResolvedValueOnce({
          target: "local",
          delivered: false,
          reason: "timeout",
        } as never);
      }
      const setup = tweakArgs();
      await run(setup);
      await run(setup);

      expect(sendDesignSourceHandoffAndConfirmMock).toHaveBeenCalledTimes(2);
      expect(setup.args.setApplyHintDismissed).not.toHaveBeenCalledWith(true);
      expect(setup.applyHintDismissedRef.current).toBe(false);
    });

    it("releases the lock without dismissing when the accepted turn never starts", async () => {
      localAccepted();
      const setup = tweakArgs();
      await run(setup);
      await vi.advanceTimersByTimeAsync(HOST_TURN_START_TIMEOUT_MS + 1);

      expect(setup.args.stagedSourceHandoffRef.current).toBe("idle");
      expect(setup.args.setApplyingViaHost).toHaveBeenLastCalledWith(false);
      expect(setup.args.setApplyHintDismissed).not.toHaveBeenCalled();
      chatRunning(true);
      chatRunning(false);
      expect(setup.args.setApplyHintDismissed).not.toHaveBeenCalled();
    });

    const deferredDelivery = () => {
      let resolve!: (value: unknown) => void;
      sendDesignSourceHandoffAndConfirmMock.mockReturnValueOnce(
        new Promise((r) => {
          resolve = r;
        }) as never,
      );
      return resolve;
    };
    const hostChat = (
      setup: ReturnType<typeof tweakArgs>,
      generatingRef: { current: boolean },
      next: string,
    ) =>
      handleHostChatState({
        next,
        hostChatGeneratingRef: generatingRef,
        stagedSourceHandoffRef: setup.args.stagedSourceHandoffRef,
        stagedHandoffStartedRef: setup.stagedHandoffStartedRef,
        clearStartTimer: vi.fn(),
        setApplyingViaHost: setup.args.setApplyingViaHost,
        reloadRunningAppPreviewFrames: vi.fn(),
        onStagedTurnComplete: () => setup.args.setApplyHintDismissed(true),
      });

    it("tracks a local turn that starts and finishes before delivery resolves", async () => {
      const resolve = deferredDelivery();
      const setup = tweakArgs();
      const first = run(setup);
      await run(setup);
      routeSubmit(lastSubmitMessageId(), "chat-1");
      chatRunning(true);
      chatRunning(false);
      expect(setup.args.setApplyHintDismissed).not.toHaveBeenCalled();
      resolve({ target: "local", delivered: true, tabId: "generated-tab" });
      await first;

      expect(setup.args.setApplyHintDismissed).toHaveBeenCalledExactlyOnceWith(
        true,
      );
      expect(setup.args.setApplyingViaHost).toHaveBeenLastCalledWith(false);
      expect(setup.args.stagedSourceHandoffRef.current).toBe("idle");
      await vi.advanceTimersByTimeAsync(HOST_TURN_START_TIMEOUT_MS * 2);
      expect(setup.args.setApplyHintDismissed).toHaveBeenCalledOnce();
      await run(setup);
      expect(sendDesignSourceHandoffAndConfirmMock).toHaveBeenCalledOnce();
    });

    it("keeps a local turn that started before delivery resolved running until it completes", async () => {
      const resolve = deferredDelivery();
      const setup = tweakArgs();
      const first = run(setup);
      routeSubmit(lastSubmitMessageId(), "chat-1");
      chatRunning(true);
      resolve({ target: "local", delivered: true, tabId: "generated-tab" });
      await first;
      await vi.advanceTimersByTimeAsync(HOST_TURN_START_TIMEOUT_MS * 2);

      expect(setup.args.stagedSourceHandoffRef.current).toBe("running");
      expect(setup.args.setApplyHintDismissed).not.toHaveBeenCalled();
      await run(setup);
      expect(sendDesignSourceHandoffAndConfirmMock).toHaveBeenCalledOnce();
      chatRunning(false);
      expect(setup.args.setApplyHintDismissed).toHaveBeenCalledExactlyOnceWith(
        true,
      );
    });

    it("tracks a host turn reported before delivery resolves and finalizes only after acceptance", async () => {
      const resolve = deferredDelivery();
      const setup = tweakArgs();
      const edit = {
        screenId: "s",
        filename: "a",
        screenName: "A",
        selector: "a",
        classes: [],
        styles: { color: "red" },
        originalStyles: {},
        updatedAt: 1,
      } satisfies PendingVisualStyleEdit;
      setup.pendingStyleEditsRef.current = [edit];
      const first = runApplyPendingVisualStylesWithAgent({
        ...setup.args,
        pendingVisualStyleEdits: [edit],
        includedVisualEditIds: ["style:s:a:1"],
        hasStandalonePrompt: true,
      });
      const generating = { current: false };
      hostChat(setup, generating, "generating");
      hostChat(setup, generating, "idle");
      expect(setup.args.setPendingVisualStyleEdits).not.toHaveBeenCalled();
      resolve({ target: "host", delivered: true, awaitingHostTurn: true });
      await first;

      expect(setup.args.setPendingVisualStyleEdits).toHaveBeenCalledWith([]);
      expect(setup.args.setApplyHintDismissed).toHaveBeenCalledExactlyOnceWith(
        true,
      );
      expect(setup.args.stagedSourceHandoffRef.current).toBe("idle");
      await vi.advanceTimersByTimeAsync(HOST_TURN_START_TIMEOUT_MS * 2);
      await run(setup);
      expect(sendDesignSourceHandoffAndConfirmMock).toHaveBeenCalledOnce();
    });

    it("ignores unrelated turns seen while delivery is rejected and stays retryable", async () => {
      const resolve = deferredDelivery();
      const setup = tweakArgs();
      const first = run(setup);
      const generating = { current: false };
      hostChat(setup, generating, "generating");
      hostChat(setup, generating, "idle");
      chatRunning(true);
      chatRunning(false);
      resolve({ target: "host", delivered: false, reason: "host-rejected" });
      await first;

      expect(setup.args.stagedSourceHandoffRef.current).toBe("idle");
      expect(setup.args.setApplyingViaHost).toHaveBeenLastCalledWith(false);
      expect(setup.applyHintDismissedRef.current).toBe(false);
      localAccepted();
      await run(setup);
      expect(sendDesignSourceHandoffAndConfirmMock).toHaveBeenCalledTimes(2);
    });

    it("dismisses immediately when the accepted target reports no turn to track", async () => {
      sendDesignSourceHandoffAndConfirmMock.mockResolvedValueOnce({
        target: "host",
        delivered: true,
      });
      const setup = tweakArgs();
      await run(setup);

      expect(setup.args.setApplyHintDismissed).toHaveBeenCalledWith(true);
      expect(setup.args.stagedSourceHandoffRef.current).toBe("idle");
    });

    it("does not re-send while a host turn is awaiting start or running", async () => {
      sendDesignSourceHandoffAndConfirmMock.mockResolvedValueOnce({
        target: "host",
        delivered: true,
        awaitingHostTurn: true,
      } as never);
      const setup = tweakArgs();
      await run(setup);
      await run(setup);
      expect(sendDesignSourceHandoffAndConfirmMock).toHaveBeenCalledTimes(1);

      const onStagedTurnComplete = vi.fn();
      const hostChatGeneratingRef = { current: false };
      for (const next of ["generating", "idle"]) {
        handleHostChatState({
          next,
          hostChatGeneratingRef,
          stagedSourceHandoffRef: setup.args.stagedSourceHandoffRef,
          stagedHandoffStartedRef: setup.stagedHandoffStartedRef,
          clearStartTimer: vi.fn(),
          setApplyingViaHost: vi.fn(),
          reloadRunningAppPreviewFrames: vi.fn(),
          onStagedTurnComplete,
        });
        if (next === "generating") {
          await run(setup);
          expect(sendDesignSourceHandoffAndConfirmMock).toHaveBeenCalledTimes(
            1,
          );
        }
      }
      expect(onStagedTurnComplete).toHaveBeenCalledOnce();
    });
  });

  it("does not let a hanging source read outlive the hard deadline", async () => {
    const edits = [structureEdit(1)];
    const setup = argsFor(edits, new Map(), { hangReads: true });
    const applyPromise = runApplyPendingVisualStylesWithAgent(setup.args);

    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(PENDING_STRUCTURE_HARD_TIMEOUT_MS);
    await expect(applyPromise).resolves.toBeUndefined();

    expect(setup.cancelPendingStructureVerification).toHaveBeenCalledWith(
      "conflict",
    );
  });

  it("aborts a hanging source read when verification is cancelled", async () => {
    const edits = [structureEdit(1)];
    const setup = argsFor(edits, new Map(), { hangReads: true });
    const applyPromise = runApplyPendingVisualStylesWithAgent(setup.args);

    setup.cancelPendingStructureVerification();
    await expect(applyPromise).resolves.toBeUndefined();

    expect(callActionMock).toHaveBeenCalledWith(
      "read-local-file",
      expect.any(Object),
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
  });
});
