import { EventEmitter } from "node:events";

import { afterEach, describe, expect, it, vi } from "vitest";

import { settleBuildStep } from "./build-failure-report.js";
describe("settleBuildStep", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  function watch(drainMs = 1000, waitForWrites?: (done: () => void) => void) {
    vi.useFakeTimers();
    const child = new EventEmitter();
    const handlers = {
      onError: vi.fn(),
      onSuccess: vi.fn(),
      onFailure: vi.fn(),
    };
    settleBuildStep(
      child,
      { ...handlers, ...(waitForWrites ? { waitForWrites } : {}) },
      drainMs,
    );
    return { child, handlers };
  }

  it("resolves a successful exit without waiting for close", () => {
    const { child, handlers } = watch();

    child.emit("exit", 0, null);

    expect(handlers.onSuccess).toHaveBeenCalledTimes(1);
    expect(handlers.onFailure).not.toHaveBeenCalled();
  });

  it("reports a failure on close as soon as the output has drained", () => {
    const { child, handlers } = watch();

    child.emit("exit", 2, null);
    expect(handlers.onFailure).not.toHaveBeenCalled();
    child.emit("close", 2, null);

    expect(handlers.onFailure).toHaveBeenCalledTimes(1);
    expect(handlers.onFailure).toHaveBeenCalledWith(2, null, false);

    vi.advanceTimersByTime(5000);
    expect(handlers.onFailure).toHaveBeenCalledTimes(1);
  });

  it("waits for forwarded output callbacks after the child closes", () => {
    const waitForWrites = vi.fn<(done: () => void) => void>();
    const { child, handlers } = watch(1000, waitForWrites);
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
    const { child, handlers } = watch(1000, waitForWrites);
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

  it("reports a failure at the deadline when close never comes", () => {
    const { child, handlers } = watch(1000);

    child.emit("exit", null, "SIGKILL");
    vi.advanceTimersByTime(999);
    expect(handlers.onFailure).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    child.emit("close", null, "SIGKILL");

    expect(handlers.onFailure).toHaveBeenCalledTimes(1);
    expect(handlers.onFailure).toHaveBeenCalledWith(1, "SIGKILL", true);
  });

  it("treats an exit with neither a code nor a signal as a failure", () => {
    const { child, handlers } = watch();

    child.emit("exit", null, null);
    child.emit("close", null, null);

    expect(handlers.onSuccess).not.toHaveBeenCalled();
    expect(handlers.onFailure).toHaveBeenCalledTimes(1);
    expect(handlers.onFailure).toHaveBeenCalledWith(1, null, false);
  });

  it("reports a spawn error once and ignores the close that follows", () => {
    const { child, handlers } = watch();
    const err = Object.assign(new Error("spawn nope ENOENT"), {
      code: "ENOENT",
    });

    child.emit("error", err);
    child.emit("close", -2, null);
    child.emit("exit", 1, null);
    vi.advanceTimersByTime(5000);

    expect(handlers.onError).toHaveBeenCalledTimes(1);
    expect(handlers.onError).toHaveBeenCalledWith(err);
    expect(handlers.onFailure).not.toHaveBeenCalled();
    expect(handlers.onSuccess).not.toHaveBeenCalled();
  });

  it("keeps the exit code when an error arrives after exit, on close", () => {
    const { child, handlers } = watch();

    child.emit("exit", 1, null);
    child.emit("error", new Error("late"));
    expect(handlers.onFailure).not.toHaveBeenCalled();
    child.emit("close", 1, null);
    vi.advanceTimersByTime(5000);

    expect(handlers.onError).not.toHaveBeenCalled();
    expect(handlers.onFailure).toHaveBeenCalledTimes(1);
    expect(handlers.onFailure).toHaveBeenCalledWith(1, null, false);
  });

  it("keeps the exit code when an error arrives after exit, at the deadline", () => {
    const { child, handlers } = watch(1000);

    child.emit("exit", 3, null);
    child.emit("error", new Error("late"));
    vi.advanceTimersByTime(1000);
    child.emit("close", 3, null);

    expect(handlers.onError).not.toHaveBeenCalled();
    expect(handlers.onFailure).toHaveBeenCalledTimes(1);
    expect(handlers.onFailure).toHaveBeenCalledWith(3, null, true);
  });

  it("reports an error before exit once, not the failed exit after it", () => {
    const { child, handlers } = watch();

    child.emit("error", new Error("early"));
    child.emit("error", new Error("again"));
    child.emit("exit", 1, null);
    child.emit("close", 1, null);
    vi.advanceTimersByTime(5000);

    expect(handlers.onError).toHaveBeenCalledTimes(1);
    expect(handlers.onFailure).not.toHaveBeenCalled();
  });
});
