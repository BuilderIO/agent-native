import type { EditorMode } from "./types";

export function screenEditorMode(input: {
  mode: EditorMode;
  anStudioCanvas: boolean;
  isRunningApp: boolean;
}): EditorMode {
  if (!input.anStudioCanvas) return input.mode;
  return input.isRunningApp ? "interact" : "edit";
}
