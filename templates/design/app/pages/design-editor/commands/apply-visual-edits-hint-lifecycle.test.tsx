// @vitest-environment happy-dom
import { act, type ComponentProps, createElement, useState } from "react";
import { createRoot } from "react-dom/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

const sendHandoff = vi.hoisted(() => vi.fn());
vi.mock("@agent-native/core/client/agent-chat", () => ({
  AGENT_CHAT_SUBMIT_TARGET_EVENT: "agentNative.chatSubmitTarget",
}));
vi.mock("@agent-native/core/client/hooks", () => ({ callAction: vi.fn() }));
vi.mock("@/lib/agent-chat", () => ({
  sendDesignSourceHandoffAndConfirm: sendHandoff,
}));
vi.mock("@agent-native/toolkit/clipboard", () => ({
  writeClipboardText: vi.fn(),
}));
vi.mock("@agent-native/toolkit/ui/base-ui/toast", async () => {
  const { sonnerShapedToast } =
    await import("@/test-support/sonner-shaped-toast");
  const recorded = { error: vi.fn(), success: vi.fn() };
  return { toast: sonnerShapedToast(recorded) };
});

import { HOST_TURN_START_TIMEOUT_MS } from "../editor-constants";
import {
  shouldShowVisualEditApplyHint,
  VisualEditApplyHint,
} from "../view/visual-edit-apply-hint";
import type { ApplyPendingVisualStylesWithAgentArgs } from "./apply-pending-visual-styles-with-agent";
import { runApplyPendingVisualStylesWithAgent } from "./apply-pending-visual-styles-with-agent";

const applyLabel = "designEditor.pendingVisualStyles.applyDesignUpdates";
const discardLabel = "designEditor.pendingVisualStyles.clearEdits";
const routedThread = "existing-thread";

function event(name: string, detail: Record<string, unknown>) {
  window.dispatchEvent(new CustomEvent(name, { detail }));
}

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  vi.useFakeTimers();
  vi.setSystemTime(0);
  sendHandoff.mockReset();
});

describe("visual edit Apply hint lifecycle", () => {
  it("blocks repeated Apply and Discard until the routed agent turn completes", async () => {
    sendHandoff.mockImplementationOnce(
      (_input: unknown, options: { submitMessageId?: string }) => {
        event("agentNative.chatSubmitTarget", {
          submitMessageId: options.submitMessageId,
          tabId: routedThread,
        });
        return Promise.resolve({
          target: "local",
          delivered: true,
          tabId: "generated-tab",
        });
      },
    );

    const dismissedRef = { current: false };
    const clearPending = vi.fn();
    let applyPromise: Promise<void> | undefined;

    function Harness() {
      const [applying, setApplying] = useState(false);
      const [handoffBusy, setHandoffBusy] = useState(false);
      const [dismissed, setDismissed] = useState(false);
      const applyArgs = {
        applyHintDismissedRef: dismissedRef,
        setApplyHintDismissed: (value: boolean) => {
          dismissedRef.current = value;
          setDismissed(value);
        },
        cancelPendingStructureVerification: vi.fn(),
        id: undefined,
        overviewScreens: [],
        pendingAgentHandoffBusyRef: { current: false },
        pendingLiveNonStyleEdits: [],
        stagedHandoffStartTimerRef: { current: undefined },
        stagedSourceHandoffRef: { current: "idle" },
        stagedHandoffStartedRef: { current: undefined },
        pendingStructureVerificationRevisionRef: { current: 0 },
        pendingStructureVerificationSessionRef: { current: undefined },
        pendingLiveNonStyleEditsRef: { current: [] },
        pendingVisualStyleEditsRef: { current: [] },
        pendingStructureVerificationSnapshotsRef: { current: new Map() },
        pendingStructureVerificationStatus: "idle",
        pendingVisualStyleEdits: [],
        pendingVisualStylePrompt: "Apply the pending visual edits.",
        hasPendingTweakChanges: true,
        includedVisualEditIds: [],
        finalizeIncludedHistory: vi.fn(),
        hasStandalonePrompt: false,
        setActiveLeftPanel: vi.fn(),
        setApplyingViaHost: setApplying,
        setPendingAgentHandoffBusy: setHandoffBusy,
        setPendingLiveNonStyleEdits: vi.fn(),
        setPendingVisualStyleEdits: vi.fn(),
        setPendingStructureAckRequest: vi.fn(),
        setPendingStructureVerificationStatus: vi.fn(),
        setPendingVisualStyleBaselineResetRequest: vi.fn(),
        setPendingVisualStyleRevertRequest: vi.fn(),
        setRuntimeStructureVerificationRequest: vi.fn(),
        t: (key: string) => key,
      } as unknown as ApplyPendingVisualStylesWithAgentArgs;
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
        editorModes: { handleClearPendingVisualEdits: clearPending },
        editorExportAndHandoff: {
          pendingAgentHandoffBusy: handoffBusy,
          showPendingVisualStyleApply: true,
          handleApplyPendingVisualStylesWithAgent: () => {
            applyPromise = runApplyPendingVisualStylesWithAgent(applyArgs);
          },
          handleCopyPendingVisualStylePrompt: vi.fn(),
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
    const findButton = (label: string) =>
      Array.from(host.querySelectorAll("button")).find(
        (button) => button.textContent === label,
      );

    try {
      await act(async () => root.render(createElement(Harness)));
      await act(async () => {
        findButton(applyLabel)?.click();
        await applyPromise;
      });
      expect(sendHandoff).toHaveBeenCalledOnce();

      event("agentNative.chatRunning", {
        isRunning: true,
        tabId: routedThread,
      });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(HOST_TURN_START_TIMEOUT_MS + 1);
      });
      await act(async () => {
        findButton(applyLabel)?.click();
        findButton(discardLabel)?.click();
      });

      expect(sendHandoff).toHaveBeenCalledOnce();
      expect(clearPending).not.toHaveBeenCalled();
      expect(findButton(applyLabel)?.disabled).toBe(true);
      expect(findButton(discardLabel)?.disabled).toBe(true);
      expect(findButton(applyLabel)?.getAttribute("aria-busy")).toBe("true");

      event("agentNative.chatRunning", {
        isRunning: false,
        tabId: routedThread,
      });
      await act(async () => {});
      expect(dismissedRef.current).toBe(true);
      expect(
        host.querySelector("[data-design-pending-visual-style-toolbar]"),
      ).toBeNull();
    } finally {
      await act(async () => root.unmount());
      host.remove();
      vi.useRealTimers();
    }
  });
});
