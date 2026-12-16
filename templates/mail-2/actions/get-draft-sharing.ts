import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import {
  DraftSharingAccessError,
  readDraftSharing,
} from "../server/lib/draft-sharing-state.js";

export default defineAction({
  description:
    "Read the local collaboration record for a draft. No provider account or message is changed.",
  schema: z.object({ draftId: z.string().min(1).max(512) }).strict(),
  http: { method: "GET" },
  readOnly: true,
  agentTool: true,
  mcpTool: "search",
  persistInBrowser: false,
  run: async ({ draftId }) => {
    const viewer = getRequestUserEmail();
    if (!viewer) {
      fail("Sign in to read draft sharing.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    try {
      return { draftId, sharing: await readDraftSharing(draftId, viewer) };
    } catch (error) {
      if (error instanceof DraftSharingAccessError) {
        fail(error.message, { errorCode: "forbidden", statusCode: 403 });
      }
      throw error;
    }
  },
});
