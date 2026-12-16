import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import {
  buildSampleInbox,
  getSampleThread,
} from "../server/lib/inbox-fixtures.js";
import { overlaySampleInboxTriage } from "../server/lib/sample-mail-state.js";

export default defineAction({
  description:
    "Read a fictional multi-message thread for the synthetic inbox preview. This UI-only action never reads or modifies Gmail.",
  schema: z.object({
    threadId: z.string().regex(/^sample-[a-z]+-\d{3}$/),
    // The inbox row's own date, sent by the client so the opened sample
    // conversation stays on the row the user clicked instead of re-reading
    // the clock. Optional: a direct link has no row and falls back to now.
    threadDate: z.string().max(64).optional(),
  }),
  http: { method: "GET" },
  readOnly: true,
  agentTool: false,
  mcpTool: false,
  persistInBrowser: false,
  run: async ({ threadId, threadDate }) => {
    if (!getRequestUserEmail()) {
      fail("Sign in to view this sample conversation.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }

    const result = getSampleThread(threadId, Date.now(), threadDate);
    if (!result) {
      fail("Sample conversation was not found.", {
        errorCode: "sample_thread_not_found",
        statusCode: 404,
      });
    }
    const inbox = await overlaySampleInboxTriage(buildSampleInbox("inbox"), {
      includeAllSplits: true,
    });
    const item = inbox.items.find(
      (candidate) => candidate.threadId === threadId,
    );
    if (!item) {
      fail("Sample conversation was not found.", {
        errorCode: "sample_thread_not_found",
        statusCode: 404,
      });
    }
    return { ...result, item };
  },
});
