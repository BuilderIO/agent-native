import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { runAsGmailOpen } from "../server/lib/gmail-call-source.js";
import {
  GmailReadError,
  listGmailInbox,
  resolveGmailInboxConnection,
} from "../server/lib/gmail-inbox.js";
import { searchCachedInboxItems } from "../server/lib/mail-chat-list.js";
import { showComposeInView } from "../server/lib/mail-draft-navigation.js";
import { searchRememberedContacts } from "../server/lib/mail-remembered-contacts.js";
import { pickReplyThread } from "../server/lib/mail-reply-person.js";

const SEARCH_LIMIT = 25;

function fromQuery(person: string): string {
  return /\s/.test(person)
    ? `from:"${person.replace(/"/g, "")}"`
    : `from:${person}`;
}

export default defineAction({
  description:
    "Open a reply to a person the user names (\"draft a reply to Maria\") in one call: finds that person's newest conversation, opens it in Mail and opens its reply composer, optionally prefilled with body. It works while the mailbox is still syncing (it falls back to a Gmail search) and never sends. Use it instead of chaining search-mail-contacts, list-mail-for-chat and navigate for a reply to a named person; use navigate { threadId, compose } when you already hold the thread id. When status is selection_required, ask which listed mailbox to use. When status is not_found, ask the user which conversation or address they mean; when alsoMatched lists other senders, say which one you opened. Write body yourself from the user's request and the thread's snippet; read-mail-thread gives the full conversation if you need it. Before generating a reply body, call get-draft-style once for the selected account unless the user set a tone. Use examples for style only.",
  schema: z
    .object({
      person: z
        .string()
        .trim()
        .min(1)
        .max(200)
        .describe("The name or address the user said, for example Maria."),
      replyAll: z
        .boolean()
        .optional()
        .describe("Open reply-all instead of reply."),
      body: z
        .string()
        .max(20_000)
        .optional()
        .describe(
          "Plain text to prefill the reply. Supply this when the user asks you to draft or write a reply; omit only when they ask to open a blank reply. The user reviews and sends it; it is never sent for them.",
        ),
      accountEmail: z.string().trim().email().optional(),
    })
    .strict(),
  http: false,
  agentTool: true,
  mcpTool: true,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: false,
    openWorldHint: false,
  },
  retrySafe: true,
  run: async ({ person, replyAll, body, accountEmail }) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to reply to mail.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    const resolution = await resolveGmailInboxConnection({
      ownerEmail,
      ...(accountEmail ? { accountEmail } : {}),
      activeSplitId: "important",
    });
    if ("result" in resolution) {
      const { connection } = resolution.result;
      if (connection.status === "selection_required") {
        return {
          status: "selection_required" as const,
          accounts: connection.accounts
            .filter((account) => account.status === "connected")
            .map((account) => account.email),
          message: "Choose which Gmail account to use for this reply.",
        };
      }
      return {
        status: "not_connected" as const,
        message: "Gmail is not connected to Mail, or needs to be reconnected.",
      };
    }
    const mailbox = resolution.connection.accountId.trim().toLowerCase();
    const own = [ownerEmail, mailbox];

    const remembered = (await searchRememberedContacts(ownerEmail, person))[0];
    const search = remembered?.email ?? person;
    const query = fromQuery(search);

    const cached = await searchCachedInboxItems({
      ownerEmail,
      accountEmail: mailbox,
      query,
      limit: SEARCH_LIMIT,
    }).catch(() => null);
    let pick = pickReplyThread(cached?.items ?? [], search, own);
    let source: "mirror" | "gmail" = "mirror";
    if (pick.status === "not_found") {
      try {
        const live = await runAsGmailOpen("search", () =>
          listGmailInbox({
            ownerEmail,
            accountEmail: mailbox,
            activeSplitId: "important",
            searchQuery: query,
          }),
        );
        pick = pickReplyThread(live.items.slice(0, SEARCH_LIMIT), search, own);
        source = "gmail";
      } catch (error) {
        if (!(error instanceof GmailReadError)) throw error;
        return {
          status: "unavailable" as const,
          message: `Gmail could not be searched right now (${error.errorCode}). Try again shortly; this is not a missing conversation. Drafting a new email with navigate { compose: "new" } still works if the user gave an address.`,
        };
      }
    }
    if (pick.status === "not_found") {
      return {
        status: "not_found" as const,
        message: `No conversation from "${person}" was found. Ask the user for the address or which conversation they mean.`,
      };
    }

    const { thread } = pick;
    const compose = replyAll ? "reply-all" : "reply";
    const path = `/home?${new URLSearchParams({
      destination: "mail",
      account: mailbox,
      selected: thread.threadId,
      thread: thread.threadId,
    }).toString()}`;
    await showComposeInView(
      {
        view: "mail",
        path,
        accountEmail: mailbox,
        compose,
        ...(body !== undefined ? { body } : {}),
        _writeId: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      },
      {
        path,
        accountEmail: mailbox,
        compose,
        threadId: thread.threadId,
        ...(body !== undefined ? { body } : {}),
      },
    );
    return {
      status: "ok" as const,
      message: `Asked Mail to open an unsent ${compose} to ${thread.name ?? thread.email} on "${thread.subject}". This does not confirm it is on screen.`,
      threadId: thread.threadId,
      to: thread.email,
      ...(thread.name ? { name: thread.name } : {}),
      subject: thread.subject,
      accountEmail: mailbox,
      source,
      alsoMatched: pick.alsoMatched,
    };
  },
});
