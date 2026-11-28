import { describe, expect, it, vi } from "vitest";

vi.mock("./FormPageProvider", () => ({ mergeFormCanvasColumns: vi.fn() }));
vi.mock("../VisualEditor", () => ({ VisualEditor: () => null }));
vi.mock("@/blocks/contentBlockRegistry", () => ({
  contentBlockRegistry: {},
  createContentBlockRenderContext: vi.fn(),
}));

import { collectCanvasAnswers } from "./FormCanvasView";

describe("the Form view's answers", () => {
  it("sends only what the page asks, with its title apart", () => {
    const collected = collectCanvasAnswers(
      [
        { propertyId: "name", required: true },
        { propertyId: "email", required: true },
        { propertyId: "nights", required: false },
      ],
      {
        name: "Participant 014",
        email: "p014@example.com",
        nights: [],
        notes: "left over from the Form view's own list",
      },
    );
    expect(collected).toEqual({
      missing: {},
      title: "Participant 014",
      propertyValues: { email: "p014@example.com" },
    });
  });

  it("holds back a required answer the page asks twice when either copy requires it", () => {
    const collected = collectCanvasAnswers(
      [
        { propertyId: "email", required: false },
        { propertyId: "email", required: true },
        { propertyId: "name", required: false },
      ],
      { email: "  " },
    );
    expect(collected.missing).toEqual({ email: "required" });
    expect(collected.title).toBeUndefined();
  });
});
