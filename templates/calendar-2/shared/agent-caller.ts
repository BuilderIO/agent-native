const AGENT_CALLERS: ReadonlySet<string> = new Set(["tool", "mcp", "a2a"]);

export function isAgentCaller(caller: string | undefined): boolean {
  return caller !== undefined && AGENT_CALLERS.has(caller);
}

export function callerMustAsk(caller?: string): boolean {
  return caller !== "frontend";
}
