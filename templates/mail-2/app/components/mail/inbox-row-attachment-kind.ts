import type {
  InboxAttachmentMetadata,
  InboxThreadItem,
} from "../../../shared/inbox-threads";

export function isCalendarInviteAttachment(
  attachment: InboxAttachmentMetadata,
) {
  const mimeType = attachment.mimeType?.toLowerCase() ?? "";
  return (
    mimeType.startsWith("text/calendar") ||
    mimeType.startsWith("application/ics") ||
    attachment.filename.toLowerCase().endsWith(".ics")
  );
}

export function inboxRowFiles(item: InboxThreadItem) {
  return (item.attachmentMetadata ?? []).filter(
    (attachment) => !isCalendarInviteAttachment(attachment),
  );
}

// Rows with a known attachment list distinguish files from invites; a row
// that only carries the boolean flag keeps the paperclip.
export function inboxRowAttachmentGlyph(
  item: InboxThreadItem,
): "attachment" | "calendar" | null {
  if (!item.hasAttachments) return null;
  const metadata = item.attachmentMetadata;
  if (!metadata?.length) return "attachment";
  return inboxRowFiles(item).length ? "attachment" : "calendar";
}
