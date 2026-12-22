// @vitest-environment happy-dom

import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const publish = vi.hoisted(() => vi.fn());
vi.mock("@agent-native/core/client/host", () => ({
  publishAppSelection: publish,
}));

import { useExcalidrawAppSelection } from "./excalidraw-app-selection";

const box = { id: "box", type: "rectangle" };

afterEach(() => {
  cleanup();
  publish.mockReset();
});

describe("useExcalidrawAppSelection", () => {
  it("publishes once per change, clears on deselect and on unmount", () => {
    const { result, unmount } = renderHook(() =>
      useExcalidrawAppSelection({
        deckId: "d",
        slideId: "s",
        active: true,
      }),
    );
    result.current([box], { box: true });
    result.current([box], { box: true });
    expect(publish).toHaveBeenCalledTimes(1);
    expect(publish).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ id: "box", documentId: "d" }),
    );

    result.current([box], {});
    expect(publish).toHaveBeenLastCalledWith(null);

    result.current([box], { box: true });
    unmount();
    expect(publish).toHaveBeenLastCalledWith(null);
  });

  it("never publishes or clears for a read-only viewer", () => {
    const { result, unmount } = renderHook(() =>
      useExcalidrawAppSelection({
        deckId: "d",
        slideId: "s",
        active: false,
      }),
    );
    result.current([box], { box: true });
    result.current([box], {});
    unmount();
    expect(publish).not.toHaveBeenCalled();
  });

  it("clears its own selection when the slide changes", () => {
    const { result, rerender } = renderHook(
      ({ slideId }) =>
        useExcalidrawAppSelection({ deckId: "d", slideId, active: true }),
      { initialProps: { slideId: "s1" } },
    );
    result.current([box], { box: true });
    rerender({ slideId: "s2" });
    expect(publish).toHaveBeenLastCalledWith(null);
  });
});
