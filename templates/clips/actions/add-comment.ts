import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import { commentAttachmentsSchema } from "../server/lib/recording-comment-attachments.js";
import {
  commentIdempotencyKeySchema,
  saveRecordingComment,
} from "../server/lib/recording-comment-writes.js";

const mentionSchema = z.object({
  email: z.string().email(),
  name: z.string().trim().min(1),
});

export default defineAction({
  description:
    "Comment at a recording timestamp with text, up to five uploaded images, or both. Text supports inline Markdown and @ mentions of organization members. Omit threadId and parentId for a new thread. Pass both for a reply.",
  schema: z.object({
    recordingId: z.string().describe("Recording ID"),
    content: z
      .string()
      .default("")
      .describe("Inline Markdown without headings. Optional with an image."),
    attachments: commentAttachmentsSchema
      .optional()
      .describe("Uploaded comment images"),
    videoTimestampMs: z
      .number()
      .int()
      .min(0)
      .default(0)
      .describe(
        "Video time (ms) of the frame a new thread is about, stored as given; a reply sits at its thread's time",
      ),
    threadId: z
      .string()
      .trim()
      .min(1)
      .optional()
      .describe("Thread ID (for replies). Omit to start a new thread."),
    parentId: z
      .string()
      .trim()
      .min(1)
      .optional()
      .describe("Parent comment ID (for replies)."),
    authorName: z
      .string()
      .optional()
      .describe("Display name for the author (falls back to email local part)"),
    mentions: z
      .union([z.string(), z.array(mentionSchema).max(20)])
      .optional()
      .describe("Organization members mentioned in the comment"),
    idempotencyKey: commentIdempotencyKeySchema,
  }),
  mcpTool: "search",
  run: async (args, ctx) => {
    const saved = await saveRecordingComment(args, ctx);
    return {
      id: saved.id,
      threadId: saved.threadId,
      notified: saved.notified,
      repeated: saved.repeated,
    };
  },
});
