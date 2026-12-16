import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import {
  listMail2GmailConnections,
  parseGmailConnection,
} from "../server/lib/gmail-connection.js";
import { resolveGmailInboxConnection } from "../server/lib/gmail-inbox.js";
import { searchCachedContacts } from "../server/lib/mail-chat-list.js";
import { searchRememberedContacts } from "../server/lib/mail-remembered-contacts.js";

const MAX_CONTACTS = 8;

const ResultSchema = z
  .object({
    status: z.enum(["ok", "not_connected", "needs_reauth"]),
    contacts: z.array(
      z
        .object({
          email: z.string(),
          name: z.string().optional(),
          source: z.literal("remembered").optional(),
          accountEmails: z.array(z.string()).optional(),
          labels: z.array(z.string()).optional(),
        })
        .strict(),
    ),
  })
  .strict();

export default defineAction({
  description:
    'Find a person\'s email address by name, address or relationship ("wife", "my accountant", "Mom"). Call it before drafting to a person or relationship the user names without an address, and put the result in the draft\'s To. People the user asked Mail to remember (remember-mail-contact) come first with source "remembered" and their labels; then matches from the cached Mail conversations. If nothing matches, ask the user for the address and offer to remember it. Omit accountEmail to search the caches of all connected accounts. Cached matches include the accountEmails where they were found. Reads saved data and the server cache only, never Gmail, so it is safe while Gmail is rate limited.',
  schema: z.object({
    accountEmail: z.string().email().optional(),
    query: z.string().trim().min(1).max(200),
  }),
  outputSchema: ResultSchema,
  http: { method: "POST" },
  readOnly: true,
  agentTool: true,
  mcpTool: true,
  mcpAnnotations: {
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  },
  userTurn: "read",
  persistInBrowser: false,
  persistInChatHistory: false,
  run: async ({ accountEmail, query }) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to search contacts.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    const remembered = (await searchRememberedContacts(ownerEmail, query))
      .slice(0, MAX_CONTACTS)
      .map((contact) => ({
        email: contact.email,
        ...(contact.name ? { name: contact.name } : {}),
        source: "remembered" as const,
        labels: contact.labels,
      }));
    let accounts: string[];
    if (accountEmail) {
      const resolution = await resolveGmailInboxConnection({
        ownerEmail,
        accountEmail,
        activeSplitId: "inbox",
      });
      if ("result" in resolution) {
        return {
          status:
            resolution.result.connection.status === "needs_reauth"
              ? ("needs_reauth" as const)
              : ("not_connected" as const),
          contacts: remembered,
        };
      }
      accounts = [resolution.connection.accountId.trim().toLowerCase()];
    } else {
      const connections = await listMail2GmailConnections(ownerEmail);
      accounts = [
        ...new Set(
          connections
            .filter((connection) => connection.status === "connected")
            .map((connection) =>
              parseGmailConnection(connection).accountId.trim().toLowerCase(),
            ),
        ),
      ].sort();
      if (accounts.length === 0) {
        return {
          status: connections.some(
            (connection) => connection.status === "needs_reauth",
          )
            ? ("needs_reauth" as const)
            : ("not_connected" as const),
          contacts: remembered,
        };
      }
    }

    const cachedByAccount = await Promise.all(
      accounts.map(async (email) => ({
        accountEmail: email,
        ...(await searchCachedContacts({
          ownerEmail,
          accountEmail: email,
          query,
          limit: MAX_CONTACTS,
        })),
      })),
    );
    const contacts = new Map<
      string,
      z.infer<typeof ResultSchema>["contacts"][number]
    >(
      remembered.map((contact) => [
        contact.email.trim().toLowerCase(),
        contact,
      ]),
    );
    for (const { accountEmail, contacts: cached } of cachedByAccount) {
      for (const contact of cached) {
        const email = contact.email.trim().toLowerCase();
        const previous = contacts.get(email);
        const accountEmails = previous?.accountEmails ?? [];
        if (!accountEmails.includes(accountEmail))
          accountEmails.push(accountEmail);
        contacts.set(email, { ...(previous ?? contact), accountEmails });
      }
    }
    return {
      status: "ok" as const,
      contacts: [...contacts.values()].slice(0, MAX_CONTACTS),
    };
  },
});
