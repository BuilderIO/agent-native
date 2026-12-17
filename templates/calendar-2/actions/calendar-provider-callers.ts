import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import {
  calendarCallSnapshot,
  calendarCallTotal,
} from "../server/calendar-call-counters.js";

/**
 * The attribution read, self-serve.
 *
 * Row 572 needs "which caller spends the Google budget", and the log line was a fragile instrument:
 * a warm function holds its module state, so the counter reported once and then went quiet, and the
 * read depended on function-log access another lane owns. This action returns the same counters over
 * HTTP, so a 30-minute read is a request loop rather than a log scrape.
 *
 * It answers with counts and hashes only: no account id, calendar id, email, token or event text.
 * Each response carries an instance tag because the counters are per process; sample it repeatedly
 * and add the top rows to see the whole fleet's spend.
 */
const outputSchema = z.object({
  instance: z.string(),
  callsSinceStart: z.number().int().nonnegative(),
  callers: z.array(
    z.object({
      action: z.string(),
      ownerHash: z.string(),
      rangeHash: z.string(),
      outcome: z.string(),
      count: z.number().int().positive(),
    }),
  ),
});

let instanceTag: string | null = null;

export default defineAction({
  description:
    "Agent-only: read-only provider call attribution - counts per action, hashed owner and hashed range key, for the process that answers. Counts and hashes only.",
  schema: z.object({}).strict(),
  outputSchema,
  http: { method: "GET" },
  readOnly: true,
  mcpTool: false, // maintenance tooling for provider call diagnostics
  run: () => {
    instanceTag ??= Math.random().toString(36).slice(2, 10);
    return {
      instance: instanceTag,
      callsSinceStart: calendarCallTotal(),
      callers: calendarCallSnapshot().slice(0, 25),
    };
  },
});
