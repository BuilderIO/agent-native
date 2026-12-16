import type { z } from "zod";

import type { GmailAttachmentSchema } from "../../../shared/gmail-outbox.js";

export async function encodeMailAttachments(
  files: readonly File[],
): Promise<z.infer<typeof GmailAttachmentSchema>[]> {
  return Promise.all(
    files.map(async (file) => {
      const bytes = new Uint8Array(await file.arrayBuffer());
      let binary = "";
      for (let offset = 0; offset < bytes.length; offset += 0x8000) {
        binary += String.fromCharCode(
          ...bytes.subarray(offset, offset + 0x8000),
        );
      }
      return {
        filename: file.name,
        mimeType: /^[a-z0-9!#$&^_.+-]+\/[a-z0-9!#$&^_.+-]+$/i.test(file.type)
          ? file.type
          : "application/octet-stream",
        data: btoa(binary),
      };
    }),
  );
}

export function decodeMailAttachments(
  attachments: readonly z.infer<typeof GmailAttachmentSchema>[],
): File[] {
  return attachments.map((attachment) => {
    const binary = atob(attachment.data);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index++)
      bytes[index] = binary.charCodeAt(index);
    return new File([bytes], attachment.filename, {
      type: attachment.mimeType,
    });
  });
}
