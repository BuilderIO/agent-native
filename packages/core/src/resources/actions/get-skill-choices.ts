import { z } from "zod";

import { defineAction, fail } from "../../action.js";
import { readOrgMemberRole } from "../../server/personal-provider-key-policy.js";
import {
  readPersonalSkillUses,
  readSkillChoices,
  skillChoicesSchema,
} from "../skill-choices.js";

export default defineAction({
  description:
    "Return the current user's skill switches and their organization's skill marks (Recommended, Optional, Required), and whether they can change the marks.",
  schema: z.object({}),
  outputSchema: z.object({
    ...skillChoicesSchema.shape,
    canMark: z.boolean(),
    uses: z.record(z.string(), z.number()).optional(),
  }),
  http: { method: "GET" },
  run: async (_args, ctx) => {
    const email = ctx?.userEmail?.trim();
    if (!email) fail("Not authenticated.", { statusCode: 401 });
    const orgId = ctx?.orgId?.trim() || null;
    const [choices, role, uses] = await Promise.all([
      readSkillChoices({ email, orgId }),
      orgId ? readOrgMemberRole(orgId, email) : null,
      readPersonalSkillUses(email, orgId).catch(() => undefined),
    ]);
    return {
      switches: choices.switches,
      uses,
      // An organization's marks are for its members only.
      marks: role ? choices.marks : {},
      canMark: role === "owner" || role === "admin",
    };
  },
});
