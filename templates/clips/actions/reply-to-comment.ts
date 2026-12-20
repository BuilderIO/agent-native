import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import { commentAttachmentsSchema } from "../server/lib/recording-comment-attachments.js";
import {
  commentIdempotencyKeySchema,
  saveRecordingReply,
} from "../server/lib/recording-comment-writes.js";

const mentionSchema = z.object({
  email: z.string().email(),
  name: z.string().trim().min(1),
});

export default defineAction({
  mcpApp: { compactCatalog: true },
  description:
    "Reply as the signed-in user with text, up to five uploaded images, or both. Get the comment ID from get-recording-player-data. Text supports inline Markdown and @ mentions of organization members. Returns the reply ID.",
  schema: z.object({
    commentId: z.string().describe("Comment ID to reply to"),
    content: z
      .string()
      .default("")
      .describe("Inline Markdown without headings. Optional with an image."),
    attachments: commentAttachmentsSchema
      .optional()
      .describe("Uploaded reply images"),
    authorName: z
      .string()
      .optional()
      .describe("Name to show only when the signed-in account has none"),
    mentions: z
      .union([z.string(), z.array(mentionSchema).max(20)])
      .optional()
      .describe("Organization members mentioned in the reply"),
    idempotencyKey: commentIdempotencyKeySchema,
  }),
  run: async (args, ctx) => {
    const saved = await saveRecordingReply(args, ctx);
    return {
      id: saved.id,
      threadId: saved.threadId,
      notified: saved.notified,
      repeated: saved.repeated,
      parentId: saved.parentId,
    };
  },
});
