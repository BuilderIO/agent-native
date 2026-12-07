export const CANVAS_TOOL_ARMED_EVENT = "design-canvas-tool-armed";

export function announcingToolArmed<Args extends unknown[]>(
  arm: (...args: Args) => void,
): (...args: Args) => void {
  return (...args) => {
    window.dispatchEvent(new Event(CANVAS_TOOL_ARMED_EVENT));
    arm(...args);
  };
}
