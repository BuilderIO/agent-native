import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import availability from "../../mail/actions/get-jev-availability.js";

/**
 * Mail's provider read, registered under mail-2. Route discovery only mounts
 * files that call defineAction with a literal `http` option, so a spread of
 * the Mail action is never served.
 */
export default defineAction({
  description:
    "Check whether a decision provider is configured for this account before importance sorting.",
  schema: z.object({}),
  outputSchema: z.object({
    configured: z.boolean(),
    providerIdentity: z.string(),
  }),
  http: { method: "GET" },
  readOnly: true,
  agentTool: false,
  run: (...args: Parameters<typeof availability.run>) =>
    availability.run(...args),
});
