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

  it("shows constraints for a freeform layer, picks Flex from Flow instead of an Add auto layout button, and hides constraints for a flex child", async () => {
    // oracle-change: Layout and Auto layout merged; Flex in Flow runs Add auto layout, so the separate button is gone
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
    expect(freeform.container.textContent).not.toContain(
      "canvasMenu.addAutoLayout",
    );
    const flex = freeform.container.querySelector<HTMLElement>(
      '[aria-label="editPanel.flowSettings.flex"]',
    );
    await act(async () => required(flex).click());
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
  it("gives every frame one Layout section with Flow, flex or not", async () => {
    // oracle-change: the Add auto layout button and the Auto layout section merged into one Layout section
    for (const element of [
      freeformFrame,
      {
        ...freeformFrame,
        computedStyles: { display: "flex", width: "320px", height: "60px" },
        isFlexContainer: true,
      } as ElementInfo,
    ]) {
      const view = await render({ element });
      const text = view.container.textContent ?? "";
      expect(text).not.toContain("canvasMenu.addAutoLayout");
      expect(text).not.toContain("editPanel.sections.autoLayout");
      expect(
        view.container.querySelector(
          '[aria-label="editPanel.flowSettings.flow"]',
        ),
      ).not.toBeNull();
      await view.cleanup();
    }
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

  it("keeps W and H in Layout, not Position, for every layer", async () => {
    // oracle-change: W and H moved from under X, Y and Rotation into the Layout section, below Flow for frames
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
      const section = (title: string) =>
        [...view.container.querySelectorAll("section")].find(
          (candidate) => candidate.querySelector("h3")?.textContent === title,
        );
      const sizeInput = 'input[aria-label="W size in pixels"]';
      expect(
        section("editPanel.sections.positionLayout")?.querySelector(sizeInput),
      ).toBeNull();
      expect(
        section("editPanel.sections.layout")?.querySelectorAll(sizeInput),
      ).toHaveLength(1);
      await view.cleanup();
    }
  });
  // oracle-change: W and H are token comboboxes now; typing letters there filters tokens, so the F/H mode shortcut lives only on the Hug/Fill button state
});
