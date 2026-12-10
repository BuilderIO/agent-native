// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import {
  DesignSelectionProperties,
  type DesignLayerGeometry,
  type DesignSelectionPropertiesProps,
} from "./design-property-inspector.js";

afterEach(cleanup);

const first: DesignLayerGeometry = {
  x: -20,
  y: 0,
  width: 10,
  height: 8,
  aspectRatio: null,
  rotation: 0,
  opacity: 100,
  radius: 0,
  flipX: false,
  flipY: false,
  stroke: 0,
  shadow: 0,
  state: "Default",
  blend: "normal",
  auto: null,
  paints: null,
};
function mountSelection<Geometry extends DesignLayerGeometry>(
  layers: DesignSelectionPropertiesProps["layers"],
  current: readonly Geometry[],
  lockedLayerIds?: ReadonlySet<string>,
  slots: Pick<
    DesignSelectionPropertiesProps<Geometry>,
    "sections" | "renderPositionAction" | "sizeLimits" | "labels" | "locale"
  > = {},
) {
  const apply = vi.fn<DesignSelectionPropertiesProps<Geometry>["apply"]>();
  render(
    <DesignSelectionProperties
      layers={layers}
      current={current}
      lockedLayerIds={lockedLayerIds}
      {...slots}
      title="Selected rectangles"
      visible
      setVisible={vi.fn()}
      apply={apply}
      edit={vi.fn()}
      canUndo={false}
      canRedo={false}
      undo={vi.fn()}
      redo={vi.fn()}
      paints={[]}
      firstFill={[]}
      tokens={[]}
      automatic={{
        mode: "row",
        alignment: { align: "start", justify: "start" },
        grid: { columns: 1, rows: "auto" },
        gap: 0,
        paddingX: 0,
        paddingY: 0,
        wrap: false,
        clip: false,
      }}
    />,
  );
  return apply;
}

it("uses host labels and number formatting while preserving document enum values", async () => {
  const apply = mountSelection(
    [{ id: "layer", name: "Box", kind: "frame" }],
    [{ ...first, width: 41.5 }],
    undefined,
    {
      labels: {
        widthPresets: "Breitenvorgaben",
        dimensions: { width: "Breite" },
        previewState: "Vorschau",
        states: { Default: "Standard", Hover: "Darüber" },
        paint: { add: "Füllung hinzufügen" },
      },
      locale: "de-DE",
    },
  );
  expect(
    screen.getByRole<HTMLInputElement>("textbox", { name: "Breite" }).value,
  ).toBe("41,5");
  expect(screen.getByRole("button", { name: "Breitenvorgaben" })).toBeDefined();
  expect(
    screen.getByRole("button", { name: "Füllung hinzufügen" }),
  ).toBeDefined();
  const state = screen.getByRole("combobox", { name: "Vorschau" });
  expect(state.textContent).toContain("Standard");
  fireEvent.click(state);
  const option = await screen.findByRole("option", { name: "Darüber" });
  fireEvent.pointerDown(option, { pointerType: "mouse", button: 0 });
  fireEvent.click(option);
  expect(apply).toHaveBeenCalledOnce();
  expect(apply.mock.calls[0][0](first).state).toBe("Hover");
});

it("exposes mixed flip states and applies the next value to every selected layer", () => {
  const original = { ...first, componentId: "wordmark" };
  const other = { ...first, componentId: "symbol", flipX: true };
  const layers = ["a", "b"].map((id) => ({ id, name: id, kind: "frame" }));
  const apply = mountSelection(layers, [original, other]);
  const horizontal = screen.getByRole("button", { name: "Flip horizontal" });
  expect(horizontal.getAttribute("aria-pressed")).toBe("mixed");
  expect(
    screen
      .getByRole("button", { name: "Flip vertical" })
      .getAttribute("aria-pressed"),
  ).toBe("false");
  fireEvent.click(horizontal);
  const [flip] = apply.mock.calls[0];
  const updated = [original, other].map(flip);
  expect(updated.map((layer) => layer.flipX)).toEqual([true, true]);
  expect(updated.map((layer) => layer.componentId)).toEqual([
    "wordmark",
    "symbol",
  ]);
});

it("uses only editable layers for flip state and alignment eligibility", () => {
  const layers = ["locked", "editable"].map((id) => ({
    id,
    parentId: "page",
    name: id,
    kind: "frame",
  }));
  mountSelection(
    layers,
    [first, { ...first, flipX: true }],
    new Set(["locked"]),
  );
  expect(
    screen
      .getByRole("button", { name: "Flip horizontal" })
      .getAttribute("aria-pressed"),
  ).toBe("true");
  expect(screen.getByRole("img", { name: "1 locked" })).toBeDefined();
  expect(
    screen.getByRole("button", { name: "Align left" }).matches(":disabled"),
  ).toBe(true);
});
// oracle-change: the toolkit Responsive rule section was removed, so its breakpoint and padding tests went with it

it("aligns a large sibling selection using the full range of its coordinates", () => {
  const last = { ...first, x: 60, width: 20 };
  const layers = Array.from({ length: 250_000 }, (_, index) => ({
    id: String(index),
    parentId: "page",
    name: "Rectangle",
    kind: "frame",
  }));
  const current = Array<DesignLayerGeometry>(layers.length).fill(first);
  current[current.length - 1] = last;
  const apply = mountSelection(layers, current);
  const center = screen.getByRole("button", { name: "Align center" });
  fireEvent.click(center);
  fireEvent.click(center);
  expect(apply).toHaveBeenCalledTimes(2);
  const [align] = apply.mock.calls[0];
  expect(align(first).x).toBe(22.5);
  expect(align(last).x).toBe(17.5);
});

it("renders a replacement section without evaluating the built-in action or hidden properties", () => {
  const renderPositionAction = vi.fn();
  const geometry = {
    ...first,
    get shadow() {
      return 0;
    },
  };
  const shadow = vi.spyOn(geometry, "shadow", "get");
  mountSelection(
    [{ id: "a", name: "Rectangle", kind: "frame" }],
    [geometry],
    undefined,
    {
      sections: {
        position: <button>Pin to artboard</button>,
        effects: null,
      },
      renderPositionAction,
    },
  );
  expect(screen.getByRole("button", { name: "Pin to artboard" })).toBeDefined();
  expect(screen.queryByText("Effects")).toBeNull();
  expect(renderPositionAction).not.toHaveBeenCalled();
  expect(shadow).not.toHaveBeenCalled();
});

it("keeps a zero-height layer from introducing an invalid ratio in a mixed selection", () => {
  const layers = ["a", "b"].map((id) => ({ id, name: id, kind: "frame" }));
  const apply = mountSelection(layers, [first, { ...first, height: 0 }]);
  const lock = screen.getByRole("button", { name: "Lock aspect ratio" });
  fireEvent.click(lock);
  expect(apply).not.toHaveBeenCalled();
  expect(lock.hasAttribute("disabled")).toBe(true);
});

it("preserves an existing ratio when locking another layer alongside a collapsed frame", () => {
  const layers = ["a", "b"].map((id) => ({ id, name: id, kind: "frame" }));
  const collapsed = { ...first, width: 0, height: 0, aspectRatio: 2 };
  const apply = mountSelection(layers, [collapsed, first]);
  fireEvent.click(screen.getByRole("button", { name: "Lock aspect ratio" }));
  const [lock] = apply.mock.calls[0];
  expect(lock(collapsed).aspectRatio).toBe(2);
  expect(lock(first).aspectRatio).toBe(first.width / first.height);
});

it("can release an incompatible saved ratio across a mixed selection without changing geometry", () => {
  const layers = ["a", "b", "c"].map((id) => ({ id, name: id, kind: "frame" }));
  const geometry = [
    { ...first, width: 200, height: 20, aspectRatio: 10 },
    { ...first, width: 200, height: 20 },
    { ...first, width: 200, height: 0 },
  ];
  const apply = mountSelection(layers, geometry, undefined, {
    sizeLimits: { min: 25, max: 100 },
  });
  const width = screen.getByRole("textbox", { name: "Width" });
  expect((width as HTMLInputElement).value).toBe("200");
  expect(
    (screen.getByRole("textbox", { name: "Height" }) as HTMLInputElement).value,
  ).toBe("");
  expect(width.hasAttribute("readonly")).toBe(true);
  expect(screen.queryByRole("button", { name: "Width presets" })).toBeNull();
  const lock = screen.getByRole("button", { name: "Lock aspect ratio" });
  expect(lock.getAttribute("aria-pressed")).toBe("mixed");
  fireEvent.click(lock);
  const [unlock] = apply.mock.calls[0];
  expect(geometry.map(unlock)).toEqual(
    geometry.map((layer) => ({ ...layer, aspectRatio: null })),
  );
});
