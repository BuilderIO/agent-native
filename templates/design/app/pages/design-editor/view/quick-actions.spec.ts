import { describe, expect, it } from "vitest";

import { DESIGN_SHORTCUTS } from "@/components/design/keyboard-shortcuts";

import {
  isImageLayer,
  isVectorPath,
  QUICK_ACTION_IDS,
  QUICK_ACTION_LIMIT,
  quickActionIds,
  quickActionKind,
  type QuickActionKind,
  type QuickActionSelection,
  type QuickActionState,
} from "./quick-actions";

const base: QuickActionSelection = {
  count: 1,
  layerCount: 1,
  hasElement: true,
  isInstance: false,
  isGroup: false,
  isText: false,
  isContainer: false,
  isVector: false,
  isImage: false,
};
const kind = (overrides: Partial<QuickActionSelection>) =>
  quickActionKind({ ...base, ...overrides });

const idle: Omit<QuickActionState, "kind"> = {
  hasAutoLayout: false,
  locked: false,
  hidden: false,
};
const ids = (
  selectionKind: QuickActionKind,
  overrides: Partial<QuickActionState> = {},
) => quickActionIds({ kind: selectionKind, ...idle, ...overrides });

describe("quickActionKind", () => {
  it("classifies an empty selection as none", () => {
    expect(kind({ count: 0, layerCount: 0, hasElement: false })).toBe("none");
  });

  it("classifies more than one layer as multiple, even when one is text", () => {
    expect(kind({ layerCount: 2, count: 2, isText: true })).toBe("multiple");
  });

  it("treats a selected screen, which has no element, as a frame", () => {
    expect(kind({ layerCount: 0, hasElement: false })).toBe("frame");
  });

  it("treats a layer whose details have not loaded as a plain shape, not a screen", () => {
    expect(kind({ layerCount: 1, hasElement: false })).toBe("shape");
  });

  it("puts an instance ahead of every other single-layer check", () => {
    expect(
      kind({
        isInstance: true,
        isGroup: true,
        isText: true,
        isContainer: true,
        isVector: true,
        isImage: true,
      }),
    ).toBe("instance");
  });

  it("puts a group ahead of text, container and vector", () => {
    expect(kind({ isGroup: true, isContainer: true, isVector: true })).toBe(
      "group",
    );
  });

  it("classifies text, images, vectors, frames, and leaves the rest as shapes", () => {
    expect(kind({ isText: true })).toBe("text");
    expect(kind({ isImage: true })).toBe("image");
    expect(kind({ isVector: true })).toBe("vector");
    expect(kind({ isContainer: true })).toBe("frame");
    expect(kind({})).toBe("shape");
  });
});

describe("isVectorPath and isImageLayer", () => {
  it("reads pen paths, lines, arrows, polygons and stars as vectors", () => {
    for (const primitiveKind of [
      "path",
      "line",
      "arrow",
      "polygon",
      "star",
      "pasted-svg",
    ]) {
      expect(isVectorPath({ tagName: "svg", primitiveKind })).toBe(true);
    }
    expect(isVectorPath({ tagName: "path" })).toBe(true);
  });

  it("does not read rectangles, ellipses or frames as vectors", () => {
    expect(isVectorPath({ tagName: "svg", primitiveKind: "rectangle" })).toBe(
      false,
    );
    expect(isVectorPath({ tagName: "svg", primitiveKind: "ellipse" })).toBe(
      false,
    );
    expect(isVectorPath({ tagName: "div", primitiveKind: "frame" })).toBe(
      false,
    );
    expect(isVectorPath({ tagName: "div" })).toBe(false);
  });

  it("reads img elements and image primitives as images", () => {
    expect(isImageLayer({ tagName: "img" })).toBe(true);
    expect(isImageLayer({ tagName: "div", primitiveKind: "image" })).toBe(true);
    expect(isImageLayer({ tagName: "svg", primitiveKind: "path" })).toBe(false);
  });
});

describe("quickActionIds by kind", () => {
  it("offers flip, swap and the property pair for a vector, not Copy as PNG or Boolean", () => {
    expect(ids("vector")).toEqual([
      "flip-horizontal",
      "flip-vertical",
      "swap-fill-stroke",
      "copy-properties",
      "paste-properties",
      "create-component",
    ]);
  });

  it("gives a vector, a shape and an image different rows", () => {
    expect(ids("vector")).not.toEqual(ids("shape"));
    expect(ids("shape")).not.toEqual(ids("image"));
    expect(ids("image")).toContain("paste-replace");
    expect(ids("shape")).not.toContain("paste-replace");
  });

  it("never offers Subtract for one layer, since it needs two", () => {
    for (const single of Object.keys(QUICK_ACTION_IDS) as QuickActionKind[]) {
      expect(ids(single)).not.toContain("boolean-subtract");
    }
  });

  it("shows no layer actions with nothing selected", () => {
    expect(ids("none")).toEqual(["zoom-fit", "share"]);
  });

  it("leaves Bold and Italic out of the text set, since they have easy hotkeys", () => {
    expect(ids("text")).not.toContain("bold");
    expect(ids("text")).not.toContain("italic");
    expect(ids("text")).toEqual(
      expect.arrayContaining(["text-align-left", "text-uppercase"]),
    );
  });
});

describe("quickActionIds by state", () => {
  it("offers only Add auto layout when a frame has none", () => {
    expect(ids("frame")).toContain("auto-layout");
    expect(ids("frame")).not.toContain("remove-auto-layout");
  });

  it("offers only Remove auto layout once a frame has it", () => {
    expect(ids("frame", { hasAutoLayout: true })).toContain(
      "remove-auto-layout",
    );
    expect(ids("frame", { hasAutoLayout: true })).not.toContain("auto-layout");
  });

  it("applies the same swap to groups and text", () => {
    expect(ids("group", { hasAutoLayout: true })).not.toContain("auto-layout");
    expect(ids("text", { hasAutoLayout: true })).not.toContain("auto-layout");
  });

  it("leads with Unlock for a locked layer and drops the edits it cannot take", () => {
    expect(ids("vector", { locked: true })).toEqual([
      "toggle-locked",
      "zoom-selection",
      "copy-png",
    ]);
    expect(ids("text", { locked: true })[0]).toBe("toggle-locked");
  });

  it("leads with Show for a hidden layer and keeps its other rows", () => {
    const hidden = ids("shape", { hidden: true });
    expect(hidden[0]).toBe("toggle-hidden");
    expect(hidden).toContain("copy-properties");
  });

  it("puts Show first and Unlock after it for a layer that is hidden and locked", () => {
    expect(ids("vector", { hidden: true, locked: true })).toEqual([
      "toggle-hidden",
      "toggle-locked",
      "zoom-selection",
      "copy-png",
    ]);
  });

  it("ignores lock and hidden state with nothing or several layers selected", () => {
    expect(ids("none", { locked: true, hidden: true })).toEqual([
      "zoom-fit",
      "share",
    ]);
    expect(ids("multiple", { locked: true })).toEqual(
      ids("multiple", { locked: false }),
    );
    expect(ids("multiple", { hidden: true })[0]).toBe("tidy");
  });

  it("never lists both halves of the auto layout pair", () => {
    for (const each of Object.keys(QUICK_ACTION_IDS) as QuickActionKind[]) {
      for (const hasAutoLayout of [false, true]) {
        const list = ids(each, { hasAutoLayout });
        expect(
          list.includes("auto-layout") && list.includes("remove-auto-layout"),
        ).toBe(false);
      }
    }
  });

  it("never exceeds the row limit in any state", () => {
    for (const each of Object.keys(QUICK_ACTION_IDS) as QuickActionKind[]) {
      for (const hasAutoLayout of [false, true]) {
        for (const locked of [false, true]) {
          for (const hidden of [false, true]) {
            const list = ids(each, { hasAutoLayout, locked, hidden });
            expect(list.length).toBeLessThanOrEqual(QUICK_ACTION_LIMIT);
            expect(new Set(list).size).toBe(list.length);
          }
        }
      }
    }
  });
});

describe("QUICK_ACTION_IDS", () => {
  const EDITOR_ONLY = new Set([
    "share",
    "text-align-left",
    "text-align-center",
    "text-align-right",
    "text-uppercase",
  ]);
  const known = new Set<string>(DESIGN_SHORTCUTS.map((item) => item.id));

  it("names only commands the editor defines", () => {
    const unknown = Object.entries(QUICK_ACTION_IDS).flatMap(([name, list]) =>
      list
        .filter((id) => !known.has(id) && !EDITOR_ONLY.has(id))
        .map((id) => `${name}: ${id}`),
    );
    expect(unknown).toEqual([]);
  });

  it("keeps every set within the row limit", () => {
    const over = Object.entries(QUICK_ACTION_IDS)
      .filter(([, list]) => list.length > QUICK_ACTION_LIMIT)
      .map(([name]) => name);
    expect(over).toEqual([]);
  });
});
