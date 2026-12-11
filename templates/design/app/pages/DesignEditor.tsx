import { useActionQuery } from "@agent-native/core/client/hooks";
import { registerBeforeAgentTurnGate } from "@agent-native/core/client/navigation";
import type { AppEventProperties } from "@shared/app-events";
import { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "react-router";

import { useCanvasImagesReady } from "@/components/design/design-canvas/canvas-image-sources";
import {
  DesignStylesheetsContext,
  designStylesheetsKey,
} from "@/components/design/design-canvas/linked-stylesheets";
import { DesignBootingContext } from "@/components/design/DesignBootingContext";
import { DesignEditorLoading } from "@/components/design/DesignEditorLoading";
import { sourceChipLabel } from "@/components/design/edit-panel/code-section";
import { useBlockPagePinchZoom } from "@/hooks/use-block-page-pinch-zoom";
import { useContainHorizontalOverscroll } from "@/hooks/use-contain-horizontal-overscroll";
import { useSelectAllOnFocus } from "@/hooks/use-select-all-on-focus";
import { trackAppEventRelay } from "@/lib/app-events";
import {
  FramePinRunIdsContext,
  FramePinSourcesContext,
} from "@/lib/frame-pin-sources";
import { ReviewAgentProvider } from "@/lib/review-agent/review-agent-context";
import { useReviewAgentRequests } from "@/lib/review-agent/use-review-agent-requests";
import {
  ReviewCommentEventContext,
  type ReportReviewComment,
} from "@/lib/review-comment-events";

import { AgentChatContextBookkeeping } from "./design-editor/agent-chat-context-bookkeeping";
import { useDesignAgentSelect } from "./design-editor/design-agent-select";
import { useDesignEditorBoot } from "./design-editor/design-editor-boot";
import { useDesignEditorView } from "./design-editor/design-editor-view";
import { useEditorActiveScreenAndGeometry } from "./design-editor/domains/use-editor-active-screen-and-geometry";
import { useEditorCanvasAndScreens } from "./design-editor/domains/use-editor-canvas-and-screens";
import { useEditorClipboard } from "./design-editor/domains/use-editor-clipboard";
import { useEditorContentAndComponents } from "./design-editor/domains/use-editor-content-and-components";
import { useEditorCore } from "./design-editor/domains/use-editor-core";
import { useEditorEditCommands } from "./design-editor/domains/use-editor-edit-commands";
import { useEditorExportAndHandoff } from "./design-editor/domains/use-editor-export-and-handoff";
import { useEditorFilesAndSaving } from "./design-editor/domains/use-editor-files-and-saving";
import { useEditorGenerationAndAccess } from "./design-editor/domains/use-editor-generation-and-access";
import { useEditorHistory } from "./design-editor/domains/use-editor-history";
import { useEditorLayerActions } from "./design-editor/domains/use-editor-layer-actions";
import { useEditorLayerModels } from "./design-editor/domains/use-editor-layer-models";
import { useEditorLayoutAndStructure } from "./design-editor/domains/use-editor-layout-and-structure";
import { useEditorLiveEditsAndPresence } from "./design-editor/domains/use-editor-live-edits-and-presence";
import { useEditorModes } from "./design-editor/domains/use-editor-modes";
import { useEditorScreenChangeHandlers } from "./design-editor/domains/use-editor-screen-change-handlers";
import { useEditorScreenInspector } from "./design-editor/domains/use-editor-screen-inspector";
import { useEditorScreenRendering } from "./design-editor/domains/use-editor-screen-rendering";
import { useEditorSelectionAndStyles } from "./design-editor/domains/use-editor-selection-and-styles";
import { useEditorSourceAndSync } from "./design-editor/domains/use-editor-source-and-sync";
import { useEditorToolsAndVectors } from "./design-editor/domains/use-editor-tools-and-vectors";
import { useSelectionSourceChip } from "./design-editor/effects/selection-source-chip";
import type { EditorMode } from "./design-editor/types";
import { useAppEvents } from "./design-editor/use-app-events";
import { useEditorPreviewCache } from "./design-editor/use-editor-preview-cache";
import { useLivePatches } from "./design-editor/use-live-patches";
import { usePendingChanges } from "./design-editor/use-pending-changes";

const NO_FRAME_ELEMENTS = {};
const NO_FRAME_RUN_IDS = {};

export default function DesignEditorRoute() {
  const { id } = useParams<{ id: string }>();
  useContainHorizontalOverscroll();
  useBlockPagePinchZoom();
  useSelectAllOnFocus();
  return <DesignEditor key={id ?? "missing-design"} />;
}

function DesignEditor() {
  useEditorPreviewCache();
  const editorCore = useEditorCore();
  const editorHistory = useEditorHistory({ editorCore });
  const editorGenerationAndAccess = useEditorGenerationAndAccess({
    editorCore,
    editorHistory,
  });
  const editorFilesAndSaving = useEditorFilesAndSaving({
    editorCore,
    editorHistory,
    editorGenerationAndAccess,
  });
  const editorActiveScreenAndGeometry = useEditorActiveScreenAndGeometry({
    editorCore,
    editorHistory,
    editorGenerationAndAccess,
    editorFilesAndSaving,
  });
  const editorCanvasAndScreens = useEditorCanvasAndScreens({
    editorCore,
    editorHistory,
    editorGenerationAndAccess,
    editorFilesAndSaving,
    editorActiveScreenAndGeometry,
  });
  const editorLiveEditsAndPresence = useEditorLiveEditsAndPresence({
    editorCore,
    editorHistory,
    editorGenerationAndAccess,
    editorFilesAndSaving,
    editorActiveScreenAndGeometry,
    editorCanvasAndScreens,
  });
  const editorContentAndComponents = useEditorContentAndComponents({
    editorCore,
    editorHistory,
    editorGenerationAndAccess,
    editorFilesAndSaving,
    editorActiveScreenAndGeometry,
    editorCanvasAndScreens,
    editorLiveEditsAndPresence,
  });
  // Built here, not in a provider component, because the card menu's handler
  // (inside `useEditorToolsAndVectors`) starts runs too.
  const reviewAgent = useReviewAgentRequests({
    designId: editorCore.id,
    enabled:
      editorGenerationAndAccess.canEditDesign &&
      editorCore.isSignedIn &&
      !editorCore.shellMode,
    surfaceActive: editorGenerationAndAccess.pinMode,
  });
  const editorToolsAndVectors = useEditorToolsAndVectors({
    editorCore,
    editorHistory,
    editorGenerationAndAccess,
    editorFilesAndSaving,
    editorActiveScreenAndGeometry,
    editorCanvasAndScreens,
    editorLiveEditsAndPresence,
    editorContentAndComponents,
    reviewAgent: reviewAgent.enabled ? reviewAgent : null,
  });
  const editorSelectionAndStyles = useEditorSelectionAndStyles({
    editorCore,
    editorHistory,
    editorGenerationAndAccess,
    editorFilesAndSaving,
    editorActiveScreenAndGeometry,
    editorCanvasAndScreens,
    editorLiveEditsAndPresence,
    editorContentAndComponents,
    editorToolsAndVectors,
  });
  const editorScreenChangeHandlers = useEditorScreenChangeHandlers({
    editorCore,
    editorHistory,
    editorGenerationAndAccess,
    editorFilesAndSaving,
    editorActiveScreenAndGeometry,
    editorCanvasAndScreens,
    editorLiveEditsAndPresence,
    editorContentAndComponents,
    editorSelectionAndStyles,
  });
  const editorClipboard = useEditorClipboard({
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
    editorScreenChangeHandlers,
  });
  const editorLayoutAndStructure = useEditorLayoutAndStructure({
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
    editorScreenChangeHandlers,
    editorClipboard,
  });
  const editorEditCommands = useEditorEditCommands({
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
    editorScreenChangeHandlers,
    editorClipboard,
    editorLayoutAndStructure,
  });
  const editorExportAndHandoff = useEditorExportAndHandoff({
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
  });
  const editorModes = useEditorModes({
    editorCore,
    editorHistory,
    editorGenerationAndAccess,
    editorFilesAndSaving,
    editorActiveScreenAndGeometry,
    editorCanvasAndScreens,
    editorLiveEditsAndPresence,
    editorContentAndComponents,
    editorToolsAndVectors,
    editorLayoutAndStructure,
    editorEditCommands,
    editorExportAndHandoff,
    clearCodingHandoffError: () => {
      editorExportAndHandoff.clearCodingHandoffError();
      editorCore.setPendingVisualEditPublicationFailed(false);
    },
  });
  const editorLayerModels = useEditorLayerModels({
    editorCore,
    editorHistory,
    editorFilesAndSaving,
    editorActiveScreenAndGeometry,
    editorCanvasAndScreens,
    editorLiveEditsAndPresence,
    editorContentAndComponents,
    editorSelectionAndStyles,
  });
  const editorScreenInspector = useEditorScreenInspector({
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
    editorClipboard,
    editorLayerModels,
  });
  const editorLayerActions = useEditorLayerActions({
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
    editorClipboard,
    editorLayoutAndStructure,
    editorEditCommands,
    editorLayerModels,
    editorModes,
  });
  const editorSourceAndSync = useEditorSourceAndSync({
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
    editorClipboard,
    editorLayoutAndStructure,
    editorEditCommands,
    editorModes,
    editorExportAndHandoff,
    editorLayerModels,
    editorScreenInspector,
    editorLayerActions,
  });
  const editorScreenRendering = useEditorScreenRendering({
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
    editorScreenChangeHandlers,
    editorClipboard,
    editorLayoutAndStructure,
    editorEditCommands,
    editorModes,
    editorExportAndHandoff,
    editorLayerModels,
    editorLayerActions,
    editorSourceAndSync,
  });
  useDesignAgentSelect(
    editorCore.id,
    editorGenerationAndAccess.design?.title,
    editorFilesAndSaving.files,
  );
  const canvasImagesReady = useCanvasImagesReady();
  const pendingChanges = usePendingChanges({
    designId: editorCore.id,
    enabled: editorLiveEditsAndPresence.anStudioEnabled,
    files: editorFilesAndSaving.files,
    activeContent: editorCanvasAndScreens.activeContent,
    getScreenContent: editorCanvasAndScreens.getScreenContent,
    applyFileContentUpdate: editorContentAndComponents.applyFileContentUpdate,
  });
  useAppEvents(editorLiveEditsAndPresence.anStudioEnabled, pendingChanges);
  const appFramePreview = useLivePatches({
    enabled: editorLiveEditsAndPresence.anStudioEnabled,
    files: editorFilesAndSaving.files,
    changes: pendingChanges.changes,
    elementsByFrame: pendingChanges.elementsByFrame,
    captureByFrame: pendingChanges.captureByFrame,
    liveRoutePaths: editorCore.liveRoutePathsByScreenId,
  });
  const sourceChipScreenId =
    editorLiveEditsAndPresence.anStudioEnabled &&
    editorLiveEditsAndPresence.fullAppBuildingEnabled &&
    editorCore.mode === "edit"
      ? (editorActiveScreenAndGeometry.activeFile?.id ?? null)
      : null;
  const sourceChipNodeId = editorCore.selectedElement?.sourceId;
  const sourceChipAnchor =
    sourceChipScreenId && sourceChipNodeId
      ? pendingChanges.anchorOf(sourceChipScreenId, sourceChipNodeId)
      : null;
  useSelectionSourceChip({
    screenId: sourceChipScreenId,
    label: sourceChipAnchor ? sourceChipLabel(sourceChipAnchor) : null,
  });
  const { data: designRole } = useActionQuery<{
    role: AppEventProperties["app_review_commented"]["role"] | null;
  }>(
    "get-design-role",
    { designId: editorCore.id ?? "" },
    { enabled: editorLiveEditsAndPresence.anStudioEnabled && !!editorCore.id },
  );
  const reportReviewComment = useMemo<ReportReviewComment | null>(() => {
    const role = designRole?.role;
    if (!editorLiveEditsAndPresence.anStudioEnabled || !role) return null;
    return (surface) =>
      trackAppEventRelay("app_review_commented", { role, surface });
  }, [designRole?.role, editorLiveEditsAndPresence.anStudioEnabled]);
  const [switchTarget, setSwitchTarget] = useState<EditorMode | null>(null);
  const [turnResolver, setTurnResolver] = useState<
    ((go: boolean) => void) | null
  >(null);
  const pendingCount = useRef(0);
  pendingCount.current = pendingChanges.changes.length;
  const anStudioOn = editorLiveEditsAndPresence.anStudioEnabled;
  useEffect(() => {
    if (!anStudioOn) return;
    let waiting: ((go: boolean) => void) | null = null;
    const unregister = registerBeforeAgentTurnGate(() => {
      if (pendingCount.current === 0) return true;
      waiting?.(false);
      return new Promise<boolean>((resolve) => {
        waiting = resolve;
        setTurnResolver(() => resolve);
      });
    });
    return () => {
      unregister();
      waiting?.(false);
    };
  }, [anStudioOn]);
  const boot = useDesignEditorBoot({
    designLoading: editorGenerationAndAccess.designLoading,
    canvasImagesReady,
    hasDesign: Boolean(editorGenerationAndAccess.design),
    pendingGenerationActive: editorGenerationAndAccess.pendingGenerationActive,
    shellMode: editorCore.shellMode,
    designAccessStatusLoading:
      editorGenerationAndAccess.designAccessStatusLoading,
    designAccessStatusSettled:
      Boolean(editorGenerationAndAccess.designAccessStatus) ||
      Boolean(editorGenerationAndAccess.designAccessStatusError),
    sourceMetadata: editorGenerationAndAccess.sourceMetadata,
    activeFileId: editorCore.activeFileId,
    sourceLoader: editorGenerationAndAccess.sourceLoader,
  });
  const view = useDesignEditorView({
    canvasImagesReady,
    bootLoading: boot.loading,
    pendingChanges,
    appFramePreview,
    switchTarget,
    setSwitchTarget,
    turnResolver,
    setTurnResolver,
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
    editorScreenChangeHandlers,
    editorClipboard,
    editorLayoutAndStructure,
    editorEditCommands,
    editorModes,
    editorExportAndHandoff,
    editorLayerModels,
    editorScreenInspector,
    editorLayerActions,
    editorSourceAndSync,
    editorScreenRendering,
  });
  return (
    <DesignStylesheetsContext.Provider
      value={designStylesheetsKey(editorFilesAndSaving.files)}
    >
      <AgentChatContextBookkeeping
        enabled={editorCore.isSignedIn}
        presentRef={editorToolsAndVectors.composerContextHasOurKeyRef}
      />
      <DesignBootingContext.Provider value={boot.screenUp}>
        <ReviewAgentProvider
          controller={reviewAgent.enabled ? reviewAgent : null}
        >
          <FramePinSourcesContext.Provider
            value={pendingChanges.elementsByFrame ?? NO_FRAME_ELEMENTS}
          >
            <FramePinRunIdsContext.Provider
              value={pendingChanges.captureRunIdByFrame ?? NO_FRAME_RUN_IDS}
            >
              <ReviewCommentEventContext.Provider value={reportReviewComment}>
                {view}
              </ReviewCommentEventContext.Provider>
            </FramePinRunIdsContext.Provider>
          </FramePinSourcesContext.Provider>
        </ReviewAgentProvider>
      </DesignBootingContext.Provider>
      {boot.screenUp ? (
        <div className="fixed inset-0 z-[200] bg-surface-canvas">
          <DesignEditorLoading
            label={editorCore.t("home.openingDesign")}
            value={boot.progress}
          />
        </div>
      ) : null}
    </DesignStylesheetsContext.Provider>
  );
}
