import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import { requireUserEmail } from "../server/calendar-store.js";
import { withCallerOrgContext } from "../server/caller-org-context.js";
import { discoverIcloudCalendarMetadata } from "../server/icloud-dav.js";

export default defineAction({
  description:
    "Agent-only: no browser control. Discover calendar metadata for an owner-controlled iCloud connection explicitly granted to Calendar. Cross-host discovery is unsupported. No control offers an iCloud connection yet, so this stays an agent-callable capability until that flow lands; it must not be hidden from everyone.",
  schema: z
    .object({ connectionId: z.string().trim().min(1).max(200) })
    .strict(),
  outputSchema: z.object({
    connectionId: z.string(),
    calendars: z.array(z.object({ path: z.string(), name: z.string() })),
  }),
  http: { method: "GET" },
  readOnly: true,
  persistInBrowser: false,
  mcpTool: false, // in-app account connection discovery helper
  run: async ({ connectionId }, ctx) => {
    const ownerEmail = requireUserEmail(ctx?.userEmail);
    return withCallerOrgContext(ownerEmail, () =>
      discoverIcloudCalendarMetadata(connectionId),
    );
  },
});
