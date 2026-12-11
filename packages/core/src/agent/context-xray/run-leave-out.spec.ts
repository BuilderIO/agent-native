import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ContextDirective } from "../../shared/context-xray.js";
import { contextLeaveOutSegmentId } from "./leave-out.js";

const loadContextLeaveOutMock = vi.hoisted(() => vi.fn());

vi.mock("../run-context.js", () => ({
  readContextDirectivesAtTurnStart: (...args: unknown[]) =>
    loadContextLeaveOutMock(...args),
}));

const { loadLeaveOutForRun } = await import("./run-leave-out.js");

function directives(...leftOut: string[]): Map<string, ContextDirective> {
  return new Map(
    leftOut.map((item) => {
      const segmentId = contextLeaveOutSegmentId(item);
      return [
        segmentId,
        {
          threadId: "anas-chat",
          segmentId,
          action: "evict",
          createdBy: "user",
          active: true,
        },
      ];
    }),
  );
}

let warn: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.clearAllMocks();
  loadContextLeaveOutMock.mockResolvedValue(directives("memory"));
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  warn.mockRestore();
});

describe("loadLeaveOutForRun", () => {
  it("reads what the owner left out of the chat, by its trimmed id", async () => {
    await expect(
      loadLeaveOutForRun("ana@example.test", "  anas-chat  "),
    ).resolves.toEqual(new Set(["memory"]));
    expect(loadContextLeaveOutMock).toHaveBeenCalledWith(
      "anas-chat",
      "ana@example.test",
    );
  });

  it("leaves nothing out without an owner or a chat", async () => {
    await expect(loadLeaveOutForRun(null, "anas-chat")).resolves.toEqual(
      new Set(),
    );
    await expect(loadLeaveOutForRun("", "anas-chat")).resolves.toEqual(
      new Set(),
    );
    await expect(
      loadLeaveOutForRun("ana@example.test", "   "),
    ).resolves.toEqual(new Set());
    await expect(
      loadLeaveOutForRun("ana@example.test", undefined),
    ).resolves.toEqual(new Set());
    await expect(loadLeaveOutForRun("ana@example.test", 42)).resolves.toEqual(
      new Set(),
    );
    expect(loadContextLeaveOutMock).not.toHaveBeenCalled();
  });

  it("sends everything when the read fails, and says why", async () => {
    loadContextLeaveOutMock.mockRejectedValueOnce(new Error("database down"));
    await expect(
      loadLeaveOutForRun("ana@example.test", "anas-chat"),
    ).resolves.toEqual(new Set());
    expect(warn).toHaveBeenCalledWith(
      "[context-xray] leave-out read skipped:",
      "database down",
    );

    loadContextLeaveOutMock.mockRejectedValueOnce("timed out");
    await expect(
      loadLeaveOutForRun("ana@example.test", "anas-chat"),
    ).resolves.toEqual(new Set());
    expect(warn).toHaveBeenLastCalledWith(
      "[context-xray] leave-out read skipped:",
      "timed out",
    );
  });
});
