import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import { authorizeDispatchAdmin } from "../server/lib/app-roles.js";
import { getApprovalPolicy } from "../server/lib/dispatch-store.js";

export default defineAction({
  description: "Get dispatch approval settings for the current organization.",
  schema: z.object({}),
  http: { method: "GET" },
  authorize: authorizeDispatchAdmin,
  run: async () => getApprovalPolicy(),
});
