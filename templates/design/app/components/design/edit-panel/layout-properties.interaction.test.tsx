// @vitest-environment happy-dom
// oracle-change: Motion timeline removed from Design; its specs and assertions are deleted with the feature

import { act, cloneElement, type ReactElement, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";

// oracle-change(templates/design/app/components/design/edit-panel/layout-properties.interaction.test.tsx): the flow controls read their labels from the English flowSettings catalog; every other key stays its own label
vi.mock("@agent-native/core/client/i18n", async () => {
  const { default: en } = await import("../../../i18n/en-US");
  const flowSettings = en.editPanel.flowSettings as Record<string, string>;
  return {
    useT: () => (key: string) =>
      key.startsWith("editPanel.flowSettings.")
        ? (flowSettings[key.slice("editPanel.flowSettings.".length)] ?? key)
        : key,
  };
});

vi.mock("@agent-native/toolkit/ui/base-ui/tooltip", () => ({
  Tooltip: ({ children }: { children?: ReactNode }) => children,
  TooltipTrigger: ({
    render,
    children,
  }: {
    render?: ReactElement;
    children?: ReactNode;
  }) => (render ? cloneElement(render, undefined, children) : children),
  TooltipPopup: ({ children }: { children?: ReactNode }) => (
    <span data-tooltip>{children}</span>
  ),
  TooltipProvider: ({ children }: { children?: ReactNode }) => children,
}));

import type { ElementInfo } from "../types";
import { isContainerElement } from "./element-classification";
import { LayoutGuideProperties } from "./layout-guide-properties";
import { LayoutContextProperties } from "./layout-properties";
import { LayoutSection } from "./layout-section";

function InspectorLayout(
  props: React.ComponentProps<typeof LayoutContextProperties>,
) {
  return isContainerElement(props.element) ? (
    <LayoutContextProperties {...props} />
  ) : (
    <LayoutSection {...props} selectionCount={1} />
  );
}

describe("LayoutContextProperties interactions", () => {
  it.each([
    {
      layout: "grid",
      display: "grid",
      direction: "row",
      rowGap: "Mixed",
      gap: "Mixed",
      label: "Column gap",
      shown: "26",
      property: "columnGap",
      updated: "27px",
    },
    {
      layout: "horizontal flex",
      display: "flex",
      direction: "row",
      rowGap: "14px",
      gap: "14px 26px",
      label: "Gap",
      shown: "26",
      property: "columnGap",
      updated: "27px",
    },
    {
      layout: "vertical flex",
      display: "flex",
      direction: "column",
      rowGap: "14px",
      gap: "14px 26px",
      label: "Gap",
      shown: "14",
      property: "rowGap",
      updated: "15px",
    },
  ])("only updates the edited gap in $layout", async (scenario) => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    const onStyleChange = vi.fn();
    const element = {
      tagName: "div",
      classes: [],
      computedStyles: {
        display: scenario.display,
        flexDirection: scenario.direction,
        gap: scenario.gap,
        rowGap: scenario.rowGap,
        columnGap: "26px",
        width: "100px",
        height: "80px",
      },
      boundingRect: { x: 0, y: 0, width: 100, height: 80 },
      isFlexChild: false,
      isFlexContainer: scenario.display === "flex",
      isGridContainer: scenario.display === "grid",
      childElementCount: 2,
      sourceId: "gap-frame",
    } as ElementInfo;

    try {
      await act(async () => {
        root.render(
          <LayoutContextProperties
            element={element}
            onStyleChange={onStyleChange}
          />,
        );
      });
      const input = container.querySelector<HTMLInputElement>(
        `input[aria-label="${scenario.label}"]`,
      );
      if (!input) throw new Error(`Missing ${scenario.label} field`);
      expect(input.value).toBe(scenario.shown);
      await act(async () => {
        input.focus();
        input.dispatchEvent(
          new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true }),
        );
      });
      expect(onStyleChange).toHaveBeenCalledExactlyOnceWith(
        scenario.property,
        scenario.updated,
        expect.objectContaining({ phase: "commit" }),
      );
    } finally {
      await act(async () => root.unmount());
      container.remove();
    }
  });

  it("Resize to fit lands the frame and the children it freezes as one layout edit", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    const onStylesChange = vi.fn();
    const onApplyLayoutFlow = vi.fn().mockReturnValue("applied");
    const element = {
      tagName: "div",
      classes: [],
      primitiveKind: "frame",
      computedStyles: {
        display: "flex",
        flexDirection: "row",
        width: "320px",
        height: "60px",
      },
      authoredSizeStyles: { width: "320px", height: "60px" },
      boundingRect: { x: 0, y: 0, width: 320, height: 60 },
      isFlexChild: false,
      isFlexContainer: true,
      childElementCount: 1,
      childLayouts: {
        complete: true,
        looseText: false,
        children: [
          {
            nodeId: "grow",
            tagName: "div",
            position: "static",
            display: "block",
            flexGrow: "1",
            alignSelf: "auto",
            justifySelf: "auto",
            float: "none",
            width: "auto",
            height: "20px",
            rect: { x: 0, y: 0, width: 320, height: 20 },
          },
        ],
      },
      sourceId: "row",
    } as ElementInfo;

    await act(async () => {
      root.render(
        <LayoutSection
          selectionCount={1}
          element={element}
          onStyleChange={vi.fn()}
          onStylesChange={onStylesChange}
          onApplyLayoutFlow={onApplyLayoutFlow}
        />,
      );
    });

    const resize = container.querySelector<HTMLButtonElement>(
      'button[aria-label="editPanel.labels.resizeToFit"]',
    );
    expect(resize).not.toBeNull();
    await act(async () => resize?.click());

    expect(onStylesChange).not.toHaveBeenCalled();
    expect(onApplyLayoutFlow).toHaveBeenCalledTimes(1);
    const [nodeId, containerStyles, patches] = onApplyLayoutFlow.mock.calls[0]!;
    expect(nodeId).toBe("row");
    expect(containerStyles).toEqual({});
    expect(Object.fromEntries(patches)).toEqual({
      row: { width: "fit-content", height: "fit-content" },
      grow: {
        width: "320px",
        flexGrow: "0",
        flexShrink: "0",
        flexBasis: "auto",
      },
    });

    await act(async () => root.unmount());
    container.remove();
  });

  it("re-clicking Grid on an existing grid invokes no command at all, preserving authored custom tracks untouched", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    const onStyleChange = vi.fn();
    const onStylesChange = vi.fn();
    const onApplyLayoutFlow = vi.fn().mockReturnValue("applied");
    const customColumns = "96px 1fr minmax(80px, 2fr)";
    const customRows = "repeat(2, max-content)";
    const element = {
      tagName: "div",
      classes: [],
      computedStyles: {
        display: "grid",
        gridTemplateColumns: "96px 180px 180px",
        gridTemplateRows: "24px 24px",
        gridAutoFlow: "row",
        columnGap: "12px",
        rowGap: "8px",
        width: "480px",
        height: "100px",
      },
      inlineStyles: {
        gridTemplateColumns: customColumns,
        gridTemplateRows: customRows,
        gridAutoFlow: "row",
      },
      boundingRect: { x: 0, y: 0, width: 480, height: 100 },
      isFlexChild: false,
      isFlexContainer: false,
      isGridContainer: true,
      childElementCount: 4,
      sourceId: "grid-1",
    } as ElementInfo;

    await act(async () => {
      root.render(
        <LayoutContextProperties
          element={element}
          onStyleChange={onStyleChange}
          onStylesChange={onStylesChange}
          onApplyLayoutFlow={onApplyLayoutFlow}
        />,
      );
    });

    const gridButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Grid"]',
    );
    expect(gridButton?.getAttribute("aria-pressed")).toBe("true");
    await act(async () => gridButton?.click());
    expect(onApplyLayoutFlow).not.toHaveBeenCalled();
    expect(onStylesChange).not.toHaveBeenCalled();
    expect(onStyleChange).not.toHaveBeenCalled();

    await act(async () => root.unmount());
    container.remove();
  });

  it("disables the grid size picker for an unknown-sizing axis, enables it once inline-authored", async () => {
    const renderGrid = async (inlineStyles: Record<string, string>) => {
      const container = document.createElement("div");
      document.body.append(container);
      const root = createRoot(container);
      const element = {
        tagName: "div",
        classes: [],
        computedStyles: {
          display: "grid",
          gridTemplateColumns: "80px 80px",
          gridTemplateRows: "40px",
          columnGap: "0px",
          rowGap: "0px",
          width: "160px",
          height: "40px",
        },
        inlineStyles,
        boundingRect: { x: 0, y: 0, width: 160, height: 40 },
        isFlexChild: false,
        isFlexContainer: false,
        isGridContainer: true,
        childElementCount: 2,
        sourceId: "grid-2",
      } as ElementInfo;

      await act(async () => {
        root.render(
          <LayoutContextProperties element={element} onStyleChange={vi.fn()} />,
        );
      });

      const disabled = container.querySelector<HTMLButtonElement>(
        "button.grid-size-picker",
      )?.disabled;

      await act(async () => root.unmount());
      container.remove();
      return disabled;
    };

    expect(await renderGrid({})).toBe(true);
    // oracle-change(templates/design/app/components/design/edit-panel/layout-properties.interaction.test.tsx): the size picker sets columns and rows together, so it needs both axes authored
    expect(
      await renderGrid({
        gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
        gridTemplateRows: "repeat(1, max-content)",
      }),
    ).toBe(false);
  });

  it("disables the grid size picker for a known non-uniform inline template", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    const element = {
      tagName: "div",
      classes: [],
      computedStyles: {
        display: "grid",
        gridTemplateColumns: "96px 180px 180px",
        gridTemplateRows: "24px",
        columnGap: "0px",
        rowGap: "0px",
        width: "480px",
        height: "40px",
      },
      inlineStyles: {
        gridTemplateColumns: "96px 1fr minmax(0, 200px)",
      },
      boundingRect: { x: 0, y: 0, width: 480, height: 40 },
      isFlexChild: false,
      isFlexContainer: false,
      isGridContainer: true,
      childElementCount: 3,
      sourceId: "grid-custom",
    } as ElementInfo;

    await act(async () => {
      root.render(
        <LayoutContextProperties element={element} onStyleChange={vi.fn()} />,
      );
    });

    const settingsButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Grid settings"]',
    );
    await act(async () => settingsButton?.click());

    // oracle-change: the Columns count field moved into the grid size picker; the settings popover keeps the Columns sizing select
    expect(
      container.querySelector<HTMLButtonElement>("button.grid-size-picker")
        ?.disabled,
    ).toBe(true);
    const columnSizingButton = document.querySelector<HTMLButtonElement>(
      'button[aria-label="Columns"]',
    );
    expect(columnSizingButton?.disabled).toBe(false);

    await act(async () => root.unmount());
    container.remove();
  });

  it("disables the grid size picker and Columns sizing for a mixed multi-selection axis", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    const element = {
      tagName: "div",
      classes: [],
      computedStyles: {
        display: "grid",
        gridTemplateColumns: "80px 80px",
        gridTemplateRows: "repeat(2, max-content)",
        columnGap: "0px",
        rowGap: "0px",
        width: "160px",
        height: "80px",
      },
      inlineStyles: {
        gridTemplateColumns: "Mixed",
        gridTemplateRows: "repeat(2, max-content)",
      },
      boundingRect: { x: 0, y: 0, width: 160, height: 80 },
      isFlexChild: false,
      isFlexContainer: false,
      isGridContainer: true,
      childElementCount: 2,
      sourceId: "grid-mixed",
    } as ElementInfo;

    await act(async () => {
      root.render(
        <LayoutContextProperties element={element} onStyleChange={vi.fn()} />,
      );
    });

    const sizePicker = container.querySelector<HTMLButtonElement>(
      "button.grid-size-picker",
    );
    expect(sizePicker).not.toBeNull();
    expect(sizePicker?.disabled).toBe(true);

    const settingsButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Grid settings"]',
    );
    await act(async () => settingsButton?.click());

    const columnSizingButton = document.querySelector<HTMLButtonElement>(
      'button[aria-label="Columns"]',
    );
    expect(columnSizingButton?.disabled).toBe(true);

    await act(async () => root.unmount());
    container.remove();
  });

  it("resolves flow to grid, not mixed, when every element is a grid even if unrelated computed properties differ", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    const element = {
      tagName: "div",
      classes: [],
      computedStyles: {
        display: "grid",
        flexDirection: "Mixed",
        flexWrap: "Mixed",
        gridTemplateColumns: "Mixed",
        gridTemplateRows: "Mixed",
        columnGap: "0px",
        rowGap: "0px",
        width: "160px",
        height: "80px",
      },
      inlineStyles: {
        gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
        gridTemplateRows: "repeat(1, max-content)",
      },
      boundingRect: { x: 0, y: 0, width: 160, height: 80 },
      isFlexChild: false,
      isFlexContainer: false,
      isGridContainer: true,
      childElementCount: 4,
      sourceId: "merged-grid",
    } as ElementInfo;

    await act(async () => {
      root.render(
        <LayoutContextProperties element={element} onStyleChange={vi.fn()} />,
      );
    });

    const flowRow = container.querySelector("[data-flow-value]");
    expect(flowRow?.getAttribute("data-flow-value")).toBe("grid");
    expect(container.textContent).not.toContain("Mixed");

    const settingsButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Grid settings"]',
    );
    expect(settingsButton).not.toBeNull();
    await act(async () => settingsButton?.click());
    expect(
      document.querySelector<HTMLButtonElement>('button[aria-label="Columns"]')
        ?.disabled,
    ).toBe(false);
    expect(
      container.querySelector(".grid-size-picker-label")?.textContent,
    ).toContain("2");

    await act(async () => root.unmount());
    container.remove();
  });

  it("still reports flow as mixed for a genuine flex/grid multi-selection", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    const element = {
      tagName: "div",
      classes: [],
      computedStyles: {
        display: "Mixed",
        flexDirection: "row",
        flexWrap: "nowrap",
        width: "160px",
        height: "80px",
      },
      inlineStyles: {},
      boundingRect: { x: 0, y: 0, width: 160, height: 80 },
      isFlexChild: false,
      isFlexContainer: false,
      childElementCount: 2,
      sourceId: "merged-flex-grid",
    } as ElementInfo;

    await act(async () => {
      root.render(
        <LayoutContextProperties element={element} onStyleChange={vi.fn()} />,
      );
    });

    const flowRow = container.querySelector("[data-flow-value]");
    expect(flowRow?.getAttribute("data-flow-value")).toBe("mixed");
    expect(
      container.querySelector('button[aria-label="Grid settings"]'),
    ).toBeNull();

    await act(async () => root.unmount());
    container.remove();
  });

  it("reflows children through the layout-flow command before writing styles", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    const onStylesChange = vi.fn();
    const onApplyLayoutFlow = vi.fn().mockReturnValue("applied");
    const element = {
      tagName: "div",
      classes: [],
      computedStyles: {
        display: "block",
        width: "480px",
        height: "300px",
      },
      inlineStyles: {},
      boundingRect: { x: 0, y: 0, width: 480, height: 300 },
      isFlexChild: false,
      isFlexContainer: false,
      isGridContainer: false,
      childElementCount: 4,
      sourceId: "frame-1",
    } as ElementInfo;

    await act(async () => {
      root.render(
        <LayoutContextProperties
          element={element}
          onStyleChange={vi.fn()}
          onStylesChange={onStylesChange}
          onApplyLayoutFlow={onApplyLayoutFlow}
        />,
      );
    });

    const gridButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Grid"]',
    );
    await act(async () => gridButton?.click());
    expect(onApplyLayoutFlow).toHaveBeenCalledWith("frame-1", {
      display: "grid",
      gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
      gridTemplateRows: "repeat(1, max-content)",
      gridAutoFlow: "row",
    });
    expect(onStylesChange).not.toHaveBeenCalled();

    onApplyLayoutFlow.mockReturnValue("failed");
    await act(async () => gridButton?.click());
    expect(onStylesChange).not.toHaveBeenCalled();

    onApplyLayoutFlow.mockReturnValue("unsupported");
    await act(async () => gridButton?.click());
    expect(onStylesChange).toHaveBeenCalledOnce();

    await act(async () => root.unmount());
    container.remove();
  });

  it("links asymmetric padding without mutating or averaging authored values", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    const onStyleChange = vi.fn();
    const onStylesChange = vi.fn();
    const element = {
      tagName: "div",
      classes: [],
      computedStyles: {
        display: "flex",
        flexDirection: "row",
        flexWrap: "nowrap",
        width: "200px",
        height: "100px",
        paddingTop: "4px",
        paddingRight: "8px",
        paddingBottom: "12px",
        paddingLeft: "16px",
      },
      boundingRect: { x: 0, y: 0, width: 200, height: 100 },
      isFlexChild: false,
      isFlexContainer: true,
      childElementCount: 1,
      sourceId: "frame-1",
    } as ElementInfo;

    await act(async () => {
      root.render(
        <LayoutContextProperties
          element={element}
          onStyleChange={onStyleChange}
          onStylesChange={onStylesChange}
        />,
      );
    });

    const linkButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Link padding"]',
    );
    expect(linkButton).not.toBeNull();
    await act(async () => linkButton?.click());

    expect(onStyleChange).not.toHaveBeenCalled();
    expect(onStylesChange).not.toHaveBeenCalled();
    expect(
      container.querySelector('button[aria-label="Unlink padding"]'),
    ).not.toBeNull();

    await act(async () => root.unmount());
    container.remove();
  });

  it("emits an edit for the selected mixed padding side", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    const onStylesChange = vi.fn();
    const element = {
      tagName: "div",
      classes: [],
      computedStyles: {
        display: "flex",
        flexDirection: "row",
        flexWrap: "nowrap",
        width: "200px",
        height: "100px",
        paddingTop: "Mixed",
        paddingRight: "Mixed",
        paddingBottom: "Mixed",
        paddingLeft: "Mixed",
      },
      boundingRect: { x: 0, y: 0, width: 200, height: 100 },
      isFlexChild: false,
      isFlexContainer: true,
      childElementCount: 1,
      sourceId: "frame-mixed-padding",
    } as ElementInfo;

    await act(async () => {
      root.render(
        <LayoutContextProperties
          element={element}
          onStyleChange={vi.fn()}
          onStylesChange={onStylesChange}
        />,
      );
    });

    const topPadding = container.querySelector<HTMLInputElement>(
      'input[aria-label="Top"]',
    );
    expect(topPadding).not.toBeNull();
    await act(async () => {
      topPadding?.dispatchEvent(
        new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true }),
      );
    });

    expect(onStylesChange).toHaveBeenCalledOnce();
    expect(onStylesChange).toHaveBeenCalledWith(
      { paddingTop: "1px" },
      expect.objectContaining({
        source: "keyboard",
        phase: "commit",
        relativeDelta: 1,
        relativeDeltaProperties: ["paddingTop"],
      }),
    );

    await act(async () => root.unmount());
    container.remove();
  });

  it.each(["container", "leaf"] as const)(
    "only writes the edited margin side for a %s",
    async (kind) => {
      const container = document.createElement("div");
      document.body.append(container);
      const root = createRoot(container);
      const onStyleChange = vi.fn();
      const onStylesChange = vi.fn();
      const isContainer = kind === "container";
      const element = {
        tagName: isContainer ? "div" : "span",
        primitiveKind: isContainer ? undefined : "text",
        classes: [],
        computedStyles: {
          display: isContainer ? "flex" : "inline",
          flexDirection: "row",
          flexWrap: "nowrap",
          width: "120px",
          height: "80px",
          marginTop: "auto",
          marginRight: "12px",
          marginBottom: "Mixed",
          marginLeft: "8px",
        },
        boundingRect: { x: 0, y: 0, width: 120, height: 80 },
        isFlexChild: false,
        isFlexContainer: isContainer,
        isGridContainer: false,
        childElementCount: isContainer ? 1 : 0,
        sourceId: `${kind}-1`,
      } as ElementInfo;

      await act(async () => {
        root.render(
          <LayoutSection
            element={element}
            onStyleChange={onStyleChange}
            onStylesChange={onStylesChange}
            selectionCount={1}
          />,
        );
      });

      const marginFields = container.querySelectorAll(
        'input[aria-label="editPanel.labels.marginLeft"]',
      );
      expect(marginFields).toHaveLength(1);
      const leftMargin = container.querySelector<HTMLInputElement>(
        'input[aria-label="editPanel.labels.marginLeft"]',
      );
      expect(leftMargin).not.toBeNull();
      await act(async () => {
        leftMargin?.dispatchEvent(
          new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true }),
        );
      });

      expect(onStylesChange).toHaveBeenCalledOnce();
      expect(onStylesChange).toHaveBeenCalledWith(
        { marginLeft: "9px" },
        expect.objectContaining({
          source: "keyboard",
          phase: "commit",
        }),
      );
      expect(onStyleChange).not.toHaveBeenCalled();

      await act(async () => root.unmount());
      container.remove();
    },
  );

  it("preserves the relative delta for both sides of a linked mixed margin edit", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    const onStylesChange = vi.fn();
    const element = {
      tagName: "span",
      primitiveKind: "text",
      classes: [],
      computedStyles: {
        display: "inline",
        width: "120px",
        height: "80px",
        marginTop: "4px",
        marginRight: "Mixed",
        marginBottom: "4px",
        marginLeft: "Mixed",
      },
      boundingRect: { x: 0, y: 0, width: 120, height: 80 },
      isFlexChild: false,
      isFlexContainer: false,
      isGridContainer: false,
      childElementCount: 0,
      sourceId: "leaf-mixed-margin",
    } as ElementInfo;

    await act(async () => {
      root.render(
        <InspectorLayout
          element={element}
          onStyleChange={vi.fn()}
          onStylesChange={onStylesChange}
        />,
      );
    });

    const linkButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label="editPanel.labels.linkMarginSides"]',
    );
    expect(linkButton).not.toBeNull();
    await act(async () => linkButton?.click());

    const horizontalMargin = container.querySelector<HTMLInputElement>(
      'input[aria-label="editPanel.labels.marginLeft / editPanel.labels.marginRight"]',
    );
    expect(horizontalMargin).not.toBeNull();
    await act(async () => {
      horizontalMargin?.dispatchEvent(
        new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true }),
      );
    });

    expect(onStylesChange).toHaveBeenCalledOnce();
    expect(onStylesChange).toHaveBeenCalledWith(
      { marginLeft: "1px", marginRight: "1px" },
      expect.objectContaining({
        source: "keyboard",
        phase: "commit",
        relativeDelta: 1,
        relativeDeltaProperties: ["marginLeft", "marginRight"],
      }),
    );

    await act(async () => root.unmount());
    container.remove();
  });

  it("shows a stylesheet-authored auto margin instead of its resolved pixel value", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    const element = {
      tagName: "span",
      primitiveKind: "text",
      classes: [],
      computedStyles: {
        display: "inline",
        width: "120px",
        height: "80px",
        marginLeft: "auto",
      },
      boundingRect: { x: 0, y: 0, width: 120, height: 80 },
      isFlexChild: false,
      isFlexContainer: false,
      isGridContainer: false,
      childElementCount: 0,
      sourceId: "leaf-auto-margin",
    } as ElementInfo;

    await act(async () => {
      root.render(
        <InspectorLayout element={element} onStyleChange={vi.fn()} />,
      );
    });

    expect(
      container.querySelector<HTMLInputElement>(
        'input[aria-label="editPanel.labels.marginLeft"]',
      )?.value,
    ).toBe("auto");

    await act(async () => root.unmount());
    container.remove();
  });

  it("keeps W/H sizing primary and reveals flex CSS fields in a popover", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    const element = {
      tagName: "span",
      primitiveKind: "text",
      textContent: "Text",
      classes: [],
      computedStyles: {
        display: "inline",
        width: "120px",
        height: "80px",
        flexGrow: "2",
        flexShrink: "1",
        flexBasis: "auto",
        order: "0",
      },
      inlineStyles: { width: "120px", height: "80px" },
      boundingRect: { x: 0, y: 0, width: 120, height: 80 },
      isFlexChild: true,
      isFlexContainer: false,
      isGridContainer: false,
      childElementCount: 0,
      sourceId: "text-child",
    } as ElementInfo;

    await act(async () => {
      root.render(
        <InspectorLayout element={element} onStyleChange={vi.fn()} />,
      );
    });

    // oracle-change: Position now comes first, so find the Layout section by its title
    const section = [
      ...container.querySelectorAll(
        "section.design-property-inspector-section",
      ),
    ].find(
      (candidate) =>
        candidate.querySelector(".inspector-section-header h3")?.textContent ===
        "editPanel.sections.layout",
    );
    const heading = section?.querySelector(".inspector-section-header h3");
    expect(heading?.textContent).toBe("editPanel.sections.layout");
    expect(heading?.closest("button")).toBeNull();
    // oracle-change: ENG-14616 drops the visible Width/Height labels; the W and H fields keep their names.
    expect(section?.textContent).not.toContain("editPanel.labels.width");
    // oracle-change: ENG-14616 drops the visible Width/Height labels; the W and H fields keep their names.
    expect(section?.textContent).not.toContain("editPanel.labels.height");
    expect(section?.textContent).not.toContain("editPanel.labels.flexGrow");
    // oracle-change: ENG-14616 makes a fixed W/H an editable token combobox, so the field is an input named "W size in pixels" instead of a sizing-mode button.
    expect(section?.querySelector('[aria-label^="W "]')).not.toBeNull();
    // oracle-change: ENG-14616 makes a fixed W/H an editable token combobox, so the field is an input named "H size in pixels" instead of a sizing-mode button.
    expect(section?.querySelector('[aria-label^="H "]')).not.toBeNull();

    const advanced = container.querySelector<HTMLButtonElement>(
      'button[aria-label="editPanel.layoutContext.flexChild"]',
    );
    expect(advanced).not.toBeNull();
    await act(async () => advanced?.click());
    expect(document.body.textContent).toContain("editPanel.labels.flexGrow");
    expect(document.body.textContent).toContain("editPanel.labels.flexShrink");
    expect(document.body.textContent).toContain("editPanel.labels.flexBasis");
    expect(document.body.textContent).toContain("editPanel.labels.order");
    expect(document.body.textContent).toContain("editPanel.labels.alignSelf");

    await act(async () => root.unmount());
    container.remove();
  });

  it("keeps the empty Layout guide section add-only", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    const element = {
      tagName: "div",
      classes: [],
      computedStyles: { display: "block" },
      inlineStyles: {},
      boundingRect: { x: 0, y: 0, width: 300, height: 200 },
      isFlexChild: false,
      isFlexContainer: true,
      isGridContainer: false,
      childElementCount: 0,
      sourceId: "empty-frame",
    } as ElementInfo;

    await act(async () => {
      root.render(
        <LayoutGuideProperties element={element} onStylesChange={vi.fn()} />,
      );
    });

    const section = container.querySelector(
      "section.design-property-inspector-section",
    );
    const heading = section?.querySelector(".inspector-section-header h3");
    expect(heading?.textContent).toBe("editPanel.labels.layoutGuide");
    expect(heading?.closest("button")).toBeNull();
    expect(section?.textContent).not.toContain("No layout guides");
    expect(
      section?.querySelector(
        'button[aria-label="editPanel.labels.addLayoutGuide"]',
      ),
    ).not.toBeNull();
    expect(section?.querySelector(".inspector-content")).toBeNull();

    await act(async () => root.unmount());
    container.remove();
  });

  it.each([
    { direction: "row", cross: "height" },
    { direction: "column", cross: "width" },
  ])(
    "distributes and stretches a $direction flow on a double click",
    async ({ direction, cross }) => {
      const container = document.createElement("div");
      document.body.append(container);
      const root = createRoot(container);
      const onApplyLayoutFlow = vi.fn().mockReturnValue("applied");
      const child = (nodeId: string, position: string) => ({
        nodeId,
        tagName: "div",
        position,
        display: "block",
        flexGrow: "0",
        alignSelf: "auto",
        justifySelf: "auto",
        float: "none",
        rect: { x: 0, y: 0, width: 10, height: 10 },
      });
      const element = {
        tagName: "div",
        classes: [],
        computedStyles: {
          display: "flex",
          flexDirection: direction,
          width: "200px",
          height: "100px",
        },
        boundingRect: { x: 0, y: 0, width: 200, height: 100 },
        isFlexChild: false,
        isFlexContainer: true,
        childElementCount: 3,
        childLayouts: {
          complete: true,
          looseText: false,
          children: [
            child("a", "static"),
            child("b", "static"),
            child("c", "absolute"),
          ],
        },
        sourceId: "row",
      } as ElementInfo;

      await act(async () => {
        root.render(
          <LayoutContextProperties
            element={element}
            onStyleChange={vi.fn()}
            onApplyLayoutFlow={onApplyLayoutFlow}
          />,
        );
      });
      const cell = container.querySelector<HTMLElement>(
        '[role="radio"][aria-label="middle left"]',
      );
      await act(async () => {
        cell?.dispatchEvent(
          new MouseEvent("dblclick", { bubbles: true, clientX: 0, clientY: 0 }),
        );
      });
      expect(onApplyLayoutFlow).toHaveBeenCalledExactlyOnceWith(
        "row",
        { justifyContent: "space-between", alignItems: "stretch" },
        new Map([
          ["a", { alignSelf: "stretch", [cross]: "auto" }],
          ["b", { alignSelf: "stretch", [cross]: "auto" }],
        ]),
      );

      await act(async () => root.unmount());
      container.remove();
    },
  );
});
