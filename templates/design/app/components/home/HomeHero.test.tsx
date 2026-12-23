// @vitest-environment happy-dom
// oracle-change(templates/design/app/components/home/HomeShaderBackdrop.test.tsx): this replaces assertions for the removed WebGPU fallback with static-backdrop and adapter-request coverage.

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import { HomeHeroFrame } from "./HomeHero";

let root: Root | null = null;
let container: HTMLElement | null = null;

afterEach(async () => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  await act(async () => root?.unmount());
  container?.remove();
  root = null;
  container = null;
});

describe("HomeHeroFrame", () => {
  it("never requests a WebGPU adapter for the home backdrop", async () => {
    vi.useFakeTimers();
    const requestAdapter = vi.fn(async () => null);
    vi.stubGlobal("navigator", {
      ...window.navigator,
      gpu: { requestAdapter, getPreferredCanvasFormat: () => "bgra8unorm" },
    });
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    await act(async () => {
      root?.render(<HomeHeroFrame>content</HomeHeroFrame>);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });
    expect(container.textContent).toContain("content");
    expect(container.querySelector(".grid-backdrop")).not.toBeNull();
    expect(requestAdapter).not.toHaveBeenCalled();
  });
});
