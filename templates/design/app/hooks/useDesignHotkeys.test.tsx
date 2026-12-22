// oracle-change: Annotate and the Draw tool were removed from Design, so their assertions are gone
// @vitest-environment happy-dom

import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";

import { ScrubInput } from "@/components/design/inspector/ScrubInput";
import { isEditorHotkeyBlockedByShortcutsDialog } from "@/components/design/KeyboardShortcutsDialog";

import {
  isDesignHotkeyBlockedByOpenLayer,
  isDesignHotkeyEditableTarget,
  isDesignHistoryHotkeyTarget,
  isNativeKeyboardActivationTarget,
  isNativePlainPasteHotkey,
  isOptedInDesignHistoryHotkey,
  useDesignHotkeys,
  type UseDesignHotkeysProps,
} from "./useDesignHotkeys";

describe("isDesignHotkeyEditableTarget", () => {
  it("treats ARIA textbox elements as editable targets", () => {
    const root = document.createElement("div");
    root.setAttribute("data-hotkeys-scope", "text");
    const textbox = document.createElement("div");
    textbox.setAttribute("role", "textbox");
    root.append(textbox);
    document.body.append(root);

    expect(isDesignHotkeyEditableTarget(textbox)).toBe(true);

    root.remove();
  });

  it("recognizes history controls without broadening the editable scope", () => {
    const markedInput = document.createElement("input");
    markedInput.setAttribute("data-design-history-hotkeys", "true");
    const ordinaryInput = document.createElement("input");
    document.body.append(markedInput, ordinaryInput);

    expect(isDesignHistoryHotkeyTarget(markedInput)).toBe(true);
    expect(isDesignHistoryHotkeyTarget(ordinaryInput)).toBe(false);

    markedInput.remove();
    ordinaryInput.remove();
  });
});

describe("isOptedInDesignHistoryHotkey", () => {
  it("hands Undo and Redo from an opted-in open picker to the editor, and nothing else", async () => {
    const picker = document.createElement("div");
    // oracle-change: fixture is a Base UI popover popup (data-open), not a Radix wrapper.
    picker.setAttribute("data-slot", "popover-content");
    picker.setAttribute("data-open", "");
    picker.setAttribute("data-design-history-hotkeys", "true");
    const slider = document.createElement("div");
    picker.append(slider);
    const plainPicker = document.createElement("div");
    plainPicker.setAttribute("data-slot", "popover-content");
    plainPicker.setAttribute("data-open", "");
    const plainSlider = document.createElement("div");
    plainPicker.append(plainSlider);
    document.body.append(picker, plainPicker);
    const keydown = (target: Element, init: KeyboardEventInit) => {
      const event = new KeyboardEvent("keydown", { bubbles: true, ...init });
      Object.defineProperty(event, "target", { value: target });
      return event;
    };

    await withNavigatorPlatform("MacIntel", () => {
      expect(isDesignHotkeyBlockedByOpenLayer(slider)).toBe(true);
      for (const init of [
        { key: "z", metaKey: true },
        { key: "z", metaKey: true, shiftKey: true },
        { key: "y", metaKey: true },
      ]) {
        expect(isOptedInDesignHistoryHotkey(keydown(slider, init))).toBe(true);
        expect(isOptedInDesignHistoryHotkey(keydown(plainSlider, init))).toBe(
          false,
        );
      }
      expect(
        isOptedInDesignHistoryHotkey(
          keydown(slider, { key: "z", metaKey: true, altKey: true }),
        ),
      ).toBe(false);
      expect(
        isOptedInDesignHistoryHotkey(
          keydown(slider, { key: "d", metaKey: true }),
        ),
      ).toBe(false);
    });

    picker.remove();
    plainPicker.remove();
  });
});

describe("isDesignHotkeyBlockedByOpenLayer", () => {
  it.each(["menu", "listbox", "dialog", "alertdialog"])(
    "blocks canvas keys when an open %s owns focus",
    (role) => {
      const layer = document.createElement("div");
      const button = document.createElement("button");
      layer.setAttribute("role", role);
      // oracle-change: Base UI popups mark open with data-open, not Radix data-state.
      layer.setAttribute("data-open", "");
      layer.append(button);
      document.body.append(layer);

      expect(isDesignHotkeyBlockedByOpenLayer(button)).toBe(true);
      expect(isDesignHotkeyBlockedByOpenLayer(document.body)).toBe(true);

      layer.removeAttribute("data-open");
      layer.setAttribute("data-closed", "");
      expect(isDesignHotkeyBlockedByOpenLayer(button)).toBe(false);
      expect(isDesignHotkeyBlockedByOpenLayer(document.body)).toBe(false);
      layer.remove();
    },
  );
});

describe("isNativeKeyboardActivationTarget", () => {
  it("recognizes native activation controls without treating custom canvas cards as controls", () => {
    const button = document.createElement("button");
    const summary = document.createElement("summary");
    const card = document.createElement("div");
    card.setAttribute("role", "button");
    card.tabIndex = 0;
    const rowButton = document.createElement("button");
    rowButton.setAttribute("data-layer-row-button", "");
    document.body.append(button, summary, card, rowButton);

    expect(isNativeKeyboardActivationTarget(button)).toBe(true);
    expect(isNativeKeyboardActivationTarget(summary)).toBe(true);
    expect(isNativeKeyboardActivationTarget(rowButton)).toBe(true);
    expect(isNativeKeyboardActivationTarget(card)).toBe(false);
    expect(isNativeKeyboardActivationTarget(document.body)).toBe(false);

    button.remove();
    summary.remove();
    card.remove();
    rowButton.remove();
  });
});

function Probe(props: UseDesignHotkeysProps) {
  useDesignHotkeys(props);
  return null;
}

async function withHotkeys(
  props: UseDesignHotkeysProps,
  run: () => void | Promise<void>,
) {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  await act(async () => {
    root.render(<Probe {...props} />);
  });
  try {
    await run();
  } finally {
    await act(async () => {
      root.unmount();
    });
    container.remove();
  }
}

function dispatchKey(
  key: string,
  init: KeyboardEventInit & { code?: string } = {},
  target: EventTarget = window,
) {
  const ownPlatformDescriptor = Object.getOwnPropertyDescriptor(
    navigator,
    "platform",
  );
  if (!navigatorPlatformOverride) {
    Object.defineProperty(navigator, "platform", {
      configurable: true,
      value: init.metaKey && !init.ctrlKey ? "MacIntel" : "Win32",
    });
  }
  const event = new KeyboardEvent("keydown", {
    key,
    bubbles: true,
    cancelable: true,
    ...init,
  });
  try {
    target.dispatchEvent(event);
  } finally {
    if (!navigatorPlatformOverride) {
      if (ownPlatformDescriptor) {
        Object.defineProperty(navigator, "platform", ownPlatformDescriptor);
      } else {
        Reflect.deleteProperty(navigator, "platform");
      }
    }
  }
  return event;
}

let navigatorPlatformOverride: string | null = null;

async function withSelectedText(text: string, run: () => Promise<void> | void) {
  const node = document.createElement("p");
  node.textContent = text;
  document.body.append(node);
  const range = document.createRange();
  range.selectNodeContents(node);
  const selection = window.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
  try {
    await run();
  } finally {
    selection?.removeAllRanges();
    node.remove();
  }
}

async function withNavigatorPlatform(
  platform: string,
  run: () => void | Promise<void>,
) {
  const previousOverride = navigatorPlatformOverride;
  navigatorPlatformOverride = platform;
  const ownDescriptor = Object.getOwnPropertyDescriptor(navigator, "platform");
  Object.defineProperty(navigator, "platform", {
    configurable: true,
    value: platform,
  });
  try {
    await run();
  } finally {
    if (ownDescriptor) {
      Object.defineProperty(navigator, "platform", ownDescriptor);
    } else {
      Reflect.deleteProperty(navigator, "platform");
    }
    navigatorPlatformOverride = previousOverride;
  }
}

describe("useDesignHotkeys — drawing tool bindings", () => {
  it("cancels an active scrub before routing Undo and ignores its stale pointerup", async () => {
    const events: string[] = [];
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(
        <>
          <Probe onUndo={() => events.push("undo")} />
          <ScrubInput
            label="Width"
            value={10}
            onChange={(_value, meta) => events.push(meta.phase)}
          />
        </>,
      );
    });

    const area = container.querySelector<HTMLElement>(
      ".number-field-scrub-area",
    );
    const scrub = (movementX: number) => {
      const move = new PointerEvent("pointermove", {
        bubbles: true,
        pointerId: 4,
      });
      Object.defineProperty(move, "movementX", { value: movementX });
      Object.defineProperty(move, "movementY", { value: 0 });
      act(() => {
        window.dispatchEvent(move);
      });
    };

    try {
      act(() => {
        area?.dispatchEvent(
          new PointerEvent("pointerdown", {
            bubbles: true,
            pointerId: 4,
            pointerType: "mouse",
            button: 0,
          }),
        );
      });
      scrub(10);
      const undoEvent = dispatchKey("z", { metaKey: true });
      expect(undoEvent.defaultPrevented).toBe(true);
      expect(events).toEqual(["preview", "cancel", "undo"]);
      act(() => {
        window.dispatchEvent(
          new PointerEvent("pointerup", { bubbles: true, pointerId: 4 }),
        );
      });
      expect(events).toEqual(["preview", "cancel", "undo"]);
    } finally {
      await act(async () => root.unmount());
      container.remove();
    }
  });

  it("leaves placement arrows to the comment plane while keeping tool shortcuts", async () => {
    const plane = document.createElement("button");
    plane.setAttribute("data-review-click-plane", "");
    document.body.append(plane);
    const onNudge = vi.fn();
    const onMoveTool = vi.fn();
    try {
      await withHotkeys({ onNudge, onMoveTool }, () => {
        expect(dispatchKey("ArrowRight", {}, plane).defaultPrevented).toBe(
          false,
        );
        expect(
          dispatchKey("ArrowUp", { shiftKey: true }, plane).defaultPrevented,
        ).toBe(false);
        expect(onNudge).not.toHaveBeenCalled();
        dispatchKey("v", {}, plane);
        expect(onMoveTool).toHaveBeenCalledOnce();
        dispatchKey("ArrowRight", {}, document.body);
        expect(onNudge).toHaveBeenCalledOnce();
      });
    } finally {
      plane.remove();
    }
  });

  it("uses a Latin key before its physical-key fallback", async () => {
    const onMoveTool = vi.fn();
    const onFrameTool = vi.fn();
    await withHotkeys({ onMoveTool, onFrameTool }, () => {
      dispatchKey("м", { code: "KeyV" });
      dispatchKey("a", { code: "KeyQ" });
    });

    expect(onMoveTool).toHaveBeenCalledTimes(1);
    expect(onFrameTool).toHaveBeenCalledTimes(1);
  });

  it("uses the platform primary modifier and leaves Mac Ctrl+G for layout grids", async () => {
    const onGroup = vi.fn();
    const onToggleLayoutGrids = vi.fn();
    await withNavigatorPlatform("MacIntel", () =>
      withHotkeys({ onGroup, onToggleLayoutGrids }, () => {
        dispatchKey("g", { ctrlKey: true, code: "KeyG" });
        dispatchKey("g", { metaKey: true, code: "KeyG" });
      }),
    );

    expect(onToggleLayoutGrids).toHaveBeenCalledTimes(1);
    expect(onGroup).toHaveBeenCalledTimes(1);
  });

  it("prevents browser zoom from an inspector input", async () => {
    const onZoomIn = vi.fn();
    const inspectorInput = document.createElement("input");
    inspectorInput.setAttribute("data-design-inspector-section", "");
    document.body.append(inspectorInput);
    try {
      await withHotkeys({ onZoomIn }, () => {
        const event = dispatchKey(
          "=",
          { metaKey: true, code: "Equal" },
          inspectorInput,
        );
        expect(event.defaultPrevented).toBe(true);
      });
    } finally {
      inspectorInput.remove();
    }
    expect(onZoomIn).not.toHaveBeenCalled();
  });

  it("prevents Cmd/Ctrl+- and Cmd/Ctrl+0 browser zoom from an inspector input", async () => {
    const onZoomOut = vi.fn();
    const onZoomReset = vi.fn();
    const onOpacityChange = vi.fn();
    const inspectorInput = document.createElement("input");
    inspectorInput.setAttribute("data-design-inspector-section", "");
    document.body.append(inspectorInput);
    try {
      await withHotkeys({ onZoomOut, onZoomReset, onOpacityChange }, () => {
        const metaMinus = dispatchKey(
          "-",
          { metaKey: true, code: "Minus" },
          inspectorInput,
        );
        const metaZero = dispatchKey(
          "0",
          { metaKey: true, code: "Digit0" },
          inspectorInput,
        );
        const ctrlMinus = dispatchKey(
          "-",
          { ctrlKey: true, code: "Minus" },
          inspectorInput,
        );
        expect(metaMinus.defaultPrevented).toBe(true);
        expect(metaZero.defaultPrevented).toBe(true);
        expect(ctrlMinus.defaultPrevented).toBe(true);

        const plainMinus = dispatchKey("-", { code: "Minus" }, inspectorInput);
        const plainZero = dispatchKey("0", { code: "Digit0" }, inspectorInput);
        const ctrlAltMinus = dispatchKey(
          "-",
          { ctrlKey: true, altKey: true, code: "Minus" },
          inspectorInput,
        );
        expect(plainMinus.defaultPrevented).toBe(false);
        expect(plainZero.defaultPrevented).toBe(false);
        expect(ctrlAltMinus.defaultPrevented).toBe(false);
      });
    } finally {
      inspectorInput.remove();
    }
    expect(onZoomOut).not.toHaveBeenCalled();
    expect(onZoomReset).not.toHaveBeenCalled();
    expect(onOpacityChange).not.toHaveBeenCalled();
  });

  it("routes history chords from marked design controls only", async () => {
    const onUndo = vi.fn();
    await withHotkeys({ onUndo }, () => {
      const markedInput = document.createElement("input");
      markedInput.setAttribute("data-design-history-hotkeys", "true");
      const ordinaryInput = document.createElement("input");
      document.body.append(markedInput, ordinaryInput);

      const designUndo = dispatchKey("z", { metaKey: true }, markedInput);
      const ordinaryUndo = dispatchKey("z", { metaKey: true }, ordinaryInput);

      expect(designUndo.defaultPrevented).toBe(true);
      expect(ordinaryUndo.defaultPrevented).toBe(false);

      markedInput.remove();
      ordinaryInput.remove();
    });
    expect(onUndo).toHaveBeenCalledTimes(1);
  });

  it("routes bare Cmd/Ctrl+R to rename and keeps Shift+Cmd/Ctrl+R paste-to-replace", async () => {
    const onRename = vi.fn();
    const onPasteToReplace = vi.fn();
    await withHotkeys({ onRename, onPasteToReplace }, () => {
      const renameEvent = dispatchKey("r", { metaKey: true });
      const altRenameEvent = dispatchKey("r", {
        metaKey: true,
        altKey: true,
      });
      dispatchKey("r", { metaKey: true, shiftKey: true });
      expect(renameEvent.defaultPrevented).toBe(true);
      expect(altRenameEvent.defaultPrevented).toBe(false);
    });
    expect(onRename).toHaveBeenCalledTimes(1);
    expect(onPasteToReplace).toHaveBeenCalledTimes(1);
  });

  it("routes standard canvas commands through their existing callbacks", async () => {
    const onCopy = vi.fn();
    const onDuplicate = vi.fn();
    const onBringForward = vi.fn();
    const onBringToFront = vi.fn();
    const onSendBackward = vi.fn();
    const onSendToBack = vi.fn();
    await withHotkeys(
      {
        onCopy,
        onDuplicate,
        onBringForward,
        onBringToFront,
        onSendBackward,
        onSendToBack,
      },
      () => {
        dispatchKey("c", { metaKey: true });
        dispatchKey("d", { metaKey: true });
        dispatchKey("}", { code: "BracketRight", metaKey: true });
        dispatchKey("BracketRight", { code: "BracketRight", metaKey: true });
        dispatchKey("BracketLeft", { code: "BracketLeft", metaKey: true });
        dispatchKey("BracketRight", { code: "BracketRight" });
        dispatchKey("BracketLeft", { code: "BracketLeft" });
      },
    );
    expect(onCopy).toHaveBeenCalledTimes(1);
    expect(onDuplicate).toHaveBeenCalledTimes(1);
    expect(onBringForward).toHaveBeenCalledTimes(2);
    expect(onBringToFront).toHaveBeenCalledTimes(1);
    expect(onSendBackward).toHaveBeenCalledTimes(1);
    expect(onSendToBack).toHaveBeenCalledTimes(1);
  });

  it("keeps physical plain arrange keys native inside editable targets", async () => {
    const onBringToFront = vi.fn();
    const onSendToBack = vi.fn();
    const input = document.createElement("input");
    document.body.append(input);
    try {
      await withHotkeys({ onBringToFront, onSendToBack }, () => {
        const bringToFront = dispatchKey(
          "BracketRight",
          { code: "BracketRight" },
          input,
        );
        const sendToBack = dispatchKey(
          "BracketLeft",
          { code: "BracketLeft" },
          input,
        );
        expect(bringToFront.defaultPrevented).toBe(false);
        expect(sendToBack.defaultPrevented).toBe(false);
      });
    } finally {
      input.remove();
    }
    expect(onBringToFront).not.toHaveBeenCalled();
    expect(onSendToBack).not.toHaveBeenCalled();
  });

  it("opens keyboard shortcuts with literal Ctrl+Shift+?", async () => {
    const onShowKeyboardShortcuts = vi.fn();
    await withHotkeys({ onShowKeyboardShortcuts }, () => {
      dispatchKey("?", {
        code: "Slash",
        ctrlKey: true,
        shiftKey: true,
      });
      dispatchKey("?", {
        code: "Slash",
        metaKey: true,
        shiftKey: true,
      });
    });
    expect(onShowKeyboardShortcuts).toHaveBeenCalledTimes(2);
  });

  it("opens keyboard shortcuts with Control+Shift+? on macOS", async () => {
    const onShowKeyboardShortcuts = vi.fn();
    await withNavigatorPlatform("MacIntel", () =>
      withHotkeys({ onShowKeyboardShortcuts }, () => {
        dispatchKey("?", {
          code: "Slash",
          ctrlKey: true,
          shiftKey: true,
        });
      }),
    );
    expect(onShowKeyboardShortcuts).toHaveBeenCalledTimes(1);
  });

  it("opens keyboard shortcuts with Command+Shift+? on macOS", async () => {
    const onShowKeyboardShortcuts = vi.fn();
    await withNavigatorPlatform("MacIntel", () =>
      withHotkeys({ onShowKeyboardShortcuts }, () => {
        dispatchKey("?", {
          code: "Slash",
          metaKey: true,
          shiftKey: true,
        });
      }),
    );
    expect(onShowKeyboardShortcuts).toHaveBeenCalledTimes(1);
  });

  it("keeps shortcut help global without routing editing keys from editable targets", async () => {
    const onShowKeyboardShortcuts = vi.fn();
    const onTextTool = vi.fn();
    const input = document.createElement("input");
    document.body.append(input);
    await withHotkeys({ onShowKeyboardShortcuts, onTextTool }, () => {
      const helpEvent = dispatchKey(
        "?",
        { code: "Slash", ctrlKey: true, shiftKey: true },
        input,
      );
      dispatchKey("t", {}, input);
      expect(helpEvent.defaultPrevented).toBe(true);
    });
    expect(onShowKeyboardShortcuts).toHaveBeenCalledTimes(1);
    expect(onTextTool).not.toHaveBeenCalled();
    input.remove();
  });

  it("keeps editor hotkeys out of the shortcuts dialog but lets its own chord through", async () => {
    const onShowKeyboardShortcuts = vi.fn();
    const onTextTool = vi.fn();
    const dialog = document.createElement("div");
    dialog.setAttribute("data-keyboard-shortcuts-dialog", "");
    const category = document.createElement("button");
    dialog.append(category);
    document.body.append(dialog);
    await withHotkeys(
      {
        onShowKeyboardShortcuts,
        onTextTool,
        shouldHandleEvent: (event) =>
          !isEditorHotkeyBlockedByShortcutsDialog(event),
      },
      () => {
        dispatchKey("t", {}, category);
        dispatchKey(
          "?",
          { code: "Slash", ctrlKey: true, shiftKey: true },
          category,
        );
        dispatchKey("t");
      },
    );
    dialog.remove();
    expect(onShowKeyboardShortcuts).toHaveBeenCalledTimes(1);
    // Only the keypress outside the dialog reaches the Text tool.
    expect(onTextTool).toHaveBeenCalledTimes(1);
  });

  it("leaves Shift+Y unbound", async () => {
    const onMoveTool = vi.fn();
    let shiftY: KeyboardEvent | undefined;
    await withHotkeys({ onMoveTool }, () => {
      shiftY = dispatchKey("y", { shiftKey: true });
    });
    expect(shiftY?.defaultPrevented).toBe(false);
    expect(onMoveTool).not.toHaveBeenCalled();
  });

  it("selects Frame with both F and A", async () => {
    const onFrameTool = vi.fn();
    await withHotkeys({ onFrameTool }, () => {
      dispatchKey("f");
      dispatchKey("a");
    });
    expect(onFrameTool).toHaveBeenCalledTimes(2);
  });

  it("uses Shift+L for Arrow while plain L remains Line", async () => {
    const onLineTool = vi.fn();
    const onArrowTool = vi.fn();
    await withHotkeys({ onLineTool, onArrowTool }, () => {
      dispatchKey("l");
      dispatchKey("l", { shiftKey: true });
    });
    expect(onLineTool).toHaveBeenCalledTimes(1);
    expect(onArrowTool).toHaveBeenCalledTimes(1);
  });

  it("binds I to the eyedropper on every platform", async () => {
    const onEyedropper = vi.fn();
    await withNavigatorPlatform("Win32", () =>
      withHotkeys({ onEyedropper }, () => {
        dispatchKey("i", { code: "KeyI" });
      }),
    );
    expect(onEyedropper).toHaveBeenCalledTimes(1);
  });

  it("uses literal Control+C for Pick color on Apple platforms and Cmd+C for Copy", async () => {
    const onEyedropper = vi.fn();
    const onCopy = vi.fn();
    await withNavigatorPlatform("MacIntel", () =>
      withHotkeys({ onEyedropper, onCopy }, () => {
        dispatchKey("c", { code: "KeyC", ctrlKey: true });
        dispatchKey("c", { code: "KeyC", metaKey: true });
      }),
    );
    expect(onEyedropper).toHaveBeenCalledTimes(1);
    expect(onCopy).toHaveBeenCalledTimes(1);
  });

  it("routes Shift+Cmd+C to Copy as PNG without touching ordinary Copy", async () => {
    const onCopy = vi.fn();
    const onCopyAsPng = vi.fn();
    await withHotkeys({ onCopy, onCopyAsPng }, () => {
      dispatchKey("c", { metaKey: true, shiftKey: true });
    });
    expect(onCopyAsPng).toHaveBeenCalledTimes(1);
    expect(onCopy).not.toHaveBeenCalled();
  });

  it("leaves Cmd+C and Cmd+X to the browser while chat text is selected", async () => {
    const onCopy = vi.fn();
    const onCut = vi.fn();
    await withSelectedText("copy me from the agent panel", async () => {
      let copyEvent!: KeyboardEvent;
      let cutEvent!: KeyboardEvent;
      await withHotkeys({ onCopy, onCut }, () => {
        copyEvent = dispatchKey("c", { metaKey: true });
        cutEvent = dispatchKey("x", { metaKey: true });
      });
      expect(copyEvent.defaultPrevented).toBe(false);
      expect(cutEvent.defaultPrevented).toBe(false);
    });
    expect(onCopy).not.toHaveBeenCalled();
    expect(onCut).not.toHaveBeenCalled();
  });

  it("still copies the canvas selection when only a collapsed caret exists", async () => {
    const onCopy = vi.fn();
    await withSelectedText("", () =>
      withHotkeys({ onCopy }, () => {
        dispatchKey("c", { metaKey: true });
      }),
    );
    expect(onCopy).toHaveBeenCalledTimes(1);
  });
});

describe("useDesignHotkeys — selection and frame traversal", () => {
  it("keeps Tab / Shift+Tab available for sibling traversal", async () => {
    const onTab = vi.fn();
    await withHotkeys({ onTab }, () => {
      const dispatchIframeTab = (shiftKey: boolean) => {
        const event = new KeyboardEvent("keydown", {
          key: "Tab",
          code: "Tab",
          shiftKey,
          bubbles: true,
          cancelable: true,
        }) as KeyboardEvent & { __agentNativeIframeHotkey?: boolean };
        event.__agentNativeIframeHotkey = true;
        window.dispatchEvent(event);
      };
      dispatchIframeTab(false);
      dispatchIframeTab(true);
    });
    expect(onTab).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ backwards: false }),
    );
    expect(onTab).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ backwards: true }),
    );
  });

  it("uses N / Shift+N for next / previous frame", async () => {
    const onNextFrame = vi.fn();
    const onPreviousFrame = vi.fn();
    await withHotkeys({ onNextFrame, onPreviousFrame }, () => {
      dispatchKey("n");
      dispatchKey("n", { shiftKey: true });
    });
    expect(onNextFrame).toHaveBeenCalledTimes(1);
    expect(onPreviousFrame).toHaveBeenCalledTimes(1);
  });

  it("uses plain Backslash for parent selection", async () => {
    const onSelectParent = vi.fn();
    const onToggleUi = vi.fn();
    await withHotkeys({ onSelectParent, onToggleUi }, () => {
      dispatchKey("\\", { code: "Backslash" });
    });
    expect(onSelectParent).toHaveBeenCalledTimes(1);
    expect(onToggleUi).not.toHaveBeenCalled();
  });

  it("uses Enter to drill in and Shift+Enter as its select-parent sibling", async () => {
    const onEnter = vi.fn();
    const onSelectParent = vi.fn();
    await withHotkeys({ onEnter, onSelectParent }, () => {
      dispatchKey("Enter");
      dispatchKey("Enter", { shiftKey: true });
    });
    expect(onEnter).toHaveBeenCalledTimes(1);
    expect(onSelectParent).toHaveBeenCalledTimes(1);
  });

  it("keeps Enter canvas drilling available from a selected layer row", async () => {
    const onEnter = vi.fn();
    const rowButton = document.createElement("button");
    rowButton.setAttribute("data-layer-row-button", "");
    document.body.append(rowButton);
    await withHotkeys({ onEnter }, () => {
      const event = dispatchKey("Enter", {}, rowButton);
      expect(event.defaultPrevented).toBe(true);
    });
    expect(onEnter).toHaveBeenCalledTimes(1);
    rowButton.remove();
  });

  it("leaves Enter activation to a standalone native inspector button", async () => {
    const onEnter = vi.fn();
    const button = document.createElement("button");
    document.body.append(button);
    await withHotkeys({ onEnter }, () => {
      const event = dispatchKey("Enter", {}, button);
      expect(event.defaultPrevented).toBe(false);
    });
    expect(onEnter).not.toHaveBeenCalled();
    button.remove();
  });

  it("falls back to onEnter for Shift+Enter when onSelectParent isn't wired", async () => {
    const onEnter = vi.fn();
    await withHotkeys({ onEnter }, () => {
      dispatchKey("Enter", { shiftKey: true });
    });
    expect(onEnter).toHaveBeenCalledTimes(1);
  });

  it("does not turn inverse/matching-selection shortcuts into Select all", async () => {
    const onSelectAll = vi.fn();
    await withHotkeys({ onSelectAll }, () => {
      dispatchKey("a", { metaKey: true, shiftKey: true });
      dispatchKey("a", { metaKey: true, altKey: true });
    });
    expect(onSelectAll).not.toHaveBeenCalled();
  });
});

describe("useDesignHotkeys — navigation and find", () => {
  it("routes Cmd+F on Apple and Ctrl+F on non-Apple platforms", async () => {
    const onAppleFind = vi.fn();
    await withNavigatorPlatform("MacIntel", () =>
      withHotkeys({ onFind: onAppleFind }, () => {
        dispatchKey("f", { code: "KeyF", metaKey: true });
        dispatchKey("f", { code: "KeyF", ctrlKey: true });
      }),
    );
    expect(onAppleFind).toHaveBeenCalledTimes(1);

    const onWindowsFind = vi.fn();
    await withNavigatorPlatform("Win32", () =>
      withHotkeys({ onFind: onWindowsFind }, () => {
        dispatchKey("f", { code: "KeyF", ctrlKey: true });
        dispatchKey("f", { code: "KeyF", metaKey: true });
      }),
    );
    expect(onWindowsFind).toHaveBeenCalledTimes(1);
  });

  it("leaves Cmd+F native inside editable targets", async () => {
    const onFind = vi.fn();
    await withNavigatorPlatform("MacIntel", () =>
      withHotkeys({ onFind }, () => {
        const input = document.createElement("input");
        document.body.append(input);
        const event = new KeyboardEvent("keydown", {
          key: "f",
          code: "KeyF",
          metaKey: true,
          bubbles: true,
          cancelable: true,
        });
        input.dispatchEvent(event);
        expect(event.defaultPrevented).toBe(false);
        input.remove();
      }),
    );
    expect(onFind).not.toHaveBeenCalled();
  });

  it("uses Option/Alt+1 and Option/Alt+2 for File and Assets", async () => {
    const onShowLayersPanel = vi.fn();
    const onShowAssetsPanel = vi.fn();
    const onOpacityChange = vi.fn();
    await withHotkeys(
      { onShowLayersPanel, onShowAssetsPanel, onOpacityChange },
      () => {
        dispatchKey("¡", { code: "Digit1", altKey: true });
        dispatchKey("™", { code: "Digit2", altKey: true });
      },
    );
    expect(onShowLayersPanel).toHaveBeenCalledTimes(1);
    expect(onShowAssetsPanel).toHaveBeenCalledTimes(1);
    expect(onOpacityChange).not.toHaveBeenCalled();
  });
});

describe("useDesignHotkeys — selection toggles (Cmd+Shift+H / Cmd+Shift+L)", () => {
  it("fires onToggleHidden for Cmd+Shift+H", async () => {
    const onToggleHidden = vi.fn();
    const onHandTool = vi.fn();
    await withHotkeys({ onToggleHidden, onHandTool }, () => {
      dispatchKey("h", { metaKey: true, shiftKey: true });
    });
    expect(onToggleHidden).toHaveBeenCalledTimes(1);
    expect(onHandTool).not.toHaveBeenCalled();
  });

  it("fires onToggleLocked for Cmd+Shift+L", async () => {
    const onToggleLocked = vi.fn();
    const onLineTool = vi.fn();
    const onArrowTool = vi.fn();
    await withHotkeys({ onToggleLocked, onLineTool, onArrowTool }, () => {
      dispatchKey("l", { metaKey: true, shiftKey: true });
    });
    expect(onToggleLocked).toHaveBeenCalledTimes(1);
    expect(onLineTool).not.toHaveBeenCalled();
    expect(onArrowTool).not.toHaveBeenCalled();
  });

  it("uses plain H for Hand and plain K for Scale", async () => {
    const onHandTool = vi.fn();
    const onScaleTool = vi.fn();
    const onToggleHidden = vi.fn();
    await withHotkeys({ onHandTool, onScaleTool, onToggleHidden }, () => {
      dispatchKey("h");
      dispatchKey("k");
    });
    expect(onHandTool).toHaveBeenCalledTimes(1);
    expect(onScaleTool).toHaveBeenCalledTimes(1);
    expect(onToggleHidden).not.toHaveBeenCalled();
  });
});

describe("useDesignHotkeys — rulers (Shift+R)", () => {
  it("Shift+R toggles rulers and leaves plain R to the Rectangle tool", async () => {
    const onToggleRulers = vi.fn();
    const onRectangleTool = vi.fn();
    await withHotkeys({ onToggleRulers, onRectangleTool }, () => {
      dispatchKey("R", { shiftKey: true, code: "KeyR" });
    });
    expect(onToggleRulers).toHaveBeenCalledTimes(1);
    expect(onRectangleTool).not.toHaveBeenCalled();
    await withHotkeys({ onToggleRulers, onRectangleTool }, () => {
      dispatchKey("r", { code: "KeyR" });
    });
    expect(onRectangleTool).toHaveBeenCalledTimes(1);
    expect(onToggleRulers).toHaveBeenCalledTimes(1);
  });
});

describe("useDesignHotkeys — bold and italic (Cmd+B / Cmd+I)", () => {
  it("fires onToggleBold for Cmd+B and keeps Cmd+Alt+B for detach", async () => {
    const onToggleBold = vi.fn();
    const onDetachInstance = vi.fn();
    await withHotkeys({ onToggleBold, onDetachInstance }, () => {
      dispatchKey("b", { metaKey: true });
      dispatchKey("b", { metaKey: true, altKey: true });
    });
    expect(onToggleBold).toHaveBeenCalledTimes(1);
    expect(onDetachInstance).toHaveBeenCalledTimes(1);
  });

  it("fires onToggleItalic for Cmd+I and keeps plain I for the eyedropper", async () => {
    const onToggleItalic = vi.fn();
    const onEyedropper = vi.fn();
    await withHotkeys({ onToggleItalic, onEyedropper }, () => {
      dispatchKey("i", { metaKey: true });
      dispatchKey("i");
    });
    expect(onToggleItalic).toHaveBeenCalledTimes(1);
    expect(onEyedropper).toHaveBeenCalledTimes(1);
  });
});

describe("useDesignHotkeys — typography toggles (Cmd+U / Cmd+Shift+X)", () => {
  it("fires onToggleUnderline for Cmd+U", async () => {
    const onToggleUnderline = vi.fn();
    await withHotkeys({ onToggleUnderline }, () => {
      dispatchKey("u", { metaKey: true });
    });
    expect(onToggleUnderline).toHaveBeenCalledTimes(1);
  });

  it("fires onToggleStrikethrough for Cmd+Shift+X and does not also fire onCut", async () => {
    const onToggleStrikethrough = vi.fn();
    const onCut = vi.fn();
    await withHotkeys({ onToggleStrikethrough, onCut }, () => {
      dispatchKey("x", { metaKey: true, shiftKey: true });
    });
    expect(onToggleStrikethrough).toHaveBeenCalledTimes(1);
    expect(onCut).not.toHaveBeenCalled();
  });

  it("plain Cmd+X still cuts and does not fire onToggleStrikethrough", async () => {
    const onToggleStrikethrough = vi.fn();
    const onCut = vi.fn();
    await withHotkeys({ onToggleStrikethrough, onCut }, () => {
      dispatchKey("x", { metaKey: true });
    });
    expect(onCut).toHaveBeenCalledTimes(1);
    expect(onToggleStrikethrough).not.toHaveBeenCalled();
  });

  it("Shift+X (no primary) still swaps fill/stroke, not strikethrough", async () => {
    const onToggleStrikethrough = vi.fn();
    const onSwapFillStroke = vi.fn();
    await withHotkeys({ onToggleStrikethrough, onSwapFillStroke }, () => {
      dispatchKey("x", { shiftKey: true });
    });
    expect(onSwapFillStroke).toHaveBeenCalledTimes(1);
    expect(onToggleStrikethrough).not.toHaveBeenCalled();
  });

  it("does not fire underline/strikethrough hotkeys inside editable targets", async () => {
    const onToggleUnderline = vi.fn();
    const onToggleStrikethrough = vi.fn();
    const input = document.createElement("input");
    document.body.append(input);
    input.focus();
    try {
      await withHotkeys({ onToggleUnderline, onToggleStrikethrough }, () => {
        const event = new KeyboardEvent("keydown", {
          key: "u",
          metaKey: true,
          bubbles: true,
          cancelable: true,
        });
        input.dispatchEvent(event);
        const event2 = new KeyboardEvent("keydown", {
          key: "x",
          metaKey: true,
          shiftKey: true,
          bubbles: true,
          cancelable: true,
        });
        input.dispatchEvent(event2);
      });
      expect(onToggleUnderline).not.toHaveBeenCalled();
      expect(onToggleStrikethrough).not.toHaveBeenCalled();
    } finally {
      input.remove();
    }
  });
});

describe("useDesignHotkeys — group/ungroup/frame (Cmd+G family)", () => {
  it("Cmd+G groups", async () => {
    const onGroup = vi.fn();
    await withHotkeys({ onGroup }, () => {
      dispatchKey("g", { metaKey: true });
    });
    expect(onGroup).toHaveBeenCalledTimes(1);
  });

  it("Cmd+Backspace ungroups", async () => {
    const onUngroup = vi.fn();
    const onFrameSelection = vi.fn();
    await withHotkeys({ onUngroup, onFrameSelection }, () => {
      dispatchKey("Backspace", { metaKey: true });
    });
    expect(onUngroup).toHaveBeenCalledTimes(1);
    expect(onFrameSelection).not.toHaveBeenCalled();
  });

  it("Shift+Cmd+G also ungroups (BUG-UNGROUP-HOTKEY: matches the context-menu Ungroup action, which is dead without this)", async () => {
    const onUngroup = vi.fn();
    const onGroup = vi.fn();
    await withHotkeys({ onUngroup, onGroup }, () => {
      dispatchKey("g", { metaKey: true, shiftKey: true });
    });
    expect(onUngroup).toHaveBeenCalledTimes(1);
    expect(onGroup).not.toHaveBeenCalled();
  });

  it("Cmd+Alt+G frames the selection instead of ungrouping", async () => {
    const onUngroup = vi.fn();
    const onFrameSelection = vi.fn();
    const onGroup = vi.fn();
    await withHotkeys({ onUngroup, onFrameSelection, onGroup }, () => {
      dispatchKey("g", { metaKey: true, altKey: true });
    });
    expect(onFrameSelection).toHaveBeenCalledTimes(1);
    expect(onUngroup).not.toHaveBeenCalled();
    expect(onGroup).not.toHaveBeenCalled();
  });
});

describe("useDesignHotkeys Boolean Subtract", () => {
  it("handles Alt+Shift+S including Option characters, but preserves typing and other S chords", async () => {
    const onBooleanSubtract = vi.fn();
    const input = document.createElement("input");
    document.body.append(input);
    try {
      await withHotkeys({ onBooleanSubtract }, () => {
        expect(
          dispatchKey("S", { code: "KeyS", altKey: true, shiftKey: true })
            .defaultPrevented,
        ).toBe(true);
        dispatchKey("Í", { code: "KeyS", altKey: true, shiftKey: true });
        dispatchKey("S", { code: "KeyS", altKey: true });
        dispatchKey("S", { code: "KeyS", shiftKey: true });
        dispatchKey("S", {
          code: "KeyS",
          altKey: true,
          shiftKey: true,
          ctrlKey: true,
        });
        dispatchKey("S", { code: "KeyS", altKey: true, shiftKey: true }, input);
      });
      expect(onBooleanSubtract).toHaveBeenCalledTimes(2);
    } finally {
      input.remove();
    }
  });
});

describe("useDesignHotkeys — zoom keys", () => {
  it("Shift+0 zooms to 100% without also setting opacity", async () => {
    const onZoomReset = vi.fn();
    const onOpacityChange = vi.fn();
    await withHotkeys({ onZoomReset, onOpacityChange }, () => {
      dispatchKey(")", { shiftKey: true, code: "Digit0" });
    });
    expect(onZoomReset).toHaveBeenCalledTimes(1);
    expect(onOpacityChange).not.toHaveBeenCalled();
  });

  it("plain = / + zoom in with no modifiers", async () => {
    const onZoomIn = vi.fn();
    await withHotkeys({ onZoomIn }, () => {
      dispatchKey("=");
    });
    expect(onZoomIn).toHaveBeenCalledTimes(1);

    const onZoomInPlus = vi.fn();
    await withHotkeys({ onZoomIn: onZoomInPlus }, () => {
      dispatchKey("+");
    });
    expect(onZoomInPlus).toHaveBeenCalledTimes(1);
  });

  it("plain - zooms out with no modifiers", async () => {
    const onZoomOut = vi.fn();
    await withHotkeys({ onZoomOut }, () => {
      dispatchKey("-");
    });
    expect(onZoomOut).toHaveBeenCalledTimes(1);
  });

  it("Cmd+= / Cmd+- still zoom in/out", async () => {
    const onZoomIn = vi.fn();
    const onZoomOut = vi.fn();
    await withHotkeys({ onZoomIn, onZoomOut }, () => {
      dispatchKey("=", { metaKey: true });
      dispatchKey("-", { metaKey: true });
    });
    expect(onZoomIn).toHaveBeenCalledTimes(1);
    expect(onZoomOut).toHaveBeenCalledTimes(1);
  });

  it('Shift+= (the "+" keystroke on a US layout) zooms in', async () => {
    const onZoomIn = vi.fn();
    await withHotkeys({ onZoomIn }, () => {
      dispatchKey("+", { shiftKey: true, code: "Equal" });
    });
    expect(onZoomIn).toHaveBeenCalledTimes(1);
  });

  it("Shift+Cmd+= does not double-fire onZoomIn (primary branch already wins)", async () => {
    const onZoomIn = vi.fn();
    await withHotkeys({ onZoomIn }, () => {
      dispatchKey("+", { shiftKey: true, metaKey: true, code: "Equal" });
    });
    expect(onZoomIn).toHaveBeenCalledTimes(1);
  });

  it("does not confuse plain digit opacity shortcuts with zoom keys", async () => {
    const onZoomIn = vi.fn();
    const onZoomOut = vi.fn();
    const onOpacityChange = vi.fn();
    vi.useFakeTimers();
    try {
      await withHotkeys({ onZoomIn, onZoomOut, onOpacityChange }, async () => {
        dispatchKey("5", { code: "Digit5" });
        await act(async () => {
          vi.advanceTimersByTime(1000);
        });
      });
    } finally {
      vi.useRealTimers();
    }
    expect(onZoomIn).not.toHaveBeenCalled();
    expect(onZoomOut).not.toHaveBeenCalled();
    expect(onOpacityChange).toHaveBeenCalledTimes(1);
    expect(onOpacityChange).toHaveBeenCalledWith(
      expect.objectContaining({ opacity: 50 }),
    );
  });

  it("applies each digit immediately and combines rapid digits", async () => {
    vi.useFakeTimers();
    const onOpacityChange = vi.fn();
    try {
      await withHotkeys({ onOpacityChange }, async () => {
        dispatchKey("2", { code: "Digit2" });
        dispatchKey("5", { code: "Digit5" });
        await act(async () => {
          vi.advanceTimersByTime(1000);
        });
      });
      expect(
        onOpacityChange.mock.calls.map(([details]) => details.opacity),
      ).toEqual([20, 25]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("expires a digit sequence after 1.5 seconds", async () => {
    vi.useFakeTimers();
    const onOpacityChange = vi.fn();
    try {
      await withHotkeys({ onOpacityChange }, async () => {
        dispatchKey("2", { code: "Digit2" });
        await act(async () => {
          vi.advanceTimersByTime(1500);
        });
        dispatchKey("5", { code: "Digit5" });
        await act(async () => {
          vi.advanceTimersByTime(1000);
        });
      });
      expect(
        onOpacityChange.mock.calls.map(([details]) => details.opacity),
      ).toEqual([20, 50]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("applies a single zero as 100 and a rapid double zero as 0", async () => {
    vi.useFakeTimers();
    const onOpacityChange = vi.fn();
    try {
      await withHotkeys({ onOpacityChange }, async () => {
        dispatchKey("0", { code: "Digit0" });
        await act(async () => {
          vi.advanceTimersByTime(1500);
        });
        dispatchKey("0", { code: "Digit0" });
        dispatchKey("0", { code: "Digit0" });
        await act(async () => {
          vi.advanceTimersByTime(1000);
        });
      });
      expect(
        onOpacityChange.mock.calls.map(([details]) => details.opacity),
      ).toEqual([100, 100, 0]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("uses the latest two digits after three rapid presses", async () => {
    vi.useFakeTimers();
    const onOpacityChange = vi.fn();
    try {
      await withHotkeys({ onOpacityChange }, async () => {
        dispatchKey("1", { code: "Digit1" });
        dispatchKey("0", { code: "Digit0" });
        dispatchKey("0", { code: "Digit0" });
        await act(async () => {
          vi.advanceTimersByTime(1500);
        });
        dispatchKey("3", { code: "Digit3" });
        dispatchKey("3", { code: "Digit3" });
        dispatchKey("3", { code: "Digit3" });
        await act(async () => {
          vi.advanceTimersByTime(1000);
        });
      });
      expect(
        onOpacityChange.mock.calls.map(([details]) => details.opacity),
      ).toEqual([10, 10, 0, 30, 33, 33]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("does not consume modified digits as opacity", async () => {
    const onOpacityChange = vi.fn();
    const onShowLayersPanel = vi.fn();
    await withHotkeys({ onOpacityChange, onShowLayersPanel }, () => {
      const commandDigit = dispatchKey("5", { code: "Digit5", metaKey: true });
      const altDigit = dispatchKey("¡", { code: "Digit1", altKey: true });
      expect(commandDigit.defaultPrevented).toBe(false);
      expect(altDigit.defaultPrevented).toBe(true);
    });
    expect(onOpacityChange).not.toHaveBeenCalled();
    expect(onShowLayersPanel).toHaveBeenCalledTimes(1);
  });

  it("clears pending digits on pointer, focus, and selection boundaries", async () => {
    vi.useFakeTimers();
    const onOpacityChange = vi.fn();
    const input = document.createElement("input");
    document.body.append(input);
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    try {
      await act(async () => {
        root.render(
          <Probe
            onOpacityChange={onOpacityChange}
            opacitySelectionKey="screen:a"
          />,
        );
      });
      dispatchKey("2", { code: "Digit2" });
      window.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
      dispatchKey("5", { code: "Digit5" });
      await act(async () => {
        vi.advanceTimersByTime(1000);
      });
      expect(
        onOpacityChange.mock.calls.map(([details]) => details.opacity),
      ).toEqual([20, 50]);

      await act(async () => {
        root.render(
          <Probe
            onOpacityChange={onOpacityChange}
            opacitySelectionKey="screen:b"
          />,
        );
      });
      dispatchKey("2", { code: "Digit2" });
      await act(async () => {
        root.render(
          <Probe
            onOpacityChange={onOpacityChange}
            opacitySelectionKey="screen:c"
          />,
        );
      });
      dispatchKey("5", { code: "Digit5" });
      await act(async () => {
        vi.advanceTimersByTime(1000);
      });
      expect(
        onOpacityChange.mock.calls.map(([details]) => details.opacity),
      ).toEqual([20, 50, 20, 50]);

      window.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
      dispatchKey("2", { code: "Digit2" });
      input.focus();
      const editableDigit = dispatchKey("5", { code: "Digit5" }, input);
      expect(editableDigit.defaultPrevented).toBe(false);
      await act(async () => {
        vi.advanceTimersByTime(1000);
      });
      expect(
        onOpacityChange.mock.calls.map(([details]) => details.opacity),
      ).toEqual([20, 50, 20, 50, 20]);
    } finally {
      await act(async () => {
        root.unmount();
      });
      vi.useRealTimers();
      input.remove();
      container.remove();
    }
  });
});

describe("useDesignHotkeys — selection alignment (Alt+A/D/W/S/H/V)", () => {
  it.each([
    ["a", "left"],
    ["d", "right"],
    ["w", "top"],
    ["s", "bottom"],
    ["h", "center-h"],
    ["v", "center-v"],
  ] as const)("Alt+%s aligns to %s", async (key, edge) => {
    const onAlignSelection = vi.fn();
    await withHotkeys({ onAlignSelection }, () => {
      dispatchKey(key, { altKey: true });
    });
    expect(onAlignSelection).toHaveBeenCalledTimes(1);
    expect(onAlignSelection.mock.calls[0]![0]).toMatchObject({ edge });
  });

  it.each([
    ["å", "KeyA", "left"],
    ["∂", "KeyD", "right"],
    ["∑", "KeyW", "top"],
    ["ß", "KeyS", "bottom"],
    ["˙", "KeyH", "center-h"],
    ["√", "KeyV", "center-v"],
  ] as const)(
    "Alt+composed-char %s (code %s) still aligns to %s",
    async (composedKey, code, edge) => {
      const onAlignSelection = vi.fn();
      await withHotkeys({ onAlignSelection }, () => {
        dispatchKey(composedKey, { code, altKey: true });
      });
      expect(onAlignSelection).toHaveBeenCalledTimes(1);
      expect(onAlignSelection.mock.calls[0]![0]).toMatchObject({ edge });
    },
  );

  it("selects Frame without aligning for plain A", async () => {
    const onAlignSelection = vi.fn();
    const onFrameTool = vi.fn();
    await withHotkeys({ onAlignSelection, onFrameTool }, () => {
      dispatchKey("a");
    });
    expect(onAlignSelection).not.toHaveBeenCalled();
    expect(onFrameTool).toHaveBeenCalledTimes(1);
  });

  it("does not fire align for Cmd+Alt+K (create component) or Cmd+Alt+G (frame selection)", async () => {
    const onAlignSelection = vi.fn();
    const onCreateComponent = vi.fn();
    const onFrameSelection = vi.fn();
    await withHotkeys(
      { onAlignSelection, onCreateComponent, onFrameSelection },
      () => {
        dispatchKey("k", { metaKey: true, altKey: true });
        dispatchKey("g", { metaKey: true, altKey: true });
      },
    );
    expect(onCreateComponent).toHaveBeenCalledTimes(1);
    expect(onFrameSelection).toHaveBeenCalledTimes(1);
    expect(onAlignSelection).not.toHaveBeenCalled();
  });

  it("Cmd+Alt+B detaches the selected instance and does not fire align", async () => {
    const onAlignSelection = vi.fn();
    const onDetachInstance = vi.fn();
    await withHotkeys({ onAlignSelection, onDetachInstance }, () => {
      dispatchKey("b", { metaKey: true, altKey: true });
    });
    expect(onDetachInstance).toHaveBeenCalledTimes(1);
    expect(onAlignSelection).not.toHaveBeenCalled();
  });
});

describe("useDesignHotkeys — distribute and Tidy up", () => {
  it("Ctrl+Alt+H distributes horizontally and stays distinct from Alt+H align", async () => {
    const onDistributeSelection = vi.fn();
    const onAlignSelection = vi.fn();
    await withHotkeys({ onDistributeSelection, onAlignSelection }, () => {
      dispatchKey("h", { altKey: true, ctrlKey: true });
    });
    expect(onDistributeSelection).toHaveBeenCalledTimes(1);
    expect(onDistributeSelection.mock.calls[0]![0]).toMatchObject({
      axis: "horizontal",
    });
    expect(onAlignSelection).not.toHaveBeenCalled();
  });

  it("keeps Ctrl+Alt+V for vertical distribution on Apple platforms", async () => {
    const onDistributeSelection = vi.fn();
    const onAlignSelection = vi.fn();
    await withNavigatorPlatform("MacIntel", () =>
      withHotkeys({ onDistributeSelection, onAlignSelection }, () => {
        dispatchKey("v", { altKey: true, ctrlKey: true });
      }),
    );
    expect(onDistributeSelection).toHaveBeenCalledTimes(1);
    expect(onDistributeSelection.mock.calls[0]![0]).toMatchObject({
      axis: "vertical",
    });
    expect(onAlignSelection).not.toHaveBeenCalled();
  });

  it("keeps Ctrl+Alt+V for paste properties on non-Apple platforms", async () => {
    const onDistributeSelection = vi.fn();
    const onPasteProps = vi.fn();
    await withNavigatorPlatform("Linux x86_64", () =>
      withHotkeys({ onDistributeSelection, onPasteProps }, () => {
        dispatchKey("v", { altKey: true, ctrlKey: true });
      }),
    );
    expect(onPasteProps).toHaveBeenCalledTimes(1);
    expect(onDistributeSelection).not.toHaveBeenCalled();
  });

  it("Ctrl+Alt+T fires Tidy up even without a meta/cmd key", async () => {
    const onTidyUp = vi.fn();
    await withHotkeys({ onTidyUp }, () => {
      dispatchKey("t", { ctrlKey: true, altKey: true });
    });
    expect(onTidyUp).toHaveBeenCalledTimes(1);
  });

  it("Ctrl+Alt+composed-char (†, code KeyH) still distributes horizontally", async () => {
    const onDistributeSelection = vi.fn();
    const onAlignSelection = vi.fn();
    await withHotkeys({ onDistributeSelection, onAlignSelection }, () => {
      dispatchKey("†", { code: "KeyH", altKey: true, ctrlKey: true });
    });
    expect(onDistributeSelection).toHaveBeenCalledTimes(1);
    expect(onDistributeSelection.mock.calls[0]![0]).toMatchObject({
      axis: "horizontal",
    });
    expect(onAlignSelection).not.toHaveBeenCalled();
  });

  it("Ctrl+Alt+composed-char (†, code KeyT) still fires Tidy up", async () => {
    const onTidyUp = vi.fn();
    await withHotkeys({ onTidyUp }, () => {
      dispatchKey("†", { code: "KeyT", ctrlKey: true, altKey: true });
    });
    expect(onTidyUp).toHaveBeenCalledTimes(1);
  });
});

describe("useDesignHotkeys — Shift+A adds auto layout", () => {
  it("fires onAddAutoLayout for Shift+A, not the frame tool", async () => {
    const onAddAutoLayout = vi.fn();
    const onFrameTool = vi.fn();
    await withHotkeys({ onAddAutoLayout, onFrameTool }, () => {
      dispatchKey("a", { shiftKey: true });
    });
    expect(onAddAutoLayout).toHaveBeenCalledTimes(1);
    expect(onFrameTool).not.toHaveBeenCalled();
  });

  it("plain A selects Frame without adding auto layout", async () => {
    const onAddAutoLayout = vi.fn();
    const onFrameTool = vi.fn();
    await withHotkeys({ onAddAutoLayout, onFrameTool }, () => {
      dispatchKey("a");
    });
    expect(onFrameTool).toHaveBeenCalledTimes(1);
    expect(onAddAutoLayout).not.toHaveBeenCalled();
  });
});

describe("useDesignHotkeys — minimize UI and show/hide comments", () => {
  it("uses Cmd/Ctrl+\\ for sidebars and Cmd/Ctrl+Shift+\\ for minimal UI", async () => {
    const onToggleUi = vi.fn();
    const onToggleMinimalUi = vi.fn();
    await withHotkeys({ onToggleUi, onToggleMinimalUi }, () => {
      dispatchKey("\\", { code: "Backslash", metaKey: true });
      dispatchKey("\\", { code: "Backslash", ctrlKey: true });
      dispatchKey("|", {
        code: "Backslash",
        metaKey: true,
        shiftKey: true,
      });
      dispatchKey("|", {
        code: "Backslash",
        ctrlKey: true,
        shiftKey: true,
      });
      dispatchKey("|", { code: "Backslash", shiftKey: true });
    });
    expect(onToggleUi).toHaveBeenCalledTimes(2);
    expect(onToggleMinimalUi).toHaveBeenCalledTimes(2);
  });

  it("fires onToggleComments for Shift+C, not the comment tool", async () => {
    const onToggleComments = vi.fn();
    const onCommentTool = vi.fn();
    await withHotkeys({ onToggleComments, onCommentTool }, () => {
      dispatchKey("c", { shiftKey: true });
    });
    expect(onToggleComments).toHaveBeenCalledTimes(1);
    expect(onCommentTool).not.toHaveBeenCalled();
  });

  it("plain C (no modifiers) still selects the comment tool", async () => {
    const onToggleComments = vi.fn();
    const onCommentTool = vi.fn();
    await withHotkeys({ onToggleComments, onCommentTool }, () => {
      dispatchKey("c");
    });
    expect(onCommentTool).toHaveBeenCalledTimes(1);
    expect(onToggleComments).not.toHaveBeenCalled();
  });
  it("consumes Cmd+U even with no underline handler so the browser cannot open View Source", async () => {
    let event: KeyboardEvent | undefined;
    await withHotkeys({}, () => {
      event = dispatchKey("u", { metaKey: true, code: "KeyU" });
    });
    expect(event?.defaultPrevented).toBe(true);
  });

  it("consumes Cmd+Shift+R when paste-to-replace is available", async () => {
    const onPasteToReplace = vi.fn();
    let event: KeyboardEvent | undefined;
    await withHotkeys({ onPasteToReplace }, () => {
      event = dispatchKey("r", { metaKey: true, shiftKey: true, code: "KeyR" });
    });
    expect(onPasteToReplace).toHaveBeenCalledTimes(1);
    expect(event?.defaultPrevented).toBe(true);
  });

  it("leaves Cmd+Shift+R to the browser on a read-only design", async () => {
    let event: KeyboardEvent | undefined;
    await withHotkeys({}, () => {
      event = dispatchKey("r", { metaKey: true, shiftKey: true, code: "KeyR" });
    });
    expect(event?.defaultPrevented).toBe(false);
  });

  it.each([
    ["Cmd+D duplicate", "d", { metaKey: true }],
    ["Cmd+G group", "g", { metaKey: true }],
    ["Cmd+0 zoom reset", "0", { metaKey: true }],
    ["Cmd+Alt+B detach instance", "b", { metaKey: true, altKey: true }],
  ] as const)(
    "consumes %s with no handler attached",
    async (_name, key, modifiers) => {
      let event: KeyboardEvent | undefined;
      await withHotkeys({}, () => {
        event = dispatchKey(key, { ...modifiers });
      });
      expect(event?.defaultPrevented).toBe(true);
    },
  );

  it("leaves bound chords to the browser on a design the viewer cannot edit", async () => {
    let event: KeyboardEvent | undefined;
    await withHotkeys({ canClaimBoundChords: false }, () => {
      event = dispatchKey("d", { metaKey: true, code: "KeyD" });
    });
    expect(event?.defaultPrevented).toBe(false);
  });

  it("leaves Cmd/Ctrl+R to the browser when a read-only design has no rename handler", async () => {
    let event: KeyboardEvent | undefined;
    await withHotkeys({ canClaimBoundChords: false }, () => {
      event = dispatchKey("r", { metaKey: true, code: "KeyR" });
    });
    expect(event?.defaultPrevented).toBe(false);
  });

  it("leaves Escape to the running app when onEscape is withheld", async () => {
    let event: KeyboardEvent | undefined;
    await withHotkeys({}, () => {
      event = dispatchKey("Escape");
    });
    expect(event?.defaultPrevented).toBe(false);
  });

  it("leaves Cmd+V alone with no paste handler so the native paste event still fires", async () => {
    let event: KeyboardEvent | undefined;
    await withHotkeys({}, () => {
      event = dispatchKey("v", { metaKey: true, code: "KeyV" });
    });
    expect(event?.defaultPrevented).toBe(false);
  });

  it("leaves a parent-document Cmd+V to the native paste event but runs one forwarded from a canvas iframe", async () => {
    const onPaste = vi.fn();
    let native: KeyboardEvent | undefined;
    await withNavigatorPlatform("MacIntel", () =>
      withHotkeys(
        {
          onPaste,
          shouldHandleEvent: (event) => !isNativePlainPasteHotkey(event),
        },
        () => {
          native = dispatchKey("v", { metaKey: true, code: "KeyV" });
          expect(onPaste).not.toHaveBeenCalled();
          const forwarded = new KeyboardEvent("keydown", {
            key: "v",
            code: "KeyV",
            metaKey: true,
            bubbles: true,
            cancelable: true,
          });
          Object.defineProperty(forwarded, "__agentNativeIframeHotkey", {
            value: true,
          });
          window.dispatchEvent(forwarded);
        },
      ),
    );
    expect(native?.defaultPrevented).toBe(false);
    expect(onPaste).toHaveBeenCalledTimes(1);
  });
});
