import type { EditorMode } from "./types";

export type ToolbarGroupId =
  | "move"
  | "hand"
  | "frame"
  | "text"
  | "pen"
  | "comment";

export function getToolbarGroups(
  mode: EditorMode,
  { canComment }: { canComment: boolean },
): ToolbarGroupId[] {
  if (mode === "interact") return [];
  return [
    "move",
    "hand",
    "frame",
    "text",
    "pen",
    ...(canComment ? (["comment"] as const) : []),
  ];
}

export type FrameGroupTool = "frame" | "screen";
