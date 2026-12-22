import { resolveMcpClientHostId } from "../shared/mcp-connect-content.js";

/**
 * What an agent may tell the user after a full-app open. No host reports back
 * whether it rendered the app, and terminal agents repeated a plain
 * "completed" as "it is open beside our chat". Claude Code and Codex declare no
 * MCP Apps support, so for them the answer is known; their User-Agent is the
 * only client signal a 2025-era `tools/call` carries. The link itself stays in
 * the structured fields: an action chooses it, and this text is ours.
 */
export function openedAppText(
  message: string,
  hasLink: boolean,
  userAgent: string | undefined,
): string {
  const host = resolveMcpClientHostId(
    userAgent === undefined ? undefined : { userAgent },
  );
  const neverDisplays = host === "claude-code" || host === "codex";
  const status = neverDisplays
    ? "Not open: nothing is on screen, because this client does not display apps."
    : "If an app panel appeared for this call, the app is on screen there: do not open it anywhere else. If no panel appeared, it is not open.";
  if (!hasLink) {
    return `${message}\n\n${status} There is no link to open it with${neverDisplays ? ", so do not tell the user it is open" : ""}.`.trim();
  }
  const open = /\bt3-code\b/i.test(userAgent ?? "")
    ? "open the link in openLink.webUrl in your browser pane (preview_open)"
    : "pass the link in openLink.webUrl to your browser tool if you have one, never to a shell command";
  return `${message}\n\n${status} To show it${neverDisplays ? "" : " then"}, ${open}. Until that succeeds, do not tell the user it is open; give them that link.`.trim();
}
