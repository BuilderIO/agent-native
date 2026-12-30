// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";

import { serverMovedPastPendingEdit } from "../editor-state";
import { reloadOutOfDateFrame } from "./observe-collab-text";

const page = (a: string, b: string) =>
  `<!DOCTYPE html>\n<html><head></head><body><p data-agent-native-node-id="a">${a}</p><p data-agent-native-node-id="b">${b}</p></body></html>`;

describe("reloadOutOfDateFrame", () => {
  it("saves the merged frame through the editor's save path", async () => {
    const applyFileContentUpdate = vi.fn(() => ({ status: "accepted" }));
    const newer = page("one", "agent");
    await reloadOutOfDateFrame({
      fileId: "badged",
      readLiveFileContent: async () => newer,
      pendingLocalFileContentsRef: {
        current: new Map([
          [
            "badged",
            {
              content: page("mine", "two"),
              baseContent: page("one", "two"),
              startedAt: 0,
            },
          ],
        ]),
      },
      cancelQueuedFileContentSave: vi.fn(),
      queueFileContentSave: vi.fn(),
      applyFileContentUpdate,
      setFileOutOfDate: vi.fn(),
      outOfDateMarksRef: { current: new Map() },
    });
    expect(applyFileContentUpdate).toHaveBeenCalledWith(
      "badged",
      page("mine", "agent"),
      expect.objectContaining({
        sourceBaseContent: newer,
        immediateSave: true,
      }),
    );
  });

  it("puts the queued save back when the save path refuses the frame", async () => {
    const queued = { id: "f", content: page("mine", "two") };
    const queueFileContentSave = vi.fn();
    await reloadOutOfDateFrame({
      fileId: "f",
      readLiveFileContent: async () => page("one", "agent"),
      pendingLocalFileContentsRef: {
        current: new Map([
          [
            "f",
            {
              content: queued.content,
              baseContent: page("one", "two"),
              startedAt: 0,
            },
          ],
        ]),
      },
      cancelQueuedFileContentSave: () => queued as never,
      queueFileContentSave,
      applyFileContentUpdate: () => ({ status: "refused" }),
      setFileOutOfDate: vi.fn(),
      outOfDateMarksRef: { current: new Map() },
    });
    expect(queueFileContentSave).toHaveBeenCalledWith(
      "f",
      queued.content,
      queued,
    );
  });

  it("bases a new pending edit on the read frame and keeps a later flag", async () => {
    const newer = page("one", "agent");
    const pendingLocalFileContentsRef = { current: new Map() };
    const outOfDateMarksRef = { current: new Map<string, number>() };
    const setFileOutOfDate = vi.fn();
    await reloadOutOfDateFrame({
      fileId: "f",
      readLiveFileContent: async () => {
        outOfDateMarksRef.current.set("f", 1);
        return newer;
      },
      pendingLocalFileContentsRef,
      cancelQueuedFileContentSave: vi.fn(),
      queueFileContentSave: vi.fn(),
      applyFileContentUpdate: () => {
        pendingLocalFileContentsRef.current.set("f", { baseContent: "old" });
        return { status: "accepted" };
      },
      setFileOutOfDate,
      outOfDateMarksRef,
    });
    expect(pendingLocalFileContentsRef.current.get("f").baseContent).toBe(
      newer,
    );
    expect(setFileOutOfDate).not.toHaveBeenCalled();
  });
});

describe("serverMovedPastPendingEdit", () => {
  it("flags someone else's newer server frame, not the edit or its base", () => {
    const pending = {
      content: "mine",
      baseContent: "base",
      baseUpdatedAt: "1",
      startedAt: 0,
    };
    const moved = (content: string) =>
      serverMovedPastPendingEdit(pending, { content, updatedAt: "2" });
    expect([moved("agent"), moved("mine"), moved("base")]).toEqual([
      true,
      false,
      false,
    ]);
  });
});
