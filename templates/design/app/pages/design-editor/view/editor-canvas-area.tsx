import { openAgentSidebar } from "@agent-native/toolkit/app/shared";
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import {
  Callout,
  CalloutActions,
  CalloutText,
} from "@agent-native/toolkit/ui/base-ui/callout";
import type { AppFramePreview } from "@shared/live-patch";

import { CanvasContextMenu } from "@/components/design/CanvasContextMenu";
import { FusionAppBanner } from "@/components/design/FusionAppBanner";
import { GenerationStatusCard } from "@/components/design/GenerationStatusCard";
import { ReadOnlyDesignBanner } from "@/components/design/ReadOnlyDesignBanner";
import { readSystemClipboard } from "@/lib/design-clipboard";
import { hasExplicitOverviewZoomCommand as hasExplicitOverviewZoomCommandFromSearchParams } from "@/lib/design-editor-route";
import { cn } from "@/lib/utils";

import { bridgeSourceIdForCodeLayerNode } from "../code-layer-state";
import type { EditorActiveScreenAndGeometry } from "../domains/use-editor-active-screen-and-geometry";
import type { EditorCanvasAndScreens } from "../domains/use-editor-canvas-and-screens";
import type { EditorClipboard } from "../domains/use-editor-clipboard";
import type { EditorContentAndComponents } from "../domains/use-editor-content-and-components";
import type { EditorCore } from "../domains/use-editor-core";
import type { EditorEditCommands } from "../domains/use-editor-edit-commands";
import type { EditorExportAndHandoff } from "../domains/use-editor-export-and-handoff";
import type { EditorFilesAndSaving } from "../domains/use-editor-files-and-saving";
import type { EditorGenerationAndAccess } from "../domains/use-editor-generation-and-access";
import type { EditorHistory } from "../domains/use-editor-history";
import type { EditorLayerActions } from "../domains/use-editor-layer-actions";
import type { EditorLayerModels } from "../domains/use-editor-layer-models";
import type { EditorLayoutAndStructure } from "../domains/use-editor-layout-and-structure";
import type { EditorLiveEditsAndPresence } from "../domains/use-editor-live-edits-and-presence";
import type { EditorModes } from "../domains/use-editor-modes";
import type { EditorScreenChangeHandlers } from "../domains/use-editor-screen-change-handlers";
import type { EditorScreenInspector } from "../domains/use-editor-screen-inspector";
import type { EditorScreenRendering } from "../domains/use-editor-screen-rendering";
import type { EditorSelectionAndStyles } from "../domains/use-editor-selection-and-styles";
import type { EditorSourceAndSync } from "../domains/use-editor-source-and-sync";
import type { EditorToolsAndVectors } from "../domains/use-editor-tools-and-vectors";
import { rightInspectorCanvasInset } from "../minimal-inspector";
import { isScreenRootElementInfo } from "../selection-state";
import { getSingleScreenCreationTool } from "../tool-state";
import type { DesignData } from "../types";
import { renderOverviewCanvas } from "./overview-canvas";
import { renderSingleScreenCanvas } from "./single-screen-canvas";

const HOST_CHAT_HIDDEN_CANVAS_ACTIONS = ["explore-with-agent"] as const;
export function renderEditorCanvasArea({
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
  id,
  design,
  leftChromeOverlayInset,
  rightSidebarVisible,
  chromeInsetLeft,
  appFramePreview,
}: {
  appFramePreview: Readonly<Record<string, AppFramePreview>>;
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
  editorScreenChangeHandlers: EditorScreenChangeHandlers;
  editorClipboard: EditorClipboard;
  editorLayoutAndStructure: EditorLayoutAndStructure;
  editorEditCommands: EditorEditCommands;
  editorModes: EditorModes;
  editorExportAndHandoff: EditorExportAndHandoff;
  editorLayerModels: EditorLayerModels;
  editorScreenInspector: EditorScreenInspector;
  editorLayerActions: EditorLayerActions;
  editorSourceAndSync: EditorSourceAndSync;
  editorScreenRendering: EditorScreenRendering;
  id: string;
  design: DesignData;
  leftChromeOverlayInset: string | undefined;
  rightSidebarVisible: boolean;
  chromeInsetLeft: number;
}) {
  const {
    activeFileId,
    viewMode,
    initialSearchParams,
    activeTool,
    hoveredElement,
    runtimeStructureInsertRequest,
    selectedElement,
    t,
    isVisualEditSurface,
    hostOwnsChrome,
    pendingVisualEditPublicationFailed,
    overviewInteractScreenId,
    hostChat,
  } = editorCore;
  const {
    selectedLayerIdsState,
    rightSidebarWidth,
    menuClipboardReadIdRef,
    setHasSystemClipboardImages,
    hasSystemClipboardImages,
    minimalUi,
    floatingTopChromeHeight,
  } = editorHistory;
  const {
    canEditDesign,
    generating,
    pendingGenerationActive,
    generationIssue,
    generationIssueIsNotice,
    retryablePrompt,
    handleRetryGeneration,
    designAccessRole,
    pinMode,
    canCommentDesign,
  } = editorGenerationAndAccess;
  const { layoutGrids, localhostPreviewTokenQuery, liveScreenSnapshotsById } =
    editorFilesAndSaving;
  const {
    activeScreenSnapshotOnly,
    activeOverviewScreen,
    effectiveLiveEditRegistrationCapabilitiesByScreenId,
    publicVisualEditConnectionId,
    activeFile,
  } = editorActiveScreenAndGeometry;
  const { hoveredElementScreenId, handleCanvasBackgroundClick } =
    editorCanvasAndScreens;
  const {
    selectedCodeLayerNode,
    getContextCanvasPoint,
    canvasContainerRef,
    handleCanvasPointerMove,
    inspectorPopoverOpen,
    fullAppBuildingEnabled,
    fullAppBuildingResolved,
    handleFusionWoke,
    fusionApp,
  } = editorLiveEditsAndPresence;
  // Only a building or failed app shows a canvas notice.
  const showFusionAppBar = Boolean(
    fullAppBuildingEnabled && id && fusionApp && fusionApp.status !== "ready",
  );
  const {
    selectedElementAlreadyComponent,
    selectedElementInsideComponent,
    selectedInstanceActionNodeId,
    uiHidden,
    handleCreateComponentHotkey,
    handleGoToMainComponentMenuAction,
    handleSwapInstanceMenuAction,
    handleDetachInstanceMenuAction,
  } = editorContentAndComponents;
  const { selectedScreenIds } = editorToolsAndVectors;
  const {
    canvasContextMenuRef,
    canvasLayerHitCandidates,
    handleContextMenuSelectLayer,
    setCanvasLayerHitCandidates,
    canEditActiveVisualScreen,
    handleRotateSelectionClockwise,
    handleFrameSelection,
  } = editorSelectionAndStyles;
  const {
    hasCanvasClipboard,
    menuClipboardFilesRef,
    lastWrittenClipboardMarkerRef,
    adoptDesignClipboardPayload,
    getCanvasClipboardEntries,
    handleContextMenuPaste,
    handleCopySelection,
    handlePasteOverSelection,
    handleGroupSelection,
    handlePasteToReplace,
  } = editorClipboard;
  const {
    runtimeStructureDeleteRequest,
    runtimeStructureRollbackRequest,
    canSuggestAutoLayout,
    commentsHidden,
    handleContextMenuAgentPreset,
    handleAddAutoLayout,
    handleDisableAutoLayout,
    handleSuggestAutoLayout,
    handleToggleUi,
    handleToggleComments,
  } = editorLayoutAndStructure;
  const {
    runtimeStructureMoveRequest,
    hasPropsClipboard,
    changeSelectedZIndex,
    handleCopyProps,
    handlePasteProps,
    handleFlipHorizontal,
    handleFlipVertical,
  } = editorEditCommands;
  const { responsiveInteractActive, interactBottomInset, handlePinToolToggle } =
    editorModes;
  const {
    handleBeginLayerRename,
    handleCopyAsPng,
    handleCopyCodingHandoff,
    handleSendCodingHandoff,
  } = editorExportAndHandoff;
  const {
    codeLayerOwnerByNodeId,
    effectiveCodeLayerState,
    canEditSelectedLiveLayer,
    canEditSingleSelectedLiveLayer,
    getSingleSelectedRenamableLayerId,
    designIsEmpty,
  } = editorLayerModels;
  const { canvasBackground } = editorScreenInspector;
  const {
    selectedActiveFileNodeIds,
    selectedDomLayerIds,
    selectedLayersUseCompatibleSourceBackend,
    selectedLayersInActiveFile,
    activeLayerLocked,
    activeLayerHidden,
    canToggleLockedForSelection,
    canToggleHiddenForSelection,
    handleToggleLockedForSelection,
    handleToggleHiddenForSelection,
    handleCopyLayerLink,
  } = editorLayerActions;
  const { handleBooleanSubtractSelection, hotkeys } = editorSourceAndSync;
  const selectionLocked = selectedLayerIdsState.some((id) =>
    effectiveCodeLayerState.lockedIds.has(id),
  );

  const activeScreenLayoutGridStep =
    activeFileId && layoutGrids[activeFileId]
      ? layoutGrids[activeFileId].size
      : 1;
  const activeScreenLiveEditRegistrationCapability = activeScreenSnapshotOnly
    ? undefined
    : ((activeOverviewScreen?.id
        ? effectiveLiveEditRegistrationCapabilitiesByScreenId[
            activeOverviewScreen.id
          ]
        : undefined) ??
      (activeOverviewScreen?.connectionId
        ? localhostPreviewTokenQuery.data?.connections?.[
            activeOverviewScreen.connectionId
          ]?.liveEditRegistrationCapability
        : undefined) ??
      (activeOverviewScreen?.connectionId === publicVisualEditConnectionId
        ? localhostPreviewTokenQuery.data?.liveEditRegistrationCapability
        : undefined));
  const activeScreenExternalSnapshotHtml = activeFile?.id
    ? liveScreenSnapshotsById[activeFile.id]?.html
    : undefined;
  const hasExplicitOverviewZoomCommand =
    viewMode === "overview" &&
    hasExplicitOverviewZoomCommandFromSearchParams(initialSearchParams);
  const activeSingleScreenCreationTool = getSingleScreenCreationTool({
    activeTool,
    viewMode,
    hasActiveFile: Boolean(activeFile),
  });
  const hoveredElementIsScreenRoot = isScreenRootElementInfo(hoveredElement);
  const hoveredScreenRootId = hoveredElementIsScreenRoot
    ? hoveredElementScreenId
    : null;
  const hoveredChildScreenId = hoveredElementIsScreenRoot
    ? null
    : hoveredElementScreenId;
  const canOfferBooleanSubtract =
    canEditDesign &&
    Boolean(activeFile) &&
    selectedLayerIdsState.length === selectedActiveFileNodeIds.length &&
    selectedActiveFileNodeIds.length >= 2;
  const canGroup =
    canEditDesign &&
    Boolean(activeFile) &&
    selectedDomLayerIds.length >= 1 &&
    selectedLayersInActiveFile &&
    selectedLayersUseCompatibleSourceBackend;

  const overviewScreenContentRenderKey = [
    runtimeStructureMoveRequest?.requestId ?? "",
    runtimeStructureInsertRequest?.requestId ?? "",
    runtimeStructureInsertRequest?.transactionId ?? "",
    runtimeStructureDeleteRequest?.requestId ?? "",
    runtimeStructureRollbackRequest?.requestId ?? "",
  ].join("|");
  const chromeInsetRight = rightInspectorCanvasInset({
    visible: rightSidebarVisible,
    width: rightSidebarWidth,
    minimalUi,
  });

  const selectedLayerId =
    selectedLayerIdsState.length === 1
      ? (selectedLayerIdsState[0] ?? null)
      : null;
  const selectedLayerNode = selectedLayerId
    ? codeLayerOwnerByNodeId.get(selectedLayerId)?.node
    : undefined;
  const selectedPenPathNodeId =
    (selectedCodeLayerNode
      ? bridgeSourceIdForCodeLayerNode(selectedCodeLayerNode)
      : selectedElement?.sourceId) ??
    (selectedLayerNode
      ? bridgeSourceIdForCodeLayerNode(selectedLayerNode)
      : selectedLayerId);

  return (
    <CanvasContextMenu
      previewChecks={{
        screenId:
          selectedScreenIds.length === 1 ? selectedScreenIds[0] : undefined,
        stress: t("layersPanel.stressText"),
        targets: t("layersPanel.checkTapZones"),
      }}
      ref={canvasContextMenuRef}
      hiddenActions={hostChat ? HOST_CHAT_HIDDEN_CANVAS_ACTIONS : undefined}
      selectedCount={selectedElement ? 1 : selectedScreenIds.length}
      selectedLayerCount={selectedLayerIdsState.length}
      layerCandidates={canvasLayerHitCandidates}
      onSelectLayer={handleContextMenuSelectLayer}
      hasClipboard={hasCanvasClipboard}
      hasPropsClipboard={hasPropsClipboard}
      isLocked={activeLayerLocked}
      isHidden={activeLayerHidden}
      labels={{
        selectLayer: t("designEditor.componentInstances.selectLayer"),
        layerKinds: {
          webgl: t("designEditor.componentInstances.layerKinds.webgl"),
          canvas: t("designEditor.componentInstances.layerKinds.canvas"),
          video: t("designEditor.componentInstances.layerKinds.video"),
          image: t("designEditor.componentInstances.layerKinds.image"),
          svg: t("designEditor.componentInstances.layerKinds.svg"),
          embed: t("designEditor.componentInstances.layerKinds.embed"),
          background: t(
            "designEditor.componentInstances.layerKinds.background",
          ),
          effect: t("designEditor.componentInstances.layerKinds.effect"),
        },
        goToMainComponent: t("designEditor.componentInstances.goToMain"),
        swapInstance: t("designEditor.componentInstances.swap"),
        detachInstance: t("designEditor.componentInstances.detach"),
        suggestAutoLayout: t("designEditor.autoLayoutSuggestion.menuLabel"),
        editWithAgent: t("canvasMenu.editWithAgent"),
        exploreWithAgent: t("canvasMenu.exploreWithAgent"),
        group: t("canvasMenu.group"),
        inspiration: t("canvasMenu.inspiration"),
        inspirationDescription: t("canvasMenu.inspirationDescription"),
        polish: t("canvasMenu.polish"),
        polishDescription: t("canvasMenu.polishDescription"),
        debug: t("canvasMenu.debug"),
        debugDescription: t("canvasMenu.debugDescription"),
        states: t("canvasMenu.states"),
        statesDescription: t("canvasMenu.statesDescription"),
        responsive: t("canvasMenu.responsive"),
        responsiveDescription: t("canvasMenu.responsiveDescription"),
        paste: t("canvasMenu.paste"),
        pasteOver: t("canvasMenu.pasteOver"),
        order: t("canvasMenu.order"),
        createComponent: t("canvasMenu.createComponent"),
        addAutoLayout: t("canvasMenu.addAutoLayout"),
        removeAutoLayout: t("canvasMenu.removeAutoLayout"),
        copyAs: t("canvasMenu.copyAs"),
        copyProps: t("canvasMenu.copyProps"),
        pasteProps: t("canvasMenu.pasteProps"),
        copyAsPng: t("canvasMenu.copyAsPng"),
        rotateClockwise: t("canvasMenu.rotateClockwise"),
        toggleUiShow: t("canvasMenu.toggleUiShow"),
        toggleUiHide: t("canvasMenu.toggleUiHide"),
        toggleCommentsShow: t("canvasMenu.toggleCommentsShow"),
        toggleCommentsHide: t("canvasMenu.toggleCommentsHide"),
        transform: t("layersPanel.transform"),
        booleanOperations: t("layersPanel.booleanOperations"),
        subtract: t("layersPanel.subtract"),
        pasteHere: t("layersPanel.pasteHere"),
        cut: t("designEditor.keyboardShortcuts.commands.cut"),
        duplicate: t("layersPanel.duplicate"),
        delete: t("layersPanel.delete"),
        copy: t("layersPanel.copy"),
        pasteToReplace: t("layersPanel.pasteToReplace"),
        bringForward: t("layersPanel.bringForward"),
        bringToFront: t("layersPanel.bringToFront"),
        sendBackward: t("layersPanel.sendBackward"),
        sendToBack: t("layersPanel.sendToBack"),
        arrangeUnavailable: t("layersPanel.arrangeUnavailable"),
        frameSelection: t("layersPanel.frameSelection"),
        rename: t("layersPanel.menuRename"),
        lock: t("layersPanel.menuLock"),
        unlock: t("layersPanel.menuUnlock"),
        hide: t("layersPanel.menuHide"),
        show: t("layersPanel.menuShow"),
        flipHorizontal: t("layersPanel.flipHorizontal"),
        flipVertical: t("layersPanel.flipVertical"),
        copyLink: t("layersPanel.copyLink"),
        sendTo: t("canvasMenu.sendTo"),
        sendToAgents: t("canvasMenu.sendToAgents"),
        copyAgentPrompt: t("canvasMenu.copyAgentPrompt"),
      }}
      // U4/U8: hasCanvasClipboard only reflects copies made in THIS
      // tab/window. Peek the live system clipboard right as the menu
      // opens so a copy made elsewhere is picked up before the
      // Paste/Paste-here items render — otherwise they stay disabled
      // until the user's first same-tab copy even though a real
      // clipboard payload is already sitting in the OS clipboard.
      onOpenChange={(open) => {
        if (!open) {
          setCanvasLayerHitCandidates([]);
          menuClipboardReadIdRef.current += 1;
          menuClipboardFilesRef.current = [];
          setHasSystemClipboardImages(false);
        }
        if (open) {
          const readId = ++menuClipboardReadIdRef.current;
          menuClipboardFilesRef.current = [];
          setHasSystemClipboardImages(false);
          void readSystemClipboard().then((contents) => {
            if (readId !== menuClipboardReadIdRef.current) return;
            if (
              contents?.design &&
              contents.design.markerText !==
                lastWrittenClipboardMarkerRef.current
            ) {
              adoptDesignClipboardPayload(
                contents.design.payload,
                contents.design.markerText,
                contents.design.plainText,
              );
            }
            menuClipboardFilesRef.current = contents?.files ?? [];
            setHasSystemClipboardImages(Boolean(contents?.files.length));
          });
        }
      }}
      canPasteHere={
        canEditDesign &&
        (hasCanvasClipboard || hasSystemClipboardImages) &&
        Boolean(activeFile)
      }
      canCopy={Boolean(
        selectedElement?.selector || selectedScreenIds.length > 0,
      )}
      canPaste={
        canEditDesign &&
        (hasCanvasClipboard || hasSystemClipboardImages) &&
        Boolean(activeFile)
      }
      canPasteOver={canEditDesign && hasCanvasClipboard && Boolean(activeFile)}
      canReorder={
        !selectionLocked &&
        (canEditDesign || canEditSingleSelectedLiveLayer) &&
        (Boolean(selectedElement) || selectedDomLayerIds.length > 0)
      }
      canRename={
        (canEditDesign || canEditSingleSelectedLiveLayer) &&
        Boolean(getSingleSelectedRenamableLayerId())
      }
      canToggleLocked={
        (canEditDesign || canEditSelectedLiveLayer) &&
        canToggleLockedForSelection
      }
      canToggleHidden={canEditActiveVisualScreen && canToggleHiddenForSelection}
      canCopyProps={Boolean(selectedElement)}
      canPasteProps={
        canEditActiveVisualScreen &&
        hasPropsClipboard &&
        Boolean(selectedElement)
      }
      canCopyAsPng={Boolean(
        canEditDesign &&
        (selectedElement ||
          (viewMode === "overview" && selectedScreenIds.length === 1)),
      )}
      canRotateClockwise={canEditDesign && Boolean(selectedElement)}
      canPasteToReplace={
        canEditDesign &&
        (menuClipboardFilesRef.current.length === 1 ||
          getCanvasClipboardEntries().length === 1) &&
        Boolean(selectedElement)
      }
      canFrameSelection={
        canEditDesign &&
        selectedDomLayerIds.length >= 1 &&
        selectedLayersInActiveFile
      }
      canCreateComponent={
        canEditDesign &&
        Boolean(selectedElement) &&
        !selectedElementAlreadyComponent &&
        !selectedElementInsideComponent
      }
      isComponentInstance={
        canEditDesign && Boolean(selectedInstanceActionNodeId)
      }
      canFlipHorizontal={canEditDesign && Boolean(selectedElement)}
      canFlipVertical={canEditDesign && Boolean(selectedElement)}
      canAddAutoLayout={
        canEditDesign &&
        selectedDomLayerIds.length >= 1 &&
        selectedLayersInActiveFile
      }
      canRemoveAutoLayout={
        canEditDesign &&
        selectedLayersInActiveFile &&
        Boolean(
          selectedElement?.isFlexContainer || selectedElement?.isGridContainer,
        )
      }
      canSuggestAutoLayout={canSuggestAutoLayout}
      disabledReasons={{
        ...(canEditDesign && !hasCanvasClipboard
          ? {
              "paste-over": t("canvasMenu.pasteUnavailable"),
              ...(hasSystemClipboardImages
                ? {}
                : { "paste-here": t("canvasMenu.pasteUnavailable") }),
            }
          : {}),
        ...(canEditDesign &&
        selectedElement &&
        menuClipboardFilesRef.current.length !== 1 &&
        getCanvasClipboardEntries().length !== 1
          ? {
              "paste-to-replace": t("canvasMenu.pasteToReplaceUnavailable"),
            }
          : {}),
        ...(canEditActiveVisualScreen && selectedElement && !hasPropsClipboard
          ? { "paste-props": t("canvasMenu.pastePropsUnavailable") }
          : {}),
        ...(canEditDesign &&
        selectedLayersInActiveFile &&
        !selectedElement?.isFlexContainer &&
        !selectedElement?.isGridContainer
          ? {
              "remove-auto-layout": t("canvasMenu.removeAutoLayoutUnavailable"),
            }
          : {}),
      }}
      isUiHidden={uiHidden}
      isCommentsHidden={commentsHidden}
      getCanvasPoint={getContextCanvasPoint}
      onPasteHere={(details) =>
        void handleContextMenuPaste(details.point ?? undefined)
      }
      onCut={
        selectionLocked || !hotkeys.onCut
          ? undefined
          : () => void hotkeys.onCut?.()
      }
      onDuplicate={hotkeys.onDuplicate}
      onDelete={selectionLocked ? undefined : hotkeys.onDelete}
      onCopy={handleCopySelection}
      onPaste={() => void handleContextMenuPaste()}
      onPasteOver={handlePasteOverSelection}
      onBringForward={() => changeSelectedZIndex("forward")}
      onBringToFront={() => changeSelectedZIndex("front")}
      onSendBackward={() => changeSelectedZIndex("backward")}
      onSendToBack={() => changeSelectedZIndex("back")}
      onRename={() => {
        const layerId = getSingleSelectedRenamableLayerId();
        if (layerId) handleBeginLayerRename(layerId);
      }}
      onToggleLocked={handleToggleLockedForSelection}
      onToggleHidden={handleToggleHiddenForSelection}
      onCopyProps={handleCopyProps}
      onPasteProps={handlePasteProps}
      onCopyAsPng={() => void handleCopyAsPng()}
      onRotateClockwise={handleRotateSelectionClockwise}
      onPasteToReplace={
        canEditDesign
          ? () => void handlePasteToReplace(menuClipboardFilesRef.current)
          : undefined
      }
      onFrameSelection={canEditDesign ? handleFrameSelection : undefined}
      onCreateComponent={
        canEditDesign ? handleCreateComponentHotkey : undefined
      }
      onAgentPreset={canEditDesign ? handleContextMenuAgentPreset : undefined}
      onGoToMainComponent={
        canEditDesign ? handleGoToMainComponentMenuAction : undefined
      }
      onSwapInstance={canEditDesign ? handleSwapInstanceMenuAction : undefined}
      onDetachInstance={
        canEditDesign ? handleDetachInstanceMenuAction : undefined
      }
      onFlipHorizontal={canEditDesign ? handleFlipHorizontal : undefined}
      onFlipVertical={canEditDesign ? handleFlipVertical : undefined}
      onAddAutoLayout={canEditDesign ? handleAddAutoLayout : undefined}
      onRemoveAutoLayout={
        canEditDesign ? () => handleDisableAutoLayout() : undefined
      }
      onSuggestAutoLayout={
        canSuggestAutoLayout ? handleSuggestAutoLayout : undefined
      }
      onToggleUi={handleToggleUi}
      onToggleComments={handleToggleComments}
      onExploreWithAgent={openAgentSidebar}
      onGroup={canGroup ? handleGroupSelection : undefined}
      onBooleanSubtract={
        canOfferBooleanSubtract ? handleBooleanSubtractSelection : undefined
      }
      onCopyLink={({ emptyCanvas }) => {
        const layerIds = selectedLayerIdsState.filter(
          (id) => !id.startsWith("__"),
        );
        handleCopyLayerLink(
          !emptyCanvas && layerIds.length === 1 ? layerIds[0] : undefined,
        );
      }}
      onSendTo={(target) =>
        target === "prompt"
          ? void handleCopyCodingHandoff()
          : void handleSendCodingHandoff(target)
      }
    >
      {designIsEmpty &&
      generationIssue &&
      !generating &&
      !pendingGenerationActive ? (
        <GenerationStatusCard
          issue={generationIssue}
          retryablePrompt={retryablePrompt?.prompt ?? null}
          canRetry={Boolean(retryablePrompt)}
          isNotice={generationIssueIsNotice}
          onRetry={handleRetryGeneration}
        />
      ) : viewMode === "overview" || activeFile ? (
        <div
          className="relative flex min-w-0 flex-1 flex-col overflow-hidden"
          style={
            responsiveInteractActive
              ? {
                  paddingLeft: leftChromeOverlayInset,
                  paddingTop: floatingTopChromeHeight || undefined,
                  background: canvasBackground || "var(--surface-canvas)",
                }
              : undefined
          }
        >
          {/* Breakpoint targeting controls live in the selected Screen
                    inspector section instead of over the canvas. */}
          <div
            ref={canvasContainerRef}
            data-design-canvas-container
            data-an-native-preview-inset-left={chromeInsetLeft}
            data-an-native-preview-inset-right={chromeInsetRight}
            className="relative min-w-0 flex-1 overflow-hidden bg-surface-canvas"
            style={
              {
                isolation: "isolate",
                willChange: "opacity",
                ...(responsiveInteractActive
                  ? { paddingBottom: interactBottomInset }
                  : {}),
                ...(canvasBackground
                  ? {
                      "--surface-canvas": canvasBackground,
                    }
                  : {}),
              } as React.CSSProperties
            }
            onPointerMove={handleCanvasPointerMove}
            onClick={handleCanvasBackgroundClick}
          >
            {/* Transparent shield that blocks pointer events reaching the
                    iframe when a portaled Radix popover (e.g. color picker) is
                    open. The iframe has its own event context so it receives
                    pointer events even when visually covered by the popover. */}
            {inspectorPopoverOpen && (
              <div
                aria-hidden="true"
                style={{
                  position: "absolute",
                  inset: 0,
                  zIndex: 10,
                  pointerEvents: "auto",
                }}
              />
            )}
            {!isVisualEditSurface &&
              (designAccessRole === "viewer" ||
                designAccessRole === "commenter") && (
                <ReadOnlyDesignBanner
                  pinMode={pinMode}
                  onCommentPin={
                    !hostOwnsChrome && canCommentDesign
                      ? handlePinToolToggle
                      : undefined
                  }
                />
              )}
            {/* The lab still gates the notice, messaging, publish and menus.
                Without it an editor only gets a silent wake on open, so a
                stopped app's frame loads instead of staying blank. */}
            {/* The server hands out the one-time build prompt to lab users, so a
                quiet banner must not mount while the lab is still loading. */}
            {id && fusionApp && fullAppBuildingResolved && (
              <FusionAppBanner
                designId={id}
                status={fusionApp.status}
                statusMessage={fusionApp.statusMessage}
                built={Boolean(fusionApp.previewUrl)}
                canSync={canEditDesign}
                quiet={!fullAppBuildingEnabled}
                onQuietWake={handleFusionWoke}
              />
            )}
            {pendingVisualEditPublicationFailed ? (
              <div
                data-design-visual-edit-publication-warning
                role="status"
                className={cn(
                  "pointer-events-none absolute inset-x-0 z-[70] flex justify-center px-4",
                  showFusionAppBar ? "top-28" : "top-16",
                )}
              >
                <Callout color="warning" className="pointer-events-auto">
                  <CalloutText>
                    {t("designEditor.toasts.codingHandoffError")}
                  </CalloutText>
                </Callout>
              </div>
            ) : null}
            {generationIssue &&
            !designIsEmpty &&
            !generating &&
            !pendingGenerationActive ? (
              <div
                role={generationIssueIsNotice ? "status" : "alert"}
                className="pointer-events-none absolute inset-x-0 top-16 z-[70] flex justify-center px-4"
              >
                <Callout
                  color={generationIssueIsNotice ? "warning" : "danger"}
                  className="pointer-events-auto"
                >
                  <CalloutText>{generationIssue}</CalloutText>
                  {retryablePrompt ? (
                    <CalloutActions>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={handleRetryGeneration}
                        color="gray"
                      >
                        {t("designEditor.tryAgain")}
                      </Button>
                    </CalloutActions>
                  ) : null}
                </Callout>
              </div>
            ) : null}
            {viewMode === "overview" ||
            (responsiveInteractActive &&
              overviewInteractScreenId === activeFileId) ? (
              <>
                {renderOverviewCanvas({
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
                  id,
                  design,
                  hasExplicitOverviewZoomCommand,
                  hoveredElementIsScreenRoot,
                  hoveredScreenRootId,
                  hoveredChildScreenId,
                  overviewScreenContentRenderKey,
                  chromeInsetLeft,
                  chromeInsetRight,
                  appFramePreview,
                  selectedPenPathNodeId,
                })}
              </>
            ) : (
              <>
                {renderSingleScreenCanvas({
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
                  editorLayerModels,
                  editorScreenInspector,
                  editorLayerActions,
                  editorScreenRendering,
                  editorSourceAndSync,
                  id,
                  design,
                  activeScreenLayoutGridStep,
                  activeScreenLiveEditRegistrationCapability,
                  activeScreenExternalSnapshotHtml,
                  activeSingleScreenCreationTool,
                  selectedPenPathNodeId,
                })}
              </>
            )}
          </div>
        </div>
      ) : null}
    </CanvasContextMenu>
  );
}
