import { resolveMcpClientHostId } from "../shared/mcp-connect-content.js";

/**
 * What an agent may tell the user after a full-app open. No host reports back
 * whether it rendered the app, and terminal agents repeated a plain
 * "completed" as "it is open beside our chat". Claude Code and Codex declare no
 * MCP Apps support, so for them the answer is known; their User-Agent is the
 * only client signal a 2025-era `tools/call` carries.
 */
export function openedAppText(
  message: string,
  url: string | undefined,
  userAgent: string | undefined,
): string {
  const host = resolveMcpClientHostId(
    userAgent === undefined ? undefined : { userAgent },
  );
  const status =
    host === "claude-code" || host === "codex"
      ? "Not open: nothing is on screen, because this client does not display apps."
      : "Not confirmed open: it is on screen only if this client displayed an app panel for this call.";
  if (url === undefined) {
    return `${message} ${status} There is no link to open it with, so do not tell the user it is open.`.trim();
  }
  const open = /\bt3-code\b/i.test(userAgent ?? "")
    ? "open the link in your browser pane (preview_open)"
    : "pass the link to your browser tool if you have one, never to a shell command";
  return `${message} ${status} To show it, ${open}. Until that succeeds, do not tell the user it is open; give them the link to open it: ${url}`.trim();
}
