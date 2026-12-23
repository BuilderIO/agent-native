import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import { contentFormLinkSchema } from "../shared/content-forms.js";
import { readContentFormLocation } from "./_content-forms.js";

export const contentFormLocationSchema = z
  .object({
    databaseId: z.string(),
    databaseDocumentId: z.string(),
    viewId: z.string(),
    viewName: z.string(),
    canvasDocumentId: z.string().nullable(),
  })
  .nullable();

export default defineAction({
  description:
    "For someone who can edit a form's collection, find where the form behind a link lives: the collection, its Form view and the form's page, so they can edit or share it. Returns null for anyone who can't edit the collection, so a form's link never reveals its collection to the people answering it. Refuses with form_not_found when no form has this link (it may have been replaced) and form_unavailable when its Form view or collection is gone.",
  schema: z.object({ link: contentFormLinkSchema }),
  outputSchema: contentFormLocationSchema,
  http: { method: "GET" },
  readOnly: true,
  mcpTool: "search",
  mcpAnnotations: {
    readOnlyHint: true,
    destructiveHint: false,
    openWorldHint: false,
  },
  run: async ({ link }) => readContentFormLocation(link),
});
