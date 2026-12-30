import { describe, expect, it } from "vitest";

import type { ElementInfo } from "@/components/design/types";

import { designAppSelection } from "./design-app-selection";

const files = [
  { id: "file-1", filename: "Home" },
  { id: "file-2", filename: "Pricing" },
];

const base = {
  designId: "design-1",
  files,
  selectedElement: null as ElementInfo | null,
  overviewSelectedScreenIds: [] as string[],
  viewMode: "single" as "single" | "overview",
  activeFileId: "file-1",
};

function element(
  overrides: Record<string, string | undefined> = {},
): ElementInfo {
  return {
    tagName: "BUTTON",
    classes: [],
    sourceId: "node-7",
    selector: "#node-7",
    textContent: "  Get   started ",
    ...overrides,
  } as unknown as ElementInfo;
}

describe("designAppSelection", () => {
  it("is null with nothing picked, even with a screen open", () => {
    expect(designAppSelection(base)).toBeNull();
    expect(designAppSelection({ ...base, viewMode: "overview" })).toBeNull();
  });

  it("is null without a design", () => {
    expect(
      designAppSelection({
        ...base,
        designId: undefined,
        selectedElement: element(),
      }),
    ).toBeNull();
  });

  it("reports a selected element on the open screen", () => {
    expect(designAppSelection({ ...base, selectedElement: element() })).toEqual(
      {
        id: "node-7",
        documentId: "design-1",
        title: "Get started",
        kind: "element",
        metadata: {
          screenId: "file-1",
          screenName: "Home",
          tagName: "button",
        },
      },
    );
  });

  it("falls back to the layer name, then the tag, for the title", () => {
    const bare = element({ textContent: undefined });
    expect(
      designAppSelection({
        ...base,
        selectedElement: bare,
        selectedLayerName: "Hero CTA",
      })?.title,
    ).toBe("Hero CTA");
    expect(designAppSelection({ ...base, selectedElement: bare })?.title).toBe(
      "button",
    );
  });

  it("ignores the screen root and unidentifiable elements", () => {
    expect(
      designAppSelection({
        ...base,
        selectedElement: element({ tagName: "BODY" }),
      }),
    ).toBeNull();
    expect(
      designAppSelection({
        ...base,
        selectedElement: element({
          sourceId: undefined,
          selector: undefined,
          id: undefined,
        }),
      }),
    ).toBeNull();
  });

  it("reports the picked screen in the overview, with a count for several", () => {
    expect(
      designAppSelection({
        ...base,
        viewMode: "overview",
        overviewSelectedScreenIds: ["file-2"],
      }),
    ).toEqual({
      id: "file-2",
      documentId: "design-1",
      title: "Pricing",
      kind: "screen",
    });
    expect(
      designAppSelection({
        ...base,
        viewMode: "overview",
        overviewSelectedScreenIds: ["file-2", "file-1"],
      })?.metadata,
    ).toEqual({ selectedScreenCount: 2 });
  });

  it("prefers the element over screens picked in the overview", () => {
    expect(
      designAppSelection({
        ...base,
        viewMode: "overview",
        overviewSelectedScreenIds: ["file-2"],
        selectedElement: element(),
      })?.kind,
    ).toBe("element");
  });

  it("never returns a blank id or title", () => {
    expect(
      designAppSelection({
        ...base,
        selectedElement: element({ textContent: undefined, id: "  " }),
        selectedLayerName: "   ",
      })?.title,
    ).toBe("button");
    expect(
      designAppSelection({
        ...base,
        selectedElement: element({ sourceId: " ", selector: "#node-7" }),
      })?.id,
    ).toBe("#node-7");
    expect(
      designAppSelection({
        ...base,
        files: [{ id: "file-9", filename: " " }],
        viewMode: "overview",
        overviewSelectedScreenIds: ["file-9"],
      })?.title,
    ).toBe("file-9");
  });
});
