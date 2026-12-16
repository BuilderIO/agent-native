import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import {
  GmailReadError,
  requestGmailJson,
  requireMail2GmailReadConnection,
} from "../server/lib/gmail-connection.js";
import type { MailDeliverySettings } from "../shared/mail-delivery-settings.js";

const enabledSchema = z.object({ enabled: z.boolean() });
const popSchema = z.object({
  accessWindow: z.enum(["disabled", "allMail", "fromNowOn"]),
});

export default defineAction({
  description:
    "Read forwarding, POP, and IMAP status for the selected Gmail mailbox.",
  schema: z.object({ accountEmail: z.string().email() }).strict(),
  outputSchema: z.object({
    forwarding: z.boolean().nullable(),
    pop: popSchema.shape.accessWindow.nullable(),
    imap: z.boolean().nullable(),
  }),
  http: { method: "GET" },
  readOnly: true,
  uiOnly: true,
  agentTool: false,
  mcpTool: false,
  persistInBrowser: false,
  run: async ({ accountEmail }): Promise<MailDeliverySettings> => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail)
      fail("Sign in to view delivery settings.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });

    try {
      const connection = await requireMail2GmailReadConnection(
        ownerEmail,
        accountEmail,
      );
      const read = (setting: "autoForwarding" | "pop" | "imap") =>
        requestGmailJson(
          connection,
          `/users/me/settings/${setting}`,
          {},
          16 * 1024,
        );

      const [forwarding, pop, imap] = await Promise.allSettled([
        read("autoForwarding"),
        read("pop"),
        read("imap"),
      ]);
      return {
        forwarding:
          forwarding.status === "fulfilled"
            ? (enabledSchema.safeParse(forwarding.value).data?.enabled ?? null)
            : null,
        pop:
          pop.status === "fulfilled"
            ? (popSchema.safeParse(pop.value).data?.accessWindow ?? null)
            : null,
        imap:
          imap.status === "fulfilled"
            ? (enabledSchema.safeParse(imap.value).data?.enabled ?? null)
            : null,
      };
    } catch (error) {
      if (!(error instanceof GmailReadError)) throw error;
      fail(error.message, {
        errorCode: error.errorCode,
        statusCode: error.statusCode,
      });
    }
  },
});
