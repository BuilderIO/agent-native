// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { GridBackdrop } from "./grid-backdrop.js";

afterEach(cleanup);

describe("GridBackdrop part", () => {
  it("is decorative and draws dots by default", () => {
    const { container } = render(<GridBackdrop />);
    const el = container.querySelector(".grid-backdrop");
    expect(el?.getAttribute("aria-hidden")).toBe("true");
    expect(el?.getAttribute("data-pattern")).toBe("dots");
  });

  it("switches to grid lines and keeps a caller's class", () => {
    const { container } = render(
      <GridBackdrop pattern="grid" className="extra" />,
    );
    const el = container.querySelector(".grid-backdrop");
    expect(el?.getAttribute("data-pattern")).toBe("grid");
    expect(el?.classList.contains("extra")).toBe(true);
  });
});
