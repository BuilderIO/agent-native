import { beforeEach, describe, expect, it, vi } from "vitest";

const sonner = vi.hoisted(() => ({
  toast: Object.assign(
    vi.fn((_message: string, _options: Record<string, unknown>) => "toast-1"),
    { dismiss: vi.fn() },
  ),
}));

vi.mock("sonner", () => sonner);

import { showDeletedSlidesToast } from "./deleted-slides-toast";

beforeEach(() => {
  sonner.toast.mockClear();
  sonner.toast.dismiss.mockClear();
});

describe("showDeletedSlidesToast", () => {
  it("dismisses itself once another undo or redo has run", () => {
    let reveal: (() => void) | undefined;
    const unsubscribe = vi.fn();
    showDeletedSlidesToast({
      message: "Slide deleted",
      undoLabel: "Undo",
      subscribeUndoReveal: (listener) => {
        reveal = listener;
        return unsubscribe;
      },
      onUndo: vi.fn(),
    });

    expect(sonner.toast.dismiss).not.toHaveBeenCalled();
    reveal?.();

    expect(sonner.toast.dismiss).toHaveBeenCalledWith("toast-1");
    expect(unsubscribe).toHaveBeenCalledTimes(1);
  });

  it("stops listening when the toast closes on its own", () => {
    const unsubscribe = vi.fn();
    showDeletedSlidesToast({
      message: "Slide deleted",
      undoLabel: "Undo",
      subscribeUndoReveal: () => unsubscribe,
      onUndo: vi.fn(),
    });
    const options = sonner.toast.mock.calls[0]?.[1] as {
      onAutoClose: () => void;
      onDismiss: () => void;
    };

    options.onAutoClose();
    options.onDismiss();

    expect(unsubscribe).toHaveBeenCalledTimes(2);
  });
});
