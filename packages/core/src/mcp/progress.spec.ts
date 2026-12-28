import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { withMcpProgress } from "./progress.js";

function fakeRequest(meta?: Record<string, unknown>) {
  const notify = vi.fn(async (_notification: unknown) => {});
  return { notify, ctx: { mcpReq: { _meta: meta, notify } } };
}

const slowAction = (ms: number) =>
  new Promise<string>((resolve) => setTimeout(() => resolve("done"), ms));

describe("withMcpProgress", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("sends increasing progress notifications before the result when the request has a progressToken", async () => {
    const { ctx, notify } = fakeRequest({ progressToken: "tok" });
    const result = withMcpProgress(ctx, async (reportProgress) => {
      reportProgress?.({ message: "starting" });
      return slowAction(40_000);
    });
    await vi.advanceTimersByTimeAsync(40_000);
    await expect(result).resolves.toBe("done");

    const sent = notify.mock.calls.map(([n]) => n) as {
      method: string;
      params: { progressToken: string; progress: number; message?: string };
    }[];
    expect(sent.every((n) => n.method === "notifications/progress")).toBe(true);
    expect(sent.map((n) => n.params.message)).toEqual([
      "starting",
      "still running",
      "still running",
    ]);
    expect(sent.every((n) => n.params.progressToken === "tok")).toBe(true);
    const progress = sent.map((n) => n.params.progress);
    expect(progress).toEqual([...progress].sort((a, b) => a - b));
    expect(new Set(progress).size).toBe(progress.length);
  });

  it("sends nothing and offers no reporter without a progressToken", async () => {
    const { ctx, notify } = fakeRequest({});
    let reporter: unknown = "unset";
    const result = withMcpProgress(ctx, async (reportProgress) => {
      reporter = reportProgress;
      return slowAction(40_000);
    });
    await vi.advanceTimersByTimeAsync(40_000);
    await expect(result).resolves.toBe("done");
    expect(reporter).toBeUndefined();
    expect(notify).not.toHaveBeenCalled();
  });

  it("stops the heartbeat once the call settles, including when it throws", async () => {
    const { ctx, notify } = fakeRequest({ progressToken: 7 });
    await withMcpProgress(ctx, async () => "fast");
    const failing = withMcpProgress(ctx, async () => {
      throw new Error("boom");
    });
    await expect(failing).rejects.toThrow("boom");
    expect(vi.getTimerCount()).toBe(0);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(notify).not.toHaveBeenCalled();
  });

  it("sends nothing when the reporter is called after the call resolved", async () => {
    const { ctx, notify } = fakeRequest({ progressToken: "tok" });
    let late: ((update: { message?: string }) => void) | undefined;
    await withMcpProgress(ctx, async (reportProgress) => {
      late = reportProgress;
      return "done";
    });
    late?.({ message: "too late" });
    expect(notify).not.toHaveBeenCalled();
  });
});
