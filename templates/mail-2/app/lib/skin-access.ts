import type { ActionRunContext } from "@agent-native/core/action";

export function referenceSkinAvailable(_request: Request): boolean {
  return false;
}

export function referenceExperienceAvailable(_ctx: ActionRunContext): boolean {
  return false;
}
