import { openCommandMenu } from "@agent-native/toolkit/app/shared";
import type { AgentShareDestination } from "@agent-native/toolkit/sharing";
import {
  ButtonLink,
  IconButton,
} from "@agent-native/toolkit/ui/base-ui/button";
import { Spinner } from "@agent-native/toolkit/ui/base-ui/spinner";
import { Switch } from "@agent-native/toolkit/ui/base-ui/switch";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import { Toggle } from "@agent-native/toolkit/ui/base-ui/toggle";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";
import { Cross2Icon, ExternalLinkIcon, Link2Icon } from "@radix-ui/react-icons";
import type { AppFramePreview } from "@shared/live-patch";
import { maxPenCornerRadius } from "@shared/pen-path";
import { IconLayoutSidebar, IconDeviceFloppy } from "@tabler/icons-react";

import { BuildMenu } from "@/components/design/BuildMenu";
import { CodeViewButton } from "@/components/design/CodeViewDialog";
import { DesignEditorSkeleton } from "@/components/design/DesignEditorSkeleton";
import { AskAgentDock } from "@/components/design/editor/AskAgentBar";
import { DesignBottomToolbar } from "@/components/design/editor/DesignBottomToolbar";
import { DesignPresenceBar } from "@/components/design/editor/DesignPresenceBar";
import { DesignSpotlightHint } from "@/components/design/editor/DesignSpotlightHint";
import {
  DesignToolHint,
  DesignToolHintDock,
  resolveDesignToolHintTool,
} from "@/components/design/editor/DesignToolHint";
import { ShortcutTooltipContent } from "@/components/design/editor/shortcut-tooltip";
import { UrlScreenControls } from "@/components/design/editor/UrlScreenControls";
import { FusionAppEditsMenu } from "@/components/design/FusionAppEditsMenu";
import { FusionAppRunsMenu } from "@/components/design/FusionAppRunsMenu";
import { InviteCommenterButton } from "@/components/design/InviteCommenterButton";
import { KeyboardShortcutsDialog } from "@/components/design/KeyboardShortcutsDialog";
import type { LayersPanelNode } from "@/components/design/LayersPanel";
import { LiveContextMenu } from "@/components/design/LiveContextMenu";
import { NudgeAmountDialog } from "@/components/design/NudgeAmountDialog";
import { PendingChangesSwitchDialog } from "@/components/design/PendingChangesSwitchDialog";
import { QuestionFlow } from "@/components/design/QuestionFlow";
import { ReviewCommentsPanel } from "@/components/design/ReviewCommentsPanel";
import { ShareLivePreview } from "@/components/design/ShareLivePreview";
import { TurnSelectionNotice } from "@/components/design/TurnSelectionNotice";
import { DesignAccessScreen } from "@/components/DesignAccessScreen";
import { DesignCommandMenu } from "@/components/DesignCommandMenu";
import { SaveStatusIndicator } from "@/components/visual-editor/SaveStatusIndicator";
import { useDesignViewers } from "@/hooks/use-design-viewers";
import { useSpotlight } from "@/hooks/use-spotlight";
import { getDesignHostChannel } from "@/host/design-host-channel";
import { isDesignHostChatEmbed } from "@/lib/agent-chat";
import {
  DESIGN_IMPORT_FORMATS,
  importFormatsAccept,
} from "@/lib/design-import-file-picker";

import { appFrameOriginFor } from "./app-frame-origin";
import { announcingToolArmed } from "./canvas-tool-armed-event";
import { layoutMoveRefusalMessageKey } from "./commands/align-selection";
import { runAskAgentSubmit } from "./commands/ask-agent-submit";
import { resolveUrlScreen } from "./derive/url-screen";
import type { EditorActiveScreenAndGeometry } from "./domains/use-editor-active-screen-and-geometry";
import type { EditorCanvasAndScreens } from "./domains/use-editor-canvas-and-screens";
import type { EditorClipboard } from "./domains/use-editor-clipboard";
import type { EditorContentAndComponents } from "./domains/use-editor-content-and-components";
import type { EditorCore } from "./domains/use-editor-core";
import type { EditorEditCommands } from "./domains/use-editor-edit-commands";
import type { EditorExportAndHandoff } from "./domains/use-editor-export-and-handoff";
import type { EditorFilesAndSaving } from "./domains/use-editor-files-and-saving";
import type { EditorGenerationAndAccess } from "./domains/use-editor-generation-and-access";
import type { EditorHistory } from "./domains/use-editor-history";
import type { EditorLayerActions } from "./domains/use-editor-layer-actions";
import type { EditorLayerModels } from "./domains/use-editor-layer-models";
import type { EditorLayoutAndStructure } from "./domains/use-editor-layout-and-structure";
import type { EditorLiveEditsAndPresence } from "./domains/use-editor-live-edits-and-presence";
import type { EditorModes } from "./domains/use-editor-modes";
import type { EditorScreenChangeHandlers } from "./domains/use-editor-screen-change-handlers";
import type { EditorScreenInspector } from "./domains/use-editor-screen-inspector";
import type { EditorScreenRendering } from "./domains/use-editor-screen-rendering";
import type { EditorSelectionAndStyles } from "./domains/use-editor-selection-and-styles";
import type { EditorSourceAndSync } from "./domains/use-editor-source-and-sync";
import type { EditorToolsAndVectors } from "./domains/use-editor-tools-and-vectors";
import {
  LOCALHOST_COMPILED_SOURCE_EXTENSIONS,
  NO_LOCALHOST_WRITE_CONTENT_MESSAGE,
} from "./editor-constants";
import { buildSignInHrefForDesignIntent } from "./editor-helpers";
import { resolveLocalhostSourceWriteContent } from "./editor-state";
import { resolveScreenRoute } from "./interact-routes";
import { resolveLeftSidebarWidth } from "./left-sidebar-width";
import { shouldRenderDesignShareControl } from "./mcp-widget-write-capabilities";
import {
  hasMinimalInspectorSelection,
  isRightInspectorVisible,
  rightInspectorCanvasInset,
} from "./minimal-inspector";
import { mergePresenceUsers, viewingScreenNames } from "./presence-users";
import { shouldDisableExportsUntilCanvasFramesExist } from "./selection-state";
import { getDesignBottomToolbarMode } from "./tool-state";
import { type EditorMode } from "./types";
import type { PendingChangesState } from "./use-pending-changes";
import { renderEditorCanvasArea } from "./view/editor-canvas-area";
import { editorCommands } from "./view/editor-commands";
import { renderEditorDialogs } from "./view/editor-dialogs";
import { DesignFirstOutputNextStep } from "./view/first-output-next-step";
import {
  InteractPinBadges,
  useInteractBatchComposerHeader,
} from "./view/interact-batch";
import { InteractPickTag } from "./view/interact-pick-tag";
import { InteractSelectionToolbar } from "./view/interact-selection-toolbar";
import { renderLeftSidebar } from "./view/left-sidebar";
import { renderMinimalPageSwitcher } from "./view/minimal-page-switcher";
import {
  MobileCommentsSheet,
  renderMobileInspectorSheet,
} from "./view/mobile-inspector-sheet";
import { renderNodeRewriteAndLocalhostDialogs } from "./view/node-rewrite-and-localhost-dialogs";
import { renderPendingNodeRewriteButton } from "./view/pending-node-rewrite-button";
import { renderProjectMenu } from "./view/project-menu";
import { renderProjectTitleControl } from "./view/project-title-control";
import { renderPromptPopovers } from "./view/prompt-popovers";
import { renderInteractBrowserControls } from "./view/responsive-interact-toolbar";
import { renderRightRail } from "./view/right-rail";
import { renderRightSidebarActions } from "./view/right-sidebar-actions";
import { ShareControl } from "./view/share-control";
import { renderSignedOutPersistenceActions } from "./view/signed-out-persistence-actions";
import {
  shouldShowVisualEditApplyHint,
  VisualEditApplyHint,
} from "./view/visual-edit-apply-hint";
import { renderZoomMenu } from "./view/zoom-menu";
import { VisualEditWebMcp } from "./VisualEditWebMcp";

/* i18n-ignore */
/* i18n-ignore */
/* i18n-ignore */
/* i18n-ignore */

function getActiveFileId(file: { id: string } | undefined): string | undefined {
  return file?.id;
}

export function useDesignEditorView(editor: {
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
  canvasImagesReady: boolean;
  pendingChanges: PendingChangesState;
  appFramePreview: Readonly<Record<string, AppFramePreview>>;
  switchTarget: EditorMode | null;
  setSwitchTarget: (next: EditorMode | null) => void;
  turnResolver: ((go: boolean) => void) | null;
  setTurnResolver: (next: ((go: boolean) => void) | null) => void;
  bootLoading: boolean;
}) {
  const {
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
    canvasImagesReady,
    pendingChanges,
    appFramePreview,
    switchTarget,
    setSwitchTarget,
    turnResolver,
    setTurnResolver,
    bootLoading,
  } = editor;
  const {
    t,
    id,
    isSignedIn,
    sessionResolved,
    session,
    shellMode,
    embedded,
    isVisualEditSurface,
    widgetEmbed,
    minimalUiLocked,
    hostOwnsChrome,
    hostEmbeddedEditor,
    liveRoutePathsByScreenId,
    mode,
    activeTool,
    viewMode,
    selectedElement,
    textEditingState,
  } = editorCore;
  const {
    isBuilderDesignEmbed,
    builderPreviewUrl,
    leftSidebarWidth,
    rightSidebarWidth,
    minimalUi,
    isMobileViewport,
    commentsPanelOpen,
    setCommentsPanelOpen,
    handleInteractionStateChange,
  } = editorHistory;
  const {
    setRuntimeLayerSnapshotRequest,
    pinMode,
    reviewUnreadCount,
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
    pendingGenerationActive,
    generating,
    designLoading,
    designFetching,
    refetchDesign,
    designAccessStatus,
    designAccessStatusLoading,
    designAccessStatusError,
    design,
    canShareDesign,
    canEditDesign,
    canCommentDesign,
    canRenderAuthenticatedShare,
    liveCollaborationSaving,
    liveCollaborationEnabled,
    handleLiveCollaborationChange,
    canEditPublicLiveScreenUrl,
    updateScreenSourceMutation,
  } = editorGenerationAndAccess;
  const {
    postAuthIntent,
    editorPreferences,
    setEditorPreferences,
    getComponentExpectedFiles,
    pendingNodeRewriteByFile,
    documentColorFiles,
    tweaks,
    tweakSelections,
    handleTweakChange,
    designSourceType,
    overviewScreens,
    layoutGrids,
    handleLayoutGridChange,
    boardFileId,
    hasLocalhostScreens,
    editorShareUrl,
    canvasFrameGeometryById,
    unsavedChangeCount,
    retryUnsavedChanges,
    tweakMutationsEnabled,
    handleTokensApplied,
  } = editorFilesAndSaving;
  const { activeFile, activeScreenSnapshotOnly, activeOverviewScreen } =
    editorActiveScreenAndGeometry;
  const {
    currentUser,
    runtimeLayerSnapshotReadiness,
    handleCreateScreenFromPreset,
    activeUsers,
    agentPresent,
    agentActive,
    overviewActiveUsers,
    overviewAgentPresent,
    overviewAgentActive,
    activeContent,
  } = editorCanvasAndScreens;
  const {
    zoom,
    others,
    followingEmail,
    handleAvatarClick,
    startFollowing,
    clearFollowing,
    initialGenerationChromeLimited,
    activeRuntimeProjectionEligible,
    activeRuntimeSourceLocationUnavailable,
    sourceCapabilities,
    selectedComponentNodeId,
    componentDetailsReady,
    selectedComponentHasLocalOverrides,
    fullAppBuildingEnabled,
    anStudioEnabled,
    fusionApp,
  } = editorLiveEditsAndPresence;
  const {
    uiHidden,
    componentSwapPickerRequest,
    selectedElementAlreadyComponent,
    selectedElementInsideComponent,
    defaultComponentName,
    inspectCodeData,
    handleCreateComponent,
    handleGoToMainComponentMenuAction,
    selectedInstanceActionNodeId,
    handleComponentPropApplied,
    handleShaderSourceApplied,
    handleShaderSourceEdit,
    handleToggleMinimalUi,
  } = editorContentAndComponents;
  const {
    vectorEditingState,
    handleVectorEditExit,
    handleVectorCornerRadiusChange,
    handleMoveTool,
    handleShapeTool,
    scaleToolControls,
  } = editorToolsAndVectors;
  const {
    canEditActiveVisualScreen,
    applyLinkedComponentEdit,
    handleStyleChange,
    handleStylesChange,
    commitStylesByTarget,
  } = editorSelectionAndStyles;
  const { breakpointContext } = editorScreenChangeHandlers;
  const {
    handleApplyLayoutFlow,
    handleDisableAutoLayout,
    handleAlignSelection,
    alignAvailability,
    handleDistributeSelection,
    handleTidyUp,
    handleToggleAbsolutePosition,
    canTidyUp,
    handleAddAutoLayout,
  } = editorLayoutAndStructure;

  const {
    keyboardShortcutsOpen,
    nudgeAmountOpen,
    handleCloseNudgeAmount,
    responsiveInteractActive,
    handleModeChange,
    handlePinToolToggle,
    handleScreenReload,
    handleCloseKeyboardShortcuts,
    trackUndoableEdit,
  } = editorModes;
  const {
    pngExporting,
    svgExporting,
    handleCopyCodingHandoff,
    handleSendCodingHandoff,
    visualEditPromptResult,
    handleRenderExportPreview,
    handleInspectorExport,
  } = editorExportAndHandoff;
  const {
    selectedLayerIds,
    selectedInspectorElements,
    activeLayerPanelNodes,
    layerPanelFiles,
  } = editorLayerModels;
  const {
    selectedScreenGeometry,
    selectedScreenSource,
    handleScreenSourceChange,
    handleScreenUrlChange,
    handleSelectedScreenStyleChange,
    handleSelectedScreenStylesChange,
    canvasBackground,
    themedCanvasBackground,
    handleCanvasBackgroundChange,
    handleScreenGeometryChange,
    handleScreenHeightModeChange,
    selectedScreenElement,
    selectionColorScopes,
    readSelectionSubtreeColorStyles,
    handleSelectionColorChange,
    handleSelectionColorPickerOpenChange,
    canSelectSelectionColorTarget,
    handleSelectionColorTarget,
    activeScreenPreviewUrl,
    statesPanelProps,
  } = editorScreenInspector;
  const {
    pageStyles,
    pendingInspectorInteractionStateStyles,
    activeLayerHidden,
    activeScreenIsLocalSource,
    activeLocalhostRelPath,
    activeLocalhostWritablePath,
    activeLocalhostWriteExtension,
    activeLocalhostSourceSnapshotHtml,
    handleToggleHiddenForSelection,
    interactCapture,
    interactBatch,
    interactPickSource,
  } = editorLayerActions;
  const {
    frameToolDraws,
    setFrameToolDraws,
    handleFrameTool,
    handleTextTool,
    handlePenTool,
    handleHandTool,
    handleScaleTool,
    pendingVisualStyleNavigationBlocker,
    activeLocalhostConnectionId,
    activeLocalhostConnectionResult,
    componentRuntime,
    requestLocalhostWrite,
    localhostScreenConnections,
  } = editorSourceAndSync;
  const { applyToSourcePending, handleApplyToSource } = editorScreenRendering;
  const signInToShareHref = buildSignInHrefForDesignIntent("share");
  const canApplyPendingVisualEditsWithAgent =
    editorToolsAndVectors.canChatWithAgent;

  const shouldOpenShare = postAuthIntent === "share" && canShareDesign;
  const activeNodeRewriteProposal = activeFile
    ? (pendingNodeRewriteByFile.get(activeFile.id) ?? null)
    : null;
  const designBottomToolbarMode = getDesignBottomToolbarMode({
    isSignedIn,
    canEditDesign,
    canCommentDesign,
    hasActiveFile: Boolean(activeFile),
    scopedWidget: widgetEmbed,
  });
  const activeRuntimeSourceLocationSnapshotFailed =
    activeRuntimeProjectionEligible &&
    runtimeLayerSnapshotReadiness?.screenId === getActiveFileId(activeFile) &&
    runtimeLayerSnapshotReadiness?.readiness.status === "error";
  const pendingVisualStyleWarningOpen =
    pendingVisualStyleNavigationBlocker.state === "blocked";
  const exportsUnavailable = shouldDisableExportsUntilCanvasFramesExist({
    canvasFrameCount: Object.keys(canvasFrameGeometryById).length,
    generating,
    pendingGenerationActive,
  });
  // The coding handoff is Design's agent prompt; until the canvas has frames
  // there is nothing to hand off, and the shared read prompt stands in.
  const designShareSendTo = exportsUnavailable
    ? undefined
    : {
        openInAgent: (destination: AgentShareDestination) =>
          void handleSendCodingHandoff(destination),
        copyAgentPrompt: handleCopyCodingHandoff,
      };
  const designShareTabs = {
    shareLabel: "Share link" /* i18n-ignore share tab label */,
    defaultValue: "share",
    tabs: [
      ...(hasLocalhostScreens &&
      sessionResolved &&
      (!isSignedIn || canEditDesign)
        ? [
            {
              value: "live-collaboration",
              label: t("designEditor.liveCollaboration.title"),
              content: isSignedIn ? (
                <div className="flex items-center justify-between gap-4 py-1">
                  <div className="min-w-0">
                    <div className="type-label text-fg">
                      {t("designEditor.liveCollaboration.title")}
                    </div>
                    {liveCollaborationSaving ? (
                      <p className="type-caption text-fg-muted">
                        {t("designEditor.liveCollaboration.saving")}
                      </p>
                    ) : null}
                  </div>
                  <Tooltip>
                    <TooltipTrigger
                      render={
                        <Switch
                          checked={liveCollaborationEnabled}
                          disabled={liveCollaborationSaving}
                          aria-label={t("designEditor.liveCollaboration.title")}
                          onCheckedChange={(enabled) =>
                            void handleLiveCollaborationChange(enabled)
                          }
                        />
                      }
                    />
                    <TooltipPopup>
                      {t("designEditor.liveCollaboration.description")}
                    </TooltipPopup>
                  </Tooltip>
                </div>
              ) : (
                <div className="flex justify-end py-1">
                  <ButtonLink href={signInToShareHref} size="sm">
                    {t("designEditor.signUpToShareLiveCanvas")}
                  </ButtonLink>
                </div>
              ),
            },
          ]
        : []),
    ],
  };

  const selectedScreenLayoutGrid = selectedScreenGeometry
    ? (layoutGrids[selectedScreenGeometry.id] ?? null)
    : null;
  const addLocalhostScreenConnectionId =
    designSourceType === "localhost"
      ? activeLocalhostConnectionId ||
        localhostScreenConnections[0]?.connectionId
      : undefined;

  const activeLocalhostRouteIsWritable = Boolean(activeLocalhostWritablePath);
  const activeLocalhostSourceWriteContent = resolveLocalhostSourceWriteContent({
    extension: activeLocalhostWriteExtension,
    persistedContent: activeContent,
    liveSnapshotHtml: activeLocalhostSourceSnapshotHtml,
  });
  const activeLocalhostRouteIsCompiledSource =
    activeScreenIsLocalSource &&
    Boolean(activeLocalhostRelPath) &&
    LOCALHOST_COMPILED_SOURCE_EXTENSIONS.has(activeLocalhostWriteExtension);

  const spotlight = useSpotlight(id ?? "");
  const previousViewers = useDesignViewers(
    id ?? "",
    currentUser
      ? {
          avatarUrl: currentUser.avatarUrl,
          color: currentUser.color,
        }
      : null,
  );

  const interactComposerHeader = useInteractBatchComposerHeader(
    mode === "interact",
    interactBatch,
  );

  if (!id) return null;

  if (
    designLoading ||
    !canvasImagesReady ||
    (!design &&
      (pendingGenerationActive ||
        shellMode ||
        designAccessStatusLoading ||
        (!designAccessStatus && !designAccessStatusError)))
  ) {
    if (bootLoading) return null;
    return (
      <DesignEditorSkeleton
        embedded={embedded}
        pendingGeneration={pendingGenerationActive}
      />
    );
  }

  if (!design) {
    return (
      <DesignAccessScreen
        designId={id}
        reloading={designFetching}
        onReload={() => void refetchDesign()}
        loading={<DesignEditorSkeleton embedded={embedded} />}
      />
    );
  }

  const questionFlowActive = pendingQuestionsVisible;

  const projectMenu = renderProjectMenu({
    design,
    widgetEmbed,
    editorCore,
    editorHistory,
    editorGenerationAndAccess,
    editorFilesAndSaving,
    editorActiveScreenAndGeometry,
    editorLiveEditsAndPresence,
    editorClipboard,
    editorLayoutAndStructure,
    editorEditCommands,
    editorModes,
    editorExportAndHandoff,
    editorSourceAndSync,
  });

  const projectTitleControl = renderProjectTitleControl({
    editorCore,
    editorGenerationAndAccess,
    editorFilesAndSaving,
    design,
  });

  const minimalUiToggleLabel = minimalUi
    ? t("designEditor.columnHead.showFilePanel")
    : t("designEditor.columnHead.hideFilePanel");
  const minimalUiToggle = minimalUiLocked ? null : (
    <Tooltip>
      <TooltipTrigger
        render={
          <Toggle
            type="button"
            variant="ghost"
            color="gray"
            className="shrink-0"
            aria-label={minimalUiToggleLabel}
            pressed={minimalUi}
            data-design-minimal-toggle="ui"
            onPressedChange={handleToggleMinimalUi}
          />
        }
      >
        <IconLayoutSidebar />
      </TooltipTrigger>
      <ShortcutTooltipContent
        label={minimalUiToggleLabel}
        shortcut={"$mod+shift+\\"}
      />
    </Tooltip>
  );

  const renderZoomControl = (controlId: "toolbar" | "inspector") =>
    renderZoomMenu({
      editorCore,
      editorActiveScreenAndGeometry,
      editorCanvasAndScreens,
      editorFilesAndSaving,
      editorGenerationAndAccess,
      editorLayoutAndStructure,
      editorModes,
      editorScreenRendering,
      editorSourceAndSync,
      controlId,
    });

  const signedOutPersistenceActions = renderSignedOutPersistenceActions({
    editorCore,
    editorFilesAndSaving,
    signInToShareHref,
  });
  const renderPendingNodeRewriteControl = (compact: boolean) =>
    renderPendingNodeRewriteButton({
      editorCore,
      editorFilesAndSaving,
      editorModes,
      compact,
    });

  const fusionAppControl =
    !widgetEmbed &&
    anStudioEnabled &&
    fullAppBuildingEnabled &&
    id &&
    fusionApp?.status === "ready" &&
    !hostEmbeddedEditor ? (
      <>
        {canEditDesign ? <FusionAppRunsMenu designId={id} /> : null}
        {canEditDesign ? (
          <TurnSelectionNotice
            designId={id}
            selectionFile={
              activeFile?.id && selectedElement?.sourceId
                ? pendingChanges.anchorFileOf(
                    activeFile.id,
                    selectedElement.sourceId,
                  )
                : null
            }
          />
        ) : null}
        <FusionAppEditsMenu designId={id} />
        <CodeViewButton designId={id} />
      </>
    ) : null;
  const presenceControl = hostEmbeddedEditor ? null : (
    <DesignPresenceBar
      activeUsers={mergePresenceUsers(
        currentUser ? [currentUser] : [],
        activeUsers,
        overviewActiveUsers,
      )}
      agentPresent={agentPresent || overviewAgentPresent}
      agentActive={agentActive || overviewAgentActive}
      currentUserEmail={currentUser?.email}
      followingEmail={followingEmail}
      viewingByEmail={viewingScreenNames(others, layerPanelFiles)}
      previousViewers={previousViewers}
      spotlight={
        currentUser
          ? {
              state: spotlight.spotlighting
                ? "mine"
                : spotlight.session
                  ? "other"
                  : "idle",
              otherName: spotlight.session?.spotlighterName,
              requested: spotlight.session?.takeoverRequestedByMe ?? false,
              onSpotlightMe: spotlight.spotlightMe,
              onStop: spotlight.stopSpotlight,
              onRequestTakeover: spotlight.requestTakeover,
            }
          : undefined
      }
      onAvatarClick={handleAvatarClick}
      disableAgentClick
      className="shrink-0"
    />
  );

  const firstOutputActionsAvailable =
    !hostEmbeddedEditor &&
    !uiHidden &&
    (widgetEmbed
      ? shouldRenderDesignShareControl({
          widgetEmbed,
          canShareDesign,
          canRenderAuthenticatedShare,
        })
      : canRenderAuthenticatedShare);
  const nextStepShareActionEvent = "design:first-output-next-step-share";
  const openShare = () =>
    window.dispatchEvent(
      new CustomEvent(nextStepShareActionEvent, {
        detail: { tab: "share" },
      }),
    );
  const renderShareControl = (_dense: boolean, actionEvent?: string) => {
    if (hostEmbeddedEditor) return null;
    if (widgetEmbed) {
      if (
        !shouldRenderDesignShareControl({
          widgetEmbed,
          canShareDesign,
          canRenderAuthenticatedShare,
        })
      ) {
        return null;
      }
    } else if (!canRenderAuthenticatedShare) {
      return sessionResolved ? signedOutPersistenceActions : null;
    }

    if (
      anStudioEnabled &&
      (pendingChanges.changes.length > 0 || pendingChanges.status === "error")
    ) {
      return (
        <div className="flex shrink-0 items-center">
          <BuildMenu designId={id} pending={pendingChanges} />
        </div>
      );
    }

    return (
      <div className="flex shrink-0 items-center gap-1">
        {canEditDesign && activeOverviewScreen?.sourceType === "localhost" ? (
          <ShareLivePreview
            key={activeOverviewScreen.id}
            designId={id}
            fileId={activeOverviewScreen.id}
            tunnelUrl={activeOverviewScreen.tunnelUrl}
            liveCollaborationEnabled={liveCollaborationEnabled}
          />
        ) : null}
        {anStudioEnabled && fusionApp && design.accessRole === "editor" ? (
          <InviteCommenterButton designId={id} />
        ) : null}
        <ShareControl
          editorCore={editorCore}
          resourceType="design"
          resourceId={id}
          actionEvent={actionEvent}
          autoFocusInvite
          defaultOpen={shouldOpenShare}
          shareUrl={editorShareUrl}
          shareUrlLabel={t(
            hasLocalhostScreens
              ? "designEditor.liveCanvasLink"
              : "designEditor.shareEditorLink",
          )}
          shareTabs={designShareTabs}
          sendTo={designShareSendTo}
          popoverClassName="z-[100010]"
        />
      </div>
    );
  };

  const localPreviewRow =
    activeScreenIsLocalSource &&
    viewMode === "single" &&
    !activeScreenSnapshotOnly &&
    activeScreenPreviewUrl ? (
      <div className="flex min-w-0 items-center gap-1">
        <ButtonLink
          href={activeScreenPreviewUrl}
          target="_blank"
          rel="noopener noreferrer"
          variant="outline"
          color="gray"
          size="sm"
          className="min-w-0 flex-1 justify-start"
          aria-label={"Open local preview" /* i18n-ignore */}
          title={activeScreenPreviewUrl}
        >
          <Link2Icon />
          <span className="type-code min-w-0 flex-1 truncate">
            {activeScreenPreviewUrl}
          </span>
          <ExternalLinkIcon />
        </ButtonLink>
        {(activeLocalhostRouteIsWritable ||
          activeLocalhostRouteIsCompiledSource) &&
        canEditDesign &&
        id ? (
          activeLocalhostRouteIsCompiledSource ? (
            <Tooltip>
              <TooltipTrigger render={<span className="inline-flex" />}>
                <IconButton
                  variant="outline"
                  disabled
                  aria-label={t("designEditor.applyToSource")}
                  color="gray"
                >
                  <IconDeviceFloppy />
                </IconButton>
              </TooltipTrigger>
              <TooltipPopup side="bottom">
                {t("designEditor.applyToSourceUnavailableCompiled")}
              </TooltipPopup>
            </Tooltip>
          ) : (
            <Tooltip>
              <TooltipTrigger
                render={
                  <IconButton
                    variant="outline"
                    disabled={
                      applyToSourcePending || !activeLocalhostSourceWriteContent
                    }
                    aria-label={
                      applyToSourcePending
                        ? t("designEditor.writingToSource")
                        : t("designEditor.applyToSource")
                    }
                    onClick={handleApplyToSource}
                    color="gray"
                  />
                }
              >
                {applyToSourcePending ? <Spinner /> : <IconDeviceFloppy />}
              </TooltipTrigger>
              <TooltipPopup side="bottom">
                {!activeLocalhostSourceWriteContent
                  ? NO_LOCALHOST_WRITE_CONTENT_MESSAGE
                  : activeLocalhostRelPath
                    ? t("designEditor.applyToSourcePath", {
                        path: activeLocalhostRelPath,
                      })
                    : t("designEditor.applyToSource")}
              </TooltipPopup>
            </Tooltip>
          )
        ) : null}
      </div>
    ) : null;

  const commentsInSheet =
    isMobileViewport &&
    !minimalUi &&
    !hostOwnsChrome &&
    !uiHidden &&
    Boolean(editorToolsAndVectors.reviewCommentsPanelProps);
  const rightSidebarActions = renderRightSidebarActions({
    editorCore,
    editorHistory,
    renderPendingNodeRewriteControl,
    presenceControl,
    fusionAppControl,
    renderShareControl: (dense) =>
      renderShareControl(dense, nextStepShareActionEvent),
    localPreviewRow,
    commentsPanel:
      !bootLoading && editorToolsAndVectors.reviewCommentsPanelProps ? (
        <ReviewCommentsPanel
          {...editorToolsAndVectors.reviewCommentsPanelProps}
          onHide={() => setCommentsPanelOpen(false)}
        />
      ) : null,
    commentsInSheet,
    reviewUnreadCount,
  });
  const chromeControlsVisible = !initialGenerationChromeLimited;
  // Leaving Interact for Design needs a fresh runtime layer snapshot, same
  // as the Interact bar's own Edit button.
  const handleToolbarModeChange = (next: EditorMode) => {
    if (
      anStudioEnabled &&
      mode !== "interact" &&
      next === "interact" &&
      pendingChanges.changes.length > 0
    ) {
      setSwitchTarget(next);
      return;
    }
    if (mode === "interact" && next === "edit") {
      setRuntimeLayerSnapshotRequest(Date.now() + Math.random());
    }
    handleModeChange(next);
  };
  const answerTurn = (go: boolean) => {
    turnResolver?.(go);
    setTurnResolver(null);
  };
  const leaveForSwitchTarget = () => {
    if (switchTarget) handleModeChange(switchTarget);
    setSwitchTarget(null);
  };
  const toolbarZoomControl =
    !chromeControlsVisible || responsiveInteractActive
      ? null
      : renderZoomControl("toolbar");

  const interactBrowserControls = responsiveInteractActive
    ? renderInteractBrowserControls({
        editorActiveScreenAndGeometry,
        editorModes,
        activeScreenId: activeFile?.id ?? null,
      })
    : null;
  const activeUrlScreen =
    mode === "edit" &&
    !responsiveInteractActive &&
    !minimalUi &&
    !uiHidden &&
    !isVisualEditSurface &&
    !embedded
      ? resolveUrlScreen({
          screen: overviewScreens.find(
            (screen) => screen.id === activeFile?.id,
          ),
          fallbackSourceType: designSourceType,
          liveRoutePath: activeFile
            ? liveRoutePathsByScreenId[activeFile.id]
            : undefined,
        })
      : null;
  const urlScreenBar =
    !hostOwnsChrome && activeUrlScreen ? (
      <div
        data-design-url-screen-floating
        className="pointer-events-auto flex h-10 min-w-0 items-center rounded-popup border border-line bg-surface-raised px-2 shadow-elevation-4"
      >
        <UrlScreenControls
          screen={activeUrlScreen}
          onReload={handleScreenReload}
        />
      </div>
    ) : null;

  const leftContentWidth = resolveLeftSidebarWidth(leftSidebarWidth);
  const leftSidebarVisible = !hostOwnsChrome && !uiHidden && !minimalUi;
  const leftChromeOverlayInset = leftSidebarVisible
    ? `${leftContentWidth}px`
    : undefined;
  const minimalInspectorHasSelection = hasMinimalInspectorSelection({
    selectedElement,
    selectedLayerIds,
    selectedScreenGeometry,
  });
  // Below md the docked inspector panel is display:none and the Sheet below
  // carries it, so the panel must neither inset the canvas nor displace the
  // toolbar. Minimal UI floats the panel at every width instead.
  const rightSidebarVisible = isRightInspectorVisible({
    hostOwnsChrome,
    isMobileViewport,
    uiHidden,
    initialGenerationChromeLimited,
    responsiveInteractActive,
    minimalUi,
    minimalInspectorHasSelection,
  });
  const dockedInspectorInset = rightInspectorCanvasInset({
    visible: rightSidebarVisible,
    width: rightSidebarWidth,
    minimalUi,
  });
  const chromeInsetLeft = leftSidebarVisible ? leftContentWidth : 0;
  const toolHintTool = resolveDesignToolHintTool({
    activeTool,
    mode,
    pinMode,
    canEditDesign,
    vectorEditing: Boolean(vectorEditingState),
  });
  const toolHintDone =
    toolHintTool === "nodeEdit"
      ? handleVectorEditExit
      : toolHintTool === "pen"
        ? () => {
            window.dispatchEvent(
              new KeyboardEvent("keydown", {
                key: "Enter",
                bubbles: true,
                cancelable: true,
              }),
            );
            handleMoveTool();
          }
        : handleMoveTool;
  const leftDrawerCoversCanvas = isMobileViewport && leftSidebarVisible;
  const selectedRouteScreen = overviewScreens.find(
    (screen) => screen.id === selectedScreenGeometry?.id,
  );
  const alignDisabledReasonKey = alignAvailability.canAlign
    ? null
    : layoutMoveRefusalMessageKey(alignAvailability.blocker);
  const alignDisabledReason = alignDisabledReasonKey
    ? t(alignDisabledReasonKey)
    : undefined;
  const copiesFrameId = activeFile?.id;
  const copiesNodeId = selectedElement?.sourceId;
  const selectedMarks =
    anStudioEnabled &&
    canEditActiveVisualScreen &&
    copiesFrameId &&
    copiesNodeId
      ? pendingChanges.designSystemMarks(copiesFrameId, copiesNodeId)
      : undefined;
  const designSystem =
    copiesFrameId && copiesNodeId && selectedMarks
      ? {
          ...selectedMarks,
          onVariantChange: (variant: string) =>
            pendingChanges.setVariant(copiesFrameId, copiesNodeId, variant),
          onTokenChange: (property: string, cssVar: string) =>
            handleStyleChange(property, `var(${cssVar})`),
        }
      : undefined;
  const appCopies =
    anStudioEnabled &&
    canEditDesign &&
    copiesFrameId &&
    copiesNodeId &&
    pendingChanges.changes.some(
      (change) =>
        change.frameId === copiesFrameId && change.nodeId === copiesNodeId,
    )
      ? pendingChanges.copiesOf(copiesFrameId, copiesNodeId)
      : null;
  const selectedLayerName =
    selectedLayerIds.length === 1
      ? findLayerPanelNodeName(activeLayerPanelNodes, selectedLayerIds[0])
      : undefined;
  const selectedSourceAnchor =
    anStudioEnabled && fullAppBuildingEnabled && copiesFrameId && copiesNodeId
      ? pendingChanges.anchorOf(copiesFrameId, copiesNodeId)
      : null;
  const editPanelProps = {
    designSystem,
    codeSource:
      id && selectedSourceAnchor
        ? { designId: id, anchor: selectedSourceAnchor }
        : undefined,
    appFrameOrigin: appFrameOriginFor({
      designId: id,
      selectedScreenId: selectedScreenGeometry?.id,
      capturedFrames: editorModes.capturedFrames,
      appScreenId: editorModes.appScreenId,
      canEditDesign,
      openInInteract: editorModes.openAppFrameInInteract,
      deleteFrame: () => {
        const screenId = selectedScreenGeometry?.id;
        if (screenId)
          editorEditCommands.handleDeleteOverviewSelection([screenId], true);
      },
    }),
    appCopies:
      appCopies && copiesFrameId && copiesNodeId
        ? {
            ...appCopies,
            onJustThisOneChange: (on: boolean) => {
              if (
                !pendingChanges.setJustThisOne(copiesFrameId, copiesNodeId, on)
              )
                toast.add({
                  type: "error",
                  title: t("designEditor.build.justThisOneFailed"),
                });
            },
          }
        : null,
    selectedElement,
    selectedLayerName,
    textEditingState,
    selectionHidden: activeLayerHidden,
    onToggleSelectionHidden: canEditActiveVisualScreen
      ? handleToggleHiddenForSelection
      : undefined,
    readOnly: !canEditActiveVisualScreen,
    selectedElements: selectedInspectorElements,
    selectedScreenGeometry,
    selectedScreenRoute: selectedRouteScreen
      ? resolveScreenRoute(
          selectedRouteScreen,
          liveRoutePathsByScreenId[selectedRouteScreen.id],
        )
      : undefined,
    selectedScreenLayoutGrid,
    onLayoutGridChange: canEditDesign ? handleLayoutGridChange : undefined,
    canvasBackground,
    canvasBackgroundFallback: themedCanvasBackground,
    onCanvasBackgroundChange: canEditDesign
      ? handleCanvasBackgroundChange
      : undefined,
    onScreenGeometryChange: canEditDesign
      ? handleScreenGeometryChange
      : undefined,
    onScreenHeightModeChange: canEditDesign
      ? handleScreenHeightModeChange
      : undefined,
    selectedScreenSource,
    sourceLocationUnavailable: activeRuntimeSourceLocationUnavailable,
    sourceLocationSnapshotFailed: activeRuntimeSourceLocationSnapshotFailed,
    localhostConnections: activeLocalhostConnectionResult?.connections,
    onScreenSourceChange: canEditDesign ? handleScreenSourceChange : undefined,
    onScreenUrlChange: canEditPublicLiveScreenUrl
      ? handleScreenUrlChange
      : undefined,
    screenSourcePending: updateScreenSourceMutation.isPending,
    pageStyles,
    selectedScreenElement,
    onSelectedScreenStyleChange: canEditActiveVisualScreen
      ? handleSelectedScreenStyleChange
      : undefined,
    onSelectedScreenStylesChange: canEditActiveVisualScreen
      ? handleSelectedScreenStylesChange
      : undefined,
    vectorPointSelected:
      vectorEditingState?.selectedAnchorIndex !== null &&
      vectorEditingState?.selectedAnchorIndex !== undefined,
    vectorPointRadius: (() => {
      if (!vectorEditingState) return null;
      const selectedIndex = vectorEditingState.selectedAnchorIndex;
      if (selectedIndex === null || vectorEditingState.primitiveSource) {
        return null;
      }
      const max = maxPenCornerRadius(vectorEditingState.path, selectedIndex);
      if (max === null) return null;
      return {
        value: vectorEditingState.path.nodes[selectedIndex]?.cornerRadius ?? 0,
        max,
      };
    })(),
    onVectorPointRadiusChange: canEditDesign
      ? (value: number, meta?: { phase?: "preview" | "commit" | "cancel" }) =>
          handleVectorCornerRadiusChange(
            value,
            meta?.phase === "preview"
              ? "preview"
              : meta?.phase === "cancel"
                ? "cancel"
                : "commit",
          )
      : undefined,
    selectionColorScopes,
    readSubtreeColorStyles: readSelectionSubtreeColorStyles,
    onSelectionColorTarget: handleSelectionColorTarget,
    canSelectSelectionColorTarget,
    onSelectionColorChange: canEditActiveVisualScreen
      ? handleSelectionColorChange
      : undefined,
    onSelectionColorPickerOpenChange: canEditActiveVisualScreen
      ? handleSelectionColorPickerOpenChange
      : undefined,
    viewMode,
    mode,
    files: documentColorFiles,
    tweaks,
    tweakValues: tweakSelections,
    onTweakChange:
      canEditDesign && tweakMutationsEnabled ? handleTweakChange : undefined,
    activeTool,
    scaleToolControls: canEditDesign ? scaleToolControls : undefined,
    onCreateScreenFromPreset: canEditDesign
      ? handleCreateScreenFromPreset
      : undefined,
    zoom,
    inspectorGridDebug: import.meta.env.DEV
      ? editorPreferences.inspectorGridDebug
      : false,
    onInspectorGridDebugChange: import.meta.env.DEV
      ? (inspectorGridDebug: boolean) =>
          setEditorPreferences({
            ...editorPreferences,
            inspectorGridDebug,
          })
      : undefined,
    activeContent,
    pendingInteractionStateStyles: pendingInspectorInteractionStateStyles,
    activeFileUpdatedAt: activeFile?.updatedAt ?? null,
    getComponentExpectedFiles,
    componentDetailsReady,
    componentSwapPickerRequest,
    onComponentPropApplied: handleComponentPropApplied,
    onShaderSourceApplied: handleShaderSourceApplied,
    onShaderSourceEdit: handleShaderSourceEdit,
    onStyleChange: handleStyleChange,
    onStylesChange: handleStylesChange,
    onStylesChangeByTarget: commitStylesByTarget,
    trackUndoableEdit,
    onTokensApplied: handleTokensApplied,
    breakpointContext,
    onExport: handleInspectorExport,
    onRenderExportPreview: handleRenderExportPreview,
    exporting: pngExporting || svgExporting,
    designId: id,
    fileId: activeFile?.id,
    boardFileId,
    componentNodeId: selectedComponentNodeId,
    componentRuntime,
    requestLocalhostWrite,
    componentInstanceHasLocalOverrides: selectedComponentHasLocalOverrides,
    onResetComponentInstanceOverrides:
      id && activeFile?.id && selectedComponentHasLocalOverrides
        ? (nodeId: string) =>
            applyLinkedComponentEdit(activeFile.id, nodeId, {
              kind: "resetOverrides",
            })
        : undefined,
    onGoToMainComponent: selectedInstanceActionNodeId
      ? handleGoToMainComponentMenuAction
      : undefined,
    onRestoreComponent:
      canEditDesign && id && activeFile?.id
        ? (nodeId: string) =>
            applyLinkedComponentEdit(activeFile.id, nodeId, {
              kind: "restoreMain",
            })
        : undefined,
    sourceCapabilities,
    selectedElementAlreadyComponent,
    onCreateComponent:
      id &&
      selectedElement &&
      !selectedElementAlreadyComponent &&
      !selectedElementInsideComponent
        ? handleCreateComponent
        : undefined,
    defaultComponentName,
    inspectCode: inspectCodeData,
    statesPanelProps,
    onAlignSelection: canEditDesign ? handleAlignSelection : undefined,
    alignSelectionDisabled: !alignAvailability.canAlign,
    alignSelectionDisabledReason: alignDisabledReason,
    onDistributeSelection: canEditDesign
      ? handleDistributeSelection
      : undefined,
    onTidyUp: canEditDesign ? handleTidyUp : undefined,
    onToggleAbsolutePosition: canEditDesign
      ? handleToggleAbsolutePosition
      : undefined,
    tidyUpAvailable: canTidyUp,
    onAddAutoLayout: canEditDesign ? handleAddAutoLayout : undefined,
    onDisableAutoLayout: canEditDesign ? handleDisableAutoLayout : undefined,
    onApplyLayoutFlow: canEditDesign ? handleApplyLayoutFlow : undefined,
    onInteractionStateChange: handleInteractionStateChange,
  };

  return (
    <div
      data-design-editor
      className="relative flex h-full flex-col overflow-hidden bg-surface-canvas"
    >
      <DesignCommandMenu
        editorCommands={() =>
          editorCommands(editor, {
            alignDisabledReason,
            changeMode: handleToolbarModeChange,
            share: firstOutputActionsAvailable ? openShare : undefined,
          })
        }
      />
      {id ? (
        <VisualEditWebMcp
          getPrompt={visualEditPromptResult}
          isCurrentScreen={(designId, fileId) =>
            designId === id &&
            overviewScreens.some((screen) => screen.id === fileId)
          }
        />
      ) : null}
      {isBuilderDesignEmbed && builderPreviewUrl && (
        <div className="absolute inset-0 z-50 flex flex-col bg-surface-canvas">
          <div className="flex h-10 shrink-0 items-center gap-2 border-b border-line-subtle bg-surface-app px-2">
            <span className="type-label flex-1 truncate">
              {t("designEditor.designPreview")}
            </span>
            <IconButton
              variant="ghost"
              color="gray"
              aria-label={t("designEditor.close")}
              onClick={() => {
                getDesignHostChannel().send({ type: "design:close" });
              }}
            >
              <Cross2Icon />
            </IconButton>
          </div>
          <iframe
            className="min-h-0 flex-1 border-0"
            src={builderPreviewUrl}
            title={t("designEditor.designPreview")}
            allow="fullscreen"
          />
        </div>
      )}
      <div className="flex-1 flex overflow-hidden relative">
        {renderLeftSidebar({
          editorCore,
          editorHistory,
          editorGenerationAndAccess,
          editorFilesAndSaving,
          editorCanvasAndScreens,
          editorLiveEditsAndPresence,
          editorContentAndComponents,
          editorSelectionAndStyles,
          editorClipboard,
          editorModes,
          editorExportAndHandoff,
          editorLayerModels,
          editorLayerActions,
          editorSourceAndSync,
          id,
          canApplyPendingVisualEditsWithAgent,
          projectMenu,
          projectTitleControl,
          saveStatus: chromeControlsVisible ? (
            <SaveStatusIndicator
              unsavedChangeCount={unsavedChangeCount}
              onRetry={retryUnsavedChanges}
            />
          ) : null,
          minimalUiToggle,
          leftContentWidth,
          leftSidebarVisible,
          agentComposerHeader: interactComposerHeader,
        })}

        {!hostOwnsChrome &&
          designBottomToolbarMode === "editor" &&
          design &&
          !questionFlowActive &&
          !leftDrawerCoversCanvas && (
            <div
              data-design-bottom-toolbar-dock
              className="pointer-events-none fixed bottom-4 z-[70] flex justify-center px-2 md:px-4"
              style={{ left: chromeInsetLeft, right: dockedInspectorInset }}
            >
              <AskAgentDock
                onArmImage={handleMoveTool}
                designId={id}
                available={
                  chromeControlsVisible &&
                  canApplyPendingVisualEditsWithAgent &&
                  isSignedIn &&
                  !hostEmbeddedEditor &&
                  !widgetEmbed &&
                  !isDesignHostChatEmbed()
                }
                selectedLayers={editorLayerModels.selectedLayerTargets}
                onSubmit={(prompt, layers, image) =>
                  runAskAgentSubmit(
                    {
                      designId: id,
                      designTitle: design.title,
                      activeFile,
                      layers,
                    },
                    prompt,
                    image,
                  )
                }
              >
                {(askAgent) => (
                  <DesignBottomToolbar
                    mode={mode}
                    pinMode={pinMode}
                    activeTool={activeTool}
                    hasActiveFile={Boolean(activeFile)}
                    frameToolDraws={frameToolDraws}
                    onFrameToolDrawsChange={setFrameToolDraws}
                    onMove={announcingToolArmed(handleMoveTool)}
                    onHand={announcingToolArmed(handleHandTool)}
                    onScale={announcingToolArmed(handleScaleTool)}
                    onFrame={announcingToolArmed(handleFrameTool)}
                    onText={announcingToolArmed(handleTextTool)}
                    onShape={announcingToolArmed(handleShapeTool)}
                    onPen={announcingToolArmed(handlePenTool)}
                    onCommentPin={announcingToolArmed(handlePinToolToggle)}
                    canComment={canCommentDesign}
                    onCommands={
                      isSignedIn && !hostEmbeddedEditor && !widgetEmbed
                        ? openCommandMenu
                        : undefined
                    }
                    onAskAgent={askAgent.onAskAgent}
                    askAgentActive={askAgent.askAgentActive}
                    onImage={askAgent.onImage}
                    imageActive={askAgent.imageActive}
                    interactControls={interactBrowserControls}
                    onSelectToEdit={interactCapture.toggleSelect}
                    selectCaptureDisabledReason={
                      interactCapture.selectCaptureDisabledReason
                    }
                    selectToEditActive={interactCapture.selectActive}
                    {...(canCommentDesign
                      ? {
                          onInteractComment: interactCapture.toggleComment,
                          interactCommentActive: interactCapture.commentActive,
                        }
                      : {})}
                    {...(canEditDesign
                      ? {
                          onCapture: interactCapture.capture,
                          refreshFrameName: interactCapture.refreshFrameName,
                        }
                      : {})}
                    onModeChange={handleToolbarModeChange}
                    showModeTabs
                    zoomControl={toolbarZoomControl}
                  />
                )}
              </AskAgentDock>
            </div>
          )}

        {!hostOwnsChrome && !questionFlowActive && !bootLoading ? (
          <DesignToolHintDock
            left={chromeInsetLeft}
            right={dockedInspectorInset}
          >
            <DesignSpotlightHint
              session={spotlight.session}
              followingEmail={followingEmail}
              inset={{ left: chromeInsetLeft, right: dockedInspectorInset }}
              onFollow={startFollowing}
              onStopFollowing={clearFollowing}
              onStopSpotlight={spotlight.stopSpotlight}
              onAnswer={spotlight.answer}
              onAnswerTakeover={spotlight.answerTakeover}
            />
            {toolHintTool ? (
              <DesignToolHint tool={toolHintTool} onDone={toolHintDone} />
            ) : null}
            {shouldShowVisualEditApplyHint({
              editorCore,
              editorFilesAndSaving,
              editorExportAndHandoff,
            }) ? (
              <VisualEditApplyHint
                editorCore={editorCore}
                editorHistory={editorHistory}
                editorFilesAndSaving={editorFilesAndSaving}
                editorModes={editorModes}
                editorExportAndHandoff={editorExportAndHandoff}
                canApplyPendingVisualEditsWithAgent={
                  canApplyPendingVisualEditsWithAgent
                }
              />
            ) : null}
          </DesignToolHintDock>
        ) : null}

        {mode === "interact" ? (
          <InteractPinBadges batch={interactBatch} />
        ) : null}
        {interactCapture.liveMenu ? (
          <LiveContextMenu
            menu={interactCapture.liveMenu}
            labels={{
              selectForAgent: t(
                "designEditor.interactCapture.liveMenu.selectForAgent",
              ),
              comment: t("designEditor.interactCapture.liveMenu.comment"),
              copyToDesign: t(
                "designEditor.interactCapture.liveMenu.copyToDesign",
              ),
            }}
            onSelectForAgent={interactCapture.pickLiveMenu}
            onComment={interactCapture.toggleComment}
            onCopyToDesign={() => interactCapture.capture("page")}
            onClose={interactCapture.closeLiveMenu}
          />
        ) : null}
        {mode === "interact" && interactCapture.pick ? (
          <>
            <InteractPickTag
              pick={interactCapture.pick}
              onSelectStep={interactCapture.selectPickStep}
            />
            {canEditDesign ? (
              <InteractSelectionToolbar
                pick={interactCapture.pick}
                batch={interactBatch}
                source={interactPickSource}
                onEditInDesign={() => handleToolbarModeChange("edit")}
                onClose={interactCapture.stopSelect}
              />
            ) : null}
          </>
        ) : null}

        {!hostOwnsChrome ? (
          <KeyboardShortcutsDialog
            open={keyboardShortcutsOpen}
            onClose={handleCloseKeyboardShortcuts}
          />
        ) : null}

        {!hostOwnsChrome ? (
          <NudgeAmountDialog
            open={nudgeAmountOpen}
            onClose={handleCloseNudgeAmount}
            nudgeAmounts={editorPreferences.nudge}
            onNudgeAmountsChange={(nudge) =>
              setEditorPreferences({ ...editorPreferences, nudge })
            }
          />
        ) : null}

        {questionFlowActive ? (
          <div
            className="relative mx-1 h-full min-w-0 flex-1 overflow-hidden rounded-popup bg-surface-app"
            style={{
              paddingLeft: leftChromeOverlayInset,
              paddingRight: dockedInspectorInset,
            }}
          >
            <QuestionFlow
              questions={pendingQuestions ?? []}
              onSubmit={handleQuestionsSubmit}
              onSkip={handleQuestionsSkip}
              title={pendingQuestionsTitle}
              description={pendingQuestionsDescription}
              skipLabel={pendingQuestionsSkipLabel}
              submitLabel={pendingQuestionsSubmitLabel}
              isSubmissionBlocked={pendingQuestionsSubmissionBlocked}
              providerStatus={pendingQuestionsProviderStatus}
              onRetryProviderStatus={retryPendingQuestionsProviderStatus}
            />
          </div>
        ) : (
          renderEditorCanvasArea({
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
            pendingCounts:
              pendingChanges.status === "error"
                ? "unknown"
                : pendingChanges.status === "ready"
                  ? pendingChanges.countsByFrame
                  : undefined,
          })
        )}

        {renderRightRail({
          editorCore,
          editorHistory,
          editorContentAndComponents,
          projectTitleControl,
          projectMenu: hostEmbeddedEditor ? null : projectMenu,
          minimalUiToggle,
          minimalPageSwitcher: minimalUi
            ? renderMinimalPageSwitcher({
                editorCore,
                editorModes,
                editorLayerModels,
              })
            : null,
          rightSidebarActions,
          urlScreenBar,
          rightSidebarVisible,
          floatingHeadAllowed: chromeControlsVisible,
          leftDrawerCoversCanvas,
          leftInset: chromeInsetLeft,
          reviewUnreadCount,
          editPanelProps,
        })}
      </div>

      <DesignFirstOutputNextStep
        key={id}
        outputId={id}
        actionsAvailable={firstOutputActionsAvailable}
        {...(session && (session.userId ?? session.email)
          ? { userScope: session.userId ?? session.email }
          : {})}
        generationActive={generating}
        outputReady={getActiveFileId(activeFile) !== undefined}
        labels={{
          ariaLabel: t("home.nextStepBar.ariaLabel"),
          refineWithPrompt: t("home.nextStepBar.refineWithPrompt"),
          export: t("home.nextStepBar.export"),
          shareLink: t("home.nextStepBar.shareLink"),
          dismiss: t("home.nextStepBar.dismiss"),
        }}
        onRefine={() =>
          window.dispatchEvent(
            new CustomEvent("agent-panel:open", { detail: { focus: true } }),
          )
        }
        onExport={() =>
          window.dispatchEvent(
            new CustomEvent(nextStepShareActionEvent, {
              detail: { tab: "export" },
            }),
          )
        }
        onShareLink={openShare}
      />

      {commentsInSheet && editorToolsAndVectors.reviewCommentsPanelProps ? (
        <MobileCommentsSheet
          open={commentsPanelOpen && !pinMode}
          onClose={() => setCommentsPanelOpen(false)}
          title={t("designEditor.columnHead.comments")}
        >
          <ReviewCommentsPanel
            {...editorToolsAndVectors.reviewCommentsPanelProps}
            onHide={() => setCommentsPanelOpen(false)}
          />
        </MobileCommentsSheet>
      ) : null}

      {renderMobileInspectorSheet({
        editorCore,
        editorHistory,
        editorLiveEditsAndPresence,
        editorContentAndComponents,
        editPanelProps,
      })}

      <input
        ref={editorSourceAndSync.importFileInputRef}
        type="file"
        accept={importFormatsAccept(DESIGN_IMPORT_FORMATS)}
        className="hidden"
        onChange={editorSourceAndSync.handleImportFileChange}
      />

      {renderEditorDialogs({
        editorCore,
        editorHistory,
        editorClipboard,
        editorLayoutAndStructure,
        editorSourceAndSync,
        editorExportAndHandoff,
        id,
        pendingVisualStyleWarningOpen,
      })}

      {anStudioEnabled ? (
        <PendingChangesSwitchDialog
          open={switchTarget !== null}
          designId={id}
          count={pendingChanges.changes.length}
          onStay={() => setSwitchTarget(null)}
          onDiscard={() => {
            if (!pendingChanges.dismissAll()) {
              toast.add({
                type: "error",
                title: t("designEditor.build.cannotDismiss"),
              });
              return;
            }
            leaveForSwitchTarget();
          }}
          onBuilt={leaveForSwitchTarget}
        />
      ) : null}
      {anStudioEnabled ? (
        <PendingChangesSwitchDialog
          beforeTurn
          open={turnResolver !== null}
          designId={id}
          count={pendingChanges.changes.length}
          onStay={() => answerTurn(false)}
          onDiscard={() => {
            if (!pendingChanges.dismissAll()) {
              toast.add({
                type: "error",
                title: t("designEditor.build.cannotDismiss"),
              });
              return;
            }
            answerTurn(true);
          }}
          onBuilt={() => answerTurn(true)}
        />
      ) : null}

      {renderPromptPopovers({
        editorCore,
        editorHistory,
        editorGenerationAndAccess,
        editorFilesAndSaving,
        editorActiveScreenAndGeometry,
        editorLiveEditsAndPresence,
        editorToolsAndVectors,
        editorLayoutAndStructure,
        id,
        design,
      })}

      {renderNodeRewriteAndLocalhostDialogs({
        editorFilesAndSaving,
        editorActiveScreenAndGeometry,
        editorLayerActions,
        editorSourceAndSync,
        id,
        activeNodeRewriteProposal,
        addLocalhostScreenConnectionId,
        currentPageId: editorGenerationAndAccess.currentPageId,
      })}
    </div>
  );
}

function findLayerPanelNodeName(
  nodes: readonly LayersPanelNode[],
  id: string | undefined,
): string | undefined {
  if (!id) return undefined;
  for (const node of nodes) {
    if (node.id === id) return node.name;
    const nested = node.children
      ? findLayerPanelNodeName(node.children, id)
      : undefined;
    if (nested) return nested;
  }
  return undefined;
}
