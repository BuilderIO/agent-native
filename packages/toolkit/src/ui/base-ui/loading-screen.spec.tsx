// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { LoadingScreen } from "./loading-screen.js";

afterEach(cleanup);

describe("LoadingScreen part", () => {
  it("is a named busy status with the mark, and no bar without a value", () => {
    const { container } = render(
      <LoadingScreen label="Opening design">
        <svg data-testid="mark" />
      </LoadingScreen>,
    );
    const root = screen.getByRole("status", { name: "Opening design" });
    expect(root.classList.contains("loading-screen")).toBe(true);
    expect(root.getAttribute("aria-busy")).toBe("true");
    expect(container.querySelector(".loading-screen-mark")).not.toBeNull();
    expect(screen.queryByRole("progressbar")).toBeNull();
  });

  it("fills the bar from a number", () => {
    render(
      <LoadingScreen label="Opening design" value={42}>
        <svg />
      </LoadingScreen>,
    );
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe(
      "42",
    );
  });

  it("shows an indeterminate bar for null and keeps a caller's class", () => {
    const { container } = render(
      <LoadingScreen label="Opening design" value={null} className="extra">
        <svg />
      </LoadingScreen>,
    );
    expect(
      container.querySelector(".loading-screen-progress .progress"),
    ).not.toBeNull();
    expect(
      container.querySelector(".loading-screen")?.classList.contains("extra"),
    ).toBe(true);
  });
});
