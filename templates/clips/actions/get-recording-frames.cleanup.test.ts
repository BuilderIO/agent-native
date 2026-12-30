import { expect, it, vi } from "vitest";

const cleanup = vi.hoisted(() => vi.fn());
vi.mock("@agent-native/core/server/request-context", () => ({
  getRequestUserEmail: () => null,
}));
vi.mock("../server/lib/public-agent-context.js", () => ({
  resolvePublicAgentAccess: async () => ({
    ok: true,
    access: {
      recording: {
        id: "rec-1",
        title: "Clip",
        status: "ready",
        kind: "video",
        editsJson: "{}",
        durationMs: 60000,
        videoFormat: "webm",
        videoUrl: "/api/video/rec-1",
      },
    },
  }),
}));
vi.mock("../server/lib/agent-frame-load.js", () => ({
  createAgentFrameMediaSource: () => ({ cleanup }),
  loadAgentFrame: async (_recording: unknown, atMs: number) => ({
    frame: Uint8Array.of(0xff, 0xd8, 0xff, 0xd9),
    atMs,
    moved: false,
  }),
}));
vi.mock("../server/lib/agent-frame-store.js", () => ({
  clampAgentFrameAtMs: (atMs: number) => atMs,
  recommendedAgentFrames: async () => [],
}));

import action from "./get-recording-frames.js";

it("reports cleanup failure separately from extraction after producing a frame", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    cleanup.mockRejectedValueOnce(
      Object.assign(new Error("/private/temp/path"), { code: "EACCES" }),
    );
    await expect(
      action.run({ recordingId: "rec-1", atMs: [1000] }),
    ).rejects.toMatchObject({
      errorCode: "frame_extraction_failed",
      statusCode: 502,
      details: {
        failureKind: "cleanup",
        error: "Recording media cleanup failed.",
        nextStep: expect.any(String),
      },
    });
    expect(cleanup).toHaveBeenCalledOnce();
    expect(log.mock.calls).toEqual([
      ["[agent-frame] Media cleanup failed.", "EACCES"],
    ]);
  } finally {
    log.mockRestore();
  }
});
