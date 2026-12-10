import { defineAction, fail } from "@agent-native/core/action";
import { assertAccess } from "@agent-native/core/sharing";
import { z } from "zod";

import "../server/db/index.js";
import { mutateDesignData } from "../server/lib/design-data-mutation.js";
import {
  readTokenStore,
  writeTokenStore,
} from "../shared/design-token-store.js";
import { isSafeCssVarName } from "../shared/resolve-tweaks.js";

const cssVarName = z
  .string()
  .startsWith("--")
  .refine(isSafeCssVarName, "Not a valid CSS custom property name.");

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function renamed<T>(
  source: Record<string, T>,
  from: string,
  to: string,
): Record<string, T> {
  if (!(from in source)) return source;
  const { [from]: value, ...rest } = source;
  return { ...rest, [to]: value as T };
}

export default defineAction({
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  description:
    "Rename a design token (CSS custom property): the design's token record and every design file that uses or defines the old name change together, so no reference is orphaned. Refuses with name_taken when the new name exists and not_found when the old one doesn't. Requires editor access.",
  schema: z.object({
    designId: z.string().min(1).max(256),
    from: cssVarName,
    to: cssVarName,
  }),
  outputSchema: z.object({ from: z.string(), to: z.string() }),
  mcpTool: "search",
  run: async ({ designId, from, to }) => {
    await assertAccess("design", designId, "editor");
    if (from === to) return { from, to };
    const reference = new RegExp(`${escapeRegExp(from)}(?![\\w-])`, "g");
    await mutateDesignData({
      designId,
      mutate: (prev, { updatedAt }) => {
        const tweaks = Array.isArray(prev.tweaks)
          ? (prev.tweaks as Record<string, unknown>[])
          : [];
        const tweak = tweaks.find((entry) => entry.cssVar === from);
        const store = readTokenStore(prev);
        if (!tweak && !(from in store.items)) {
          fail(`Token ${from} not found`, {
            errorCode: "not_found",
            statusCode: 404,
          });
        }
        if (to in store.items || tweaks.some((entry) => entry.cssVar === to)) {
          fail(`Token ${to} already exists`, {
            errorCode: "name_taken",
            statusCode: 409,
          });
        }
        return writeTokenStore(
          {
            ...prev,
            tweaks: tweak
              ? tweaks.map((entry) =>
                  entry === tweak ? { ...entry, cssVar: to } : entry,
                )
              : prev.tweaks,
            tweaksAppliedAt: updatedAt,
          },
          {
            ...store,
            items: renamed(store.items, from, to),
            order: store.order.map((name) => (name === from ? to : name)),
            baseline: renamed(store.baseline, from, to),
          },
        );
      },
      mutateFiles: (_current, _next, { files }) =>
        files.flatMap((file) => {
          const content = file.content.replace(reference, to);
          return content === file.content ? [] : [{ fileId: file.id, content }];
        }),
      isApplied: (data) => {
        const tweaks = Array.isArray(data.tweaks)
          ? (data.tweaks as Record<string, unknown>[])
          : [];
        return (
          to in readTokenStore(data).items ||
          tweaks.some((entry) => entry.cssVar === to)
        );
      },
    });
    return { from, to };
  },
});
