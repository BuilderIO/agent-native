import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import {
  readGmailCallCensus,
  summarizeGmailCallCensus,
} from "../server/lib/gmail-call-census.js";
import { requireMail2GmailReadConnection } from "../server/lib/gmail-connection.js";
import { ensureMail2Database } from "../server/lib/mail2-database.js";

const HOUR_MS = 60 * 60_000;

const outputSchema = z.object({
  accountEmail: z.string(),
  windowHours: z.number(),
  generatedAt: z.number(),
  total: z.number(),
  classes: z.object({
    requestPath: z.object({
      sent: z.number(),
      refused: z.number(),
      byAction: z.record(z.string(), z.number()),
    }),
    opened: z.number(),
    writes: z.number(),
    worker: z.number(),
    unscoped: z.number(),
    quotaRefused: z.number(),
  }),
  workerPerHour: z.array(
    z.object({ hourStart: z.number(), count: z.number() }),
  ),
  workerSpread: z.number().nullable(),
  rows: z.array(
    z.object({
      hourStart: z.number(),
      source: z.string(),
      endpoint: z.string(),
      outcome: z.string(),
      count: z.number(),
    }),
  ),
});

export default defineAction({
  description:
    "Agent-only diagnostic. Read how many Gmail calls this mailbox's account made over the last hours, by caller class: request-path reads (must be 0 sent), explicit opens, writes and the background sync worker, with the worker's calls per hour. Counts only: no subjects, bodies, addresses or query text. Reads the database and never calls Gmail.",
  schema: z
    .object({
      accountEmail: z
        .string()
        .email()
        .describe("Connected Gmail account whose call counts to read."),
      hours: z
        .number()
        .int()
        .min(1)
        .max(48)
        .optional()
        .describe("How many hours back to count. Defaults to 6."),
    })
    .strict(),
  outputSchema,
  http: { method: "GET" },
  readOnly: true,
  persistInBrowser: false,
  mcpTool: false, // maintenance tooling that reports Gmail call counts
  run: async ({ accountEmail, hours }) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to read the Gmail call counts.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    await requireMail2GmailReadConnection(ownerEmail, accountEmail);
    await ensureMail2Database();
    const windowHours = hours ?? 6;
    const now = Date.now();
    const rows = await readGmailCallCensus({
      ownerEmail,
      accountEmail,
      sinceMs: now - windowHours * HOUR_MS,
    });
    return {
      accountEmail,
      windowHours,
      generatedAt: now,
      ...summarizeGmailCallCensus(rows),
      rows,
    };
  },
});
