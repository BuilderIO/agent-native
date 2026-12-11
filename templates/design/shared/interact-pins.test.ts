import { describe, expect, it } from "vitest";

import {
  formatInteractPinsForAgent,
  interactPinIsEmpty,
  nextInteractPinId,
  parseInteractMarkStyle,
  withInteractPinText,
  type InteractPin,
} from "./interact-pins";

const pin = (overrides: Partial<InteractPin> = {}): InteractPin => ({
  id: "pin-1",
  screenId: "home",
  layerId: "title",
  label: "Hero title",
  selector: "#title",
  ...overrides,
});

describe("interact pins", () => {
  // oracle-change: style cases removed with the pin-style path; text-edit and note cases unchanged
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

  it("gives the agent each pin's number, ids, text change and note", () => {
    const text = formatInteractPinsForAgent(
      [
        pin({
          text: { from: "Hero", to: "Welcome" },
          note: "match the nav",
        }),
        pin({ id: "pin-2", layerId: "cta", label: "Start" }),
      ],
      new Map([["home", "Home"]]),
    );
    expect(text).toContain(
      '1. Hero title (layer id: "title", screen: "Home", screen id: "home"',
    );
    expect(text).toContain('   - Text "Hero" → "Welcome"');
    expect(text).toContain("   - Note: match the nav");
    expect(text).toContain('2. Start (layer id: "cta"');
  });

  it("reads a mark text report", () => {
    expect(parseInteractMarkStyle({ text: "Hi" })).toEqual({ text: "Hi" });
    expect(parseInteractMarkStyle(null)).toBeNull();
  });
});
