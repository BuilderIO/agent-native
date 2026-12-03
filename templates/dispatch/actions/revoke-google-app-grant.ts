import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import {
  getGoogleBrokerOwnerId,
  googleBrokerAdmission,
} from "../server/lib/google-broker-owner.js";

export default defineAction({
  description:
    "Revoke one of your Dispatch grants for an app to use a Google service.",
  schema: z.object({ id: z.string().regex(/^[a-f0-9]{64}$/) }),
  outputSchema: z.object({ revoked: z.boolean() }),
  needsApproval: true,
  allowPersistentApproval: false,
  mcpTool: false,
  persistInBrowser: false,
  run: async ({ id }, ctx) => ({
    revoked: await googleBrokerAdmission.revoke(
      await getGoogleBrokerOwnerId(ctx?.userEmail),
      id,
    ),
  }),
});
