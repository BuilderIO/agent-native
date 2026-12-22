import { afterEach, describe, expect, it, vi } from "vitest";

import { readAbortStateBeforeDeadline } from "./run-manager.js";

describe("readAbortStateBeforeDeadline", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("retries a failed read until one succeeds", async () => {
    const read = vi
      .fn<() => Promise<{ aborted: boolean }>>()
      .mockRejectedValueOnce(new Error("connection reset"))
      .mockResolvedValueOnce({ aborted: true });

    await expect(readAbortStateBeforeDeadline(read, 2_000)).resolves.toEqual({
      aborted: true,
    });
    expect(read).toHaveBeenCalledTimes(2);
  });

  it("gives up on a read still pending at the deadline", async () => {
    vi.useFakeTimers();
    const result = readAbortStateBeforeDeadline(
      () => new Promise<{ aborted: boolean }>(() => {}),
      2_000,
    );

    await vi.advanceTimersByTimeAsync(2_000);

    await expect(result).resolves.toBeNull();
  });

  it("gives up when every read fails until the deadline", async () => {
    vi.useFakeTimers();
    const read = vi
      .fn<() => Promise<{ aborted: boolean }>>()
      .mockRejectedValue(new Error("database unavailable"));
    const result = readAbortStateBeforeDeadline(read, 1_000);

    await vi.advanceTimersByTimeAsync(1_000);

    await expect(result).resolves.toBeNull();
    expect(read.mock.calls.length).toBeGreaterThan(1);
  });

  it("hands each failed read's error to the caller", async () => {
    vi.useFakeTimers();
    const first = new Error("connection reset");
    const last = new Error("database unavailable");
    const read = vi
      .fn<() => Promise<{ aborted: boolean }>>()
      .mockRejectedValueOnce(first)
      .mockRejectedValue(last);
    const failures: unknown[] = [];
    const result = readAbortStateBeforeDeadline(read, 1_000, (error) =>
      failures.push(error),
    );

    await vi.advanceTimersByTimeAsync(1_000);

    await expect(result).resolves.toBeNull();
    expect(failures[0]).toBe(first);
    expect(failures.at(-1)).toBe(last);
  });
});
