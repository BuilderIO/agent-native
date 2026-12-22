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
import { assertVisualEditCapabilityDesign } from "../server/lib/visual-edit-capability.js";
import {
  migrateLegacyTokens,
  withoutTokenKeys,
} from "../shared/design-token-store.js";
import {
  isSafeCssTokenValue,
  readTweakSelectionsRevision,
  tweakSelectionsHash,
} from "../shared/resolve-tweaks.js";
import { TWEAK_SELECTIONS_CONFLICT_ERROR_CODE } from "../shared/save-conflict.js";

function designDeepLink(designId: string): string {
  return buildDeepLink({
    app: "design",
    view: "editor",
    params: { designId },
  });
}

export class TweakSelectionsConflictError extends Error {
  readonly statusCode = 409;
  readonly errorCode = TWEAK_SELECTIONS_CONFLICT_ERROR_CODE;

  constructor() {
    super(
      "Tweak values changed elsewhere before this edit could be saved. Refresh the design and try again.",
    );
    this.name = "TweakSelectionsConflictError";
  }
}

export default defineAction({
  description:
    "Persist the user's live tweak knob values (accent color, density, " +
    "radius, dark-mode, etc.) for a design. Merges the selections into " +
    "designs.data.tweakSelections so the tuned design survives reload and " +
    "is what get-design-snapshot / export-coding-handoff hand off. Other " +
    "design data keys (tweaks, lastPrompt, ...) are left intact. Read the " +
    "definitions (with their element `scope`) and current values with " +
    "get-design-snapshot.",
  schema: z.object({
    designId: z.string().describe("Design project ID to apply tweaks to"),
    selections: z
      .preprocess(
        (v) => (typeof v === "string" ? JSON.parse(v) : v),
        z.record(
          z.string(),
          z.union([
            z.string().refine(isSafeCssTokenValue),
            z.number(),
            z.boolean(),
          ]),
        ),
      )
      .describe(
        "Map of tweak id -> selected value (string | number | boolean), " +
          "e.g. { 'theme-accent': '#0EA5E9', 'border-radius': 12, " +
          "'dark-mode': true }",
      ),
    expectedSelectionsHash: z
      .string()
      .min(1)
      .max(128)
      .optional()
      .describe(
        "Optimistic-concurrency hash of the persisted tweak selection map this full snapshot was based on.",
      ),
    inFlightSelectionsHash: z
      .string()
      .min(1)
      .max(128)
      .optional()
      .describe(
        "Second accepted base: the persisted selections hash once the caller's own earlier apply-tweaks call, still in flight, lands.",
      ),
  }),
  capabilityScopes: ["visual-edit"],
  run: async (
    {
      designId,
      selections: rawSelections,
      expectedSelectionsHash,
      inFlightSelectionsHash,
    },
    context,
  ) => {
    assertVisualEditCapabilityDesign(designId);
    await assertAccess("design", designId, "editor");
    await snapshotDesignBeforeAgentEdit(designId, context);

    const selections = withoutTokenKeys(rawSelections);
    const readSelections = (data: DesignDataRecord) =>
      data.tweakSelections &&
      typeof data.tweakSelections === "object" &&
      !Array.isArray(data.tweakSelections)
        ? (data.tweakSelections as Record<string, unknown>)
        : {};
    const selectionsAreApplied = (persisted: Record<string, unknown>) =>
      Object.entries(selections).every(
        ([key, value]) => persisted[key] === value,
      );

    const { data: persistedData } = await mutateDesignData({
      designId,
      mutate: (prevData, { updatedAt }) => {
        const persistedSelections = readSelections(prevData);
        const alreadyApplied = selectionsAreApplied(persistedSelections);
        const selectionsRevision = readTweakSelectionsRevision(prevData);
        if (selectionsRevision === null) {
          throw new TweakSelectionsConflictError();
        }
        const persistedHash = tweakSelectionsHash(
          persistedSelections,
          selectionsRevision,
        );
        if (
          expectedSelectionsHash !== undefined &&
          persistedHash !== expectedSelectionsHash &&
          persistedHash !== inFlightSelectionsHash &&
          !alreadyApplied
        ) {
          throw new TweakSelectionsConflictError();
        }
        if (alreadyApplied) return prevData;
        return {
          ...migrateLegacyTokens(prevData),
          tweakSelections: {
            ...withoutTokenKeys(persistedSelections),
            ...selections,
          },
          tweaksAppliedAt: updatedAt,
        };
      },
      isApplied: (data) => {
        const persistedSelections = readSelections(data);
        return selectionsAreApplied(persistedSelections);
      },
    });

    const selectionsRevision = readTweakSelectionsRevision(persistedData);
    if (selectionsRevision === null) {
      throw new TweakSelectionsConflictError();
    }

    return {
      designId,
      applied: Object.keys(selections).length > 0,
      appliedTweaks: readSelections(persistedData),
      selectionsHash: tweakSelectionsHash(
        readSelections(persistedData),
        selectionsRevision,
      ),
      selectionsRevision,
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
