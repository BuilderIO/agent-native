// @vitest-environment happy-dom
// oracle-change: Motion timeline removed from Design; its specs and assertions are deleted with the feature
// oracle-change: the Radix animation-off class assertion is deleted; the toolkit menu part owns its motion

import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";

const contextMenuMock = vi.hoisted(() => ({
  finalFocus: undefined as (() => boolean) | undefined,
}));

vi.mock("@/lib/utils", () => ({
  cn: (...values: unknown[]) => values.filter(Boolean).join(" "),
}));

vi.mock("@agent-native/toolkit/ui/base-ui/context-menu", () => {
  const Container = ({
    children,
    className,
  }: {
    children?: React.ReactNode;
    className?: string;
  }) => <div className={className}>{children}</div>;
  const Popup = ({
    children,
    className,
    finalFocus,
  }: {
    children?: React.ReactNode;
    className?: string;
    finalFocus?: () => boolean;
  }) => {
    contextMenuMock.finalFocus = finalFocus;
    return <div className={className}>{children}</div>;
  };
  const Item = ({
    children,
    className,
    disabled,
    trailing,
    onClick,
  }: {
    children?: React.ReactNode;
    className?: string;
    disabled?: boolean;
    trailing?: React.ReactNode;
    onClick?: (event: React.MouseEvent) => void;
  }) => (
    <button
      type="button"
      className={className}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
      {trailing}
    </button>
  );
  const SubmenuTrigger = ({
    children,
    className,
    onClick,
  }: {
    children?: React.ReactNode;
    className?: string;
    onClick?: (event: { nativeEvent: Event }) => void;
  }) => (
    <button className={className} onClick={onClick}>
      {children}
    </button>
  );
  const Trigger = ({
    children,
    render,
  }: {
    children?: React.ReactNode;
    render?: React.ReactElement<{ children?: React.ReactNode }>;
  }) => (render ? React.cloneElement(render, {}, children) : <>{children}</>);
  return {
    ContextMenu: Container,
    ContextMenuPopup: Popup,
    ContextMenuGroup: Container,
    ContextMenuItem: Item,
    ContextMenuGroupLabel: ({ children }: { children?: React.ReactNode }) => (
      <div>{children}</div>
    ),
    ContextMenuSeparator: () => <hr />,
    ContextMenuShortcut: Container,
    ContextMenuSubmenuRoot: Container,
    ContextMenuSubmenuPopup: Container,
    ContextMenuSubmenuTrigger: SubmenuTrigger,
    ContextMenuTrigger: Trigger,
  };
});

vi.mock("@agent-native/toolkit/ui/base-ui/tooltip", () => ({
  Tooltip: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  TooltipTrigger: ({
    children,
    render,
  }: {
    children?: React.ReactNode;
    render?: React.ReactElement<{ children?: React.ReactNode }>;
  }) => (render ? React.cloneElement(render, {}, children) : <>{children}</>),
  TooltipPopup: ({ children }: { children?: React.ReactNode }) => (
    <div role="tooltip">{children}</div>
  ),
}));

import {
  CanvasContextMenu,
  type CanvasContextMenuHandle,
  dispatchContextMenuAt,
} from "./CanvasContextMenu";

async function renderContextMenu(
  props: Omit<React.ComponentProps<typeof CanvasContextMenu>, "children">,
) {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  const render = (disabled = props.disabled) =>
    act(async () => {
      root.render(
        <CanvasContextMenu {...props} disabled={disabled ?? false}>
          <div>Canvas</div>
        </CanvasContextMenu>,
      );
    });
  await render();
  const findButton = (label: string) =>
    Array.from(container.querySelectorAll("button")).find((button) =>
      button.textContent?.toLowerCase().includes(label.toLowerCase()),
    );
  return {
    container,
    render,
    findButton,
    async cleanup() {
      await act(async () => root.unmount());
      container.remove();
    },
  };
}

describe("CanvasContextMenu imperative placement", () => {
  it("can disable and re-enable the menu without remounting the canvas", async () => {
    const view = await renderContextMenu({
      selectedCount: 1,
      onAction: vi.fn(),
    });
    try {
      expect(view.findButton("Copy")).toBeDefined();
      await view.render(true);
      expect(view.findButton("Copy")).toBeUndefined();
      await view.render(false);
      expect(view.findButton("Copy")).toBeDefined();
    } finally {
      await view.cleanup();
    }
  });

  it("exposes editing and ordering for a target and clears them over empty canvas", async () => {
    const ref = React.createRef<CanvasContextMenuHandle>();
    const onAction = vi.fn();
    const view = await renderContextMenu({
      ref,
      selectedCount: 1,
      hasClipboard: true,
      onAction,
    });
    const point = { clientX: 20, clientY: 80 };
    await act(async () => ref.current?.openAt(point));
    expect(view.findButton("Arrange")).toBeUndefined();
    for (const [label, action] of [
      ["Cut", "cut"],
      ["Paste", "paste"],
      ["Duplicate", "duplicate"],
      ["Bring forward", "bring-forward"],
      ["Delete", "delete"],
    ] as const) {
      await act(async () => view.findButton(label)?.click());
      expect(onAction).toHaveBeenLastCalledWith(
        action,
        expect.objectContaining({ selectedCount: 1 }),
      );
    }
    await act(async () => ref.current?.openAt({ ...point, emptyCanvas: true }));
    expect(view.findButton("Bring forward")).toBeUndefined();
    expect(view.findButton("Delete")).toBeUndefined();
    expect(view.findButton("Duplicate")).toBeUndefined();
    await view.cleanup();
  });

  it("dispatches the pointer location through the context menu trigger", () => {
    const target = document.createElement("div");
    const onContextMenu = vi.fn();
    target.addEventListener("contextmenu", onContextMenu);

    dispatchContextMenuAt(target, { clientX: 40, clientY: 580 });

    expect(onContextMenu).toHaveBeenCalledWith(
      expect.objectContaining({ clientX: 40, clientY: 580 }),
    );
  });
});

describe("CanvasContextMenu Copy as PNG", () => {
  it("routes the existing item to the dedicated PNG callback", async () => {
    const onCopy = vi.fn();
    const onCopyAsPng = vi.fn();
    const view = await renderContextMenu({
      selectedCount: 1,
      canCopy: true,
      canCopyAsPng: true,
      onCopy,
      onCopyAsPng,
    });

    const button = view.findButton("Copy as PNG");
    expect(button).toBeDefined();
    await act(async () => button?.click());

    expect(onCopyAsPng).toHaveBeenCalledTimes(1);
    expect(onCopyAsPng).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "copy-as-png",
        selectedCount: 1,
      }),
    );
    expect(onCopy).not.toHaveBeenCalled();
    await view.cleanup();
  });

  it("leaves Copy as PNG disabled when no real handler is wired", async () => {
    const view = await renderContextMenu({
      selectedCount: 1,
      canCopyAsPng: true,
    });

    const button = view.findButton("Copy as PNG");
    expect(button).toBeDefined();
    expect(button?.disabled).toBe(true);
    await view.cleanup();
  });
});

describe("CanvasContextMenu Select layer", () => {
  it("renders the ordered hit stack and selects the exact candidate", async () => {
    const onSelectLayer = vi.fn();
    const candidates = [
      {
        key: "front",
        label: "Front card",
        info: {
          tagName: "div",
          sourceId: "front",
          selector: '[data-agent-native-node-id="front"]',
          classes: [],
          computedStyles: {},
          boundingRect: { x: 0, y: 0, width: 100, height: 100 },
          isFlexChild: false,
          isFlexContainer: false,
        },
      },
      {
        key: "parent",
        label: "Parent frame",
        info: {
          tagName: "section",
          sourceId: "parent",
          selector: '[data-agent-native-node-id="parent"]',
          classes: [],
          computedStyles: {},
          boundingRect: { x: 0, y: 0, width: 200, height: 200 },
          isFlexChild: false,
          isFlexContainer: false,
        },
      },
    ];
    const view = await renderContextMenu({
      selectedCount: 1,
      layerCandidates: candidates,
      onSelectLayer,
    });

    expect(view.container.textContent).toContain("Select layer");
    const buttons = Array.from(view.container.querySelectorAll("button"));
    const front = buttons.find((button) =>
      button.textContent?.includes("Front card"),
    );
    const parent = buttons.find((button) =>
      button.textContent?.includes("Parent frame"),
    );
    expect(front).toBeDefined();
    expect(parent).toBeDefined();
    expect(buttons.indexOf(front!)).toBeLessThan(buttons.indexOf(parent!));

    await act(async () => parent?.click());
    expect(onSelectLayer).toHaveBeenCalledWith(candidates[1]);
    await view.cleanup();
  });

  it("hints the paint kind of a layer that sits behind the pointer", async () => {
    const onSelectLayer = vi.fn();
    const layerInfo = (tagName: string, sourceId: string) => ({
      tagName,
      sourceId,
      selector: `[data-agent-native-node-id="${sourceId}"]`,
      classes: [],
      computedStyles: {},
      boundingRect: { x: 0, y: 0, width: 600, height: 400 },
      isFlexChild: false,
      isFlexContainer: false,
    });
    const candidates = [
      { key: "hero", label: "Hero", info: layerInfo("div", "hero") },
      {
        key: "hero-canvas",
        label: "CANVAS",
        kind: "webgl" as const,
        info: layerInfo("canvas", "hero-canvas"),
      },
    ];
    const view = await renderContextMenu({
      selectedCount: 1,
      layerCandidates: candidates,
      onSelectLayer,
    });

    const canvas = view.findButton("Canvas · WebGL");
    expect(canvas?.textContent).toContain("CANVAS");
    expect(view.findButton("Hero")?.textContent).toBe("Hero");

    await act(async () => canvas?.click());
    expect(onSelectLayer).toHaveBeenCalledWith(candidates[1]);
    await view.cleanup();
  });
});

describe("CanvasContextMenu edit with agent", () => {
  it("sends the chosen preset for the selection", async () => {
    const onAgentPreset = vi.fn();
    const view = await renderContextMenu({
      selectedCount: 1,
      onAgentPreset,
    });

    await act(async () => view.findButton("Polish")?.click());
    expect(onAgentPreset).toHaveBeenCalledWith(
      "polish",
      expect.objectContaining({ action: "edit-with-agent", selectedCount: 1 }),
    );
    expect(contextMenuMock.finalFocus?.()).toBe(false);
    expect(contextMenuMock.finalFocus?.()).toBe(true);
    await view.cleanup();
  });

  it("lists every preset with its description", async () => {
    const view = await renderContextMenu({
      selectedCount: 1,
      onAgentPreset: vi.fn(),
    });

    for (const text of [
      "Inspiration",
      "Explore multiple variants",
      "Debug",
      "Generate states",
      "Make responsive",
      "Adapt to narrow widths",
    ]) {
      expect(view.container.textContent).toContain(text);
    }
    await view.cleanup();
  });

  it("disables presets when no preset handler is wired", async () => {
    const view = await renderContextMenu({
      selectedCount: 1,
    });

    expect(view.findButton("Polish")?.disabled).toBe(true);
    await view.cleanup();
  });

  it("opens the agent panel when the Edit with Agent row itself is clicked", async () => {
    const onExploreWithAgent = vi.fn();
    const view = await renderContextMenu({
      selectedCount: 1,
      onExploreWithAgent,
    });

    await act(async () => view.findButton("Edit with Agent")?.click());
    expect(onExploreWithAgent).toHaveBeenCalledTimes(1);
    await view.cleanup();
  });

  it("keeps the subtle menu hover instead of the selection highlight", async () => {
    const view = await renderContextMenu({
      selectedCount: 1,
      onAgentPreset: vi.fn(),
    });
    const submenuTrigger = view.findButton("Edit with Agent");
    expect(submenuTrigger).toBeDefined();
    expect(submenuTrigger?.className ?? "").not.toContain("--canvas-selection");
    expect(submenuTrigger?.className ?? "").not.toContain("focus:text-white");
    await view.cleanup();
  });
});

describe("CanvasContextMenu rename focus", () => {
  it("does not hand focus back to the canvas after Rename moves it to the layer input", async () => {
    const onRename = vi.fn();
    const view = await renderContextMenu({ selectedCount: 1, onRename });

    await act(async () => view.findButton("Rename")?.click());
    expect(onRename).toHaveBeenCalledTimes(1);
    expect(contextMenuMock.finalFocus?.()).toBe(false);
    expect(contextMenuMock.finalFocus?.()).toBe(true);
    await view.cleanup();
  });
});

describe("CanvasContextMenu multiple layers layout", () => {
  it("shows Group selection and Boolean operations instead of Rename and Create component", async () => {
    const onGroup = vi.fn();
    const onBooleanSubtract = vi.fn();
    const view = await renderContextMenu({
      selectedCount: 1,
      selectedLayerCount: 2,
      onGroup,
      onBooleanSubtract,
      onAction: vi.fn(),
    });
    const text = view.container.textContent ?? "";
    const order = [
      "Edit with Agent",
      "Copy link",
      "Cut",
      "CopyCtrl+C",
      "PasteCtrl+V",
      "Duplicate",
      "Paste to replace",
      "Copy/Paste as",
      "Group selection",
      "Frame selection",
      "Add auto layout",
      "Boolean operations",
      "Hide",
      "Lock",
      "Bring to front",
      "Bring forward",
      "Send backward",
      "Send to back",
      "Transform",
      "Delete",
    ].map((label) => text.indexOf(label));
    expect(order.every((index) => index >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(text).not.toContain("Rename");
    expect(text).not.toContain("Create component");

    await act(async () => view.findButton("Group selection")?.click());
    await act(async () => view.findButton("Subtract")?.click());
    expect(onGroup).toHaveBeenCalledTimes(1);
    expect(onBooleanSubtract).toHaveBeenCalledTimes(1);
    await view.cleanup();
  });

  it("leaves Group selection and Boolean operations off the single layer menu", async () => {
    const view = await renderContextMenu({
      selectedCount: 1,
      selectedLayerCount: 1,
      onGroup: vi.fn(),
      onBooleanSubtract: vi.fn(),
    });
    expect(view.container.textContent).not.toContain("Group selection");
    expect(view.container.textContent).not.toContain("Boolean operations");
    await view.cleanup();
  });
});

describe("CanvasContextMenu component instance layout", () => {
  it("replaces the creation actions with the instance actions", async () => {
    const view = await renderContextMenu({
      selectedCount: 1,
      selectedLayerCount: 1,
      isComponentInstance: true,
      onAction: vi.fn(),
    });
    const text = view.container.textContent ?? "";
    const order = [
      "Edit with Agent",
      "Copy link",
      "Cut",
      "CopyCtrl+C",
      "PasteCtrl+V",
      "Duplicate",
      "Paste to replace",
      "Go to main component",
      "Swap instance…",
      "Detach instance",
      "Frame selection",
      "Hide",
      "Lock",
      "Bring to front",
      "Bring forward",
      "Send backward",
      "Send to back",
      "Transform",
      "Delete",
    ].map((label) => text.indexOf(label));
    expect(order.every((index) => index >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    for (const removed of [
      "Copy/Paste as",
      "Rename",
      "Add auto layout",
      "Create component",
    ]) {
      expect(text).not.toContain(removed);
    }
    await view.cleanup();
  });
});

describe("CanvasContextMenu single layer layout", () => {
  it("places the four ordering actions and Transform before Delete", async () => {
    const view = await renderContextMenu({
      selectedCount: 1,
      onAction: vi.fn(),
    });
    const text = view.container.textContent ?? "";
    const order = [
      "Edit with Agent",
      "Copy link",
      "Cut",
      "CopyCtrl+C",
      "PasteCtrl+V",
      "Duplicate",
      "Paste to replace",
      "Copy/Paste as",
      "Rename",
      "Frame selection",
      "Add auto layout",
      "Create component",
      "Hide",
      "Lock",
      "Bring to front",
      "Bring forward",
      "Send backward",
      "Send to back",
      "Transform",
      "Delete",
    ].map((label) => text.indexOf(label));
    expect(order.every((index) => index >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    for (const removed of ["Paste here", "Copy as code"]) {
      expect(text).not.toContain(removed);
    }
    await view.cleanup();
  });

  it("lists the four Arrange commands in standard order and runs each one", async () => {
    const handlers = {
      onBringToFront: vi.fn(),
      onBringForward: vi.fn(),
      onSendBackward: vi.fn(),
      onSendToBack: vi.fn(),
    };
    const view = await renderContextMenu({
      selectedCount: 1,
      canReorder: true,
      ...handlers,
    });
    const text = view.container.textContent ?? "";
    const order = [
      "Bring to front",
      "Bring forward",
      "Send backward",
      "Send to back",
    ].map((label) => text.indexOf(label));
    expect(order.every((index) => index >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);

    for (const [label, handler] of [
      ["Bring forward", handlers.onBringForward],
      ["Send backward", handlers.onSendBackward],
    ] as const) {
      const button = view.findButton(label);
      expect(button?.disabled).toBe(false);
      await act(async () => button?.click());
      expect(handler).toHaveBeenCalledTimes(1);
    }
    await view.cleanup();
  });
});

describe("CanvasContextMenu rotation", () => {
  it("moves the visible rotation affordance into the context menu", async () => {
    const onRotateClockwise = vi.fn();
    const view = await renderContextMenu({
      selectedCount: 1,
      canRotateClockwise: true,
      onRotateClockwise,
    });

    const rotate = view.findButton("Rotate 90° clockwise");
    expect(rotate).toBeDefined();
    await act(async () => rotate?.click());
    expect(onRotateClockwise).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "rotate-clockwise",
        selectedCount: 1,
      }),
    );
    await view.cleanup();
  });
});

describe("CanvasContextMenu auto-layout suggestion", () => {
  it("progressively discloses the suggestion beside Add auto layout", async () => {
    const onAddAutoLayout = vi.fn();
    const onSuggestAutoLayout = vi.fn();
    const view = await renderContextMenu({
      selectedCount: 1,
      canAddAutoLayout: true,
      canSuggestAutoLayout: true,
      onAddAutoLayout,
      onSuggestAutoLayout,
    });
    const add = view.findButton("Add auto layout");
    const suggest = view.findButton("Suggest auto layout");
    expect(add).toBeDefined();
    expect(suggest).toBeDefined();
    const buttons = Array.from(view.container.querySelectorAll("button"));
    expect(buttons.indexOf(suggest!)).toBe(buttons.indexOf(add!) + 1);
    await act(async () => suggest?.click());
    expect(onSuggestAutoLayout).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "suggest-auto-layout",
        selectedCount: 1,
      }),
    );
    await view.cleanup();
  });

  it("renders no suggestion command when the caller has no eligible container", async () => {
    const view = await renderContextMenu({
      selectedCount: 1,
      canAddAutoLayout: true,
      onAddAutoLayout: vi.fn(),
    });
    expect(view.findButton("Suggest auto layout")).toBeUndefined();
    await view.cleanup();
  });
});

describe("CanvasContextMenu instance cluster (Go to main / Swap / Detach)", () => {
  it("renders nothing for a non-instance selection (backward compatible default)", async () => {
    const view = await renderContextMenu({
      selectedCount: 1,
      canCreateComponent: true,
    });

    expect(view.findButton("Go to main component")).toBeUndefined();
    expect(view.findButton("Swap instance…")).toBeUndefined();
    expect(view.findButton("Detach instance")).toBeUndefined();
    await view.cleanup();
  });

  it("renders and wires all three items when isComponentInstance is true", async () => {
    const onGoToMainComponent = vi.fn();
    const onSwapInstance = vi.fn();
    const onDetachInstance = vi.fn();
    const view = await renderContextMenu({
      selectedCount: 1,
      isComponentInstance: true,
      onGoToMainComponent,
      onSwapInstance,
      onDetachInstance,
    });

    const detachButton = view.findButton("Detach instance");
    expect(detachButton).toBeDefined();
    expect(detachButton?.disabled).toBe(false);
    await act(async () => detachButton?.click());
    expect(onDetachInstance).toHaveBeenCalledTimes(1);
    expect(onDetachInstance).toHaveBeenCalledWith(
      expect.objectContaining({ action: "detach-instance", selectedCount: 1 }),
    );

    const swapButton = view.findButton("Swap instance…");
    await act(async () => swapButton?.click());
    expect(onSwapInstance).toHaveBeenCalledTimes(1);

    const mainButton = view.findButton("Go to main component");
    await act(async () => mainButton?.click());
    expect(onGoToMainComponent).toHaveBeenCalledTimes(1);

    await view.cleanup();
  });

  it("disables items whose capability flag is explicitly false", async () => {
    const onDetachInstance = vi.fn();
    const view = await renderContextMenu({
      selectedCount: 1,
      isComponentInstance: true,
      canDetachInstance: false,
      onDetachInstance,
    });

    const detachButton = view.findButton("Detach instance");
    expect(detachButton?.disabled).toBe(true);
    await view.cleanup();
  });
});

describe("CanvasContextMenu shortcut hints", () => {
  it("spells shortcut hints in the viewer's own modifier words", async () => {
    const view = await renderContextMenu({
      selectedCount: 1,
      onBringToFront: vi.fn(),
      onSendToBack: vi.fn(),
      onFrameSelection: vi.fn(),
    });

    expect(view.findButton("Frame selection")?.textContent).toContain(
      "Ctrl+Alt+G",
    );
    expect(view.findButton("Cut")?.textContent).toBe("CutCtrl+X");
    expect(view.findButton("Duplicate")?.textContent).toBe("DuplicateCtrl+D");
    expect(view.findButton("Bring forward")?.textContent).toBe(
      "Bring forwardCtrl+]",
    );
    expect(view.findButton("Send backward")?.textContent).toBe(
      "Send backwardCtrl+[",
    );
    expect(view.container.textContent).not.toContain("⌘");
    expect(view.container.textContent).not.toContain("⇧");

    await view.cleanup();
  });
});

describe("CanvasContextMenu empty canvas", () => {
  const canvasChild = (view: { container: HTMLElement }) =>
    Array.from(view.container.querySelectorAll("div")).find(
      (el) => el.textContent === "Canvas" && el.children.length === 0,
    )!;
  async function rightClick(target: Element) {
    await act(async () => {
      target.dispatchEvent(
        new MouseEvent("contextmenu", { bubbles: true, cancelable: true }),
      );
    });
  }

  it("shows the empty canvas menu even though the open screen counts as selected", async () => {
    const onExploreWithAgent = vi.fn();
    const view = await renderContextMenu({
      selectedCount: 1,
      onExploreWithAgent,
      onCopyLink: vi.fn(),
      onToggleUi: vi.fn(),
      onToggleComments: vi.fn(),
    });
    await rightClick(canvasChild(view));

    expect(view.findButton("Explore with Agent")?.disabled).toBe(false);
    expect(view.findButton("Copy link")).toBeUndefined();
    expect(view.findButton("Hide UI")).toBeDefined();
    expect(view.findButton("Bring to front")).toBeUndefined();

    view.findButton("Explore with Agent")?.click();
    expect(onExploreWithAgent).toHaveBeenCalledTimes(1);
    await view.cleanup();
  });

  it("keeps the selection menu when the right-click lands on a screen", async () => {
    const view = await renderContextMenu({ selectedCount: 1 });
    const screen = document.createElement("div");
    screen.setAttribute("data-frame-shell", "");
    canvasChild(view).append(screen);
    await rightClick(screen);

    expect(view.findButton("Bring to front")).toBeDefined();
    expect(view.findButton("Explore with Agent")).toBeUndefined();
    await view.cleanup();
  });
});

describe("CanvasContextMenu send to", () => {
  it("sends to an agent or copies the prompt", async () => {
    const onSendTo = vi.fn();
    const view = await renderContextMenu({ selectedCount: 1, onSendTo });

    await act(async () => view.findButton("Claude Code")?.click());
    await act(async () => view.findButton("Copy agent prompt")?.click());
    expect(onSendTo.mock.calls).toEqual([["claude-code"], ["prompt"]]);
    await view.cleanup();
  });

  it("hides Send to when no handler is wired", async () => {
    const view = await renderContextMenu({ selectedCount: 1 });

    expect(view.container.textContent).not.toContain("Copy agent prompt");
    await view.cleanup();
  });
});

describe("CanvasContextMenu Arrange availability", () => {
  const arrangeLabels = [
    "Bring to front",
    "Bring forward",
    "Send backward",
    "Send to back",
  ];

  it("explains why every disabled Arrange item cannot run", async () => {
    const view = await renderContextMenu({
      selectedCount: 1,
      selectedLayerCount: 1,
      canReorder: false,
      onBringToFront: vi.fn(),
      onBringForward: vi.fn(),
      onSendBackward: vi.fn(),
      onSendToBack: vi.fn(),
    });

    for (const label of arrangeLabels) {
      expect(view.findButton(label)?.disabled).toBe(true);
    }
    const tooltips = view.container.querySelectorAll('[role="tooltip"]');
    expect(tooltips).toHaveLength(arrangeLabels.length);
    for (const tooltip of tooltips) {
      expect(tooltip.textContent).toBe(
        "Select a layer in an editable design to reorder it",
      );
    }
    await view.cleanup();
  });

  it("shows no reason and runs the action when Arrange is available", async () => {
    const onBringToFront = vi.fn();
    const view = await renderContextMenu({
      selectedCount: 1,
      selectedLayerCount: 1,
      canReorder: true,
      onBringToFront,
      onBringForward: vi.fn(),
      onSendBackward: vi.fn(),
      onSendToBack: vi.fn(),
    });

    expect(view.container.querySelectorAll('[role="tooltip"]')).toHaveLength(0);
    await act(async () => view.findButton("Bring to front")?.click());
    expect(onBringToFront).toHaveBeenCalledTimes(1);
    await view.cleanup();
  });
});
