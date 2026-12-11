import { z } from "zod";

import { defineAction } from "../../action.js";

const MAX_KEYS = 50;

export default defineAction({
  description:
    "Evaluate one or more LaunchDarkly feature flags for the current caller. Returns each key's variation, or the request's defaultValue (false unless specified) when LaunchDarkly is not configured or the key does not exist. Keys whose evaluation errors are returned in `errors` instead of `flags`.",
  schema: z.object({
    keys: z.array(z.string().min(1)).min(1).max(MAX_KEYS),
    defaultValue: z.boolean().optional(),
  }),
  http: { method: "GET" },
  mcpTool: false,
  run: async ({ keys, defaultValue = false }, ctx) => {
    const { readLaunchDarklyFlag } = await import("../evaluate.js");
    const actor = {
      ...(ctx?.userEmail ? { userEmail: ctx.userEmail } : {}),
      ...(ctx?.orgId ? { orgId: ctx.orgId } : {}),
    };
    const uniqueKeys = [...new Set(keys)];
    const results = await Promise.all(
      uniqueKeys.map(async (key) => {
        try {
          return {
            key,
            value: await readLaunchDarklyFlag(key, actor, defaultValue),
          };
        } catch (error) {
          return {
            key,
            error: error instanceof Error ? error.message : String(error),
          };
        }
      }),
    );
    const flags: Record<string, boolean> = {};
    const errors: Record<string, string> = {};
    for (const result of results) {
      if ("error" in result) errors[result.key] = result.error;
      else flags[result.key] = result.value;
    }
    return { flags, errors };
  },
});
