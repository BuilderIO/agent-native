// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";

import { reloadOutOfDateFrame } from "./observe-collab-text";

const page = (a: string, b: string) =>
  `<!DOCTYPE html>\n<html><head></head><body><p data-agent-native-node-id="a">${a}</p><p data-agent-native-node-id="b">${b}</p></body></html>`;

describe("reloadOutOfDateFrame", () => {
  it("saves the merged frame through the editor's save path", async () => {
    const applyFileContentUpdate = vi.fn(() => ({ status: "accepted" }));
    const newer = page("one", "agent");
    await reloadOutOfDateFrame({
      fileId: "badged",
      activeFileId: "selected",
      ydoc: null,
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
      applyFileContentUpdate,
      setOutOfDateFileId: vi.fn(),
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
});
