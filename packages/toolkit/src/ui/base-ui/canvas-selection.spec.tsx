// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createRef } from "react";
import { afterEach, expect, it, vi } from "vitest";

import {
  SelectionHandle,
  SelectionLabel,
  SelectionOutline,
  SelectionSurface,
} from "./canvas-selection.js";

afterEach(cleanup);

it("activates a native selection button without submitting its containing form", () => {
  const select = vi.fn();
  const submit = vi.fn();
  const ref = createRef<HTMLButtonElement>();
  render(
    <form onSubmit={submit}>
      <SelectionSurface nativeButton ref={ref} onClick={select}>
        Select frame
      </SelectionSurface>
    </form>,
  );

  const button = screen.getByRole("button", { name: "Select frame" });
  expect(ref.current).toBe(button);
  expect(button.getAttribute("type")).toBe("button");
  fireEvent.click(button);
  expect(select).toHaveBeenCalledTimes(1);
  expect(submit).not.toHaveBeenCalled();
});

it("keeps nested tone overrides local and renders passive handles on a custom host", () => {
  const ref = createRef<HTMLDivElement>();
  render(
    <SelectionSurface tone="instance" ref={ref}>
      <SelectionOutline inset data-testid="outline" />
      <SelectionHandle
        kind="radius"
        render={<span />}
        aria-hidden
        data-testid="handle"
      />
      <SelectionLabel tone="object" variant="ghost">
        Nested object
      </SelectionLabel>
      <SelectionLabel>Component instance</SelectionLabel>
    </SelectionSurface>,
  );

  expect(ref.current?.getAttribute("data-tone")).toBe("instance");
  const outline = screen.getByTestId("outline");
  expect(outline.getAttribute("data-inset")).toBe("");
  expect(outline.hasAttribute("data-tone")).toBe(false);

  const handle = screen.getByTestId("handle");
  expect(handle.tagName).toBe("SPAN");
  expect(handle.getAttribute("data-kind")).toBe("radius");
  expect(handle.hasAttribute("data-tone")).toBe(false);
  expect(screen.getByText("Nested object").getAttribute("data-tone")).toBe(
    "object",
  );
  expect(screen.getByText("Component instance").hasAttribute("data-tone")).toBe(
    false,
  );
});
