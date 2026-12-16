import {
  defineAction,
  fail,
  type WriteReceipt,
} from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import {
  SampleSplitPreferenceConflictError,
  updateSampleSplitPreferences,
} from "../server/lib/sample-mail-state.js";

const schema = z
  .object({
    includeVipInImportant: z.boolean().optional(),
    includeTeamInImportant: z.boolean().optional(),
  })
  .strict()
  .refine(
    (patch) =>
      patch.includeVipInImportant !== undefined ||
      patch.includeTeamInImportant !== undefined,
    {
      message: "Set at least one sample split preference.",
      path: ["includeVipInImportant"],
    },
  );

export default defineAction({
  description:
    "Agent-only: fictional sample mode is our own fixture, not an original surface, so it has no browser control. Update how fictional sample conversations overlap with Important. VIP overlap is enabled by default; same-domain Team overlap is disabled by default. This only changes local sample inbox behavior.",
  schema,
  http: { method: "POST" },
  agentTool: true,
  mcpTool: false,
  retrySafe: true,
  run: async (patch) => {
    if (!getRequestUserEmail()) {
      fail("Sign in to change sample inbox preferences.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }

    try {
      const result = await updateSampleSplitPreferences({
        ...(patch.includeVipInImportant !== undefined
          ? { includeVipInImportant: patch.includeVipInImportant }
          : {}),
        ...(patch.includeTeamInImportant !== undefined
          ? { includeTeamInImportant: patch.includeTeamInImportant }
          : {}),
      });
      const _receipt: WriteReceipt = {
        changed: result.changed,
        verified: true,
        summary: result.changed
          ? "Updated local sample split preferences."
          : "Sample split preferences already had those values.",
        subject: "sample-split-preferences",
      };
      return { ...result, _receipt };
    } catch (error) {
      if (error instanceof SampleSplitPreferenceConflictError) {
        fail(error.message, {
          errorCode: "sample_split_preference_conflict",
          statusCode: 503,
        });
      }
      throw error;
    }
  },
});
