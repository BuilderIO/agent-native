import { defineAction } from "@agent-native/core/action";
import {
  getStyle,
  resolvedStyleSchema,
  styleIdSchema,
  styleOptionsSchema,
  styleParamsSchema,
} from "@agent-native/core/design-harness";
import { z } from "zod";

export default defineAction({
  description:
    "Inspect a styleId from start-design-task for available parameters. Pass params ({} for defaults) to resolve composition, typography, imagery and CSS tokens. Preserve explicit brand choices.",
  schema: z.object({
    styleId: styleIdSchema,
    params: styleParamsSchema.optional(),
  }),
  outputSchema: z.union([styleOptionsSchema, resolvedStyleSchema]),
  http: false,
  readOnly: true,
  mcpTool: "search",
  run: async ({ styleId, params }) =>
    params ? getStyle(styleId, params) : getStyle(styleId),
});
