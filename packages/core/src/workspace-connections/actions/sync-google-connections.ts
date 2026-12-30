import { z } from "zod";

import { defineAction, fail } from "../../action.js";
import { getRequestOrgId } from "../../server/request-context.js";
import {
  isGoogleSuiteLabEnabled,
  syncGoogleSuiteConnections,
} from "../google-account.js";

export default defineAction({
  privileged: true,
  description:
    "Record a workspace connection for every Google service (Gmail, Google Calendar, Google Drive) the current user's connected Google accounts already hold, so an account connected through Mail or Calendar sign-in is ready everywhere. Idempotent and additive; never requests new access and never returns tokens.",
  schema: z.object({}),
  outputSchema: z.object({ connected: z.array(z.string()) }),
  http: { method: "POST" },
  persistInBrowser: false,
  mcpTool: false,
  run: async (_args, ctx) => {
    const email =
      ctx?.userEmail?.trim() ||
      fail("Syncing Google connections needs a signed-in user.", {
        errorCode: "user_required",
        statusCode: 401,
      });
    if (!(await isGoogleSuiteLabEnabled(email, getRequestOrgId()))) {
      return { connected: [] };
    }
    const result = await syncGoogleSuiteConnections(email);
    if (!result.ok) {
      fail(result.error, { errorCode: "sync_failed", statusCode: 500 });
    }
    return { connected: result.connected };
  },
});
