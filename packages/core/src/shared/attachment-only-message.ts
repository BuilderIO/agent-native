/**
 * Message text of a turn with attachments and no typed text. The server fills
 * it in when the client sends none, and the framework prompt keys its
 * attachment-only rule on it, so every producer must use this exact string.
 */
export const ATTACHMENT_ONLY_MESSAGE = "Use the attached context.";

export function isAttachmentOnlyMessage(
  message: string | null | undefined,
): boolean {
  if (!message) return false;
  const trimmed = message.trim();
  if (trimmed === ATTACHMENT_ONLY_MESSAGE) return true;
  if (!trimmed.startsWith(ATTACHMENT_ONLY_MESSAGE)) return false;

  let remaining = trimmed.slice(ATTACHMENT_ONLY_MESSAGE.length).trimStart();
  let foundBlock = false;
  while (remaining) {
    const opening = /^<uploaded-text-file\b([^>]*)>/.exec(remaining);
    if (!opening) return false;
    const boundary = /(?:^|\s)boundary="([^"]+)"/.exec(opening[1])?.[1];
    const closing = boundary
      ? `</uploaded-text-file boundary="${boundary}">`
      : "</uploaded-text-file>";
    const closingIndex = remaining.indexOf(closing, opening[0].length);
    if (closingIndex < 0) return false;
    foundBlock = true;
    remaining = remaining.slice(closingIndex + closing.length).trimStart();
  }
  return foundBlock;
}
