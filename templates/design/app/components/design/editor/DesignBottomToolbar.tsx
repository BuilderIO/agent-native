import { useT } from "@agent-native/core/client/i18n";
import { useFileUploadStatus } from "@agent-native/core/client/uploads";
import { FileStorageSetupContent } from "@agent-native/toolkit/app/chat/FileStorageSetupContent";
import { SegmentedControl } from "@agent-native/toolkit/ui/base-ui/segmented-control";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import {
  Toolbar,
  ToolbarSeparator,
  ToolbarGroup as ButtonGroup,
} from "@agent-native/toolkit/ui/base-ui/toolbar";
import { TooltipProvider } from "@agent-native/toolkit/ui/base-ui/tooltip";
import {
  ArrowRightIcon,
  ChatBubbleIcon,
  CircleIcon,
  CursorArrowIcon,
  FrameIcon,
  HandIcon,
  ImageIcon,
  MagnifyingGlassIcon,
  Pencil1Icon,
  Pencil2Icon,
  PlayIcon,
  SizeIcon,
  SlashIcon,
  SquareIcon,
  StarIcon,
  TextIcon,
} from "@radix-ui/react-icons";
import {
  IconDevices,
  IconHexagon,
  IconScan,
  IconSparkles,
} from "@tabler/icons-react";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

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
  getActiveFrameGroupTool,
  getActivePenGroupTool,
  getActiveShapeGroupTool,
  getToolbarGroups,
  resolveGroupTool,
  type FrameGroupTool,
  type PenGroupTool,
  type ToolbarGroupId,
} from "@/pages/design-editor/floating-toolbar";
import {
  MOVE_GROUP_TOOL_PRESENTATIONS,
  getMoveGroupToolPresentation,
} from "@/pages/design-editor/tool-state";
import type {
  DesignTool,
  EditorMode,
  ShapeTool,
} from "@/pages/design-editor/types";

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

/** One tool of a group: its menu row, and the group's main button while it is the one shown. */
type ToolDescriptor<Tool extends string> = {
  key: Tool;
  label: string;
  shortcut?: string;
  description?: string;
  disabled?: boolean;
  icon: () => ReactNode;
  select: () => void;
};

type ToolbarGroup = {
  id: ToolbarGroupId;
  active: boolean;
  label: string;
  /** The group's name, which names its chevron; the armed variant names the main button. */
  groupLabel: string;
  icon: ReactNode;
  primaryShortcut?: string | undefined;
  description?: string | undefined;
  variantActive?: boolean;
  onClick: () => void;
  options: DesignToolbarOption[];
};

/**
 * The tool a group had armed last. State is set while rendering rather than in
 * an effect, so the main button is on the right icon in the frame the tool
 * changes, whoever changed it (a click, a hotkey, the agent).
 */
function useLastUsedTool<Tool extends string>(
  active: Tool | null,
  initial: Tool,
): Tool {
  const [lastUsed, setLastUsed] = useState(initial);
  if (active !== null && active !== lastUsed) setLastUsed(active);
  return lastUsed;
}

/**
 * A group whose main button arms one of several tools: the one in use, else the
 * last one, unarmed. The group is highlighted while any of its tools is armed.
 */
function buildToolVariantGroup<Tool extends string>({
  id,
  groupLabel,
  tools,
  active,
  lastUsed,
  shortcutLabel,
  extraOptions = [],
}: {
  id: ToolbarGroupId;
  groupLabel: string;
  tools: ToolDescriptor<Tool>[];
  active: Tool | null;
  lastUsed: Tool;
  shortcutLabel: (binding: string) => string;
  extraOptions?: DesignToolbarOption[];
}): ToolbarGroup {
  const { tool, armed } = resolveGroupTool({
    active,
    lastUsed,
    available: tools.map((candidate) => candidate.key),
  });
  const main = tools.find((candidate) => candidate.key === tool)!;
  return {
    id,
    active: armed,
    label: main.label,
    groupLabel,
    icon: main.icon(),
    primaryShortcut: main.shortcut,
    description: main.description,
    onClick: main.select,
    options: [
      ...tools.map((candidate) => ({
        key: candidate.key,
        label: candidate.label,
        icon: candidate.icon(),
        shortcut: candidate.shortcut
          ? shortcutLabel(candidate.shortcut)
          : undefined,
        active: candidate.key === active,
        disabled: candidate.disabled,
        onSelect: candidate.select,
      })),
      ...extraOptions,
    ],
  };
}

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

function itemWidth(toolbar: HTMLElement, selector: string, gap: number) {
  const element = toolbar.querySelector<HTMLElement>(`:scope > ${selector}`);
  return element ? element.getBoundingClientRect().width + gap : null;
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
      const gap = parseFloat(getComputedStyle(toolbar).columnGap) || 0;
      const { itemIds: ids } = latest.current;
      let foldable = 0;
      for (const id of ids.slice(0, ids.length - current.folded)) {
        const width = itemWidth(
          toolbar,
          `[data-design-toolbar-group="${id}"]`,
          gap,
        );
        if (width !== null) metrics.current.items.set(id, width);
        foldable += metrics.current.items.get(id) ?? 0;
      }
      if (current.folded > 0) {
        const overflow = itemWidth(
          toolbar,
          "[data-design-toolbar-overflow]",
          gap,
        );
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
  frameToolDraws,
  onFrameToolDrawsChange,
  onMove,
  onHand,
  onScale,
  onFrame,
  onText,
  onShape,
  onPen,
  onCommentPin,
  canComment,
  onCommands,
  onAskAgent,
  askAgentActive = false,
  onImage,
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
  zoomControl,
}: {
  mode: EditorMode;
  activeTool: DesignTool;
  pinMode: boolean;
  hasActiveFile: boolean;
  frameToolDraws: FrameGroupTool;
  onFrameToolDrawsChange: (value: FrameGroupTool) => void;
  onMove: () => void;
  onHand: () => void;
  onScale: () => void;
  onFrame: () => void;
  onText: () => void;
  onShape: (tool: ShapeTool) => void;
  onPen: () => void;
  /** Toggles the comment pin tool, which also opens the Threads panel. */
  onCommentPin: () => void;
  /** Comments need a signed-in commenter; a widget's write ticket does not cover them. */
  canComment: boolean;
  onCommands?: (() => void) | undefined;
  onAskAgent?: (() => void) | undefined;
  askAgentActive?: boolean;
  onImage?: (() => void) | undefined;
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
  // Each group's main button keeps the last tool armed, so a second click draws
  // another Rectangle rather than going back to a Frame.
  const activeFrameTool = getActiveFrameGroupTool(activeTool, frameToolDraws);
  const activeShapeTool = getActiveShapeGroupTool(activeTool);
  const activePenTool = getActivePenGroupTool(activeTool);
  const lastPenTool = useLastUsedTool<PenGroupTool>(activePenTool, "pen");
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
  const moveGroup = ((): ToolbarGroup => {
    const groupLabel = t("designEditor.tools.move");
    const armed = getMoveGroupToolPresentation(activeTool);
    const moveShortcut = (tool: keyof typeof MOVE_GROUP_TOOL_PRESENTATIONS) =>
      shortcut(MOVE_GROUP_TOOL_PRESENTATIONS[tool].shortcut);
    return {
      id: "move",
      active:
        (activeTool === "move" && mode === "edit") ||
        activeTool === "hand" ||
        activeTool === "scale",
      label: t(armed.labelKey),
      groupLabel,
      icon:
        armed.tool === "hand" ? (
          <HandIcon />
        ) : armed.tool === "scale" ? (
          <SizeIcon />
        ) : (
          <CursorArrowIcon />
        ),
      primaryShortcut: armed.shortcut,
      description: t(`designEditor.toolHelp.${armed.tool}`),
      onClick:
        armed.tool === "hand"
          ? onHand
          : armed.tool === "scale"
            ? onScale
            : onMove,
      options: [
        {
          key: "move",
          label: t("designEditor.tools.move"),
          icon: <CursorArrowIcon />,
          shortcut: moveShortcut("move"),
          active: activeTool === "move" && mode === "edit",
          onSelect: onMove,
        },
        {
          key: "hand",
          label: t("designEditor.tools.hand"),
          icon: <HandIcon />,
          shortcut: moveShortcut("hand"),
          active: activeTool === "hand",
          onSelect: onHand,
        },
        {
          key: "scale",
          label: t("designEditor.tools.scale"),
          icon: <SizeIcon />,
          shortcut: moveShortcut("scale"),
          active: activeTool === "scale",
          onSelect: onScale,
        },
      ],
    };
  })();

  const createGroup = ((): ToolbarGroup => {
    const shapeOption = (
      key: ShapeTool,
      icon: ReactNode,
      binding?: string,
    ): DesignToolbarOption => ({
      key,
      label: t(`designEditor.tools.${key}`),
      icon,
      ...(binding ? { shortcut: shortcut(binding) } : {}),
      active: key === activeShapeTool,
      onSelect: () => onShape(key),
    });
    const selectFrame = () => {
      onFrameToolDrawsChange("frame");
      onFrame();
    };
    const selectScreen = () => {
      onFrameToolDrawsChange("screen");
      onFrame();
    };
    return {
      id: "frame",
      active: activeFrameTool !== null,
      label: t("designEditor.tools.frame"),
      groupLabel: t("designEditor.tools.frame"),
      icon: <FrameIcon />,
      primaryShortcut: "F",
      description: t("designEditor.toolHelp.frame"),
      variantActive: activeShapeTool !== null,
      onClick: selectFrame,
      options: [
        {
          key: "frame",
          label: t("designEditor.tools.frame"),
          icon: <FrameIcon />,
          shortcut: shortcut("F"),
          active: activeFrameTool === "frame",
          onSelect: selectFrame,
        },
        {
          key: "screen",
          label: t("designEditor.tools.screen"),
          icon: <IconDevices />,
          active: activeFrameTool === "screen",
          onSelect: selectScreen,
        },
        shapeOption("rect", <SquareIcon />, "r"),
        shapeOption("ellipse", <CircleIcon />, "o"),
        shapeOption("line", <SlashIcon />, "l"),
        shapeOption("arrow", <ArrowRightIcon />, "shift+l"),
        shapeOption("polygon", <IconHexagon />),
        shapeOption("star", <StarIcon />),
      ],
    };
  })();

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

  const penGroup = buildToolVariantGroup<PenGroupTool>({
    id: "pen",
    groupLabel: t("designEditor.tools.pen"),
    active: activePenTool,
    lastUsed: lastPenTool,
    shortcutLabel: shortcut,
    tools: [
      {
        key: "pen",
        label: t("designEditor.tools.pen"),
        shortcut: "P",
        description: t("designEditor.toolHelp.pen"),
        icon: () => <Pencil2Icon />,
        select: onPen,
      },
    ],
  });

  const commentGroup: ToolbarGroup = {
    id: "comment",
    active: activeTool === "comment" && mode === "comment" && pinMode,
    label: t("designEditor.modes.comment"),
    groupLabel: t("designEditor.modes.comment"),
    icon: <ChatBubbleIcon />,
    primaryShortcut: "C",
    description: t("designEditor.toolHelp.comment"),
    onClick: onCommentPin,
    options: [],
  };

  const groupsById: Record<ToolbarGroupId, ToolbarGroup> = {
    move: moveGroup,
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
            variantActive: false,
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
      label={group.label}
      icon={group.icon}
      optionsLabel={optionsLabel(group.groupLabel)}
      options={group.options}
      variantActive={group.variantActive ?? false}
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
      active: group.active || (group.variantActive ?? false),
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
  const askAgentItem =
    onAskAgent && (interact || groups.length > 0)
      ? toggleItem({
          id: "ask-agent",
          label: t("designEditor.tools.askAgent"),
          icon: <IconSparkles />,
          binding: "/",
          description: t("designEditor.toolHelp.askAgent"),
          active: askAgentActive,
          onSelect: onAskAgent,
        })
      : null;
  const imageItem =
    onImage && (interact || groups.length > 0)
      ? toggleItem({
          id: "image",
          label: t("designEditor.imageBar.tool"),
          icon: <ImageIcon />,
          description: t("designEditor.imageBar.toolHelp"),
          active: imageActive,
          onSelect: onImage,
        })
      : null;
  const separator = <ToolbarSeparator />;
  const selectCaptureReason = selectCaptureDisabledReason || undefined;
  const captureItem = ((): FoldableItem | null => {
    if (!onCapture) return null;
    const label = t("designEditor.responsiveInteract.capture");
    const icon = <IconScan />;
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
  const leadingGroups = groups.filter((group) => group.id === "move");
  const commandsLabel = t("root.searchCommands");
  const commandsIcon = <MagnifyingGlassIcon aria-hidden="true" />;
  const commandsItem: FoldableItem | null = onCommands
    ? {
        id: "commands",
        node: (
          <ButtonGroup key="commands" data-design-toolbar-group="commands">
            <DesignToolbarButton
              label={commandsLabel}
              icon={commandsIcon}
              shortcut="$mod+k"
              dialogShortcut={applePlatform ? "Meta+k" : "Control+k"}
              onClick={onCommands}
            />
          </ButtonGroup>
        ),
        entry: {
          key: "commands",
          label: `${commandsLabel}…`,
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
                icon: <CursorArrowIcon />,
                binding: "V",
                description: t(
                  "designEditor.responsiveInteract.selectToEditHint",
                ),
                disabledReason: selectCaptureReason,
                active: selectToEditActive,
                onSelect: onSelectToEdit,
              })
            : null,
          askAgentItem,
          imageItem,
          onInteractComment
            ? toggleItem({
                id: "comment",
                label: t("designEditor.modes.comment"),
                icon: <ChatBubbleIcon />,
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
            .filter((group) => group.id !== "move" && group.id !== "comment")
            .map(groupItem),
          imageItem,
          askAgentItem,
          ...groups.filter((group) => group.id === "comment").map(groupItem),
          commandsItem,
        ]
  ).filter((item): item is FoldableItem => item !== null);
  const canCompact = interact && Boolean(interactControls);
  const hasToolControls = interact
    ? Boolean(interactControls) || foldableItems.length > 0
    : groups.length > 0;
  const { fold, measuring, wraps, attachToolbar } = useToolbarFold({
    contentKey: [
      mode,
      interactControls ? "controls" : "",
      zoomControl ? "zoom" : "",
      showModeTabs ? "tabs" : "",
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
  const toolControls = (
    <>
      {interact ? interactControls : leadingGroups.map(renderGroup)}
      {interact && interactControls && foldableItems.length > 0
        ? separator
        : null}
      {foldableItems.slice(0, shownCount).map((item) => item.node)}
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
      icon: <PlayIcon />,
      onClick: () => onModeChange("interact"),
    },
    {
      key: "edit",
      active: mode === "edit" || mode === "comment",
      label: t("designEditor.topBar.modeDesign"),
      description: t("designEditor.toolHelp.design"),
      icon: <Pencil1Icon />,
      onClick: () => onModeChange("edit"),
    },
  ];
  const modeTabs = showModeTabs ? (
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
  const zoom = zoomControl ? (
    <div data-design-toolbar-zoom className="ms-1 flex shrink-0 items-center">
      {zoomControl}
    </div>
  ) : null;
  if (!hasToolControls && !showModeTabs && !zoomControl) return null;
  return (
    <TooltipProvider delay={250}>
      <DesignToolbarCompactProvider value={fold.compact}>
        <div
          className={cn(
            "pointer-events-auto rounded-[var(--radius-5)] ring-1 ring-line bg-surface-raised p-2 shadow-elevation-4",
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
              "overscroll-x-contain",
              measuring
                ? "w-max max-w-none"
                : wraps
                  ? "max-w-full flex-wrap justify-center"
                  : "max-w-full overflow-x-auto",
            )}
          >
            {toolControls}

            {zoom}
            {modeTabs ? (
              <>
                {hasToolControls || zoom ? separator : null}
                {modeTabs}
              </>
            ) : null}
          </Toolbar>
        </div>
      </DesignToolbarCompactProvider>
    </TooltipProvider>
  );
}
