// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const callAction = vi.hoisted(() => vi.fn());
vi.mock("@agent-native/core/client/hooks", () => ({ callAction }));

import {
  holdWarmUntilCreated,
  takeWarmSource,
  warmDesignOpen,
  warmedDesignRead,
} from "./design-open-prefetch";

const html = (id: string) => ({
  id,
  filename: "index.html",
  fileType: "html",
  contentBytes: 40,
});

beforeEach(() => {
  vi.useFakeTimers();
  callAction.mockReset();
  callAction.mockImplementation(
    async (_name: string, params: { id: string; fileId?: string }) =>
      params.fileId
        ? {
            files: [
              { id: params.fileId, content: "<p>hi</p>", updatedAt: "t1" },
            ],
          }
        : { files: [html("file-1")] },
  );
});
afterEach(() => vi.useRealTimers());

describe("warmDesignOpen", () => {
  it("does not read a design before its create commits", async () => {
    let commit!: () => void;
    holdWarmUntilCreated(
      "design-new",
      new Promise<void>((resolve) => (commit = resolve)),
    );
    warmDesignOpen("design-new");
    await vi.advanceTimersByTimeAsync(0);
    expect(callAction).not.toHaveBeenCalled();
    commit();
    await vi.advanceTimersByTimeAsync(0);
    warmDesignOpen("design-new");
    await vi.advanceTimersByTimeAsync(0);
    expect(callAction).toHaveBeenCalled();
  });

  it("reads the metadata and the first screen's source once", async () => {
    warmDesignOpen("design-a");
    warmDesignOpen("design-a");
    await vi.advanceTimersByTimeAsync(0);
    expect(callAction).toHaveBeenCalledTimes(2);
    expect(warmedDesignRead("design-a", false).initialData).toBeDefined();
    expect(warmedDesignRead("design-a", true)).toEqual({});
    await expect(takeWarmSource("design-a", "file-1")).resolves.toEqual({
      content: "<p>hi</p>",
      updatedAt: "t1",
    });
    expect(takeWarmSource("design-a", "file-1")).toBeUndefined();
  });

  it("does not guess at a source or metadata that has gone stale", async () => {
    warmDesignOpen("design-b");
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(16_000);
    expect(warmedDesignRead("design-b", false)).toEqual({});
    expect(takeWarmSource("design-b", "file-1")).toBeUndefined();
  });

  it("skips the source of a large screen", async () => {
    callAction.mockResolvedValueOnce({
      files: [{ ...html("big"), contentBytes: 5 * 1024 * 1024 }],
    });
    warmDesignOpen("design-c");
    await vi.advanceTimersByTimeAsync(0);
    expect(callAction).toHaveBeenCalledTimes(1);
  });

  it("leaves no warm entry when the read fails", async () => {
    callAction.mockRejectedValueOnce(new Error("offline"));
    warmDesignOpen("design-d");
    await vi.advanceTimersByTimeAsync(0);
    expect(warmedDesignRead("design-d", false)).toEqual({});
  });
});
