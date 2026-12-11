import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { AlignmentMatrix } from "./AlignmentMatrix";

const value = { horizontal: "center", vertical: "middle" } as const;

describe("AlignmentMatrix", () => {
  it("checks the cell its value names", () => {
    const markup = renderToStaticMarkup(
      createElement(AlignmentMatrix, { value, onChange: vi.fn() }),
    );
    expect(markup.match(/aria-checked="true"/g)).toHaveLength(1);
    expect(markup).not.toContain("data-mixed");
  });

  it("checks no cell when the selection is mixed", () => {
    const markup = renderToStaticMarkup(
      createElement(AlignmentMatrix, { value, mixed: true, onChange: vi.fn() }),
    );
    expect(markup).not.toContain('aria-checked="true"');
    expect(markup).toContain('data-mixed=""');
  });
});
