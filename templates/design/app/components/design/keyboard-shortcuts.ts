import type { UseDesignHotkeysProps } from "@/hooks/useDesignHotkeys";
import { SHOW_DESIGN_SECONDARY_LEFT_PANELS } from "@/pages/design-editor/types";

export const DESIGN_SHORTCUT_CATEGORIES = [
  "essential",
  "tools",
  "view",
  "zoom",
  "text",
  "shape",
  "selection",
  "cursor",
  "edit",
  "transform",
  "arrange",
  "components",
  "layout",
] as const;

export type DesignShortcutCategory =
  (typeof DESIGN_SHORTCUT_CATEGORIES)[number];

type DesignHotkeyHandlerKey = Exclude<
  {
    [K in keyof UseDesignHotkeysProps]: K extends `on${string}` ? K : never;
  }[keyof UseDesignHotkeysProps],
  undefined
>;

export interface DesignShortcutDefinition {
  id: string;
  category: DesignShortcutCategory;
  bindings: readonly string[];
  labelKey: `designEditor.keyboardShortcuts.commands.${string}`;
  handler: DesignHotkeyHandlerKey;
  context?: "screen";
  /** Listed only on Apple platforms, where the chord is bound. */
  appleOnly?: true;
}

const shortcut = (
  definition: DesignShortcutDefinition,
): DesignShortcutDefinition => definition;

export const DESIGN_HELD_SHORTCUTS: readonly Omit<
  DesignShortcutDefinition,
  "handler"
>[] = [
  {
    id: "show-source",
    category: "view",
    bindings: ["alt"],
    labelKey: "designEditor.keyboardShortcuts.commands.showSource",
  },
];

export const TOGGLE_MINIMAL_UI_SHORTCUT = "$mod+shift+\\";

export const DESIGN_SHORTCUTS: readonly DesignShortcutDefinition[] = [
  shortcut({
    id: "show-shortcuts",
    category: "essential",
    bindings: ["ctrl+shift+?"],
    labelKey: "designEditor.keyboardShortcuts.commands.showShortcuts",
    handler: "onShowKeyboardShortcuts",
  }),
  shortcut({
    id: "undo",
    category: "essential",
    bindings: ["$mod+z"],
    labelKey: "designEditor.keyboardShortcuts.commands.undo",
    handler: "onUndo",
  }),
  shortcut({
    id: "redo",
    category: "essential",
    bindings: ["$mod+shift+z", "$mod+y"],
    labelKey: "designEditor.keyboardShortcuts.commands.redo",
    handler: "onRedo",
  }),

  shortcut({
    id: "move-tool",
    category: "tools",
    bindings: ["v"],
    labelKey: "designEditor.keyboardShortcuts.commands.moveTool",
    handler: "onMoveTool",
  }),
  shortcut({
    id: "frame-tool",
    category: "tools",
    bindings: ["f", "a"],
    labelKey: "designEditor.keyboardShortcuts.commands.frameTool",
    handler: "onFrameTool",
  }),
  shortcut({
    id: "text-tool",
    category: "tools",
    bindings: ["t"],
    labelKey: "designEditor.keyboardShortcuts.commands.textTool",
    handler: "onTextTool",
  }),
  shortcut({
    id: "pen-tool",
    category: "tools",
    bindings: ["p"],
    labelKey: "designEditor.keyboardShortcuts.commands.penTool",
    handler: "onPenTool",
  }),
  shortcut({
    id: "hand-tool",
    category: "tools",
    bindings: ["space"],
    labelKey: "designEditor.keyboardShortcuts.commands.handTool",
    handler: "onHandTool",
  }),
  shortcut({
    id: "scale-tool",
    category: "tools",
    bindings: ["k"],
    labelKey: "designEditor.keyboardShortcuts.commands.scaleTool",
    handler: "onScaleTool",
  }),
  shortcut({
    id: "comment-tool",
    category: "tools",
    bindings: ["c"],
    labelKey: "designEditor.keyboardShortcuts.commands.commentTool",
    handler: "onCommentTool",
  }),

  shortcut({
    id: "show-layers",
    category: "view",
    bindings: ["alt+1"],
    labelKey: "designEditor.keyboardShortcuts.commands.showLayers",
    handler: "onShowLayersPanel",
  }),
  ...(SHOW_DESIGN_SECONDARY_LEFT_PANELS
    ? [
        shortcut({
          id: "show-assets",
          category: "view" as const,
          bindings: ["alt+2"],
          labelKey:
            "designEditor.keyboardShortcuts.commands.showAssets" as const,
          handler: "onShowAssetsPanel" as const,
        }),
      ]
    : []),
  shortcut({
    id: "toggle-ui",
    category: "view",
    bindings: ["$mod+\\"],
    labelKey: "designEditor.keyboardShortcuts.commands.toggleUi",
    handler: "onToggleUi",
  }),
  shortcut({
    id: "toggle-minimal-ui",
    category: "view",
    bindings: [TOGGLE_MINIMAL_UI_SHORTCUT],
    labelKey: "designEditor.keyboardShortcuts.commands.toggleMinimalUi",
    handler: "onToggleMinimalUi",
  }),
  shortcut({
    id: "toggle-comments",
    category: "view",
    bindings: ["shift+c"],
    labelKey: "designEditor.keyboardShortcuts.commands.toggleComments",
    handler: "onToggleComments",
  }),
  shortcut({
    id: "toggle-layout-grids",
    category: "view",
    bindings: ["ctrl+g", "ctrl+shift+4"],
    labelKey: "designEditor.keyboardShortcuts.commands.toggleLayoutGrids",
    handler: "onToggleLayoutGrids",
  }),
  shortcut({
    id: "toggle-rulers",
    category: "view",
    bindings: ["shift+r"],
    labelKey: "designEditor.keyboardShortcuts.commands.toggleRulers",
    handler: "onToggleRulers",
  }),

  shortcut({
    id: "zoom-in",
    category: "zoom",
    bindings: ["$mod+=", "+"],
    labelKey: "designEditor.keyboardShortcuts.commands.zoomIn",
    handler: "onZoomIn",
  }),
  shortcut({
    id: "zoom-out",
    category: "zoom",
    bindings: ["$mod+-", "-"],
    labelKey: "designEditor.keyboardShortcuts.commands.zoomOut",
    handler: "onZoomOut",
  }),
  shortcut({
    id: "zoom-reset",
    category: "zoom",
    bindings: ["shift+0", "$mod+0"],
    labelKey: "designEditor.keyboardShortcuts.commands.zoomReset",
    handler: "onZoomReset",
  }),
  shortcut({
    id: "zoom-fit",
    category: "zoom",
    bindings: ["shift+1"],
    labelKey: "designEditor.keyboardShortcuts.commands.zoomFit",
    handler: "onZoomToFit",
  }),
  shortcut({
    id: "zoom-selection",
    category: "zoom",
    bindings: ["shift+2"],
    labelKey: "designEditor.keyboardShortcuts.commands.zoomSelection",
    handler: "onZoomToSelection",
  }),

  shortcut({
    id: "bold",
    category: "text",
    bindings: ["$mod+b"],
    labelKey: "designEditor.keyboardShortcuts.commands.bold",
    handler: "onToggleBold",
  }),
  shortcut({
    id: "italic",
    category: "text",
    bindings: ["$mod+i"],
    labelKey: "designEditor.keyboardShortcuts.commands.italic",
    handler: "onToggleItalic",
  }),
  shortcut({
    id: "underline",
    category: "text",
    bindings: ["$mod+u"],
    labelKey: "designEditor.keyboardShortcuts.commands.underline",
    handler: "onToggleUnderline",
  }),
  shortcut({
    id: "strikethrough",
    category: "text",
    bindings: ["$mod+shift+x"],
    labelKey: "designEditor.keyboardShortcuts.commands.strikethrough",
    handler: "onToggleStrikethrough",
  }),

  shortcut({
    id: "rectangle",
    category: "shape",
    bindings: ["r"],
    labelKey: "designEditor.keyboardShortcuts.commands.rectangle",
    handler: "onRectangleTool",
  }),
  shortcut({
    id: "ellipse",
    category: "shape",
    bindings: ["o"],
    labelKey: "designEditor.keyboardShortcuts.commands.ellipse",
    handler: "onEllipseTool",
  }),
  shortcut({
    id: "line",
    category: "shape",
    bindings: ["l"],
    labelKey: "designEditor.keyboardShortcuts.commands.line",
    handler: "onLineTool",
  }),
  shortcut({
    id: "arrow",
    category: "shape",
    bindings: ["shift+l"],
    labelKey: "designEditor.keyboardShortcuts.commands.arrow",
    handler: "onArrowTool",
  }),

  shortcut({
    id: "boolean-subtract",
    category: "shape",
    bindings: ["alt+shift+s"],
    labelKey: "designEditor.keyboardShortcuts.commands.booleanSubtract",
    handler: "onBooleanSubtract",
  }),
  shortcut({
    id: "select-all",
    category: "selection",
    bindings: ["$mod+a"],
    labelKey: "designEditor.keyboardShortcuts.commands.selectAll",
    handler: "onSelectAll",
  }),
  shortcut({
    id: "select-parent",
    category: "selection",
    bindings: ["\\", "shift+enter"],
    labelKey: "designEditor.keyboardShortcuts.commands.selectParent",
    handler: "onSelectParent",
  }),
  shortcut({
    id: "enter",
    category: "selection",
    bindings: ["enter"],
    labelKey: "designEditor.keyboardShortcuts.commands.enterSelection",
    handler: "onEnter",
  }),
  shortcut({
    id: "next-sibling",
    category: "selection",
    bindings: ["tab"],
    labelKey: "designEditor.keyboardShortcuts.commands.nextSibling",
    handler: "onTab",
  }),
  shortcut({
    id: "previous-sibling",
    category: "selection",
    bindings: ["shift+tab"],
    labelKey: "designEditor.keyboardShortcuts.commands.previousSibling",
    handler: "onTab",
  }),
  shortcut({
    id: "next-screen",
    category: "selection",
    bindings: ["n"],
    labelKey: "designEditor.keyboardShortcuts.commands.nextScreen",
    handler: "onNextFrame",
    context: "screen",
  }),
  shortcut({
    id: "previous-screen",
    category: "selection",
    bindings: ["shift+n"],
    labelKey: "designEditor.keyboardShortcuts.commands.previousScreen",
    handler: "onPreviousFrame",
    context: "screen",
  }),

  shortcut({
    id: "nudge",
    category: "cursor",
    bindings: ["arrowup", "arrowright", "arrowdown", "arrowleft"],
    labelKey: "designEditor.keyboardShortcuts.commands.nudge",
    handler: "onNudge",
  }),
  shortcut({
    id: "nudge-large",
    category: "cursor",
    bindings: [
      "shift+arrowup",
      "shift+arrowright",
      "shift+arrowdown",
      "shift+arrowleft",
    ],
    labelKey: "designEditor.keyboardShortcuts.commands.nudgeLarge",
    handler: "onNudge",
  }),

  shortcut({
    id: "copy",
    category: "edit",
    bindings: ["$mod+c"],
    labelKey: "designEditor.keyboardShortcuts.commands.copy",
    handler: "onCopy",
  }),
  shortcut({
    id: "copy-png",
    category: "edit",
    bindings: ["$mod+shift+c"],
    labelKey: "designEditor.keyboardShortcuts.commands.copyPng",
    handler: "onCopyAsPng",
  }),
  shortcut({
    id: "cut",
    category: "edit",
    bindings: ["$mod+x"],
    labelKey: "designEditor.keyboardShortcuts.commands.cut",
    handler: "onCut",
  }),
  shortcut({
    id: "paste",
    category: "edit",
    bindings: ["$mod+v"],
    labelKey: "designEditor.keyboardShortcuts.commands.paste",
    handler: "onPaste",
  }),
  shortcut({
    id: "paste-over",
    category: "edit",
    bindings: ["$mod+shift+v"],
    labelKey: "designEditor.keyboardShortcuts.commands.pasteOver",
    handler: "onPasteOver",
  }),
  shortcut({
    id: "copy-properties",
    category: "edit",
    bindings: ["$mod+alt+c"],
    labelKey: "designEditor.keyboardShortcuts.commands.copyProperties",
    handler: "onCopyProps",
  }),
  shortcut({
    id: "paste-properties",
    category: "edit",
    bindings: ["$mod+alt+v"],
    labelKey: "designEditor.keyboardShortcuts.commands.pasteProperties",
    handler: "onPasteProps",
  }),
  shortcut({
    id: "paste-replace",
    category: "edit",
    bindings: ["$mod+shift+r"],
    labelKey: "designEditor.keyboardShortcuts.commands.pasteReplace",
    handler: "onPasteToReplace",
  }),
  shortcut({
    id: "duplicate",
    category: "edit",
    bindings: ["$mod+d"],
    labelKey: "designEditor.keyboardShortcuts.commands.duplicate",
    handler: "onDuplicate",
  }),
  shortcut({
    id: "delete",
    category: "edit",
    bindings: ["backspace", "delete"],
    labelKey: "designEditor.keyboardShortcuts.commands.delete",
    handler: "onDelete",
  }),
  shortcut({
    id: "rename",
    category: "edit",
    bindings: ["$mod+r"],
    labelKey: "designEditor.keyboardShortcuts.commands.rename",
    handler: "onRename",
  }),
  shortcut({
    id: "toggle-hidden",
    category: "edit",
    bindings: ["$mod+shift+h"],
    labelKey: "designEditor.keyboardShortcuts.commands.toggleHidden",
    handler: "onToggleHidden",
  }),
  shortcut({
    id: "toggle-locked",
    category: "edit",
    bindings: ["$mod+shift+l"],
    labelKey: "designEditor.keyboardShortcuts.commands.toggleLocked",
    handler: "onToggleLocked",
  }),
  shortcut({
    id: "set-opacity",
    category: "edit",
    bindings: ["0-9"],
    labelKey: "designEditor.keyboardShortcuts.commands.setOpacity",
    handler: "onOpacityChange",
  }),
  shortcut({
    id: "find",
    category: "edit",
    bindings: ["$mod+f"],
    labelKey: "designEditor.keyboardShortcuts.commands.find",
    handler: "onFind",
  }),

  shortcut({
    id: "flip-horizontal",
    category: "transform",
    bindings: ["shift+h"],
    labelKey: "designEditor.keyboardShortcuts.commands.flipHorizontal",
    handler: "onFlipHorizontal",
  }),
  shortcut({
    id: "flip-vertical",
    category: "transform",
    bindings: ["shift+v"],
    labelKey: "designEditor.keyboardShortcuts.commands.flipVertical",
    handler: "onFlipVertical",
  }),
  shortcut({
    id: "swap-fill-stroke",
    category: "transform",
    bindings: ["shift+x"],
    labelKey: "designEditor.keyboardShortcuts.commands.swapFillStroke",
    handler: "onSwapFillStroke",
  }),
  shortcut({
    id: "eyedropper",
    category: "edit",
    bindings: ["i"],
    labelKey: "designEditor.keyboardShortcuts.commands.eyedropper",
    handler: "onEyedropper",
  }),

  shortcut({
    id: "bring-forward",
    category: "arrange",
    bindings: ["$mod+]"],
    labelKey: "designEditor.keyboardShortcuts.commands.bringForward",
    handler: "onBringForward",
  }),
  shortcut({
    id: "send-backward",
    category: "arrange",
    bindings: ["$mod+["],
    labelKey: "designEditor.keyboardShortcuts.commands.sendBackward",
    handler: "onSendBackward",
  }),
  shortcut({
    id: "bring-front",
    category: "arrange",
    bindings: ["]"],
    labelKey: "designEditor.keyboardShortcuts.commands.bringFront",
    handler: "onBringToFront",
  }),
  shortcut({
    id: "send-back",
    category: "arrange",
    bindings: ["["],
    labelKey: "designEditor.keyboardShortcuts.commands.sendBack",
    handler: "onSendToBack",
  }),
  shortcut({
    id: "align-left",
    category: "arrange",
    bindings: ["alt+a"],
    labelKey: "designEditor.keyboardShortcuts.commands.alignLeft",
    handler: "onAlignSelection",
  }),
  shortcut({
    id: "align-right",
    category: "arrange",
    bindings: ["alt+d"],
    labelKey: "designEditor.keyboardShortcuts.commands.alignRight",
    handler: "onAlignSelection",
  }),
  shortcut({
    id: "align-top",
    category: "arrange",
    bindings: ["alt+w"],
    labelKey: "designEditor.keyboardShortcuts.commands.alignTop",
    handler: "onAlignSelection",
  }),
  shortcut({
    id: "align-bottom",
    category: "arrange",
    bindings: ["alt+s"],
    labelKey: "designEditor.keyboardShortcuts.commands.alignBottom",
    handler: "onAlignSelection",
  }),
  shortcut({
    id: "align-center-h",
    category: "arrange",
    bindings: ["alt+h"],
    labelKey: "designEditor.keyboardShortcuts.commands.alignHorizontalCenters",
    handler: "onAlignSelection",
  }),
  shortcut({
    id: "align-center-v",
    category: "arrange",
    bindings: ["alt+v"],
    labelKey: "designEditor.keyboardShortcuts.commands.alignVerticalCenters",
    handler: "onAlignSelection",
  }),
  shortcut({
    id: "distribute-horizontal",
    category: "arrange",
    bindings: ["ctrl+alt+h"],
    labelKey: "designEditor.keyboardShortcuts.commands.distributeHorizontal",
    handler: "onDistributeSelection",
  }),
  shortcut({
    id: "distribute-vertical",
    category: "arrange",
    bindings: ["ctrl+alt+v"],
    labelKey: "designEditor.keyboardShortcuts.commands.distributeVertical",
    handler: "onDistributeSelection",
    appleOnly: true,
  }),
  shortcut({
    id: "tidy",
    category: "arrange",
    bindings: ["ctrl+alt+t"],
    labelKey: "designEditor.keyboardShortcuts.commands.tidy",
    handler: "onTidyUp",
  }),

  shortcut({
    id: "create-component",
    category: "components",
    bindings: ["$mod+alt+k"],
    labelKey: "designEditor.keyboardShortcuts.commands.createComponent",
    handler: "onCreateComponent",
  }),
  shortcut({
    id: "detach-instance",
    category: "components",
    bindings: ["$mod+alt+b"],
    labelKey: "designEditor.keyboardShortcuts.commands.detachInstance",
    handler: "onDetachInstance",
  }),

  shortcut({
    id: "group",
    category: "layout",
    bindings: ["$mod+g"],
    labelKey: "designEditor.keyboardShortcuts.commands.group",
    handler: "onGroup",
  }),
  shortcut({
    id: "ungroup",
    category: "layout",
    bindings: ["$mod+shift+g", "$mod+backspace"],
    labelKey: "designEditor.keyboardShortcuts.commands.ungroup",
    handler: "onUngroup",
  }),
  shortcut({
    id: "frame-selection",
    category: "layout",
    bindings: ["$mod+alt+g"],
    labelKey: "designEditor.keyboardShortcuts.commands.frameSelection",
    handler: "onFrameSelection",
  }),
  shortcut({
    id: "auto-layout",
    category: "layout",
    bindings: ["shift+a"],
    labelKey: "designEditor.keyboardShortcuts.commands.autoLayout",
    handler: "onAddAutoLayout",
  }),
  shortcut({
    id: "remove-auto-layout",
    category: "layout",
    bindings: ["alt+shift+a"],
    labelKey: "designEditor.keyboardShortcuts.commands.removeAutoLayout",
    handler: "onRemoveAutoLayout",
  }),
] as const;

const KEY_LABELS: Record<string, string> = {
  arrowleft: "←",
  arrowright: "→",
  arrowup: "↑",
  arrowdown: "↓",
  backspace: "⌫",
  delete: "⌦",
  enter: "↩",
  escape: "Esc",
  plus: "+",
  space: "Space",
  tab: "Tab",
};

export function formatShortcutKeycaps(
  binding: string,
  applePlatform: boolean,
): string[] {
  if (binding === "+") return ["+"];
  const tokens = binding.toLowerCase().split("+");
  const key = tokens.pop() ?? "";
  const held = (token: string) => tokens.includes(token);
  const keycaps: string[] = [];
  if (applePlatform) {
    if (held("ctrl")) keycaps.push("⌃");
    if (held("alt")) keycaps.push("⌥");
    if (held("shift")) keycaps.push("⇧");
    if (held("$mod")) keycaps.push("⌘");
  } else {
    if (held("$mod") || held("ctrl")) keycaps.push("Ctrl");
    if (held("alt")) keycaps.push("Alt");
    if (held("shift")) keycaps.push("Shift");
  }
  if (key === "alt") {
    keycaps.push(applePlatform ? "⌥" : "Alt");
    return keycaps;
  }
  keycaps.push(KEY_LABELS[key] ?? (key.length === 1 ? key.toUpperCase() : key));
  return keycaps;
}

export function formatShortcutLabel(
  binding: string,
  applePlatform: boolean,
): string {
  if (!binding) return "";
  return formatShortcutKeycaps(binding, applePlatform).join(
    applePlatform ? "" : "+",
  );
}

const ACCESSIBLE_KEY_NAME_BY_TOKEN: Record<string, string> = {
  alt: "alt",
  arrowdown: "arrowDown",
  arrowleft: "arrowLeft",
  arrowright: "arrowRight",
  arrowup: "arrowUp",
  backspace: "backspace",
  ctrl: "control",
  delete: "delete",
  enter: "enter",
  shift: "shift",
  space: "space",
  tab: "tab",
  "?": "questionMark",
  "\\": "backslash",
  "=": "equals",
  "-": "minus",
  "[": "leftBracket",
  "]": "rightBracket",
};

export function formatAccessibleShortcut(
  binding: string,
  applePlatform: boolean,
  t: (key: string) => string,
) {
  return binding
    .split("+")
    .map((rawToken) => {
      const token = rawToken.toLowerCase();
      if (token === "$mod") {
        return t(
          `designEditor.keyboardShortcuts.keys.${applePlatform ? "command" : "control"}`,
        );
      }
      if (token === "alt" && applePlatform) {
        return t("designEditor.keyboardShortcuts.keys.option");
      }
      const keyName = ACCESSIBLE_KEY_NAME_BY_TOKEN[token];
      if (keyName) {
        return t(`designEditor.keyboardShortcuts.keys.${keyName}`);
      }
      return rawToken.length === 1 ? rawToken.toLocaleUpperCase() : rawToken;
    })
    .join(" ");
}
