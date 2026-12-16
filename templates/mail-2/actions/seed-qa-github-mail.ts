import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import {
  GmailReadError,
  requestGmailJson,
  requireMail2GmailWriteConnection,
} from "../server/lib/gmail-connection.js";
import { notifyMailInboxChanged } from "../server/lib/mail-inbox-notify.js";
import { buildQaGithubFixture } from "../server/lib/qa-github-fixture.js";
import { isQaMailbox } from "../shared/qa-identity.js";

const LABEL = "qa-seed-github-1120";

const SeedInputSchema = z
  .object({
    dryRun: z.boolean().optional(),
    fixture: z.enum(["github", "maria"]).optional(),
  })
  .strict();

const mariaMessageId = "<qa-maria-replay-1121@example.test>";
const mariaRaw = (qaEmail: string) =>
  Buffer.from(
    [
      'From: "Maria Heredia" <maria@example.test>',
      `To: ${qaEmail}`,
      "Subject: Project update",
      `Message-ID: ${mariaMessageId}`,
      "Date: Sat, 21 Nov 2026 10:00:00 +0000",
      "MIME-Version: 1.0",
      'Content-Type: text/plain; charset="UTF-8"',
      "",
      "Hi, could you share an update on the project when you have a moment? Thanks, Maria",
      "",
    ].join("\r\n"),
  ).toString("base64url");

const ProfileSchema = z.object({ emailAddress: z.string() }).passthrough();
const LabelsSchema = z
  .object({
    labels: z.array(
      z.object({ id: z.string(), name: z.string() }).passthrough(),
    ),
  })
  .passthrough();
const IdSchema = z.object({ id: z.string() }).passthrough();
const ListSchema = z
  .object({
    messages: z.array(z.object({ id: z.string() }).passthrough()).optional(),
    nextPageToken: z.string().optional(),
  })
  .passthrough();

const MetadataSchema = z
  .object({
    payload: z
      .object({
        headers: z
          .array(z.object({ name: z.string(), value: z.string() }))
          .optional(),
      })
      .optional(),
  })
  .passthrough();

export default defineAction({
  description:
    "QA only: import fixture messages into the QA mailbox (a fleet or live QA address) tagged with a qa-seed label. Refuses any other signed-in user or mailbox.",
  schema: SeedInputSchema,
  outputSchema: z.object({
    skipped: z.boolean(),
    dryRun: z.boolean().optional(),
    label: z.string(),
    labelId: z.string().optional(),
    messageIds: z.array(z.string()),
    missing: z.number().optional(),
  }),
  agentTool: false,
  mcpTool: false,
  uiOnly: true,
  http: { method: "POST" },
  audit: { recordInputs: false },
  persistInBrowser: false,
  run: async ({ dryRun, fixture }) => {
    const ownerEmail = getRequestUserEmail()?.trim().toLowerCase();
    if (!isQaMailbox(ownerEmail)) {
      fail("This seed action is only available to the QA test identity.", {
        errorCode: "qa_only",
        statusCode: 403,
      });
    }
    const messages =
      fixture === "maria"
        ? [{ messageId: mariaMessageId, raw: mariaRaw(ownerEmail) }]
        : buildQaGithubFixture(ownerEmail);
    try {
      const connection = await requireMail2GmailWriteConnection(
        ownerEmail,
        ownerEmail,
      );
      const assertQaMailbox = async () => {
        const profile = ProfileSchema.parse(
          await requestGmailJson(connection, "/users/me/profile", {}),
        );
        if (profile.emailAddress.trim().toLowerCase() !== ownerEmail) {
          fail("Refusing: the connected mailbox is not the QA mailbox.", {
            errorCode: "qa_only",
            statusCode: 403,
          });
        }
      };

      await assertQaMailbox();
      const labels = LabelsSchema.parse(
        await requestGmailJson(connection, "/users/me/labels", {}, 1024 * 1024),
      ).labels;
      let labelId = labels.find((l) => l.name === LABEL)?.id;
      const found = new Map<string, string>();
      if (labelId) {
        let pageToken: string | undefined;
        do {
          const existing = ListSchema.parse(
            await requestGmailJson(connection, "/users/me/messages", {
              labelIds: labelId,
              maxResults: 500,
              fields: "messages/id,nextPageToken",
              ...(pageToken ? { pageToken } : {}),
            }),
          );
          const pageMessages = existing.messages ?? [];
          const metadataBatchSize = 3;
          for (
            let offset = 0;
            offset < pageMessages.length;
            offset += metadataBatchSize
          ) {
            const batch = pageMessages.slice(
              offset,
              offset + metadataBatchSize,
            );
            const batchHeaders = await Promise.all(
              batch.map(async ({ id }) => {
                const metadata = MetadataSchema.parse(
                  await requestGmailJson(
                    connection,
                    `/users/me/messages/${encodeURIComponent(id)}`,
                    {
                      format: "metadata",
                      metadataHeaders: "Message-ID",
                      fields: "payload/headers",
                    },
                  ),
                );
                const messageId = metadata.payload?.headers
                  ?.find((header) => header.name.toLowerCase() === "message-id")
                  ?.value.trim();
                return { id, messageId };
              }),
            );
            for (const { id, messageId } of batchHeaders) {
              if (messageId && !found.has(messageId)) found.set(messageId, id);
            }
          }
          pageToken = existing.nextPageToken;
        } while (pageToken);
      }
      const missing = messages.filter(
        (message) => !found.has(message.messageId),
      );
      if (!missing.length || dryRun) {
        return {
          skipped: !missing.length,
          dryRun: Boolean(dryRun),
          label: LABEL,
          labelId,
          messageIds: messages.flatMap(
            (message) => found.get(message.messageId) ?? [],
          ),
          missing: missing.length,
        };
      }
      if (!labelId) {
        await assertQaMailbox();
        labelId = IdSchema.parse(
          await requestGmailJson(
            connection,
            "/users/me/labels",
            { fields: "id" },
            4096,
            {
              method: "POST",
              body: {
                name: LABEL,
                labelListVisibility: "labelShow",
                messageListVisibility: "show",
              },
            },
          ),
        ).id;
      }
      for (const message of missing) {
        await assertQaMailbox();
        const imported = IdSchema.parse(
          await requestGmailJson(
            connection,
            "/users/me/messages/import",
            {
              internalDateSource: "dateHeader",
              neverMarkSpam: true,
              fields: "id",
            },
            4096,
            {
              method: "POST",
              body: {
                raw: message.raw,
                labelIds: ["INBOX", "UNREAD", labelId],
              },
            },
          ),
        );
        found.set(message.messageId, imported.id);
      }
      const messageIds = messages.flatMap(
        (message) => found.get(message.messageId) ?? [],
      );
      notifyMailInboxChanged(ownerEmail, ownerEmail);
      return { skipped: false, label: LABEL, labelId, messageIds };
    } catch (error) {
      if (!(error instanceof GmailReadError)) throw error;
      fail(error.message, {
        errorCode: error.errorCode,
        statusCode: error.statusCode,
      });
    }
  },
});
