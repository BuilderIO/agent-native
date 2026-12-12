import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import {
  designGuides,
  guideIdSchema,
  renderReview,
} from "../shared/design-harness/guides.js";
import {
  getStyle,
  listStyles,
  resolvedStyleSchema,
  styleIdSchema,
  styleSummarySchema,
} from "../shared/design-harness/styles.js";

const task = z.enum(["new", "variation", "reference", "edit"]);
const direction = z.string().trim().min(1).max(600);
const outline = z.array(z.string().trim().min(1).max(240)).min(1).max(64);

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
    "Plan a Design creation before writing. Describe the organizing idea and one outline entry per screen, section or state. Pick relevant guides. Pass the requested styleId and experiment setting when supplied. Returns guidance only, with no canvas change. Skip for routine edits and questions.",
  schema: z.object({
    task,
    direction,
    outline,
    guides: z.array(guideIdSchema).max(8),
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
    styles: z.array(styleSummarySchema).optional(),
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
    const style =
      canExplore && input.styleId ? getStyle(input.styleId, {}) : undefined;
    const styleStep = style
      ? "Use the returned tokens in :root where the brief leaves choices open. "
      : canExplore
        ? "Choose a matching style with get-design-style and resolve its tokens unless a brand or existing screen sets them. "
        : "Keep existing visual decisions. ";
    return {
      task,
      direction,
      outline,
      experiment,
      guides: Array.from(ids, (id) => ({ id, guidance: designGuides[id] })),
      ...(style ? { style } : canExplore ? { styles: listStyles() } : {}),
      next:
        styleStep +
        (canExplore
          ? "Use --color-on-accent for labels on accent fills and --color-accent-text for accent ink on neutral surfaces. "
          : "") +
        routes[task],
      review: renderReview,
    };
  },
});
