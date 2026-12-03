import { defineAction } from "@agent-native/core/action";
import {
  announceResourceAccessChange,
  grantResourceAccess,
} from "@agent-native/core/sharing";
import { z } from "zod";

import "../server/db/index.js";
import { requireAnStudio } from "../server/lib/an-studio.js";

export default defineAction({
  mcpTool: false,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  description:
    "Invite someone to comment on a design. Editors and owners can use it. " +
    "It only grants the commenter role and never lowers a role the person " +
    "already has; owners change anything else with share-resource.",
  schema: z.object({
    designId: z.string().describe("Design project ID."),
    email: z.string().email().describe("Email of the person to invite."),
  }),
  outputSchema: z.object({ role: z.string() }),
  run: async ({ designId, email }) => {
    await requireAnStudio(designId);
    const grant = await grantResourceAccess({
      resourceType: "design",
      resourceId: designId,
      principalType: "user",
      principalId: email,
      role: "commenter",
      keepStrongerRole: true,
      actorMinRole: "editor",
    });
    await announceResourceAccessChange(
      "design",
      designId,
      grant.extensionTargetsBefore,
    );
    return { role: grant.role };
  },
});
