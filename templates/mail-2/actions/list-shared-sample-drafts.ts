import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";

import { listSampleSharedDrafts } from "../server/lib/draft-sharing-state.js";

export default defineAction({
  description:
    "List the deterministic sample drafts a synthetic teammate shared with the viewer. No provider account or message is changed.",
  http: { method: "GET" },
  readOnly: true,
  agentTool: false,
  mcpTool: false,
  persistInBrowser: false,
  run: async () => {
    const viewer = getRequestUserEmail();
    if (!viewer) {
      fail("Sign in to view shared sample drafts.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    return { drafts: await listSampleSharedDrafts(viewer) };
  },
});
