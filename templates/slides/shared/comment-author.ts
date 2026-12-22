// Widget callers are the signed-in person clicking inside an embedded view; every other caller acts on their behalf.
const PERSON_CALLERS = new Set(["frontend", "mcp-widget", "mcp-widget-write"]);

export const AGENT_AUTHOR_NAME = "AI Agent";

export function commentAuthorKind(
  caller: string | undefined,
): "agent" | "person" {
  return caller === undefined || PERSON_CALLERS.has(caller)
    ? "person"
    : "agent";
}

// The agent runs as the signed-in user, so its reactions need their own key or the user's toggle would remove them.
export function commentActorKey(
  caller: string | undefined,
  email: string,
): string {
  return commentAuthorKind(caller) === "agent" ? `agent:${email}` : email;
}
