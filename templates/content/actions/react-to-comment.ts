import { defineAction, fail } from "@agent-native/core/action";
import { writeAppState } from "@agent-native/core/application-state";
import { getRequestUserEmail } from "@agent-native/core/server/request-context";
import { assertAccess } from "@agent-native/core/sharing";
import { z } from "zod";

import { getDb } from "../server/db/index.js";
import { documentChangeResource } from "../server/lib/document-change-resource.js";
import {
  prepareDocumentComments,
  readDocumentCommentRows,
  setDocumentCommentReaction,
} from "../server/lib/document-comment-store.js";
import { firstRow } from "../server/lib/first-row.js";
import { assertAgentsMayCommentOnPage } from "./_document-agent-lock.js";

/** A reaction is one short emoji, not free text. */
const EMOJI_PATTERN = /\p{Extended_Pictographic}|\p{Regional_Indicator}/u;

export default defineAction({
  description:
    "Add or remove your emoji reaction on a Page comment or reply. Requires comment access to the document; each person reacts with a given emoji at most once.",
  mcpTool: true,
  schema: z.object({
    documentId: z.string().min(1).describe("Document ID"),
    commentId: z.string().min(1).describe("Comment or reply ID"),
    reaction: z
      .string()
      .trim()
      .min(1)
      .max(32)
      .refine((value) => EMOJI_PATTERN.test(value), {
        message: "Reaction must be an emoji",
      })
      .describe("A single emoji, e.g. 👍"),
    active: z
      .boolean()
      .describe("true to add the reaction, false to remove it"),
  }),
  changeResource: (input) => documentChangeResource(input.documentId),
  run: async (args, ctx) => {
    const access = await assertAccess("document", args.documentId, "commenter");
    assertAgentsMayCommentOnPage(access.resource, ctx);
    const actorEmail = getRequestUserEmail();
    if (!actorEmail)
      fail("A signed-in person is required to react", {
        statusCode: 401,
        errorCode: "unauthenticated",
      });

    const db = getDb();
    await prepareDocumentComments(args.documentId);
    await db.transaction(async (tx) => {
      const comment = firstRow(
        await readDocumentCommentRows(
          tx,
          {
            documentId: args.documentId,
            ids: [args.commentId],
            pageOwner: access.resource.ownerEmail as string,
          },
          "wait",
        ),
      );
      if (!comment) {
        fail(`Comment not found: ${args.commentId}`, {
          statusCode: 404,
          errorCode: "not_found",
        });
      }
      await setDocumentCommentReaction(tx, comment, {
        actorEmail,
        reaction: args.reaction,
        active: args.active,
      });
    });

    await writeAppState("refresh-signal", { ts: Date.now() });
    return {
      commentId: args.commentId,
      reaction: args.reaction,
      active: args.active,
    };
  },
});
