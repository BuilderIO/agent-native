// @vitest-environment happy-dom

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { VisualScrubInput } from "./scrub-input.js";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("VisualScrubInput rejected commits", () => {
  it("shows the host value again when a committed edit is never applied", () => {
    vi.useFakeTimers();
    render(
      <VisualScrubInput
        label="W"
        ariaLabel="W"
        value={32}
        min={0}
        onChange={() => {}}
      />,
    );
    const input = screen.getByLabelText<HTMLInputElement>("W");
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "0" } });
    fireEvent.blur(input);
    expect(input.value).toBe("0");
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(input.value).toBe("32");
  });
});
