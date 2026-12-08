import { defineAction } from "@agent-native/core/action";
import { fetchBuilderDesignSystemTierLimit } from "@agent-native/core/server";
import { z } from "zod";

export default defineAction({
  description:
    "Read the Builder plan behind this workspace (free, pro or enterprise) and the link to manage it. The sidebar shows it as a badge; status is unavailable when Builder could not be reached.",
  schema: z.object({}),
  outputSchema: z.object({
    status: z.enum(["ok", "unavailable"]),
    plan: z.string().nullable(),
    current: z.number().nullable(),
    max: z.number().nullable(),
    atMax: z.boolean(),
    codeIndexingAllowed: z.boolean(),
    upgradeUrl: z.string().nullable(),
  }),
  readOnly: true,
  http: { method: "GET" },
  mcpTool: false,
  run: async () => fetchBuilderDesignSystemTierLimit(),
});
