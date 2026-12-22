import { ATTACHMENT_ONLY_MESSAGE } from "@agent-native/core/shared";

import type { UploadedFile } from "@/components/editor/PromptDialog";

export { ATTACHMENT_ONLY_MESSAGE };

export function isAttachmentOnlyGeneration(
  prompt: string | undefined,
  files: readonly Pick<UploadedFile, "type">[],
): boolean {
  const trimmedPrompt = prompt?.trim();
  if (trimmedPrompt && trimmedPrompt !== ATTACHMENT_ONLY_MESSAGE) return false;
  return files.some((file) => !file.type.startsWith("image/"));
}

export const MAX_ATTACHED_TEXT_CHARS = 120_000;

export function promptWithAttachedText(
  prompt: string,
  files: readonly UploadedFile[],
  maxChars = MAX_ATTACHED_TEXT_CHARS,
): string {
  const blocks = files.flatMap((file) => {
    const text = file.textContent?.trim();
    return text
      ? [
          `Attached file "${file.originalName}"${file.textTruncated ? " (truncated)" : ""}:\n${text}`,
        ]
      : [];
  });
  if (blocks.length === 0 || prompt.length >= maxChars) return prompt;
  const typed = isAttachmentOnlyGeneration(prompt, files) ? [] : [prompt];
  const full = [...typed, ...blocks].join("\n\n");
  if (full.length <= maxChars) return full;
  const marker = "\n(truncated)";
  return full.slice(0, maxChars - marker.length) + marker;
}

export function promptTitleSource(
  prompt: string,
  files: readonly UploadedFile[],
): string {
  if (!isAttachmentOnlyGeneration(prompt, files)) return prompt;
  const text = files.find((file) => file.textContent?.trim())?.textContent;
  return text?.trim().slice(0, 2_000) ?? prompt;
}

export const ATTACHMENT_ONLY_DIRECTIVE =
  "The user attached a file with no typed request. Follow the directives below only if the attached text is a task asking you to create or change this design. If it is reference material or unclear, summarize it and ask what they want; do not call generation, edit, or question actions yet.";
