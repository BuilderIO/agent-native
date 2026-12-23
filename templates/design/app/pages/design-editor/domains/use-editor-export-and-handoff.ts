import { callAction } from "@agent-native/core/client/hooks";
import { writeClipboardText } from "@agent-native/toolkit/clipboard";
import {
  buildAgentShareDeepLink,
  type AgentShareDestination,
} from "@agent-native/toolkit/sharing";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import {
  buildCodeLayerProjection,
  buildCodeLayerTree,
} from "@shared/code-layer";
import { safeExportBaseName } from "@shared/export-filename";
import { MAX_EXPORT_RESOURCE_BYTES } from "@shared/export-limits";
import { readFusionApp } from "@shared/full-app";
import { normalizeDesignSourceType } from "@shared/source-mode";
import { useState, useCallback, useEffect, useRef, useMemo } from "react";

import { type ExportSettingsValue } from "@/components/design/inspector";
import { type LayersPanelHandle } from "@/components/design/LayersPanel";
import { getBreakpointIframeId } from "@/components/design/multi-screen/iframe-targeting";
import type { ElementInfo } from "@/components/design/types";
import { type BrowserDesignExportContext } from "@/lib/design-export-tracking";
import { saveDesignZip, type SaveFilePicker } from "@/lib/design-zip-save";
import {
  type LiveFigmaSvgSnapshot,
  type LiveFigmaSvgSource,
} from "@/lib/figma-svg-copy";

import {
  applyBatchKeys as buildApplyBatchKeys,
  composeApplyHandoff,
  deliveredLocalRecords,
  getDurableApplyHandoff,
  styleHandoffRecord,
  submittedApplyBatchKeys,
  tweakHandoffRecord,
  type ApplyHandoff,
  type VisualEditHandoffRecord,
} from "../apply-handoff";
import { elementInfoFromCodeLayerNode } from "../code-layer-state";
import type { CodingHandoffResult } from "../command-types";
import { runApplyPendingVisualStylesWithAgent } from "../commands/apply-pending-visual-styles-with-agent";
import { runCopyAsFigmaSvg } from "../commands/copy-as-figma-svg";
import { runCopyAsPng } from "../commands/copy-as-png";
import { runDownloadAllScreensPdf } from "../commands/download-all-screens-pdf";
import { runDownloadFigmaSvg } from "../commands/download-figma-svg";
import { runDownloadPdf } from "../commands/download-pdf";
import { runDownloadPng } from "../commands/download-png";
import { runDownloadSvg } from "../commands/download-svg";
import {
  runRenderPngCapture,
  runRenderPngBlob,
  type RenderPngBlobArgs,
  type PngCaptureResult,
  type PngRenderOptions,
} from "../commands/render-png-blob";
import {
  runSelectAll,
  explicitScreenTargetsAfterSelectAll,
} from "../commands/select-all";
import type { VisualEditClearFence } from "../commands/visual-edit-publication-fence";
import { flushCommitsAfterPaint } from "../commit-after-paint";
import { getDesignDataRecord } from "../design-data-geometry-utils";
import {
  previewUrlAtLiveRoute,
  pageHasWebMcpHost,
} from "../design-editor-shared";
import { isCurrentRuntimeLayerSnapshot } from "../export-snapshot-frame";
import {
  removePendingHistoryOrderEntries,
  removedPendingVisualStyleHistoryEntries,
  retainPendingVisualStyleUndoTargets,
} from "../history-cleanup";
import {
  captureNativeCurrentFramePng,
  NativeCurrentFramePngError,
} from "../native-current-frame-png";
import { NativeExportRenderError } from "../native-export-render";
import { uploadNativePngAttachment } from "../native-png-attachment-client";
import { NativePngEncodingError } from "../native-png-encoding";
import {
  formatPendingVisualStylePrompt,
  formatVisualEditClipboardPrompt,
  resolveOverviewScreenSourceType,
  shouldShowPendingVisualStyleApply,
} from "../pending-edits";
import { PngCaptureError, type PngCaptureScope } from "../png-export-render";
import {
  NativeLocalExportClientError,
  useNativeLocalExportRequests,
  type NativeLocalExportHandler,
} from "../use-native-local-export-requests";
import { type VisualEditPromptResult } from "../VisualEditWebMcp";
import type { EditorActiveScreenAndGeometry } from "./use-editor-active-screen-and-geometry";
import type { EditorCanvasAndScreens } from "./use-editor-canvas-and-screens";
import type { EditorContentAndComponents } from "./use-editor-content-and-components";
import type { EditorCore } from "./use-editor-core";
import type { EditorFilesAndSaving } from "./use-editor-files-and-saving";
import type { EditorGenerationAndAccess } from "./use-editor-generation-and-access";
import type { EditorHistory } from "./use-editor-history";
import type { EditorLiveEditsAndPresence } from "./use-editor-live-edits-and-presence";
import type { EditorSelectionAndStyles } from "./use-editor-selection-and-styles";
import type { EditorToolsAndVectors } from "./use-editor-tools-and-vectors";
import { useHubspotHtmlExport } from "./use-hubspot-html-export";

export function useEditorExportAndHandoff({
  editorCore,
  editorHistory,
  editorGenerationAndAccess,
  editorFilesAndSaving,
  editorActiveScreenAndGeometry,
  editorCanvasAndScreens,
  editorLiveEditsAndPresence,
  editorContentAndComponents,
  editorToolsAndVectors,
  editorSelectionAndStyles,
}: {
  editorCore: EditorCore;
  editorHistory: EditorHistory;
  editorGenerationAndAccess: EditorGenerationAndAccess;
  editorFilesAndSaving: EditorFilesAndSaving;
  editorActiveScreenAndGeometry: EditorActiveScreenAndGeometry;
  editorCanvasAndScreens: EditorCanvasAndScreens;
  editorLiveEditsAndPresence: EditorLiveEditsAndPresence;
  editorContentAndComponents: EditorContentAndComponents;
  editorToolsAndVectors: EditorToolsAndVectors;
  editorSelectionAndStyles: EditorSelectionAndStyles;
}) {
  const {
    t,
    externalAgentHost,
    id,
    isSignedIn,
    setMode,
    setActiveTool,
    viewMode,
    setViewMode,
    viewModeRef,
    selectedElement,
    setSelectedElement,
    pendingEditSessionMarker,
    pendingEditSessionRecoveryMarker,
    setPendingVisualStyleRevertRequest,
    setPendingStructureAckRequest,
    liveRoutePathsByScreenIdRef,
    setRuntimeStructureVerificationRequest,
    pendingStructureVerificationStatus,
    setPendingStructureVerificationStatus,
    pendingStructureVerificationSessionRef,
    pendingStructureVerificationSnapshotsRef,
    setPendingVisualStyleBaselineResetRequest,
    cancelPendingStructureVerification,
  } = editorCore;
  const {
    pendingVisualStyleEdits,
    setPendingVisualStyleEdits,
    pendingLiveNonStyleEdits,
    setPendingLiveNonStyleEdits,
    pendingLiveNonStyleEditsRef,
    pendingVisualStyleEditsRef,
    stagedSourceHandoffRef,
    stagedHandoffStartTimerRef,
    stagedHandoffStartedRef,
    setApplyingViaHost,
    applyHintDismissed,
    applyHintDismissedRef,
    setApplyHintDismissed,
    clearPendingLiveEditState,
    setActiveLeftPanel,
    setMinimalUi,
    selectedLayerIdsState,
    setSelectedLayerIdsState,
    overviewSelectedScreenIds,
    setOverviewSelectedScreenIds,
    activeBreakpointWidthState,
    explicitOverviewScreenSelectionRef,
    pendingVisualEditCount,
  } = editorHistory;
  const {
    setRuntimeLayerSnapshotRequest,
    applySelectionChange,
    setPinMode,
    design,
    designDataReady,
    canEditDesign,
    exportHtmlMutation,
    exportZipMutation,
    leaseHydratedSource,
  } = editorGenerationAndAccess;
  const {
    files,
    codeLayerSourceForScreen,
    liveScreenSnapshotsById,
    runtimeLayerSnapshotsById,
    runtimeLayerSnapshotsByIdRef,
    designDataJson,
    designSourceType,
    pendingTweakChanges,
    boardFileId,
    overviewScreens,
    flushPendingFileContentSavesForBackground,
  } = editorFilesAndSaving;
  const {
    exportCanvasFrameGeometryById,
    activeFile,
    activeRuntimeLayerReadinessScreenIdRef,
    activeScreenBaseWidthPx,
    activeOverviewScreenId,
    activeOverviewScreen,
    activeCanvasSourceType,
  } = editorActiveScreenAndGeometry;
  const {
    exportPreviewScreenIdRef,
    runtimeLayerSnapshotReadinessByIdRef,
    canvasIframeRef,
    getScreenContent,
  } = editorCanvasAndScreens;
  const { activeCodeLayerProjection, selectedElementLayerId } =
    editorLiveEditsAndPresence;
  const { setUiHidden } = editorContentAndComponents;
  const { selectionRevisionRef, selectedScreenIds } = editorToolsAndVectors;
  const { effectiveCodeLayerStateRef, getFreshActiveContent } =
    editorSelectionAndStyles;

  const [pendingAgentHandoffBusy, setPendingAgentHandoffBusy] = useState(false);
  const pendingAgentHandoffBusyRef = useRef(false);
  const pendingStructureVerificationRevisionRef = useRef(0);
  const pendingVisualEditPublicationQueueRef = useRef<Promise<void>>(
    Promise.resolve(),
  );
  const pendingVisualEditClearFenceRef = useRef<VisualEditClearFence | null>(
    null,
  );
  const [overviewSelectAllRequest, setOverviewSelectAllRequest] = useState(0);
  const [pngExporting, setPngExporting] = useState(false);
  const [exportPreviewScreenId, setExportPreviewScreenId] = useState<
    string | null
  >(null);
  const exportPreviewScreenLeaseRef = useRef<symbol | null>(null);
  const [svgExporting, setSvgExporting] = useState(false);
  const [figmaSvgExporting, setFigmaSvgExporting] = useState(false);
  const pngExportingRef = useRef(false);
  const figmaSvgExportingRef = useRef(false);
  const [codingHandoffResult, setCodingHandoffResult] =
    useState<CodingHandoffResult | null>(null);
  const [codingHandoffError, setCodingHandoffError] = useState<string | null>(
    null,
  );
  const [codingHandoffLoading, setCodingHandoffLoading] = useState(false);
  const clearCodingHandoffError = useCallback(
    () => setCodingHandoffError(null),
    [],
  );
  const layersPanelRef = useRef<LayersPanelHandle | null>(null);
  const exportTracking = useMemo<BrowserDesignExportContext>(
    () => ({ designId: id, signedIn: isSignedIn }),
    [id, isSignedIn],
  );

  const handleSelectAllFrames = useCallback(() => {
    applySelectionChange(() => {
      const { lockedIds, hiddenIds } = effectiveCodeLayerStateRef.current;
      const excludedIds = new Set([...lockedIds, ...hiddenIds]);
      const projection = activeFile
        ? buildCodeLayerProjection(getFreshActiveContent(), {
            source: codeLayerSourceForScreen(activeFile.id),
          })
        : null;
      const decision = projection
        ? runSelectAll({
            tree: buildCodeLayerTree(projection),
            selectedLayerIds: selectedLayerIdsState,
            nonLayerIds: new Set(files.map((file) => file.id)),
            fallback:
              viewModeRef.current === "single" ? "top-level-layers" : "screens",
            excludedIds,
          })
        : ({ kind: "screens" } as const);
      if (projection && decision.kind === "layers") {
        selectionRevisionRef.current += 1;
        explicitOverviewScreenSelectionRef.current =
          explicitScreenTargetsAfterSelectAll(
            decision,
            explicitOverviewScreenSelectionRef.current,
          );
        setSelectedLayerIdsState(decision.layerIds);
        const lastId = decision.layerIds[decision.layerIds.length - 1];
        const lastNode = projection.nodes.find((n) => n.id === lastId);
        if (lastNode)
          setSelectedElement(elementInfoFromCodeLayerNode(lastNode));
        return;
      }
      if (!overviewScreens.length) return;
      selectionRevisionRef.current += 1;
      setPinMode(false);
      setMode("edit");
      setActiveTool("move");
      viewModeRef.current = "overview";
      setViewMode("overview");
      const selectedScreenIds = overviewScreens
        .map((screen) => screen.id)
        .filter((screenId) => !excludedIds.has(screenId));
      explicitOverviewScreenSelectionRef.current = selectedScreenIds;
      setOverviewSelectedScreenIds(selectedScreenIds);
      setOverviewSelectAllRequest((request) => request + 1);
    });
  }, [
    activeFile,
    codeLayerSourceForScreen,
    files,
    getFreshActiveContent,
    overviewScreens,
    applySelectionChange,
    selectedLayerIdsState,
    effectiveCodeLayerStateRef,
  ]);

  const handleShowLayersPanel = useCallback(() => {
    setMinimalUi(false);
    setUiHidden(false);
    setActiveLeftPanel("file");
  }, []);

  const handleFindLayers = useCallback(() => {
    handleShowLayersPanel();
    window.requestAnimationFrame(() => layersPanelRef.current?.focusSearch());
  }, [handleShowLayersPanel]);

  const handleBeginLayerRename = useCallback(
    (layerId: string) => {
      handleShowLayersPanel();
      window.requestAnimationFrame(() => {
        layersPanelRef.current?.beginRename(layerId);
      });
    },
    [handleShowLayersPanel],
  );

  const flushEditsForServerExport = useCallback(async () => {
    flushCommitsAfterPaint();
    await flushPendingFileContentSavesForBackground();
  }, [flushPendingFileContentSavesForBackground]);

  const ensureCodingHandoff = useCallback(
    async (options?: { refresh?: boolean; silent?: boolean }) => {
      if (!id) return null;
      if (!options?.refresh && codingHandoffResult) return codingHandoffResult;
      try {
        setCodingHandoffError(null);
        setCodingHandoffLoading(true);
        const result = await callAction<CodingHandoffResult>(
          "export-coding-handoff",
          {
            id,
            origin: window.location.origin,
            format: "markdown",
          } as any,
        );
        setCodingHandoffResult(result);
        return result;
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : t("designEditor.toasts.codingHandoffError");
        setCodingHandoffError(message);
        if (!options?.silent) toast.add({ type: "error", title: message });
        return null;
      } finally {
        setCodingHandoffLoading(false);
      }
    },
    [codingHandoffResult, id, t],
  );

  const getCodingHandoffClipboardText = useCallback(
    (result: CodingHandoffResult | null) => {
      return typeof result?.clipboardText === "string"
        ? result.clipboardText
        : typeof result?.prompt === "string"
          ? result.prompt
          : "";
    },
    [],
  );

  const refreshCodingHandoffText = useCallback(async () => {
    try {
      await flushEditsForServerExport();
    } catch (error) {
      toast.add({
        type: "error",
        title:
          error instanceof Error && error.message
            ? error.message
            : t("designEditor.toasts.codingHandoffError"),
      });
      return "";
    }
    const text = getCodingHandoffClipboardText(
      await ensureCodingHandoff({ refresh: true }),
    );
    if (!text)
      toast.add({
        type: "error",
        title: t("designEditor.toasts.codingHandoffError"),
      });
    return text;
  }, [
    ensureCodingHandoff,
    flushEditsForServerExport,
    getCodingHandoffClipboardText,
    t,
  ]);

  const handleCopyCodingHandoff = useCallback(async () => {
    const text = await refreshCodingHandoffText();
    if (!text) return;
    try {
      if (!(await writeClipboardText(text))) {
        toast.add({
          type: "error",
          title: t("designEditor.toasts.clipboardBlocked"),
        });
        return;
      }
      toast.add({
        type: "success",
        title: t("designEditor.toasts.codingHandoffCopied"),
      });
    } catch {
      toast.add({
        type: "error",
        title: t("designEditor.toasts.clipboardBlocked"),
      });
    }
  }, [refreshCodingHandoffText, t]);

  const handleSendCodingHandoff = useCallback(
    async (destination: AgentShareDestination) => {
      const text = await refreshCodingHandoffText();
      if (text)
        window.location.assign(buildAgentShareDeepLink(destination, text));
    },
    [refreshCodingHandoffText],
  );
  const pendingVisualStyleScreenSourceTypes = useMemo(
    () =>
      new Map<string, unknown>(
        overviewScreens.map((screen) => [
          screen.id,
          resolveOverviewScreenSourceType(screen, designSourceType),
        ]),
      ),
    [designSourceType, overviewScreens],
  );
  const screenRoutesById = useMemo(() => {
    const metadataByFileId = getDesignDataRecord(
      designDataJson,
      "screenMetadata",
    );
    const routes: Record<string, string> = {};
    for (const [fileId, entry] of Object.entries(metadataByFileId ?? {})) {
      const path = (entry as { path?: unknown })?.path;
      if (typeof path === "string" && path) routes[fileId] = path;
    }
    return routes;
  }, [designDataJson]);
  const showPendingVisualStyleApply = useMemo(
    () =>
      pendingTweakChanges.length > 0 ||
      shouldShowPendingVisualStyleApply({
        edits: pendingVisualStyleEdits,
        liveEdits: pendingLiveNonStyleEdits,
        screenSourceTypes: pendingVisualStyleScreenSourceTypes,
        fallbackSourceType: activeCanvasSourceType ?? designSourceType,
      }),
    [
      activeCanvasSourceType,
      designSourceType,
      pendingLiveNonStyleEdits,
      pendingVisualStyleEdits,
      pendingTweakChanges,
      pendingVisualStyleScreenSourceTypes,
    ],
  );
  const isFullAppDesign = useMemo(
    () => readFusionApp(designDataJson) !== null,
    [designDataJson],
  );
  const localHandoffRecords = useMemo(() => {
    const promptContext = {
      designId: id ?? null,
      designTitle: design?.title ?? null,
      activeFileId: activeFile?.id ?? null,
      activeFilename: activeFile?.filename ?? null,
      localhostConnectionId: activeOverviewScreen?.connectionId ?? null,
      audience: "coding-agent" as const,
      screenRoutes: screenRoutesById,
    };
    return [
      ...pendingVisualStyleEdits.map((edit) =>
        styleHandoffRecord(
          `style:${edit.screenId}:${edit.selector}:${edit.updatedAt}`,
          formatPendingVisualStylePrompt({
            ...promptContext,
            edits: [edit],
            liveEdits: [],
          }),
        ),
      ),
      ...pendingLiveNonStyleEdits.map((edit) =>
        styleHandoffRecord(
          `live:${edit.kind}:${edit.screenId}:${edit.selector}:${edit.updatedAt}`,
          formatPendingVisualStylePrompt({
            ...promptContext,
            edits: [],
            liveEdits: [edit],
          }),
        ),
      ),
      ...pendingTweakChanges.map(tweakHandoffRecord),
    ];
  }, [
    activeFile?.filename,
    activeFile?.id,
    activeOverviewScreen?.connectionId,
    design?.title,
    id,
    pendingLiveNonStyleEdits,
    pendingTweakChanges,
    pendingVisualStyleEdits,
    screenRoutesById,
  ]);
  const composeHandoff = useCallback(
    (remote?: {
      prompt: string;
      revision?: number;
      records?: VisualEditHandoffRecord[];
      reviewOnly?: boolean;
    }): ApplyHandoff =>
      remote?.reviewOnly
        ? { prompt: remote.prompt, records: [], remote: false }
        : composeApplyHandoff({
            ...(remote
              ? {
                  remote: {
                    records: remote.records ?? [],
                    ...(remote.revision !== undefined
                      ? { revision: remote.revision }
                      : {}),
                  },
                }
              : {}),
            local: localHandoffRecords,
            fullApp: {
              enabled: isFullAppDesign,
              ...(id ? { designId: id } : {}),
            },
          }),
    [id, isFullAppDesign, localHandoffRecords],
  );
  const localApplyHandoff = useMemo(() => composeHandoff(), [composeHandoff]);
  const pendingApplyPrompt = localApplyHandoff.prompt;
  const durableApplyHandoff = getDurableApplyHandoff(localApplyHandoff);
  const pendingApplyEditCount = durableApplyHandoff?.pendingEditCount ?? 0;
  const visualEditPromptResult = useCallback<
    () => VisualEditPromptResult
  >(() => {
    if (pendingVisualEditCount > 0 || pendingTweakChanges.length > 0) {
      return {
        designId: id ?? null,
        pendingEditCount: pendingVisualEditCount + pendingTweakChanges.length,
        status: "ready",
        prompt: pendingApplyPrompt,
      };
    }
    const recoveryMarker = pendingEditSessionRecoveryMarker;
    if (recoveryMarker.status === "present") {
      const count = recoveryMarker.marker.count;
      return {
        designId: id ?? null,
        pendingEditCount: count,
        status: "session-ended",
        prompt: `The previous visual-edit session ended with ${count} pending edit${count === 1 ? "" : "s"}. Those live edits are no longer recoverable; recreate them in the canvas before asking the agent to apply source changes.`,
      };
    }
    if (recoveryMarker.status === "unavailable") {
      return {
        designId: id ?? null,
        pendingEditCount: 0,
        status: "unknown",
        prompt: `The previous visual-edit session marker could not be read (${recoveryMarker.reason}). Do not treat an empty prompt as proof that no edits were lost; inspect the source and recreate the intended canvas changes before applying.`,
      };
    }
    if (pendingEditSessionMarker.status === "unavailable") {
      return {
        designId: id ?? null,
        pendingEditCount: 0,
        status: "unknown",
        prompt: `The current visual-edit session marker could not be read (${pendingEditSessionMarker.reason}). Do not treat an empty prompt as proof that no edits were lost; inspect the source and recreate the intended canvas changes before applying.`,
      };
    }
    return {
      designId: id ?? null,
      pendingEditCount: 0,
      status: "empty",
      prompt: pendingApplyPrompt,
    };
  }, [
    id,
    pendingEditSessionMarker,
    pendingEditSessionRecoveryMarker,
    pendingVisualEditCount,
    pendingApplyPrompt,
    pendingTweakChanges.length,
  ]);
  const { remoteVisualEditPending, remoteVisualEditSuggestion } =
    editorFilesAndSaving;
  const remoteBatch = remoteVisualEditPending
    ? editorFilesAndSaving.visualEditPendingQuery.data
    : undefined;
  const { pendingVisualEditRecoveryVisible } = editorCore;
  const applyBatchKeys = useMemo(
    () =>
      buildApplyBatchKeys({
        local: localHandoffRecords,
        ...(remoteBatch ? { remote: remoteBatch } : {}),
        ...(remoteVisualEditSuggestion
          ? { suggestion: remoteVisualEditSuggestion }
          : {}),
        recovery: {
          visible: pendingVisualEditRecoveryVisible,
          marker: pendingEditSessionRecoveryMarker,
        },
      }),
    [
      localHandoffRecords,
      pendingEditSessionRecoveryMarker,
      pendingVisualEditRecoveryVisible,
      remoteBatch,
      remoteVisualEditSuggestion,
    ],
  );
  const submittedApplyBatchKeysRef = useRef<ReadonlySet<string>>(new Set());
  useEffect(() => {
    if (!applyHintDismissed) return;
    if (
      applyBatchKeys.some((key) => !submittedApplyBatchKeysRef.current.has(key))
    ) {
      setApplyHintDismissed(false);
    }
  }, [applyBatchKeys, applyHintDismissed, setApplyHintDismissed]);
  const handleApplyPendingVisualStylesWithAgent = useCallback(
    async (remote?: {
      prompt: string;
      revision?: number;
      records?: VisualEditHandoffRecord[];
      reviewOnly?: boolean;
    }) => {
      const handoff = composeHandoff(remote);
      const deliveredStyleKeys = deliveredLocalRecords(
        handoff,
        localHandoffRecords,
      )
        .filter((record) => record.kind === "style")
        .map((record) => record.key);
      submittedApplyBatchKeysRef.current = new Set(
        submittedApplyBatchKeys({
          handoff,
          ...(remote ? { remote } : {}),
          recovery: {
            visible: pendingVisualEditRecoveryVisible,
            marker: pendingEditSessionRecoveryMarker,
          },
          ...(remote?.reviewOnly && remoteVisualEditSuggestion
            ? { suggestion: remoteVisualEditSuggestion }
            : {}),
        }),
      );
      return runApplyPendingVisualStylesWithAgent({
        applyHintDismissedRef,
        setApplyHintDismissed,
        cancelPendingStructureVerification,
        id,
        overviewScreens,
        pendingAgentHandoffBusyRef,
        pendingLiveNonStyleEdits: remote?.reviewOnly
          ? []
          : pendingLiveNonStyleEdits,
        stagedHandoffStartTimerRef,
        stagedSourceHandoffRef,
        stagedHandoffStartedRef,
        pendingStructureVerificationRevisionRef,
        pendingStructureVerificationSessionRef,
        pendingStructureVerificationSnapshotsRef,
        pendingLiveNonStyleEditsRef,
        pendingVisualStyleEditsRef,
        pendingStructureVerificationStatus,
        pendingVisualStyleEdits: remote?.reviewOnly
          ? []
          : pendingVisualStyleEdits,
        pendingVisualStylePrompt: handoff.prompt,
        includedVisualEditIds: deliveredStyleKeys,
        finalizeIncludedHistory: (includedIds) => {
          const included = new Set(includedIds);
          const removedHistoryEntries = new Set<string>();
          const styleStacks = [
            editorHistory.pendingVisualStyleUndoStackRef,
            editorHistory.pendingVisualStyleRedoStackRef,
          ];
          for (const stack of styleStacks) {
            for (const entry of removedPendingVisualStyleHistoryEntries(
              stack.current,
              included,
            )) {
              removedHistoryEntries.add(entry.id);
            }
            stack.current = stack.current.flatMap((entry) => {
              const kept = retainPendingVisualStyleUndoTargets(entry, included);
              return kept ? [kept] : [];
            });
          }
          const liveStacks = [
            editorHistory.pendingLiveNonStyleUndoStackRef,
            editorHistory.pendingLiveNonStyleRedoStackRef,
          ];
          for (const stack of liveStacks) {
            stack.current = stack.current.filter((entry) => {
              const edit = entry.edit;
              const key = `live:${edit.kind}:${edit.screenId}:${edit.selector}:${edit.updatedAt}`;
              if (!included.has(key)) return true;
              if (entry.historyOrderEntry) {
                removedHistoryEntries.add(entry.historyOrderEntry.id);
              }
              return false;
            });
          }
          for (const order of [
            editorHistory.historyOrderRef,
            editorHistory.redoOrderRef,
          ]) {
            order.current = removePendingHistoryOrderEntries(
              order.current,
              removedHistoryEntries,
            );
          }
        },
        hasStandalonePrompt: handoff.remote || Boolean(remote?.reviewOnly),
        hasPendingTweakChanges:
          !remote?.reviewOnly && pendingTweakChanges.length > 0,
        setActiveLeftPanel,
        setApplyingViaHost,
        setPendingAgentHandoffBusy,
        setPendingLiveNonStyleEdits,
        setPendingVisualStyleEdits,
        setPendingStructureAckRequest,
        setPendingStructureVerificationStatus,
        setPendingVisualStyleBaselineResetRequest,
        setPendingVisualStyleRevertRequest,
        setRuntimeStructureVerificationRequest,
        t,
      });
    },
    [
      applyHintDismissedRef,
      setApplyHintDismissed,
      cancelPendingStructureVerification,
      clearPendingLiveEditState,
      composeHandoff,
      id,
      localHandoffRecords,
      overviewScreens,
      pendingEditSessionRecoveryMarker,
      pendingLiveNonStyleEdits,
      pendingStructureVerificationStatus,
      pendingVisualEditRecoveryVisible,
      pendingVisualStyleEdits,
      pendingTweakChanges,
      remoteVisualEditSuggestion,
      t,
    ],
  );
  const handleCopyPendingVisualStylePrompt = useCallback(
    async (
      remote?: {
        prompt: string;
        revision?: number;
        records?: VisualEditHandoffRecord[];
        reviewOnly?: boolean;
      },
      fullPrompt = true,
    ) => {
      try {
        await pendingVisualEditPublicationQueueRef.current;
        const host =
          externalAgentHost?.id === "chatgpt" ||
          externalAgentHost?.id === "claude"
            ? externalAgentHost.id
            : pageHasWebMcpHost()
              ? "webmcp"
              : null;
        const handoff = composeHandoff(remote);
        const clipboardPrompt = remote?.reviewOnly
          ? handoff.prompt
          : formatVisualEditClipboardPrompt(
              handoff.prompt,
              host,
              fullPrompt,
              id,
            );
        if (!(await writeClipboardText(clipboardPrompt))) {
          toast.add({
            type: "error",
            title: t("designEditor.toasts.clipboardBlocked"),
          });
          return;
        }
        toast.add({
          type: "success",
          title: t("designEditor.pendingVisualStyles.copiedToast"),
          description: t(
            "designEditor.pendingVisualStyles.copiedToastDescription",
          ),
        });
      } catch {
        toast.add({
          type: "error",
          title: t("designEditor.toasts.clipboardBlocked"),
        });
      }
    },
    [composeHandoff, externalAgentHost, id, t],
  );

  const triggerBlobDownload = useCallback((blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }, []);

  const fallbackExportName = useCallback(
    (extension: string, suffix = "") => {
      const safeSuffix = suffix.trim().replace(/[^\p{L}\p{M}\p{N}@._-]/gu, "-");
      return `${safeExportBaseName(design?.title)}${safeSuffix ? `-${safeSuffix}` : ""}.${extension}`;
    },
    [design?.title],
  );

  const handleDownloadHtml = useCallback(async () => {
    if (!id) return;
    try {
      await flushEditsForServerExport();
    } catch (error) {
      toast.add({
        type: "error",
        title:
          error instanceof Error && error.message
            ? error.message
            : t("designEditor.toasts.htmlExportError"),
      });
      return;
    }
    exportHtmlMutation.mutate({ id } as any, {
      onSuccess: (result: any) => {
        if (typeof result?.html !== "string") {
          toast.add({
            type: "error",
            title: t("designEditor.toasts.htmlCreateError"),
          });
          return;
        }
        triggerBlobDownload(
          new Blob([result.html], { type: "text/html;charset=utf-8" }),
          result.filename || fallbackExportName("html"),
        );
        toast.add({
          type: "success",
          title: t("designEditor.toasts.htmlDownloaded"),
        });
      },
      onError: (error) => {
        toast.add({
          type: "error",
          title: error.message || t("designEditor.toasts.htmlExportError"),
        });
      },
    });
  }, [
    exportHtmlMutation,
    fallbackExportName,
    flushEditsForServerExport,
    id,
    t,
    triggerBlobDownload,
  ]);

  const hubspotHtmlExport = useHubspotHtmlExport({
    designId: id,
    selectedFile:
      viewMode === "single"
        ? activeFile
        : selectedScreenIds.length === 1
          ? files.find((file) => file.id === selectedScreenIds[0])
          : undefined,
    getScreenContent,
    flushPendingFileContentSaves: flushPendingFileContentSavesForBackground,
    triggerBlobDownload,
    t,
  });

  const handleDownloadZip = useCallback(
    async (picker?: SaveFilePicker) => {
      if (!id) return;
      try {
        const status = await saveDesignZip({
          picker,
          suggestedName: fallbackExportName("zip"),
          createZip: async () => {
            await flushEditsForServerExport();
            const result = await exportZipMutation.mutateAsync({ id });
            if (typeof result.zipBase64 !== "string" || !result.zipBase64) {
              throw new Error(t("designEditor.toasts.zipCreateError"));
            }
            return result;
          },
          download: triggerBlobDownload,
        });
        if (status === "saved") {
          toast.add({
            type: "success",
            title: t("designEditor.toasts.zipDownloaded"),
          });
        }
      } catch (error) {
        toast.add({
          type: "error",
          title:
            error instanceof Error && error.message
              ? error.message
              : t("designEditor.toasts.zipExportError"),
        });
      }
    },
    [
      exportZipMutation,
      fallbackExportName,
      flushEditsForServerExport,
      id,
      t,
      triggerBlobDownload,
    ],
  );

  const pngSelectedElements = useMemo(() => {
    const selectedIds = new Set(selectedLayerIdsState);
    const projected = activeCodeLayerProjection.nodes
      .filter((node) => selectedIds.has(node.id))
      .map((node) => ({
        ...elementInfoFromCodeLayerNode(node),
        ...(activeCodeLayerProjection.source?.fileId
          ? {
              sourceLayerIdentity: {
                screenId: activeCodeLayerProjection.source.fileId,
                nodeId: node.id,
              },
            }
          : {}),
      }));
    return projected.length > 0
      ? projected
      : selectedElement
        ? [selectedElement]
        : [];
  }, [activeCodeLayerProjection.nodes, selectedElement, selectedLayerIdsState]);

  const resolveSnapshotExportSource = useCallback(
    async (screenId: string) => {
      const screen = overviewScreens.find(
        (candidate) => candidate.id === screenId,
      );
      if (!screen) return null;
      const deadline = window.performance.now() + 15_000;
      while (window.performance.now() < deadline) {
        const snapshot = runtimeLayerSnapshotsByIdRef.current[screenId];
        const baseUrl =
          liveScreenSnapshotsById[screenId]?.url ??
          previewUrlAtLiveRoute(
            screen.url ?? screen.previewUrl,
            liveRoutePathsByScreenIdRef.current[screenId],
          );
        if (
          snapshot?.html &&
          baseUrl &&
          isCurrentRuntimeLayerSnapshot(
            snapshot,
            runtimeLayerSnapshotReadinessByIdRef.current[screenId],
          )
        ) {
          return { html: snapshot.html, baseUrl };
        }
        await new Promise<void>((resolve) => window.setTimeout(resolve, 50));
      }
      return null;
    },
    [liveScreenSnapshotsById, overviewScreens],
  );
  const markScreenForExport = useCallback(
    (screenId: string) => {
      const lease = Symbol(`screen export: ${screenId}`);
      if (exportPreviewScreenIdRef.current !== screenId) {
        runtimeLayerSnapshotReadinessByIdRef.current[screenId] = {
          status: "loading",
        };
        if (activeRuntimeLayerReadinessScreenIdRef.current === screenId) {
          setRuntimeLayerSnapshotRequest(Date.now() + Math.random());
        }
      }
      exportPreviewScreenIdRef.current = screenId;
      exportPreviewScreenLeaseRef.current = lease;
      setExportPreviewScreenId(screenId);
      return lease;
    },
    [setExportPreviewScreenId],
  );
  const releaseScreenFromExport = useCallback(
    (lease: symbol) => {
      if (exportPreviewScreenLeaseRef.current !== lease) return;
      exportPreviewScreenLeaseRef.current = null;
      exportPreviewScreenIdRef.current = null;
      setExportPreviewScreenId(null);
    },
    [setExportPreviewScreenId],
  );
  const prepareSelectedScreenForExport = useCallback(
    async (screenId: string) => {
      const screen = overviewScreens.find(
        (candidate) => candidate.id === screenId,
      );
      const sourceType =
        normalizeDesignSourceType(screen?.sourceType) ?? activeCanvasSourceType;
      if (sourceType === "inline") return null;
      const screenLease = markScreenForExport(screenId);
      try {
        const snapshotSource = await resolveSnapshotExportSource(screenId);
        if (!snapshotSource) {
          releaseScreenFromExport(screenLease);
          return null;
        }
        return { screenLease, snapshotSource };
      } catch (error) {
        releaseScreenFromExport(screenLease);
        throw error;
      }
    },
    [
      activeCanvasSourceType,
      markScreenForExport,
      overviewScreens,
      releaseScreenFromExport,
      resolveSnapshotExportSource,
    ],
  );

  const resolvePngCaptureTarget = useCallback(
    async (scope: PngCaptureScope, requestedScreenId?: string) => {
      let iframe = canvasIframeRef.current;
      let cropSelection: ElementInfo | readonly ElementInfo[] | null =
        viewMode === "single" || scope === "element"
          ? pngSelectedElements.length > 0
            ? pngSelectedElements
            : selectedElement
          : null;

      if (scope === "screens" && viewMode === "overview") {
        const screenId =
          requestedScreenId ??
          (selectedScreenIds.length === 1 ? selectedScreenIds[0] : null);
        iframe = screenId
          ? document.querySelector<HTMLIFrameElement>(
              `iframe[data-screen-iframe-id="${CSS.escape(screenId)}"]`,
            )
          : null;
        cropSelection = null;
      } else if (scope === "element" && viewMode === "overview") {
        const ownerFileId =
          pngSelectedElements[0]?.sourceLayerIdentity?.screenId ??
          selectedElement?.sourceLayerIdentity?.screenId ??
          activeFile?.id;
        iframe =
          ownerFileId === boardFileId
            ? document.querySelector<HTMLIFrameElement>(
                "[data-board-surface-layer] iframe[data-design-preview-iframe]",
              )
            : ownerFileId
              ? document.querySelector<HTMLIFrameElement>(
                  `iframe[data-screen-iframe-id="${CSS.escape(ownerFileId)}"]`,
                )
              : null;
      }

      if (!iframe) throw new PngCaptureError("no-preview");

      let doc: Document | null = null;
      try {
        doc = iframe.contentDocument;
        if (!doc?.documentElement) doc = null;
      } catch {
        doc = null;
      }
      if (!doc) {
        const sourceType =
          normalizeDesignSourceType(iframe.dataset.designSourceType) ??
          activeCanvasSourceType;
        if (sourceType !== "inline") {
          const screenId =
            requestedScreenId ??
            pngSelectedElements[0]?.sourceLayerIdentity?.screenId ??
            selectedElement?.sourceLayerIdentity?.screenId ??
            (selectedScreenIds.length === 1 ? selectedScreenIds[0] : null) ??
            activeFile?.id;
          const preparedSnapshot = screenId
            ? await prepareSelectedScreenForExport(screenId)
            : null;
          const screen = screenId
            ? overviewScreens.find((candidate) => candidate.id === screenId)
            : undefined;
          if (preparedSnapshot) {
            return {
              cropSelection,
              doc: null,
              iframe,
              screenLease: preparedSnapshot.screenLease,
              snapshotSource: preparedSnapshot.snapshotSource,
              snapshotWidth: screen?.width ?? iframe.clientWidth,
              snapshotHeight: screen?.height ?? iframe.clientHeight,
            };
          }
          throw new PngCaptureError("external-preview");
        }
        if (!canEditDesign) {
          throw new PngCaptureError("read-only-preview");
        }
        throw new PngCaptureError("no-preview");
      }

      return { cropSelection, doc, iframe };
    },
    [
      activeCanvasSourceType,
      canEditDesign,
      canvasIframeRef,
      activeFile?.id,
      boardFileId,
      overviewScreens,
      prepareSelectedScreenForExport,
      pngSelectedElements,
      selectedElement,
      selectedScreenIds,
      viewMode,
    ],
  );

  const pngCaptureArgs = useMemo<RenderPngBlobArgs>(
    () => ({
      activeCanvasSourceType,
      designId: id,
      fileId: activeFile?.id,
      canEditDesign,
      canvasFrameGeometryById: exportCanvasFrameGeometryById,
      overviewScreens,
      releaseScreenFromExport,
      resolvePngCaptureTarget,
      selectedScreenIds,
      viewMode,
    }),
    [
      activeCanvasSourceType,
      id,
      activeFile?.id,
      canEditDesign,
      exportCanvasFrameGeometryById,
      overviewScreens,
      prepareSelectedScreenForExport,
      releaseScreenFromExport,
      resolvePngCaptureTarget,
      selectedScreenIds,
      viewMode,
    ],
  );
  const renderPngCapture = useCallback(
    (options: PngRenderOptions): Promise<PngCaptureResult> =>
      runRenderPngCapture(pngCaptureArgs, options),
    [pngCaptureArgs],
  );
  const renderPngBlob = useCallback(
    (options: PngRenderOptions): Promise<Blob> =>
      runRenderPngBlob(pngCaptureArgs, options),
    [pngCaptureArgs],
  );

  const showRasterCaptureError = useCallback(
    (error: unknown, format: "png" | "pdf" = "png") => {
      if (error instanceof PngCaptureError) {
        console.error(`${format.toUpperCase()} capture failed:`, error);
        if (format === "pdf") {
          toast.add({
            type: "error",
            title: t("designEditor.toasts.pdfExportError"),
          });
          return;
        }
        const copy = {
          externalPreview: "designEditor.toasts.pngExportError" as const,
          readOnlyPreview:
            "designEditor.toasts.pngReadOnlyUnavailable" as const,
          selectionUnresolved: "designEditor.toasts.pngCreateError" as const,
          blobFailed: "designEditor.toasts.pngCreateError" as const,
          noPreview: "designEditor.toasts.openScreenPng" as const,
        };
        const key =
          error.code === "external-preview"
            ? copy.externalPreview
            : error.code === "read-only-preview"
              ? copy.readOnlyPreview
              : error.code === "blob-failed"
                ? copy.blobFailed
                : error.code === "selection-unresolved"
                  ? copy.selectionUnresolved
                  : copy.noPreview;
        toast.add({ type: "error", title: t(key) });
        return;
      }
      console.error(`${format.toUpperCase()} capture failed:`, error);
      const exportErrorToastKeys = {
        export_too_large: "designEditor.toasts.exportTooLarge",
        export_resources_unavailable:
          "designEditor.toasts.exportResourcesUnavailable",
        export_render_timeout: "designEditor.toasts.exportTimedOut",
        export_render_busy: "designEditor.toasts.exportBusy",
        export_chromium_unavailable:
          "designEditor.toasts.exportChromiumUnavailable",
        export_storage_unavailable:
          "designEditor.toasts.exportStorageUnavailable",
        export_file_too_large: "designEditor.toasts.exportFileTooLarge",
        export_download_blocked: "designEditor.toasts.exportDownloadBlocked",
        export_owned_resource_refused:
          "designEditor.toasts.exportResourcesUnavailable",
      } as const;
      const errorCode =
        error instanceof NativeExportRenderError ? error.code : undefined;
      const errorKey =
        errorCode && errorCode in exportErrorToastKeys
          ? exportErrorToastKeys[errorCode as keyof typeof exportErrorToastKeys]
          : format === "pdf"
            ? "designEditor.toasts.pdfExportError"
            : "designEditor.toasts.pngExportError";
      toast.add({
        type: "error",
        title: t(errorKey, {
          limit: Math.floor(MAX_EXPORT_RESOURCE_BYTES / (1024 * 1024)),
        }),
      });
    },
    [t],
  );

  const handleDownloadPng = useCallback(
    async (
      settings?: Partial<ExportSettingsValue>,
      format: "png" | "jpg" | "webp" = "png",
      scope: PngCaptureScope = "document",
    ) =>
      runDownloadPng(
        {
          exportTracking,
          fallbackExportName,
          pngExportingRef,
          renderPngBlob,
          setPngExporting,
          showRasterCaptureError,
          t,
          triggerBlobDownload,
        },
        settings,
        format,
        scope,
      ),
    [
      exportTracking,
      fallbackExportName,
      renderPngBlob,
      showRasterCaptureError,
      t,
      triggerBlobDownload,
    ],
  );

  const handleNativeLocalPng = useCallback<NativeLocalExportHandler>(
    async (request, signal) => {
      const iframe = canvasIframeRef.current;
      if (
        !id ||
        !iframe?.isConnected ||
        viewMode !== "single" ||
        activeCanvasSourceType !== "inline" ||
        activeFile?.id !== request.fileId ||
        iframe.clientWidth !== request.export.viewport.width ||
        iframe.clientHeight !== request.export.viewport.height
      )
        throw new NativeLocalExportClientError(
          "scene-unavailable",
          "scene-unavailable",
        );
      const frameWindow = iframe.contentWindow as
        | (Window & {
            __agentNativeSourceProvenance?: { versionHash?: string };
          })
        | null;
      if (
        frameWindow?.__agentNativeSourceProvenance?.versionHash !==
        request.expectedVersionHash
      )
        throw new NativeLocalExportClientError("source-stale", "source-stale");
      if (pngExportingRef.current)
        throw new NativeLocalExportClientError(
          "client-unavailable",
          "client-unavailable",
        );
      if (!request.ownerDocumentId)
        throw new NativeLocalExportClientError(
          "client-unavailable",
          "client-unavailable",
        );
      pngExportingRef.current = true;
      setPngExporting(true);
      try {
        const blob = await captureNativeCurrentFramePng({
          designId: id,
          fileId: request.fileId,
          iframe,
          pixelRatio: request.export.pixelRatio,
          cropRect: request.export.cropRect,
          selectedNodeIds: request.export.selectedNodeIds,
          signal,
        });
        if (signal.aborted) throw signal.reason;
        let attachment;
        try {
          attachment = await uploadNativePngAttachment({
            designId: id,
            requestId: request.requestId,
            documentId: request.ownerDocumentId,
            tabId: request.tabId,
            png: blob,
            signal,
          });
        } catch {
          if (signal.aborted) throw signal.reason;
          throw new NativeLocalExportClientError(
            "upload-failed",
            "upload-failed",
          );
        }
        triggerBlobDownload(blob, fallbackExportName("png"));
        return attachment;
      } catch (error) {
        if (error instanceof NativePngEncodingError)
          throw new NativeLocalExportClientError("encode-failed", error.code);
        if (error instanceof NativeCurrentFramePngError)
          throw new NativeLocalExportClientError(
            error.code === "source-stale"
              ? "source-stale"
              : error.code === "scene-unavailable"
                ? "scene-unavailable"
                : "render-failed",
            error.code,
          );
        throw error;
      } finally {
        pngExportingRef.current = false;
        setPngExporting(false);
      }
    },
    [
      activeCanvasSourceType,
      activeFile?.id,
      canvasIframeRef,
      fallbackExportName,
      id,
      triggerBlobDownload,
      viewMode,
    ],
  );

  useNativeLocalExportRequests({
    designId: id,
    isSignedIn,
    enabled: Boolean(id && isSignedIn && designDataReady),
    onExport: handleNativeLocalPng,
    onError: (error) => {
      console.error("Native export request watcher failed:", error);
    },
  });

  const handleDownloadPdf = useCallback(
    async (
      settings?: Partial<ExportSettingsValue>,
      scope: PngCaptureScope = "document",
    ) =>
      runDownloadPdf(
        {
          exportTracking,
          fallbackExportName,
          pngExportingRef,
          renderPngCapture,
          setPngExporting,
          showRasterCaptureError,
          t,
          triggerBlobDownload,
        },
        settings,
        scope,
      ),
    [
      exportTracking,
      fallbackExportName,
      renderPngCapture,
      t,
      triggerBlobDownload,
    ],
  );

  const handleDownloadAllScreensPdf = useCallback(
    async () =>
      runDownloadAllScreensPdf({
        activeCanvasSourceType,
        canEditDesign,
        canvasFrameGeometryById: exportCanvasFrameGeometryById,
        exportTracking,
        fallbackExportName,
        overviewScreens,
        leaseHydratedSource,
        prepareScreenForExport: markScreenForExport,
        resolveSnapshotExportSource,
        releaseScreenFromExport,
        pngExportingRef,
        setPngExporting,
        showRasterCaptureError,
        t,
        triggerBlobDownload,
      }),
    [
      activeCanvasSourceType,
      canEditDesign,
      exportCanvasFrameGeometryById,
      exportTracking,
      fallbackExportName,
      pngExportingRef,
      overviewScreens,
      leaseHydratedSource,
      markScreenForExport,
      resolveSnapshotExportSource,
      releaseScreenFromExport,
      showRasterCaptureError,
      t,
      triggerBlobDownload,
    ],
  );

  const inspectorRasterScope: PngCaptureScope =
    pngSelectedElements.length > 0
      ? "element"
      : viewMode === "overview" && overviewSelectedScreenIds.length > 0
        ? "screens"
        : "document";

  const handleCopyAsPng = useCallback(
    async () =>
      runCopyAsPng({
        exportTracking,
        pngExportingRef,
        renderPngBlob,
        scope: inspectorRasterScope,
        setPngExporting,
        showRasterCaptureError,
        t,
      }),
    [
      exportTracking,
      inspectorRasterScope,
      renderPngBlob,
      showRasterCaptureError,
      t,
    ],
  );

  const resolveLiveFigmaSvgSource = useCallback(
    (targetFileId: string | undefined): LiveFigmaSvgSource | null => {
      const iframe =
        (targetFileId
          ? document.querySelector<HTMLIFrameElement>(
              `iframe[data-design-preview-iframe][data-screen-iframe-id="${CSS.escape(targetFileId)}"]`,
            )
          : null) ?? canvasIframeRef.current;
      if (!iframe) return null;
      let doc: Document | null = null;
      try {
        doc = iframe.contentDocument;
        if (!doc?.documentElement) doc = null;
      } catch {
        doc = null;
      }
      if (!doc) return null;
      const screen = targetFileId
        ? overviewScreens.find((candidate) => candidate.id === targetFileId)
        : null;
      const geometry = targetFileId
        ? exportCanvasFrameGeometryById[targetFileId]
        : undefined;
      return {
        document: doc,
        title: design?.title ?? activeFile?.filename ?? null,
        width: selectedElementLayerId
          ? null
          : (geometry?.width ?? screen?.width ?? activeScreenBaseWidthPx),
        height: selectedElementLayerId
          ? null
          : (geometry?.height ?? screen?.height ?? null),
      };
    },
    [
      activeFile?.filename,
      activeScreenBaseWidthPx,
      exportCanvasFrameGeometryById,
      canvasIframeRef,
      design?.title,
      overviewScreens,
      selectedElementLayerId,
    ],
  );

  const resolveLiveFigmaSvgSnapshot = useCallback(
    (targetFileId: string | undefined): LiveFigmaSvgSnapshot | null => {
      if (!targetFileId) return null;
      const snapshot = runtimeLayerSnapshotsById[targetFileId];
      if (
        !snapshot?.html ||
        !isCurrentRuntimeLayerSnapshot(
          snapshot,
          runtimeLayerSnapshotReadinessByIdRef.current[targetFileId],
        )
      ) {
        return null;
      }
      const screen = overviewScreens.find(
        (candidate) => candidate.id === targetFileId,
      );
      const geometry = exportCanvasFrameGeometryById[targetFileId];
      return {
        html: snapshot.html,
        title: design?.title ?? activeFile?.filename ?? null,
        width: selectedElementLayerId
          ? null
          : (geometry?.width ?? screen?.width ?? activeScreenBaseWidthPx),
        height: selectedElementLayerId
          ? null
          : (geometry?.height ?? screen?.height ?? null),
      };
    },
    [
      activeFile?.filename,
      activeScreenBaseWidthPx,
      exportCanvasFrameGeometryById,
      design?.title,
      overviewScreens,
      runtimeLayerSnapshotsById,
      selectedElementLayerId,
    ],
  );

  const handleCopyAsFigmaSvg = useCallback(
    async () =>
      runCopyAsFigmaSvg({
        activeFile,
        exportTracking,
        figmaSvgExportingRef,
        id,
        resolveLiveFigmaSvgSnapshot,
        resolveLiveFigmaSvgSource,
        selectedElementLayerId,
        selectedScreenIds,
        setFigmaSvgExporting,
        t,
      }),
    [
      activeFile?.id,
      exportTracking,
      id,
      resolveLiveFigmaSvgSource,
      resolveLiveFigmaSvgSnapshot,
      selectedElementLayerId,
      selectedScreenIds,
      t,
    ],
  );

  const handleDownloadFigmaSvg = useCallback(
    async () =>
      runDownloadFigmaSvg({
        activeFile,
        exportTracking,
        fallbackExportName,
        figmaSvgExportingRef,
        id,
        resolveLiveFigmaSvgSnapshot,
        resolveLiveFigmaSvgSource,
        selectedElementLayerId,
        selectedScreenIds,
        setFigmaSvgExporting,
        t,
        triggerBlobDownload,
      }),
    [
      activeFile?.id,
      exportTracking,
      fallbackExportName,
      id,
      resolveLiveFigmaSvgSource,
      resolveLiveFigmaSvgSnapshot,
      selectedElementLayerId,
      selectedScreenIds,
      t,
      triggerBlobDownload,
    ],
  );

  const handleDownloadSvg = useCallback(
    async (settings?: Partial<ExportSettingsValue>) => {
      const exportScreenId =
        viewMode === "overview" && overviewSelectedScreenIds.length === 1
          ? (overviewSelectedScreenIds[0] ?? activeOverviewScreenId)
          : activeOverviewScreenId;
      const exportScreen = overviewScreens.find(
        (screen) => screen.id === exportScreenId,
      );
      const activePreviewFrameId =
        exportScreenId &&
        activeBreakpointWidthState !== undefined &&
        exportScreen?.breakpointWidths?.includes(activeBreakpointWidthState)
          ? getBreakpointIframeId(exportScreenId, activeBreakpointWidthState)
          : exportScreenId;
      return runDownloadSvg(
        {
          activeCanvasSourceType,
          activePreviewFrameId,
          design,
          requireContentSizeReport: viewMode === "overview",
          exportTracking,
          exportScreenId,
          exportScreenSourceType: exportScreen?.sourceType,
          fallbackExportName,
          pngExportingRef,
          prepareScreenForExport: markScreenForExport,
          releaseScreenFromExport,
          selectedElement,
          setSvgExporting,
          t,
          triggerBlobDownload,
        },
        settings,
      );
    },
    [
      activeBreakpointWidthState,
      activeCanvasSourceType,
      activeOverviewScreenId,
      design?.title,
      exportTracking,
      fallbackExportName,
      pngExportingRef,
      overviewScreens,
      overviewSelectedScreenIds,
      markScreenForExport,
      releaseScreenFromExport,
      selectedElement,
      t,
      triggerBlobDownload,
      viewMode,
    ],
  );

  const handleRenderExportPreview = useCallback(
    () =>
      renderPngBlob({ scope: inspectorRasterScope, settings: { scale: 1 } }),
    [inspectorRasterScope, renderPngBlob],
  );

  const handleInspectorExport = useCallback(
    async (settingsList: ExportSettingsValue[]) => {
      for (const settings of settingsList) {
        if (settings.format === "svg") {
          await handleDownloadSvg(settings);
        } else if (settings.format === "pdf") {
          await handleDownloadPdf(settings, inspectorRasterScope);
        } else if (settings.format === "jpg" || settings.format === "webp") {
          await handleDownloadPng(
            settings,
            settings.format,
            inspectorRasterScope,
          );
        } else {
          await handleDownloadPng(settings, "png", inspectorRasterScope);
        }
      }
    },
    [
      handleDownloadPdf,
      handleDownloadPng,
      handleDownloadSvg,
      inspectorRasterScope,
    ],
  );

  return {
    pendingAgentHandoffBusy,
    pendingVisualEditPublicationQueueRef,
    pendingVisualEditClearFenceRef,
    overviewSelectAllRequest,
    pngExporting,
    exportPreviewScreenId,
    svgExporting,
    figmaSvgExporting,
    codingHandoffResult,
    codingHandoffError,
    clearCodingHandoffError,
    codingHandoffLoading,
    layersPanelRef,
    handleSelectAllFrames,
    handleShowLayersPanel,
    handleFindLayers,
    handleBeginLayerRename,
    getCodingHandoffClipboardText,
    handleCopyCodingHandoff,
    handleSendCodingHandoff,
    showPendingVisualStyleApply,
    pendingApplyPrompt,
    pendingApplyRecords: localApplyHandoff.records,
    pendingApplyEditCount,
    visualEditPromptResult,
    handleApplyPendingVisualStylesWithAgent,
    handleCopyPendingVisualStylePrompt,
    handleDownloadHtml,
    ...hubspotHtmlExport,
    handleDownloadZip,
    handleDownloadPng,
    handleDownloadAllScreensPdf,
    handleCopyAsPng,
    handleCopyAsFigmaSvg,
    handleDownloadFigmaSvg,
    handleDownloadSvg,
    handleRenderExportPreview,
    handleInspectorExport,
  };
}

export type EditorExportAndHandoff = ReturnType<
  typeof useEditorExportAndHandoff
>;

/**
 * A full-app design's screens are a Builder branch container: its source is
 * changed by Builder, not by Design's localhost source tools.
 * Say so in the handoff itself, so applying never depends on the agent
 * inferring it from the prompt's localhost-oriented steps.
 */
