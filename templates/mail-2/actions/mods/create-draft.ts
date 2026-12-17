import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import { createModDraft, modViewer } from "../../server/lib/mods/store.js";
import {
  UNTRUSTED_MOD_TEXT_NOTICE,
  frameModSummaryForAgent,
  modDescriptionSchema,
  modIntentSchema,
  modManifestSchema,
  modSummaryOutputSchema,
  modTitleSchema,
} from "../../shared/mods.js";

export default defineAction({
  description:
    "Save a private, unapplied Mail mod preview for the user to inspect in the Mod Store. Use for requests to customize the Mail frontend.",
  schema: z.strictObject({
    title: modTitleSchema.describe("Short name shown in Manage Mods."),
    description: modDescriptionSchema.describe(
      "One sentence describing what the mod does.",
    ),
    intent: modIntentSchema.describe(
      "The original requested customization, without email content or private details.",
    ),
    manifest: modManifestSchema.describe(
      "Mail-2 slot contract 1.0. Label needs no permissions. Toggle uses data.toggle and data.user.write only.",
    ),
  }),
  outputSchema: modSummaryOutputSchema.extend({ urlPath: z.string() }),

  mcpTool: false, // part of the in-app mod store flow, which needs the open screen and the user's approval
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  run: async (input, ctx) => {
    const draft = await createModDraft(modViewer(), input);
    const urlPath = `/home?mod=${draft.id}`;
    return ctx?.caller === "frontend"
      ? { ...draft, urlPath }
      : {
          ...frameModSummaryForAgent(draft),
          untrustedModTextNotice: UNTRUSTED_MOD_TEXT_NOTICE,
          urlPath,
        };
  },
});
