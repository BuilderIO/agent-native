import { describe, expect, it } from "vitest";

import { excalidrawAppSelection } from "./excalidraw-app-selection";

const scope = { deckId: "deck-1", slideId: "slide-1" };

describe("excalidrawAppSelection", () => {
  it("publishes nothing without a selection or a deck and slide scope", () => {
    const elements = [{ id: "a", type: "rectangle" }];
    expect(
      excalidrawAppSelection({ ...scope, elements, selectedElementIds: {} }),
    ).toBeNull();
    expect(
      excalidrawAppSelection({
        ...scope,
        elements,
        selectedElementIds: undefined,
      }),
    ).toBeNull();
    expect(
      excalidrawAppSelection({
        deckId: undefined,
        slideId: "slide-1",
        elements,
        selectedElementIds: { a: true },
      }),
    ).toBeNull();
  });

  it("never reports a deleted shape Excalidraw still carries", () => {
    expect(
      excalidrawAppSelection({
        ...scope,
        elements: [{ id: "a", type: "rectangle", isDeleted: true }],
        selectedElementIds: { a: true },
      }),
    ).toBeNull();
  });

  it("labels a shape by its bound text and scopes it to the deck and slide", () => {
    expect(
      excalidrawAppSelection({
        ...scope,
        elements: [
          { id: "box", type: "rectangle" },
          {
            id: "label",
            type: "text",
            text: "Launch plan",
            containerId: "box",
          },
          { id: "other", type: "ellipse" },
        ],
        selectedElementIds: { box: true },
      }),
    ).toEqual({
      id: "box",
      documentId: "deck-1",
      title: "Launch plan",
      kind: "element",
      metadata: {
        slideId: "slide-1",
        elementType: "rectangle",
        selectedCount: 1,
      },
    });
  });

  it("counts only live selected shapes and truncates long text", () => {
    const selection = excalidrawAppSelection({
      ...scope,
      elements: [
        { id: "t", type: "text", text: "y".repeat(300) },
        { id: "b", type: "arrow" },
        { id: "gone", type: "arrow", isDeleted: true },
        { id: "unpicked", type: "arrow" },
      ],
      selectedElementIds: { t: true, b: true, gone: true },
    });
    expect(selection?.id).toBe("t");
    expect(selection?.title).toHaveLength(60);
    expect(selection?.title.endsWith(" +1")).toBe(true);
    expect(selection?.metadata).toMatchObject({
      selectedCount: 2,
      elementIds: "t,b",
    });
  });
});
