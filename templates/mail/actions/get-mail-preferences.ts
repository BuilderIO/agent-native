import { defineAction } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import {
  listSummariesSettings,
  readListSummaries,
} from "../server/lib/list-summaries.js";
import { readSettings } from "../server/lib/mail-settings.js";

export default defineAction({
  description:
    "Read the full mail preferences object backing the Settings UI (appearance, reading, list summaries, tracking, and drafting fields). Agents should use get-mail-settings for drafting and Send + Mark Done preferences.",
  schema: z.object({}),
  http: { method: "GET" },
  agentTool: false,
  run: async () => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) throw new Error("Unauthorized");
    const [settings, listSummaries] = await Promise.all([
      readSettings(ownerEmail),
      readListSummaries(ownerEmail),
    ]);
    return { ...settings, ...listSummariesSettings(listSummaries) };
  },
});
