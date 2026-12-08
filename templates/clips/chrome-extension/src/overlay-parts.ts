export type OverlayPhase =
  | "idle"
  | "countdown"
  | "recording"
  | "paused"
  | "saving";
export type OverlayPart = "bubble" | "countdown" | "toolbar" | "saving";

export function overlayParts(overlay: {
  phase: OverlayPhase;
  showsBubble: boolean;
  recordingShowsBubble: boolean;
  agentTake: boolean;
}): OverlayPart[] {
  if (overlay.phase === "countdown") {
    return overlay.showsBubble ? ["bubble", "countdown"] : ["countdown"];
  }
  if (overlay.phase === "recording" || overlay.phase === "paused") {
    const controls: OverlayPart[] = overlay.agentTake ? [] : ["toolbar"];
    return overlay.recordingShowsBubble ? ["bubble", ...controls] : controls;
  }
  if (overlay.phase === "saving") {
    return ["saving"];
  }
  return [];
}
