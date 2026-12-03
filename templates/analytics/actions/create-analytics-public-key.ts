import { defineAction } from "@agent-native/core/action";
import {
  getRequestOrgId,
  getRequestUserEmail,
} from "@agent-native/core/server";
import { z } from "zod";

import { createAnalyticsPublicKey } from "../server/lib/first-party-analytics.js";

function resolveScope() {
  const userEmail = getRequestUserEmail();
  if (!userEmail) throw new Error("no authenticated user");
  return { userEmail, orgId: getRequestOrgId() || null };
}

export default defineAction({
  requiresSignedInBrowser: true,
  description:
    "Generate a public write key for first-party analytics ingestion. Use this when the user wants hosted apps to send events to the configured analytics endpoint. The returned publicKey is shown once and should be put in AGENT_NATIVE_ANALYTICS_PUBLIC_KEY / VITE_AGENT_NATIVE_ANALYTICS_PUBLIC_KEY on the emitting app.",
  schema: z.object({
    name: z
      .string()
      .optional()
      .describe("Human label for this key, e.g. 'Hosted templates'."),
  }),
  // It creates, changes, or revokes a credential or who may use one: every
  // call needs the user's approval, and "always allow" is not offered.
  needsApproval: true,
  allowPersistentApproval: false,
  mcpTool: false, // Credentials and keys stay in the app.
  run: async (args) => {
    return createAnalyticsPublicKey(resolveScope(), args.name ?? "Default key");
  },
});
