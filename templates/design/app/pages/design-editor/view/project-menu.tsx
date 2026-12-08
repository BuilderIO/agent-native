import { useActionMutation } from "@agent-native/core/client/hooks";
import { reportWriteFailure } from "@agent-native/core/client/write-failure";
import { AgentNativeIcon } from "@agent-native/toolkit/app/shared";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogPopup,
  AlertDialogTitle,
} from "@agent-native/toolkit/ui/base-ui/alert-dialog";
import { Badge } from "@agent-native/toolkit/ui/base-ui/badge";
import { IconButton } from "@agent-native/toolkit/ui/base-ui/button";
import {
  Menu,
  MenuItem,
  MenuLinkItem,
  MenuPopup,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuShortcut,
  MenuSubmenuPopup,
  MenuSubmenuRoot,
  MenuSubmenuTrigger,
  MenuTrigger,
} from "@agent-native/toolkit/ui/base-ui/menu";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";
import { designBriefsFromData } from "@shared/design-briefs";
import { useTheme } from "next-themes";
import { useCallback, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";

import { getDesignHostMenuItems } from "@/host/host-menu-items";
import { navigateToDesignEditor } from "@/lib/design-open-prefetch";
import { getZipSavePicker } from "@/lib/design-zip-save";

import type { EditorActiveScreenAndGeometry } from "../domains/use-editor-active-screen-and-geometry";
import type { EditorClipboard } from "../domains/use-editor-clipboard";
import type { EditorCore } from "../domains/use-editor-core";
import type { EditorEditCommands } from "../domains/use-editor-edit-commands";
import type { EditorExportAndHandoff } from "../domains/use-editor-export-and-handoff";
import type { EditorFilesAndSaving } from "../domains/use-editor-files-and-saving";
import type { EditorGenerationAndAccess } from "../domains/use-editor-generation-and-access";
import type { EditorHistory } from "../domains/use-editor-history";
import type { EditorLayoutAndStructure } from "../domains/use-editor-layout-and-structure";
import type { EditorLiveEditsAndPresence } from "../domains/use-editor-live-edits-and-presence";
import type { EditorModes } from "../domains/use-editor-modes";
import type { EditorSourceAndSync } from "../domains/use-editor-source-and-sync";
import { shouldShowFullDesignProjectMenu } from "../mcp-widget-write-capabilities";
import { clearPendingEditSessionMarker } from "../pending-edit-session-marker";
import { overviewSelectionTargetsElement } from "../selection-state";
import type { DesignData } from "../types";
import { BriefTitlesPrefetch, BuiltFromItems } from "./built-from-items";
import { ExportSubmenuContent } from "./export-submenu-content";

const DOCS_URL = "https://www.agent-native.com/docs/";
const DISCORD_URL = "https://discord.gg/qm82StQ2NC";

function ThemeRadioItems({ t }: { t: EditorCore["t"] }) {
  const { theme, setTheme } = useTheme();
  return (
    <MenuRadioGroup value={theme ?? "system"} onValueChange={setTheme}>
      <MenuRadioItem value="light" indicator="check">
        {t("designEditor.appMenu.themeLight")}
      </MenuRadioItem>
      <MenuRadioItem value="dark" indicator="check">
        {t("designEditor.appMenu.themeDark")}
      </MenuRadioItem>
      <MenuRadioItem value="system" indicator="check">
        {t("designEditor.appMenu.themeSystem")}
      </MenuRadioItem>
    </MenuRadioGroup>
  );
}

interface ProjectMenuProps {
  design: DesignData;
  widgetEmbed: boolean;
  editorCore: EditorCore;
  editorHistory: EditorHistory;
  editorGenerationAndAccess: EditorGenerationAndAccess;
  editorFilesAndSaving: EditorFilesAndSaving;
  editorActiveScreenAndGeometry: EditorActiveScreenAndGeometry;
  editorLiveEditsAndPresence: EditorLiveEditsAndPresence;
  editorClipboard: EditorClipboard;
  editorLayoutAndStructure: EditorLayoutAndStructure;
  editorEditCommands: EditorEditCommands;
  editorModes: EditorModes;
  editorExportAndHandoff: EditorExportAndHandoff;
  editorSourceAndSync: EditorSourceAndSync;
}

function ProjectMenu({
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
}: ProjectMenuProps) {
  const { t, id, viewMode, shortcut, selectedElement, queryClient } =
    editorCore;
  const {
    canUndo,
    canRedo,
    overviewSelectedScreenIds,
    selectedLayerIdsState,
    hasPendingVisualStyleEdits,
    clearPendingLiveEditState,
  } = editorHistory;
  const {
    canEditDesign,
    canShareDesign,
    canCommentDesign,
    exportZipMutation,
    duplicateDesignMutation,
  } = editorGenerationAndAccess;
  const { files, setTitleDraft, setTitleEditing } = editorFilesAndSaving;
  const { activeFile, handleZoomOut, handleZoomIn } =
    editorActiveScreenAndGeometry;
  const { setSaveTemplateOpen } = editorLiveEditsAndPresence;
  const { handleDuplicateSelection, handleDeleteSelection } = editorClipboard;
  const { setHistoryOpen } = editorLayoutAndStructure;
  const { handleDeleteOverviewSelection } = editorEditCommands;
  const {
    projectMenuTriggerRef,
    suppressProjectMenuReturnFocusRef,
    handleUndo,
    handleRedo,
    handleViewModeToggle,
    handlePinToolToggle,
    handleShowKeyboardShortcutsFromMenu,
    handleShowNudgeAmountFromMenu,
  } = editorModes;
  const zipSavePicker = getZipSavePicker();
  const { handleDownloadZip, handleCopyCodingHandoff, codingHandoffLoading } =
    editorExportAndHandoff;
  const { openImportFilePicker, skipPendingEditNavigationBlockRef } =
    editorSourceAndSync;
  const navigate = useNavigate();
  const deleteDesignMutation = useActionMutation("delete-design");
  const [trashDialogOpen, setTrashDialogOpen] = useState(false);
  const afterMenuCloseRef = useRef<(() => void) | null>(null);
  const showFullMenu = shouldShowFullDesignProjectMenu(widgetEmbed);
  const hostItems = getDesignHostMenuItems();
  const briefs = useMemo(
    () => designBriefsFromData(design.data),
    [design.data],
  );

  const handleDuplicateDesign = useCallback(() => {
    if (!id) return;
    if (hasPendingVisualStyleEdits) {
      toast.add({
        type: "error",
        title: t("designEditor.fileMenu.pendingEditsBlocked"),
      });
      return;
    }
    duplicateDesignMutation
      .mutateAsync({ id })
      .then((result) => {
        if (!result.id) throw new Error("Missing copied design id");
        navigateToDesignEditor(navigate, `/design/${result.id}`);
      })
      .catch((error) =>
        reportWriteFailure(error, {
          label: t("designEditor.toasts.saveCopyError"),
        }),
      );
  }, [duplicateDesignMutation, hasPendingVisualStyleEdits, id, navigate, t]);

  const handleMoveToTrash = useCallback(() => {
    if (!id) return;
    setTrashDialogOpen(false);
    deleteDesignMutation
      .mutateAsync({ id })
      .then(() => {
        void queryClient.invalidateQueries({
          queryKey: ["action", "list-designs"],
        });
        skipPendingEditNavigationBlockRef.current = true;
        clearPendingLiveEditState();
        clearPendingEditSessionMarker(id);
        void navigate("/home");
      })
      .catch((error) =>
        reportWriteFailure(error, {
          label: t("designEditor.fileMenu.deleteError"),
        }),
      );
  }, [
    clearPendingLiveEditState,
    deleteDesignMutation,
    id,
    navigate,
    queryClient,
    skipPendingEditNavigationBlockRef,
    t,
  ]);

  return (
    <>
      <BriefTitlesPrefetch briefs={briefs} />
      <Menu>
        <Tooltip>
          <TooltipTrigger
            render={
              <MenuTrigger
                render={
                  <IconButton
                    ref={projectMenuTriggerRef}
                    variant="ghost"
                    color="gray"
                    data-design-app-menu-trigger
                    className="shrink-0"
                    aria-label={t("designEditor.appMenu.menuAndBack")}
                  />
                }
              />
            }
          >
            <AgentNativeIcon />
          </TooltipTrigger>
          <TooltipPopup>{t("designEditor.appMenu.menuAndBack")}</TooltipPopup>
        </Tooltip>
        <MenuPopup
          size="sm"
          align="start"
          finalFocus={() => {
            const openNext = afterMenuCloseRef.current;
            if (openNext) {
              afterMenuCloseRef.current = null;
              openNext();
              return false;
            }
            if (!suppressProjectMenuReturnFocusRef.current) return true;
            suppressProjectMenuReturnFocusRef.current = false;
            return false;
          }}
        >
          {hostItems.map((item) => (
            <MenuItem key={item.id} onClick={item.onSelect}>
              {item.label}
            </MenuItem>
          ))}
          {hostItems.length > 0 ? <MenuSeparator /> : null}
          <MenuLinkItem render={<Link to="/home" />}>
            {t("designEditor.appMenu.backToDashboard")}
          </MenuLinkItem>
          <MenuSeparator />
          <MenuSubmenuRoot>
            <MenuSubmenuTrigger>
              {t("designEditor.appMenu.file")}
            </MenuSubmenuTrigger>
            <MenuSubmenuPopup>
              <BuiltFromItems briefs={briefs} />
              {briefs.length > 0 ? <MenuSeparator /> : null}
              <MenuSubmenuRoot>
                <MenuSubmenuTrigger>
                  {t("designEditor.appMenu.newDesign")}
                </MenuSubmenuTrigger>
                <MenuSubmenuPopup>
                  <MenuLinkItem render={<Link to="/home" />}>
                    {t("designEditor.appMenu.fromPrompt")}
                  </MenuLinkItem>
                  <MenuLinkItem render={<Link to="/templates" />}>
                    {t("designEditor.appMenu.fromTemplate")}
                  </MenuLinkItem>
                  <MenuLinkItem
                    render={
                      <Link
                        to="/visual-edit"
                        target="_blank"
                        rel="noreferrer"
                      />
                    }
                  >
                    {t("designEditor.appMenu.fromApp")}
                  </MenuLinkItem>
                </MenuSubmenuPopup>
              </MenuSubmenuRoot>
              {canEditDesign ? (
                <>
                  <MenuSeparator />
                  <MenuItem
                    onClick={() => {
                      afterMenuCloseRef.current = () => {
                        setTitleDraft(design.title);
                        setTitleEditing(true);
                      };
                    }}
                  >
                    {t("designEditor.fileMenu.rename")}
                  </MenuItem>
                  {showFullMenu ? (
                    <MenuItem
                      onClick={handleDuplicateDesign}
                      disabled={duplicateDesignMutation.isPending}
                    >
                      {t("designEditor.fileMenu.duplicate")}
                    </MenuItem>
                  ) : null}
                </>
              ) : null}
              {showFullMenu ? (
                <MenuItem onClick={() => setHistoryOpen(true)} disabled={!id}>
                  {t("designEditor.fileMenu.versionHistory")}
                </MenuItem>
              ) : null}
              <MenuSeparator />
              <MenuItem
                onClick={() => void handleDownloadZip(zipSavePicker)}
                disabled={!activeFile || exportZipMutation.isPending}
              >
                {t("designEditor.appMenu.saveLocalCopy")}
                {zipSavePicker ? "…" : null}
              </MenuItem>
              {showFullMenu ? (
                <MenuItem
                  onClick={() => setSaveTemplateOpen(true)}
                  disabled={!canEditDesign || files.length === 0}
                >
                  {t("designEditor.saveAsTemplate")}
                </MenuItem>
              ) : null}
              <MenuSeparator />
              {showFullMenu ? (
                <>
                  <MenuItem
                    onClick={openImportFilePicker}
                    disabled={!canEditDesign}
                  >
                    {t("designEditor.fileMenu.import")}
                  </MenuItem>
                  <MenuSubmenuRoot>
                    <MenuSubmenuTrigger>
                      {t("designEditor.export")}
                    </MenuSubmenuTrigger>
                    <ExportSubmenuContent
                      editorCore={editorCore}
                      editorGenerationAndAccess={editorGenerationAndAccess}
                      editorFilesAndSaving={editorFilesAndSaving}
                      editorActiveScreenAndGeometry={
                        editorActiveScreenAndGeometry
                      }
                      editorExportAndHandoff={editorExportAndHandoff}
                    />
                  </MenuSubmenuRoot>
                </>
              ) : null}
              <MenuItem
                onClick={() => void handleCopyCodingHandoff()}
                disabled={!activeFile || codingHandoffLoading}
              >
                {t("designEditor.copyCodingHandoff")}
              </MenuItem>
              <MenuItem
                disabled
                trailing={
                  <Badge color="gray">
                    {t("designEditor.appMenu.comingSoon")}
                  </Badge>
                }
              >
                {t("designEditor.appMenu.makeAnApp")}
              </MenuItem>
              <MenuItem
                disabled
                trailing={
                  <Badge color="gray">
                    {t("designEditor.appMenu.comingSoon")}
                  </Badge>
                }
              >
                {t("designEditor.appMenu.publishApp")}
              </MenuItem>
              {canEditDesign && showFullMenu ? (
                <>
                  <MenuSeparator />
                  <MenuItem
                    color="danger"
                    disabled={!canShareDesign}
                    onClick={() => {
                      afterMenuCloseRef.current = () =>
                        setTrashDialogOpen(true);
                    }}
                  >
                    {t("designEditor.appMenu.moveToTrash")}
                  </MenuItem>
                </>
              ) : null}
            </MenuSubmenuPopup>
          </MenuSubmenuRoot>
          <MenuSubmenuRoot>
            <MenuSubmenuTrigger>
              {t("designEditor.modes.edit")}
            </MenuSubmenuTrigger>
            <MenuSubmenuPopup>
              <MenuItem
                onClick={handleUndo}
                disabled={!canUndo}
                trailing={<MenuShortcut>{shortcut("$mod+z")}</MenuShortcut>}
              >
                {t("designEditor.undo")}
              </MenuItem>
              <MenuItem
                onClick={handleRedo}
                disabled={!canRedo}
                trailing={
                  <MenuShortcut>{shortcut("$mod+shift+z")}</MenuShortcut>
                }
              >
                {t("designEditor.redo")}
              </MenuItem>
              <MenuSeparator />
              <MenuItem
                onClick={handleDuplicateSelection}
                disabled={!activeFile}
                trailing={<MenuShortcut>{shortcut("$mod+d")}</MenuShortcut>}
              >
                {t("designEditor.appMenu.duplicateSelection")}
              </MenuItem>
              <MenuItem
                onClick={() => {
                  if (viewMode === "overview") {
                    handleDeleteOverviewSelection(overviewSelectedScreenIds);
                  } else {
                    handleDeleteSelection();
                  }
                }}
                disabled={
                  viewMode === "overview"
                    ? !overviewSelectionTargetsElement({
                        selectedElement,
                        selectedLayerIds: selectedLayerIdsState,
                        fileIds: files.map((file) => file.id),
                      }) && overviewSelectedScreenIds.length === 0
                    : !selectedElement && !activeFile
                }
                trailing={<MenuShortcut>⌫</MenuShortcut>}
              >
                {t("designEditor.appMenu.deleteSelection")}
              </MenuItem>
            </MenuSubmenuPopup>
          </MenuSubmenuRoot>
          <MenuSubmenuRoot>
            <MenuSubmenuTrigger>{t("designEditor.view")}</MenuSubmenuTrigger>
            <MenuSubmenuPopup>
              <MenuItem onClick={handleViewModeToggle}>
                {viewMode === "overview"
                  ? t("designEditor.currentScreen")
                  : t("designEditor.screenOverview")}
              </MenuItem>
              <MenuSeparator />
              <MenuItem
                onClick={handleZoomOut}
                trailing={<MenuShortcut>{shortcut("$mod+-")}</MenuShortcut>}
              >
                {t("designEditor.zoomOut")}
              </MenuItem>
              <MenuItem
                onClick={handleZoomIn}
                trailing={<MenuShortcut>{shortcut("$mod+=")}</MenuShortcut>}
              >
                {t("designEditor.zoomIn")}
              </MenuItem>
              {canCommentDesign ? (
                <MenuItem
                  onClick={handlePinToolToggle}
                  trailing={<MenuShortcut>{shortcut("c")}</MenuShortcut>}
                >
                  {t("designEditor.appMenu.pinComment")}
                </MenuItem>
              ) : null}
            </MenuSubmenuPopup>
          </MenuSubmenuRoot>
          <MenuSubmenuRoot>
            <MenuSubmenuTrigger>
              {t("designEditor.appMenu.preferences")}
            </MenuSubmenuTrigger>
            <MenuSubmenuPopup>
              <MenuSubmenuRoot>
                <MenuSubmenuTrigger>
                  {t("designEditor.appMenu.theme")}
                </MenuSubmenuTrigger>
                <MenuSubmenuPopup>
                  <ThemeRadioItems t={t} />
                </MenuSubmenuPopup>
              </MenuSubmenuRoot>
              <MenuItem onClick={handleShowNudgeAmountFromMenu}>
                {t("designEditor.appMenu.nudgeAmount")}
              </MenuItem>
            </MenuSubmenuPopup>
          </MenuSubmenuRoot>
          <MenuSubmenuRoot>
            <MenuSubmenuTrigger>
              {t("designEditor.appMenu.help")}
            </MenuSubmenuTrigger>
            <MenuSubmenuPopup>
              <MenuLinkItem
                href={DOCS_URL}
                target="_blank"
                rel="noopener noreferrer"
              >
                {t("designEditor.appMenu.documentation")}…
              </MenuLinkItem>
              <MenuItem
                onClick={handleShowKeyboardShortcutsFromMenu}
                trailing={
                  <MenuShortcut>{shortcut("ctrl+shift+?")}</MenuShortcut>
                }
              >
                {t("designEditor.keyboardShortcuts.title")}…
              </MenuItem>
              <MenuLinkItem render={<Link to="/settings/whats-new" />}>
                {t("designEditor.columnHead.whatsNew")}
              </MenuLinkItem>
              <MenuLinkItem
                href={DISCORD_URL}
                target="_blank"
                rel="noopener noreferrer"
              >
                {t("designEditor.appMenu.joinDiscord")}
              </MenuLinkItem>
            </MenuSubmenuPopup>
          </MenuSubmenuRoot>
        </MenuPopup>
      </Menu>
      <AlertDialog open={trashDialogOpen} onOpenChange={setTrashDialogOpen}>
        <AlertDialogPopup finalFocus={projectMenuTriggerRef}>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("home.deleteDesignTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("home.deleteDesignDescription")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("home.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              variant="solid"
              color="danger"
              onClick={handleMoveToTrash}
            >
              {t("home.delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogPopup>
      </AlertDialog>
    </>
  );
}

export function renderProjectMenu(props: ProjectMenuProps) {
  return <ProjectMenu {...props} />;
}
