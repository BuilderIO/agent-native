import { randomUUID } from "node:crypto";

import { defineAction, fail } from "@agent-native/core/action";
import {
  readAppStateForCurrentTab,
  writeAppStateForCurrentTab,
} from "@agent-native/core/application-state";
import { z } from "zod";

import {
  MAIL_VISIBLE_THREADS_APP_STATE_KEY,
  mailVisibleThreadsSchema,
} from "../shared/mail-match.js";
import {
  MAIL_MULTI_SELECTION_APP_STATE_KEY,
  MAIL_MULTI_SELECTION_MAX_THREADS,
  uniqueThreadIds,
} from "../shared/mail-multi-selection.js";

export default defineAction({
  description: `Highlight the specific emails a list answer identifies by setting the multi-selection (the same as the user Cmd-clicking rows). When the user asks to show the matching conversations, call this before your final response with exactly the thread IDs you named from list-mail-for-chat, up to ${MAIL_MULTI_SELECTION_MAX_THREADS}. Only thread IDs in the open Mail list are accepted. For a request scoped to this view or the current list, call view-screen once for navigation.splitId, pass that split to list-mail-for-chat, and select only the IDs its scoped result returns. If an ID is refused as outside the open list, do not claim it was highlighted. An empty list clears the highlight. It changes only the selection: nothing is opened, archived or sent.`,
  schema: z.object({
    accountEmail: z
      .email()
      .optional()
      .describe(
        "Mailbox from the search results when selecting them on the open list.",
      ),
    threadIds: z
      .array(z.string().trim().min(1).max(256))
      .max(MAIL_MULTI_SELECTION_MAX_THREADS)
      .describe(
        "Thread IDs to highlight, taken from list-mail-for-chat results; empty clears the selection.",
      ),
  }),
  outputSchema: z.object({
    selectedThreadIds: z.array(z.string()),
    count: z.number().int(),
  }),
  mcpTool: "search",
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  },
  run: async ({ accountEmail, threadIds }) => {
    const ids = uniqueThreadIds(threadIds);
    let selectedAccount: string | undefined;
    if (ids.length) {
      const list = mailVisibleThreadsSchema.safeParse(
        await readAppStateForCurrentTab(MAIL_VISIBLE_THREADS_APP_STATE_KEY),
      );
      const openList = list.success ? list.data : undefined;
      if (
        !openList ||
        (accountEmail &&
          accountEmail.toLowerCase() !== openList.accountEmail.toLowerCase()) ||
        ids.some((id) => !openList.threadIds.includes(id))
      ) {
        fail(
          "Only conversations in the open Mail list can be highlighted. Scope list-mail-for-chat to the open view and select from its returned rows.",
          {
            errorCode: "mail_selection_out_of_scope",
            statusCode: 409,
            details: {
              accountEmail: openList?.accountEmail ?? null,
              visibleThreadIds: openList?.threadIds ?? [],
            },
          },
        );
      }
      selectedAccount = openList.accountEmail.toLowerCase();
    }
    const selection = {
      threadIds: ids,
      source: "agent",
      requestId: randomUUID(),
      ...(selectedAccount ? { accountEmail: selectedAccount } : {}),
    };
    await writeAppStateForCurrentTab(
      MAIL_MULTI_SELECTION_APP_STATE_KEY,
      selection,
    );
    return { selectedThreadIds: ids, count: ids.length };
  },
});
