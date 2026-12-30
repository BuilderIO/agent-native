import {
  defineAction,
  fail,
  isOutsideAgentCall,
} from "@agent-native/core/action";
import { z } from "zod";

import { getDb } from "../server/db/index.js";
import {
  addDocumentComment,
  type NewDocumentComment,
  prepareDocumentComments,
  readDocumentCommentRows,
  saveDocumentComments,
} from "../server/lib/document-comment-store.js";
import { assertAgentsMayCommentOnPageId } from "./_document-agent-lock.js";
import { getNotionDocumentOwner } from "./_notion-action-utils.js";

export default defineAction({
  description:
    "Sync comments bidirectionally with Notion. Pulls new Notion comments (preserving reply threading) and pushes local ones.",
  schema: z.object({
    documentId: z.string().optional().describe("Document ID (required)"),
  }),
  http: false,
  needsApproval: (_args, ctx) => isOutsideAgentCall(ctx),
  mcpTool: "search",
  run: async (args, ctx) => {
    const documentId = args.documentId;
    if (!documentId)
      fail("--documentId is required", {
        errorCode: "action_invalid_parameters",
      });

    const {
      getNotionConnectionForOwner,
      listNotionComments,
      addNotionComment,
    } = await import("../server/lib/notion.js");
    const { getSyncLink } = await import("../server/lib/notion-sync.js");
    const owner = await getNotionDocumentOwner(documentId);
    await assertAgentsMayCommentOnPageId(documentId, ctx);

    const syncLink = await getSyncLink(documentId, owner);
    if (!syncLink) {
      return "Document is not linked to Notion. Link it first.";
    }

    const connection = await getNotionConnectionForOwner(owner);
    if (!connection) {
      return "No Notion connection. Connect to Notion first.";
    }

    const notionPageId = syncLink.remotePageId;
    const accessToken = connection.accessToken;
    const db = getDb();

    const notionComments = await listNotionComments(notionPageId, accessToken);
    // Notion can take a while; a person may have set Can view meanwhile.
    await assertAgentsMayCommentOnPageId(documentId, ctx);
    let pulled = 0;
    await prepareDocumentComments(documentId);
    const addPulled = async (comment: NewDocumentComment) => {
      if (!(await db.transaction((tx) => addDocumentComment(tx, comment))))
        fail("A comment from Notion could not be saved", { statusCode: 409 });
    };

    const existingByNotionId = new Map<
      string,
      { id: string; threadId: string; parentId: string | null }
    >();
    const existingRows = await readDocumentCommentRows(db, {
      documentId,
      pageOwner: owner,
    });
    for (const row of existingRows) {
      if (row.notionCommentId) {
        existingByNotionId.set(row.notionCommentId, {
          id: row.id,
          threadId: row.threadId,
          parentId: row.parentId,
        });
      }
    }

    const threadRootByDiscussionId = new Map<
      string,
      { id: string; threadId: string }
    >();
    for (const [notionCommentId, local] of existingByNotionId) {
      if (local.parentId === null) {
        threadRootByDiscussionId.set(notionCommentId, {
          id: local.id,
          threadId: local.threadId,
        });
      }
    }

    const topLevel = notionComments.filter(
      (nc) => !nc.discussion_id || nc.discussion_id === nc.id,
    );
    const replies = notionComments.filter(
      (nc) => nc.discussion_id && nc.discussion_id !== nc.id,
    );

    for (const nc of topLevel) {
      const text = nc.rich_text.map((r) => r.plain_text).join("");
      if (!text) continue;
      if (existingByNotionId.has(nc.id)) continue;

      const id = Math.random().toString(36).slice(2, 14);
      await addPulled({
        id,
        documentId,
        threadId: id,
        parentId: null,
        content: text,
        authorEmail: "notion@sync",
        authorName: "Notion",
        notionCommentId: nc.id,
        notionDiscussionId: nc.discussion_id ?? nc.id,
      });
      pulled++;
      threadRootByDiscussionId.set(nc.discussion_id ?? nc.id, {
        id,
        threadId: id,
      });
    }

    for (const nc of replies) {
      const text = nc.rich_text.map((r) => r.plain_text).join("");
      if (!text) continue;
      if (existingByNotionId.has(nc.id)) continue;

      const root = threadRootByDiscussionId.get(nc.discussion_id!);
      if (!root) {
        const id = Math.random().toString(36).slice(2, 14);
        await addPulled({
          id,
          documentId,
          threadId: id,
          parentId: null,
          content: text,
          authorEmail: "notion@sync",
          authorName: "Notion",
          notionCommentId: nc.id,
          notionDiscussionId: nc.discussion_id ?? null,
        });
        pulled++;
        continue;
      }

      const id = Math.random().toString(36).slice(2, 14);
      await addPulled({
        id,
        documentId,
        threadId: root.threadId,
        parentId: root.id,
        content: text,
        authorEmail: "notion@sync",
        authorName: "Notion",
        notionCommentId: nc.id,
        notionDiscussionId: nc.discussion_id ?? null,
      });
      pulled++;
    }

    const comments = await readDocumentCommentRows(db, {
      documentId,
      pageOwner: owner,
    });
    const pageBodyComments = comments.filter(({ fieldId }) => fieldId === null);
    const unsortedLocalComments = pageBodyComments.filter(
      ({ notionCommentId, resolved }) => notionCommentId === null && !resolved,
    );
    const localComments = [
      ...unsortedLocalComments.filter((c) => c.parentId === null),
      ...unsortedLocalComments.filter((c) => c.parentId !== null),
    ];
    let pushed = 0;

    const rootDiscussionIdByThreadId = new Map<string, string | null>();

    for (const lc of localComments) {
      const isReply = lc.parentId !== null;
      let discussionId: string | null = null;

      if (isReply) {
        if (rootDiscussionIdByThreadId.has(lc.threadId)) {
          discussionId = rootDiscussionIdByThreadId.get(lc.threadId) ?? null;
        } else {
          const thread = await readDocumentCommentRows(db, {
            documentId,
            threadId: lc.threadId,
            pageOwner: owner,
          });
          const root = thread.find(({ parentId }) => parentId === null);
          discussionId = root?.notionDiscussionId ?? null;
          rootDiscussionIdByThreadId.set(lc.threadId, discussionId);
        }
      }

      const created = await addNotionComment(
        notionPageId,
        lc.content,
        accessToken,
        discussionId,
      );
      if (created) {
        await db.transaction(async (tx) => {
          const sent = await readDocumentCommentRows(
            tx,
            { documentId, ids: [lc.id], pageOwner: owner },
            "wait",
          );
          await saveDocumentComments(
            tx,
            documentId,
            sent.map((comment) => ({
              ...comment,
              notionCommentId: created.id,
              notionDiscussionId: created.discussionId,
            })),
          );
        });
        if (!isReply) {
          rootDiscussionIdByThreadId.set(lc.threadId, created.discussionId);
        }
        pushed++;
      }
    }

    return { pulled, pushed };
  },
});
