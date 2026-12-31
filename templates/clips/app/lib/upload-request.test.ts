import { UPLOAD_SLICE_BYTES } from "@shared/recording-core";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  createRecordingRequest,
  uploadBlobInChunks,
  uploadChunkRequest,
  uploadChunkRequestWithRetry,
} from "./upload-request";

const recoverFinalize = vi.hoisted(() => vi.fn());

vi.mock("@agent-native/core/client/analytics", () => ({
  getAnalyticsSessionId: () => "browser-session-42",
}));
vi.mock("@shared/finalize-recovery", () => ({
  waitForAcceptedRecordingAfterFinalizeError: recoverFinalize,
}));

describe("uploadChunkRequest", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("revalidates the session and retries a 401 chunk once", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("Unauthorized", { status: 401 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ email: "owner@example.com", token: "fresh-token" }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(new Response("ok", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const body = new Uint8Array([1, 2, 3]).buffer;
    const response = await uploadChunkRequest({
      url: "/api/uploads/recording-1/chunk?index=0",
      body,
      contentType: "video/webm",
    });

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({
      method: "POST",
      credentials: "include",
      body,
    });
    expect(
      new Headers(fetchMock.mock.calls[0]?.[1]?.headers).get(
        "X-Agent-Native-Session-Id",
      ),
    ).toBe("browser-session-42");
    expect(fetchMock.mock.calls[1]?.[0]).toBe("/_agent-native/auth/session");
    expect(fetchMock.mock.calls[1]?.[1]).toMatchObject({
      cache: "no-store",
      credentials: "include",
    });
    expect(fetchMock.mock.calls[2]?.[1]).toMatchObject({
      method: "POST",
      credentials: "include",
      body,
    });
    expect(
      new Headers(fetchMock.mock.calls[2]?.[1]?.headers as HeadersInit).get(
        "Authorization",
      ),
    ).toBe("Bearer fresh-token");
    expect(
      new Headers(fetchMock.mock.calls[2]?.[1]?.headers).get(
        "X-Agent-Native-Session-Id",
      ),
    ).toBe("browser-session-42");
  });

  it("does not retry non-auth failures", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("bad request", { status: 400 }));
    vi.stubGlobal("fetch", fetchMock);

    const response = await uploadChunkRequest({
      url: "/api/uploads/recording-1/chunk?index=0",
      body: new ArrayBuffer(0),
      contentType: "video/webm",
    });

    expect(response.status).toBe(400);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("preserves the 401 when session revalidation has no token", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("Unauthorized", { status: 401 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: "Not authenticated" }), {
          status: 200,
        }),
      );
    vi.stubGlobal("fetch", fetchMock);

    const response = await uploadChunkRequest({
      url: "/api/uploads/recording-1/chunk?index=0",
      body: new ArrayBuffer(0),
      contentType: "video/webm",
    });

    expect(response.status).toBe(401);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe("uploadBlobInChunks", () => {
  const finalize = {
    durationMs: 7_000,
    width: 1920,
    height: 1080,
    hasAudio: true,
    hasCamera: false,
  };
  const upload = (blob: Blob) =>
    uploadBlobInChunks({
      blob,
      uploadChunkUrl: "/api/uploads/rec-1/chunk",
      recordingId: "rec-1",
      mimeType: "video/mp4",
      finalize,
      retryDelaysMs: [0, 0],
    });
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { "content-type": "application/json" },
    });

  afterEach(() => {
    vi.unstubAllGlobals();
    recoverFinalize.mockReset();
  });

  it("sends bounded slices and finalizes with the video's details on the last", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(json({ ok: true }))
      .mockResolvedValueOnce(json({ ok: true }))
      .mockResolvedValueOnce(json({ ok: true, status: "ready" }));
    vi.stubGlobal("fetch", fetchMock);

    const progress: number[] = [];
    await expect(
      uploadBlobInChunks({
        blob: new Blob([new Uint8Array(UPLOAD_SLICE_BYTES * 2 + 10)]),
        uploadChunkUrl: "/api/uploads/rec-1/chunk",
        recordingId: "rec-1",
        mimeType: "video/mp4",
        finalize,
        onProgress: (fraction) => progress.push(fraction),
      }),
    ).resolves.toEqual({ status: "ready" });

    const sizes = fetchMock.mock.calls.map(
      ([, init]) => (init.body as ArrayBuffer).byteLength,
    );
    expect(sizes).toEqual([UPLOAD_SLICE_BYTES, UPLOAD_SLICE_BYTES, 10]);
    const urls = fetchMock.mock.calls.map(([url]) => new URL(url, "http://x"));
    expect(urls.map((url) => url.searchParams.get("isFinal"))).toEqual([
      "0",
      "0",
      "1",
    ]);
    expect(urls[2]?.searchParams.get("durationMs")).toBe("7000");
    expect(urls[0]?.searchParams.has("durationMs")).toBe(false);
    expect(progress[progress.length - 1]).toBe(1);
  });

  it("stops at a refused chunk instead of sending the rest", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(json({ error: "too large" }, 413));
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      upload(new Blob([new Uint8Array(UPLOAD_SLICE_BYTES + 1)])),
    ).rejects.toMatchObject({ status: 413 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(recoverFinalize).not.toHaveBeenCalled();
  });

  it("reports a finalize that is waiting for storage as a failure", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(json({ ok: true, status: "waiting_storage" })),
    );

    await expect(upload(new Blob([new Uint8Array(10)]))).rejects.toThrow(
      "waiting for storage",
    );
  });

  it("reports a failed finalize the server never accepted", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          json({ status: "failed", failureReason: "no" }, 500),
        ),
    );
    recoverFinalize.mockResolvedValue(null);

    await expect(upload(new Blob([new Uint8Array(10)]))).rejects.toMatchObject({
      status: 500,
    });
    expect(recoverFinalize).toHaveBeenCalledOnce();
  });

  it("accepts a final chunk the server finalized despite a lost response", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
    recoverFinalize.mockResolvedValue({ ok: true, status: "ready" });

    await expect(upload(new Blob([new Uint8Array(10)]))).resolves.toEqual({
      status: "ready",
    });
  });

  it("retries a mid-upload 504 HTML gateway error and finishes the upload", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(json({ ok: true }))
      .mockResolvedValueOnce(
        new Response(
          "<!DOCTYPE html><html><body>504 Gateway Timeout</body></html>",
          {
            status: 504,
            headers: { "content-type": "text/html" },
          },
        ),
      )
      .mockResolvedValueOnce(json({ ok: true }))
      .mockResolvedValueOnce(json({ ok: true, status: "ready" }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      upload(new Blob([new Uint8Array(UPLOAD_SLICE_BYTES * 2 + 10)])),
    ).resolves.toEqual({ status: "ready" });
    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(recoverFinalize).not.toHaveBeenCalled();
  });
});

describe("uploadChunkRequestWithRetry", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("retries transient 504 HTML and network errors up to maxAttempts", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response("<html>504 Gateway Timeout</html>", {
          status: 504,
          headers: { "content-type": "text/html" },
        }),
      )
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce(new Response('{"ok":true}', { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const response = await uploadChunkRequestWithRetry({
      url: "/api/uploads/rec-1/chunk?index=10",
      body: new Uint8Array([1, 2, 3]).buffer,
      contentType: "video/mp4",
      retryDelaysMs: [0, 0],
    });

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("does not retry non-retryable 4xx statuses", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("too large", { status: 413 }));
    vi.stubGlobal("fetch", fetchMock);

    const response = await uploadChunkRequestWithRetry({
      url: "/api/uploads/rec-1/chunk?index=0",
      body: new ArrayBuffer(0),
      contentType: "video/mp4",
      retryDelaysMs: [0, 0],
    });

    expect(response.status).toBe(413);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("returns a 504 immediately on the final chunk so finalize recovery runs", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response("<html>504 Gateway Timeout</html>", {
        status: 504,
        headers: { "content-type": "text/html" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const response = await uploadChunkRequestWithRetry({
      url: "/api/uploads/rec-1/chunk?index=12&isFinal=1",
      body: new ArrayBuffer(0),
      contentType: "video/mp4",
      isFinal: true,
      retryDelaysMs: [0, 0],
    });

    expect(response.status).toBe(504);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("createRecordingRequest", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("retries non-intake 504 failures with fresh ids and drops timed-out ids", async () => {
    const ids = ["rec-attempt-1", "rec-attempt-2"];
    const dropRow = vi.fn().mockResolvedValue({ ok: true });
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response("<html>504 Gateway Timeout</html>", {
          status: 504,
          headers: { "content-type": "text/html" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: "rec-attempt-2",
            uploadChunkUrl: "/api/uploads/rec-attempt-2/chunk",
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      );
    vi.stubGlobal("fetch", fetchMock);

    const response = await createRecordingRequest(
      "/_agent-native/actions/create-recording",
      { title: "Demo", recordingSource: "file_upload" },
      undefined,
      {
        newId: () => ids.shift() ?? "rec-unexpected",
        dropRow,
        retryDelaysMs: [0, 0],
      },
    );

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(
      JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body)),
    ).toMatchObject({ id: "rec-attempt-1" });
    expect(
      JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body)),
    ).toMatchObject({ id: "rec-attempt-2" });
    await vi.waitFor(() =>
      expect(dropRow).toHaveBeenCalledWith("rec-attempt-1"),
    );
  });

  it("does not retry non-retryable auth failures on create-recording", async () => {
    const dropRow = vi.fn().mockResolvedValue({ ok: true });
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const response = await createRecordingRequest(
      "/_agent-native/actions/create-recording",
      { title: "Demo" },
      undefined,
      {
        newId: () => "rec-auth-1",
        dropRow,
        retryDelaysMs: [0, 0],
      },
    );

    expect(response.status).toBe(401);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(dropRow).not.toHaveBeenCalled();
  });
});
