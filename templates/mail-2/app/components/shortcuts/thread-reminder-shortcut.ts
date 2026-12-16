type KeyboardInput = {
  key: string;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  defaultPrevented?: boolean;
  isComposing?: boolean;
  repeat?: boolean;
};

export function shouldOpenThreadReminderPicker(
  event: KeyboardInput,
  context: {
    editable: boolean;
    overlayOpen: boolean;
    targetAvailable: boolean;
  },
): boolean {
  return (
    !event.defaultPrevented &&
    !event.isComposing &&
    !event.repeat &&
    !context.editable &&
    !context.overlayOpen &&
    context.targetAvailable &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.altKey &&
    !event.shiftKey &&
    event.key.toLocaleLowerCase() === "h"
  );
}
