/**
 * Message text of a turn with attachments and no typed text. The server fills
 * it in when the client sends none, and the framework prompt keys its
 * attachment-only rule on it, so every producer must use this exact string.
 */
export const ATTACHMENT_ONLY_MESSAGE = "Use the attached context.";
