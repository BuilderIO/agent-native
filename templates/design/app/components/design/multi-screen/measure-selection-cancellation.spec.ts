// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";

import { requestSelectionMeasurement } from "./measure-selection";

vi.mock("../design-canvas/native-public-worker-preview", () => ({}));

describe("requestSelectionMeasurement cancellation", () => {
  it.each(["in-flight", "retry delay"])(
    "stops obsolete requests during %s",
    async (phase) => {
      vi.useFakeTimers();
      try {
        const postMessage = vi.fn();
        const target = { postMessage } as unknown as Window;
        const controller = new AbortController();
        const promise = requestSelectionMeasurement({
          targetWindows: () => [target],
          screenId: "screen-1",
          timeoutMs: 40,
          retryDelayMs: 40,
          signal: controller.signal,
        });
        if (phase === "retry delay") await vi.advanceTimersByTimeAsync(40);
        controller.abort();
        await vi.advanceTimersByTimeAsync(500);
        expect(await promise).toBeNull();
        expect(postMessage).toHaveBeenCalledTimes(1);
      } finally {
        vi.useRealTimers();
      }
    },
  );
});
