import { createHash } from "node:crypto";

import type { z } from "zod";

import type { GmailAttachmentSchema } from "../../shared/gmail-outbox.js";

export function gmailAttachmentFingerprint(
  attachments: readonly z.infer<typeof GmailAttachmentSchema>[],
): string {
  const hash = createHash("sha256");
  for (const attachment of attachments) {
    hash.update(
      JSON.stringify([
        attachment.filename,
        attachment.mimeType.toLowerCase(),
        attachment.data.length,
      ]),
    );
    hash.update(attachment.data);
  }
  return hash.digest("hex");
}
