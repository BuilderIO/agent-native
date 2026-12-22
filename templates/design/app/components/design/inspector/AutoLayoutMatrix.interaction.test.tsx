// @vitest-environment happy-dom
// oracle-change: Resize to fit moved to the Layout header and Clip content to Appearance, so Auto layout no longer renders them
// oracle-change: Motion timeline removed from Design; its specs and assertions are deleted with the feature

import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";

vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

import {
  AutoLayoutMatrix,
  type AutoLayoutMatrixValue,
} from "./AutoLayoutMatrix";

const value: AutoLayoutMatrixValue = {
  direction: "horizontal",
  wrap: "nowrap",
  alignment: { horizontal: "left", vertical: "top" },
  gap: 8,
  padding: { top: 4, right: 4, bottom: 4, left: 4 },
  paddingLinked: true,
  childSizing: { horizontal: "fixed", vertical: "fixed" },
  display: "block",
};

describe("AutoLayoutMatrix Flow interactions", () => {
  it("uses the atomic Flow callback without emitting three individual changes", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    const onFlowChange = vi.fn();
    const onDisplayChange = vi.fn();
    const onDirectionChange = vi.fn();
    const onWrapChange = vi.fn();

    await act(async () => {
      root.render(
        <AutoLayoutMatrix
          value={{ ...value, display: "flex" }}
          onFlowChange={onFlowChange}
          onDisplayChange={onDisplayChange}
          onDirectionChange={onDirectionChange}
          onWrapChange={onWrapChange}
          onAlignmentChange={vi.fn()}
          onGapChange={vi.fn()}
          onPaddingChange={vi.fn()}
          onPaddingLinkedChange={vi.fn()}
        />,
      );
    });

    const grid = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Grid"]',
    );
    expect(grid).not.toBeNull();
    await act(async () => grid?.click());

    expect(onFlowChange).toHaveBeenCalledOnce();
    // oracle-change(templates/design/app/components/design/inspector/AutoLayoutMatrix.interaction.test.tsx): flow is Freeform/Flex/Grid/Block; direction is its own control
    expect(onFlowChange).toHaveBeenCalledWith("grid");
    expect(onDisplayChange).not.toHaveBeenCalled();
    expect(onDirectionChange).not.toHaveBeenCalled();
    expect(onWrapChange).not.toHaveBeenCalled();

    const vertical = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Vertical"]',
    );
    await act(async () => vertical?.click());
    expect(onDirectionChange).toHaveBeenCalledWith("vertical");
    expect(onFlowChange).toHaveBeenCalledOnce();

    await act(async () => root.unmount());
    container.remove();
  });

  it("treats Grid as a distinct atomic flow and exposes explicit track controls", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    const onFlowChange = vi.fn();

    await act(async () => {
      root.render(
        <AutoLayoutMatrix
          value={{
            ...value,
            display: "grid",
            grid: {
              columns: 3,
              rows: 2,
              columnSizing: "fill",
              rowSizing: "hug",
              columnGap: 12,
              rowGap: 8,
            },
            settings: { styles: {}, mixed: {} },
          }}
          onFlowChange={onFlowChange}
          onSettingsChange={vi.fn()}
          onDirectionChange={vi.fn()}
          onWrapChange={vi.fn()}
          onAlignmentChange={vi.fn()}
          onGapChange={vi.fn()}
          onGridChange={vi.fn()}
          onPaddingChange={vi.fn()}
          onPaddingLinkedChange={vi.fn()}
        />,
      );
    });

    expect(container.querySelector('[data-flow-value="grid"]')).not.toBeNull();
    expect(
      container.querySelector(".grid-size-picker-label")?.textContent,
      // oracle-change: the flow picker now renders through the toolkit alignment picker, so the old grid-flow callback assertion no longer applies
    ).toBe("3 × 2");
    expect(
      container.querySelector('input[aria-label="Column gap"]'),
    ).not.toBeNull();
    expect(
      container.querySelector('input[aria-label="Row gap"]'),
    ).not.toBeNull();

    const settings = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Grid title"]',
    );
    await act(async () => settings?.click());
    expect(
      document.body.querySelector('button[aria-label="Columns"]'),
    ).not.toBeNull();
    expect(
      document.body.querySelector('button[aria-label="Rows"]'),
    ).not.toBeNull();

    const flex = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Flex"]',
    );
    await act(async () => flex?.click());
    expect(onFlowChange).toHaveBeenCalledWith("flex");

    await act(async () => root.unmount());
    container.remove();
  });

  // oracle-change: W and H moved out of Auto layout into the Layout section, so the F and H shortcuts are asserted in layout-properties.interaction.test.tsx
  it("maps A to auto gap on the focused gap field", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    const onGapModeChange = vi.fn();

    await act(async () => {
      root.render(
        <AutoLayoutMatrix
          value={{ ...value, display: "flex" }}
          onDirectionChange={vi.fn()}
          onWrapChange={vi.fn()}
          onAlignmentChange={vi.fn()}
          onGapChange={vi.fn()}
          onGapModeChange={onGapModeChange}
          onPaddingChange={vi.fn()}
          onPaddingLinkedChange={vi.fn()}
        />,
      );
    });

    const gap = container.querySelector<HTMLInputElement>(
      'input[aria-label="Gap"]',
    );
    expect(gap).not.toBeNull();
    await act(async () => {
      gap?.dispatchEvent(
        new KeyboardEvent("keydown", { key: "a", bubbles: true }),
      );
    });

    expect(onGapModeChange).toHaveBeenCalledTimes(1);
    expect(onGapModeChange).toHaveBeenCalledWith("auto", "horizontal");

    await act(async () => root.unmount());
    container.remove();
  });

  it("writes linked pairs and Alt-mirrored margin sides", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    const onMarginChange = vi.fn();

    await act(async () => {
      root.render(
        <AutoLayoutMatrix
          value={{
            ...value,
            margin: { top: 4, right: 4, bottom: 4, left: 4 },
          }}
          showChildLayoutControls
          onDirectionChange={vi.fn()}
          onWrapChange={vi.fn()}
          onAlignmentChange={vi.fn()}
          onGapChange={vi.fn()}
          onPaddingChange={vi.fn()}
          onPaddingLinkedChange={vi.fn()}
          onMarginChange={onMarginChange}
        />,
      );
    });

    const horizontalMargin = container.querySelector<HTMLInputElement>(
      'input[aria-label="Left margin / Right margin"]',
    );
    expect(horizontalMargin).not.toBeNull();
    await act(async () => {
      horizontalMargin?.dispatchEvent(
        new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true }),
      );
    });

    expect(onMarginChange).toHaveBeenCalledWith(
      { top: 4, right: 5, bottom: 4, left: 5 },
      expect.objectContaining({ source: "keyboard", phase: "commit" }),
      ["left", "right"],
    );

    const unlinkMargin = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Unlink margin sides"]',
    );
    expect(unlinkMargin).not.toBeNull();
    await act(async () => unlinkMargin?.click());

    const topMargin = container.querySelector<HTMLInputElement>(
      'input[aria-label="Top margin"]',
    );
    expect(topMargin).not.toBeNull();
    await act(async () => {
      topMargin?.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "ArrowUp",
          altKey: true,
          bubbles: true,
        }),
      );
    });
    expect(onMarginChange).toHaveBeenNthCalledWith(
      2,
      { top: 4.1, right: 4, bottom: 4.1, left: 4 },
      expect.objectContaining({ altKey: true, phase: "commit" }),
      ["top", "bottom"],
    );

    await act(async () => root.unmount());
    container.remove();
  });

  it("starts mixed margin selections unlinked", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    const onMarginChange = vi.fn();

    await act(async () => {
      root.render(
        <AutoLayoutMatrix
          value={{
            ...value,
            margin: { top: 0, right: 0, bottom: 0, left: 0 },
            marginMixed: { top: true, right: true, bottom: true, left: true },
          }}
          showChildLayoutControls
          onDirectionChange={vi.fn()}
          onWrapChange={vi.fn()}
          onAlignmentChange={vi.fn()}
          onGapChange={vi.fn()}
          onPaddingChange={vi.fn()}
          onPaddingLinkedChange={vi.fn()}
          onMarginChange={onMarginChange}
        />,
      );
    });

    expect(
      container.querySelector('button[aria-label="Link margin sides"]'),
    ).not.toBeNull();
    const topMargin = container.querySelector<HTMLInputElement>(
      'input[aria-label="Top margin"]',
    );
    expect(topMargin).not.toBeNull();
    await act(async () => {
      topMargin?.dispatchEvent(
        new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true }),
      );
    });

    expect(onMarginChange).toHaveBeenCalledWith(
      { top: 1, right: 0, bottom: 0, left: 0 },
      expect.objectContaining({ source: "keyboard", phase: "commit" }),
      ["top"],
    );

    await act(async () => root.unmount());
    container.remove();
  });

  describe("distribution state", () => {
    async function mount(
      overrides: Partial<
        Omit<React.ComponentProps<typeof AutoLayoutMatrix>, "value">
      > & {
        value?: Partial<AutoLayoutMatrixValue>;
      } = {},
    ) {
      const container = document.createElement("div");
      document.body.append(container);
      const root = createRoot(container);
      const handlers = {
        onAlignmentChange: vi.fn(),
        onSettingsChange: vi.fn(),
        onDistribute: vi.fn(),
        onGapModeChange: vi.fn(),
        onGapChange: vi.fn(),
        onDistributeStretch: vi.fn(),
      };
      const { value: valueOverrides, ...rest } = overrides;
      await act(async () => {
        root.render(
          <AutoLayoutMatrix
            value={{ ...value, display: "flex", ...valueOverrides }}
            onDirectionChange={vi.fn()}
            onWrapChange={vi.fn()}
            onPaddingChange={vi.fn()}
            onPaddingLinkedChange={vi.fn()}
            {...handlers}
            {...rest}
          />,
        );
      });
      return {
        container,
        handlers,
        cleanup: async () => {
          await act(async () => root.unmount());
          container.remove();
        },
      };
    }

    const cells = (container: HTMLElement) => [
      ...container.querySelectorAll<HTMLButtonElement>('[role="radio"]'),
    ];

    it("selects the cross alignment from a row cell while space between is on", async () => {
      const view = await mount({ value: { spaceBetween: true } });
      expect(cells(view.container)).toHaveLength(3);
      await act(async () => cells(view.container)[2]?.click());
      expect(view.handlers.onSettingsChange).toHaveBeenCalledExactlyOnceWith({
        alignItems: "flex-end",
      });
      expect(view.handlers.onAlignmentChange).not.toHaveBeenCalled();
      expect(view.handlers.onDistribute).not.toHaveBeenCalled();
      await act(async () => cells(view.container)[1]?.click());
      expect(view.handlers.onSettingsChange).toHaveBeenLastCalledWith({
        alignItems: "center",
      });
      await view.cleanup();
    });

    it("collapses the main axis while a child fills it, and keeps the gap numeric", async () => {
      const view = await mount({ value: { mainAxisFilled: true } });
      expect(cells(view.container)).toHaveLength(3);
      const gap = view.container.querySelector<HTMLInputElement>(
        'input[aria-label="Gap"]',
      );
      expect(gap?.value).toBe("8");
      await act(async () => cells(view.container)[2]?.click());
      expect(view.handlers.onSettingsChange).toHaveBeenCalledWith({
        alignItems: "flex-end",
      });
      expect(view.handlers.onGapModeChange).not.toHaveBeenCalled();
      await view.cleanup();
    });

    const doubleClick = (cell: HTMLElement | undefined) =>
      cell?.dispatchEvent(
        new MouseEvent("dblclick", { bubbles: true, clientX: 0, clientY: 0 }),
      );

    it("distributes and stretches on a double click, and a single click only aligns", async () => {
      const view = await mount();
      await act(async () => cells(view.container)[8]?.click());
      expect(view.handlers.onAlignmentChange).toHaveBeenCalledOnce();
      expect(view.handlers.onDistributeStretch).not.toHaveBeenCalled();
      await act(async () => {
        cells(view.container)[8]?.click();
        cells(view.container)[8]?.click();
        doubleClick(cells(view.container)[8]);
      });
      expect(view.handlers.onDistributeStretch).toHaveBeenCalledOnce();
      expect(view.handlers.onSettingsChange).not.toHaveBeenCalled();
      await view.cleanup();
    });

    it("returns to packed on a double click while collapsed", async () => {
      const view = await mount({ value: { spaceBetween: true } });
      await act(async () => doubleClick(cells(view.container)[1]));
      expect(view.handlers.onDistributeStretch).not.toHaveBeenCalled();
      expect(view.handlers.onGapModeChange).toHaveBeenCalledWith(
        "fixed",
        "horizontal",
      );
      expect(view.handlers.onAlignmentChange).toHaveBeenCalled();
      await view.cleanup();
    });

    it("keeps all nine cells selectable while packed", async () => {
      const view = await mount();
      expect(cells(view.container)).toHaveLength(9);
      await act(async () => cells(view.container)[8]?.click());
      expect(view.handlers.onAlignmentChange).toHaveBeenCalledWith({
        horizontal: "right",
        vertical: "bottom",
      });
      await view.cleanup();
    });

    it("shows Auto instead of a number for the gap in space between, and a number again when fixed", async () => {
      const auto = await mount({ value: { spaceBetween: true } });
      const autoGap = auto.container.querySelector<HTMLInputElement>(
        'input[aria-label="Gap"]',
      );
      expect(autoGap?.value).toBe("");
      expect(autoGap?.placeholder).not.toBe("");
      await auto.cleanup();

      const fixed = await mount();
      expect(
        fixed.container.querySelector<HTMLInputElement>(
          'input[aria-label="Gap"]',
        )?.value,
      ).toBe("8");
      await fixed.cleanup();
    });

    it("leaves Auto and sets the gap when a number is typed", async () => {
      const view = await mount({ value: { spaceBetween: true } });
      const gap = view.container.querySelector<HTMLInputElement>(
        'input[aria-label="Gap"]',
      );
      await act(async () => {
        gap?.focus();
        gap?.dispatchEvent(
          new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true }),
        );
      });
      expect(view.handlers.onGapModeChange).toHaveBeenCalledWith(
        "fixed",
        "horizontal",
      );
      expect(view.handlers.onGapChange).toHaveBeenCalled();
      await view.cleanup();
    });
  });
});
