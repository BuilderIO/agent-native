import { isEditableKeyTarget } from "../../lib/key-dispatcher";

export interface PendingSendShortcutContext {
  hasPendingSend: boolean;
  isOnline: boolean;
  isScheduled: boolean;
  undoIntroductionComplete: boolean;
}

export function handlePendingSendShortcut(
  event: KeyboardEvent,
  context: PendingSendShortcutContext,
  onSendImmediately: () => void,
): boolean {
  if (
    !context.hasPendingSend ||
    !context.isOnline ||
    context.isScheduled ||
    !context.undoIntroductionComplete ||
    event.defaultPrevented ||
    event.repeat ||
    event.isComposing ||
    isEditableKeyTarget(event.target) ||
    event.altKey ||
    event.key.toLowerCase() !== "z" ||
    !event.shiftKey ||
    !(event.metaKey || event.ctrlKey)
  ) {
    return false;
  }

  event.preventDefault();
  onSendImmediately();
  return true;
}
