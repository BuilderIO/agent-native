import {
  AGENT_PROMPT_MAX_TEXT_FILE_BYTES,
  isInlineableAgentPromptFile,
  isPastedTextFile,
} from "@agent-native/toolkit/composer";

import type { UploadedImageAgentOptions } from "@/lib/create-deck-generation";
import { readFileAsDataUrl } from "@/lib/image-drop-to-agent";
import type { UploadedFile } from "@/lib/prompt-file-uploads";

export interface PromptChatAttachment {
  type: "file";
  name: string;
  contentType?: string;
  displayOnly?: true;
  data?: string;
  text?: string;
}
export type PromptChatSubmissionOptions = UploadedImageAgentOptions & {
  attachments: ReadonlyArray<PromptChatAttachment>;
};

export async function createPromptChatAttachments(
  attachments: ReadonlyArray<unknown> | undefined,
  uploaded: UploadedFile[],
  textFileTooLargeMessage = "attachment_too_large",
): Promise<PromptChatAttachment[]> {
  const result: PromptChatAttachment[] = [];
  let uploadedIndex = 0;

  for (const raw of attachments ?? []) {
    const attachment = raw as {
      name?: unknown;
      contentType?: unknown;
      file?: File;
    };
    const name =
      typeof attachment.name === "string"
        ? attachment.name
        : attachment.file?.name;
    if (!name) continue;

    if (isPastedTextFile(attachment.file)) {
      let text: string | undefined;
      try {
        text = await attachment.file?.text();
      } catch {
        text = undefined;
      }
      result.push({
        type: "file",
        name,
        contentType:
          typeof attachment.contentType === "string"
            ? attachment.contentType
            : "text/plain",
        displayOnly: true,
        ...(text !== undefined ? { text } : {}),
      });
      continue;
    }

    const uploadedFile = uploaded.at(uploadedIndex++);
    const isImage =
      uploadedFile?.type.startsWith("image/") ||
      Boolean(attachment.file?.type.startsWith("image/"));
    if (uploadedFile && isImage && (uploadedFile.url || uploadedFile.dataUrl)) {
      continue;
    }
    const file = attachment.file;
    if (file && isInlineableAgentPromptFile(file)) {
      if (file.size > AGENT_PROMPT_MAX_TEXT_FILE_BYTES) {
        throw new RangeError(textFileTooLargeMessage);
      }
      const contentType =
        file.type.startsWith("text/") || file.type === "image/svg+xml"
          ? file.type
          : "text/plain";
      const textFile =
        file.type === contentType
          ? file
          : new File([file], file.name, { type: contentType });
      result.push({
        type: "file",
        name,
        contentType,
        data: await readFileAsDataUrl(textFile),
      });
      continue;
    }
    const contentType =
      uploadedFile?.type ??
      (typeof attachment.contentType === "string"
        ? attachment.contentType
        : undefined);
    result.push({
      type: "file",
      name: uploadedFile?.originalName ?? name,
      ...(contentType !== undefined ? { contentType } : {}),
      displayOnly: true,
    });
  }

  return result;
}
