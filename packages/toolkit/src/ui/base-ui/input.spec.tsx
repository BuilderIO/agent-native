// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createRef } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Field, FieldLabel } from "./field.js";
import { Input, InputSlot } from "./input.js";

afterEach(cleanup);

describe("Input part", () => {
  it("styles the frame from Field state while composing both control refs and handlers", () => {
    const outer = createRef<HTMLInputElement>();
    const inner = createRef<HTMLInputElement>();
    const change = vi.fn();
    render(
      <Field>
        <FieldLabel>Title</FieldLabel>
        <Input
          ref={outer}
          className={({ filled }) => (filled ? "has-text" : "empty")}
          style={({ filled }) => ({ opacity: filled ? 1 : 0.5 })}
          render={<input ref={inner} className="custom-control" />}
          onChange={(event) => {
            if (event.currentTarget.value === "skip")
              event.preventBaseUIHandler();
          }}
          onValueChange={change}
        >
          <InputSlot>px</InputSlot>
        </Input>
      </Field>,
    );
    const input = screen.getByRole("textbox", { name: "Title" });
    const frame = input.closest<HTMLElement>(".input");
    expect(outer.current).toBe(input);
    expect(inner.current).toBe(input);
    expect(input.classList.contains("custom-control")).toBe(true);
    expect(input.classList.contains("input-control")).toBe(true);
    expect(frame?.classList.contains("empty")).toBe(true);
    expect(frame?.style.opacity).toBe("0.5");
    fireEvent.change(input, { target: { value: "skip" } });
    expect(change).not.toHaveBeenCalled();
    fireEvent.change(input, { target: { value: "Banner" } });
    expect(change).toHaveBeenCalledExactlyOnceWith("Banner", expect.anything());
    expect(frame?.classList.contains("has-text")).toBe(true);
    expect(frame?.style.opacity).toBe("1");
    expect(screen.getByText("px").parentElement).toBe(frame);
  });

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
