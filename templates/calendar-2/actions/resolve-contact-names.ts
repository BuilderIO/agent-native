import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import { requireUserEmail } from "../server/calendar-store.js";
import { withCallerOrgContext } from "../server/caller-org-context.js";
import { searchGoogleContacts } from "../server/google-calendar.js";
import {
  readContactPhoto,
  type ParticipantPhoto,
} from "../shared/participant-photo.js";

export default defineAction({
  description:
    "Resolve display names for email addresses from connected Google contacts.",
  schema: z.object({
    emails: z
      .array(z.string().trim().max(320))
      .max(50)
      .describe("Email addresses to resolve."),
  }),
  http: { method: "GET" },
  readOnly: true,
  userTurn: "read",
  agentTool: false,
  mcpTool: false, // UI helper that resolves participant names and photos for visible events
  run: async ({ emails }, ctx) => {
    const ownerEmail = requireUserEmail(ctx?.userEmail);
    const byLower = new Map<string, string[]>();
    for (const raw of emails) {
      const trimmed = raw.trim();
      if (!trimmed.includes("@")) continue;
      const key = trimmed.toLowerCase();
      const bucket = byLower.get(key);
      if (bucket) {
        if (!bucket.includes(trimmed)) bucket.push(trimmed);
      } else {
        byLower.set(key, [trimmed]);
      }
    }
    const lookups = await withCallerOrgContext(ownerEmail, () =>
      Promise.all(
        Array.from(byLower.entries()).map(async ([lower, originals]) => {
          const queryEmail = originals[0] ?? lower;
          try {
            return {
              lower,
              originals,
              ...(await searchGoogleContacts(queryEmail, {
                includePhotos: true,
              })),
            };
          } catch {
            return {
              lower,
              originals,
              results: [],
              contactsAvailable: false,
            };
          }
        }),
      ),
    );
    const names: Record<string, string> = {};
    const photos: Record<string, ParticipantPhoto> = {};
    for (const lookup of lookups) {
      const match = lookup.results.find(
        (entry) => entry.email.toLowerCase() === lookup.lower,
      );
      const photo = readContactPhoto(match?.participantPhoto);
      for (const email of lookup.originals) {
        if (match?.displayName) names[email] = match.displayName;
        if (photo) photos[email] = photo;
      }
    }
    return {
      names,
      contactsAvailable: lookups.every((lookup) => lookup.contactsAvailable),
      ...(Object.keys(photos).length ? { photos } : {}),
    };
  },
});
