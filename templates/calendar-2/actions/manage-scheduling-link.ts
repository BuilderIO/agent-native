import { defineAction } from "@agent-native/core/action";
import { buildDeepLink } from "@agent-native/core/server";
import { z } from "zod";

import { requireUserEmail } from "../server/calendar-store.js";
import { withCallerOrgContext } from "../server/caller-org-context.js";
import {
  createSchedulingLink,
  deleteSchedulingLink,
  updateSchedulingLink,
} from "../server/scheduling-link-store.js";
import {
  schedulingLinkCreateSchema,
  schedulingLinkPatchSchema,
} from "../shared/calendar-scheduling.js";

const schema = z.discriminatedUnion("operation", [
  z.object({
    operation: z
      .literal("create")
      .describe("Create a one-off or recurring link."),
    link: schedulingLinkCreateSchema.describe(
      "Complete link settings to save.",
    ),
  }),
  z.object({
    operation: z.literal("update").describe("Update an existing link."),
    id: z.string().min(1).describe("Scheduling link id to update."),
    patch: schedulingLinkPatchSchema.describe(
      "Fields to change. One-off and recurring availability must remain valid.",
    ),
  }),
  z.object({
    operation: z.literal("delete").describe("Delete an existing link."),
    id: z.string().min(1).describe("Scheduling link id to delete."),
  }),
]);

export default defineAction({
  description:
    "Create, update, or delete a private one-off or recurring availability link for the signed-in user, including booking notice, advance window, one-time use for one-off links, and optional expiration.",
  schema,
  needsApproval: (args) => args.operation === "delete",
  mcpTool: true,
  allowPersistentApproval: false,
  link: ({ result }) => {
    if (!result || typeof result !== "object") return null;
    const link = result as { id?: unknown; title?: unknown };
    if (typeof link.id !== "string" || typeof link.title !== "string") {
      return null;
    }
    return {
      url: buildDeepLink({
        app: "calendar-2",
        view: "home",
        params: { panel: "scheduling", schedulingLinkId: link.id },
      }),
      label: `Open ${link.title} in Scheduling`,
    };
  },
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    openWorldHint: false,
  },
  run: async (args, ctx) => {
    const ownerEmail = requireUserEmail(ctx?.userEmail);
    return withCallerOrgContext(
      ownerEmail,
      async () => {
        if (args.operation === "create")
          return createSchedulingLink(ownerEmail, args.link);
        if (args.operation === "update")
          return updateSchedulingLink(ownerEmail, args.id, args.patch);
        return deleteSchedulingLink(ownerEmail, args.id);
      },
      { preservePersonalScope: true },
    );
  },
});
