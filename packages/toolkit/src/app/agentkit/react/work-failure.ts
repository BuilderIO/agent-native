export function isPeerEndpointBlocked(
  code: string | undefined,
  message: string,
): boolean {
  return (
    code === "peer_endpoint_blocked" ||
    (code === "permanent_precondition" &&
      /\bcall-agent\b/i.test(message) &&
      /\bSSRF blocked\b/i.test(message))
  );
}

export function wasToolNotExecuted(tool: {
  metadata?: Record<string, unknown> | undefined;
  output?: unknown;
}): boolean {
  return (
    tool.metadata?.notExecuted === true ||
    (typeof tool.output === "string" &&
      /^Not executed: (?:[\w-]+ was called after an earlier action stopped or paused this turn\.|a private action already completed earlier in this turn,)/.test(
        tool.output,
      ))
  );
}

export function peerCallTarget(input: unknown): string | undefined {
  if (typeof input === "string") {
    try {
      input = JSON.parse(input);
    } catch {
      // coercion-ok: free-form input does not name a peer.
      return undefined;
    }
  }
  if (!input || typeof input !== "object" || !("agent" in input)) {
    return undefined;
  }
  return typeof input.agent === "string"
    ? input.agent.trim() || undefined
    : undefined;
}

/** Removes the model-facing stop wrapper from older stored peer diagnostics. */
export function peerCallDiagnostic(output: string): string {
  if (
    /^Stopped: call-agent (?:can't run yet:|cannot run until )/.test(output)
  ) {
    const delimiter = "Do not retry it with different arguments. ";
    const details = output.indexOf(delimiter);
    if (details !== -1) return output.slice(details + delimiter.length);
  }
  return output.replace(/ Do not retry this peer call during this turn\.$/, "");
}
