// @vitest-environment happy-dom
// oracle-change(templates/design/app/components/design/edit-panel/position-layout-properties.interaction.test.tsx): renamed with its component, now LayoutSection, with the same assertions
// oracle-change: Motion timeline removed from Design; its specs and assertions are deleted with the feature

import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));

import type { ElementInfo } from "../types";
import { LayoutSection } from "./layout-section";

function required<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) {
    throw new Error("expected a value");
  }
  return value;
}

describe("LayoutSection X/Y on in-flow layers", () => {
  function flowChild(
    overrides: { [K in keyof ElementInfo]?: ElementInfo[K] | undefined } = {},
  ): ElementInfo {
    return {
      tagName: "div",
      classes: [],
      computedStyles: { display: "block", position: "static" },
      boundingRect: { x: 40, y: 142, width: 120, height: 40 },
      parentBoundingRect: { x: 0, y: 0, width: 400, height: 600 },
      isFlexChild: false,
      isFlexContainer: false,
      parentDisplay: "block",
      sourceId: "flow-child",
      ...overrides,
    } as ElementInfo;
  }

  async function renderPosition(element: ElementInfo) {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    const onStyleChange = vi.fn();
    const onStylesChange = vi.fn();
    await act(async () => {
      root.render(
        <LayoutSection
          element={element}
          selectionCount={1}
          onStyleChange={onStyleChange}
          onStylesChange={onStylesChange}
        />,
      );
    });
    const input = (axis: "X" | "Y") =>
      required(
        container.querySelector<HTMLInputElement>(
          `input[aria-label="${axis}-position"]`,
        ),
      );
    const type = async (axis: "X" | "Y", text: string) => {
      const field = input(axis);
      await act(async () => {
        field.focus();
        required(
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")
            ?.set,
        ).call(field, text);
        field.dispatchEvent(new Event("input", { bubbles: true }));
        field.dispatchEvent(
          new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
        );
      });
    };
    const cleanup = async () => {
      await act(async () => root.unmount());
      container.remove();
    };
    return { input, type, onStyleChange, onStylesChange, cleanup };
  }

  it("moves a block-flow child to the typed Y with a relative offset, leaving it in flow", async () => {
    const view = await renderPosition(flowChild());
    expect(view.input("Y").value).toBe("142");
    await view.type("Y", "150");
    expect(view.onStylesChange).toHaveBeenCalledTimes(1);
    const [patch] = required(view.onStylesChange.mock.calls[0]);
    expect(patch).toEqual({ position: "relative", top: "8px" });
    await view.cleanup();
  });

  it("offsets an already-relative child from its current inset", async () => {
    const view = await renderPosition(
      flowChild({
        computedStyles: {
          display: "block",
          position: "relative",
          left: "10px",
          top: "0px",
        },
        boundingRect: { x: 50, y: 142, width: 120, height: 40 },
      }),
    );
    await view.type("X", "80");
    const [patch] = required(view.onStylesChange.mock.calls[0]);
    expect(patch).toEqual({ left: "40px" });
    await view.cleanup();
  });

  it("keeps X/Y read-only when a relative offset would re-anchor absolute children", async () => {
    const view = await renderPosition(
      flowChild({
        childElementCount: 1,
        childLayouts: {
          complete: true,
          looseText: false,
          children: [
            {
              tagName: "div",
              position: "absolute",
              rect: { x: 0, y: 0, width: 10, height: 10 },
            },
          ],
        } as ElementInfo["childLayouts"],
      }),
    );
    expect(view.input("Y").disabled).toBe(true);
    await view.cleanup();
  });

  it("shows X/Y read-only for an in-flow auto layout child", async () => {
    const view = await renderPosition(
      flowChild({
        isFlexChild: true,
        parentDisplay: "flex",
        parentLayout: { display: "flex", flexDirection: "row" },
      }),
    );
    expect(view.input("X").disabled).toBe(true);
    expect(view.input("Y").disabled).toBe(true);
    expect(view.input("Y").value).toBe("142");
    await view.cleanup();
  });

  it("keeps X/Y editable for an absolute child of an auto layout parent", async () => {
    const view = await renderPosition(
      flowChild({
        isFlexChild: true,
        parentDisplay: "flex",
        computedStyles: {
          display: "block",
          position: "absolute",
          left: "40px",
          top: "142px",
        },
      }),
    );
    expect(view.input("Y").disabled).toBe(false);
    await view.type("Y", "150");
    const [patch] = required(view.onStylesChange.mock.calls[0]);
    expect(patch).toEqual({ top: "150px" });
    await view.cleanup();
  });
});

describe("LayoutSection header actions and rows", () => {
  const freeformFrame = {
    tagName: "div",
    classes: [],
    primitiveKind: "frame",
    computedStyles: { display: "block", width: "320px", height: "60px" },
    boundingRect: { x: 0, y: 0, width: 320, height: 60 },
    parentBoundingRect: { x: 0, y: 0, width: 800, height: 600 },
    isFlexChild: false,
    isFlexContainer: false,
    sourceId: "frame-1",
  } as ElementInfo;

  async function render(
    props: Partial<React.ComponentProps<typeof LayoutSection>> = {},
  ) {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    const handlers = {
      onStyleChange: vi.fn(),
      onStylesChange: vi.fn(),
      onAddAutoLayout: vi.fn(),
      onTidyUp: vi.fn(),
      onDistributeSelection: vi.fn(),
    };
    await act(async () => {
      root.render(
        <LayoutSection
          element={freeformFrame}
          selectionCount={1}
          {...handlers}
          {...props}
        />,
      );
    });
    const button = (label: string) =>
      container.querySelector<HTMLButtonElement>(
        `button[aria-label="${label}"]`,
      );
    const cleanup = async () => {
      await act(async () => root.unmount());
      container.remove();
    };
    return { container, button, handlers, cleanup };
  }

  it("shows Tidy up only for a multi-selection the editor can tidy", async () => {
    const hidden = await render({ selectionCount: 2 });
    expect(hidden.button("designEditor.keyboardShortcuts.commands.tidy")).toBe(
      null,
    );
    await hidden.cleanup();

    const single = await render({ tidyUpAvailable: true });
    expect(single.button("designEditor.keyboardShortcuts.commands.tidy")).toBe(
      null,
    );
    await single.cleanup();

    const shown = await render({ selectionCount: 2, tidyUpAvailable: true });
    const tidy = shown.button("designEditor.keyboardShortcuts.commands.tidy");
    expect(tidy).not.toBeNull();
    await act(async () => required(tidy).click());
    expect(shown.handlers.onTidyUp).toHaveBeenCalledOnce();
    await shown.cleanup();
  });

  it("hides the absolute toggle for a freeform layer and shows it for an auto layout child", async () => {
    const freeform = await render({ onToggleAbsolutePosition: vi.fn() });
    expect(freeform.button("editPanel.labels.absolutePosition")).toBeNull();
    await freeform.cleanup();

    const onToggleAbsolutePosition = vi.fn();
    const flowChild = await render({
      element: {
        ...freeformFrame,
        isFlexChild: true,
        parentDisplay: "flex",
        parentLayout: { display: "flex", flexDirection: "row" },
      },
      onToggleAbsolutePosition,
    });
    const toggle = required(
      flowChild.button("editPanel.labels.absolutePosition"),
    );
    expect(toggle.getAttribute("aria-pressed")).toBe("false");
    await act(async () => toggle.click());
    expect(onToggleAbsolutePosition).toHaveBeenCalledWith(true);
    await flowChild.cleanup();
  });

  it("turns an absolute auto layout child back into flow", async () => {
    const onToggleAbsolutePosition = vi.fn();
    const view = await render({
      element: {
        ...freeformFrame,
        isFlexChild: true,
        parentDisplay: "flex",
        parentLayout: { display: "flex", flexDirection: "row" },
        computedStyles: {
          ...freeformFrame.computedStyles,
          position: "absolute",
        },
      },
      onToggleAbsolutePosition,
    });
    const toggle = required(view.button("editPanel.labels.absolutePosition"));
    expect(toggle.getAttribute("aria-pressed")).toBe("true");
    await act(async () => toggle.click());
    expect(onToggleAbsolutePosition).toHaveBeenCalledWith(false);
    await view.cleanup();
  });

  it("offers Distribute as a header menu: hidden for one layer, disabled for two, working from three", async () => {
    const one = await render({ onAlignSelection: vi.fn() });
    expect(one.button("editPanel.labels.distribute")).toBeNull();
    await one.cleanup();

    const two = await render({ selectionCount: 2, onAlignSelection: vi.fn() });
    expect(two.button("editPanel.labels.distribute")?.disabled).toBe(true);
    await two.cleanup();

    const three = await render({
      selectionCount: 3,
      onAlignSelection: vi.fn(),
    });
    const trigger = required(three.button("editPanel.labels.distribute"));
    expect(trigger.disabled).toBe(false);
    await act(async () => trigger.click());
    const item = [...document.body.querySelectorAll('[role="menuitem"]')].find(
      (candidate) =>
        candidate.textContent.includes(
          "designEditor.keyboardShortcuts.commands.distributeVertical",
        ),
    );
    const shortcuts = [...document.body.querySelectorAll(".menu-shortcut")].map(
      (node) => node.textContent,
    );
    expect(shortcuts.length).toBeGreaterThan(0);
    expect(shortcuts[0]).toMatch(/H/i);
    await act(async () =>
      required(item).dispatchEvent(new MouseEvent("click", { bubbles: true })),
    );
    expect(three.handlers.onDistributeSelection).toHaveBeenCalledWith(
      "vertical",
    );
    await three.cleanup();
  });

  it("shows constraints for a freeform layer and Add auto layout, and neither Resize nor constraints for a flex child", async () => {
    // oracle-change: constraints belong to absolutely positioned layers, so the freeform layer is absolute
    const freeform = await render({
      element: {
        ...freeformFrame,
        computedStyles: {
          ...freeformFrame.computedStyles,
          position: "absolute",
        },
      } as ElementInfo,
    });
    expect(
      freeform.container.querySelector('[role="group"].constraint-controls'),
    ).not.toBeNull();
    const add = freeform.button("canvasMenu.addAutoLayout");
    expect(add).toBeNull();
    expect(freeform.container.textContent).toContain(
      "canvasMenu.addAutoLayout",
    );
    const addButton = [...freeform.container.querySelectorAll("button")].find(
      (candidate) => candidate.textContent.includes("canvasMenu.addAutoLayout"),
    );
    await act(async () => required(addButton).click());
    expect(freeform.handlers.onAddAutoLayout).toHaveBeenCalledOnce();
    await freeform.cleanup();

    const child = await render({
      element: {
        ...freeformFrame,
        primitiveKind: "text",
        isFlexChild: true,
        parentDisplay: "flex",
        parentLayout: { display: "flex", flexDirection: "row" },
      } as ElementInfo,
    });
    expect(
      child.container.querySelector('[role="group"].constraint-controls'),
    ).toBeNull();
    await child.cleanup();
  });

  it("shows Add auto layout or the Auto layout section for a frame, never both", async () => {
    const plain = await render();
    expect(plain.container.textContent).toContain("canvasMenu.addAutoLayout");
    expect(plain.container.textContent).not.toContain(
      "editPanel.sections.autoLayout",
    );
    await plain.cleanup();

    const flex = await render({
      element: {
        ...freeformFrame,
        computedStyles: { display: "flex", width: "320px", height: "60px" },
        isFlexContainer: true,
      } as ElementInfo,
    });
    expect(flex.container.textContent).not.toContain(
      "canvasMenu.addAutoLayout",
    );
    expect(flex.container.textContent).toContain(
      "editPanel.sections.autoLayout",
    );
    await flex.cleanup();
  });

  it("hides constraints for a top-level frame and for an in-flow flex child, and shows them for an absolute one", async () => {
    const constraintGroup = (view: { container: HTMLElement }) =>
      view.container.querySelector('[role="group"].constraint-controls');
    const topLevel = await render({
      element: { ...freeformFrame, parentIsDocumentRoot: true } as ElementInfo,
    });
    expect(constraintGroup(topLevel)).toBeNull();
    await topLevel.cleanup();

    const flexChild = {
      ...freeformFrame,
      primitiveKind: "text",
      isFlexChild: true,
      parentDisplay: "flex",
      parentLayout: { display: "flex", flexDirection: "row" },
    } as ElementInfo;
    const inFlow = await render({ element: flexChild });
    expect(constraintGroup(inFlow)).toBeNull();
    await inFlow.cleanup();

    const placed = await render({
      element: {
        ...flexChild,
        computedStyles: { ...flexChild.computedStyles, position: "absolute" },
      } as ElementInfo,
    });
    expect(constraintGroup(placed)).not.toBeNull();
    await placed.cleanup();
  });

  it("keeps W and H directly under X, Y and Rotation for every layer", async () => {
    const flexFrame = {
      ...freeformFrame,
      computedStyles: { display: "flex", width: "320px", height: "60px" },
      isFlexContainer: true,
    } as ElementInfo;
    const flexChild = {
      ...freeformFrame,
      primitiveKind: "text",
      isFlexChild: true,
      parentDisplay: "flex",
      parentLayout: { display: "flex", flexDirection: "row" },
    } as ElementInfo;
    const absoluteChild = {
      ...flexChild,
      computedStyles: {
        ...freeformFrame.computedStyles,
        position: "absolute",
      },
    } as ElementInfo;
    const text = { ...freeformFrame, primitiveKind: "text" } as ElementInfo;
    const group = { ...freeformFrame, isGroup: true } as ElementInfo;
    for (const element of [
      freeformFrame,
      flexFrame,
      flexChild,
      absoluteChild,
      text,
      group,
    ]) {
      const view = await render({ element });
      const rows = [
        ...(view.container.querySelector(".inspector-content")?.children ?? []),
      ];
      const sizeRow = rows.findIndex((row) =>
        row.querySelector('input[aria-label="W size in pixels"]'),
      );
      expect(sizeRow).toBe(2);
      expect(
        rows[sizeRow - 1]?.querySelectorAll("input").length,
      ).toBeGreaterThan(0);
      expect(
        view.container.querySelectorAll('input[aria-label="W size in pixels"]'),
      ).toHaveLength(1);
      await view.cleanup();
    }
  });

  it("maps F to Fill on the focused width mode", async () => {
    const view = await render({
      element: {
        ...freeformFrame,
        parentDisplay: "flex",
        isFlexChild: true,
        parentLayout: { display: "flex", flexDirection: "row" },
      } as ElementInfo,
    });
    const width = view.container.querySelector<HTMLElement>(
      'button[aria-label^="W sizing mode"]',
    );
    const height = view.container.querySelector<HTMLElement>(
      'button[aria-label^="H sizing mode"]',
    );
    expect(width).not.toBeNull();
    expect(height).not.toBeNull();
    await act(async () => {
      width?.dispatchEvent(
        new KeyboardEvent("keydown", { key: "f", bubbles: true }),
      );
    });
    const calls =
      view.handlers.onStylesChange.mock.calls.length +
      view.handlers.onStyleChange.mock.calls.length;
    expect(calls).toBeGreaterThan(0);
    await view.cleanup();
  });
});
