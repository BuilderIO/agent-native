// @vitest-environment happy-dom

// oracle-change(templates/design/app/pages/DesignEditor.radixOverlayGuard.spec.ts): Radix wrapper predicate replaced by Base UI data-open hasOpenOverlay.

import { describe, expect, it } from "vitest";

import { hasOpenOverlay } from "./design-editor/dom-guards";

function root(html: string): Element {
  const container = document.createElement("div");
  container.innerHTML = html;
  return container;
}

describe("hasOpenOverlay", () => {
  it("is open for an open Base UI menu", () => {
    expect(hasOpenOverlay(root(`<div role="menu" data-open></div>`))).toBe(
      true,
    );
  });

  it("is open for an open popover popup", () => {
    expect(
      hasOpenOverlay(root(`<div data-slot="popover-content" data-open></div>`)),
    ).toBe(true);
  });

  it("is NOT open while the popup is closing", () => {
    expect(
      hasOpenOverlay(root(`<div role="dialog" data-open data-closed></div>`)),
    ).toBe(false);
  });

  it("is NOT open for a hidden or aria-hidden popup", () => {
    expect(
      hasOpenOverlay(root(`<div role="listbox" data-open hidden></div>`)),
    ).toBe(false);
    expect(
      hasOpenOverlay(
        root(`<div role="alertdialog" data-open aria-hidden="true"></div>`),
      ),
    ).toBe(false);
  });

  it("is NOT open for a token field's list, which lets canvas clicks through", () => {
    expect(
      hasOpenOverlay(
        root(
          `<div data-slot="popover-content" data-open data-design-canvas-passthrough></div>`,
        ),
      ),
    ).toBe(false);
  });

  it("is NOT open for a tooltip or an unrelated open element", () => {
    expect(
      hasOpenOverlay(root(`<div role="tooltip" data-open>Tip</div>`)),
    ).toBe(false);
  });

  it("is open when a real menu is open alongside a tooltip", () => {
    expect(
      hasOpenOverlay(
        root(
          `<div role="tooltip" data-open></div><div role="menu" data-open></div>`,
        ),
      ),
    ).toBe(true);
  });
});
