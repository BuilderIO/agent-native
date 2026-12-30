import { generateTabId } from "@agent-native/core/client/agent-chat";
import {
  useActionQuery,
  useActionMutation,
  actionErrorMessage,
  callAction,
  getBrowserTabId,
  readClientAppState,
  setClientAppState,
  useChangeVersions,
  useAvatarUrl,
} from "@agent-native/core/client/hooks";
import { getEmbedAuthToken } from "@agent-native/core/client/host";
import { useIsMcpDirectoryWidgetWriteEmbed } from "@agent-native/core/client/mcp-app-host";
import {
  useReviewComments,
  useSendReviewThreadToAgent,
} from "@agent-native/core/client/review";
import { type ResourceAccessGateStatus } from "@agent-native/core/client/sharing";
import { type PromptComposerSubmitOptions } from "@agent-native/toolkit/app/chat/composer/index";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import { isBoardFile } from "@shared/board-file";
import { getOverviewScreenFileIds } from "@shared/design-files";
import { designRepromptPendingStateKey } from "@shared/node-rewrite";
import { readDesignReviewSummary } from "@shared/review-summary";
import { sourceContentHash } from "@shared/source-workspace";
import {
  startTransition,
  useState,
  useEffect,
  useLayoutEffect,
  useCallback,
  useRef,
  useMemo,
  type SetStateAction,
} from "react";
import { flushSync } from "react-dom";
import { useSearchParams } from "react-router";

import { failPendingTextCapture } from "@/components/design/design-canvas/pending-text-capture";
import { recordDesignPerformance } from "@/components/design/design-trace";
import { getUnreadReviewThreadIds } from "@/components/design/ReviewCommentsPanel";
import type { ElementInfo } from "@/components/design/types";
import {
  useAgentGenerating,
  type GenerationFailure,
} from "@/hooks/use-agent-generating";
import { designEditorCommandKey } from "@/hooks/use-navigation-state";
import { useQuestionFlow } from "@/hooks/use-question-flow";
import { readPreviousRunBaseline } from "@/lib/agent-run-status";
import { isAttachmentOnlyGeneration } from "@/lib/attachment-only-generation";
import {
  publishClipboardContentMutation,
  type ClipboardContentMutationOrigin,
  type ClipboardContentMutationPublication,
} from "@/lib/clipboard-content-lineage";
import { useDesignReadyViewTracking } from "@/lib/design-funnel-tracking";
import { warmedDesignRead } from "@/lib/design-open-prefetch";
import { isContentIndependentDesignQuery } from "@/lib/design-sync-invalidation";
import {
  clearPendingGeneration,
  failPendingGenerationForMissingImagePayload,
  hasFreshPendingGeneration,
  isPendingGenerationStale,
  patchPendingGeneration,
  PENDING_GENERATION_STALE_MS,
  readPendingGeneration,
  resolvePendingGenerationOutputBaseline,
  resolvePreviousRunBaseline,
  type PendingGeneration,
} from "@/lib/pending-generation";
import { buildShellDesign } from "@/lib/shell-design";

import type { RetryablePrompt } from "../command-types";
import { runMarqueeSelectionCancellation } from "../commands/layer-marquee-selection-change";
import {
  createVisualEditSnapshotPublicationState,
  runClearVisualEditSnapshotPublications,
  runReserveVisualEditSnapshotInOrder,
  runScheduleVisualEditSnapshotPublication,
  type VisualEditSnapshotPublicationState,
} from "../commands/publish-visual-edit-snapshot";
import { runStartRetryGeneration } from "../commands/start-retry-generation";
import { isDesignData } from "../design-data-geometry-utils";
import {
  pageIdOfFile,
  resolveCurrentPageId,
  scopeDesignToPage,
} from "../design-pages";
import { isDesignRead, useRetainedDesignRead } from "../design-read-retention";
import { designSelectionStateKeys } from "../editor-helpers";
import { TAB_ID } from "../editor-session";
import {
  createPendingLocalFileContent,
  type PendingLocalFileContent,
} from "../editor-state";
import {
  formatUploadedFileContext,
  imageAttachmentsFromUploadedFiles,
} from "../generation-prompt-directives";
import { type GeometryHistorySelection } from "../history";
import { reconcileLiveCollaborationOverride } from "../live-collaboration-override";
import {
  applyMcpDirectoryWidgetReadOnlyPolicy,
  applyMcpDirectoryWidgetWritePolicy,
} from "../mcp-widget-write-capabilities";
import { explicitOverviewScreenSelectionForHistory } from "../selection-state";
import { eagerSourceIds } from "../source-hydration";
import {
  hydrateDesignFiles,
  type IdentityCache,
} from "../stable-file-identity";
import {
  type DesignData,
  type DesignFile,
  type DesignFileMetadata,
} from "../types";
import { useDesignSourceHydration } from "../use-design-source-hydration";
import type { EditorCore } from "./use-editor-core";
import type { EditorHistory } from "./use-editor-history";

const EMPTY_READY_VIEW_FILES: readonly DesignFile[] = [];
// Each refetch re-renders the live canvas; the ghost refetches on its own when its call lands.
const GENERATION_REFETCH_INTERVAL_MS = 3000;

type MarqueeSelectionSnapshot = GeometryHistorySelection & {
  selectedElement: ElementInfo | null;
};

/** Whether the tracked run saved design output, from its persisted turn. */
function readGenerationOutput(
  designId: string,
  pending: { currentRunId?: string; currentTurnId?: string } | null,
): Promise<"has_output" | "no_output" | "unknown"> {
  const runId = pending?.currentRunId;
  const turnId = pending?.currentTurnId;
  if (!runId || !turnId) return Promise.resolve("unknown");
  return callAction(
    "get-design-generation-output",
    { designId, runId, turnId },
    { method: "GET", uiOnly: true },
  )
    .then((result) =>
      result.status === "has_output" || result.status === "no_output"
        ? result.status
        : ("unknown" as const),
    )
    .catch(() => "unknown" as const);
}

export function useEditorGenerationAndAccess({
  editorCore,
  editorHistory,
}: {
  editorCore: EditorCore;
  editorHistory: EditorHistory;
}) {
  const {
    t,
    id,
    session,
    isSignedIn,
    sessionResolved,
    reviewPreview,
    queryClient,
    shellMode,
    isVisualEditSurface,
    readOnlyWidget,
    viewMode,
    viewModeRef,
    setSelectedElement,
    selectedElementRef,
    setPendingVisualEditPublicationFailed,
    activeFileId,
    setActiveFileId,
  } = editorCore;
  const writableWidget = useIsMcpDirectoryWidgetWriteEmbed();
  const {
    shellInput,
    setSelectedLayerIdsState,
    codeLayerOwnerByNodeIdRef,
    overviewSelectedScreenIds,
    setOverviewSelectedScreenIds,
    pendingOverviewScreenSelectionRef,
    pendingOverviewLayerSelectionRef,
    clearPendingOverviewLayerSelectionTimer,
    schedulePendingOverviewLayerSelectionClear,
    latestClipboardMutationContentRef,
    explicitOverviewScreenSelectionRef,
    activeFileIdForUndoRef,
    overviewSelectedScreenIdsRef,
    selectedLayerIdsStateRef,
  } = editorHistory;

  const browserTabId = getBrowserTabId();
  const [runtimeLayerSnapshotRequest, setRuntimeLayerSnapshotRequest] =
    useState<number | null>(null);
  const lastOverviewSelectedScreenIdsRef = useRef<string[]>([]);
  const lastMarqueeSelectionSignatureRef = useRef<string | null>(null);
  const marqueeSelectionBeforeRef = useRef<MarqueeSelectionSnapshot | null>(
    null,
  );
  const persistedSelectionStateRef = useRef<string | null>(null);
  const persistedSelectionContextRef = useRef<string | null>(null);
  const pendingPersistedSelectionWriteRef = useRef<{
    key: string;
    contextKey: string;
    value: Record<string, unknown>;
  } | null>(null);
  const persistedSelectionWriteTimerRef = useRef<number | null>(null);
  const designSelectionOwnerIdRef = useRef(`${TAB_ID}:${generateTabId()}`);
  const lastGeometryCommitAtRef = useRef(0);
  const lastGeometryCommitSourceRef = useRef<"pointer" | "keyboard" | null>(
    null,
  );
  const resetGeometryCommitCoalescing = useCallback(() => {
    lastGeometryCommitAtRef.current = 0;
    lastGeometryCommitSourceRef.current = null;
  }, []);
  const [pinMode, setPinMode] = useState(false);
  const promptAnchorRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    viewModeRef.current = viewMode;
  }, [viewMode]);

  useEffect(() => {
    if (viewMode !== "overview" || overviewSelectedScreenIds.length === 0) {
      return;
    }
    lastOverviewSelectedScreenIdsRef.current = [...overviewSelectedScreenIds];
  }, [overviewSelectedScreenIds, viewMode]);
  const [hasPendingGeneration, setHasPendingGeneration] = useState(false);
  const [generationChatTabId, setGenerationChatTabId] = useState<string | null>(
    null,
  );
  const [generationIssueState, setGenerationIssueState] = useState<{
    message: string | null;
    isNotice: boolean;
  }>({ message: null, isNotice: false });
  const generationIssue = generationIssueState.message;
  const generationIssueIsNotice = generationIssueState.isNotice;
  const setGenerationIssue = useCallback(
    (next: SetStateAction<string | null>) =>
      setGenerationIssueState((current) => {
        const message =
          typeof next === "function" ? next(current.message) : next;
        return message === current.message && !current.isNotice
          ? current
          : { message, isNotice: false };
      }),
    [],
  );

  useEffect(() => {
    if (!isSignedIn) return;
    return () => {
      void (async () => {
        const keys = designSelectionStateKeys();
        if (persistedSelectionWriteTimerRef.current !== null) {
          window.clearTimeout(persistedSelectionWriteTimerRef.current);
          persistedSelectionWriteTimerRef.current = null;
        }
        pendingPersistedSelectionWriteRef.current = null;
        persistedSelectionStateRef.current = null;
        persistedSelectionContextRef.current = null;
        for (const key of keys) {
          // coercion-ok: absent client state means there is nothing to clear.
          const current = await readClientAppState(key).catch(() => null);
          const ownerId =
            current && typeof current === "object"
              ? (current as { ownerId?: unknown }).ownerId
              : undefined;
          if (ownerId !== designSelectionOwnerIdRef.current) continue;
          // coercion-ok: state cleanup is best effort during unmount.
          await setClientAppState(key, null, {
            keepalive: true,
          }).catch(() => {});
        }
      })();
    };
  }, [isSignedIn]);
  const [retryablePrompt, setRetryablePrompt] =
    useState<RetryablePrompt | null>(null);
  const retryGenerationActionRef = useRef<
    ((prompt: RetryablePrompt) => void) | null
  >(null);
  const generationOutputReadyRef = useRef<boolean | null>(null);
  // Hashing every screen is too slow to repeat on each render of a large
  // board, so the editor publishes a reader and a submit calls it.
  const generationOutputBaselineRef = useRef<
    (() => Array<{ id: string; contentHash: string }>) | undefined
  >(undefined);
  const generationOutputUnknownRef = useRef<{
    designId: string;
    pending: PendingGeneration;
  } | null>(null);
  const authoritativeDesignReadIdRef = useRef<string | null>(null);
  const questionRecoveryPausedRef = useRef(false);
  const questionEpochRef = useRef(0);
  const readQuestionsRef = useRef<
    ReturnType<typeof useQuestionFlow>["refetchPendingQuestionStatus"] | null
  >(null);
  const retryToastRef = useRef<ReturnType<typeof toast.add> | null>(null);
  const generationCompleteTimerRef = useRef<number | null>(null);
  const autoRetryTimerRef = useRef<number | null>(null);
  const clearGenerationCompleteTimer = useCallback(() => {
    if (generationCompleteTimerRef.current !== null) {
      window.clearTimeout(generationCompleteTimerRef.current);
      generationCompleteTimerRef.current = null;
    }
  }, []);
  const clearAutoRetryTimer = useCallback(() => {
    if (autoRetryTimerRef.current !== null) {
      window.clearTimeout(autoRetryTimerRef.current);
      autoRetryTimerRef.current = null;
    }
  }, []);
  const staleToastShownRef = useRef(false);
  const generationModelRef = useRef<{
    model?: string;
    engine?: string;
    effort?: PromptComposerSubmitOptions["effort"];
    references?: PromptComposerSubmitOptions["references"];
  } | null>(null);
  const rememberPendingGenerationForRetry = useCallback(
    (autoRetry = true) => {
      const pending = readPendingGeneration(id);
      if (!pending) return null;
      const files = Array.isArray(pending.files) ? pending.files : [];
      if (!pending.prompt && !isAttachmentOnlyGeneration(pending.prompt, files))
        return null;
      const retryable = {
        prompt: pending.prompt ?? "",
        files,
        model: pending.model,
        engine: pending.engine,
        effort: pending.effort,
        references: pending.references,
        contextItems: pending.contextItems,
        designOptions: pending.designOptions,
        attempt: pending.attempt ?? 1,
        autoRetry,
        source: pending.source,
        templateId: pending.templateId,
        outputBaselineFiles: pending.outputBaselineFiles,
        templateBaselineFiles: pending.templateBaselineFiles,
      } satisfies RetryablePrompt;
      setRetryablePrompt(retryable);
      return retryable;
    },
    [id],
  );
  /**
   * A run can end as stale or failed after it already saved screens: a fast
   * placement finishes before the editor sees it, or the model's next turn
   * comes back empty. Retrying such a run saves its output again, so check
   * what it saved and finish quietly when it did.
   */
  const settleIfOutputSaved = useCallback(
    (otherwise: () => void) => {
      const settledPending = readPendingGeneration(id, {
        allowUntimestamped: true,
      });
      if (!id) {
        otherwise();
        return;
      }
      const epoch = questionEpochRef.current;
      void Promise.all([
        readGenerationOutput(id, settledPending),
        readQuestionsRef.current?.(),
      ]).then(([outputState, questionState]) => {
        if (questionEpochRef.current !== epoch) return;
        const latest = readPendingGeneration(id, { allowUntimestamped: true });
        // The run was stopped, settled, or replaced while this check ran:
        // its record is gone or belongs to a newer run, so leave it alone.
        if (settledPending && latest?.startedAt !== settledPending.startedAt)
          return;
        if (!settledPending && latest) return;
        if (questionState?.status === "error") {
          setHasPendingGeneration(false);
          setGenerationIssue(t("designEditor.generationStoppedCheckAgent"));
          return;
        }
        if (
          questionRecoveryPausedRef.current ||
          questionState?.status === "pending"
        ) {
          setHasPendingGeneration(false);
          setRetryablePrompt(null);
          setGenerationIssue(null);
          staleToastShownRef.current = false;
          return;
        }
        // Only output the run is confirmed to have saved stops a retry; a
        // check that could not be read keeps the usual retry path.
        if (outputState !== "has_output") {
          otherwise();
          return;
        }
        clearPendingGeneration(id);
        setHasPendingGeneration(false);
        setRetryablePrompt(null);
        staleToastShownRef.current = false;
        setGenerationIssue(null);
      });
    },
    [id, setRetryablePrompt, t],
  );
  const markGenerationStale = useCallback(() => {
    if (generationOutputReadyRef.current === null) return;
    clearGenerationCompleteTimer();
    clearAutoRetryTimer();
    if (questionRecoveryPausedRef.current) {
      setHasPendingGeneration(false);
      setRetryablePrompt(null);
      setGenerationIssue(null);
      staleToastShownRef.current = false;
      return;
    }
    settleIfOutputSaved(() => {
      rememberPendingGenerationForRetry();
      clearPendingGeneration(id);
      setHasPendingGeneration(false);
      setGenerationIssue(t("designEditor.generationMayHaveStopped"));
      if (!staleToastShownRef.current) {
        staleToastShownRef.current = true;
        toast.add({
          type: "error",
          title: t("designEditor.generationMayHaveStoppedToast"),
        });
      }
    });
  }, [
    clearAutoRetryTimer,
    clearGenerationCompleteTimer,
    id,
    rememberPendingGenerationForRetry,
    setRetryablePrompt,
    settleIfOutputSaved,
    t,
  ]);
  const handleGenerationComplete = useCallback(() => {
    clearGenerationCompleteTimer();
    generationCompleteTimerRef.current = window.setTimeout(() => {
      generationCompleteTimerRef.current = null;
      if (generationOutputReadyRef.current === null) return;
      if (questionRecoveryPausedRef.current) {
        setHasPendingGeneration(false);
        staleToastShownRef.current = false;
        setGenerationIssue(null);
        return;
      }
      if (!id) {
        setHasPendingGeneration(false);
        setRetryablePrompt(null);
        setGenerationIssue(null);
        return;
      }
      const completedPending = readPendingGeneration(id, {
        allowUntimestamped: true,
      });
      const completedStartedAt = completedPending?.startedAt;
      const completedRunTabId = completedPending?.runTabId;
      const epoch = questionEpochRef.current;
      void Promise.all([
        readGenerationOutput(id, completedPending),
        readQuestionsRef.current?.(),
      ]).then(([outputState, questionState]) => {
        if (questionEpochRef.current !== epoch) return;
        const latestPending = readPendingGeneration(id, {
          allowUntimestamped: true,
        });
        if (
          completedPending &&
          (!latestPending ||
            latestPending.startedAt !== completedStartedAt ||
            latestPending.runTabId !== completedRunTabId)
        ) {
          return;
        }
        if (questionState?.status === "error") {
          setHasPendingGeneration(false);
          setGenerationIssue(t("designEditor.generationStoppedCheckAgent"));
          return;
        }
        if (
          questionRecoveryPausedRef.current ||
          questionState?.status === "pending"
        ) {
          setHasPendingGeneration(false);
          staleToastShownRef.current = false;
          setGenerationIssue(null);
          return;
        }

        if (outputState === "unknown") {
          clearAutoRetryTimer();
          generationOutputUnknownRef.current = completedPending
            ? { designId: id, pending: completedPending }
            : null;
          setHasPendingGeneration(false);
          setRetryablePrompt(null);
          setGenerationIssue(t("designEditor.generationMayHaveStopped"));
          toast.add({
            type: "error",
            title: t("designEditor.generationMayHaveStoppedToast"),
          });
          staleToastShownRef.current = false;
          return;
        }

        if (outputState !== "has_output") {
          const preservedForRetry = rememberPendingGenerationForRetry(false);
          const mayHaveOnlyReplied = isAttachmentOnlyGeneration(
            completedPending?.prompt,
            completedPending?.files ?? [],
          );
          clearPendingGeneration(id);
          setHasPendingGeneration(false);
          setRetryablePrompt(preservedForRetry);
          const issue =
            preservedForRetry && !mayHaveOnlyReplied
              ? t("designEditor.generationStoppedRetry")
              : t("designEditor.generationStoppedCheckAgent");
          setGenerationIssueState({
            message: issue,
            isNotice: mayHaveOnlyReplied,
          });
          if (preservedForRetry && !mayHaveOnlyReplied) {
            const retryToastId = toast.add({
              type: "error",
              title: issue,
              actionProps: {
                children: t("designEditor.tryAgain"),
                onClick: () => {
                  retryToastRef.current = null;
                  toast.close(retryToastId);
                  retryGenerationActionRef.current?.(preservedForRetry);
                },
              },
            });
            retryToastRef.current = retryToastId;
          }
          staleToastShownRef.current = false;
          return;
        }

        clearPendingGeneration(id);
        setHasPendingGeneration(false);
        setRetryablePrompt(null);
        staleToastShownRef.current = false;
        setGenerationIssue(null);
      });
    }, 4000);
  }, [
    clearGenerationCompleteTimer,
    clearAutoRetryTimer,
    id,
    rememberPendingGenerationForRetry,
    setRetryablePrompt,
    t,
  ]);
  const handleGenerationStopped = useCallback(() => {
    clearGenerationCompleteTimer();
    clearAutoRetryTimer();
    clearPendingGeneration(id);
    setGenerationChatTabId(null);
    setHasPendingGeneration(false);
    setGenerationIssue(null);
    setRetryablePrompt(null);
    staleToastShownRef.current = false;
  }, [clearAutoRetryTimer, clearGenerationCompleteTimer, id]);
  const handleGenerationFailed = useCallback(
    (_tabId: string | null, failure?: GenerationFailure) => {
      if (generationOutputReadyRef.current === null) return;
      clearGenerationCompleteTimer();
      clearAutoRetryTimer();
      if (questionRecoveryPausedRef.current) {
        setHasPendingGeneration(false);
        setRetryablePrompt(null);
        setGenerationIssue(null);
        staleToastShownRef.current = false;
        return;
      }
      const reportFailure = () => {
        if (failure?.setupRequired) {
          clearPendingGeneration(id);
          setHasPendingGeneration(false);
          setRetryablePrompt(null);
          setGenerationIssue(null);
          staleToastShownRef.current = false;
          return;
        }
        // A rejected request fails the same way on resend; keep only the manual retry.
        const preservedForRetry = rememberPendingGenerationForRetry(
          failure?.retryable !== false,
        );
        clearPendingGeneration(id);
        setHasPendingGeneration(false);
        setGenerationIssue(
          failure?.emailVerificationRequired
            ? t("designEditor.generationStoppedVerifyEmail")
            : preservedForRetry
              ? t("designEditor.generationStoppedRetry")
              : t("designEditor.generationStoppedCheckAgent"),
        );
        staleToastShownRef.current = false;
      };
      settleIfOutputSaved(reportFailure);
    },
    [
      clearAutoRetryTimer,
      clearGenerationCompleteTimer,
      id,
      rememberPendingGenerationForRetry,
      setRetryablePrompt,
      settleIfOutputSaved,
      t,
    ],
  );
  const getKnownPreviousRunBaseline = useCallback(
    (runTabId: string) => {
      const pending = readPendingGeneration(id, { allowUntimestamped: true });
      if (pending?.runTabId && pending.runTabId !== runTabId) {
        return {
          runId: null,
          verified: false,
          currentRunId: null,
          currentTurnId: null,
        };
      }
      const runId = pending?.previousRunId ?? null;
      return {
        runId,
        currentRunId: pending?.currentRunId ?? null,
        currentTurnId: pending?.currentTurnId ?? null,
        verified:
          Boolean(runId) || pending?.previousRunBaselineVerified === true,
      };
    },
    [id],
  );
  const getQuestionFlowPreviousRunBaseline = useCallback(
    async (runTabId: string | null | undefined) => {
      if (!runTabId) return { runId: null, verified: false };
      const pending = readPendingGeneration(id, { allowUntimestamped: true });
      if (pending?.runTabId && pending.runTabId !== runTabId) {
        return { runId: null, verified: false };
      }
      return readPreviousRunBaseline(runTabId);
    },
    [id],
  );
  const {
    generating,
    submit: agentSubmit,
    reset: resetAgentGenerating,
    track: trackAgentGeneration,
  } = useAgentGenerating({
    onComplete: handleGenerationComplete,
    onFailed: handleGenerationFailed,
    onStopped: handleGenerationStopped,
    onStale: markGenerationStale,
    shouldAdoptRunningTab: () =>
      Boolean(id) &&
      generationOutputReadyRef.current === false &&
      hasFreshPendingGeneration(id),
    onAdoptRunningTab: (tabId) => {
      setGenerationChatTabId(tabId);
      setHasPendingGeneration(true);
    },
    getPreviousRunBaseline: getKnownPreviousRunBaseline,
    onRunConfirmed: (tabId, runId, turnId) => {
      if (!tabId || !runId) return;
      const pending = readPendingGeneration(id, { allowUntimestamped: true });
      if (pending && (!pending.runTabId || pending.runTabId === tabId)) {
        patchPendingGeneration(id, {
          currentRunId: runId,
          ...(turnId ? { currentTurnId: turnId } : {}),
        });
      }
    },
  });
  const { generating: reviewFeedbackApplying, submit: submitReviewFeedback } =
    useAgentGenerating();
  const handleQuestionFlowContinue = useCallback(
    (
      runTabId: string,
      previousRunBaseline?: {
        runId: string | null;
        verified: boolean;
        turnId?: string;
      } | null,
    ) => {
      clearGenerationCompleteTimer();
      setGenerationIssue(null);
      setRetryablePrompt(null);
      setGenerationChatTabId(runTabId);
      const pending = readPendingGeneration(id, { allowUntimestamped: true });
      const baselinePending =
        pending?.runTabId && pending.runTabId !== runTabId ? null : pending;
      const baseline = resolvePreviousRunBaseline(
        previousRunBaseline,
        baselinePending,
      );
      const previousRunId = baseline.runId ?? undefined;
      const previousRunBaselineVerified = baseline.verified;
      const outputBaselineFiles = resolvePendingGenerationOutputBaseline(
        pending?.outputBaselineFiles,
        generationOutputBaselineRef.current?.(),
      );
      patchPendingGeneration(id, {
        prompt: pending?.prompt ?? "Continue from answered design questions.",
        files: pending?.files ?? [],
        title: pending?.title,
        model: pending?.model,
        engine: pending?.engine,
        effort: pending?.effort,
        contextItems: pending?.contextItems,
        runTabId,
        previousRunId,
        previousRunBaselineVerified,
        currentRunId: undefined,
        currentTurnId: baseline.turnId,
        attempt: pending?.attempt ?? 1,
        startedAt: Date.now(),
        ...(outputBaselineFiles !== undefined ? { outputBaselineFiles } : {}),
      });
      setHasPendingGeneration(true);
      trackAgentGeneration(runTabId, {
        ignorePreviousRun: true,
        previousRunId,
        previousRunBaselineVerified,
        currentTurnId: baseline.turnId,
      });
    },
    [clearGenerationCompleteTimer, id, trackAgentGeneration],
  );

  const getQuestionFlowModelSelection = useCallback(
    () =>
      generationModelRef.current ??
      readPendingGeneration(id, { allowUntimestamped: true }),
    [id],
  );
  const getQuestionFlowGenerationBrief = useCallback(() => {
    const pending = readPendingGeneration(id, { allowUntimestamped: true });
    if (!pending) return null;
    const files = pending.files ?? [];
    let images: string[];
    try {
      images = imageAttachmentsFromUploadedFiles(files);
    } catch (error) {
      if (
        !failPendingGenerationForMissingImagePayload(
          id,
          error,
          t("promptDialog.imageAttachmentUnavailable"),
          setGenerationIssue,
          setHasPendingGeneration,
        )
      ) {
        throw error;
      }
      return null;
    }
    return {
      prompt: pending.prompt,
      images,
      contextItems: pending.contextItems,
      designOptions: pending.designOptions,
      uploadedFileContext: formatUploadedFileContext(files),
    };
  }, [id, t]);
  const {
    questions: pendingQuestions,
    isContinuing,
    refetchPendingQuestionStatus,
    title: pendingQuestionsTitle,
    description: pendingQuestionsDescription,
    skipLabel: pendingQuestionsSkipLabel,
    submitLabel: pendingQuestionsSubmitLabel,
    isSubmissionBlocked: pendingQuestionsSubmissionBlocked,
    providerStatus: pendingQuestionsProviderStatus,
    retryProviderStatus: retryPendingQuestionsProviderStatus,
    handleSubmit: handleQuestionsSubmit,
    handleSkip: handleQuestionsSkip,
  } = useQuestionFlow(id, {
    enabled: isSignedIn,
    continuationTabId: generationChatTabId,
    onContinue: handleQuestionFlowContinue,
    getPreviousRunBaseline: getQuestionFlowPreviousRunBaseline,
    getModelSelection: getQuestionFlowModelSelection,
    getGenerationBrief: getQuestionFlowGenerationBrief,
  });
  const pendingQuestionsVisible = Boolean(
    pendingQuestions && pendingQuestions.length > 0,
  );
  const pauseRecovery = pendingQuestionsVisible || isContinuing;
  useLayoutEffect(() => {
    readQuestionsRef.current = isSignedIn ? refetchPendingQuestionStatus : null;
    questionRecoveryPausedRef.current = pauseRecovery;
    // A status lookup started before intake must stay cancelled even if
    // the entire continuation finishes before that lookup returns.
    if (pauseRecovery) questionEpochRef.current++;
  }, [pauseRecovery, isSignedIn, refetchPendingQuestionStatus]);

  useEffect(() => {
    return () => clearGenerationCompleteTimer();
  }, [clearGenerationCompleteTimer]);
  useEffect(() => {
    return () => clearAutoRetryTimer();
  }, [clearAutoRetryTimer]);
  useEffect(() => {
    if (!pendingQuestionsVisible) return;
    clearAutoRetryTimer();
    clearGenerationCompleteTimer();
    if (retryToastRef.current !== null) {
      toast.close(retryToastRef.current);
      retryToastRef.current = null;
    }
    // A failure may already have moved the brief out of session storage.
    // Keep it available to the question continuation alone.
    if (
      retryablePrompt &&
      !readPendingGeneration(id, { allowUntimestamped: true })
    ) {
      const {
        prompt,
        files,
        designOptions,
        model,
        engine,
        effort,
        contextItems,
        references,
        attempt,
        source,
        templateId,
        outputBaselineFiles,
        templateBaselineFiles,
      } = retryablePrompt;
      patchPendingGeneration(id, {
        prompt,
        files,
        ...(designOptions !== undefined ? { designOptions } : {}),
        ...(model !== undefined ? { model } : {}),
        ...(engine !== undefined ? { engine } : {}),
        ...(effort !== undefined ? { effort } : {}),
        ...(contextItems !== undefined ? { contextItems } : {}),
        ...(references !== undefined ? { references } : {}),
        ...(attempt !== undefined ? { attempt } : {}),
        ...(source !== undefined ? { source } : {}),
        ...(templateId !== undefined ? { templateId } : {}),
        ...(outputBaselineFiles !== undefined ? { outputBaselineFiles } : {}),
        ...(templateBaselineFiles !== undefined
          ? { templateBaselineFiles }
          : {}),
        autoGenerate: false,
        createdAt: Date.now(),
      });
    }
    setRetryablePrompt(null);
    if (!generating) setHasPendingGeneration(false);
    setGenerationIssue(null);
  }, [
    clearAutoRetryTimer,
    clearGenerationCompleteTimer,
    generating,
    id,
    pendingQuestionsVisible,
    retryablePrompt,
  ]);

  const currentUserAvatarUrl = useAvatarUrl(session?.email);

  const persistedPendingGeneration = readPendingGeneration(id);
  const unknownOutputVerification = generationOutputUnknownRef.current;
  const pendingMatchesUnknownOutputVerification = Boolean(
    id &&
    persistedPendingGeneration &&
    unknownOutputVerification?.designId === id &&
    unknownOutputVerification.pending.createdAt ===
      persistedPendingGeneration.createdAt &&
    unknownOutputVerification.pending.startedAt ===
      persistedPendingGeneration.startedAt &&
    unknownOutputVerification.pending.prompt ===
      persistedPendingGeneration.prompt &&
    unknownOutputVerification.pending.attempt ===
      persistedPendingGeneration.attempt &&
    unknownOutputVerification.pending.runTabId ===
      persistedPendingGeneration.runTabId &&
    unknownOutputVerification.pending.currentRunId ===
      persistedPendingGeneration.currentRunId &&
    unknownOutputVerification.pending.currentTurnId ===
      persistedPendingGeneration.currentTurnId,
  );
  const pendingGenerationActive =
    (hasPendingGeneration || Boolean(persistedPendingGeneration)) &&
    !pendingMatchesUnknownOutputVerification &&
    !pendingQuestionsVisible;

  const pendingLocalFileContentsRef = useRef<
    Map<string, PendingLocalFileContent>
  >(new Map());
  const [
    pendingLocalFileContentsRevision,
    setPendingLocalFileContentsRevision,
  ] = useState(0);

  const {
    data: designReadResult,
    error: designQueryError,
    isError: designQueryFailed,
    isLoading: designReadLoading,
    isFetching: designFetching,
    dataUpdatedAt: designDataUpdatedAt,
    refetch: refetchDesign,
  } = useActionQuery<
    (Omit<DesignData, "files"> & { files: DesignFileMetadata[] }) | string
  >(
    "get-design",
    {
      id,
      includeFileContent: false,
      ...(reviewPreview ? { reviewPreview: true } : {}),
    },
    {
      enabled: !shellMode,
      ...warmedDesignRead<
        (Omit<DesignData, "files"> & { files: DesignFileMetadata[] }) | string
      >(id, reviewPreview),
      refetchInterval: isVisualEditSurface
        ? pendingGenerationActive || generating
          ? GENERATION_REFETCH_INTERVAL_MS
          : 30_000
        : pendingGenerationActive || generating
          ? GENERATION_REFETCH_INTERVAL_MS
          : false,
    },
  );
  const {
    data: resourceAccessStatus,
    isLoading: designAccessStatusLoading,
    isFetching: designAccessStatusFetching,
    isError: designAccessStatusError,
    dataUpdatedAt: designAccessStatusUpdatedAt,
    refetch: refetchDesignAccessStatus,
  } = useActionQuery<ResourceAccessGateStatus>(
    "get-resource-access-status",
    id ? { resourceType: "design", resourceId: id } : undefined,
    {
      enabled: !shellMode && Boolean(id) && !isDesignRead(designReadResult),
    },
  );
  const designAccessStatus = useMemo(
    () =>
      resourceAccessStatus
        ? {
            hasAccess: resourceAccessStatus.state === "allowed",
            signedIn: resourceAccessStatus.state !== "signed-out",
          }
        : undefined,
    [resourceAccessStatus],
  );
  const { state: designReadState, metadata: allPagesMetadata } =
    useRetainedDesignRead({
      id,
      read: designReadResult,
      accessStatus: designAccessStatus,
      accessCheckedAt: designAccessStatusUpdatedAt,
      accessCheckPending: designAccessStatusFetching,
      accessCheckFailed: designAccessStatusError,
      viewerSignedIn: sessionResolved ? isSignedIn : undefined,
      retryRead: () => void refetchDesign(),
      checkAccess: () => void refetchDesignAccessStatus(),
    });
  const designLoading = designReadLoading && designReadState !== "retained";
  const [pageSearchParams, setPageSearchParams] = useSearchParams();
  const designPages = useMemo(
    () =>
      allPagesMetadata && typeof allPagesMetadata === "object"
        ? (allPagesMetadata.pages ?? [])
        : [],
    [allPagesMetadata],
  );
  const urlPageId = pageSearchParams.get("page");
  const [chosenPageId, setChosenPageId] = useState<string | null>(urlPageId);
  const lastUrlPageIdRef = useRef(urlPageId);
  useEffect(() => {
    if (urlPageId === lastUrlPageIdRef.current) return;
    lastUrlPageIdRef.current = urlPageId;
    if (urlPageId) setChosenPageId(urlPageId);
  }, [urlPageId]);
  const currentPageId = resolveCurrentPageId(designPages, chosenPageId);
  const metadataResult = useMemo(
    () =>
      allPagesMetadata && typeof allPagesMetadata === "object"
        ? scopeDesignToPage(allPagesMetadata, currentPageId)
        : allPagesMetadata,
    [allPagesMetadata, currentPageId],
  );
  const selectPage = useCallback(
    (pageId: string) => {
      setSelectedElement(null);
      lastUrlPageIdRef.current = pageId;
      setChosenPageId(pageId);
      setPageSearchParams(
        (current) => {
          const next = new URLSearchParams(current);
          next.set("page", pageId);
          next.delete("screen");
          next.delete("selection");
          return next;
        },
        { replace: true },
      );
    },
    [setPageSearchParams, setSelectedElement],
  );
  const pageMutationFailed = useCallback(
    (error: unknown) =>
      toast.add({
        type: "error",
        title: actionErrorMessage(error) ?? t("common.genericError"),
      }),
    [t],
  );
  const addPageMutation = useActionMutation<{ id: string }>(
    "create-design-page",
  );
  const renamePageMutation = useActionMutation("rename-design-page");
  const deletePageMutation = useActionMutation("delete-design-page");
  const refreshDesignRead = useCallback(
    () => queryClient.invalidateQueries({ queryKey: ["action", "get-design"] }),
    [queryClient],
  );
  const handleAddPage = useCallback(async (): Promise<string | null> => {
    if (!id) return null;
    try {
      const page = await addPageMutation.mutateAsync({ designId: id });
      await refreshDesignRead();
      selectPage(page.id);
      return page.id;
    } catch (error) {
      pageMutationFailed(error);
      return null;
    }
  }, [addPageMutation, id, pageMutationFailed, refreshDesignRead, selectPage]);
  const handleRenamePage = useCallback(
    async (pageId: string, name: string) => {
      if (!id) return;
      try {
        await renamePageMutation.mutateAsync({ designId: id, pageId, name });
        await refreshDesignRead();
      } catch (error) {
        pageMutationFailed(error);
      }
    },
    [id, pageMutationFailed, refreshDesignRead, renamePageMutation],
  );
  const allPageFiles = useMemo(
    () =>
      allPagesMetadata && typeof allPagesMetadata === "object"
        ? allPagesMetadata.files
        : [],
    [allPagesMetadata],
  );
  const reorderPages = useActionMutation<
    { pageIds: string[] },
    { designId: string; pageIds: string[] }
  >("reorder-design-pages", {
    scope: { id: `page-order:${id}` },
    onSuccess: refreshDesignRead,
    onError: pageMutationFailed,
  });
  const handleReorderPages = (pageIds: string[]) => {
    if (!id) return;
    if (currentPageId && !chosenPageId) setChosenPageId(currentPageId);
    reorderPages.mutate({ designId: id, pageIds });
  };
  const pendingOrder =
    reorderPages.isPending && reorderPages.variables.designId === id
      ? reorderPages.variables.pageIds
      : undefined;
  const layersPanelPages = useMemo(() => {
    const rows = designPages.map((page) => ({
      id: page.id,
      name: page.name,
      frameCount: allPageFiles.filter(
        (file) =>
          !isBoardFile(file.filename) &&
          pageIdOfFile(file.pageId, designPages) === page.id,
      ).length,
    }));
    if (pendingOrder) {
      const positions = new Map(pendingOrder.map((pageId, i) => [pageId, i]));
      rows.sort(
        (a, b) =>
          (positions.get(a.id) ?? rows.length) -
          (positions.get(b.id) ?? rows.length),
      );
    }
    return rows;
  }, [allPageFiles, designPages, pendingOrder]);
  const handleDeletePage = useCallback(
    async (pageId: string) => {
      if (!id) return;
      const frameIds = allPageFiles
        .filter(
          (file) =>
            !isBoardFile(file.filename) &&
            pageIdOfFile(file.pageId, designPages) === pageId,
        )
        .map((file) => file.id);
      try {
        const [firstFrameId, ...otherFrameIds] = frameIds;
        if (firstFrameId) {
          await callAction("delete-file", {
            id: firstFrameId,
            fileIds: otherFrameIds,
            designId: id,
          });
        }
        await deletePageMutation.mutateAsync({ designId: id, pageId });
        await refreshDesignRead();
        if (pageId === currentPageId) {
          const next = designPages.find((page) => page.id !== pageId);
          if (next) selectPage(next.id);
        }
      } catch (error) {
        pageMutationFailed(error);
      }
    },
    [
      allPageFiles,
      currentPageId,
      deletePageMutation,
      designPages,
      id,
      pageMutationFailed,
      refreshDesignRead,
      selectPage,
    ],
  );
  const sourceMetadata = useMemo(
    () =>
      metadataResult &&
      typeof metadataResult === "object" &&
      Array.isArray(metadataResult.files)
        ? metadataResult.files
        : [],
    [metadataResult],
  );
  useEffect(() => {
    if (
      designPages.length > 1 &&
      activeFileId &&
      !sourceMetadata.some((file) => file.id === activeFileId)
    ) {
      setActiveFileId(null);
    }
  }, [activeFileId, designPages.length, setActiveFileId, sourceMetadata]);
  const [visibleSourceIds, setVisibleSourceIds] = useState<readonly string[]>(
    [],
  );
  const [previewSourceIds, setPreviewSourceIds] = useState<readonly string[]>(
    [],
  );
  const [inViewSourceIds, setInViewSourceIds] = useState<readonly string[]>([]);
  const onSourceDemandChange = useCallback(
    (demand: {
      pinned: readonly string[];
      preview: readonly string[];
      inView: readonly string[];
    }) => {
      const keep = (ids: readonly string[]) => (previous: readonly string[]) =>
        previous.length === ids.length &&
        previous.every((id, index) => id === ids[index])
          ? previous
          : ids;
      startTransition(() => {
        setVisibleSourceIds(keep(demand.pinned));
        setPreviewSourceIds(keep(demand.preview));
        setInViewSourceIds(keep(demand.inView));
      });
    },
    [],
  );
  const demandedSourceIds = useMemo(() => {
    const board = sourceMetadata.find(
      (file) => file.filename === "__board__.html",
    )?.id;
    const first = sourceMetadata.find(
      (file) => file.fileType === "html" && file.id !== board,
    )?.id;
    return [
      ...new Set(
        [
          overviewSelectedScreenIds.length === 1
            ? overviewSelectedScreenIds[0]
            : undefined,
          activeFileId ?? first,
          board,
          ...visibleSourceIds,
          ...eagerSourceIds(sourceMetadata),
        ].filter((value): value is string => Boolean(value)),
      ),
    ];
  }, [
    activeFileId,
    overviewSelectedScreenIds,
    sourceMetadata,
    visibleSourceIds,
  ]);
  const dirtySourceIds = useMemo(
    () => new Set(pendingLocalFileContentsRef.current.keys()),
    [pendingLocalFileContentsRevision],
  );
  const pinnedSourceIds = useMemo(
    () => new Set([...demandedSourceIds, ...dirtySourceIds]),
    [demandedSourceIds, dirtySourceIds],
  );
  const {
    loader: sourceLoader,
    revision: sourceRevision,
    dependencyStatusByRoot,
    retrySources,
    leaseHydratedSource,
    leaseSources,
    awaitCommittedSources,
  } = useDesignSourceHydration(
    id,
    sourceMetadata,
    demandedSourceIds,
    pinnedSourceIds,
    dirtySourceIds,
    previewSourceIds,
    inViewSourceIds,
  );
  const hydratedFilesCacheRef = useRef<IdentityCache<DesignFile | null>>(
    new Map(),
  );
  const hydratedDesignRef = useRef<{
    metadata: object;
    design: DesignData;
  } | null>(null);
  const designResult = useMemo<DesignData | string | undefined>(() => {
    if (!metadataResult || typeof metadataResult !== "object")
      return metadataResult;
    const previous = hydratedDesignRef.current;
    const files = hydrateDesignFiles(
      hydratedFilesCacheRef.current,
      previous?.design.files,
      metadataResult.files,
      (id) => sourceLoader?.get(id),
      (id) => dependencyStatusByRoot.get(id),
    );
    const design =
      previous?.metadata === metadataResult && previous.design.files === files
        ? previous.design
        : { ...metadataResult, files };
    hydratedDesignRef.current = { metadata: metadataResult, design };
    return design;
  }, [metadataResult, sourceLoader, sourceRevision, dependencyStatusByRoot]);
  const shellDesign = useMemo(
    () => (shellInput ? buildShellDesign(shellInput).design : null),
    [shellInput],
  );

  const design = shellMode
    ? shellDesign
    : isDesignData(designResult)
      ? designResult
      : null;
  if (
    id &&
    design &&
    !designLoading &&
    !designFetching &&
    !designQueryFailed &&
    !designQueryError
  ) {
    authoritativeDesignReadIdRef.current = id;
  }
  const designDataReady = shellMode
    ? Boolean(shellDesign)
    : Boolean(id && authoritativeDesignReadIdRef.current === id);
  const overviewDataReady = shellMode || designResult !== undefined;

  useEffect(() => {
    if (!id || !sessionResolved || !designDataReady) return;
    const pending = readPendingGeneration(id);
    if (!pending) {
      setHasPendingGeneration(false);
      return;
    }
    if (isPendingGenerationStale(pending)) {
      markGenerationStale();
      return;
    }
    setHasPendingGeneration(true);
    if (pending.runTabId) {
      setGenerationChatTabId(pending.runTabId);
      const ignorePreviousRun = Boolean(
        pending.previousRunId ||
        pending.previousRunBaselineVerified === true ||
        !pending.currentRunId,
      );
      trackAgentGeneration(pending.runTabId, {
        resumingStoredRun: true,
        ...(ignorePreviousRun
          ? {
              ignorePreviousRun: true,
              previousRunId: pending.previousRunId,
              previousRunBaselineVerified:
                pending.previousRunBaselineVerified === true,
            }
          : {}),
        currentRunId: pending.currentRunId,
        currentTurnId: pending.currentTurnId,
      });
    }
  }, [
    designDataReady,
    id,
    markGenerationStale,
    sessionResolved,
    trackAgentGeneration,
  ]);
  const designEditorCommandKeys = useMemo(
    () =>
      browserTabId
        ? [designEditorCommandKey(browserTabId), designEditorCommandKey()]
        : [designEditorCommandKey()],
    [browserTabId],
  );
  const designEditorCommandVersion = useChangeVersions(
    designEditorCommandKeys.map((key) => `app-state:${key}`),
  );
  // Every screen, loaded or not, can hold a pending rewrite proposal.
  const designFileMetadata = shellMode ? design?.files : sourceMetadata;
  const pendingNodeRewriteStateKeys = useMemo(
    () =>
      id
        ? (designFileMetadata?.map((file) =>
            designRepromptPendingStateKey(id, file.id),
          ) ?? [])
        : [],
    [designFileMetadata, id],
  );
  const pendingNodeRewriteStateVersion = useChangeVersions(
    pendingNodeRewriteStateKeys.map((key) => `app-state:${key}`),
  );
  const designAccessRole = design?.accessRole;
  useDesignReadyViewTracking({
    designId: id,
    isOwner: !shellMode && designAccessRole === "owner",
    designLoaded: Boolean(design),
    files: designFileMetadata ?? EMPTY_READY_VIEW_FILES,
  });
  const canShareDesign =
    designAccessRole === "owner" || designAccessRole === "admin";
  const designQueryErrorStatus =
    designQueryError && typeof designQueryError === "object"
      ? (designQueryError as { status?: unknown }).status
      : undefined;
  const designQueryAuthFailed =
    designQueryErrorStatus === 401 || designQueryErrorStatus === 403;
  const visualEditAccessLost =
    isVisualEditSurface &&
    designQueryFailed &&
    (designResult === undefined || designQueryAuthFailed);
  const roleCanEditDesign =
    !visualEditAccessLost && (canShareDesign || designAccessRole === "editor");
  const roleCanEditLiveScreens =
    isVisualEditSurface &&
    !visualEditAccessLost &&
    (roleCanEditDesign ||
      design?.visibility === "public" ||
      designAccessRole === "viewer" ||
      designAccessRole === "commenter");
  const rolePublicVisualEdit =
    isVisualEditSurface &&
    !visualEditAccessLost &&
    !roleCanEditDesign &&
    design?.visibility === "public";
  const roleCanCommentDesign =
    isSignedIn &&
    (designAccessRole === "owner" ||
      designAccessRole === "admin" ||
      designAccessRole === "editor" ||
      designAccessRole === "commenter");
  const {
    canEditDesign,
    canEditLiveScreens,
    publicVisualEdit,
    canCommentDesign,
    canRenderAuthenticatedShare,
  } = applyMcpDirectoryWidgetReadOnlyPolicy(
    applyMcpDirectoryWidgetWritePolicy(
      {
        canEditDesign: roleCanEditDesign,
        canEditLiveScreens: roleCanEditLiveScreens,
        publicVisualEdit: rolePublicVisualEdit,
        canCommentDesign: roleCanCommentDesign,
        // A signed-out visual-edit board's capability can edit the board but
        // never share it, so Share stays the sign-in path there.
        canRenderAuthenticatedShare:
          isSignedIn || (roleCanEditDesign && !isVisualEditSurface),
      },
      writableWidget || readOnlyWidget,
      writableWidget && !visualEditAccessLost,
    ),
    readOnlyWidget,
  );
  const visualEditSnapshotPublicationStateRef =
    useRef<VisualEditSnapshotPublicationState | null>(null);
  if (!visualEditSnapshotPublicationStateRef.current) {
    visualEditSnapshotPublicationStateRef.current =
      createVisualEditSnapshotPublicationState();
  }
  const visualEditSnapshotPublicationState =
    visualEditSnapshotPublicationStateRef.current;
  const [liveCollaborationOverride, setLiveCollaborationOverride] = useState<{
    enabled: boolean;
    observedDataUpdatedAt: number;
  } | null>(null);
  const [liveCollaborationSaving, setLiveCollaborationSaving] = useState(false);
  const liveCollaborationEnabled =
    liveCollaborationOverride?.enabled ??
    design?.liveCollaborationEnabled === true;
  useEffect(() => setLiveCollaborationOverride(null), [id]);
  useEffect(() => {
    setLiveCollaborationOverride((override) =>
      reconcileLiveCollaborationOverride(
        override,
        design?.liveCollaborationEnabled,
        designDataUpdatedAt,
      ),
    );
  }, [design?.liveCollaborationEnabled, designDataUpdatedAt]);
  const handleLiveCollaborationChange = useCallback(
    async (enabled: boolean) => {
      if (!id || !isSignedIn || !canEditDesign || liveCollaborationSaving)
        return;
      setLiveCollaborationSaving(true);
      try {
        const result = await callAction<{
          designId: string;
          enabled: boolean;
        }>("update-visual-edit-collaboration", { designId: id, enabled });
        setLiveCollaborationOverride({
          enabled: result.enabled,
          observedDataUpdatedAt: designDataUpdatedAt,
        });
        if (result.enabled) {
          setRuntimeLayerSnapshotRequest(Date.now() + Math.random());
        } else {
          runClearVisualEditSnapshotPublications(
            visualEditSnapshotPublicationState,
          );
        }
        try {
          const refreshed = await refetchDesign();
          if (
            refreshed.isSuccess &&
            refreshed.data &&
            typeof refreshed.data === "object" &&
            typeof refreshed.data.liveCollaborationEnabled === "boolean"
          ) {
            setLiveCollaborationOverride(null);
          }
        } catch {
          // coercion-ok: the mutation is committed; a later query reconciles this visible value.
          // Keep the successful mutation value visible until a later query confirms it.
        }
      } catch (error) {
        toast.add({
          type: "error",
          title:
            actionErrorMessage(error) ??
            t("designEditor.liveCollaboration.enableError"),
        });
      } finally {
        setLiveCollaborationSaving(false);
      }
    },
    [
      canEditDesign,
      id,
      isSignedIn,
      liveCollaborationSaving,
      designDataUpdatedAt,
      refetchDesign,
      t,
      visualEditSnapshotPublicationState,
    ],
  );
  const canEditPublicLiveScreenUrl =
    publicVisualEdit && Boolean(getEmbedAuthToken());
  const reviewResult = useReviewComments(
    {
      resourceType: "design",
      resourceId: id ?? "",
      includeResolved: true,
      newestFirst: true,
      limit: 500,
    },
    { enabled: Boolean(id) && !shellMode && designDataReady },
  );
  const reviewComments = reviewResult.data?.comments ?? [];
  const reviewUnreadCount = useMemo(
    () =>
      getUnreadReviewThreadIds(
        reviewComments,
        reviewResult.data?.discussion?.threadPreferences ?? {},
      ).size,
    [reviewComments, reviewResult.data?.discussion?.threadPreferences],
  );
  const reviewAgentQueueThreadIds = useMemo(
    () =>
      new Set(
        reviewComments
          .filter(
            (comment) =>
              comment.status === "open" &&
              comment.parentCommentId === null &&
              comment.resolutionTarget !== "human" &&
              !comment.consumedAt,
          )
          .map((comment) => comment.threadId),
      ),
    [reviewComments],
  );
  const persistedReviewSummary = readDesignReviewSummary(reviewResult.data);
  const reviewAgentQueueCount =
    persistedReviewSummary?.agentQueueCount ?? reviewAgentQueueThreadIds.size;
  const sendReviewThreadToAgent = useSendReviewThreadToAgent();
  const [reviewSendingThreadId, setReviewSendingThreadId] = useState<
    string | null
  >(null);
  useEffect(() => {
    if (
      reviewSendingThreadId &&
      reviewAgentQueueThreadIds.has(reviewSendingThreadId)
    ) {
      setReviewSendingThreadId(null);
    }
  }, [reviewAgentQueueThreadIds, reviewSendingThreadId]);
  // accessRole includes a Visual Edit link's role, which update-file does not
  // honor; automatic source syncs need the account's own canPersistSource.
  const canPersistDesignSource =
    canEditDesign &&
    isSignedIn &&
    (design?.canPersistSource ?? !isVisualEditSurface);
  const canEditDesignRef = useRef(canEditDesign);
  const canPersistDesignSourceRef = useRef(canPersistDesignSource);
  const rawServerFilesByIdRef = useRef(new Map<string, DesignFile>());
  const historyFilesRef = useRef<DesignFile[]>([]);
  const restoreSelectionSnapshot = useCallback(
    (selection: GeometryHistorySelection | undefined) => {
      if (!selection) return;
      if (viewModeRef.current !== "overview") {
        explicitOverviewScreenSelectionRef.current = [];
        setSelectedLayerIdsState(selection.selectedLayerIds);
        if (selection.activeFileId) setActiveFileId(selection.activeFileId);
        return;
      }
      const screenFileIds = new Set(
        getOverviewScreenFileIds(historyFilesRef.current),
      );
      explicitOverviewScreenSelectionRef.current =
        explicitOverviewScreenSelectionForHistory({ selection, screenFileIds });
      const restoredLayerId =
        selection.selectedLayerIds.length === 1
          ? selection.selectedLayerIds[0]
          : undefined;
      const restoredScreenSelectionId =
        selection.overviewSelectedScreenIds.length === 1 &&
        selection.selectedLayerIds.length === 1 &&
        selection.overviewSelectedScreenIds[0] === restoredLayerId
          ? restoredLayerId
          : null;
      pendingOverviewScreenSelectionRef.current = restoredScreenSelectionId;
      pendingOverviewLayerSelectionRef.current =
        restoredLayerId &&
        (codeLayerOwnerByNodeIdRef.current.has(restoredLayerId) ||
          restoredLayerId === restoredScreenSelectionId)
          ? restoredLayerId
          : null;
      if (pendingOverviewLayerSelectionRef.current) {
        schedulePendingOverviewLayerSelectionClear(
          pendingOverviewLayerSelectionRef.current,
        );
      } else {
        clearPendingOverviewLayerSelectionTimer();
      }
      setOverviewSelectedScreenIds(selection.overviewSelectedScreenIds);
      setSelectedLayerIdsState(selection.selectedLayerIds);
      if (selection.activeFileId) {
        setActiveFileId(selection.activeFileId);
      }
    },
    [
      clearPendingOverviewLayerSelectionTimer,
      schedulePendingOverviewLayerSelectionClear,
    ],
  );
  const applySelectionChange = useCallback((run: () => void) => {
    marqueeSelectionBeforeRef.current = null;
    lastMarqueeSelectionSignatureRef.current = null;
    run();
  }, []);
  const applyMarqueeSelectionChange = useCallback(
    (
      run: (before: MarqueeSelectionSnapshot | null) => void,
      intent: {
        source?: string;
        final?: boolean;
        cancelled?: boolean;
        restoreHostSelection?: boolean;
        resetHistory?: boolean;
      },
    ) => {
      if (intent.source === "marquee" && intent.cancelled) {
        const before = marqueeSelectionBeforeRef.current;
        marqueeSelectionBeforeRef.current = null;
        lastMarqueeSelectionSignatureRef.current = null;
        runMarqueeSelectionCancellation({
          before,
          flushSync,
          restoreHostSelection: intent.restoreHostSelection === true,
          restoreSelectionSnapshot,
          run: () => run(null),
          selectedElementBefore: before?.selectedElement ?? null,
          setSelectedElement,
        });
        return;
      }
      if (intent.source === "marquee" && intent.resetHistory) {
        marqueeSelectionBeforeRef.current = null;
        lastMarqueeSelectionSignatureRef.current = null;
      }
      if (intent.source !== "marquee") {
        applySelectionChange(() => run(null));
        return;
      }
      const overview = viewModeRef.current === "overview";
      if (overview) recordDesignPerformance("marqueeSelectionChange");
      if (intent.final !== true && marqueeSelectionBeforeRef.current === null) {
        lastMarqueeSelectionSignatureRef.current = null;
        marqueeSelectionBeforeRef.current = {
          activeFileId: activeFileIdForUndoRef.current,
          overviewSelectedScreenIds: [...overviewSelectedScreenIdsRef.current],
          explicitOverviewScreenIds: [
            ...explicitOverviewScreenSelectionRef.current,
          ],
          selectedLayerIds: [...selectedLayerIdsStateRef.current],
          selectedElement: selectedElementRef.current,
        };
      }
      run(marqueeSelectionBeforeRef.current);
      if (intent.final !== true) return;
      if (overview) recordDesignPerformance("marqueeFinalSelectionChange");
      marqueeSelectionBeforeRef.current = null;
      lastMarqueeSelectionSignatureRef.current = null;
    },
    [applySelectionChange, restoreSelectionSnapshot],
  );

  const markPendingLocalFileContent = useCallback(
    (
      fileId: string,
      content: string,
      baseUpdatedAt?: string | null,
      identityMigrationSourceContent?: string,
      deferCollabReconcile?: boolean,
      identityMigrationRefused?: boolean,
    ) => {
      const current = pendingLocalFileContentsRef.current.get(fileId);
      const sameMigration =
        current?.content === content &&
        current.identityMigrationSourceContent ===
          identityMigrationSourceContent;
      // A refusal annotates only the migration it answered, never a newer edit.
      if (identityMigrationRefused && !sameMigration) return;
      if (
        current?.content === content &&
        current.identityMigrationSourceContent ===
          identityMigrationSourceContent &&
        current.deferCollabReconcile === deferCollabReconcile &&
        current.identityMigrationRefused ===
          (identityMigrationRefused || undefined) &&
        (baseUpdatedAt === undefined || current.baseUpdatedAt !== undefined)
      )
        return;
      pendingLocalFileContentsRef.current.set(
        fileId,
        createPendingLocalFileContent({
          current,
          file: rawServerFilesByIdRef.current.get(fileId),
          content,
          baseUpdatedAt,
          identityMigrationSourceContent,
          deferCollabReconcile,
          identityMigrationRefused,
        }),
      );
      setPendingLocalFileContentsRevision((revision) => revision + 1);
    },
    [],
  );

  const clearPendingLocalFileContent = useCallback(
    (fileId: string, expectedContent?: string) => {
      const current = pendingLocalFileContentsRef.current.get(fileId);
      if (!current) return;
      if (
        expectedContent !== undefined &&
        current.content !== expectedContent
      ) {
        return;
      }
      pendingLocalFileContentsRef.current.delete(fileId);
      setPendingLocalFileContentsRevision((revision) => revision + 1);
    },
    [],
  );

  const rollbackPendingLocalFileContent = useCallback(
    (fileId: string, expectedContent: string) => {
      const pending = pendingLocalFileContentsRef.current.get(fileId);
      if (!pending || pending.content !== expectedContent) return;
      clearPendingLocalFileContent(fileId, expectedContent);
      failPendingTextCapture(fileId);
    },
    [clearPendingLocalFileContent],
  );

  useLayoutEffect(() => {
    canEditDesignRef.current = canEditDesign;
    canPersistDesignSourceRef.current = canPersistDesignSource;
  }, [canEditDesign, canPersistDesignSource]);
  const sourcePersistenceDeniedRef = useRef(!canPersistDesignSource);
  useLayoutEffect(() => {
    const regained =
      canPersistDesignSource && sourcePersistenceDeniedRef.current;
    sourcePersistenceDeniedRef.current = !canPersistDesignSource;
    if (!regained) return;
    // Refused migrations stay pending so they are not re-sent; regained source
    // access is the only signal that one may now succeed.
    let cleared = false;
    for (const [fileId, pending] of pendingLocalFileContentsRef.current) {
      if (!pending.identityMigrationRefused) continue;
      pendingLocalFileContentsRef.current.delete(fileId);
      cleared = true;
    }
    if (cleared)
      setPendingLocalFileContentsRevision((revision) => revision + 1);
  }, [canPersistDesignSource]);

  useEffect(() => {
    if (!id || !hasPendingGeneration || !designDataReady) return;
    const pending = readPendingGeneration(id);
    if (!pending) {
      setHasPendingGeneration(false);
      return;
    }
    if (isPendingGenerationStale(pending)) {
      markGenerationStale();
      return;
    }

    const timestamp = pending.startedAt ?? pending.createdAt ?? Date.now();
    const remaining = Math.max(
      0,
      PENDING_GENERATION_STALE_MS - (Date.now() - timestamp),
    );
    const timer = window.setTimeout(() => {
      const latest = readPendingGeneration(id);
      if (isPendingGenerationStale(latest)) {
        markGenerationStale();
      }
    }, remaining + 250);

    return () => window.clearTimeout(timer);
  }, [designDataReady, id, hasPendingGeneration, markGenerationStale]);

  const updateFileMutation = useActionMutation("update-file", {
    skipActionQueryInvalidation: true,
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["action"],
        predicate: (query) =>
          query.queryKey[1] !== "get-design" &&
          !isContentIndependentDesignQuery(query.queryKey[1]),
      });
    },
  });
  const renameScreenMutation = useActionMutation("rename-screen");
  const updateScreenSourceMutation = useActionMutation("update-screen-source");
  const baseCreateFileMutation = useActionMutation("create-file", {
    skipActionQueryInvalidation: true,
  });
  const createFileMutation = useMemo(() => {
    const withPage = <I extends { pageId?: string }>(input: I): I =>
      currentPageId && input.pageId === undefined
        ? { ...input, pageId: currentPageId }
        : input;
    return {
      ...baseCreateFileMutation,
      mutate: ((input: never, options?: never) =>
        baseCreateFileMutation.mutate(
          withPage(input),
          options,
        )) as typeof baseCreateFileMutation.mutate,
      mutateAsync: ((input: never, options?: never) =>
        baseCreateFileMutation.mutateAsync(
          withPage(input),
          options,
        )) as typeof baseCreateFileMutation.mutateAsync,
    };
  }, [baseCreateFileMutation, currentPageId]);
  const createFileAsync = createFileMutation.mutateAsync;
  const deleteFileMutation = useActionMutation("delete-file");
  const updateDesignMutation = useActionMutation("update-design");
  const updateDesignAsync = updateDesignMutation.mutateAsync;
  const applyTweaksMutation = useActionMutation("apply-tweaks");
  const applyTweaksAsync = applyTweaksMutation.mutateAsync;
  const duplicateDesignMutation = useActionMutation("duplicate-design");
  const saveDesignAsTemplateMutation = useActionMutation(
    "save-design-as-template",
  );
  const exportHtmlMutation = useActionMutation("export-html");
  const exportZipMutation = useActionMutation("export-zip");
  const openComponentSourceMutation = useActionMutation(
    "open-component-source",
  );
  const goToMainComponentMutation = useActionMutation("go-to-main-component");
  const detachComponentInstanceMutation = useActionMutation(
    "detach-component-instance",
  );

  const migrateBoardObjectsMutation = useActionMutation(
    "migrate-board-objects-to-file",
    { errorNotification: "caller" },
  );

  const migrateMutation = useActionMutation("migrate-inline-design-to-app");
  const [publishWaitlistPopoverOpen, setPublishWaitlistPopoverOpen] =
    useState(false);
  const [publishWaitlistPopoverView, setPublishWaitlistPopoverView] = useState<
    "actions" | "waitlist"
  >("actions");

  const pendingLocalFileContentsSnapshot = useMemo(
    () => new Map(pendingLocalFileContentsRef.current),
    [pendingLocalFileContentsRevision],
  );
  const reserveVisualEditSnapshot = useCallback(
    (fileId?: string) => {
      if (!id || !fileId) {
        return Promise.reject(new Error("Missing visual edit snapshot target"));
      }
      return runReserveVisualEditSnapshotInOrder(
        visualEditSnapshotPublicationState,
        id,
        fileId,
        () =>
          callAction<{ reservationToken: string }>(
            "reserve-visual-edit-snapshot",
            { designId: id, fileId },
          ),
      );
    },
    [id, visualEditSnapshotPublicationState],
  );
  const scheduleVisualEditSnapshotPublication = useCallback(
    (screenId: string, html: string, reservationToken?: string) => {
      runScheduleVisualEditSnapshotPublication({
        canPublish: canEditDesign && liveCollaborationEnabled,
        designId: id,
        fileId: screenId,
        html,
        reservationToken,
        publish: (payload) =>
          callAction<{ published: boolean }>(
            "publish-visual-edit-snapshot",
            payload,
          ),
        setFailed: setPendingVisualEditPublicationFailed,
        showError: (fileId, error) => {
          console.error(
            "[design:visual-edit] fallback snapshot publication failed",
            error,
          );
          toast.add({
            type: "error",
            title: t("designEditor.toasts.codingHandoffError"),
            id: `design-visual-edit-snapshot:${fileId}`,
          });
        },
        state: visualEditSnapshotPublicationState,
      });
    },
    [
      canEditDesign,
      id,
      liveCollaborationEnabled,
      t,
      visualEditSnapshotPublicationState,
    ],
  );

  const handleComponentSourceJump = useCallback(
    ({ nodeId }: { nodeId: string; componentName: string }) => {
      if (!id || !nodeId) return;
      openComponentSourceMutation.mutate(
        { designId: id, nodeId, fileId: activeFileId ?? undefined } as any,
        {
          onError: () => {
            toast.add({
              type: "error",
              title: "Could not open component source",
            });
          },
        },
      );
    },
    [id, activeFileId, openComponentSourceMutation],
  );

  const publishAuthoritativeClipboardMutation = useCallback(
    (args: {
      fileId: string;
      baseContent: string;
      nextContent: string;
      origin: ClipboardContentMutationOrigin;
      baseSource?: "lineage" | "document";
    }): ClipboardContentMutationPublication | null => {
      const current = latestClipboardMutationContentRef.current.get(
        args.fileId,
      );
      const nextLineage = publishClipboardContentMutation({
        current,
        fileId: args.fileId,
        fileType: rawServerFilesByIdRef.current.get(args.fileId)?.fileType,
        baseContentHash: sourceContentHash(args.baseContent),
        nextContent: args.nextContent,
        origin: args.origin,
        baseSource: args.baseSource,
      });
      if (!nextLineage) return null;
      latestClipboardMutationContentRef.current.set(args.fileId, nextLineage);
      return {
        mutationId: nextLineage.mutationId,
        contentHash: nextLineage.contentHash,
        origin: nextLineage.origin,
      };
    },
    [],
  );

  const retryInFlightRef = useRef(false);
  const startRetryGeneration = useCallback(
    async (
      promptState: NonNullable<typeof retryablePrompt>,
      attempt: number,
      mode: "manual" | "auto",
    ) => {
      if (questionRecoveryPausedRef.current) return;
      const epoch = questionEpochRef.current;
      return runStartRetryGeneration(
        {
          agentSubmit,
          canEditDesign,
          clearAutoRetryTimer,
          clearGenerationCompleteTimer,
          design,
          generationModelRef,
          imageAttachmentUnavailableMessage: t(
            "promptDialog.imageAttachmentUnavailable",
          ),
          invalidCanvasDimensionsMessage: t(
            "designEditor.invalidCanvasDimensions",
          ),
          id,
          previousRunTabId: generationChatTabId,
          retryInFlightRef,
          shouldContinueRetry: () =>
            !questionRecoveryPausedRef.current &&
            epoch === questionEpochRef.current,
          trackActiveRun: trackAgentGeneration,
          setGenerationChatTabId,
          setGenerationIssue,
          setHasPendingGeneration,
          setRetryablePrompt,
          outputBaselineFiles:
            generationOutputBaselineRef.current?.() ??
            promptState.outputBaselineFiles,
        },
        promptState,
        attempt,
        mode,
      );
    },
    [
      agentSubmit,
      canEditDesign,
      clearAutoRetryTimer,
      clearGenerationCompleteTimer,
      design,
      generationChatTabId,
      id,
      t,
      trackAgentGeneration,
    ],
  );

  const handleRetryGeneration = useCallback(() => {
    if (!retryablePrompt || !canEditDesign) return;
    void startRetryGeneration(
      retryablePrompt,
      (retryablePrompt.attempt ?? 1) + 1,
      "manual",
    );
  }, [canEditDesign, retryablePrompt, startRetryGeneration]);
  retryGenerationActionRef.current = (prompt) => {
    void startRetryGeneration(prompt, (prompt.attempt ?? 1) + 1, "manual");
  };

  const handleApplyReviewFeedback = useCallback(() => {
    if (
      !id ||
      !canEditDesign ||
      reviewAgentQueueCount === 0 ||
      reviewFeedbackApplying
    )
      return;
    submitReviewFeedback(
      "Apply all open design review feedback for this design. After each change, verify it in the affected screen and resolve the corresponding thread only after the saved edit is confirmed.",
      `Design id: ${id}. Start by reading the current screen and fetching the open review feedback queue. Apply one thread at a time with persisted edits and verification.`,
      { openSidebar: true, newTab: true },
    );
  }, [
    canEditDesign,
    id,
    reviewAgentQueueCount,
    reviewFeedbackApplying,
    submitReviewFeedback,
  ]);

  return {
    browserTabId,
    runtimeLayerSnapshotRequest,
    setRuntimeLayerSnapshotRequest,
    lastOverviewSelectedScreenIdsRef,
    lastMarqueeSelectionSignatureRef,
    restoreSelectionSnapshot,
    applySelectionChange,
    applyMarqueeSelectionChange,
    persistedSelectionStateRef,
    persistedSelectionContextRef,
    pendingPersistedSelectionWriteRef,
    persistedSelectionWriteTimerRef,
    designSelectionOwnerIdRef,
    lastGeometryCommitAtRef,
    lastGeometryCommitSourceRef,
    resetGeometryCommitCoalescing,
    pinMode,
    setPinMode,
    promptAnchorRef,
    setHasPendingGeneration,
    setGenerationChatTabId,
    generationIssue,
    generationIssueIsNotice,
    setGenerationIssue,
    retryablePrompt,
    setRetryablePrompt,
    generationOutputReadyRef,
    generationOutputBaselineRef,
    autoRetryTimerRef,
    clearGenerationCompleteTimer,
    clearAutoRetryTimer,
    staleToastShownRef,
    generationModelRef,
    markGenerationStale,
    generating,
    agentSubmit,
    resetAgentGenerating,
    trackAgentGeneration,
    reviewFeedbackApplying,
    pendingQuestions,
    pendingQuestionsTitle,
    pendingQuestionsDescription,
    pendingQuestionsSkipLabel,
    pendingQuestionsSubmitLabel,
    pendingQuestionsSubmissionBlocked,
    pendingQuestionsProviderStatus,
    retryPendingQuestionsProviderStatus,
    handleQuestionsSubmit,
    handleQuestionsSkip,
    pendingQuestionsVisible,
    currentUserAvatarUrl,
    pendingGenerationActive,
    designLoading,
    designReadState,
    designPages,
    layersPanelPages,
    currentPageId,
    selectPage,
    handleAddPage,
    handleRenamePage,
    handleReorderPages,
    handleDeletePage,
    designDataReady,
    designFetching,
    refetchDesign,
    designAccessStatus,
    designAccessStatusLoading,
    designAccessStatusError,
    design,
    sourceMetadata,
    sourceLoader,
    sourceRevision,
    retrySources,
    dependencyStatusByRoot,
    leaseHydratedSource,
    leaseSources,
    awaitCommittedSources,
    onSourceDemandChange,
    overviewDataReady,
    designEditorCommandVersion,
    pendingNodeRewriteStateVersion,
    designAccessRole,
    canShareDesign,
    canEditDesign,
    canEditLiveScreens,
    publicVisualEdit,
    canCommentDesign,
    canRenderAuthenticatedShare,
    visualEditSnapshotPublicationState,
    liveCollaborationSaving,
    liveCollaborationEnabled,
    handleLiveCollaborationChange,
    canEditPublicLiveScreenUrl,
    reviewResult,
    reviewComments,
    reviewUnreadCount,
    reviewAgentQueueCount,
    sendReviewThreadToAgent,
    reviewSendingThreadId,
    setReviewSendingThreadId,
    canEditDesignRef,
    canPersistDesignSource,
    canPersistDesignSourceRef,
    rawServerFilesByIdRef,
    historyFilesRef,
    pendingLocalFileContentsRef,
    pendingLocalFileContentsRevision,
    setPendingLocalFileContentsRevision,
    markPendingLocalFileContent,
    clearPendingLocalFileContent,
    rollbackPendingLocalFileContent,
    updateFileMutation,
    renameScreenMutation,
    updateScreenSourceMutation,
    createFileMutation,
    createFileAsync,
    deleteFileMutation,
    updateDesignMutation,
    updateDesignAsync,
    applyTweaksAsync,
    duplicateDesignMutation,
    saveDesignAsTemplateMutation,
    exportHtmlMutation,
    exportZipMutation,
    goToMainComponentMutation,
    detachComponentInstanceMutation,
    migrateBoardObjectsMutation,
    migrateMutation,
    publishWaitlistPopoverOpen,
    setPublishWaitlistPopoverOpen,
    publishWaitlistPopoverView,
    setPublishWaitlistPopoverView,
    pendingLocalFileContentsSnapshot,
    reserveVisualEditSnapshot,
    scheduleVisualEditSnapshotPublication,
    handleComponentSourceJump,
    publishAuthoritativeClipboardMutation,
    startRetryGeneration,
    handleRetryGeneration,
    handleApplyReviewFeedback,
  };
}

export type EditorGenerationAndAccess = ReturnType<
  typeof useEditorGenerationAndAccess
>;
