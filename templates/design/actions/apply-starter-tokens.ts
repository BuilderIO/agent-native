import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import {
  bundledStarterTokens,
  STARTER_TOKENS_FILENAME,
} from "../shared/starter-tokens.js";
import importDesignTokens from "./import-design-tokens.js";

export default defineAction({
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    openWorldHint: false,
  },
  description:
    "Add the starter token set to a design: color ramps, radius, container, breakpoint, font family, weight, size, line height and letter spacing, built from the Agent-Native design system and stored in shared/starter-tokens.dtcg.json. It runs the design-token importer on that file, so it is one write and safe to repeat: tokens with the same names are set again, never duplicated. Requires editor access.",
  schema: z.object({ designId: z.string().min(1).max(256) }),
  outputSchema: z
    .object({
      designId: z.string(),
      importedCount: z.number(),
      starterTokenCount: z.number(),
      resolvedCssVars: z.record(z.string(), z.string()).optional(),
    })
    .passthrough(),
  mcpTool: "search",
  run: async ({ designId }, context) => {
    const { document, names } = bundledStarterTokens();
    const result = await importDesignTokens.run(
      {
        designId,
        source: "files",
        files: [
          {
            filename: STARTER_TOKENS_FILENAME,
            content: JSON.stringify(document),
          },
        ],
      },
      context,
    );
    return { ...result, starterTokenCount: names.length };
  },
});
