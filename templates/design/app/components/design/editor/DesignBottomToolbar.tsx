import { useT } from "@agent-native/core/client/i18n";
import { useFileUploadStatus } from "@agent-native/core/client/uploads";
import { FileStorageSetupPopover } from "@agent-native/toolkit/app/chat/FileStorageSetupPopover";
import {
  CornersIcon,
  CursorArrowIcon,
  Pencil2Icon,
  PlayIcon,
  RadiobuttonIcon,
} from "@radix-ui/react-icons";
import {
  IconArrowRight,
  IconDevices,
  IconFrame,
  IconHandStop,
  IconHexagon,
  IconLine,
  IconMessage,
  IconOval,
  IconPhotoVideo,
  IconPointer,
  IconScale,
  IconSquare,
  IconStar,
} from "@tabler/icons-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import type { DesignToolbarOption } from "@/components/design/editor/toolbar-controls";
import {
  DesignModeTab,
  DesignPenToolIcon,
  DesignToolbarMenuTool,
  DesignToolbarTool,
} from "@/components/design/editor/toolbar-controls";
import { IconText } from "@/components/design/inspector/design-icons";
import { formatShortcutLabel } from "@/components/design/keyboard-shortcuts";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useApplePlatform } from "@/hooks/use-shortcut-label";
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

export const DESIGN_FILE_STORAGE_REQUIRED_EVENT =
  "design:file-storage-required";

export type InteractCaptureTarget = "page" | "visible" | "pick";

/** One tool of a group: its menu row, and the group's main button while it is the one shown. */
type ToolDescriptor<Tool extends string> = {
  key: Tool;
  label: string;
  shortcut?: string;
  description?: string;
  disabled?: boolean;
  icon: (className: string) => ReactNode;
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
    icon: main.icon("size-4"),
    primaryShortcut: main.shortcut,
    description: main.description,
    onClick: main.select,
    options: [
      ...tools.map((candidate) => ({
        key: candidate.key,
        label: candidate.label,
        icon: candidate.icon("size-4"),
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

function containToolbarWheel(toolbar: HTMLDivElement | null) {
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
  return () => toolbar.removeEventListener("wheel", onWheel);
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
  onMediaFiles,
  onPen,
  onCommentPin,
  canComment,
  onAskAgent,
  askAgentActive = false,
  interactControls,
  onSelectToEdit,
  selectToEditActive = false,
  onInteractComment,
  interactCommentActive = false,
  onCapture,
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
  onMediaFiles: (files: File[]) => void;
  onPen: () => void;
  /** Toggles the comment pin tool, which also opens the Threads panel. */
  onCommentPin: () => void;
  /** Comments need a signed-in commenter; a widget's write ticket does not cover them. */
  canComment: boolean;
  onAskAgent?: (() => void) | undefined;
  askAgentActive?: boolean;
  interactControls?: ReactNode;
  onSelectToEdit?: () => void;
  selectToEditActive?: boolean;
  onInteractComment?: () => void;
  interactCommentActive?: boolean;
  onCapture?: (target: InteractCaptureTarget) => void;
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
  const mediaInputRef = useRef<HTMLInputElement>(null);
  // Each group's main button keeps the last tool armed, so a second click draws
  // another Rectangle rather than going back to a Frame.
  const activeFrameTool = getActiveFrameGroupTool(activeTool, frameToolDraws);
  const activeShapeTool = getActiveShapeGroupTool(activeTool);
  const activePenTool = getActivePenGroupTool(activeTool);
  const lastFrameTool = useLastUsedTool<FrameGroupTool>(
    activeFrameTool,
    frameToolDraws,
  );
  const lastShapeTool = useLastUsedTool<ShapeTool>(activeShapeTool, "rect");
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
          <IconHandStop className="size-4" />
        ) : armed.tool === "scale" ? (
          <IconScale className="size-4" />
        ) : (
          <IconPointer className="size-4" />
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
          icon: <IconPointer className="size-4" />,
          shortcut: moveShortcut("move"),
          active: activeTool === "move" && mode === "edit",
          onSelect: onMove,
        },
        {
          key: "hand",
          label: t("designEditor.tools.hand"),
          icon: <IconHandStop className="size-4" />,
          shortcut: moveShortcut("hand"),
          active: activeTool === "hand",
          onSelect: onHand,
        },
        {
          key: "scale",
          label: t("designEditor.tools.scale"),
          icon: <IconScale className="size-4" />,
          shortcut: moveShortcut("scale"),
          active: activeTool === "scale",
          onSelect: onScale,
        },
      ],
    };
  })();

  const frameGroup = buildToolVariantGroup<FrameGroupTool>({
    id: "frame",
    groupLabel: t("designEditor.tools.frame"),
    active: activeFrameTool,
    lastUsed: lastFrameTool,
    shortcutLabel: shortcut,
    tools: [
      {
        key: "frame",
        label: t("designEditor.tools.frame"),
        shortcut: "F",
        description: t("designEditor.toolHelp.frame"),
        icon: (className) => <IconFrame className={className} />,
        select: () => {
          onFrameToolDrawsChange("frame");
          onFrame();
        },
      },
      {
        key: "screen",
        label: t("designEditor.tools.screen"),
        description: t("designEditor.toolHelp.screen"),
        icon: (className) => <IconDevices className={className} />,
        select: () => {
          onFrameToolDrawsChange("screen");
          onFrame();
        },
      },
    ],
  });

  const shapesGroup = ((): ToolbarGroup => {
    const shapeTool = (
      key: ShapeTool,
      icon: (className: string) => ReactNode,
      binding?: string,
    ): ToolDescriptor<ShapeTool> => ({
      key,
      label: t(`designEditor.tools.${key}`),
      shortcut: binding,
      description: t(`designEditor.toolHelp.${key}`),
      icon,
      select: () => onShape(key),
    });
    return buildToolVariantGroup<ShapeTool>({
      id: "shapes",
      groupLabel: t("designEditor.tools.shapes"),
      active: activeShapeTool,
      lastUsed: lastShapeTool,
      shortcutLabel: shortcut,
      tools: [
        shapeTool(
          "rect",
          (className) => <IconSquare className={className} />,
          "r",
        ),
        shapeTool(
          "ellipse",
          (className) => <IconOval className={className} />,
          "o",
        ),
        shapeTool(
          "line",
          (className) => <IconLine className={className} />,
          "l",
        ),
        shapeTool(
          "arrow",
          (className) => <IconArrowRight className={className} />,
          "shift+l",
        ),
        shapeTool("polygon", (className) => (
          <IconHexagon className={className} />
        )),
        shapeTool("star", (className) => <IconStar className={className} />),
      ],
      extraOptions: [
        {
          key: "image-video",
          label: t("designEditor.tools.imageVideo"),
          icon: <IconPhotoVideo className="size-4" />,
          shortcut: shortcut("$mod+shift+k"),
          dimmed: !canUploadMedia,
          separatorBefore: true,
          onSelect: () => {
            if (canUploadMedia) mediaInputRef.current?.click();
            else setStorageSetupOpen(true);
          },
        },
      ],
    });
  })();

  const textGroup: ToolbarGroup = {
    id: "text",
    active: activeTool === "text",
    label: t("designEditor.tools.text"),
    groupLabel: t("designEditor.tools.text"),
    icon: <IconText className="size-4" />,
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
        icon: (className) => <DesignPenToolIcon className={className} />,
        select: onPen,
      },
    ],
  });

  const commentGroup: ToolbarGroup = {
    id: "comment",
    active: activeTool === "comment" && mode === "comment" && pinMode,
    label: t("designEditor.modes.comment"),
    groupLabel: t("designEditor.modes.comment"),
    icon: <IconMessage className="size-4" />,
    primaryShortcut: "C",
    description: t("designEditor.toolHelp.comment"),
    onClick: onCommentPin,
    options: [],
  };

  const groupsById: Record<ToolbarGroupId, ToolbarGroup> = {
    move: moveGroup,
    frame: frameGroup,
    shapes: shapesGroup,
    text: textGroup,
    pen: penGroup,
    comment: commentGroup,
  };
  const groups = getToolbarGroups(mode, { canComment }).map(
    (id) => groupsById[id],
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
      onPrimary={group.onClick}
      primaryShortcut={group.primaryShortcut}
      description={group.description}
    />
  );
  const interact = mode === "interact";
  const askAgentButton =
    onAskAgent && (interact || groups.length > 0) ? (
      <DesignToolbarTool
        key="ask-agent"
        groupId="ask-agent"
        active={askAgentActive}
        label={t("designEditor.tools.askAgent")}
        icon={<RadiobuttonIcon className="size-4" />}
        optionsLabel={optionsLabel(t("designEditor.tools.askAgent"))}
        options={[]}
        onPrimary={onAskAgent}
        primaryShortcut="/"
        description={t("designEditor.toolHelp.askAgent")}
      />
    ) : null;
  const separator = <div className="mx-1 h-6 w-px shrink-0 bg-border" />;
  const interactTools = interact
    ? [
        onSelectToEdit ? (
          <DesignToolbarTool
            key="select"
            groupId="select"
            active={selectToEditActive}
            label={t("designEditor.responsiveInteract.selectToEdit")}
            icon={<CursorArrowIcon className="size-4" />}
            optionsLabel={optionsLabel(
              t("designEditor.responsiveInteract.selectToEdit"),
            )}
            options={[]}
            onPrimary={onSelectToEdit}
            primaryShortcut="V"
            description={t("designEditor.responsiveInteract.selectToEditHint")}
          />
        ) : null,
        askAgentButton,
        onInteractComment ? (
          <DesignToolbarTool
            key="comment"
            groupId="comment"
            active={interactCommentActive}
            label={t("designEditor.modes.comment")}
            icon={<IconMessage className="size-4" />}
            optionsLabel={optionsLabel(t("designEditor.modes.comment"))}
            options={[]}
            onPrimary={onInteractComment}
            primaryShortcut="C"
            description={t("designEditor.toolHelp.comment")}
          />
        ) : null,
        onCapture ? (
          <DesignToolbarMenuTool
            key="capture"
            groupId="capture"
            label={t("designEditor.responsiveInteract.capture")}
            description={t("designEditor.responsiveInteract.captureHint")}
            icon={<CornersIcon className="size-4" />}
            heading={t("designEditor.responsiveInteract.capture")}
            options={(
              [
                ["page", "captureWholePage"],
                ["visible", "captureVisible"],
                ["pick", "capturePick"],
              ] as const
            ).map(([target, key]) => ({
              key: target,
              label: t(`designEditor.responsiveInteract.${key}`),
              icon: null,
              onSelect: () => onCapture(target),
            }))}
          />
        ) : null,
      ].filter(Boolean)
    : [];
  const toolControls = interact ? (
    <>
      {interactControls}
      {interactControls && interactTools.length > 0 ? separator : null}
      {interactTools}
    </>
  ) : (
    <>
      {groups.filter((group) => group.id !== "comment").map(renderGroup)}
      {askAgentButton}
      {groups.filter((group) => group.id === "comment").map(renderGroup)}
    </>
  );
  const hasToolControls = interact
    ? Boolean(interactControls) || interactTools.length > 0
    : groups.length > 0;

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
      icon: <PlayIcon className="size-4" />,
      onClick: () => onModeChange("interact"),
    },
    {
      key: "edit",
      active: mode === "edit" || mode === "comment",
      label: t("designEditor.topBar.modeDesign"),
      description: t("designEditor.toolHelp.design"),
      icon: <Pencil2Icon className="size-4" />,
      onClick: () => onModeChange("edit"),
    },
  ];
  const modeTabs = showModeTabs ? (
    <div className="flex shrink-0 items-center gap-0.5 rounded-md bg-muted p-0.5">
      {modes.map((item) => (
        <DesignModeTab
          key={item.key}
          active={item.active}
          label={item.label}
          description={item.description}
          icon={item.icon}
          onClick={item.onClick}
        />
      ))}
    </div>
  ) : null;
  const zoom = zoomControl ? (
    <div
      data-design-toolbar-zoom
      className="ms-1 flex shrink-0 items-center text-foreground"
    >
      {zoomControl}
    </div>
  ) : null;
  if (!hasToolControls && !showModeTabs && !zoomControl) return null;
  return (
    <TooltipProvider delayDuration={250}>
      <div
        ref={containToolbarWheel}
        data-design-bottom-toolbar
        data-design-toolbar-mode={mode === "interact" ? "interact" : "design"}
        className="pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-0.5 overflow-x-auto overscroll-x-contain rounded-xl border border-border bg-[var(--design-editor-panel-bg)] p-2 text-foreground shadow-xl"
      >
        <input
          ref={mediaInputRef}
          type="file"
          accept="image/*,video/*"
          multiple
          className="hidden"
          disabled={!canUploadMedia}
          onChange={(event) => {
            const input = event.currentTarget;
            const files = Array.from(input.files ?? []);
            input.value = "";
            if (files.length > 0) onMediaFiles(files);
          }}
        />
        {toolControls}
        <FileStorageSetupPopover
          open={
            storageSetupOpen && (fileStorageMissing || fileStorageUnavailable)
          }
          onOpenChange={setStorageSetupOpen}
          {...(fileStorageUnavailable
            ? {
                status: "unavailable" as const,
                onRetry: () => void fileUploadStatus.refetch(),
              }
            : { status: "missing" as const })}
        />

        {zoom}
        {modeTabs ? (
          <>
            {hasToolControls || zoom ? separator : null}
            {modeTabs}
          </>
        ) : null}
      </div>
    </TooltipProvider>
  );
}
