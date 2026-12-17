import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import { requireUserEmail } from "../server/calendar-store.js";
import { withCallerOrgContext } from "../server/caller-org-context.js";
import { searchGoogleContacts } from "../server/google-calendar.js";

export default defineAction({
  description:
    "Resolve a person's name to an email address from connected Google contacts. Call this once with the name the user gave, then pass the returned email as a navigate draft attendee for booking requests without a clock time (or a create-event attendee when the user gave a clock time); do not list events or read the screen to find a guest. It covers Google contacts only: when it finds nobody, ask the CRM app (crm-2) through call-agent before giving up.",
  schema: z.object({ query: z.string().trim().min(1).max(100) }),
  http: { method: "GET" },
  readOnly: true,
  userTurn: "read",
  mcpTool: true,
  run: async ({ query }, ctx) => {
    const ownerEmail = requireUserEmail(ctx?.userEmail);
    const result = await withCallerOrgContext(ownerEmail, () =>
      searchGoogleContacts(query),
    );
    if (result.results.length) return result;
    return {
      ...result,
      nextRequiredAction: "call-agent",
      message: `Google contacts did not resolve ${JSON.stringify(query)}. Ask crm-2 through call-agent for this person's email before concluding they cannot be found. For a booking request without a clock time, still open an unsaved navigate draft if CRM has no email or is unavailable, omit the unresolved attendee, and tell the user to add the guest; nothing is saved or sent. Never invent an email.`,
    };
  },
});
