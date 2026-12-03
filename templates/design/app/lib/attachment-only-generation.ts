import { ATTACHMENT_ONLY_MESSAGE } from "@agent-native/core/shared";

import type { UploadedFile } from "@/components/editor/PromptDialog";

export { ATTACHMENT_ONLY_MESSAGE };

/**
 * Whether a new design was started with a file and no typed request. Images
 * alone keep the reference-image flow; typed text always wins.
 */
export function isAttachmentOnlyGeneration(
  prompt: string | undefined,
  files: readonly Pick<UploadedFile, "type">[],
): boolean {
  if (prompt && prompt.trim().length > 0) return false;
  return files.some((file) => !file.type?.startsWith("image/"));
}

/**
 * The attached file may be a spec for this design or only reference material,
 * and the shared attachment-only rule decides which, so generation directives
 * must not run ahead of that decision.
 */
export const ATTACHMENT_ONLY_DIRECTIVE =
  "The user attached a file with no typed request. Follow the directives below only if the attached text is a task asking you to create or change this design. If it is reference material or unclear, summarize it and ask what they want; do not call generation, edit, or question actions yet.";
