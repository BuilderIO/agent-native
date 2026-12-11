// @vitest-environment happy-dom

import type { PendingChange } from "@shared/pending-changes";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  postToInteractFrame,
  interactFrameForScreen,
} from "./interact-capture-frames";
import { useLivePatches } from "./use-live-patches";

vi.mock("./use-design-build-batch", () => {
  const stateOf = () => "queued" as const;
  return { useDesignBuildBatch: () => ({ stateOf, frameBadge: {} }) };
});

vi.mock("./interact-capture-frames", () => ({
  interactFrameForMessage: () => true,
  interactFrameForScreen: vi.fn(),
  isRunningAppScreen: (screen: { sourceType?: string }) =>
    screen.sourceType === "localhost",
  postToInteractFrame: vi.fn(),
}));

const anchor = { file: "src/Card.tsx", line: 4, column: 2 };

const change: PendingChange = {
  frameId: "frame-1",
  nodeId: "a",
  anchor,
  property: "color",
  before: "red",
  after: "blue",
  scope: "all-copies",
};

let resizeCallback: (() => void) | undefined;

class FakeResizeObserver {
  constructor(callback: () => void) {
    resizeCallback = callback;
  }
  observe() {}
  disconnect() {}
}

let lastPreview: Readonly<Record<string, string>> | undefined;

function Harness() {
  lastPreview = useLivePatches({
    designId: "design-1",
    enabled: true,
    files: [{ id: "screen-1", sourceType: "localhost" }],
    changes: [change],
    elementsByFrame: { "frame-1": { a: { anchor, text: "First" } } },
    captureByFrame: {
      "frame-1": {
        location: { route: "/", width: 400 },
        sourceScreenId: "screen-1",
      },
    },
    liveRoutePaths: { "screen-1": "/" },
  });
  return null;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.mocked(postToInteractFrame).mockReset();
  resizeCallback = undefined;
});

describe("useLivePatches", () => {
  it("reposts the patch set when the preview resizes", async () => {
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    const iframe = document.createElement("iframe");
    let clientWidth = 400;
    Object.defineProperty(iframe, "clientWidth", { get: () => clientWidth });
    vi.mocked(interactFrameForScreen).mockReturnValue(iframe);

    const container = document.createElement("div");
    const root = createRoot(container);
    await act(async () => {
      root.render(<Harness />);
      await new Promise((resolve) => requestAnimationFrame(resolve));
    });

    const lastPatchCount = () => {
      const calls = vi.mocked(postToInteractFrame).mock.calls;
      const message = calls[calls.length - 1]?.[1] as { patches: unknown[] };
      return message.patches.length;
    };
    expect(lastPatchCount()).toBe(1);

    clientWidth = 300;
    await act(async () => {
      resizeCallback?.();
      await new Promise((resolve) => requestAnimationFrame(resolve));
    });
    expect(lastPatchCount()).toBe(0);

    act(() => root.unmount());
  });

  it("labels a frame captured at another width as not in preview at this width", async () => {
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    const iframe = document.createElement("iframe");
    Object.defineProperty(iframe, "clientWidth", { get: () => 300 });
    vi.mocked(interactFrameForScreen).mockReturnValue(iframe);

    const container = document.createElement("div");
    const root = createRoot(container);
    await act(async () => {
      root.render(<Harness />);
      await new Promise((resolve) => requestAnimationFrame(resolve));
    });

    expect(lastPreview).toEqual({ "frame-1": "not-in-preview-width" });

    act(() => root.unmount());
  });
});
