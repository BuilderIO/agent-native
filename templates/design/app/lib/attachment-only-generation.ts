import { ATTACHMENT_ONLY_MESSAGE } from "@agent-native/core/shared";

import type { UploadedFile } from "@/components/editor/PromptDialog";
import { isVisualImageAttachment } from "@/lib/chat-image-attachments";

export { ATTACHMENT_ONLY_MESSAGE };

type AttachmentOnlyFile = Pick<UploadedFile, "type"> &
  Partial<Pick<UploadedFile, "originalName" | "filename">>;

export function isAttachmentOnlyGeneration(
  prompt: string | undefined,
  files: readonly AttachmentOnlyFile[],
): boolean {
  const trimmedPrompt = prompt?.trim();
  if (trimmedPrompt && trimmedPrompt !== ATTACHMENT_ONLY_MESSAGE) return false;
  return files.some((file) => !isVisualImageAttachment(file));
}

export function resolveAttachmentOnlyGenerationPrompt(
  prompt: string,
  files: readonly AttachmentOnlyFile[],
) {
  const attachmentOnly = isAttachmentOnlyGeneration(prompt, files);
  return {
    attachmentOnly,
    message: attachmentOnly ? ATTACHMENT_ONLY_MESSAGE : prompt,
    directivePrompt: attachmentOnly ? "" : prompt,
  };
}

export const ATTACHMENT_ONLY_DIRECTIVE =
  "The user attached a file with no typed request. Follow the directives below only if the attached text is a task asking you to create or change this app or design. If it is reference material or unclear, summarize it and ask what they want; do not call generation, edit, or question actions yet.";
