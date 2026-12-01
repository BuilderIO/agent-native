import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import "../server/db/index.js";
import { designRoleFor } from "../server/lib/design-roles.js";

export default defineAction({
  description:
    "Read the signed-in person's role on a design: owner, editor, commenter, or null when they have no app access. Viewer shares and public links return null.",
  schema: z.object({ designId: z.string().describe("Design project ID.") }),
  outputSchema: z.object({
    role: z.enum(["owner", "editor", "commenter"]).nullable(),
  }),
  mcpTool: false,
  readOnly: true,
  http: { method: "GET" },
  run: async ({ designId }) => ({ role: await designRoleFor(designId) }),
});
