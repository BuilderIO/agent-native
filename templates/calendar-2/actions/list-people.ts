import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";

import { defineAction } from "@agent-native/core/action";
import { getRuntimeDatabaseUrl } from "@agent-native/core/db";
import { z } from "zod";

import { requireUserEmail } from "../server/calendar-store.js";
import { withCallerOrgContext } from "../server/caller-org-context.js";
import {
  listGoogleContactGroupMembers,
  listGoogleContacts,
} from "../server/google-calendar.js";

const recentGuest = z.object({
  email: z.email(),
  avatar: z.string().regex(/^data:image\/svg\+xml;base64,[A-Za-z0-9+/=]+$/),
});

async function readRecentGuestFixture(ownerEmail: string) {
  if (ownerEmail !== "dev@local.test") return undefined;
  const url = getRuntimeDatabaseUrl();
  if (!url.startsWith("pglite:/")) return undefined;
  const file = join(
    dirname(url.slice("pglite:".length)),
    "calendar-recent-guest.json",
  );
  try {
    return recentGuest.parse(JSON.parse(await readFile(file, "utf8")));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw error;
  }
}

export default defineAction({
  description:
    "List contacts and Google contact groups for people pickers. Pass both connectionId and groupResourceName to expand one group's members. contactsAvailable is false when no connected account granted a contacts scope.",
  schema: z
    .object({
      connectionId: z
        .string()
        .min(1)
        .nullish()
        .describe("Google Calendar connection that owns the contact group."),
      groupResourceName: z
        .string()
        .regex(/^contactGroups\/[^/]+$/)
        .nullish()
        .describe("Google People API contact group to expand."),
    })
    .superRefine(({ connectionId, groupResourceName }, context) => {
      if (Boolean(connectionId) === Boolean(groupResourceName)) return;
      context.addIssue({
        code: "custom",
        message:
          "Provide both connectionId and groupResourceName to expand a group.",
      });
    }),
  http: { method: "GET" },
  readOnly: true,
  userTurn: "read",
  mcpTool: true,
  outputSchema: z.object({
    initialRecentGuest: recentGuest.optional(),
    people: z.array(
      z.object({ email: z.string(), displayName: z.string().optional() }),
    ),
    contactsAvailable: z.boolean(),
    groups: z.array(
      z.object({
        connectionId: z.string(),
        resourceName: z.string(),
        displayName: z.string(),
        memberCount: z.number().int().nonnegative(),
        expandable: z.boolean(),
      }),
    ),
  }),
  run: async ({ connectionId, groupResourceName }, ctx) => {
    const ownerEmail = requireUserEmail(ctx?.userEmail);
    if (connectionId && groupResourceName) {
      return withCallerOrgContext(ownerEmail, () =>
        listGoogleContactGroupMembers({
          connectionId,
          resourceName: groupResourceName,
        }),
      );
    }
    const [contacts, initialRecentGuest] = await Promise.all([
      withCallerOrgContext(ownerEmail, () => listGoogleContacts()),
      readRecentGuestFixture(ownerEmail),
    ]);
    return initialRecentGuest ? { ...contacts, initialRecentGuest } : contacts;
  },
});
