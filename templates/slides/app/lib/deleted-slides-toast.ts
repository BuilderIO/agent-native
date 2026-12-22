import { toast } from "sonner";

interface DeletedSlidesToastOptions {
  message: string;
  undoLabel: string;
  subscribeUndoReveal: (listener: () => void) => () => void;
  onUndo: () => void;
}

export function showDeletedSlidesToast({
  message,
  undoLabel,
  subscribeUndoReveal,
  onUndo,
}: DeletedSlidesToastOptions): string | number {
  const unsubscribe = subscribeUndoReveal(() => {
    unsubscribe();
    toast.dismiss(toastId);
  });
  const toastId = toast(message, {
    onDismiss: unsubscribe,
    onAutoClose: unsubscribe,
    className: "!bg-background !text-foreground !border-border",
    duration: 6000,
    closeButton: true,
    classNames: {
      closeButton:
        "!static !order-1 !size-6 !transform-none !rounded-md !border-0 !bg-transparent !p-0 !text-muted-foreground hover:!bg-muted",
    },
    action: { label: undoLabel, onClick: onUndo },
  });
  return toastId;
}
