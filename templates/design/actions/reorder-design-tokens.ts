import { defineAction, fail } from "@agent-native/core/action";
import { assertAccess } from "@agent-native/core/sharing";
import { z } from "zod";

import { mutateDesignData } from "../server/lib/design-data-mutation.js";
import {
  readTokenStore,
  writeTokenStore,
} from "../shared/design-token-store.js";
import indexDesignTokens from "./index-design-tokens.js";

export default defineAction({
  description:
    "Save the display order of design tokens within their type groups. Pass every cssVar from index-design-tokens exactly once. Does not change CSS or values. Requires editor access.",
  schema: z.object({
    designId: z.string().min(1).max(256),
    cssVars: z.array(z.string().startsWith("--")).min(1),
  }),
  outputSchema: z.object({ cssVars: z.array(z.string()) }),
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  mcpTool: "search",
  run: async ({ designId, cssVars }, ctx) => {
    await assertAccess("design", designId, "editor");
    const { tokens } = await indexDesignTokens.run(
      { designId, compact: true },
      ctx,
    );
    const known = new Set(tokens.map((token) => token.cssVar));
    if (
      cssVars.length !== known.size ||
      cssVars.some((name) => !known.delete(name))
    ) {
      fail("Token names changed. Refresh the tokens and try again.", {
        errorCode: "invalid_token_order",
        statusCode: 409,
      });
    }
    await mutateDesignData({
      designId,
      mutate: (data) =>
        writeTokenStore(data, { ...readTokenStore(data), order: cssVars }),
      isApplied: (data) => {
        const { order } = readTokenStore(data);
        return (
          order.length === cssVars.length &&
          order.every((name, i) => name === cssVars[i])
        );
      },
    });
    return { cssVars };
  },
});
