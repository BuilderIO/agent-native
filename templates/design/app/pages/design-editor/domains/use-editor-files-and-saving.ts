import { appBasePath } from "@agent-native/core/client/api-path";
import {
  useActionQuery,
  callAction,
  tryCallActionKeepalive,
  readClientAppState,
} from "@agent-native/core/client/hooks";
import { clearEmbedAuthToken } from "@agent-native/core/client/host";
import { withShareLinkAttribution } from "@agent-native/core/client/sharing";
import { reportWriteFailure } from "@agent-native/core/client/write-failure";
import { normalizeDocumentTitle } from "@agent-native/core/shared";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import { isBoardFile } from "@shared/board-file";
import { type CodeLayerSource } from "@shared/code-layer";
import { readTokenStore, writeTokenStore } from "@shared/design-token-store";
import { assertDesignHtmlEditIntegrity } from "@shared/html-integrity";
import type { LayoutGrid } from "@shared/layout-grid";
import {
  designRepromptPendingStateKey,
  designRepromptProposalStateKey,
  isNodeRewriteProposal,
  isPendingDesignReprompt,
  type NodeRewriteProposal,
} from "@shared/node-rewrite";
import { normalizeDesignSourceType } from "@shared/source-mode";
import { sourceContentHash } from "@shared/source-workspace";
import type { VisualEditHandoffRecord } from "@shared/visual-edit-handoff";
import {
  useState,
  useEffect,
  useCallback,
  useRef,
  useMemo,
  type RefObject,
} from "react";
import { useNavigate } from "react-router";

import { type DocumentColorSourceFile } from "@/components/design/EditPanel";
import type { FrameGeometry } from "@/components/design/multi-screen/types";
import { useEditorPreferences } from "@/hooks/use-editor-preferences";
import { isHostedInProcess } from "@/host/design-host-channel";
import { recordSaveReplayOutcomes } from "@/lib/canvas-outcome-tracking";
import { openDesignPath } from "@/lib/design-editor-route";
import {
  acknowledgeDesignSaveOutboxEntry,
  createDesignSaveOutboxEntry,
  discardDesignSaveOutboxEntry,
  drainDesignSaveOutbox,
  journalDesignSaveOutboxEntry,
  listDesignSaveOutboxEntries,
  stuckDesignSaveOutboxEntries,
  withVerifiedBaseContent,
  type DesignSaveOutboxEntry,
} from "@/lib/design-save-outbox";
import {
  createOutboxRetryScheduler,
  MAX_DRAIN_FAILURE_RETRIES,
  OUTBOX_BUSY_RETRY_MS,
} from "@/lib/design-save-outbox-retry";
import {
  holdDesignSaveWriter,
  liveDesignSaveWriterSources,
  waitForDesignSaveWriterRelease,
} from "@/lib/design-save-outbox-writers";
import { createLatestReadGate } from "@/lib/latest-read-gate";
import {
  clearVisualEditBoardClaimSecret,
  readVisualEditBoardClaimSecret,
} from "@/lib/visual-edit-board-claim";

import type {
  LiveScreenSnapshot,
  PatchProofState,
  PostAuthDesignIntent,
  RuntimeLayerSnapshot,
} from "../command-types";
import { runPublishCanonicalContent } from "../commands/publish-canonical-content";
import { runClearVisualEditSnapshotPublications } from "../commands/publish-visual-edit-snapshot";
import {
  knownSaveContentForHash,
  runFileContentSaveKeepalive,
  runQueueFileContentSave,
  runSaveFileContent,
} from "../commands/save-file-content";
import { runSetLayoutGrid } from "../commands/set-layout-grid";
import {
  flushCommitsAfterPaint,
  flushCommitsOnInput,
} from "../commit-after-paint";
import {
  clearAcknowledgedDesignDataOperationsThroughRevision,
  rebaseDesignDataWithPendingOperations,
  type PendingDesignDataOperations,
} from "../data-operations";
import {
  deriveOverviewScreens,
  reuseUnchangedOverviewScreens,
  type OverviewScreen,
} from "../derive/overview-screens";
import {
  getCanvasFrameGeometry,
  getDesignDataRecord,
  getLayoutGrids,
  nextLocalhostScreenPosition,
  parseDesignDataJson,
} from "../design-data-geometry-utils";
import { designMetadataQueryKey } from "../design-query-key";
import { createEditorSaveOperationSource } from "../editor-session";
import {
  type FileContentSaveRequest,
  flushFileContentSavesOnBackground,
  flushPendingFileContentSavesOnCleanup,
  getDesignEditorShareUrl,
  resolveServerFiles,
  shouldRetirePendingLocalFileContent,
  shouldClearLatestUnloadSaveForOutboxEntry,
  shouldSendKeepalive,
} from "../editor-state";
import {
  resolveOverviewScreenSourceType,
  shouldClearReloadedVisualEditHandoff,
  shouldSuppressReloadedVisualEditHandoff,
} from "../pending-edits";
import {
  classifyDesignSaveFailure,
  designSaveErrorMessage,
  reportDesignSaveFailure,
} from "../save-failure";
import { SOURCE_HYDRATION_MAX_BYTES } from "../source-hydration";
import {
  designFileCodeLayerSource,
  forgetPreparedSourcesExcept,
  prepareCanonicalSourceContent,
} from "../source-publication";
import {
  buildById,
  reuseIdenticalList,
  type IdentityCache,
} from "../stable-file-identity";
import { mergeReplayedEdit } from "../three-way-merge";
import { shouldAskOnNewDesignArrival } from "../tool-state";
import type { DesignFile, DesignFileMetadata } from "../types";
import type { EditorCore } from "./use-editor-core";
import type { EditorGenerationAndAccess } from "./use-editor-generation-and-access";
import type { EditorHistory } from "./use-editor-history";
import { useTweaks } from "./use-tweaks";

function codeLayerSourceForDesignFile(args: {
  designData: Record<string, unknown>;
  designId: string | undefined;
  fileId: string;
  filename: string | undefined;
  kind?: "design-file" | "inline-html";
}): CodeLayerSource {
  const source = designFileCodeLayerSource(
    args.designId,
    args.fileId,
    args.filename,
    args.kind,
  );
  const screenMetadata = getDesignDataRecord(
    getDesignDataRecord(args.designData, "screenMetadata"),
    args.fileId,
  );
  const connectionId =
    typeof screenMetadata.connectionId === "string"
      ? screenMetadata.connectionId.trim()
      : "";
  return connectionId ? { ...source, connectionId } : source;
}

export function useEditorFilesAndSaving({
  editorCore,
  editorHistory,
  editorGenerationAndAccess,
  setFileOutOfDate,
  outOfDateMarksRef,
}: {
  editorCore: EditorCore;
  editorHistory: EditorHistory;
  editorGenerationAndAccess: EditorGenerationAndAccess;
  setFileOutOfDate: (fileId: string, outOfDate: boolean) => void;
  outOfDateMarksRef: RefObject<Map<string, number>>;
}) {
  const {
    t,
    id,
    session,
    isSignedIn,
    sessionResolved,
    location,
    initialSearchParams,
    searchParams,
    queryClient,
    shellMode,
    embedded,
    isVisualEditSurface,
    isLiveCanvasShareLink,
    readOnlyWidget,
    widgetEmbed,
    viewModeRef,
    pendingVisualEditHandoffPublicationRef,
    pendingVisualEditReloadedHandoffRef,
  } = editorCore;
  const {
    activeBreakpointWidthState,
    recordContentHistoryEntry,
    recordLocalContentHistoryEntry,
  } = editorHistory;
  const {
    setRetryablePrompt,
    design,
    sourceMetadata,
    sourceLoader,
    sourceRevision,
    dependencyStatusByRoot,
    leaseSources,
    pendingNodeRewriteStateVersion,
    canShareDesign,
    canEditDesign,
    publicVisualEdit,
    visualEditSnapshotPublicationState,
    canEditDesignRef,
    canPersistDesignSourceRef,
    rawServerFilesByIdRef,
    historyFilesRef,
    pendingLocalFileContentsRef,
    setPendingLocalFileContentsRevision,
    markPendingLocalFileContent,
    clearPendingLocalFileContent,
    rollbackPendingLocalFileContent,
    updateFileMutation: { mutateAsync: updateFile },
    updateDesignMutation,
    applyTweaksAsync,
    duplicateDesignMutation,
    migrateBoardObjectsMutation,
    designPages,
    currentPageId,
    pendingLocalFileContentsSnapshot,
    scheduleVisualEditSnapshotPublication,
  } = editorGenerationAndAccess;

  const designSaveActorScope = session?.userId ?? "anonymous";
  const expectedActorEmail = session?.email ?? null;
  const navigate = useNavigate();
  const postAuthIntent = useMemo<PostAuthDesignIntent | null>(() => {
    const value = searchParams.get("intent");
    return value === "save" || value === "share" ? value : null;
  }, [searchParams]);
  const locallyPinnedHeightIdsRef = useRef<Set<string>>(new Set());
  const [titleEditing, setTitleEditing] = useState(false);
  const [titleDraft, setTitleDraft] = useState("");
  const [optimisticFrameGeometryById, setOptimisticFrameGeometryById] =
    useState<Record<string, FrameGeometry>>({});
  const designSaveOperationSourceRef = useRef(
    createEditorSaveOperationSource(),
  );
  const pendingFrameGeometryOperationsForUnloadRef =
    useRef<PendingDesignDataOperations>({});
  const frameGeometryOperationsInFlightRef =
    useRef<PendingDesignDataOperations>({});
  const [showPrompt, setShowPrompt] = useState(false);
  const [showTweakPrompt, setShowTweakPrompt] = useState(false);
  const tweakPromptAnchorRef = useRef<HTMLElement | null>(null);
  // §6.4 — "show all breakpoints" toggle: when true (default) the overview
  // renders one linked read-write frame per breakpoint width next to each
  // screen (same document at each viewport width); hiding keeps the chips
  // usable while decluttering the board.
  const [breakpointFramesHidden, setBreakpointFramesHidden] = useState(false);
  const [, setPatchProof] = useState<PatchProofState | null>(null);
  const pendingFileSavesRef = useRef<Record<string, FileContentSaveRequest>>(
    {},
  );
  const fileSaveChainsRef = useRef<Record<string, Promise<void>>>({});
  const fileSaveOperationRevisionRef = useRef<Record<string, number>>({});
  const latestFileSaveForUnloadRef = useRef<
    Record<string, FileContentSaveRequest>
  >({});
  const fileSaveOutboxJournalPromisesRef = useRef(
    new WeakMap<FileContentSaveRequest, Promise<boolean>>(),
  );
  const fileSaveTimersRef = useRef<Record<string, number>>({});
  const postAuthSaveRef = useRef<string | null>(null);

  // A directory widget's session is read-only, so a refused save is expected
  // there and not a lost connection or a lost edit to warn about.
  const warnChangesWillRetry = useCallback(() => {
    if (readOnlyWidget) return;
    toast.add({
      color: "warning",
      title: t("visualEditor.changesSaveWhenReconnected"),
      id: "design-save-outbox-warning",
    });
  }, [readOnlyWidget, t]);

  const warnChangesDiscarded = useCallback(() => {
    if (readOnlyWidget) return;
    toast.add({
      type: "error",
      title: t("visualEditor.changesDiscarded"),
      id: "design-save-outbox-discarded",
    });
  }, [readOnlyWidget, t]);

  const reportSaveFailure = useCallback(
    (error: unknown) =>
      reportDesignSaveFailure(error, navigator.onLine, {
        warnChangesWillRetry,
        showConflict: () => {
          if (readOnlyWidget) return;
          toast.add({
            type: "error",
            title: t("designEditor.toasts.saveConflict"),
            id: "design-save-error",
          });
        },
        showError: (message) => {
          if (readOnlyWidget) return;
          toast.add({
            type: "error",
            title: message ?? t("common.genericError"),
            id: "design-save-error",
          });
        },
      }),
    [readOnlyWidget, t, warnChangesWillRetry],
  );

  const journalOutboxEntry = useCallback(
    async (entry: DesignSaveOutboxEntry) => {
      try {
        await journalDesignSaveOutboxEntry(entry);
        return true;
        // coercion-ok: IndexedDB journaling is optional; the network save remains authoritative.
      } catch {
        // IndexedDB can be unavailable in private/embedded contexts. The
        // network mutation still runs below, so this is not a disconnect and
        // must not show “save when reconnected” on every edit.
        return false;
      }
    },
    [],
  );

  const [unsavedChangeCount, setUnsavedChangeCount] = useState(0);
  const unsavedChangeCountRef = useRef(0);
  const refreshUnsavedChangeCountRef = useRef<() => Promise<void>>(
    async () => {},
  );
  const applyUnsavedChangeCount = useCallback((count: number) => {
    unsavedChangeCountRef.current = count;
    setUnsavedChangeCount(count);
  }, []);

  const acknowledgeOutboxEntry = useCallback(
    async (entry: DesignSaveOutboxEntry) => {
      try {
        await acknowledgeDesignSaveOutboxEntry(entry);
      } catch {
        // The server save already succeeded. A local outbox cleanup failure
        // is neither data loss nor a connectivity warning; operation ids make
        // a later replay idempotent.
        // coercion-ok: the server mutation already succeeded; cleanup is best effort.
      }
      // A settled save may have been the last stuck one, and the chip must not
      // outlive it until the next retry.
      if (unsavedChangeCountRef.current > 0) {
        void refreshUnsavedChangeCountRef.current();
      }
    },
    [],
  );

  const readLiveFileContent = useCallback(
    async (fileId: string) =>
      (
        await callAction<{ content: string }>(
          "read-source-file",
          { designId: id, fileId },
          { method: "GET" },
        )
      ).content,
    [id],
  );

  const [unsavedCountReads] = useState(createLatestReadGate);
  const refreshUnsavedChangeCount = useCallback(async () => {
    if (!id) return;
    const isLatestRead = unsavedCountReads.begin();
    try {
      const [entries, liveWriterSources] = await Promise.all([
        listDesignSaveOutboxEntries(id, designSaveActorScope),
        liveDesignSaveWriterSources(),
      ]);
      // A read that finishes after a newer one began holds an older outbox
      // than that read saw, and must not bring back a count it already cleared.
      if (!isLatestRead()) return;
      applyUnsavedChangeCount(
        stuckDesignSaveOutboxEntries(entries, {
          ownOperationSource: designSaveOperationSourceRef.current,
          liveWriterSources,
          sendingResourceIds: new Set([
            ...Object.keys(fileSaveChainsRef.current),
            ...Object.keys(pendingFileSavesRef.current),
          ]),
        }).length,
      );
    } catch {
      // coercion-ok: an unreadable outbox says nothing about what is stuck, so the chip keeps what it showed.
    }
  }, [applyUnsavedChangeCount, designSaveActorScope, id, unsavedCountReads]);
  useEffect(() => {
    refreshUnsavedChangeCountRef.current = refreshUnsavedChangeCount;
  }, [refreshUnsavedChangeCount]);

  const writerWaitControllerRef = useRef<AbortController | null>(null);
  const awaitedWriterSourcesRef = useRef(new Set<string>());
  // A copy left to another open tab has nothing to wake this one when that tab
  // closes, so this tab asks to be told: the writer's lock is granted to it then.
  const resumeWhenWriterCloses = useCallback((operationSource: string) => {
    const controller = writerWaitControllerRef.current;
    const awaited = awaitedWriterSourcesRef.current;
    if (!controller || awaited.has(operationSource)) return;
    const wait = waitForDesignSaveWriterRelease(
      operationSource,
      controller.signal,
    );
    if (!wait) return;
    awaited.add(operationSource);
    void wait.then(
      () => {
        awaited.delete(operationSource);
        void retryDesignSaveOutboxRef.current();
      },
      (error: unknown) => {
        awaited.delete(operationSource);
        if (!controller.signal.aborted) {
          console.warn(
            "Could not wait for a design save writer to close",
            error,
          );
        }
      },
    );
  }, []);

  const drainFailureCountRef = useRef(0);
  const retryDesignSaveOutboxRef = useRef<() => Promise<void>>(async () => {});
  const [outboxRetryScheduler] = useState(() =>
    createOutboxRetryScheduler(() => void retryDesignSaveOutboxRef.current()),
  );
  const scheduleOutboxRetry = outboxRetryScheduler.schedule;
  // A save that did not land leaves its journal entry for the replay to settle.
  // Every kind of save (file content, frame geometry, tweaks) reports that here,
  // so the replay clock starts and the indicator recounts instead of both
  // waiting for a page event.
  const noteSaveLeftQueued = useCallback(() => {
    scheduleOutboxRetry();
    void refreshUnsavedChangeCount();
  }, [refreshUnsavedChangeCount, scheduleOutboxRetry]);

  const retryDesignSaveOutbox = useCallback(async () => {
    if (!id) return;
    // Replaying an entry a live save is still sending would send it twice.
    if (
      Object.keys(fileSaveChainsRef.current).length > 0 ||
      Object.keys(pendingFileSavesRef.current).length > 0
    ) {
      scheduleOutboxRetry(OUTBOX_BUSY_RETRY_MS);
      return;
    }
    try {
      const result = await drainDesignSaveOutbox({
        designId: id,
        actorScope: designSaveActorScope,
        expectedActorEmail,
        merge: { readLiveFileContent, mergeContent: mergeReplayedEdit },
        ownOperationSource: designSaveOperationSourceRef.current,
      });
      recordSaveReplayOutcomes(result, id);
      if (
        result.rebased.some(({ entry }) => entry.actionName !== "apply-tweaks")
      ) {
        toast.add({
          type: "error",
          title: t("designEditor.toasts.saveConflict"),
          id: "design-save-conflict:outbox",
        });
      }
      if (
        result.rebased.some(({ entry }) => entry.actionName === "apply-tweaks")
      ) {
        toast.add({
          type: "error",
          title: t("designEditor.toasts.tweakConflict"),
          id: "design-tweak-conflict:outbox",
        });
      }
      for (const { entry } of result.rebased) {
        const content = entry.payload.content;
        if (typeof content === "string") {
          rollbackPendingLocalFileContent(entry.resourceId, content);
        }
      }
      // The server now holds the merge of this edit and the newer content, so
      // the editor drops its unmerged copy and reloads the merged file.
      for (const entry of result.merged) {
        const content = entry.payload.content;
        if (typeof content === "string") {
          rollbackPendingLocalFileContent(entry.resourceId, content);
        }
      }
      // The server took this save earlier and others have changed the file
      // since; nothing was lost, so the editor reloads without a warning.
      for (const entry of result.alreadyApplied) {
        const content = entry.payload.content;
        if (typeof content === "string") {
          rollbackPendingLocalFileContent(entry.resourceId, content);
        }
      }
      for (const entry of [
        ...result.saved,
        ...result.merged,
        ...result.alreadyApplied,
        ...result.rebased.map(({ entry }) => entry),
        ...result.dropped.map(({ entry }) => entry),
      ]) {
        if (
          entry.actionName === "update-design" &&
          entry.operationSource === designSaveOperationSourceRef.current
        ) {
          frameGeometryOperationsInFlightRef.current =
            clearAcknowledgedDesignDataOperationsThroughRevision(
              frameGeometryOperationsInFlightRef.current,
              entry.operationRevision,
            );
        }
        if (
          shouldClearLatestUnloadSaveForOutboxEntry(
            latestFileSaveForUnloadRef.current[entry.resourceId],
            entry,
          )
        ) {
          delete latestFileSaveForUnloadRef.current[entry.resourceId];
        }
      }
      if (
        result.saved.length > 0 ||
        result.merged.length > 0 ||
        result.alreadyApplied.length > 0 ||
        result.rebased.length > 0
      ) {
        void queryClient.invalidateQueries({
          queryKey: ["action", "get-design"],
        });
      }
      if (result.failed.length > 0 && navigator.onLine === false) {
        warnChangesWillRetry();
      }
      if (result.dropped.length > 0) {
        warnChangesDiscarded();
      }
      drainFailureCountRef.current = 0;
      // Recounted from the outbox, not taken from this drain: a save may have
      // settled an entry after the drain looked at it.
      await refreshUnsavedChangeCount();
      for (const { operationSource } of result.deferred) {
        resumeWhenWriterCloses(operationSource);
      }
      if (result.failed.length > 0) scheduleOutboxRetry();
      else outboxRetryScheduler.resetBackoff();
    } catch (error) {
      if (classifyDesignSaveFailure(error, navigator.onLine) === "offline") {
        warnChangesWillRetry();
      }
      // The drain threw before settling any entry (browser storage or lock
      // trouble). A few retries cover a passing fault; blocked storage then
      // waits for the next page event instead of retrying forever.
      if (drainFailureCountRef.current < MAX_DRAIN_FAILURE_RETRIES) {
        drainFailureCountRef.current += 1;
        scheduleOutboxRetry();
      }
    }
  }, [
    designSaveActorScope,
    id,
    outboxRetryScheduler,
    refreshUnsavedChangeCount,
    resumeWhenWriterCloses,
    readLiveFileContent,
    expectedActorEmail,
    rollbackPendingLocalFileContent,
    queryClient,
    scheduleOutboxRetry,
    t,
    warnChangesWillRetry,
    warnChangesDiscarded,
  ]);

  useEffect(() => {
    retryDesignSaveOutboxRef.current = retryDesignSaveOutbox;
  }, [retryDesignSaveOutbox]);

  const retryUnsavedChanges = useCallback(() => {
    outboxRetryScheduler.cancel();
    void retryDesignSaveOutbox();
  }, [outboxRetryScheduler, retryDesignSaveOutbox]);

  useEffect(() => {
    const handleRetryOpportunity = () => void retryDesignSaveOutbox();
    void retryDesignSaveOutbox();
    window.addEventListener("online", handleRetryOpportunity);
    window.addEventListener("pageshow", handleRetryOpportunity);
    return () => {
      window.removeEventListener("online", handleRetryOpportunity);
      window.removeEventListener("pageshow", handleRetryOpportunity);
    };
  }, [retryDesignSaveOutbox, sessionResolved]);

  // A save that finishes after the editor closed must not restart the clock.
  useEffect(() => {
    outboxRetryScheduler.activate();
    return outboxRetryScheduler.dispose;
  }, [outboxRetryScheduler]);

  // Other tabs leave this editor's unsent saves to it while it stays open, and
  // stop waiting on other tabs' writers when this editor closes.
  useEffect(() => {
    const controller = new AbortController();
    writerWaitControllerRef.current = controller;
    const releaseWriter = holdDesignSaveWriter(
      designSaveOperationSourceRef.current,
    );
    return () => {
      controller.abort();
      writerWaitControllerRef.current = null;
      awaitedWriterSourcesRef.current.clear();
      releaseWriter();
    };
  }, []);

  const createFileSaveOutboxEntry = useCallback(
    (pending: FileContentSaveRequest) => {
      const designId = pending.saveScope?.designId ?? id;
      if (!designId || shellMode) return null;
      const entry = createDesignSaveOutboxEntry({
        designId,
        actorScope: pending.saveScope?.actorScope ?? designSaveActorScope,
        actionName: "update-file",
        resourceId: pending.id,
        operationSource: pending.operationSource,
        operationRevision: pending.operationRevision,
        payload: {
          id: pending.id,
          content: pending.content,
          expectedActorEmail: pending.saveScope?.actorEmail,
          syncCollab: pending.syncCollab,
          operationSource: pending.operationSource,
          operationRevision: pending.operationRevision,
          expectedVersionHash:
            pending.unloadExpectedVersionHash ?? pending.expectedVersionHash,
          ...(pending.identityMigrationSourceContent !== undefined
            ? { identityOnly: true }
            : {}),
        },
      });
      const expectedVersionHash = entry.payload.expectedVersionHash;
      return withVerifiedBaseContent(
        entry,
        (typeof expectedVersionHash === "string"
          ? knownSaveContentForHash(pending.id, expectedVersionHash)
          : undefined) ??
          pendingLocalFileContentsRef.current.get(pending.id)?.baseContent,
      );
    },
    [designSaveActorScope, id, pendingLocalFileContentsRef, shellMode],
  );

  const cancelQueuedFileContentSave = useCallback(
    (fileId: string) => {
      const queued = pendingFileSavesRef.current[fileId];
      const timer = fileSaveTimersRef.current[fileId];
      if (timer) {
        window.clearTimeout(timer);
        delete fileSaveTimersRef.current[fileId];
      }
      const latest = latestFileSaveForUnloadRef.current[fileId];
      delete pendingFileSavesRef.current[fileId];
      delete latestFileSaveForUnloadRef.current[fileId];
      const pending = queued ?? latest;
      const entry = pending ? createFileSaveOutboxEntry(pending) : null;
      if (entry) {
        void discardDesignSaveOutboxEntry(entry).catch(() => {});
      }
      return pending;
    },
    [createFileSaveOutboxEntry, warnChangesWillRetry],
  );

  const saveFileContent = useCallback(
    async (
      pending: FileContentSaveRequest,
      outboxJournalPromise?: Promise<boolean>,
      onPersistedContent?: (acceptedContent: string) => void,
    ) => {
      // A frame marked while this save was in flight is newer than what it wrote.
      const marksAtStart = outOfDateMarksRef.current.get(pending.id);
      const completion = await runSaveFileContent(
        {
          acknowledgeOutboxEntry,
          canEditDesignRef,
          createFileSaveOutboxEntry,
          designId: id,
          fileSaveChainsRef,
          fileSaveOutboxJournalPromisesRef,
          journalOutboxEntry,
          latestFileSaveForUnloadRef,
          rollbackPendingLocalFileContent,
          markPendingLocalFileContent,
          getPendingBaseContent: (fileId) =>
            pendingLocalFileContentsRef.current.get(fileId)?.baseContent,
          readLiveFileContent: id ? readLiveFileContent : undefined,
          onPersistedFileVersion: (fileId, file) => {
            sourceLoader?.prime(fileId, file);
            // Our own write must not read as someone else's newer frame.
            const local = pendingLocalFileContentsRef.current.get(fileId);
            if (local && local.content !== file.content) {
              pendingLocalFileContentsRef.current.set(fileId, {
                ...local,
                baseContent: file.content,
                baseUpdatedAt: file.updatedAt,
              });
            }
            if (outOfDateMarksRef.current.get(fileId) === marksAtStart) {
              setFileOutOfDate(fileId, false);
            }
          },
          queryClient,
          setPatchProof,
          t,
          updateFileMutation: { mutateAsync: updateFile },
          warnChangesWillRetry,
        },
        pending,
        outboxJournalPromise,
        onPersistedContent,
      );
      if (completion === "retryable" || completion === "failed") {
        noteSaveLeftQueued();
      }
      return completion;
    },
    [
      acknowledgeOutboxEntry,
      createFileSaveOutboxEntry,
      id,
      journalOutboxEntry,
      noteSaveLeftQueued,
      readLiveFileContent,
      rollbackPendingLocalFileContent,
      markPendingLocalFileContent,
      queryClient,
      sourceLoader,
      t,
      updateFile,
      warnChangesWillRetry,
      outOfDateMarksRef,
      setFileOutOfDate,
    ],
  );

  const queueFileContentSave = useCallback(
    (
      fileId: string,
      content: string,
      options: {
        expectedVersionHash: string;
        syncCollab?: boolean;
        immediate?: boolean;
        identityMigrationSourceContent?: string;
        deferCollabReconcile?: boolean;
        onPersistedContent?: (acceptedContent: string) => void;
      },
    ) => {
      return runQueueFileContentSave(
        {
          canEditDesignRef,
          createFileSaveOutboxEntry,
          fileSaveOperationRevisionRef,
          fileSaveOutboxJournalPromisesRef,
          fileSaveTimersRef,
          journalOutboxEntry,
          latestFileSaveForUnloadRef,
          markPendingLocalFileContent,
          operationSource: designSaveOperationSourceRef.current,
          saveScope: id
            ? {
                designId: id,
                actorScope: designSaveActorScope,
                actorEmail: expectedActorEmail,
              }
            : undefined,
          pendingFileSavesRef,
          saveFileContent,
          setTimer: (callback, delayMs) => window.setTimeout(callback, delayMs),
          clearTimer: (timerId) => window.clearTimeout(timerId),
        },
        fileId,
        content,
        options,
      );
    },
    [
      createFileSaveOutboxEntry,
      id,
      designSaveActorScope,
      expectedActorEmail,
      journalOutboxEntry,
      markPendingLocalFileContent,
      saveFileContent,
    ],
  );

  const cancelIdentityMigration = useCallback(
    (fileId: string) => {
      const pending = pendingLocalFileContentsRef.current.get(fileId);
      if (pending?.identityMigrationSourceContent === undefined) return;
      const queued = pendingFileSavesRef.current[fileId];
      const latest = latestFileSaveForUnloadRef.current[fileId];
      if (queued?.identityMigrationSourceContent !== undefined) {
        const timer = fileSaveTimersRef.current[fileId];
        if (timer) window.clearTimeout(timer);
        delete fileSaveTimersRef.current[fileId];
        delete pendingFileSavesRef.current[fileId];
      }
      if (latest?.identityMigrationSourceContent !== undefined) {
        delete latestFileSaveForUnloadRef.current[fileId];
        const entry = createFileSaveOutboxEntry(latest);
        if (entry) void discardDesignSaveOutboxEntry(entry).catch(() => {});
      }
      clearPendingLocalFileContent(fileId, pending.content);
    },
    [clearPendingLocalFileContent, createFileSaveOutboxEntry],
  );

  const publishCanonicalContent = useCallback(
    (
      fileId: string,
      sourceContent: string,
      fileType: string = "html",
    ): string =>
      runPublishCanonicalContent(
        {
          canEditDesignRef,
          canPersistDesignSourceRef,
          pendingLocalFileContentsRef,
          cancelIdentityMigration,
          queueFileContentSave,
        },
        fileId,
        sourceContent,
        fileType,
      ),
    [cancelIdentityMigration, queueFileContentSave],
  );

  const flushPendingFileContentSavesForBackground = useCallback(async () => {
    if (!canEditDesignRef.current) return;
    const flushed = flushFileContentSavesOnBackground(
      pendingFileSavesRef.current,
      latestFileSaveForUnloadRef.current,
      Object.values(fileSaveTimersRef.current),
      saveFileContent,
      window.clearTimeout,
    );
    fileSaveTimersRef.current = {};
    pendingFileSavesRef.current = {};
    await flushed;
    await Promise.all(Object.values(fileSaveChainsRef.current));
  }, [saveFileContent]);

  const sendFileContentSaveKeepalive = useCallback(
    (pending: FileContentSaveRequest) => {
      const collabLive = pending.syncCollab === false;
      if (!shouldSendKeepalive(true, collabLive)) return;
      runFileContentSaveKeepalive(
        {
          acknowledgeOutboxEntry,
          createFileSaveOutboxEntry,
          journalOutboxEntry,
          latestFileSaveForUnloadRef,
          outboxJournalPromise:
            fileSaveOutboxJournalPromisesRef.current.get(pending),
          sendKeepalive: (payload) =>
            tryCallActionKeepalive("update-file", payload as any),
        },
        pending,
      );
    },
    [acknowledgeOutboxEntry, createFileSaveOutboxEntry, journalOutboxEntry],
  );

  useEffect(() => flushCommitsOnInput(window), []);
  useEffect(() => {
    const sendPendingKeepaliveSaves = () => {
      if (!canEditDesignRef.current) return;
      for (const pending of Object.values(pendingFileSavesRef.current)) {
        latestFileSaveForUnloadRef.current[pending.id] = pending;
      }
      Object.values(latestFileSaveForUnloadRef.current).forEach(
        sendFileContentSaveKeepalive,
      );
    };
    const handlePageHide = () => {
      flushCommitsAfterPaint();
      sendPendingKeepaliveSaves();
    };
    window.addEventListener("pagehide", handlePageHide);
    return () => {
      window.removeEventListener("pagehide", handlePageHide);
      flushPendingFileContentSavesOnCleanup(
        pendingFileSavesRef.current,
        Object.values(fileSaveTimersRef.current),
        saveFileContent,
        window.clearTimeout,
      );
      fileSaveTimersRef.current = {};
      pendingFileSavesRef.current = {};
    };
  }, [saveFileContent, sendFileContentSaveKeepalive]);

  const {
    cssVarValues,
    flushPendingTweakSave,
    settlePendingTweakSaves,
    resetTweakSelectionsToSourceBaseline,
    handleTweakChange,
    setTweakSelections,
    tweakSelections,
    tweaks,
    pendingTweakChanges,
    persistedTweakSelectionsRevision,
    tweakMutationsEnabled,
  } = useTweaks({
    acknowledgeOutboxEntry,
    applyTweaksAsync,
    canEditDesign,
    canEditDesignRef,
    design,
    designSaveActorScope,
    designSaveOperationSourceRef,
    id,
    noteSaveLeftQueued,
    queryClient,
    t,
    warnChangesWillRetry,
  });
  const {
    preferences: editorPreferences,
    setPreferences: setEditorPreferences,
  } = useEditorPreferences();

  useEffect(() => {
    if (!id || !design || !isSignedIn || !postAuthIntent) return;

    const shouldDuplicate =
      postAuthIntent === "share" ? !canShareDesign : !canEditDesign;
    if (!shouldDuplicate) return;

    const key = `${postAuthIntent}:${id}`;
    if (postAuthSaveRef.current === key) return;
    postAuthSaveRef.current = key;

    const nextSearch = postAuthIntent === "share" ? "?intent=share" : "";
    const copyIntoAccount = () =>
      duplicateDesignMutation
        .mutateAsync({ id, title: design.title })
        .then((result: unknown) => {
          const copiedId = (result as { id?: unknown } | null)?.id;
          if (typeof copiedId !== "string" || !copiedId) {
            throw new Error("Missing copied design id");
          }
          clearEmbedAuthToken();
          openDesignPath(navigate, `/design/${copiedId}${nextSearch}`, {
            replace: true,
          });
        })
        .catch((error) => {
          postAuthSaveRef.current = null;
          reportWriteFailure(error, {
            label: t("designEditor.toasts.saveCopyError"),
          });
        });

    // A board this tab built signed out moves into the account instead of
    // being copied. Any other board, or a refused claim, falls back to a copy.
    const storedClaim = readVisualEditBoardClaimSecret(id);
    if (storedClaim.status !== "found") {
      void copyIntoAccount();
      return;
    }
    callAction("claim-visual-edit-board", {
      designId: id,
      claimSecret: storedClaim.secret,
    })
      .then(() => {
        clearVisualEditBoardClaimSecret(id);
        // The board's capability is no longer this tab's identity; a full
        // load reads the design again with the new owner's access.
        clearEmbedAuthToken();
        window.location.replace(
          `${appBasePath()}/design/${encodeURIComponent(id)}${nextSearch}`,
        );
      })
      .catch((error: unknown) => {
        if ((error as { status?: unknown } | null)?.status === 403) {
          clearVisualEditBoardClaimSecret(id);
          void copyIntoAccount();
          return;
        }
        postAuthSaveRef.current = null;
        reportWriteFailure(error, {
          label: t("designEditor.toasts.claimBoardError"),
        });
      });
  }, [
    canEditDesign,
    canShareDesign,
    design,
    duplicateDesignMutation,
    id,
    isSignedIn,
    navigate,
    postAuthIntent,
    t,
  ]);

  const handlePromptOpenChange = useCallback(
    (open: boolean) => {
      if (open && !canEditDesign) return;
      setShowPrompt(open);
    },
    [canEditDesign],
  );

  const handleTweakPromptOpenChange = useCallback(
    (open: boolean) => {
      if (open && !canEditDesign) return;
      setShowTweakPrompt(open);
      if (!open) {
        tweakPromptAnchorRef.current = null;
      }
    },
    [canEditDesign],
  );

  const handleRequestTweaks = useCallback(
    (anchor: HTMLElement) => {
      if (!canEditDesign) return;
      tweakPromptAnchorRef.current = anchor;
      setShowTweakPrompt(true);
    },
    [canEditDesign],
  );

  useEffect(() => {
    // The page title belongs to an in-process host, not the editor.
    if (!design?.title || isHostedInProcess()) return;
    const nextTitle = `${normalizeDocumentTitle(design.title, "Untitled design")} — Design`;
    const previousTitle = document.title;
    document.title = nextTitle;
    return () => {
      if (document.title === nextTitle) {
        document.title = previousTitle;
      }
    };
  }, [design?.title]);

  const commitTitleEdit = useCallback(() => {
    setTitleEditing(false);
    if (!id || !canEditDesign) return;
    const next = titleDraft.trim();
    if (!next || next === design?.title) return;

    const designQueryKey = designMetadataQueryKey(id);
    const previousDesign = queryClient.getQueryData(designQueryKey);
    const previousListDesignsQueries = queryClient.getQueriesData({
      queryKey: ["action", "list-designs"],
    });
    queryClient.setQueryData(
      designMetadataQueryKey(id),
      (old: Record<string, unknown> | undefined) => {
        if (!old || typeof old !== "object") return old;
        return { ...old, title: next };
      },
    );
    queryClient.setQueriesData(
      { queryKey: ["action", "list-designs"] },
      (old: Record<string, unknown> | undefined) => {
        if (!old) return old;
        return {
          ...old,
          designs: (Array.isArray(old.designs) ? old.designs : []).map(
            (d: { id: string }) => (d.id === id ? { ...d, title: next } : d),
          ),
        };
      },
    );

    updateDesignMutation.mutate({ id, title: next } as any, {
      onError: (error) => {
        reportWriteFailure(error);
        queryClient.setQueryData(designQueryKey, previousDesign);
        for (const [queryKey, data] of previousListDesignsQueries) {
          queryClient.setQueryData(queryKey, data);
        }
        void queryClient.invalidateQueries({
          queryKey: ["action", "get-design"],
        });
        void queryClient.invalidateQueries({
          queryKey: ["action", "list-designs"],
        });
      },
    });
  }, [
    canEditDesign,
    design?.title,
    id,
    queryClient,
    titleDraft,
    updateDesignMutation,
  ]);

  const handleTitleInputKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.nativeEvent.isComposing || e.keyCode === 229) return;
      if (e.key === "Enter") {
        e.preventDefault();
        commitTitleEdit();
      } else if (e.key === "Escape") {
        e.preventDefault();
        setTitleEditing(false);
      }
    },
    [commitTitleEdit],
  );

  const serverFiles = resolveServerFiles(design);
  const designDataJson = useMemo(
    () =>
      rebaseDesignDataWithPendingOperations(
        parseDesignDataJson(design?.data),
        frameGeometryOperationsInFlightRef.current,
      ),
    [design?.data],
  );
  rawServerFilesByIdRef.current = new Map(
    serverFiles.map((file) => [file.id, file]),
  );
  useEffect(() => {
    forgetPreparedSourcesExcept(
      new Set(
        (shellMode ? serverFiles : sourceMetadata).map((file) => file.id),
      ),
    );
  }, [serverFiles, shellMode, sourceMetadata]);
  useEffect(() => {
    if (pendingLocalFileContentsRef.current.size === 0) return;
    let changed = false;
    for (const file of serverFiles) {
      const pending = pendingLocalFileContentsRef.current.get(file.id);
      if (!shouldRetirePendingLocalFileContent(pending, file)) continue;
      pendingLocalFileContentsRef.current.delete(file.id);
      changed = true;
    }
    if (changed) {
      setPendingLocalFileContentsRevision((revision) => revision + 1);
    }
  }, [serverFiles, shellMode, sourceMetadata]);
  const preparedFilesCacheRef = useRef<IdentityCache<DesignFile>>(new Map());
  const preparedFilesRef = useRef<DesignFile[] | undefined>(undefined);
  const files = useMemo(() => {
    const sourceContentOf = (file: DesignFile) => {
      const pending = pendingLocalFileContentsSnapshot.get(file.id);
      return (
        (pending?.deferCollabReconcile ? undefined : pending?.content) ??
        file.content
      );
    };
    const next = reuseIdenticalList(
      preparedFilesRef.current,
      buildById(
        preparedFilesCacheRef.current,
        serverFiles,
        (file) => [file, sourceContentOf(file), designDataJson, id],
        (file) => {
          const prepared = prepareCanonicalSourceContent(
            sourceContentOf(file),
            {
              fileId: file.id,
              fileType: file.fileType,
              source: codeLayerSourceForDesignFile({
                designData: designDataJson,
                designId: id,
                fileId: file.id,
                filename: file.filename,
              }),
            },
          );
          return prepared.content === file.content
            ? file
            : { ...file, content: prepared.content };
        },
      ),
    );
    preparedFilesRef.current = next;
    return next;
  }, [designDataJson, id, pendingLocalFileContentsSnapshot, serverFiles]);
  const getComponentExpectedFiles = useCallback(async () => {
    const hashes = (list: readonly (typeof files)[number][]) =>
      list
        .filter((file) => file.fileType === "html")
        .map((file) => ({
          fileId: file.id,
          versionHash: sourceContentHash(file.content),
        }));
    if (shellMode) return hashes(files);
    const htmlFiles = sourceMetadata.filter((file) => file.fileType === "html");
    const estimatedBytes = htmlFiles.reduce(
      (total, file) => total + (file.contentBytes ?? 0),
      0,
    );
    if (estimatedBytes > SOURCE_HYDRATION_MAX_BYTES)
      throw new Error(t("common.linkedSourceSizeLimit"));
    const ids = htmlFiles.map((file) => file.id);
    const release = await leaseSources(ids).catch((error: unknown) => {
      throw Object.assign(new Error(t("designEditor.sourceLoadFailed")), {
        cause: error,
      });
    });
    try {
      const current = historyFilesRef.current.filter((file) =>
        ids.includes(file.id),
      );
      if (current.length !== ids.length)
        throw new Error(t("common.genericError"));
      return hashes(current);
    } finally {
      release();
    }
  }, [files, historyFilesRef, leaseSources, shellMode, sourceMetadata, t]);
  historyFilesRef.current = files;

  const codeLayerSourceForScreen = useCallback(
    (
      screenId: string,
      kind: "design-file" | "inline-html" = "design-file",
    ): CodeLayerSource =>
      codeLayerSourceForDesignFile({
        designData: designDataJson,
        designId: id,
        fileId: screenId,
        filename: files.find((file) => file.id === screenId)?.filename,
        kind,
      }),
    [designDataJson, files, id],
  );
  const [pendingNodeRewriteProposals, setPendingNodeRewriteProposals] =
    useState<NodeRewriteProposal[]>([]);
  const proposalFileIdsKey = (shellMode ? files : sourceMetadata)
    .map((file) => file.id)
    .join("\u0000");
  const proposalFileIds = useMemo(
    () => (proposalFileIdsKey ? proposalFileIdsKey.split("\u0000") : []),
    [proposalFileIdsKey],
  );
  useEffect(() => {
    if (!id || proposalFileIds.length === 0) {
      setPendingNodeRewriteProposals([]);
      return;
    }
    let cancelled = false;
    void Promise.all(
      proposalFileIds.map(async (fileId) => {
        // coercion-ok: missing pending state means there is no active reprompt.
        const pending = await readClientAppState(
          designRepromptPendingStateKey(id, fileId),
        ).catch(() => null); // coercion-ok: missing pending state means no active reprompt.
        if (!isPendingDesignReprompt(pending)) return null;
        // coercion-ok: missing proposal state means the reprompt has no result.
        const current = await readClientAppState(
          designRepromptProposalStateKey(id, fileId, pending.repromptId),
        ).catch(() => null); // coercion-ok: missing state means the reprompt has no result.
        if (isNodeRewriteProposal(current)) return current;
        if (!pending.priorProposalId || !pending.priorRepromptId) return null;
        // coercion-ok: missing prior state means there is no earlier proposal.
        const prior = await readClientAppState(
          designRepromptProposalStateKey(id, fileId, pending.priorRepromptId),
        ).catch(() => null); // coercion-ok: missing state means no earlier proposal.
        return isNodeRewriteProposal(prior) &&
          prior.proposalId === pending.priorProposalId
          ? prior
          : null;
      }),
    ).then((values) => {
      if (cancelled) return;
      setPendingNodeRewriteProposals(
        values
          .filter(isNodeRewriteProposal)
          .filter(
            (proposal) =>
              proposal.designId === id &&
              proposalFileIds.includes(proposal.fileId),
          )
          .sort((left, right) => right.createdAt.localeCompare(left.createdAt)),
      );
    });
    return () => {
      cancelled = true;
    };
  }, [pendingNodeRewriteStateVersion, id, proposalFileIds]);
  const pendingNodeRewriteByFile = useMemo(
    () =>
      new Map(
        pendingNodeRewriteProposals.map((proposal) => [
          proposal.fileId,
          proposal,
        ]),
      ),
    [pendingNodeRewriteProposals],
  );
  const pendingNodeRewriteScreenIds = useMemo(
    () => new Set(pendingNodeRewriteByFile.keys()),
    [pendingNodeRewriteByFile],
  );
  const documentColorFiles = useMemo<DocumentColorSourceFile[]>(
    () => files.map((file) => ({ id: file.id, content: file.content })),
    [files],
  );
  const [liveScreenSnapshotsById, setLiveScreenSnapshotsById] = useState<
    Record<string, LiveScreenSnapshot>
  >({});
  const scheduleVisualEditSnapshotRef = useRef(
    (_screenId: string, _html: string, _reservationToken?: string) => {},
  );
  const [runtimeLayerSnapshotsById, setRuntimeLayerSnapshotsById] = useState<
    Record<string, RuntimeLayerSnapshot>
  >({});
  const [screenRootComputedStylesById, setScreenRootComputedStylesById] =
    useState<Record<string, Record<string, string>>>({});
  const screenRootComputedStylesByIdRef = useRef(screenRootComputedStylesById);
  screenRootComputedStylesByIdRef.current = screenRootComputedStylesById;
  const screenRootStyleCallbacksRef = useRef<
    Map<string, (styles: Record<string, string>) => void>
  >(new Map());
  const runtimeLayerSnapshotsByIdRef = useRef<
    Record<string, RuntimeLayerSnapshot>
  >({});
  useEffect(() => {
    runtimeLayerSnapshotsByIdRef.current = runtimeLayerSnapshotsById;
  }, [runtimeLayerSnapshotsById]);
  useEffect(() => {
    const liveFileIds = new Set(
      (shellMode ? serverFiles : sourceMetadata).map((file) => file.id),
    );
    setLiveScreenSnapshotsById((current) => {
      let changed = false;
      const next: Record<string, LiveScreenSnapshot> = {};
      Object.entries(current).forEach(([fileId, snapshot]) => {
        if (!liveFileIds.has(fileId)) {
          changed = true;
          return;
        }
        next[fileId] = snapshot;
      });
      return changed ? next : current;
    });
    setRuntimeLayerSnapshotsById((current) => {
      let changed = false;
      const next: Record<string, RuntimeLayerSnapshot> = {};
      Object.entries(current).forEach(([fileId, snapshot]) => {
        if (!liveFileIds.has(fileId)) {
          changed = true;
          return;
        }
        next[fileId] = snapshot;
      });
      return changed ? next : current;
    });
    setScreenRootComputedStylesById((current) => {
      let changed = false;
      const next: Record<string, Record<string, string>> = {};
      Object.entries(current).forEach(([fileId, styles]) => {
        const breakpointMarker = fileId.lastIndexOf("::bp-");
        const screenId =
          breakpointMarker < 0 ? fileId : fileId.slice(0, breakpointMarker);
        if (!liveFileIds.has(screenId)) {
          changed = true;
          return;
        }
        next[fileId] = styles;
      });
      return changed ? next : current;
    });
    for (const key of screenRootStyleCallbacksRef.current.keys()) {
      const breakpointMarker = key.lastIndexOf("::bp-");
      const screenId =
        breakpointMarker < 0 ? key : key.slice(0, breakpointMarker);
      if (!liveFileIds.has(screenId)) {
        screenRootStyleCallbacksRef.current.delete(key);
      }
    }
  }, [serverFiles, shellMode, sourceMetadata]);
  const designSourceType = useMemo(
    () =>
      normalizeDesignSourceType(designDataJson.sourceType as unknown) ??
      normalizeDesignSourceType(designDataJson.sourceMode as unknown) ??
      "inline",
    [designDataJson.sourceMode, designDataJson.sourceType],
  );
  const designSourceTypeRef = useRef(designSourceType);
  designSourceTypeRef.current = designSourceType;

  const layoutGrids = useMemo(
    () => getLayoutGrids(designDataJson),
    [designDataJson],
  );

  const designDataJsonRef = useRef(designDataJson);
  const handleLayoutGridChange = useCallback(
    (frameId: string, next: Partial<LayoutGrid> | null) =>
      runSetLayoutGrid(
        {
          id,
          canEditDesign: canEditDesignRef.current,
          designDataJsonRef,
          queryClient,
          updateDesignMutation,
        },
        frameId,
        next,
      ),
    [id, queryClient, updateDesignMutation],
  );
  const handleLayoutGridChangeRef = useRef(handleLayoutGridChange);
  const handleToggleLayoutGrids = useCallback(() => {
    const frameIds = Object.keys(layoutGrids);
    if (frameIds.length === 0) return;
    const anyVisible = frameIds.some(
      (frameId) => layoutGrids[frameId]!.visible,
    );
    for (const frameId of frameIds) {
      handleLayoutGridChangeRef.current?.(frameId, {
        ...layoutGrids[frameId]!,
        visible: !anyVisible,
      });
    }
  }, [layoutGrids]);
  handleLayoutGridChangeRef.current = handleLayoutGridChange;
  useEffect(() => {
    designDataJsonRef.current = rebaseDesignDataWithPendingOperations(
      designDataJson,
      pendingFrameGeometryOperationsForUnloadRef.current,
    );
  }, [designDataJson]);
  const canvasFrameGeometryById = useMemo(
    () => getCanvasFrameGeometry(designDataJson),
    [designDataJson],
  );
  const displayedCanvasFrameGeometryById = useMemo(() => {
    if (Object.keys(optimisticFrameGeometryById).length === 0) {
      return canvasFrameGeometryById;
    }
    const next = { ...canvasFrameGeometryById };
    for (const [screenId, geometry] of Object.entries(
      optimisticFrameGeometryById,
    )) {
      const persisted = canvasFrameGeometryById[screenId];
      const persistedGeometryIsComplete =
        persisted &&
        typeof persisted.x === "number" &&
        typeof persisted.y === "number" &&
        typeof persisted.width === "number" &&
        typeof persisted.height === "number";
      if (!persistedGeometryIsComplete) next[screenId] = geometry;
    }
    return next;
  }, [canvasFrameGeometryById, optimisticFrameGeometryById]);
  useEffect(() => {
    setOptimisticFrameGeometryById((current) => {
      let changed = false;
      const next: Record<string, FrameGeometry> = {};
      for (const [screenId, geometry] of Object.entries(current)) {
        const persisted = canvasFrameGeometryById[screenId];
        const persistedGeometryIsComplete =
          persisted &&
          typeof persisted.x === "number" &&
          typeof persisted.y === "number" &&
          typeof persisted.width === "number" &&
          typeof persisted.height === "number";
        if (persistedGeometryIsComplete) {
          changed = true;
        } else {
          next[screenId] = geometry;
        }
      }
      return changed ? next : current;
    });
  }, [canvasFrameGeometryById]);
  const liveFrameGeometryRef = useRef(canvasFrameGeometryById);
  useEffect(() => {
    liveFrameGeometryRef.current = canvasFrameGeometryById;
  }, [canvasFrameGeometryById]);

  const boardFileId = useMemo(() => {
    const pageBoard = files.find((file) => isBoardFile(file.filename));
    if (pageBoard) return pageBoard.id;
    const raw = (designDataJson as Record<string, unknown>).boardFileId;
    return typeof raw === "string" && raw.length > 0 && designPages.length < 2
      ? raw
      : undefined;
  }, [designDataJson, designPages.length, files]);
  const boardFileIdRef = useRef(boardFileId);
  boardFileIdRef.current = boardFileId;

  const migrateBoardTriggeredRef = useRef<string | null>(null);
  useEffect(() => {
    // A widget write grant covers only the design's own saves, never this migration.
    if (!id || !canEditDesign || shellMode || widgetEmbed) return;
    if (boardFileId) return;
    const triggerKey = `${id}:${currentPageId ?? ""}`;
    if (migrateBoardTriggeredRef.current === triggerKey) return;
    migrateBoardTriggeredRef.current = triggerKey;
    migrateBoardObjectsMutation.mutate(
      {
        designId: id,
        ...(currentPageId ? { pageId: currentPageId } : {}),
      },
      {
        onSuccess: () => {
          void queryClient.invalidateQueries({
            queryKey: designMetadataQueryKey(id),
          });
        },
      },
    );
  }, [
    boardFileId,
    canEditDesign,
    currentPageId,
    id,
    migrateBoardObjectsMutation,
    queryClient,
    widgetEmbed,
  ]);

  const openGenerateInAgent = useCallback(() => {
    setRetryablePrompt(null);
    window.dispatchEvent(new Event("agent-panel:open"));
  }, []);

  const arrivedFromNewDesign = initialSearchParams.get("new") === "1";
  const newDesignAskedRef = useRef(false);
  useEffect(() => {
    if (
      !shouldAskOnNewDesignArrival({
        arrivedFromNewDesign,
        alreadyAsked: newDesignAskedRef.current,
        canEditDesign,
        embedded,
        shellMode,
      })
    )
      return;
    newDesignAskedRef.current = true;
    openGenerateInAgent();
    const next = new URLSearchParams(location.search);
    next.delete("new");
    const query = next.toString();
    void navigate(`${location.pathname}${query ? `?${query}` : ""}`, {
      replace: true,
    });
  }, [
    arrivedFromNewDesign,
    canEditDesign,
    embedded,
    location.pathname,
    location.search,
    navigate,
    openGenerateInAgent,
    shellMode,
  ]);

  const overviewScreensRef = useRef<
    (OverviewScreen & { codeLayerSource: CodeLayerSource })[]
  >([]);
  const overviewFilesCacheRef = useRef<IdentityCache<DesignFile>>(new Map());
  const overviewFilesRef = useRef<DesignFile[] | undefined>(undefined);
  const overviewFiles = useMemo(() => {
    if (shellMode) return files;
    const readyById = new Map(files.map((file) => [file.id, file]));
    const placeholderState = (metadata: DesignFileMetadata) =>
      dependencyStatusByRoot.get(metadata.id) === "deferred"
        ? ("deferred" as const)
        : (sourceLoader?.get(metadata.id).status ?? ("unloaded" as const));
    const next = reuseIdenticalList(
      overviewFilesRef.current,
      buildById(
        overviewFilesCacheRef.current,
        sourceMetadata,
        (metadata) => {
          const ready = readyById.get(metadata.id);
          return ready ? [ready] : [metadata, placeholderState(metadata)];
        },
        (metadata) =>
          readyById.get(metadata.id) ?? {
            ...metadata,
            content: "",
            sourceState: placeholderState(metadata),
          },
      ),
    );
    overviewFilesRef.current = next;
    return next;
  }, [
    files,
    shellMode,
    sourceMetadata,
    sourceLoader,
    sourceRevision,
    dependencyStatusByRoot,
  ]);
  const overviewScreens = useMemo(() => {
    const next = reuseUnchangedOverviewScreens(
      overviewScreensRef.current,
      deriveOverviewScreens({
        designDataJson,
        files: overviewFiles,
        activeBreakpointWidthState,
        breakpointFramesHidden,
        locallyPinnedHeightIds: locallyPinnedHeightIdsRef.current,
      }).map((screen) => ({
        ...screen,
        codeLayerSource: codeLayerSourceForScreen(screen.id),
      })),
    );
    overviewScreensRef.current = next;
    return next;
  }, [
    designDataJson,
    overviewFiles,
    codeLayerSourceForScreen,
    activeBreakpointWidthState,
    boardFileId,
    breakpointFramesHidden,
  ]);
  const publicVisualEditConnectionIds = useMemo(() => {
    if (!isVisualEditSurface || isLiveCanvasShareLink) return [];
    return [
      ...new Set(
        overviewScreens.flatMap((screen) =>
          screen.connectionId ? [screen.connectionId] : [],
        ),
      ),
    ];
  }, [isLiveCanvasShareLink, isVisualEditSurface, overviewScreens]);
  const localhostConnectionIds = useMemo(() => {
    if (isLiveCanvasShareLink || (!canEditDesign && !isVisualEditSurface)) {
      return [];
    }
    return [
      ...new Set(
        overviewScreens.flatMap((screen) =>
          screen.connectionId &&
          resolveOverviewScreenSourceType(screen, designSourceType) ===
            "localhost"
            ? [screen.connectionId]
            : [],
        ),
      ),
    ];
  }, [
    canEditDesign,
    designSourceType,
    isLiveCanvasShareLink,
    isVisualEditSurface,
    overviewScreens,
  ]);
  const localhostPreviewTokenQuery = useActionQuery<{
    previewToken?: string;
    liveEditCapability?: string;
    liveEditRegistrationCapability?: string;
    connections?: Record<
      string,
      {
        previewToken?: string;
        liveEditCapability?: string;
        liveEditRegistrationCapability?: string;
        bridgeUrl?: string;
        status?: "available" | "unavailable";
        errorCode?:
          | "localhost_preview_credentials_unavailable"
          | "public_localhost_preview_unavailable";
      }
    >;
  }>(
    "refresh-localhost-preview-token",
    {
      designId: id!,
      connectionIds: localhostConnectionIds,
      publicVisualEdit,
    },
    {
      enabled: !shellMode && Boolean(id) && localhostConnectionIds.length > 0,
    },
  );
  const hasLocalhostScreens = overviewScreens.some(
    (screen) =>
      resolveOverviewScreenSourceType(screen, designSourceType) === "localhost",
  );
  const editorShareUrl = useMemo(() => {
    if (!id || typeof window === "undefined") return undefined;
    return withShareLinkAttribution(
      getDesignEditorShareUrl(
        id,
        window.location.origin,
        appBasePath(),
        hasLocalhostScreens ? "visual-edit" : "design",
      ),
      "design_share",
      session?.userId,
    );
  }, [hasLocalhostScreens, id, session?.userId]);
  scheduleVisualEditSnapshotRef.current = scheduleVisualEditSnapshotPublication;
  useEffect(
    () => () =>
      runClearVisualEditSnapshotPublications(
        visualEditSnapshotPublicationState,
      ),
    [id],
  );
  const visualEditPendingQuery = useActionQuery<{
    designId: string;
    pendingEditCount: number;
    status: "ready" | "suggested" | "empty";
    prompt: string;
    records: VisualEditHandoffRecord[];
    suggestion: {
      trusted: false;
      authorEmail: string | null;
      text: string;
    } | null;
    revision: number | null;
    publisherId: string | null;
    tweakSelectionsRevision: number | null;
    canClear: boolean;
    updatedAt: string | null;
  }>(
    "get-visual-edit-pending",
    { designId: id! },
    {
      enabled: canEditDesign && Boolean(id) && !shellMode,
      refetchInterval:
        canEditDesign &&
        Boolean(id) &&
        !shellMode &&
        (isVisualEditSurface || hasLocalhostScreens)
          ? 2_000
          : false,
      notifyOnChangeProps: ["data", "error", "status"],
    },
  );
  const remoteVisualEditPending =
    canEditDesign &&
    !shouldSuppressReloadedVisualEditHandoff({
      marker: pendingVisualEditReloadedHandoffRef.current,
      designId: id,
      status: visualEditPendingQuery.data?.status,
      revision: visualEditPendingQuery.data?.revision,
    }) &&
    visualEditPendingQuery.data?.status === "ready" &&
    visualEditPendingQuery.data.pendingEditCount > 0 &&
    Boolean(visualEditPendingQuery.data.prompt);
  const remoteVisualEditSuggestion =
    canEditDesign &&
    visualEditPendingQuery.data?.status === "suggested" &&
    visualEditPendingQuery.data.suggestion?.text
      ? {
          ...visualEditPendingQuery.data.suggestion,
          revision: visualEditPendingQuery.data.revision,
        }
      : null;
  useEffect(() => {
    const marker = pendingVisualEditReloadedHandoffRef.current;
    if (
      !shouldClearReloadedVisualEditHandoff({
        marker,
        designId: id,
        status: visualEditPendingQuery.data?.status,
        revision: visualEditPendingQuery.data?.revision,
      })
    ) {
      return;
    }
    pendingVisualEditReloadedHandoffRef.current = null;
    if (
      marker &&
      pendingVisualEditHandoffPublicationRef.current?.publicationRevision ===
        marker.publicationRevision &&
      pendingVisualEditHandoffPublicationRef.current.serverRevision ===
        marker.serverRevision
    ) {
      pendingVisualEditHandoffPublicationRef.current = null;
    }
  }, [
    id,
    visualEditPendingQuery.data?.revision,
    visualEditPendingQuery.data?.status,
  ]);
  const handleScreenExternalContentSnapshot = useCallback(
    (screenId: string, snapshot: LiveScreenSnapshot) => {
      setLiveScreenSnapshotsById((current) => {
        const existing = current[screenId];
        if (
          existing?.url === snapshot.url &&
          existing.html === snapshot.html &&
          existing.status === snapshot.status &&
          existing.contentType === snapshot.contentType &&
          existing.sourceRevision === snapshot.sourceRevision &&
          existing.sourceReadError === snapshot.sourceReadError
        ) {
          return current;
        }
        return { ...current, [screenId]: snapshot };
      });
    },
    [],
  );
  const advanceLocalhostSourceRevision = useCallback(
    (
      screenId: string,
      previous: NonNullable<LiveScreenSnapshot["sourceRevision"]>,
      versionHash: string,
    ) => {
      setLiveScreenSnapshotsById((current) => {
        const snapshot = screenId in current ? current[screenId] : undefined;
        if (snapshot?.sourceRevision !== previous) return current;
        return {
          ...current,
          [screenId]: {
            ...snapshot,
            sourceRevision: { ...previous, versionHash },
          },
        };
      });
    },
    [],
  );
  const handleScreenRuntimeLayerSnapshot = useCallback(
    (screenId: string, snapshot: RuntimeLayerSnapshot) => {
      const screen = overviewScreensRef.current.find(
        (candidate) => candidate.id === screenId,
      );
      if (
        screen &&
        resolveOverviewScreenSourceType(screen, designSourceTypeRef.current) ===
          "localhost" &&
        snapshot.reservationToken
      ) {
        scheduleVisualEditSnapshotRef.current(
          screenId,
          snapshot.html,
          snapshot.reservationToken,
        );
      }
      runtimeLayerSnapshotsByIdRef.current = {
        ...runtimeLayerSnapshotsByIdRef.current,
        [screenId]: snapshot,
      };
      setRuntimeLayerSnapshotsById((current) => {
        const existing = current[screenId];
        if (
          existing?.html === snapshot.html &&
          existing.nodeCount === snapshot.nodeCount &&
          existing.documentId === snapshot.documentId
        ) {
          return current;
        }
        return { ...current, [screenId]: snapshot };
      });
    },
    [],
  );
  const getScreenRootComputedStylesCallback = useCallback(
    (screenId: string) => {
      const callbacks = screenRootStyleCallbacksRef.current;
      const existingCallback = callbacks.get(screenId);
      if (existingCallback) return existingCallback;
      const callback = (styles: Record<string, string>) => {
        setScreenRootComputedStylesById((current) => {
          const existing = current[screenId];
          const sameStyles =
            existing &&
            Object.keys(existing).length === Object.keys(styles).length &&
            Object.entries(styles).every(
              ([property, value]) => existing[property] === value,
            );
          if (sameStyles) return current;
          return { ...current, [screenId]: styles };
        });
      };
      callbacks.set(screenId, callback);
      return callback;
    },
    [],
  );
  const updateLiveScreenSnapshotContent = useCallback(
    (
      screenId: string,
      html: string,
      options: { recordHistory?: boolean } = {},
    ) => {
      const existing = liveScreenSnapshotsById[screenId];
      if (!existing) return false;
      if (existing.html === html) return true;
      try {
        assertDesignHtmlEditIntegrity({
          previousContent: existing.html,
          nextContent: html,
          fileType: "html",
        });
      } catch (error) {
        toast.add({
          type: "error",
          title: designSaveErrorMessage(error) ?? t("common.genericError"),
          id: `design-source-integrity:${screenId}`,
        });
        return false;
      }
      if (options.recordHistory !== false) {
        const change = { fileId: screenId, before: existing.html, after: html };
        if (viewModeRef.current === "overview") {
          recordContentHistoryEntry(change);
        } else {
          recordLocalContentHistoryEntry(change);
        }
      }
      setLiveScreenSnapshotsById((current) => ({
        ...current,
        [screenId]: { ...existing, html },
      }));
      scheduleVisualEditSnapshotPublication(screenId, html);
      return true;
    },
    [
      liveScreenSnapshotsById,
      recordContentHistoryEntry,
      recordLocalContentHistoryEntry,
      scheduleVisualEditSnapshotPublication,
      t,
    ],
  );
  const addLocalhostScreenPosition = useMemo(
    () =>
      nextLocalhostScreenPosition(canvasFrameGeometryById, {
        screenFileIds: overviewScreens.map((screen) => screen.id),
        screenMetadataByFileId: getDesignDataRecord(
          designDataJson,
          "screenMetadata",
        ),
        breakpointWidths: overviewScreens[0]?.breakpointWidths,
      }),
    [canvasFrameGeometryById, designDataJson, overviewScreens],
  );

  const handleTokensApplied = useCallback(
    (resolvedCssVars: Record<string, string>) => {
      if (!canEditDesign || !id) return;
      const tweakByCssVar = new Map(
        tweaks.flatMap((tweak) =>
          tweak.cssVar ? [[tweak.cssVar, tweak.id] as const] : [],
        ),
      );
      const tweakValues = Object.fromEntries(
        Object.entries(resolvedCssVars).flatMap(([cssVar, value]) => {
          const tweakId = tweakByCssVar.get(cssVar);
          return tweakId ? [[tweakId, value] as const] : [];
        }),
      );
      if (Object.keys(tweakValues).length > 0) {
        setTweakSelections((prev) => ({ ...prev, ...tweakValues }));
      }
      queryClient.setQueryData(
        designMetadataQueryKey(id),
        (old: Record<string, unknown> | undefined) => {
          if (!old || typeof old !== "object") return old;
          const currentData = parseDesignDataJson(
            typeof old.data === "string" ? old.data : null,
          );
          const store = readTokenStore(currentData);
          const items = { ...store.items };
          for (const [cssVar, value] of Object.entries(resolvedCssVars)) {
            if (tweakByCssVar.has(cssVar)) continue;
            items[cssVar] = { ...items[cssVar], value };
          }
          return {
            ...old,
            data: JSON.stringify(
              writeTokenStore(currentData, { ...store, items }),
            ),
          };
        },
      );
    },
    [canEditDesign, id, queryClient],
  );

  return {
    designSaveActorScope,
    navigate,
    postAuthIntent,
    locallyPinnedHeightIdsRef,
    titleEditing,
    setTitleEditing,
    titleDraft,
    setTitleDraft,
    optimisticFrameGeometryById,
    setOptimisticFrameGeometryById,
    designSaveOperationSourceRef,
    pendingFrameGeometryOperationsForUnloadRef,
    frameGeometryOperationsInFlightRef,
    showPrompt,
    showTweakPrompt,
    setShowTweakPrompt,
    tweakPromptAnchorRef,
    breakpointFramesHidden,
    setBreakpointFramesHidden,
    setPatchProof,
    pendingFileSavesRef,
    fileSaveChainsRef,
    fileSaveOperationRevisionRef,
    latestFileSaveForUnloadRef,
    fileSaveTimersRef,
    reportSaveFailure,
    journalOutboxEntry,
    acknowledgeOutboxEntry,
    retryDesignSaveOutbox,
    noteSaveLeftQueued,
    readLiveFileContent,
    cancelQueuedFileContentSave,
    queueFileContentSave,
    publishCanonicalContent,
    flushPendingFileContentSavesForBackground,
    cssVarValues,
    flushPendingTweakSave,
    settlePendingTweakSaves,
    resetTweakSelectionsToSourceBaseline,
    handleTweakChange,
    tweakSelections,
    tweaks,
    pendingTweakChanges,
    persistedTweakSelectionsRevision,
    tweakMutationsEnabled,
    editorPreferences,
    setEditorPreferences,
    handlePromptOpenChange,
    handleTweakPromptOpenChange,
    handleRequestTweaks,
    commitTitleEdit,
    handleTitleInputKeyDown,
    serverFiles,
    files,
    overviewFiles,
    getComponentExpectedFiles,
    codeLayerSourceForScreen,
    pendingNodeRewriteProposals,
    pendingNodeRewriteByFile,
    pendingNodeRewriteScreenIds,
    documentColorFiles,
    liveScreenSnapshotsById,
    runtimeLayerSnapshotsById,
    screenRootComputedStylesById,
    setScreenRootComputedStylesById,
    screenRootComputedStylesByIdRef,
    runtimeLayerSnapshotsByIdRef,
    designDataJson,
    designSourceType,
    layoutGrids,
    handleToggleLayoutGrids,
    handleLayoutGridChange,
    designDataJsonRef,
    canvasFrameGeometryById,
    displayedCanvasFrameGeometryById,
    liveFrameGeometryRef,
    boardFileId,
    boardFileIdRef,
    overviewScreens,
    publicVisualEditConnectionIds,
    localhostPreviewTokenQuery,
    hasLocalhostScreens,
    editorShareUrl,
    visualEditPendingQuery,
    remoteVisualEditPending,
    remoteVisualEditSuggestion,
    handleScreenExternalContentSnapshot,
    advanceLocalhostSourceRevision,
    handleScreenRuntimeLayerSnapshot,
    getScreenRootComputedStylesCallback,
    updateLiveScreenSnapshotContent,
    addLocalhostScreenPosition,
    handleTokensApplied,
    unsavedChangeCount: readOnlyWidget ? 0 : unsavedChangeCount,
    retryUnsavedChanges,
  };
}

export type EditorFilesAndSaving = ReturnType<typeof useEditorFilesAndSaving>;
