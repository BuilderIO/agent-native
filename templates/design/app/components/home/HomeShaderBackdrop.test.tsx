// @vitest-environment happy-dom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import { HomeShaderBackdrop } from "./HomeShaderBackdrop";

let root: Root | null = null;
let container: HTMLElement | null = null;

afterEach(async () => {
  vi.useRealTimers();
  await act(async () => root?.unmount());
  container?.remove();
  root = null;
  container = null;
});

describe("HomeShaderBackdrop", () => {
  it("stays a decorative gradient when WebGPU is missing", async () => {
    vi.useFakeTimers();
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    await act(async () => {
      root?.render(<HomeShaderBackdrop />);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });
    const backdrop = container.querySelector(".design-home-backdrop");
    expect(backdrop?.getAttribute("aria-hidden")).toBe("true");
    expect(backdrop?.hasAttribute("data-live")).toBe(false);
  });
});
