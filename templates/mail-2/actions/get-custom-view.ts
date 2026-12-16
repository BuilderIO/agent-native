import { customViewItemIds } from "@agent-native/toolkit/app/house/custom-views";
import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import { listUndoableAutoArchiveLog } from "../server/lib/mail-auto-archive-store.js";
import {
  mailCustomViews,
  readMailCustomViewItems,
  requireCustomViewOwner,
} from "../server/lib/mail-custom-views.js";
import type { InboxThreadItem } from "../shared/inbox-threads.js";
import {
  mailCustomViewIdInputSchema,
  mailCustomViewSchema,
  type MailCustomViewResult,
} from "../shared/mail-custom-view.js";

const cachedInboxItemSchema: z.ZodType<InboxThreadItem> = z.looseObject({
  id: z.string(),
  threadId: z.string(),
  from: z.string(),
  fromEmail: z.string(),
  participantCount: z.number(),
  messageCount: z.number(),
  subject: z.string(),
  snippet: z.string(),
  date: z.string(),
  isUnread: z.boolean(),
  isStarred: z.boolean(),
  labels: z.array(z.string()),
});

export default defineAction({
  description:
    "Read a Mail Custom View and the rows available in the synced mailbox.",
  schema: mailCustomViewIdInputSchema,
  outputSchema: z.discriminatedUnion("status", [
    z.object({
      status: z.literal("ok"),
      view: mailCustomViewSchema,
      items: z.array(cachedInboxItemSchema).max(100),
    }),
    z.object({ status: z.enum(["dismissed", "expired", "not_found"]) }),
  ]),
  http: { method: "GET" },
  agentTool: false,
  mcpTool: false,
  run: async ({ viewId }): Promise<MailCustomViewResult> => {
    const ownerEmail = requireCustomViewOwner();
    const result = await mailCustomViews.read(viewId);
    if (result.status !== "ok") return { status: result.status };
    const { view } = result;
    const items = await readMailCustomViewItems(
      ownerEmail,
      view.accountEmail,
      customViewItemIds(view),
    );
    const archived = [...items.values()].filter(
      ({ labels }) => !labels.includes("INBOX"),
    );
    if (archived.length) {
      const log = await listUndoableAutoArchiveLog(ownerEmail, {
        accountEmail: view.accountEmail,
        threadIds: archived.map(({ threadId }) => threadId),
      });
      const openedAt = Date.parse(view.createdAt);
      const left = new Set(
        log.flatMap(({ threadId, createdAt }) =>
          createdAt >= openedAt ? [threadId] : [],
        ),
      );
      for (const id of left) items.delete(id);
      for (const section of view.sections)
        section.itemIds = section.itemIds.filter((id) => !left.has(id));
    }
    return { status: "ok", view, items: [...items.values()] };
  },
});
