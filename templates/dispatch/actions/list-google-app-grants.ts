import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import {
  getGoogleBrokerOwnerId,
  getGoogleBrokerAppRegistrations,
  googleBrokerAdmission,
} from "../server/lib/google-broker-owner.js";

const grantsSchema = z.array(
  z.object({
    id: z.string(),
    google_account_id: z.string(),
    app_id: z.string(),
    service: z.enum(["gmail", "calendar", "drive"]),
  }),
);

export default defineAction({
  description:
    "List your active Dispatch grants for apps to use Google services.",
  schema: z.object({}),
  outputSchema: z.object({ grants: grantsSchema, apps: z.array(z.string()) }),
  readOnly: true,
  http: { method: "GET" },
  mcpTool: false,
  persistInBrowser: false,
  run: async (_args, ctx) => ({
    apps: getGoogleBrokerAppRegistrations().map((app) => app.appId),
    grants: grantsSchema.parse(
      await googleBrokerAdmission.list(
        await getGoogleBrokerOwnerId(ctx?.userEmail),
      ),
    ),
  }),
});
