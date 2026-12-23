import { EventEmitter } from "node:events";

import { afterEach, describe, expect, it, vi } from "vitest";

import { settleBuildStep } from "./build-failure-report.js";

describe("settleBuildStep", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  function watch(waitForWrites: (done: () => void) => void) {
    vi.useFakeTimers();
    const child = new EventEmitter();
    const handlers = {
      onError: vi.fn(),
      onSuccess: vi.fn(),
      onFailure: vi.fn(),
    };
    settleBuildStep(child, { ...handlers, waitForWrites }, 1000);
    return { child, handlers };
  }

  it("waits for forwarded output callbacks after the child closes", () => {
    const waitForWrites = vi.fn<(done: () => void) => void>();
    const { child, handlers } = watch(waitForWrites);
    child.emit("exit", 3, null);
    child.emit("close", 3, null);
    vi.advanceTimersByTime(300);
    expect(handlers.onFailure).not.toHaveBeenCalled();
    expect(waitForWrites).toHaveBeenCalledOnce();
    waitForWrites.mock.calls[0]?.[0]();
    expect(handlers.onFailure).toHaveBeenCalledWith(3, null, false);
    vi.advanceTimersByTime(1000);
    expect(handlers.onFailure).toHaveBeenCalledTimes(1);
  });

  it("shares the exit deadline with blocked writes without marking complete child output partial", () => {
    const waitForWrites = vi.fn<(done: () => void) => void>();
    const { child, handlers } = watch(waitForWrites);
    child.emit("exit", 4, null);
    vi.advanceTimersByTime(700);
    child.emit("close", 4, null);
    vi.advanceTimersByTime(299);
    expect(handlers.onFailure).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(handlers.onFailure).toHaveBeenCalledWith(4, null, false);
    expect(waitForWrites).toHaveBeenCalledOnce();
    waitForWrites.mock.calls[0]?.[0]();
    expect(handlers.onFailure).toHaveBeenCalledTimes(1);
  });
});
