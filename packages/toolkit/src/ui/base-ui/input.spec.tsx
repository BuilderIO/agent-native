// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { Input, InputSlot } from "./input.js";

afterEach(cleanup);

describe("Input part", () => {
  it("writes the unframed ghost variant for a field that sits in a frame of its own", () => {
    render(
      <Input aria-label="Hex" variant="ghost">
        <InputSlot>#</InputSlot>
      </Input>,
    );
    const frame = screen
      .getByRole("textbox", { name: "Hex" })
      .closest(".input");
    expect(frame?.getAttribute("data-variant")).toBe("ghost");
  });

  it("refuses a variant it doesn't have", () => {
    expect(() =>
      render(<Input aria-label="Hex" variant={"solid" as "ghost"} />),
    ).toThrow('variant="solid" is not one of surface, soft, ghost');
  });
});

describe("Input lg size", () => {
  it("carries the lg size on its frame", () => {
    const { container } = render(<Input size="lg" aria-label="Email" />);
    expect(container.querySelector(".input")?.getAttribute("data-size")).toBe(
      "lg",
    );
  });
});
