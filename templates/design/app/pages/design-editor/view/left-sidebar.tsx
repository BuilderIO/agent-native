import { AgentChatSurface } from "@agent-native/toolkit/app/chat";
import { openCommandMenu } from "@agent-native/toolkit/app/shared";
import { IconButton } from "@agent-native/toolkit/ui/base-ui/button";
import {
  SegmentedTabsList,
  SegmentedTabsTab,
  Tabs,
} from "@agent-native/toolkit/ui/base-ui/tabs";
import {
  Tooltip,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";
import { ClipboardIcon, MagnifyingGlassIcon } from "@radix-ui/react-icons";
import { memo, type ReactElement } from "react";

import { AppSetupProgressCard } from "@/components/design/AppSetupProgressCard";
import { ComponentsPanel } from "@/components/design/ComponentsPanel";
import {
  AssetLibraryPanel,
  DesignExtensionsPanel,
} from "@/components/design/DesignExtensionsPanel";
import { LeftPanelHeader } from "@/components/design/editor/LeftPanelHeader";
import { ReadOnlyEditorPanel } from "@/components/design/editor/ReadOnlyEditorPanel";
import { ShortcutTooltipContent } from "@/components/design/editor/shortcut-tooltip";
import { SidebarResizeHandle } from "@/components/design/editor/SidebarResizeHandle";
import { FirstRunStart } from "@/components/design/FirstRunStart";
import { TOGGLE_MINIMAL_UI_SHORTCUT } from "@/components/design/keyboard-shortcuts";
import { LayersPanel } from "@/components/design/LayersPanel";
import { TokensPanel } from "@/components/design/TokensPanel";
import { DesignComposerContextProvider } from "@/components/editor/DesignComposerContextProvider";
import { FigmaLinkComposerBubble } from "@/components/editor/FigmaLinkComposerBubble";
import { DesignFeedbackButton } from "@/components/layout/DesignFeedbackButton";
import { DESIGN_CHAT_STORAGE_KEY } from "@/lib/agent-chat";
import { cn } from "@/lib/utils";

import type { EditorCanvasAndScreens } from "../domains/use-editor-canvas-and-screens";
import type { EditorClipboard } from "../domains/use-editor-clipboard";
import type { EditorContentAndComponents } from "../domains/use-editor-content-and-components";
import type { EditorCore } from "../domains/use-editor-core";
import type { EditorExportAndHandoff } from "../domains/use-editor-export-and-handoff";
import type { EditorFilesAndSaving } from "../domains/use-editor-files-and-saving";
import type { EditorGenerationAndAccess } from "../domains/use-editor-generation-and-access";
import type { EditorHistory } from "../domains/use-editor-history";
import type { EditorLayerActions } from "../domains/use-editor-layer-actions";
import type { EditorLayerModels } from "../domains/use-editor-layer-models";
import type { EditorLiveEditsAndPresence } from "../domains/use-editor-live-edits-and-presence";
import type { EditorModes } from "../domains/use-editor-modes";
import type { EditorSelectionAndStyles } from "../domains/use-editor-selection-and-styles";
import type { EditorSourceAndSync } from "../domains/use-editor-source-and-sync";
import {
  agentPanelAvailable,
  isLeftPanelTab,
  leftPanelTabs,
  type LeftPanelTab,
  showsLeftPanelTabs,
  visibleLeftPanel,
} from "../left-panel-tabs";
import {
  DEFAULT_LEFT_SIDEBAR_WIDTH,
  LEFT_SIDEBAR_MAX_WIDTH,
  LEFT_SIDEBAR_MIN_WIDTH,
  snapLeftSidebarDragWidth,
} from "../left-sidebar-width";
import {
  type DesignLeftPanel,
  SHOW_DESIGN_SECONDARY_LEFT_PANELS,
} from "../types";

export const INITIAL_GENERATION_DISABLED_LEFT_PANELS = new Set<DesignLeftPanel>(
  ["file", "library"],
);

const leftTabId = (panel: DesignLeftPanel) => `design-left-tab-${panel}`;
const leftPanelId = (panel: DesignLeftPanel) => `design-left-panel-${panel}`;

// The editor re-renders on every selection while the chat stays mounted, so
// its props must stay referentially stable for this memo to hold.
const MemoAgentChatSurface = memo(AgentChatSurface);

export function renderLeftSidebar({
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
  saveStatus,
  minimalUiToggle,
  leftContentWidth,
  leftSidebarVisible,
  agentComposerHeader,
}: {
  editorCore: EditorCore;
  editorHistory: EditorHistory;
  editorGenerationAndAccess: EditorGenerationAndAccess;
  editorFilesAndSaving: EditorFilesAndSaving;
  editorCanvasAndScreens: EditorCanvasAndScreens;
  editorLiveEditsAndPresence: EditorLiveEditsAndPresence;
  editorContentAndComponents: EditorContentAndComponents;
  editorSelectionAndStyles: EditorSelectionAndStyles;
  editorClipboard: EditorClipboard;
  editorModes: EditorModes;
  editorExportAndHandoff: EditorExportAndHandoff;
  editorLayerModels: EditorLayerModels;
  editorLayerActions: EditorLayerActions;
  editorSourceAndSync: EditorSourceAndSync;
  id: string;
  canApplyPendingVisualEditsWithAgent: boolean;
  projectMenu: ReactElement;
  projectTitleControl: ReactElement;
  saveStatus: ReactElement | null;
  minimalUiToggle: ReactElement | null;
  leftContentWidth: number;
  leftSidebarVisible: boolean;
  agentComposerHeader: ReactElement | null;
}) {
  const {
    hostEmbeddedEditor,
    activeFileId,
    viewMode,
    attachHostChatSlot,
    isSignedIn,
    t,
    designChatScope,
    designChatHistory,
    handleComposerTextChange,
    detectedFigmaComposerLink,
    isVisualEditSurface,
    shellMode,
    mode,
    hostChat,
  } = editorCore;
  const {
    designLeftPanel,
    setActiveLeftPanel,
    collapseLeftPanel,
    leftSidebarContentRef,
    layerPanelExpandedIds,
    setExpandedLayerIds,
    setLeftSidebarWidth,
    startSidebarResize,
  } = editorHistory;
  const activeLeftPanel =
    visibleLeftPanel(
      mode,
      designLeftPanel,
      agentPanelAvailable({
        hostEmbeddedEditor,
        isVisualEditSurface,
        canChatWithAgent: canApplyPendingVisualEditsWithAgent,
      }),
      hostChat,
    ) ?? "file";
  const tabsShown = showsLeftPanelTabs(mode);
  const panelProps = (panel: DesignLeftPanel) =>
    tabsShown && isLeftPanelTab(panel)
      ? {
          id: leftPanelId(panel),
          role: "tabpanel",
          "aria-labelledby": leftTabId(panel),
        }
      : { id: leftPanelId(panel) };
  const {
    canEditDesign,
    browserTabId,
    design,
    designDataReady,
    sourceMetadata,
  } = editorGenerationAndAccess;
  const {
    layersPanelPages,
    currentPageId,
    selectPage,
    handleAddPage,
    handleRenamePage,
    handleReorderPages,
    handleDeletePage,
  } = editorGenerationAndAccess;
  const { designSourceType, handleTokensApplied } = editorFilesAndSaving;
  const { handleLayerLeave } = editorCanvasAndScreens;
  const { initialGenerationChromeLimited, resolveAssetScreenPoint } =
    editorLiveEditsAndPresence;
  const { hoveredCodeLayerNode, handleSelectComponentFromLibrary } =
    editorContentAndComponents;
  const { designExtensionContext } = editorSelectionAndStyles;
  const { layersPanelRef } = editorExportAndHandoff;
  const {
    designIsEmpty,
    returningChatGreetingKey,
    chatMessageCount,
    overviewLayerPanelFiles,
    singleBlankScreenLayerPanelFiles,
    activeLayerPanelNodes,
    layerPanelSelectedIds,
    layersSearchQuery,
    setLayersSearchQuery,
    boardElements,
    designAgentSuggestions,
    designAgentSuggestionConfig,
    setChatMessageCount,
  } = editorLayerModels;
  const { layerPanelCallbacks } = editorLayerActions;
  const { applyingTemplateId, handleFirstRunTemplate } = editorSourceAndSync;

  const showFirstRunStart = designIsEmpty && chatMessageCount === 0;
  const firstRunStart = showFirstRunStart ? (
    <FirstRunStart
      knownFiles={
        designDataReady && design
          ? shellMode
            ? design.files
            : sourceMetadata
          : undefined
      }
      canEditDesign={canEditDesign}
      applyingTemplateId={applyingTemplateId}
      onPickTemplate={(templateId) => {
        void handleFirstRunTemplate(templateId);
      }}
    />
  ) : null;
  const chatGreetingKey =
    designDataReady && designIsEmpty
      ? "chat.emptyState"
      : returningChatGreetingKey;

  const disabledPanels = initialGenerationChromeLimited
    ? INITIAL_GENERATION_DISABLED_LEFT_PANELS
    : undefined;
  const leftPanelTabLabels: Record<LeftPanelTab, string> = {
    agent: t("designEditor.leftTabs.agent"),
    file: t("designEditor.leftTabs.file"),
    library: t("designEditor.leftTabs.library"),
  };

  return (
    <>
      {leftSidebarVisible ? (
        <div
          data-design-chrome-region="left-shell"
          className="absolute inset-y-0 left-0 z-[70] flex min-h-0 bg-surface-nav"
        >
          <div
            ref={leftSidebarContentRef}
            data-design-left-column
            className="relative flex min-h-0 max-w-[100dvw] shrink-0 flex-col overflow-hidden bg-surface-nav md:max-w-none"
            style={{ width: leftContentWidth }}
          >
            <div
              data-design-chrome-region="left-header"
              className="flex h-[var(--design-column-head-height)] shrink-0 items-center gap-[var(--design-baseline-half)] ps-[var(--space-4)] pe-[var(--design-baseline-unit)]"
            >
              {hostEmbeddedEditor ? null : projectMenu}
              <div className="flex min-w-0 flex-1 items-center gap-[var(--design-baseline-half)]">
                <div className="-ms-1 min-w-0 shrink">
                  {projectTitleControl}
                </div>
                {saveStatus}
              </div>
              {isSignedIn && !hostEmbeddedEditor ? (
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <IconButton
                        type="button"
                        variant="ghost"
                        color="gray"
                        className="shrink-0"
                        aria-label={t("designEditor.columnHead.search")}
                        aria-haspopup="dialog"
                        data-design-column-head-search
                        onClick={openCommandMenu}
                      />
                    }
                  >
                    <MagnifyingGlassIcon />
                  </TooltipTrigger>
                  <ShortcutTooltipContent
                    label={t("designEditor.columnHead.search")}
                    shortcut="$mod+k"
                  />
                </Tooltip>
              ) : null}
              {minimalUiToggle}
            </div>
            {tabsShown ? (
              <div
                data-design-left-tabs
                className="flex h-[var(--design-row-height)] shrink-0 items-center px-[calc(var(--design-baseline-unit)*2)]"
              >
                <Tabs
                  value={activeLeftPanel}
                  onValueChange={(value) => {
                    if (!isLeftPanelTab(value)) return;
                    if (disabledPanels?.has(value)) return;
                    setActiveLeftPanel(value);
                  }}
                  className="w-full"
                >
                  <SegmentedTabsList
                    aria-label={t("designEditor.leftTabs.label")}
                    className="w-full"
                  >
                    {leftPanelTabs(hostChat).map((panel) => (
                      <SegmentedTabsTab
                        key={panel}
                        value={panel}
                        id={leftTabId(panel)}
                        aria-controls={leftPanelId(panel)}
                        disabled={disabledPanels?.has(panel) ?? false}
                        data-design-left-tab={panel}
                      >
                        {leftPanelTabLabels[panel]}
                      </SegmentedTabsTab>
                    ))}
                  </SegmentedTabsList>
                </Tabs>
              </div>
            ) : null}
            <div
              {...panelProps("file")}
              className={cn(
                "min-h-0 flex-1 flex-col overflow-hidden",
                activeLeftPanel === "file" ? "flex" : "hidden",
              )}
            >
              {hostChat && firstRunStart ? (
                <div data-design-first-run-start className="shrink-0">
                  {firstRunStart}
                </div>
              ) : null}
              {designSourceType === "inline" ? (
                <ComponentsPanel
                  designId={id}
                  selectedIds={layerPanelSelectedIds}
                  onSelectComponent={(target) => {
                    void handleSelectComponentFromLibrary(target);
                  }}
                />
              ) : null}
              <div className="min-h-0 flex-1">
                <LayersPanel
                  ref={layersPanelRef}
                  pages={layersPanelPages}
                  activePageId={currentPageId}
                  activeScreenId={activeFileId ?? undefined}
                  files={
                    viewMode === "overview"
                      ? overviewLayerPanelFiles
                      : singleBlankScreenLayerPanelFiles
                  }
                  layers={
                    viewMode === "overview" || singleBlankScreenLayerPanelFiles
                      ? undefined
                      : activeLayerPanelNodes
                  }
                  selectedIds={layerPanelSelectedIds}
                  expandedIds={layerPanelExpandedIds}
                  searchQuery={layersSearchQuery}
                  onPageSelect={selectPage}
                  onAddPage={
                    canEditDesign ? () => void handleAddPage() : undefined
                  }
                  onRenamePage={
                    canEditDesign
                      ? (pageId, name) => void handleRenamePage(pageId, name)
                      : undefined
                  }
                  onReorderPages={
                    canEditDesign ? handleReorderPages : undefined
                  }
                  onDeletePage={
                    canEditDesign
                      ? (pageId) => void handleDeletePage(pageId)
                      : undefined
                  }
                  onSearchQueryChange={setLayersSearchQuery}
                  onExpandedIdsChange={setExpandedLayerIds}
                  onLeaveLayer={handleLayerLeave}
                  boardElements={
                    viewMode === "overview" ? boardElements : undefined
                  }
                  hoveredLayerId={hoveredCodeLayerNode?.id ?? null}
                  {...layerPanelCallbacks}
                />
              </div>
            </div>
            <div
              {...panelProps("agent")}
              data-design-agent-panel
              className={cn(
                "min-h-0 min-w-0 flex-1 flex-col overflow-hidden",
                activeLeftPanel === "agent" ? "flex" : "hidden",
              )}
            >
              {hostChat ? null : hostEmbeddedEditor ? (
                <div ref={attachHostChatSlot} className="min-h-0 flex-1" />
              ) : canApplyPendingVisualEditsWithAgent ? (
                <MemoAgentChatSurface
                  composerContextProvider={
                    isSignedIn ? DesignComposerContextProvider : undefined
                  }
                  mode="panel"
                  className="min-h-0 min-w-0 flex-1 border-0 bg-transparent shadow-none"
                  suggestionLayout="wrap"
                  chatOnly={true}
                  onCollapse={collapseLeftPanel}
                  collapseShortcut={editorCore.shortcut(
                    TOGGLE_MINIMAL_UI_SHORTCUT,
                  )}
                  showCollapseButton={false}
                  storageKey={DESIGN_CHAT_STORAGE_KEY}
                  emptyStateText={t(chatGreetingKey)}
                  suggestions={designAgentSuggestions}
                  dynamicSuggestions={designAgentSuggestionConfig}
                  scope={designChatScope}
                  chatHistory={designChatHistory}
                  isolateHistoryByScope={true}
                  showScopeBadge={false}
                  showHeader={true}
                  showTabBar={true}
                  browserTabId={browserTabId}
                  onComposerTextChange={handleComposerTextChange}
                  onMessageCountChange={setChatMessageCount}
                  emptyStateFooter={firstRunStart}
                  composerHeaderSlot={agentComposerHeader}
                  composerSlot={
                    <>
                      <AppSetupProgressCard />
                      {detectedFigmaComposerLink ? (
                        <FigmaLinkComposerBubble
                          link={detectedFigmaComposerLink}
                          designId={id}
                        />
                      ) : null}
                    </>
                  }
                />
              ) : isVisualEditSurface &&
                !canApplyPendingVisualEditsWithAgent ? (
                <div
                  data-design-public-agent-empty-state
                  className="flex min-h-0 flex-1 flex-col items-center justify-center px-5 text-center"
                >
                  <div className="mb-3 flex size-10 items-center justify-center rounded-control bg-fill-brand-subtle text-fg-brand">
                    <ClipboardIcon className="size-5" />
                  </div>
                  <p className="type-label text-fg">
                    {t("designEditor.pendingVisualStyles.copyPrompt")}
                  </p>
                  <p className="type-body-small mt-1 max-w-56 text-fg-muted">
                    {t("designEditor.pendingVisualStyles.agentMessage")}
                  </p>
                </div>
              ) : (
                <ReadOnlyEditorPanel
                  title={"Agent chat requires editor access" /* i18n-ignore */}
                  description={
                    "Ask an owner for edit access before using the agent to change this design." /* i18n-ignore */
                  }
                />
              )}
            </div>
            {SHOW_DESIGN_SECONDARY_LEFT_PANELS ? (
              <div
                className={cn(
                  "min-h-0 flex-1 flex-col overflow-hidden",
                  activeLeftPanel === "assets" ? "flex" : "hidden",
                )}
              >
                <LeftPanelHeader title={t("designEditor.leftRail.assets")} />
                {canEditDesign ? (
                  <AssetLibraryPanel
                    context={designExtensionContext}
                    resolveScreenPoint={resolveAssetScreenPoint}
                  />
                ) : (
                  <ReadOnlyEditorPanel
                    title={"Assets require editor access" /* i18n-ignore */}
                    description={
                      "Ask an owner for edit access before inserting assets into this design." /* i18n-ignore */
                    }
                  />
                )}
              </div>
            ) : null}
            <div
              {...panelProps("library")}
              className={cn(
                "min-h-0 flex-1 flex-col overflow-hidden",
                activeLeftPanel === "library" ? "flex" : "hidden",
              )}
            >
              {id && canEditDesign && !shellMode ? (
                <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                  {activeLeftPanel === "library" ? (
                    <TokensPanel
                      designId={id}
                      onTokensApplied={handleTokensApplied}
                    />
                  ) : null}
                </div>
              ) : (
                <ReadOnlyEditorPanel
                  title={"Tokens require editor access" /* i18n-ignore */}
                  description={
                    "Ask an owner for edit access before importing, creating, or applying tokens." /* i18n-ignore */
                  }
                />
              )}
            </div>
            {SHOW_DESIGN_SECONDARY_LEFT_PANELS ? (
              <>
                <div
                  className={cn(
                    "min-h-0 flex-1 flex-col overflow-hidden",
                    activeLeftPanel === "tools" ? "flex" : "hidden",
                  )}
                >
                  {canEditDesign && !shellMode ? (
                    <DesignExtensionsPanel
                      context={designExtensionContext}
                      hideAssetLibrary
                      title={t("designEditor.leftRail.tools")}
                    />
                  ) : (
                    <ReadOnlyEditorPanel
                      title={"Tools require editor access" /* i18n-ignore */}
                      description={
                        "Ask an owner for editor access before running tools for this design." /* i18n-ignore */
                      }
                    />
                  )}
                </div>
              </>
            ) : null}
            {hostEmbeddedEditor ? null : (
              <div
                data-design-left-footer
                className="flex h-[var(--design-section-height)] shrink-0 items-center gap-[var(--design-baseline-half)] px-[var(--design-baseline-unit)]"
              >
                <DesignFeedbackButton variant="text" side="top" align="start" />
              </div>
            )}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 end-0 z-[1] w-px bg-line-subtle"
            />
          </div>
          <SidebarResizeHandle
            edge="end"
            label={t("designEditor.columnHead.resizeLeftPanel")}
            width={leftContentWidth}
            minWidth={LEFT_SIDEBAR_MIN_WIDTH}
            maxWidth={LEFT_SIDEBAR_MAX_WIDTH}
            onPointerDown={(event) => startSidebarResize("left", event)}
            onWidthChange={(width) =>
              setLeftSidebarWidth(snapLeftSidebarDragWidth(width))
            }
            onReset={() => setLeftSidebarWidth(DEFAULT_LEFT_SIDEBAR_WIDTH)}
          />
        </div>
      ) : null}
    </>
  );
}
