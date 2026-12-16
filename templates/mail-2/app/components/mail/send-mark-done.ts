import type { MailComposeMode } from "./use-workspace-compose-navigation";

export function sendThreadToMarkDone({
  markDone,
  composeMode,
  replyThreadId,
  sourceThreadId,
}: {
  markDone: boolean;
  composeMode: MailComposeMode;
  replyThreadId?: string | null | undefined;
  sourceThreadId?: string | null | undefined;
}) {
  if (!markDone) return null;
  if (composeMode === "reply") return replyThreadId ?? null;
  if (composeMode === "forward") return sourceThreadId ?? null;
  return null;
}
