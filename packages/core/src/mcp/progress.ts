export const MCP_PROGRESS_HEARTBEAT_MS = 15_000;
// Past this the heartbeat stops, so a call that never settles meets the
// client's own timeout instead of waiting for the platform to kill it.
export const MCP_PROGRESS_HEARTBEAT_LIMIT_MS = 10 * 60_000;

export interface McpProgressUpdate {
  message?: string;
  progress?: number;
  total?: number;
}

interface McpProgressRequest {
  mcpReq: {
    _meta?: unknown;
    notify: (notification: {
      method: "notifications/progress";
      params: Record<string, unknown>;
    }) => Promise<void>;
  };
}

/**
 * Runs `run` with a progress reporter bound to the request's `progressToken`.
 * Notifications go out on the request's own stream, which the transport
 * upgrades to SSE on the first one, and a heartbeat keeps the stream alive for
 * clients that time out on silence. Without a token the reporter is absent and
 * nothing is sent.
 */
export async function withMcpProgress<T>(
  ctx: McpProgressRequest,
  run: (
    reportProgress: ((update: McpProgressUpdate) => void) | undefined,
  ) => Promise<T>,
  heartbeatMs = MCP_PROGRESS_HEARTBEAT_MS,
): Promise<T> {
  const token = (ctx.mcpReq._meta as { progressToken?: unknown } | undefined)
    ?.progressToken;
  if (typeof token !== "string" && typeof token !== "number")
    return run(undefined);

  let last = 0;
  let settled = false;
  let timer: ReturnType<typeof setInterval> | undefined;
  const stop = () => {
    if (timer) clearInterval(timer);
    timer = undefined;
  };
  const report = ({ message, progress, total }: McpProgressUpdate) => {
    if (settled) return;
    last =
      typeof progress === "number" && progress > last ? progress : last + 1;
    // The client went away or the stream closed; the call's own signal
    // reports that, so a lost progress frame must not fail the action.
    try {
      ctx.mcpReq
        .notify({
          method: "notifications/progress",
          params: {
            progressToken: token,
            progress: last,
            ...(typeof total === "number" ? { total } : {}),
            ...(message ? { message } : {}),
          },
        })
        .catch(stop);
    } catch {
      stop();
    }
  };
  const heartbeatUntil = Date.now() + MCP_PROGRESS_HEARTBEAT_LIMIT_MS;
  timer = setInterval(() => {
    if (Date.now() >= heartbeatUntil) stop();
    else report({ message: "still running" });
  }, heartbeatMs);
  try {
    return await run(report);
  } finally {
    settled = true;
    stop();
  }
}
