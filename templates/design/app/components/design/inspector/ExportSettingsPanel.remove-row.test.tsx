// @vitest-environment happy-dom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { type ExportSettingsPanelProps } from "./ExportSettingsPanel";
import {
  ExportPanelHost,
  type ExportRowsApi,
} from "./ExportSettingsPanel.test-host";

(
  globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const ADD = "[data-test-add-export]";
const SETTINGS = '[aria-label^="Export settings "]';
const REMOVE = '[aria-label^="Remove export "]';

describe("ExportSettingsPanel rows", () => {
  let container: HTMLDivElement;
  let root: Root;
  const apiRef: { current: ExportRowsApi | null } = { current: null };

  beforeEach(() => {
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });

  async function render(props?: Partial<ExportSettingsPanelProps>) {
    await act(async () => {
      root.render(<ExportPanelHost apiRef={apiRef} {...props} />);
    });
  }
  const addRow = () =>
    act(async () => container.querySelector<HTMLButtonElement>(ADD)?.click());
  const removeButtons = () =>
    Array.from(container.querySelectorAll<HTMLButtonElement>(REMOVE));
  const exportButton = () =>
    Array.from(container.querySelectorAll<HTMLButtonElement>("button")).find(
      (button) => button.getAttribute("aria-label")?.startsWith("Export Hero"),
    );

  it("starts with no export target: no rows, no Export button, no preview", async () => {
    await render({ preview: <div data-test-preview /> });
    expect(container.querySelector(SETTINGS)).toBeNull();
    expect(removeButtons()).toHaveLength(0);
    expect(exportButton()).toBeUndefined();
    expect(container.querySelector("[data-test-preview]")).toBeNull();
  });

  it("adds a first row at 1x PNG, with the Export button and preview", async () => {
    const onExport = vi.fn();
    await render({ onExport, preview: <div data-test-preview /> });
    await addRow();
    expect(container.querySelectorAll(SETTINGS)).toHaveLength(1);
    expect(container.querySelector("[data-test-preview]")).not.toBeNull();
    await act(async () => exportButton()?.click());
    expect(onExport).toHaveBeenCalledWith([
      { scale: 1, format: "png", suffix: "" },
    ]);
  });

  it("names and enables a remove control on every row, including the only one", async () => {
    await render();
    await addRow();
    expect(
      removeButtons().map((button) => [
        button.getAttribute("aria-label"),
        button.disabled,
      ]),
    ).toEqual([["Remove export 1", false]]);
    await addRow();
    expect(
      removeButtons().map((button) => button.getAttribute("aria-label")),
    ).toEqual(["Remove export 1", "Remove export 2"]);
  });

  it("returns to the empty state when the last row is removed", async () => {
    const onEmptied = vi.fn();
    await render({ onEmptied });
    await addRow();
    await act(async () => removeButtons()[0]?.click());
    expect(onEmptied).toHaveBeenCalledTimes(1);
    expect(container.querySelector(SETTINGS)).toBeNull();
    expect(exportButton()).toBeUndefined();
  });

  it("disables the row controls while an export run is in flight", async () => {
    await render({ exporting: true });
    await addRow();
    expect(
      [
        ...removeButtons(),
        ...container.querySelectorAll<HTMLButtonElement>(SETTINGS),
      ].every((button) => button.disabled),
    ).toBe(true);
  });

  it("drops back to one row when an extra row is removed", async () => {
    await render();
    await addRow();
    await addRow();
    await act(async () => removeButtons()[1]?.click());
    expect(container.querySelectorAll(SETTINGS)).toHaveLength(1);
  });

  it("moves focus to the next row's remove control after a removal", async () => {
    await render();
    await addRow();
    await addRow();
    await addRow();
    await act(async () => removeButtons()[0]?.click());
    expect(document.activeElement).toBe(removeButtons()[0]);
  });

  it("names the selected layer, or the count for several, on the Export button", async () => {
    await render({ layerName: "Hero card" });
    await addRow();
    expect(
      container.querySelector('button[aria-label="Export Hero card"]'),
    ).not.toBeNull();
    await render({ layerName: "Hero", selectionCount: 2 });
    expect(
      container.querySelector('button[aria-label="Export 2 layers"]'),
    ).not.toBeNull();
    const long = "A very long layer name that cannot fit in the panel";
    await render({ layerName: long, selectionCount: 1 });
    expect(
      container.querySelector(`button[aria-label="Export ${long}"]`),
    ).not.toBeNull();
    await render({ layerName: "  ", selectionCount: 1 });
    expect(
      container.querySelector('button[aria-label="Export 1 layer"]'),
    ).not.toBeNull();
  });

  it("lets a custom scale be cleared and retyped from zero", async () => {
    const onExport = vi.fn();
    await render({ onExport });
    await addRow();
    const id = apiRef.current?.rows[0]?.id;
    if (id === undefined) throw new Error("no row");
    await act(async () =>
      apiRef.current?.patchRow(id, { scale: 1.5, customScale: true }),
    );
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
    await act(async () => exportButton()?.click());
    expect(onExport).toHaveBeenCalledWith([
      { scale: 0.5, format: "png", suffix: "" },
    ]);
  });
});
