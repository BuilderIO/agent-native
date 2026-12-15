import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const initiatingCaller = vi.hoisted(() => ({
  email: undefined as string | undefined,
}));
vi.mock("@agent-native/core/server/request-context", () => ({
  getRequestUserEmail: () => initiatingCaller.email,
}));

const mockSignShortLivedToken = vi.hoisted(() =>
  vi.fn(() => "signed-job-token"),
);

vi.mock("@agent-native/core/server", () => ({
  AGENT_BACKGROUND_PROCESSOR_FIELD: "__agentNativeProcessor",
  AGENT_BACKGROUND_PROCESSOR_ROUTE: "route",
  AGENT_BACKGROUND_PROCESSOR_ROUTE_FIELD: "__agentNativeProcessorRoute",
  dispatchPathTargetsNetlifyBackgroundFunction: (path: string) =>
    path.startsWith("/.netlify/functions/"),
  resolveDurableBackgroundDispatchPath: (fallbackPath: string) =>
    process.env.NETLIFY === "true"
      ? "/.netlify/functions/server-agent-background"
      : fallbackPath,
  scopedAgentAccessResourceId: (kind: string, id: string) => `${kind}:${id}`,
  signShortLivedToken: mockSignShortLivedToken,
}));

import {
  dispatchPostFinalizeJob,
  POST_FINALIZE_JOB_TOKEN_KIND,
  postFinalizeJobResourceId,
  postFinalizeRunsInBackgroundFunction,
} from "./post-finalize-dispatch";

describe("post-finalize dispatch", () => {
  beforeEach(() => {
    initiatingCaller.email = undefined;
    vi.stubEnv("APP_URL", "https://clips.example");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(null, { status: 200 })),
    );
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it.each(["transcript", "meeting-finalize"] as const)(
    "binds a %s job token to its initiating caller",
    async (kind) => {
      initiatingCaller.email = "editor@example.test";
      await dispatchPostFinalizeJob({
        recordingId: "rec-1",
        kind,
        delayMs: 5000,
        retryAttempt: 1,
      });
      expect(mockSignShortLivedToken).toHaveBeenCalledWith({
        resourceId: `clips-post-finalize-job:rec-1:${kind}:caller:editor%40example.test`,
        ttlSeconds: 600,
      });
      expect(fetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          body: expect.stringContaining(
            '"requestedByEmail":"editor@example.test"',
          ),
        }),
      );
    },
  );

  it("dispatches a signed recording-scoped worker request", async () => {
    await dispatchPostFinalizeJob({
      recordingId: "rec-1",
      kind: "transcript",
    });

    expect(mockSignShortLivedToken).toHaveBeenCalledWith({
      resourceId: `${POST_FINALIZE_JOB_TOKEN_KIND}:${postFinalizeJobResourceId("rec-1", "transcript")}`,
      ttlSeconds: 600,
    });
    expect(fetch).toHaveBeenCalledWith(
      "https://clips.example/api/_agent-native-background/post-finalize-worker",
      expect.objectContaining({
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recordingId: "rec-1",
          kind: "transcript",
          token: "signed-job-token",
        }),
      }),
    );
  });

  it("preserves a configured app base path", async () => {
    vi.stubEnv("APP_URL", "https://workspace.example");
    vi.stubEnv("APP_BASE_PATH", "clips");

    await dispatchPostFinalizeJob({
      recordingId: "rec-2",
      kind: "seekable",
    });

    expect(fetch).toHaveBeenCalledWith(
      "https://workspace.example/clips/api/_agent-native-background/post-finalize-worker",
      expect.any(Object),
    );
  });

  it("passes durable retry metadata to the worker", async () => {
    await dispatchPostFinalizeJob({
      recordingId: "rec-3",
      kind: "transcript",
      delayMs: 5_000,
      retryAttempt: 1,
      regenerate: true,
      replaceImportId: "import-1",
    });

    expect(fetch).toHaveBeenCalledWith(
      "https://clips.example/api/_agent-native-background/post-finalize-worker",
      expect.objectContaining({
        body: JSON.stringify({
          recordingId: "rec-3",
          kind: "transcript",
          delayMs: 5_000,
          retryAttempt: 1,
          regenerate: true,
          replaceImportId: "import-1",
          token: "signed-job-token",
        }),
      }),
    );
  });

  it("waits for media verification dispatch acceptance without leaking the local option", async () => {
    await dispatchPostFinalizeJob({
      recordingId: "rec-media",
      kind: "media-ready",
      delayMs: 5_000,
      retryAttempt: 1,
      uploadAttemptId: "attempt-1",
      uploadGenerationId: "generation-1",
      requireAccepted: true,
    });

    expect(fetch).toHaveBeenCalledWith(
      "https://clips.example/api/_agent-native-background/post-finalize-worker",
      expect.objectContaining({
        body: JSON.stringify({
          recordingId: "rec-media",
          kind: "media-ready",
          delayMs: 5_000,
          retryAttempt: 1,
          uploadAttemptId: "attempt-1",
          uploadGenerationId: "generation-1",
          token: "signed-job-token",
        }),
      }),
    );
  });

  it("waits for meeting finalization acceptance and propagates a late failure", async () => {
    let resolveFetch!: (response: Response) => void;
    vi.stubGlobal(
      "fetch",
      vi.fn(
        () =>
          new Promise<Response>((resolve) => {
            resolveFetch = resolve;
          }),
      ),
    );

    let settled = false;
    const dispatch = dispatchPostFinalizeJob({
      recordingId: "rec-meeting",
      kind: "meeting-finalize",
      requireAccepted: true,
    }).finally(() => {
      settled = true;
    });
    await new Promise((resolve) => setTimeout(resolve, 300));

    expect(settled).toBe(false);
    resolveFetch(new Response("worker unavailable", { status: 503 }));
    await expect(dispatch).rejects.toThrow("HTTP 503");
  });

  it("bounds required worker acceptance and aborts a stalled request", async () => {
    vi.useFakeTimers();
    vi.stubEnv("NETLIFY", "true");
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise<Response>(() => {})),
    );
    const dispatch = dispatchPostFinalizeJob({
      recordingId: "rec-meeting-timeout",
      kind: "meeting-finalize",
      requireAccepted: true,
    });
    const rejection = expect(dispatch).rejects.toThrow(
      "worker acceptance timed out after 10000ms",
    );

    await vi.advanceTimersByTimeAsync(10_000);

    await rejection;
    const request = vi.mocked(fetch).mock.calls[0]?.[1];
    expect(request?.signal?.aborted).toBe(true);
  });

  it("waits for a durable function to accept a stitch, with the acceptance bound", async () => {
    vi.useFakeTimers();
    vi.stubEnv("NETLIFY", "true");
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise<Response>(() => {})),
    );
    const dispatch = dispatchPostFinalizeJob({
      recordingId: "rec-stitch",
      kind: "stitch",
      awaitDurableAcceptance: true,
    });
    const failure = dispatch.then(
      () => null,
      (error: unknown) => error,
    );

    await vi.advanceTimersByTimeAsync(10_000);

    expect(String(await failure)).toContain(
      "worker acceptance timed out after 10000ms",
    );
    expect(vi.mocked(fetch).mock.calls[0]?.[0]).toBe(
      "https://clips.example/.netlify/functions/server-agent-background",
    );
  });

  it("does not hold a stitch dispatch open for a long-lived server's inline worker", async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise<Response>(() => {})),
    );
    let settled = false;
    const dispatch = dispatchPostFinalizeJob({
      recordingId: "rec-stitch-inline",
      kind: "stitch",
      awaitDurableAcceptance: true,
    }).finally(() => {
      settled = true;
    });

    await vi.advanceTimersByTimeAsync(250);
    await dispatch;

    expect(settled).toBe(true);
    expect(vi.mocked(fetch).mock.calls[0]?.[0]).toBe(
      "https://clips.example/api/_agent-native-background/post-finalize-worker",
    );
  });

  it("leaves a stitch the durable function refused to the recovery sweep", async () => {
    vi.stubEnv("NETLIFY", "true");
    vi.mocked(fetch).mockResolvedValueOnce(new Response(null, { status: 503 }));

    await expect(
      dispatchPostFinalizeJob({
        recordingId: "rec-stitch-refused",
        kind: "stitch",
        awaitDurableAcceptance: true,
      }),
    ).rejects.toThrow("Post-finalize stitch worker returned HTTP 503");
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("knows when jobs run in a Netlify background function", () => {
    expect(postFinalizeRunsInBackgroundFunction()).toBe(false);
    vi.stubEnv("NETLIFY", "true");
    expect(postFinalizeRunsInBackgroundFunction()).toBe(true);
  });

  it("waits for slow inline worker completion without aborting it", async () => {
    vi.useFakeTimers();
    let resolveFetch!: (response: Response) => void;
    vi.stubGlobal(
      "fetch",
      vi.fn(
        () =>
          new Promise<Response>((resolve) => {
            resolveFetch = resolve;
          }),
      ),
    );

    let settled = false;
    const dispatch = dispatchPostFinalizeJob({
      recordingId: "rec-inline-slow",
      kind: "meeting-finalize",
      requireAccepted: true,
    }).finally(() => {
      settled = true;
    });

    await vi.advanceTimersByTimeAsync(10_000);

    expect(settled).toBe(false);
    expect(vi.mocked(fetch).mock.calls[0]?.[1]?.signal).toBeUndefined();
    resolveFetch(new Response(null, { status: 200 }));
    await dispatch;
  });

  it("waits for inline fallback completion after durable dispatch fast-fails", async () => {
    vi.useFakeTimers();
    vi.stubEnv("NETLIFY", "true");
    let resolveFallback!: (response: Response) => void;
    let fallbackStarted!: () => void;
    const fallbackStartedPromise = new Promise<void>((resolve) => {
      fallbackStarted = resolve;
    });
    let callCount = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(() => {
        callCount += 1;
        if (callCount === 1) {
          return Promise.resolve(new Response(null, { status: 404 }));
        }
        fallbackStarted();
        return new Promise<Response>((resolve) => {
          resolveFallback = resolve;
        });
      }),
    );

    let settled = false;
    const dispatch = dispatchPostFinalizeJob({
      recordingId: "rec-durable-fallback",
      kind: "meeting-finalize",
      requireAccepted: true,
    }).finally(() => {
      settled = true;
    });
    await fallbackStartedPromise;
    await vi.advanceTimersByTimeAsync(10_000);

    expect(settled).toBe(false);
    expect(vi.mocked(fetch).mock.calls[1]?.[1]?.signal).toBeUndefined();
    resolveFallback(new Response(null, { status: 200 }));
    await dispatch;
  });

  it("routes hosted Netlify work through the durable background function", async () => {
    vi.stubEnv("NETLIFY", "true");

    await dispatchPostFinalizeJob({
      recordingId: "rec-4",
      kind: "seekable",
    });

    expect(fetch).toHaveBeenCalledWith(
      "https://clips.example/.netlify/functions/server-agent-background",
      expect.objectContaining({
        body: JSON.stringify({
          recordingId: "rec-4",
          kind: "seekable",
          token: "signed-job-token",
          __agentNativeProcessor: "route",
          __agentNativeProcessorRoute:
            "/api/_agent-native-background/post-finalize-worker",
        }),
      }),
    );
  });

  it("falls back to the regular worker route if durable dispatch fast-fails", async () => {
    vi.stubEnv("NETLIFY", "true");
    vi.mocked(fetch)
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(new Response(null, { status: 200 }));

    await dispatchPostFinalizeJob({
      recordingId: "rec-5",
      kind: "transcript",
    });

    expect(fetch).toHaveBeenNthCalledWith(
      2,
      "https://clips.example/api/_agent-native-background/post-finalize-worker",
      expect.any(Object),
    );
  });
});
