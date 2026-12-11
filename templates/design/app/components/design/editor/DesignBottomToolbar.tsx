import { useT } from "@agent-native/core/client/i18n";
import { useFileUploadStatus } from "@agent-native/core/client/uploads";
import { FileStorageSetupContent } from "@agent-native/toolkit/app/chat/FileStorageSetupContent";
import { SegmentedControl } from "@agent-native/toolkit/ui/base-ui/segmented-control";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import { ToggleGroup } from "@agent-native/toolkit/ui/base-ui/toggle-group";
import {
  Toolbar,
  ToolbarSeparator,
  ToolbarGroup as ButtonGroup,
} from "@agent-native/toolkit/ui/base-ui/toolbar";
import { TooltipProvider } from "@agent-native/toolkit/ui/base-ui/tooltip";
import {
  CameraIcon,
  ChatBubbleIcon,
  CursorArrowIcon,
  FrameIcon,
  HandIcon,
  MixIcon,
  Pencil1Icon,
  PlayIcon,
  TextIcon,
} from "@radix-ui/react-icons";
import {
  Fragment,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { PenToolIcon } from "@/components/design/editor/pen-tool-icon";
import type {
  DesignToolbarOption,
  DesignToolbarOverflowEntry,
} from "@/components/design/editor/toolbar-controls";
import {
  DesignModeTab,
  DesignToolbarCompactProvider,
  DesignToolbarButton,
  DesignToolbarMenuTool,
  DesignToolbarOverflowMenu,
  DesignToolbarTool,
} from "@/components/design/editor/toolbar-controls";
import {
  FULL_TOOLBAR,
  pickToolbarFold,
  sameToolbarFold,
  toolbarFoldWidth,
  type ToolbarFold,
  type ToolbarFoldInput,
} from "@/components/design/editor/toolbar-fold";
import { formatShortcutLabel } from "@/components/design/keyboard-shortcuts";
import { useApplePlatform } from "@/hooks/use-shortcut-label";
import { cn } from "@/lib/utils";
import {
  getToolbarGroups,
  type FrameGroupTool,
  type ToolbarGroupId,
} from "@/pages/design-editor/floating-toolbar";
import { MOVE_GROUP_TOOL_PRESENTATIONS } from "@/pages/design-editor/tool-state";
import type { DesignTool, EditorMode } from "@/pages/design-editor/types";

const STORAGE_SETUP_TOAST_ID = "design-file-storage-setup";
export const DESIGN_FILE_STORAGE_REQUIRED_EVENT =
  "design:file-storage-required";

export const INTERACT_CAPTURE_OPTIONS = [
  ["page", "captureWholePage"],
  ["visible", "captureVisible"],
  ["pick", "capturePick"],
] as const;
export type InteractCaptureTarget =
  | (typeof INTERACT_CAPTURE_OPTIONS)[number][0]
  | "refresh";

type ToolbarGroup = {
  id: ToolbarGroupId;
  active: boolean;
  label: string;
  /** The group's name, which names its chevron; the armed variant names the main button. */
  groupLabel: string;
  icon: ReactNode;
  primaryShortcut?: string | undefined;
  description?: string | undefined;
  onClick: () => void;
  options: DesignToolbarOption[];
};

type FoldableItem = {
  id: string;
  node: ReactNode;
  entry: DesignToolbarOverflowEntry;
};

const DESIGN_BOTTOM_TOOLBAR_DOCK_ATTRIBUTE = "data-design-bottom-toolbar-dock";

const OVERFLOW_BUTTON_ESTIMATE = 36;

function contentWidth(element: HTMLElement) {
  const style = getComputedStyle(element);
  return (
    element.clientWidth -
    (parseFloat(style.paddingLeft) || 0) -
    (parseFloat(style.paddingRight) || 0)
  );
}

function frameWidth(toolbar: HTMLElement, dock: HTMLElement | null) {
  const wrapper = toolbar.parentElement;
  if (!wrapper || wrapper === dock) return 0;
  const style = getComputedStyle(wrapper);
  return (
    (parseFloat(style.paddingLeft) || 0) +
    (parseFloat(style.paddingRight) || 0) +
    (parseFloat(style.borderLeftWidth) || 0) +
    (parseFloat(style.borderRightWidth) || 0)
  );
}

function naturalWidth(toolbar: HTMLElement) {
  return toolbar.scrollWidth + (toolbar.offsetWidth - toolbar.clientWidth);
}

function itemWidth(toolbar: HTMLElement, selector: string) {
  const element = toolbar.querySelector<HTMLElement>(selector);
  if (!element) return null;
  const gap =
    parseFloat(getComputedStyle(element.parentElement ?? toolbar).columnGap) ||
    0;
  return element.getBoundingClientRect().width + gap;
}

function useToolbarFold({
  contentKey,
  itemIds,
  steps,
  canCompact,
}: {
  contentKey: string;
  itemIds: string[];
  steps: ToolbarFoldInput["steps"];
  canCompact: boolean;
}) {
  const [fold, setFold] = useState<ToolbarFold | null>(null);
  const [wraps, setWraps] = useState(false);
  const [measuredKey, setMeasuredKey] = useState(contentKey);
  if (measuredKey !== contentKey) {
    setMeasuredKey(contentKey);
    setFold(null);
    setWraps(false);
  }
  const toolbarRef = useRef<HTMLDivElement | null>(null);
  const metrics = useRef({
    available: Number.POSITIVE_INFINITY,
    fixed: 0,
    overflow: OVERFLOW_BUTTON_ESTIMATE,
    items: new Map<string, number>(),
  });
  const latest = useRef({ fold, wraps, itemIds, steps, canCompact });
  useLayoutEffect(() => {
    latest.current = { fold, wraps, itemIds, steps, canCompact };
  });

  const overflows = useCallback((next: ToolbarFold) => {
    if (next.compact) return false;
    const { itemIds: ids } = latest.current;
    const { available, fixed, overflow, items } = metrics.current;
    return (
      toolbarFoldWidth(next, {
        fixed,
        overflow,
        items: ids.map((id) => items.get(id) ?? 0),
      }) > available
    );
  }, []);

  const pick = useCallback((current: ToolbarFold | null) => {
    const {
      itemIds: ids,
      steps: foldSteps,
      canCompact: compact,
    } = latest.current;
    const { available, fixed, overflow, items } = metrics.current;
    return pickToolbarFold({
      available,
      fixed,
      overflow,
      items: ids.map((id) => items.get(id) ?? 0),
      steps: foldSteps,
      canCompact: compact,
      current,
    });
  }, []);

  const remeasure = useCallback(
    (toolbar: HTMLElement, current: ToolbarFold) => {
      if (current.compact) return;
      const { itemIds: ids } = latest.current;
      let foldable = 0;
      for (const id of ids.slice(0, ids.length - current.folded)) {
        const width = itemWidth(toolbar, `[data-design-toolbar-group="${id}"]`);
        if (width !== null) metrics.current.items.set(id, width);
        foldable += metrics.current.items.get(id) ?? 0;
      }
      if (current.folded > 0) {
        const overflow = itemWidth(toolbar, "[data-design-toolbar-overflow]");
        if (overflow !== null) metrics.current.overflow = overflow;
        foldable += metrics.current.overflow;
      }
      metrics.current.fixed = naturalWidth(toolbar) - foldable;
    },
    [],
  );

  useLayoutEffect(() => {
    if (fold !== null) return;
    const toolbar = toolbarRef.current;
    if (!toolbar) return;
    remeasure(toolbar, FULL_TOOLBAR);
    const dock =
      toolbar.closest<HTMLElement>(
        `[${DESIGN_BOTTOM_TOOLBAR_DOCK_ATTRIBUTE}]`,
      ) ?? toolbar.parentElement;
    if (dock)
      metrics.current.available =
        contentWidth(dock) - frameWidth(toolbar, dock);
    const next = pick(null);
    setFold(next);
    setWraps(overflows(next));
  }, [fold, overflows, pick, remeasure]);

  const attachToolbar = useCallback(
    (toolbar: HTMLDivElement | null) => {
      toolbarRef.current = toolbar;
      if (!toolbar) return;
      const onWheel = (event: WheelEvent) => {
        if (
          !event.ctrlKey &&
          Math.abs(event.deltaX) > Math.abs(event.deltaY) &&
          toolbar.scrollWidth <= toolbar.clientWidth
        )
          event.preventDefault();
      };
      toolbar.addEventListener("wheel", onWheel, { passive: false });
      const dock =
        toolbar.closest<HTMLElement>(
          `[${DESIGN_BOTTOM_TOOLBAR_DOCK_ATTRIBUTE}]`,
        ) ?? toolbar.parentElement;
      const observer =
        typeof ResizeObserver === "undefined"
          ? null
          : new ResizeObserver((entries) => {
              const current = latest.current.fold;
              if (current === null) return;
              for (const entry of entries) {
                if (entry.target === dock)
                  metrics.current.available =
                    entry.contentRect.width - frameWidth(toolbar, dock);
                else if (!latest.current.wraps) remeasure(toolbar, current);
              }
              const next = pick(current);
              if (!sameToolbarFold(current, next)) setFold(next);
              const nextWraps = overflows(next);
              if (nextWraps !== latest.current.wraps) setWraps(nextWraps);
            });
      if (dock) observer?.observe(dock);
      observer?.observe(toolbar);
      return () => {
        toolbar.removeEventListener("wheel", onWheel);
        observer?.disconnect();
      };
    },
    [overflows, pick, remeasure],
  );

  return {
    fold: fold ?? FULL_TOOLBAR,
    measuring: fold === null,
    wraps: fold !== null && wraps,
    attachToolbar,
  };
}

export function DesignBottomToolbar({
  mode,
  activeTool,
  pinMode,
  hasActiveFile,
  onFrameToolDrawsChange,
  onMove,
  onHand,
  onFrame,
  onText,
  onPen,
  onCommentPin,
  canComment,
  onCommands,
  imageActive = false,
  interactControls,
  onSelectToEdit,
  selectToEditActive = false,
  onInteractComment,
  interactCommentActive = false,
  onCapture,
  refreshFrameName,
  selectCaptureDisabledReason,
  onModeChange,
  showModeTabs,
  hideModeSwitch,
  zoomControl,
}: {
  mode: EditorMode;
  activeTool: DesignTool;
  pinMode: boolean;
  hasActiveFile: boolean;
  onFrameToolDrawsChange: (value: FrameGroupTool) => void;
  onMove: () => void;
  onHand: () => void;
  onFrame: () => void;
  onText: () => void;
  onPen: () => void;
  onCommentPin: () => void;
  /** Comments need a signed-in commenter; a widget's write ticket does not cover them. */
  canComment: boolean;
  onCommands?: (() => void) | undefined;
  imageActive?: boolean;
  interactControls?: ReactNode;
  onSelectToEdit?: () => void;
  selectToEditActive?: boolean;
  onInteractComment?: () => void;
  interactCommentActive?: boolean;
  onCapture?: (target: InteractCaptureTarget) => void;
  refreshFrameName?: string | null | undefined;
  selectCaptureDisabledReason?: string | null | undefined;
  onModeChange: (mode: EditorMode) => void;
  showModeTabs: boolean;
  hideModeSwitch?: boolean;
  zoomControl?: ReactNode;
}) {
  const t = useT();
  const fileUploadStatus = useFileUploadStatus();
  const canUploadMedia =
    fileUploadStatus.isSuccess && fileUploadStatus.data.configured === true;
  const fileStorageMissing =
    fileUploadStatus.isSuccess && fileUploadStatus.data.configured === false;
  const fileStorageUnavailable = !fileUploadStatus.isSuccess;
  const [storageSetupOpen, setStorageSetupOpen] = useState(false);
  const applePlatform = useApplePlatform();
  useEffect(() => {
    const openStorageSetup = () => setStorageSetupOpen(true);
    window.addEventListener(
      DESIGN_FILE_STORAGE_REQUIRED_EVENT,
      openStorageSetup,
    );
    return () =>
      window.removeEventListener(
        DESIGN_FILE_STORAGE_REQUIRED_EVENT,
        openStorageSetup,
      );
  }, []);
  useEffect(() => {
    if (canUploadMedia) setStorageSetupOpen(false);
  }, [canUploadMedia]);
  const showStorageSetup =
    storageSetupOpen && (fileStorageMissing || fileStorageUnavailable);
  const refetchFileUploadStatus = useRef(fileUploadStatus.refetch);
  refetchFileUploadStatus.current = fileUploadStatus.refetch;
  const storageSetupContent = fileStorageUnavailable ? (
    <FileStorageSetupContent
      status="unavailable"
      onRetry={() => void refetchFileUploadStatus.current()}
      onClose={() => toast.close(STORAGE_SETUP_TOAST_ID)}
    />
  ) : (
    <FileStorageSetupContent
      onConnected={() => void refetchFileUploadStatus.current()}
      onClose={() => toast.close(STORAGE_SETUP_TOAST_ID)}
    />
  );
  const latestStorageSetupContent = useRef(storageSetupContent);
  latestStorageSetupContent.current = storageSetupContent;
  useEffect(() => {
    if (!showStorageSetup) {
      toast.close(STORAGE_SETUP_TOAST_ID);
      return;
    }
    toast.add({
      id: STORAGE_SETUP_TOAST_ID,
      timeout: 0,
      onClose: () => setStorageSetupOpen(false),
      content: latestStorageSetupContent.current,
    });
  }, [showStorageSetup]);
  useEffect(() => {
    toast.update(STORAGE_SETUP_TOAST_ID, {
      content: latestStorageSetupContent.current,
    });
  }, [fileStorageUnavailable]);
  useEffect(() => () => toast.close(STORAGE_SETUP_TOAST_ID), []);

  const shortcut = (binding: string) =>
    formatShortcutLabel(binding, applePlatform);
  const optionsLabel = (group: string) =>
    t("designEditor.tools.options", { tool: group });
  const moveGroup: ToolbarGroup = {
    id: "move",
    active: activeTool === "move" && mode === "edit",
    label: t("designEditor.tools.move"),
    groupLabel: t("designEditor.tools.move"),
    icon: <CursorArrowIcon className="-translate-x-[0.67px]" />,
    primaryShortcut: MOVE_GROUP_TOOL_PRESENTATIONS.move.shortcut,
    description: t("designEditor.toolHelp.move"),
    onClick: onMove,
    options: [],
  };
  const handGroup: ToolbarGroup = {
    id: "hand",
    active: activeTool === "hand",
    label: t("designEditor.tools.hand"),
    groupLabel: t("designEditor.tools.hand"),
    icon: <HandIcon />,
    primaryShortcut: MOVE_GROUP_TOOL_PRESENTATIONS.hand.shortcut,
    description: t("designEditor.toolHelp.hand"),
    onClick: onHand,
    options: [],
  };

  const createGroup: ToolbarGroup = {
    id: "frame",
    active: activeTool === "frame",
    label: t("designEditor.tools.frame"),
    groupLabel: t("designEditor.tools.frame"),
    icon: <FrameIcon />,
    primaryShortcut: "F",
    description: t("designEditor.toolHelp.frame"),
    onClick: () => {
      onFrameToolDrawsChange("frame");
      onFrame();
    },
    options: [],
  };

  const textGroup: ToolbarGroup = {
    id: "text",
    active: activeTool === "text",
    label: t("designEditor.tools.text"),
    groupLabel: t("designEditor.tools.text"),
    icon: <TextIcon />,
    primaryShortcut: "T",
    description: t("designEditor.toolHelp.text"),
    onClick: onText,
    options: [],
  };

  const penGroup: ToolbarGroup = {
    id: "pen",
    active: activeTool === "pen",
    label: t("designEditor.tools.pen"),
    groupLabel: t("designEditor.tools.pen"),
    icon: <PenToolIcon />,
    primaryShortcut: "P",
    description: t("designEditor.toolHelp.pen"),
    onClick: onPen,
    options: [],
  };

  const commentGroup: ToolbarGroup = {
    id: "comment",
    active: activeTool === "comment" && mode === "comment" && pinMode,
    label: t("designEditor.modes.comment"),
    groupLabel: t("designEditor.modes.comment"),
    icon: <ChatBubbleIcon className="-translate-y-[1.33px]" />,
    primaryShortcut: "C",
    description: t("designEditor.toolHelp.comment"),
    onClick: onCommentPin,
    options: [],
  };

  const groupsById: Record<ToolbarGroupId, ToolbarGroup> = {
    move: moveGroup,
    hand: handGroup,
    frame: createGroup,
    text: textGroup,
    pen: penGroup,
    comment: commentGroup,
  };
  const groups = getToolbarGroups(mode, { canComment })
    .map((id) => groupsById[id])
    .map((group) =>
      imageActive
        ? {
            ...group,
            active: false,
            options: group.options.map((option) => ({
              ...option,
              active: false,
            })),
          }
        : group,
    );
  const renderGroup = (group: ToolbarGroup) => (
    <DesignToolbarTool
      key={group.id}
      groupId={group.id}
      active={group.active}
      grouped
      label={group.label}
      icon={group.icon}
      optionsLabel={optionsLabel(group.groupLabel)}
      options={group.options}
      onPrimary={group.onClick}
      primaryShortcut={group.primaryShortcut}
      description={group.description}
    />
  );
  const groupItem = (group: ToolbarGroup): FoldableItem => ({
    id: group.id,
    node: renderGroup(group),
    entry: {
      key: group.id,
      label: group.options.length > 1 ? group.groupLabel : group.label,
      icon: group.icon,
      shortcut: group.primaryShortcut
        ? shortcut(group.primaryShortcut)
        : undefined,
      active: group.active,
      onSelect: group.onClick,
      options: group.options,
    },
  });
  const toggleItem = ({
    id,
    label,
    icon,
    binding,
    description,
    disabledReason,
    active,
    onSelect,
  }: {
    id: string;
    label: string;
    icon: ReactNode;
    binding?: string;
    description?: string;
    disabledReason?: string | undefined;
    active: boolean;
    onSelect: () => void;
  }): FoldableItem => ({
    id,
    node: (
      <DesignToolbarTool
        key={id}
        groupId={id}
        active={active}
        label={label}
        icon={icon}
        optionsLabel={optionsLabel(label)}
        options={[]}
        onPrimary={onSelect}
        {...(binding ? { primaryShortcut: binding } : {})}
        description={description}
        disabled={Boolean(disabledReason)}
        disabledReason={disabledReason}
      />
    ),
    entry: {
      key: id,
      label,
      icon,
      ...(binding ? { shortcut: shortcut(binding) } : {}),
      active,
      disabled: Boolean(disabledReason),
      disabledReason,
      onSelect,
    },
  });
  const interact = mode === "interact";
  const separator = <ToolbarSeparator data-design-toolbar-separator="" />;
  const selectCaptureReason = selectCaptureDisabledReason || undefined;
  const captureItem = ((): FoldableItem | null => {
    if (!onCapture) return null;
    const label = t("designEditor.responsiveInteract.capture");
    const icon = <CameraIcon />;
    const options = [
      ...(refreshFrameName
        ? [
            {
              key: "refresh",
              label: t("designEditor.responsiveInteract.captureRefresh", {
                name: refreshFrameName,
              }),
              icon: null,
              disabled: Boolean(selectCaptureReason),
              onSelect: () => onCapture("refresh"),
            },
          ]
        : []),
      ...INTERACT_CAPTURE_OPTIONS.map(([target, key]) => ({
        key: target,
        label: t(`designEditor.responsiveInteract.${key}`),
        icon: null,
        disabled: Boolean(selectCaptureReason),
        onSelect: () => onCapture(target),
      })),
    ];
    return {
      id: "capture",
      node: (
        <DesignToolbarMenuTool
          key="capture"
          groupId="capture"
          label={label}
          description={t("designEditor.responsiveInteract.captureHint")}
          disabled={Boolean(selectCaptureReason)}
          disabledReason={selectCaptureReason}
          icon={icon}
          heading={label}
          options={options}
        />
      ),
      entry: {
        key: "capture",
        label,
        icon,
        options,
        disabled: Boolean(selectCaptureReason),
        disabledReason: selectCaptureReason,
      },
    };
  })();
  const leadingGroups = groups.filter(
    (group) => group.id === "move" || group.id === "hand",
  );
  const commandsLabel = t("root.quickActions");
  const commandsIcon = <MixIcon aria-hidden="true" />;
  const commandsItem: FoldableItem | null = onCommands
    ? {
        id: "commands",
        node: (
          <ButtonGroup key="commands" data-design-toolbar-group="commands">
            <DesignToolbarButton
              label={commandsLabel}
              icon={commandsIcon}
              shortcut="$mod+k"
              description={t("designEditor.toolHelp.commands")}
              dialogShortcut={applePlatform ? "Meta+k" : "Control+k"}
              onClick={onCommands}
            />
          </ButtonGroup>
        ),
        entry: {
          key: "commands",
          label: commandsLabel,
          icon: commandsIcon,
          shortcut: shortcut("$mod+k"),
          onSelect: onCommands,
        },
      }
    : null;
  const foldableItems: FoldableItem[] = (
    interact
      ? [
          onSelectToEdit
            ? toggleItem({
                id: "select",
                label: t("designEditor.responsiveInteract.selectToEdit"),
                icon: <CursorArrowIcon className="-translate-x-[0.67px]" />,
                binding: "V",
                description: t(
                  "designEditor.responsiveInteract.selectToEditHint",
                ),
                disabledReason: selectCaptureReason,
                active: selectToEditActive,
                onSelect: onSelectToEdit,
              })
            : null,
          onInteractComment
            ? toggleItem({
                id: "comment",
                label: t("designEditor.modes.comment"),
                icon: <ChatBubbleIcon className="-translate-y-[1.33px]" />,
                binding: "C",
                description: t("designEditor.toolHelp.comment"),
                disabledReason: selectCaptureReason,
                active: interactCommentActive,
                onSelect: onInteractComment,
              })
            : null,
          captureItem,
          commandsItem,
        ]
      : [
          ...groups
            .filter((group) => group.id !== "move" && group.id !== "hand")
            .map(groupItem),
          commandsItem,
        ]
  ).filter((item): item is FoldableItem => item !== null);
  const canCompact = interact && Boolean(interactControls);
  const showModes = showModeTabs && !hideModeSwitch;
  const hasToolControls = interact
    ? Boolean(interactControls) || foldableItems.length > 0
    : groups.length > 0;
  const { fold, measuring, wraps, attachToolbar } = useToolbarFold({
    contentKey: [
      mode,
      interactControls ? "controls" : "",
      zoomControl ? "zoom" : "",
      showModes ? "tabs" : "",
      ...leadingGroups.map((group) => group.id),
      ...foldableItems.map((item) => item.id),
    ].join(" "),
    itemIds: foldableItems.map((item) => item.id),
    steps: interact ? "all" : "progressive",
    canCompact,
  });
  const shownCount = foldableItems.length - fold.folded;
  const foldedEntries = foldableItems
    .slice(shownCount)
    .map((item) => item.entry);
  const shownItems = foldableItems.slice(0, shownCount);
  const toolItems = interact
    ? []
    : shownItems.filter((item) => item.id !== "commands");
  const trailingItems = interact
    ? shownItems
    : shownItems.filter((item) => item.id === "commands");
  const armedTool = groups.find((group) => group.active)?.id;
  const toolControls = (
    <>
      {interact ? (
        interactControls
      ) : (
        <ToggleGroup
          aria-label={t("designEditor.designTools")}
          value={armedTool ? [armedTool] : []}
        >
          {leadingGroups.map(renderGroup)}
          {toolItems.map((item) => (
            <Fragment key={item.id}>{item.node}</Fragment>
          ))}
        </ToggleGroup>
      )}
      {interact && interactControls && trailingItems.length > 0
        ? separator
        : null}
      {interact
        ? trailingItems.map((item) => (
            <Fragment key={item.id}>{item.node}</Fragment>
          ))
        : null}
      {foldedEntries.length > 0 ? (
        <DesignToolbarOverflowMenu
          label={t("designEditor.tools.more")}
          entries={foldedEntries}
        />
      ) : null}
    </>
  );

  const modes: Array<{
    key: EditorMode;
    active: boolean;
    label: string;
    description?: string;
    icon: ReactNode;
    onClick: () => void;
  }> = [
    {
      key: "interact",
      active: mode === "interact",
      label: t("designEditor.modes.interact"),
      description: t("designEditor.toolHelp.interact"),
      icon: <PlayIcon className="-translate-x-[0.5px]" />,
      onClick: () => onModeChange("interact"),
    },
    {
      key: "edit",
      active: mode === "edit" || mode === "comment",
      label: t("designEditor.topBar.modeDesign"),
      description: t("designEditor.toolHelp.design"),
      icon: (
        <Pencil1Icon className="-translate-x-[0.53px] translate-y-[0.53px]" />
      ),
      onClick: () => onModeChange("edit"),
    },
  ];
  const modeTabs = showModes ? (
    <SegmentedControl
      size="lg"
      value={modes.find((item) => item.active)?.key ?? ""}
      onValueChange={(next) =>
        modes.find((item) => item.key === next)?.onClick()
      }
    >
      {modes.map((item) => (
        <DesignModeTab
          key={item.key}
          value={item.key}
          label={item.label}
          description={item.description}
          icon={item.icon}
        />
      ))}
    </SegmentedControl>
  ) : null;
  const utilityItems = interact ? [] : trailingItems;
  const hasUtility = utilityItems.length > 0 || Boolean(zoomControl);
  const utility = hasUtility ? (
    <>
      {hasToolControls ? separator : null}
      {utilityItems.map((item) => (
        <Fragment key={item.id}>{item.node}</Fragment>
      ))}
      {zoomControl ? (
        <div data-design-toolbar-zoom className="flex shrink-0 items-center">
          {zoomControl}
        </div>
      ) : null}
    </>
  ) : null;
  if (!hasToolControls && !showModes && !zoomControl) return null;
  return (
    <TooltipProvider delay={300} timeout={150}>
      <DesignToolbarCompactProvider value={fold.compact}>
        <div
          className={cn(
            "pointer-events-auto rounded-[var(--radius-5)] ring-1 ring-line bg-surface-raised px-1 py-2 shadow-elevation-4",
            measuring ? "w-max max-w-none" : "max-w-full",
          )}
        >
          <Toolbar
            size="lg"
            ref={attachToolbar}
            data-design-bottom-toolbar
            data-design-toolbar-mode={
              mode === "interact" ? "interact" : "design"
            }
            data-design-toolbar-layout={
              fold.compact
                ? "smallest"
                : wraps
                  ? "wrapped"
                  : fold.folded > 0
                    ? "folded"
                    : "full"
            }
            className={cn(
              "-my-1 overscroll-x-contain px-1 py-1",
              measuring
                ? "w-max max-w-none"
                : wraps
                  ? "max-w-full flex-wrap justify-center"
                  : "max-w-full overflow-x-auto",
            )}
          >
            {toolControls}
            {utility}
            {modeTabs ? (
              <>
                {hasToolControls || hasUtility ? separator : null}
                {modeTabs}
              </>
            ) : null}
          </Toolbar>
        </div>
      </DesignToolbarCompactProvider>
    </TooltipProvider>
  );
}
