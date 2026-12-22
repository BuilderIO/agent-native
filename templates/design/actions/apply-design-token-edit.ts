import { defineAction } from "@agent-native/core/action";
import { buildDeepLink } from "@agent-native/core/server";
import { assertAccess } from "@agent-native/core/sharing";
import { z } from "zod";

import "../server/db/index.js";
import {
  mutateDesignData,
  type DesignDataRecord,
} from "../server/lib/design-data-mutation.js";
import { snapshotDesignBeforeAgentEdit } from "../server/lib/design-versions.js";
import {
  INLINE_DEFAULT_CAPABILITIES,
  hasCapability,
} from "../shared/design-source-capabilities.js";
import {
  readTokenStore,
  tokenCssVars,
  writeTokenStore,
  type TokenItem,
} from "../shared/design-token-store.js";
import { DESIGN_TOKEN_TYPES } from "../shared/design-token-types.js";
import {
  isSafeCssTokenValue,
  isSafeCssVarName,
  resolveTweaksToCssVars,
} from "../shared/resolve-tweaks.js";

const tokenEditSchema = z.object({
  cssVar: z
    .string()
    .startsWith("--")
    // The token name is spliced raw into a `:root { … }` rule, so constrain it
    // to a safe CSS custom-property ident (leading "--" plus ident chars only).
    .refine(
      isSafeCssVarName,
      "cssVar must be a valid CSS custom property name (-- followed by letters, digits, hyphens, or underscores).",
    )
    .describe("CSS custom property to edit"),
  value: z
    .string()
    // The value is rendered into CSS custom-property declarations; reject
    // declaration terminators and style-tag breakout characters.
    .refine(
      isSafeCssTokenValue,
      'Token value may not contain ";", "{", "}", "<", ">", CSS comments, or control characters.',
    )
    .describe("New value for the token"),
  type: z
    .enum(DESIGN_TOKEN_TYPES)
    .optional()
    .describe(
      "Token type, saved in the design's token record so the token keeps it " +
        "instead of a guess from its name. Pass it when creating a token; " +
        "omit it when only changing a value.",
    ),
  source: z
    .string()
    .trim()
    .min(1)
    .max(200)
    .refine(
      isSafeCssTokenValue,
      'source may not contain ";", "{", "}", "<", ">", CSS comments, or control characters.',
    )
    .optional()
    .describe(
      "Library to file the token under: one of the `source` values " +
        "index-design-tokens returns, such as an imported file's name. " +
        "Saved on the token. Omit it to keep a new " +
        "token in this design file, or to leave an existing token's library.",
    ),
});

function designDeepLink(designId: string): string {
  return buildDeepLink({
    app: "design",
    view: "editor",
    params: { designId },
  });
}

type TweakDef = Parameters<typeof resolveTweaksToCssVars>[0][number];
type TweakSelections = Record<string, string | number | boolean>;

function readTweaks(data: DesignDataRecord): TweakDef[] {
  return Array.isArray(data.tweaks) ? (data.tweaks as TweakDef[]) : [];
}

function readSelections(data: DesignDataRecord): TweakSelections {
  return data.tweakSelections &&
    typeof data.tweakSelections === "object" &&
    !Array.isArray(data.tweakSelections)
    ? (data.tweakSelections as TweakSelections)
    : {};
}

export default defineAction({
  description:
    "Persist one or more design token edits for a design. " +
    "Tier-A (inline/Alpine): saves each token in the design's own token " +
    "record (designs.data.tokens), never in tweak selections, so it survives " +
    "reload, renders on the canvas, and is untouched by Discard. A token a " +
    "board's tweak declares edits that tweak's knob. " +
    "Pass `type` on new tokens to save it with the token; " +
    "otherwise the type is guessed from the name. Pass `source` to file a " +
    "new token under one of the design's token libraries. " +
    "Source file write-back (Tier-B, real apps) is gated behind a capability " +
    "check and currently returns a 'planned' advisory — no file is written.",
  schema: z.object({
    designId: z.string().describe("Design project ID"),
    edits: z
      .array(tokenEditSchema)
      .min(1)
      .describe("One or more { cssVar, value, type? } edits to persist"),
    sourceRef: z
      .string()
      .optional()
      .describe(
        "Opaque source connection ref for real-app (localhost/fusion) " +
          "write-back. Omit for inline designs.",
      ),
  }),
  mcpTool: "search",
  run: async ({ designId, edits, sourceRef }, context) => {
    await assertAccess("design", designId, "editor");
    await snapshotDesignBeforeAgentEdit(designId, context);

    const caps = INLINE_DEFAULT_CAPABILITIES;
    const canWriteTokens = hasCapability(caps, "writeTokens");
    void sourceRef;

    const { data: persistedData } = await mutateDesignData({
      designId,
      mutate: (prevData, { updatedAt }) => {
        const tweaks = readTweaks(prevData);
        const store = readTokenStore(prevData);
        const items = { ...store.items };
        const newSelections = { ...readSelections(prevData) };
        let tweakEdited = false;
        for (const { cssVar, value, type, source } of edits) {
          const tweak = tweaks.find((entry) => entry.cssVar === cssVar);
          if (tweak) {
            tweakEdited = true;
            newSelections[tweak.id] = value;
            continue;
          }
          const previous = items[cssVar] as TokenItem | undefined;
          const nextType = type ?? previous?.type;
          const nextSource = source ?? previous?.source;
          items[cssVar] = {
            value,
            ...(nextType ? { type: nextType } : {}),
            ...(nextSource ? { source: nextSource } : {}),
          };
        }
        return writeTokenStore(
          {
            ...prevData,
            ...(tweakEdited ? { tweakSelections: newSelections } : {}),
            tweaksAppliedAt: updatedAt,
          },
          { ...store, items },
        );
      },
      isApplied: (data) => {
        const tweaks = readTweaks(data);
        const selections = readSelections(data);
        const { items } = readTokenStore(data);
        return edits.every(({ cssVar, value, type, source }) => {
          const tweak = tweaks.find((entry) => entry.cssVar === cssVar);
          if (tweak) return selections[tweak.id] === value;
          const item = items[cssVar] as TokenItem | undefined;
          return (
            item?.value === value &&
            (!type || item.type === type) &&
            (!source || item.source === source)
          );
        });
      },
    });

    const resolvedCssVars = {
      ...resolveTweaksToCssVars(
        readTweaks(persistedData),
        readSelections(persistedData),
      ),
      ...tokenCssVars(readTokenStore(persistedData)),
    };

    return {
      designId,
      persisted: true,
      writeTokensAdvisory: canWriteTokens
        ? null
        : "Token source write-back is not yet available for this source tier. " +
          "The value is persisted in the design's token record and reflected " +
          "live via the CSS-var bridge. Use Builder.io (free tier available) to unlock real write-back.",
      resolvedCssVars,
      deepLink: designDeepLink(designId),
    };
  },
  link: ({ result }) => {
    if (!result || typeof result !== "object") return null;
    const designId = (result as { designId?: string }).designId;
    if (!designId) return null;
    return {
      url: designDeepLink(designId),
      label: "Open design",
      view: "editor",
    };
  },
});
