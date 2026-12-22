import { defineAction, fail } from "@agent-native/core/action";
import { assertAccess } from "@agent-native/core/sharing";
import { z } from "zod";

import "../server/db/index.js";
import { mutateDesignData } from "../server/lib/design-data-mutation.js";
import { findTokenReferences } from "../server/lib/design-token-references.js";
import {
  readTokenStore,
  writeTokenStore,
} from "../shared/design-token-store.js";
import { isSafeCssVarName } from "../shared/resolve-tweaks.js";

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function without(source: Record<string, unknown>, key: string) {
  const { [key]: _removed, ...rest } = source;
  return rest;
}

export default defineAction({
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    openWorldHint: false,
  },
  description:
    "Delete a design token from the design's token record. When a design file still uses the token it refuses with errorCode token_in_use, naming the files, unless force is true; forcing leaves those references unresolved. Requires editor access.",
  schema: z.object({
    designId: z.string().min(1).max(256),
    cssVar: z.string().startsWith("--").refine(isSafeCssVarName),
    force: z.boolean().optional(),
  }),
  outputSchema: z.object({ cssVar: z.string(), deleted: z.literal(true) }),
  mcpTool: "search",
  run: async ({ designId, cssVar, force }) => {
    await assertAccess("design", designId, "editor");
    if (!force) {
      const references = await findTokenReferences(designId, cssVar);
      if (references.length > 0) {
        fail(
          `${cssVar} is used in ${references.map((file) => file.filename).join(", ")}.`,
          { errorCode: "token_in_use", statusCode: 409 },
        );
      }
    }
    await mutateDesignData({
      designId,
      mutate: (prev, { updatedAt }) => {
        const tweaks = Array.isArray(prev.tweaks)
          ? (prev.tweaks as Record<string, unknown>[])
          : [];
        const tweak = tweaks.find((entry) => entry.cssVar === cssVar);
        const store = readTokenStore(prev);
        if (!tweak && !(cssVar in store.items)) {
          fail(`Token ${cssVar} not found`, {
            errorCode: "not_found",
            statusCode: 404,
          });
        }
        return writeTokenStore(
          {
            ...prev,
            tweaks: tweak
              ? tweaks.filter((entry) => entry !== tweak)
              : prev.tweaks,
            tweakSelections: tweak
              ? without(record(prev.tweakSelections), String(tweak.id))
              : prev.tweakSelections,
            tweaksAppliedAt: updatedAt,
          },
          {
            ...store,
            items: without(store.items, cssVar) as typeof store.items,
            order: store.order.filter((name) => name !== cssVar),
            baseline: without(store.baseline, cssVar) as typeof store.baseline,
          },
        );
      },
      isApplied: (data) => {
        const tweaks = Array.isArray(data.tweaks)
          ? (data.tweaks as Record<string, unknown>[])
          : [];
        return (
          !(cssVar in readTokenStore(data).items) &&
          !tweaks.some((entry) => entry.cssVar === cssVar)
        );
      },
    });
    return { cssVar, deleted: true as const };
  },
});
