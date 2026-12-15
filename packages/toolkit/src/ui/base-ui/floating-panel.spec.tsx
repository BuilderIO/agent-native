// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { FloatingPanel, type FloatingPanelProps } from "./floating-panel.js";

afterEach(cleanup);

describe("FloatingPanel part", () => {
  it("draws a bare panel with its default padding", () => {
    render(<FloatingPanel data-testid="bar">Tools</FloatingPanel>);
    const bar = screen.getByTestId("bar");
    expect(bar.tagName).toBe("DIV");
    expect(bar.className).toBe("floating-panel");
    expect(bar.dataset.padding).toBe("2");
  });

  it("writes the padding it is given and renders as another element", () => {
    render(
      <FloatingPanel padding="none" render={<section data-testid="bar" />}>
        Tools
      </FloatingPanel>,
    );
    const bar = screen.getByTestId("bar");
    expect(bar.tagName).toBe("SECTION");
    expect(bar.dataset.padding).toBe("none");
  });

  it("refuses a padding it doesn't have instead of drawing the default", () => {
    const props = { padding: "9" } as unknown as FloatingPanelProps;
    expect(() => render(<FloatingPanel {...props} />)).toThrow(
      'padding="9" is not one of',
    );
  });
});
