import { defineAction } from "@agent-native/core/action";
import {
  chooseDesignStyle,
  plannedExperimentDirection,
  getStyle,
  resolveDesignStyle,
  guideIdSchema,
  resolvedStyleSchema,
  styleIdSchema,
  visualIntentSchema,
} from "@agent-native/core/design-harness";
import { z } from "zod";

import { designGuides, renderReview } from "../shared/design-harness/guides.js";

const task = z.enum(["new", "variation", "reference", "edit"]);
const direction = z
  .string()
  .trim()
  .min(1)
  .max(1200)
  .describe(
    "The brief in a few sentences: the audience, the job this design does for them, a one-line visual idea, which brand or tokens to follow (or 'use the returned style') and any references.",
  );
const outline = z
  .array(z.string().trim().min(1).max(240))
  .min(1)
  .max(64)
  .describe("Name each screen, section or state, a few words each.");

const routes = {
  new: "Use the current project or create-design if none exists. Save the complete screen with generate-design. For multiple requested screens reserve targets with generate-screens first.",
  variation:
    "Use present-design-variants only for requested alternatives. Give each one a distinct composition and complete content, then wait for the choice.",
  reference:
    "Follow the supplied specification. For an existing template copy, use get-design-snapshot and edit-design. For new work generate the requested screen within the reference constraints.",
  edit: "Stay on the selected file. Apply the smallest edit from the live snapshot and verify the same targets. Do not regenerate the screen.",
};

export default defineAction({
  description:
    "Plan a Design creation before writing. Describe the organizing idea and one outline entry per screen, section or state. For new work or variations, infer visualIntent from the user's prompt and pick relevant guides. The server returns one resolved style. Only pass styleId if the user names a preset. Forward experiment when requested. Returns guidance only, with no canvas change. Skip for routine edits and questions.",
  schema: z.object({
    task,
    direction,
    outline,
    guides: z.array(guideIdSchema).max(8),
    visualIntent: visualIntentSchema.optional(),
    styleId: styleIdSchema.optional(),
    experiment: z.boolean().optional(),
  }),
  outputSchema: z.object({
    task,
    direction,
    outline,
    experiment: z.boolean(),
    guides: z.array(z.object({ id: guideIdSchema, guidance: z.string() })),
    style: resolvedStyleSchema.optional(),
    next: z.string(),
    review: z.string(),
  }),
  http: false,
  readOnly: true,
  mcpTool: "search",
  run: async (input) => {
    const { task, direction, outline } = input;
    const canExplore = task === "new" || task === "variation";
    const experiment = canExplore && input.experiment === true;
    const ids = new Set(input.guides);
    if (!canExplore) ids.add(task);
    if (experiment) ids.add("expressive");
    if (!canExplore) ids.delete("expressive");
    const choice =
      canExplore && !input.styleId && input.visualIntent
        ? resolveDesignStyle(input.visualIntent, input.guides)
        : undefined;
    const style = canExplore
      ? input.styleId
        ? getStyle(input.styleId, {})
        : (choice?.style ?? chooseDesignStyle(undefined, input.guides))
      : undefined;
    const toneStep = choice?.fallback
      ? `No ${choice.layout} preset is ${choice.fallback.requestedTone}, so this is the nearest ${choice.fallback.tone} one. Lean its details toward ${choice.fallback.requestedTone} where the brief leaves room. `
      : "";
    const styleStep = !style
      ? "Keep existing visual decisions. "
      : toneStep +
        (experiment
          ? "Treat the style as a starting point. Protect the invention in the direction. If the preset suggests a familiar layout, replace that layout. Prove the main idea works in two distinct states. "
          : "Apply the resolved composition and :root tokens across related screens wherever the brief leaves choices open. Preserve requested colors, typography, existing branding and functional constraints. ");
    return {
      task,
      direction,
      outline,
      experiment,
      guides: Array.from(ids, (id) => ({ id, guidance: designGuides[id] })),
      ...(style ? { style } : {}),
      next:
        styleStep +
        (canExplore
          ? "Use --color-on-accent for labels on accent fills and --color-accent-text for accent ink on neutral surfaces. Unless the brief or the returned style says otherwise, space on an 8px grid (4px for tight detail) and avoid indigo/violet palettes, default Inter/Roboto/system fonts, a centered hero over three icon cards, and lorem ipsum or buzzword copy. "
          : "") +
        routes[task] +
        (experiment ? `\n\n${plannedExperimentDirection()}` : ""),
      review: renderReview,
    };
  },
});
