import { CommandMenu } from "@agent-native/toolkit/app/shared";
import { Kbd } from "@agent-native/toolkit/ui/base-ui/kbd";
import * as Icons from "@radix-ui/react-icons";

import { isContainerElement } from "@/components/design/edit-panel/element-classification";
import { INTERACT_CAPTURE_OPTIONS } from "@/components/design/editor/DesignBottomToolbar";
import { isTextElement } from "@/components/design/EditPanel";
import {
  DESIGN_SHORTCUTS,
  formatAccessibleShortcut,
  formatShortcutKeycaps,
  type DesignShortcutDefinition,
} from "@/components/design/keyboard-shortcuts";
import {
  isApplePlatform,
  type DesignHotkeyAlignEdge,
} from "@/hooks/useDesignHotkeys";

import type { useDesignEditorView } from "../design-editor-view";
import type { EditorMode } from "../types";
import { getExportCommands } from "./export-submenu-content";
import {
  isImageLayer,
  isVectorPath,
  quickActionIds,
  quickActionKind,
} from "./quick-actions";

const icons: Record<string, typeof Icons.CursorArrowIcon> = {
  "show-shortcuts": Icons.KeyboardIcon,
  undo: Icons.ResetIcon,
  redo: Icons.UpdateIcon,
  "move-tool": Icons.CursorArrowIcon,
  "frame-tool": Icons.FrameIcon,
  "text-tool": Icons.TextIcon,
  "pen-tool": Icons.Pencil2Icon,
  "hand-tool": Icons.HandIcon,
  "scale-tool": Icons.SizeIcon,
  "comment-tool": Icons.ChatBubbleIcon,
  "show-layers": Icons.LayersIcon,
  "show-assets": Icons.DashboardIcon,
  "toggle-ui": Icons.EnterFullScreenIcon,
  "toggle-minimal-ui": Icons.ExitFullScreenIcon,
  "toggle-comments": Icons.ChatBubbleIcon,
  "toggle-layout-grids": Icons.GridIcon,
  "toggle-rulers": Icons.RulerHorizontalIcon,
  "zoom-in": Icons.ZoomInIcon,
  "zoom-out": Icons.ZoomOutIcon,
  "zoom-reset": Icons.AspectRatioIcon,
  "zoom-fit": Icons.CornersIcon,
  "zoom-selection": Icons.TargetIcon,
  bold: Icons.FontBoldIcon,
  italic: Icons.FontItalicIcon,
  underline: Icons.UnderlineIcon,
  strikethrough: Icons.StrikethroughIcon,
  rectangle: Icons.SquareIcon,
  ellipse: Icons.CircleIcon,
  line: Icons.SlashIcon,
  arrow: Icons.ArrowTopRightIcon,
  "boolean-subtract": Icons.ComponentBooleanIcon,
  "select-all": Icons.BorderDashedIcon,
  "select-parent": Icons.ArrowUpIcon,
  enter: Icons.EnterIcon,
  "next-sibling": Icons.ArrowDownIcon,
  "previous-sibling": Icons.ArrowUpIcon,
  "next-screen": Icons.ArrowRightIcon,
  "previous-screen": Icons.ArrowLeftIcon,
  copy: Icons.CopyIcon,
  "copy-png": Icons.ImageIcon,
  cut: Icons.ScissorsIcon,
  paste: Icons.ClipboardIcon,
  "paste-over": Icons.ClipboardCopyIcon,
  "copy-properties": Icons.CopyIcon,
  "paste-properties": Icons.ClipboardIcon,
  "paste-replace": Icons.SwitchIcon,
  duplicate: Icons.CardStackPlusIcon,
  delete: Icons.TrashIcon,
  rename: Icons.InputIcon,
  "toggle-hidden": Icons.EyeNoneIcon,
  "toggle-locked": Icons.LockClosedIcon,
  find: Icons.MagnifyingGlassIcon,
  "flip-horizontal": Icons.ViewVerticalIcon,
  "flip-vertical": Icons.ViewHorizontalIcon,
  "swap-fill-stroke": Icons.SwitchIcon,
  eyedropper: Icons.ColorWheelIcon,
  "bring-forward": Icons.ChevronUpIcon,
  "bring-front": Icons.DoubleArrowUpIcon,
  "send-backward": Icons.ChevronDownIcon,
  "send-back": Icons.DoubleArrowDownIcon,
  "align-left": Icons.AlignLeftIcon,
  "align-right": Icons.AlignRightIcon,
  "align-top": Icons.AlignTopIcon,
  "align-bottom": Icons.AlignBottomIcon,
  "align-center-h": Icons.AlignCenterHorizontallyIcon,
  "align-center-v": Icons.AlignCenterVerticallyIcon,
  "distribute-horizontal": Icons.SpaceBetweenHorizontallyIcon,
  "distribute-vertical": Icons.SpaceBetweenVerticallyIcon,
  tidy: Icons.ViewGridIcon,
  "create-component": Icons.Component1Icon,
  "detach-instance": Icons.ComponentNoneIcon,
  group: Icons.GroupIcon,
  ungroup: Icons.ComponentPlaceholderIcon,
  "frame-selection": Icons.FrameIcon,
  "auto-layout": Icons.RowsIcon,
  "remove-auto-layout": Icons.SquareIcon,
};

const edges: Partial<Record<string, DesignHotkeyAlignEdge>> = {
  "align-left": "left",
  "align-right": "right",
  "align-top": "top",
  "align-bottom": "bottom",
  "align-center-h": "center-h",
  "align-center-v": "center-v",
};

type Editor = Parameters<typeof useDesignEditorView>[0];

export function editorCommands(
  editor: Editor,
  {
    quick,
    alignDisabledReason,
    anStudioCanvas,
    changeMode,
    share,
  }: {
    quick: boolean;
    alignDisabledReason: string | undefined;
    anStudioCanvas: boolean;
    changeMode: (mode: EditorMode) => void;
    share: (() => void) | undefined;
  },
) {
  const {
    editorCore: { t, selectedElement, widgetEmbed, mode },
    editorHistory: {
      canUndo,
      canRedo,
      overviewSelectedScreenIds,
      selectedLayerIdsState,
    },
    editorLayerActions: layers,
    editorContentAndComponents: components,
    editorGenerationAndAccess: { canEditDesign, handleAddPage, design },
    editorSourceAndSync: { hotkeys, openImportFilePicker },
    editorLayoutAndStructure: layout,
    editorClipboard: clipboard,
  } = editor;
  const apple = isApplePlatform();
  const layerCount = layers.selectedDomLayerIds.length;
  const count =
    layerCount || (selectedElement ? 1 : overviewSelectedScreenIds.length);
  const needsSelection = !count && t("root.noSelection");
  const needsLayer = !selectedElement && t("root.selectLayer");
  const needsLocalLayer =
    (!layerCount || !layers.selectedLayersInActiveFile) &&
    t("root.selectLayer");
  const disabled: Record<string, string | false | undefined> = {
    undo: !canUndo && t("root.noUndo"),
    redo: !canRedo && t("root.noRedo"),
    "zoom-selection": needsSelection,
    "select-parent": needsLayer,
    enter: needsSelection,
    "next-sibling": needsLayer,
    "previous-sibling": needsLayer,
    "boolean-subtract":
      (layers.selectedActiveFileNodeIds.length < 2 ||
        layers.selectedActiveFileNodeIds.length !==
          selectedLayerIdsState.length) &&
      t("root.selectTwo"),
    copy: needsSelection,
    "copy-png": needsSelection,
    cut: needsSelection,
    duplicate: needsSelection,
    delete: needsSelection,
    rename:
      !canEditDesign && !editor.editorLayerModels.canEditSingleSelectedLiveLayer
        ? t("root.viewOnly")
        : needsSelection,
    "toggle-locked":
      !layers.canToggleLockedForSelection && t("root.selectLayer"),
    "toggle-hidden":
      !layers.canToggleHiddenForSelection && t("root.selectLayer"),
    "copy-properties": needsLayer,
    "paste-properties":
      needsLayer ||
      (!editor.editorEditCommands.hasPropsClipboard &&
        t("canvasMenu.pastePropsUnavailable")),
    "paste-over":
      needsSelection ||
      (!clipboard.hasCanvasClipboard && t("canvasMenu.pasteUnavailable")),
    "paste-replace":
      needsLayer ||
      (clipboard.menuClipboardFilesRef.current.length !== 1 &&
        clipboard.getCanvasClipboardEntries().length !== 1 &&
        t("canvasMenu.pasteToReplaceUnavailable")),
    "flip-horizontal": needsLayer,
    "flip-vertical": needsLayer,
    "swap-fill-stroke": needsLayer,
    "create-component":
      (components.selectedElementAlreadyComponent ||
        components.selectedElementInsideComponent ||
        !selectedElement) &&
      t("root.selectLayer"),
    "detach-instance":
      !components.selectedInstanceActionNodeId && t("root.selectInstance"),
    group:
      needsLocalLayer ||
      (!layers.selectedLayersUseCompatibleSourceBackend &&
        t("root.selectLayer")),
    ungroup: !layers.canUngroup && t("root.selectGroup"),
    "frame-selection": needsLocalLayer,
    "auto-layout": needsLocalLayer,
    "remove-auto-layout":
      needsLocalLayer ||
      (!(
        selectedElement?.isFlexContainer || selectedElement?.isGridContainer
      ) &&
        t("canvasMenu.removeAutoLayoutUnavailable")),
    tidy: !layout.canTidyUp && t("root.selectTwo"),
  };
  function resolve({ handler, id, category }: DesignShortcutDefinition) {
    if (
      handler === "onNudge" ||
      handler === "onOpacityChange" ||
      handler === "onToolChange"
    )
      return null;
    if (handler === "onTab") {
      return {
        run: () =>
          editor.editorModes.handleCycleSibling(
            id === "previous-sibling",
            null,
          ),
        reason: disabled[id],
      };
    }
    if (handler === "onAlignSelection") {
      const edge = edges[id];
      if (!edge) return null;
      return {
        run:
          hotkeys.onAlignSelection && (() => layout.handleAlignSelection(edge)),
        reason: needsSelection || alignDisabledReason,
      };
    }
    if (handler === "onDistributeSelection") {
      return {
        run:
          hotkeys.onDistributeSelection &&
          (() =>
            layout.handleDistributeSelection(
              id === "distribute-horizontal" ? "horizontal" : "vertical",
            )),
        reason: count < 3 && t("root.selectThree"),
      };
    }
    return {
      run: hotkeys[handler],
      reason:
        category === "text"
          ? (!selectedElement || !isTextElement(selectedElement)) &&
            t("root.selectText")
          : (disabled[id] ?? (category === "arrange" && needsLayer)),
    };
  }
  const quickKind = quickActionKind({
    count,
    layerCount,
    hasElement: Boolean(selectedElement),
    isInstance: Boolean(components.selectedInstanceActionNodeId),
    isGroup: Boolean(layers.canUngroup || selectedElement?.isGroup === true),
    isText: Boolean(selectedElement && isTextElement(selectedElement)),
    isContainer: Boolean(
      selectedElement && isContainerElement(selectedElement),
    ),
    isVector: Boolean(selectedElement && isVectorPath(selectedElement)),
    isImage: Boolean(selectedElement && isImageLayer(selectedElement)),
  });
  const quickIds = quickActionIds({
    kind: quickKind,
    hasAutoLayout: Boolean(
      selectedElement?.isFlexContainer || selectedElement?.isGridContainer,
    ),
    locked: layers.activeLayerLocked,
    hidden: layers.activeLayerHidden,
  });
  const quickLabels: Record<string, string> = {
    "toggle-locked": t(
      layers.activeLayerLocked
        ? "layersPanel.menuUnlock"
        : "layersPanel.menuLock",
    ),
    "toggle-hidden": t(
      layers.activeLayerHidden
        ? "layersPanel.menuShow"
        : "layersPanel.menuHide",
    ),
  };
  const groups = new Map<string, React.ReactNode[]>();
  const quickItems = new Map<string, React.ReactNode>();
  function add(
    heading: string,
    id: string,
    label: string,
    Icon: typeof Icons.CursorArrowIcon,
    run: (() => unknown) | undefined,
    reason?: string | false,
    binding?: string,
  ) {
    const items = groups.get(heading) ?? [];
    const isQuick = quickIds.includes(id);
    const shownLabel = quick && isQuick ? (quickLabels[id] ?? label) : label;
    const keys = binding ? formatShortcutKeycaps(binding, apple) : [];
    const spoken = binding ? formatAccessibleShortcut(binding, apple, t) : "";
    items.push(
      <CommandMenu.Item
        key={id}
        value={id}
        keywords={[
          label,
          heading,
          ...keys,
          spoken,
          ...(id === "version-history"
            ? ["versions", "restore", "checkpoints"]
            : []),
        ]}
        disabled={!run || Boolean(reason)}
        deferSelect={
          !id.startsWith("copy") &&
          !id.startsWith("paste") &&
          id !== "cut" &&
          id !== "eyedropper" &&
          id !== "import"
        }
        onSelect={() => void run?.()}
      >
        <Icon aria-hidden="true" />
        <span className="flex min-w-0 flex-1 flex-col sm:flex-row sm:items-center sm:gap-3">
          <span className="min-w-0 flex-1 wrap-anywhere">{shownLabel}</span>
          {reason && (
            <span
              className="text-xs text-fg-muted wrap-anywhere sm:max-w-1/2"
              title={reason}
            >
              {reason}
            </span>
          )}
        </span>
        {spoken && <span className="sr-only">{spoken}</span>}
        {keys.length > 0 && (
          <span className="flex shrink-0 gap-0.5" aria-hidden="true">
            {keys.map((key) => (
              <Kbd key={key} variant="soft">
                {key}
              </Kbd>
            ))}
          </span>
        )}
      </CommandMenu.Item>,
    );
    groups.set(heading, items);
    if (isQuick && run && !reason) quickItems.set(id, items[items.length - 1]);
  }
  const file = t("designEditor.leftTabs.file");
  if (!widgetEmbed && canEditDesign && design) {
    add(
      file,
      "add-page",
      t("layersPanel.addScreen"),
      Icons.FilePlusIcon,
      handleAddPage,
    );
    add(
      file,
      "rename-design",
      t("home.renameDesign"),
      Icons.Pencil1Icon,
      () => {
        editor.editorFilesAndSaving.setTitleDraft(design.title);
        editor.editorFilesAndSaving.setTitleEditing(true);
      },
    );
    add(
      file,
      "import",
      t("designEditor.fileMenu.import"),
      Icons.UploadIcon,
      openImportFilePicker,
    );
    add(
      file,
      "save-template",
      t("designEditor.saveAsTemplate"),
      Icons.DashboardIcon,
      editor.editorFilesAndSaving.files.length
        ? () => editor.editorLiveEditsAndPresence.setSaveTemplateOpen(true)
        : undefined,
    );
  }
  if (share)
    add(file, "share", `${t("designEditor.share")}…`, Icons.Share1Icon, share);
  add(
    file,
    "version-history",
    t("designEditor.fileMenu.versionHistory"),
    Icons.CounterClockwiseClockIcon,
    () => editor.editorLayoutAndStructure.setHistoryOpen(true),
  );
  groups.set(t("designEditor.keyboardShortcuts.categories.edit"), []);
  const view = t("designEditor.keyboardShortcuts.categories.view");
  if (
    !editor.editorCore.hostOwnsChrome &&
    !editor.editorGenerationAndAccess.pendingQuestions?.length
  ) {
    const interact = mode === "interact";
    if (interact) {
      const controls = layers.interactCapture;
      const reason = controls.selectCaptureDisabledReason ?? undefined;
      add(
        view,
        "select-to-edit",
        t("designEditor.responsiveInteract.selectToEdit"),
        Icons.CursorArrowIcon,
        controls.toggleSelect,
        reason,
        "v",
      );
      if (editor.editorGenerationAndAccess.canCommentDesign) {
        add(
          view,
          "pin-comment",
          t("designEditor.modes.comment"),
          Icons.ChatBubbleIcon,
          controls.toggleComment,
          reason,
          "c",
        );
      }
      if (canEditDesign) {
        for (const [target, key] of INTERACT_CAPTURE_OPTIONS) {
          add(
            t("designEditor.responsiveInteract.capture"),
            "capture-" + target,
            t(`designEditor.responsiveInteract.${key}`),
            Icons.CameraIcon,
            () => controls.capture(target),
            reason,
          );
        }
      }
    }
    if (!anStudioCanvas)
      add(
        view,
        "switch-mode",
        interact
          ? t("designEditor.topBar.modeDesign")
          : t("designEditor.modes.interact"),
        interact ? Icons.Pencil1Icon : Icons.PlayIcon,
        () => changeMode(interact ? "edit" : "interact"),
      );
  }
  for (const item of DESIGN_SHORTCUTS) {
    if (item.appleOnly && !apple) continue;
    if (
      (!hotkeys.enabled || (mode === "interact" && !anStudioCanvas)) &&
      item.category !== "view" &&
      item.id !== "show-shortcuts"
    )
      continue;
    const command = resolve(item);
    if (!command) continue;
    const { run, reason } = command;
    if (!run && (!canEditDesign || !reason)) continue;
    const category =
      item.category === "essential"
        ? item.id === "show-shortcuts"
          ? "view"
          : "edit"
        : item.category;
    add(
      t(`designEditor.keyboardShortcuts.categories.${category}`),
      item.id,
      item.id === "show-shortcuts" ? `${t(item.labelKey)}…` : t(item.labelKey),
      icons[item.id] ?? Icons.LightningBoltIcon,
      run,
      reason,
      item.bindings[0],
    );
  }
  if (hotkeys.enabled && mode !== "interact" && canEditDesign) {
    const textSelected = Boolean(
      selectedElement && isTextElement(selectedElement),
    );
    const setStyle = editor.editorSelectionAndStyles.handleStyleChange;
    const textHeading = t("designEditor.keyboardShortcuts.categories.text");
    const styles = selectedElement?.computedStyles;
    const textCommands: Array<
      [string, string, typeof Icons.CursorArrowIcon, string, string]
    > = [
      [
        "text-align-left",
        "alignLeft",
        Icons.TextAlignLeftIcon,
        "textAlign",
        "left",
      ],
      [
        "text-align-center",
        "alignCenter",
        Icons.TextAlignCenterIcon,
        "textAlign",
        "center",
      ],
      [
        "text-align-right",
        "alignRight",
        Icons.TextAlignRightIcon,
        "textAlign",
        "right",
      ],
      [
        "text-justify",
        "justify",
        Icons.TextAlignJustifyIcon,
        "textAlign",
        "justify",
      ],
      [
        "text-uppercase",
        "uppercase",
        Icons.LetterCaseUppercaseIcon,
        "textTransform",
        "uppercase",
      ],
      [
        "text-lowercase",
        "lowercase",
        Icons.LetterCaseLowercaseIcon,
        "textTransform",
        "lowercase",
      ],
      [
        "text-capitalize",
        "capitalize",
        Icons.LetterCaseCapitalizeIcon,
        "textTransform",
        "capitalize",
      ],
    ];
    for (const [id, key, Icon, property, value] of textCommands) {
      const next =
        property === "textTransform" && styles?.textTransform === value
          ? "none"
          : value;
      add(
        textHeading,
        id,
        t(`designEditor.textCommands.${key}`),
        Icon,
        textSelected ? () => setStyle(property, next) : undefined,
        !textSelected && t("root.selectText"),
      );
    }
  }
  if (!widgetEmbed)
    for (const command of getExportCommands(editor)) {
      add(
        t("designEditor.export"),
        command.label,
        command.label,
        command.separator ? Icons.CodeIcon : Icons.DownloadIcon,
        command.disabled ? undefined : command.run,
      );
    }

  if (quick) return quickIds.map((id) => quickItems.get(id)).filter(Boolean);
  return Array.from(groups, ([heading, items]) =>
    items.length ? (
      <CommandMenu.Group key={heading} heading={heading}>
        {items}
      </CommandMenu.Group>
    ) : null,
  );
}
