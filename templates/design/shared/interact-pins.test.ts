import { describe, expect, it } from "vitest";

import {
  formatInteractPinsForAgent,
  interactPinIsEmpty,
  nextInteractPinId,
  parseInteractMarkStyle,
  withInteractPinStyle,
  withInteractPinText,
  type InteractPin,
} from "./interact-pins";

const pin = (overrides: Partial<InteractPin> = {}): InteractPin => ({
  id: "pin-1",
  screenId: "home",
  layerId: "title",
  label: "Hero title",
  selector: "#title",
  styles: {},
  ...overrides,
});

describe("interact pins", () => {
  it("keeps the first value a property had, and drops a change set back to it", () => {
    let next = withInteractPinStyle(pin(), "fontSize", "16px", "18px");
    next = withInteractPinStyle(next, "fontSize", "18px", "20px");
    expect(next.styles.fontSize).toEqual({ from: "16px", to: "20px" });
    next = withInteractPinStyle(next, "fontSize", "20px", "16px");
    expect(next.styles).toEqual({});
    expect(interactPinIsEmpty(next)).toBe(true);
  });

  it("records a text edit from its original text, and a note keeps a pin", () => {
    const edited = withInteractPinText(pin(), "Product", "Products");
    expect(edited.text).toEqual({ from: "Product", to: "Products" });
    expect(withInteractPinText(edited, "Products", "Product").text).toBe(
      undefined,
    );
    expect(interactPinIsEmpty(pin({ note: "make it pop" }))).toBe(false);
  });

  it("numbers a new pin after the ones in use", () => {
    expect(nextInteractPinId([])).toBe("pin-1");
    expect(nextInteractPinId([pin({ id: "pin-2" })])).toBe("pin-3");
    expect(
      nextInteractPinId([pin({ id: "pin-1" }), pin({ id: "pin-3" })]),
    ).toBe("pin-4");
  });

  it("gives the agent each pin's number, ids, changes and note", () => {
    const text = formatInteractPinsForAgent(
      [
        pin({
          styles: { fontWeight: { from: "600", to: "700" } },
          note: "match the nav",
        }),
        pin({ id: "pin-2", layerId: "cta", label: "Start", styles: {} }),
      ],
      new Map([["home", "Home"]]),
    );
    expect(text).toContain(
      '1. Hero title (layer id: "title", screen: "Home", screen id: "home"',
    );
    expect(text).toContain("   - Weight 600 → 700");
    expect(text).toContain("   - Note: match the nav");
    expect(text).toContain('2. Start (layer id: "cta"');
  });

  it("reads a mark style report, keeping only the properties pins edit", () => {
    expect(
      parseInteractMarkStyle({
        styles: { color: "red", width: "10px", gap: 4 },
        text: "Hi",
        layout: "flex",
      }),
    ).toEqual({ styles: { color: "red" }, text: "Hi", layout: "flex" });
    expect(parseInteractMarkStyle({ styles: null })).toBeNull();
  });
});
