// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  callAction: vi.fn(),
  appPath: vi.fn((path: string) => `/design-app${path}`),
  rememberRouteChunkRecoveryNavigation: vi.fn(),
}));
vi.mock("@agent-native/core/client/hooks", () => ({
  callAction: mocks.callAction,
}));
vi.mock("@agent-native/core/client/api-path", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@agent-native/core/client/api-path")
  >()),
  appPath: (path: string) => mocks.appPath(path),
}));
vi.mock("@agent-native/core/client/route-chunk-recovery", () => ({
  rememberRouteChunkRecoveryNavigation: (path: string) =>
    mocks.rememberRouteChunkRecoveryNavigation(path),
}));

import {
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
  mocks.callAction.mockReset();
  mocks.appPath.mockClear();
  mocks.rememberRouteChunkRecoveryNavigation.mockReset();
  mocks.callAction.mockImplementation(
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

describe("navigateToDesignEditor", () => {
  it("remembers the mounted route before navigating", async () => {
    const { navigateToDesignEditor } = await import("./design-open-prefetch");
    expect(navigateToDesignEditor).toBeTypeOf("function");
    if (typeof navigateToDesignEditor !== "function") return;

    const navigate = vi.fn();
    const path = "/design/design-a?editorView=overview";
    const options = { replace: true };
    navigateToDesignEditor(navigate, path, options);

    expect(mocks.appPath).toHaveBeenCalledWith(path);
    expect(mocks.rememberRouteChunkRecoveryNavigation).toHaveBeenCalledWith(
      `/design-app${path}`,
    );
    expect(navigate).toHaveBeenCalledWith(path, options);
    expect(
      mocks.rememberRouteChunkRecoveryNavigation.mock.invocationCallOrder[0],
    ).toBeLessThan(navigate.mock.invocationCallOrder[0]);
  });
});

describe("warmDesignOpen", () => {
  it("reads the metadata and the first screen's source once", async () => {
    warmDesignOpen("design-a");
    warmDesignOpen("design-a");
    await vi.advanceTimersByTimeAsync(0);
    expect(mocks.callAction).toHaveBeenCalledTimes(2);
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
    mocks.callAction.mockResolvedValueOnce({
      files: [{ ...html("big"), contentBytes: 5 * 1024 * 1024 }],
    });
    warmDesignOpen("design-c");
    await vi.advanceTimersByTimeAsync(0);
    expect(mocks.callAction).toHaveBeenCalledTimes(1);
  });

  it("leaves no warm entry when the read fails", async () => {
    mocks.callAction.mockRejectedValueOnce(new Error("offline"));
    warmDesignOpen("design-d");
    await vi.advanceTimersByTimeAsync(0);
    expect(warmedDesignRead("design-d", false)).toEqual({});
  });
});
