// @vitest-environment happy-dom

/**
 * A layer row's reorder handle sits in its own leading cell, outside the field
 * pill, so the pill is the same width and starts at the same edge as every
 * other inspector control; the freed width lets a Display P3 or OKLCH reading
 * show whole.
 */

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@agent-native/core/client/hooks", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/client/hooks")>()),
  useActionQuery: () => ({ data: undefined, error: null, isLoading: false }),
}));

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));

vi.mock("@agent-native/core/client/uploads", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@agent-native/core/client/uploads")
  >()),
  useFileUploadStatus: () => ({ isSuccess: false }),
}));

vi.mock("./field-primitives", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./field-primitives")>();
  return {
    ...actual,
    FieldTrailer: () => null,
  };
});

import { must } from "@/lib/design-tool-paste/test-support";

import type { ElementInfo } from "../types";
import { FillProperties } from "./fill-properties";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const STORED_OKLCH = "oklch(70.8312% 0.157349 153.2147)";

function layeredElement(...layers: string[]): ElementInfo {
  return {
    tagName: "div",
    classes: [],
    computedStyles: {
      backgroundColor: "rgba(0, 0, 0, 0)",
      backgroundImage: layers.join(", "),
      backgroundSize: "",
      backgroundRepeat: "",
      backgroundPosition: "",
    },
    boundingRect: { x: 0, y: 0, width: 0, height: 0 },
    isFlexChild: false,
    isFlexContainer: false,
    childElementCount: 0,
  } as ElementInfo;
}

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

function renderLayers(...layers: string[]) {
  act(() =>
    root.render(
      <FillProperties
        element={layeredElement(...layers)}
        onStyleChange={vi.fn()}
        onStylesChange={vi.fn()}
      />,
    ),
  );
  const rows = Array.from(
    container.querySelectorAll<HTMLElement>("[data-fill-layer-row]"),
  );
  return rows.map((row) => ({
    row,
    reading: must(
      row.querySelector<HTMLInputElement>('input[aria-label="Color"]'),
    ),
    handle: row.querySelector<HTMLElement>(
      '[aria-label="editPanel.labels.reorderLayer"]',
    )!,
    trigger: row.querySelector<HTMLButtonElement>(
      'button[aria-haspopup="dialog"]',
    )!,
  }));
}

function renderLayer(...layers: string[]) {
  return must(renderLayers(...layers)[0]);
}

describe("FillProperties layer row", () => {
  it("keeps the reorder handle in its own cell, outside the field pill", () => {
    const { row, handle, trigger } = renderLayer(
      "linear-gradient(#ff0000 0 0)",
      "linear-gradient(#0000ff 0 0)",
    );

    expect(handle).not.toBeNull();
    expect(trigger).not.toBeNull();
    expect(trigger.contains(handle)).toBe(false);
    expect(handle.closest("button")).toBeNull();
    // Handle first, then the field: the row's grid gives the handle the
    // gutter column and the field the content column.
    expect(row.children[0]!.contains(handle)).toBe(true);
    expect(row.children[1]!.contains(trigger)).toBe(true);
    expect(row.children[0]!.contains(trigger)).toBe(false);
    // The pill keeps its own padding only; it no longer makes room for the handle.
    expect(trigger.closest(".input")).not.toBeNull();
  });

  // oracle-change: the Fill field is an Input with a swatch button, so the chevron and the button title are gone and the reading is the input value
  it("reads OKLCH whole, with the stored color in a title and no chevron", () => {
    const rows = renderLayers(
      `linear-gradient(${STORED_OKLCH} 0 0)`,
      "linear-gradient(#ff0000 0 0)",
    );
    const oklchRow = must(rows[0]);
    const hexRow = must(rows[1]);

    expect(oklchRow.reading.value).toBe("OKLCH 70.8 0.157 153.2");
    expect(oklchRow.reading.title).toBe(STORED_OKLCH);

    expect(hexRow.reading.value).toBe("FF0000");
    expect(hexRow.reading.title).toBe("");
  });

  it("leaves Display P3 as three decimals and also without a chevron", () => {
    const { reading } = renderLayer(
      "linear-gradient(color(display-p3 0.123456 0.5 0.987654) 0 0)",
    );

    expect(reading.value).toBe("P3 0.123 0.5 0.988");
    expect(reading.title).toBe("color(display-p3 0.123456 0.5 0.987654)");
  });

  it("shows the opacity of a translucent OKLCH layer after the numbers", () => {
    const { row, reading } = renderLayer(
      "linear-gradient(oklch(70.8312% 0.157349 153.2147 / 0.4) 0 0)",
    );

    expect(reading.value).toBe("OKLCH 70.8 0.157 153.2");
    expect(
      row.querySelector<HTMLInputElement>('input[aria-label="Paint opacity"]')
        ?.value,
    ).toBe("40");
  });
});
