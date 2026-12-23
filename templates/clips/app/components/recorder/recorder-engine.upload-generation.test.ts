import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  updateRecordingBackupMeta: vi.fn(async () => ({})),
}));

vi.mock("@/lib/recording-backup", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/recording-backup")>()),
  updateRecordingBackupMeta: mocks.updateRecordingBackupMeta,
}));

import { RecorderEngine } from "./recorder-engine";

describe("RecorderEngine recovery backup cleanup", () => {
  it("retains local recovery data until the server proves it holds every byte", async () => {
    const engine = new RecorderEngine({
      recordingId: "rec-1",
      mode: "screen",
    });
    const localChunk = new Blob(["recording"]);
    const finalizeMeta = {
      durationMs: 1_000,
      dimensions: { width: 1280, height: 720 },
      hasAudio: true,
      hasCamera: false,
    };
    const clearRecordingBackup = vi.fn();
    const internals = engine as unknown as {
      totalRecordedBytes: number;
      localChunks: Blob[];
      lastFinalizeMeta: typeof finalizeMeta | null;
      clearRecordingBackup: () => void;
      clearRecordingDataIfReady: (
        result: Record<string, unknown> | undefined,
      ) => void;
    };
    internals.localChunks = [localChunk];
    internals.totalRecordedBytes = localChunk.size;
    internals.lastFinalizeMeta = finalizeMeta;
    internals.clearRecordingBackup = clearRecordingBackup;

    internals.clearRecordingDataIfReady({ status: "processing" });

    expect(internals.localChunks).toEqual([localChunk]);
    expect(internals.lastFinalizeMeta).toBe(finalizeMeta);
    expect(clearRecordingBackup).not.toHaveBeenCalled();

    // "ready" with no proof, or a short assembly, keeps everything.
    internals.clearRecordingDataIfReady({ status: "ready" });
    await vi.waitFor(() =>
      expect(mocks.updateRecordingBackupMeta).toHaveBeenCalledWith(
        "rec-1",
        expect.objectContaining({
          state: "uploaded",
          keptAfterUpload: "unverified",
          keptAfterUploadAt: expect.any(String),
        }),
      ),
    );
    internals.clearRecordingDataIfReady({
      status: "ready",
      sourceSizeBytes: localChunk.size - 1,
      durationMs: 1_000,
    });
    expect(internals.localChunks).toEqual([localChunk]);
    expect(clearRecordingBackup).not.toHaveBeenCalled();

    internals.clearRecordingDataIfReady({
      status: "ready",
      sourceSizeBytes: localChunk.size,
      durationMs: 1_000,
    });

    expect(internals.localChunks).toEqual([]);
    expect(internals.lastFinalizeMeta).toBeNull();
    expect(clearRecordingBackup).toHaveBeenCalledOnce();
  });
});

describe("RecorderEngine upload generation fencing", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("carries each reset generation through chunks and the next reset", async () => {
    vi.stubGlobal("window", {
      setTimeout,
      clearTimeout,
      location: { pathname: "/" },
    });
    const requests: Array<{ url: string; body: unknown }> = [];
    let resetCount = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
        const url =
          typeof input === "string"
            ? input
            : input instanceof URL
              ? input.toString()
              : input.url;
        if (url.endsWith("/reset-chunks") || url.includes("operation=reset")) {
          resetCount += 1;
          requests.push({
            url,
            body: JSON.parse(typeof init?.body === "string" ? init.body : ""),
          });
          return Response.json({
            uploadMode: "buffered",
            uploadGenerationId: `generation-${resetCount}`,
          });
        }
        requests.push({ url, body: init?.body });
        return Response.json({ ok: true });
      }),
    );

    const engine = new RecorderEngine({
      recordingId: "rec-1",
      mode: "screen",
      uploadUrl: "/api/uploads/rec-1/chunk",
      abortUrl: "/api/uploads/rec-1/abort",
      resetUrl:
        "/api/clip-intake?recordingId=rec-1&operation=reset&clip_intake_id=intake_1234567890123456&clip_intake=signed-token",
    });
    const internals = engine as unknown as {
      resetUploadedChunks: (compression: null) => Promise<"buffered">;
      uploadChunk: (blob: Blob, index: number) => Promise<unknown>;
      uploadAttemptId: string | null;
    };
    internals.uploadAttemptId = "attempt-1";

    await internals.resetUploadedChunks(null);
    await internals.uploadChunk(new Blob(["first"]), 0);
    await internals.resetUploadedChunks(null);
    await internals.uploadChunk(new Blob(["second"]), 0);
    await engine.cancel();

    expect(requests[0]?.body).toMatchObject({ useGenerationFence: true });
    expect(requests[0]?.url).toContain("operation=reset");
    expect(requests[1]?.url).toContain("uploadGenerationId=generation-1");
    expect(requests[2]?.body).toMatchObject({
      useGenerationFence: true,
      uploadGenerationId: "generation-1",
    });
    expect(requests[3]?.url).toContain("uploadGenerationId=generation-2");
    expect(requests[4]).toMatchObject({
      url: "/api/uploads/rec-1/abort",
      body: JSON.stringify({
        reason: "Recording interruption has unknown cause",
        failureCode: "recording_interrupted",
        recorderStage: "idle",
        attemptId: "attempt-1",
        uploadGenerationId: "generation-2",
      }),
    });
  });

  it("reports the stage the recorder was in when it was cancelled", async () => {
    const abortBodies: Array<Record<string, unknown>> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
        if (typeof init?.body !== "string") {
          throw new Error("abort request sent no JSON body");
        }
        abortBodies.push(JSON.parse(init.body));
        return Response.json({ ok: true });
      }),
    );
    const engine = new RecorderEngine({
      recordingId: "rec-1",
      mode: "screen",
      abortUrl: "/api/uploads/rec-1/abort",
    });
    (engine as unknown as { state: string }).state = "uploading";

    await engine.cancel();

    expect(abortBodies).toEqual([
      expect.objectContaining({
        failureCode: "recording_interrupted",
        recorderStage: "uploading",
      }),
    ]);
    expect(engine.getState()).toBe("idle");
  });
});
