import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { queryMailMirror } from "../server/lib/mail-chat-list.js";
import { resolveDefaultMailAccount } from "../server/lib/mail-default-account.js";
import { mailReversibleWriteClearsReview } from "../server/lib/mail-no-approvals.js";
import {
  addMailSplit,
  failFromMailSplitError,
} from "../server/lib/mail-split-mutations.js";
import { mailSplitAccountEmailSchema } from "../server/lib/mail-split-settings.js";

export const DEMO_SPLIT_DEFAULT_NAME = "Demo GitHub notifications";
export const DEMO_SPLIT_DEFAULT_QUERY = "from:notifications@github.com";
export const DEMO_SPLIT_MIN_THREADS = 2;
const COUNT_LIMIT = 25;

const SeedSchema = z
  .object({
    accountEmail: mailSplitAccountEmailSchema.optional(),
    name: z.string().trim().min(1).max(100).default(DEMO_SPLIT_DEFAULT_NAME),
    query: z.string().trim().min(1).max(500).default(DEMO_SPLIT_DEFAULT_QUERY),
    minThreads: z.number().int().min(1).max(25).default(DEMO_SPLIT_MIN_THREADS),
  })
  .strict();

export default defineAction({
  description:
    "Demo setup: make sure a non-empty search-rule split exists, so its tab shows a count badge. Counts inbox conversations already in the synced mailbox that match query (default notifications from GitHub), and only when at least minThreads match adds or updates the split named name with that query. Idempotent, reads and writes only the split settings, sends nothing and touches no conversation. Fails without writing when too few conversations match.",
  schema: SeedSchema,
  userTurn: "direct",
  needsApproval: mailReversibleWriteClearsReview,
  http: { method: "POST" },
  agentTool: true,
  mcpTool: "search",
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  },
  run: async (input) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to seed the demo split.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    const accountEmail =
      input.accountEmail ??
      (await resolveDefaultMailAccount(ownerEmail)).accountEmail;
    const mirror = await queryMailMirror({
      ownerEmail,
      accountEmail,
      query: `in:inbox ${input.query}`,
      limit: COUNT_LIMIT,
    });
    const matchingThreads = mirror.ok ? mirror.threads.length : 0;
    if (matchingThreads < input.minThreads) {
      fail(
        `Only ${matchingThreads} inbox conversations match "${input.query}", need ${input.minThreads}. No split was written.`,
        { errorCode: "demo_seed_too_few_matches", statusCode: 409 },
      );
    }
    try {
      const saved = await addMailSplit({
        ownerEmail,
        accountEmail,
        fields: { name: input.name, query: input.query },
      });
      return {
        accountEmail,
        split: saved.split,
        query: input.query,
        matchingThreads,
      };
    } catch (error) {
      return failFromMailSplitError(error);
    }
  },
});
