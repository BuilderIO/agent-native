// @vitest-environment happy-dom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { TooltipProvider } from "@/components/ui/tooltip";

import { ExportSettingsPanel } from "./ExportSettingsPanel";

(
  globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const REMOVE = '[aria-label="Remove export"]';
const ADD = '[aria-label="Add export"]';

describe("ExportSettingsPanel remove-row affordance", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });

  async function render(props?: { exporting?: boolean }) {
    await act(async () => {
      root.render(
        <TooltipProvider>
          <ExportSettingsPanel
            value={{ scale: 1, format: "png", suffix: "" }}
            onChange={vi.fn()}
            onExport={vi.fn()}
            exporting={props?.exporting}
          />
        </TooltipProvider>,
      );
    });
  }

  it("renders no remove control while a single export row is the only row", () => {
    return render().then(() => {
      expect(container.querySelector(REMOVE)).toBeNull();
    });
  });

  it("reveals a remove control for every row once a second export exists", async () => {
    await render();
    const add = container.querySelector<HTMLButtonElement>(ADD);
    expect(add).not.toBeNull();
    await act(async () => add!.click());
    expect(container.querySelectorAll(REMOVE)).toHaveLength(2);
  });

  it("keeps the remove control hoverable while an export run is in flight", async () => {
    await render();
    await act(async () =>
      container.querySelector<HTMLButtonElement>(ADD)!.click(),
    );
    await render({ exporting: true });
    const remove = container.querySelector<HTMLButtonElement>(REMOVE);
    expect(remove).not.toBeNull();
    expect(remove!.disabled).toBe(true);
    const wrapper = remove!.parentElement;
    expect(wrapper?.tagName).toBe("SPAN");
    expect(wrapper?.className).not.toContain("pointer-events-none");
  });

  it("drops back to no remove control when the extra row is removed", async () => {
    await render();
    await act(async () =>
      container.querySelector<HTMLButtonElement>(ADD)!.click(),
    );
    expect(container.querySelectorAll(REMOVE)).toHaveLength(2);
    await act(async () =>
      container.querySelector<HTMLButtonElement>(REMOVE)!.click(),
    );
    expect(container.querySelector(REMOVE)).toBeNull();
  });
});

describe("ExportSettingsPanel custom scale", () => {
  it("lets the field be cleared and retyped from zero", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    const onExport = vi.fn();
    await act(async () => {
      root.render(
        <TooltipProvider>
          <ExportSettingsPanel
            value={{ scale: 1.5, format: "png", suffix: "" }}
            onChange={vi.fn()}
            onExport={onExport}
          />
        </TooltipProvider>,
      );
    });
    const input = container.querySelector<HTMLInputElement>(
      'input[type="number"]',
    );
    const valueProperty = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    );
    if (!input || !valueProperty?.set) throw new Error("no custom scale input");
    const setValue = valueProperty.set;
    const type = (text: string) =>
      act(async () => {
        setValue.call(input, text);
        input.dispatchEvent(new Event("input", { bubbles: true }));
      });

    await type("");
    expect(input.value).toBe("");
    await type("0");
    expect(input.value).toBe("0");
    await type("0.5");
    const exportButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === "Export",
    );
    await act(async () => exportButton?.click());
    expect(onExport).toHaveBeenCalledWith([
      { scale: 0.5, format: "png", suffix: "" },
    ]);

    await act(async () => root.unmount());
    container.remove();
  });
});
