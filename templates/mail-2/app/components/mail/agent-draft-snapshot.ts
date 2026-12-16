import type { LocalMailDraft } from "./LocalCompose";
import type { MailComposeMode } from "./use-workspace-compose-navigation";
import type { GmailDraftThreading } from "./workspace-composer-shortcut";

export interface AgentDraftSnapshot {
  draft: LocalMailDraft;
  cc: string[];
  bcc: string[];
  from?: string | undefined;
  attachments: File[];
  pendingRecipients: { to: string; cc: string; bcc: string };
  mode: MailComposeMode;
  threading: GmailDraftThreading | null;
  providerMessageId: string | null;
  providerAttachmentFingerprint: string | null;
}

export function copyAgentDraftSnapshot(
  value: AgentDraftSnapshot,
): AgentDraftSnapshot {
  return {
    ...value,
    draft: { ...value.draft },
    cc: [...value.cc],
    bcc: [...value.bcc],
    attachments: [...value.attachments],
    pendingRecipients: { ...value.pendingRecipients },
    threading: value.threading ? { ...value.threading } : null,
  };
}

export function sameAgentDraftSnapshot(
  left: AgentDraftSnapshot | null,
  right: AgentDraftSnapshot,
): boolean {
  if (!left || left.attachments.length !== right.attachments.length)
    return false;
  if (
    !left.attachments.every((file, index) => file === right.attachments[index])
  )
    return false;
  const { attachments: _leftAttachments, ...leftContent } = left;
  const { attachments: _rightAttachments, ...rightContent } = right;
  return JSON.stringify(leftContent) === JSON.stringify(rightContent);
}

export function acknowledgedProviderSnapshot(
  saved: AgentDraftSnapshot,
  messageId: string,
  attachmentFingerprint: string | null,
): AgentDraftSnapshot {
  return copyAgentDraftSnapshot({
    ...saved,
    pendingRecipients: { to: "", cc: "", bcc: "" },
    providerMessageId: messageId,
    providerAttachmentFingerprint: attachmentFingerprint,
  });
}
