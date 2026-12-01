import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import { contentFormPageSchema } from "../shared/form-page-schemas.js";
import { createContentFormPage } from "./_content-form-page.js";

export default defineAction({
  description:
    "Make the page that a collection's form asks its questions on: a plain Content page inside the collection (not one of its rows) whose question blocks ask for the collection's columns, among any headings, text, images and clips around them. It starts with the questions the Form view asked, and the Form view then asks exactly what the page asks. When the form already has a page, returns that page instead of making another. Needs edit access to the collection. Add questions with add-content-form-question; edit the rest of the page with edit-document.",
  schema: z.object({
    databaseId: z.string().min(1).describe("Content collection ID"),
    viewId: z.string().min(1).describe("The collection's Form view ID"),
    idempotencyKey: z
      .string()
      .min(16)
      .max(200)
      .optional()
      .describe(
        "Reuse unchanged after a lost response so a retry makes no second page",
      ),
  }),
  outputSchema: z.object({
    documentId: z.string(),
    created: z.boolean(),
    form: contentFormPageSchema,
  }),
  mcpTool: "search",
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  run: async (args, ctx) => createContentFormPage(args, ctx),
  link: ({ result }) => {
    const documentId = (result as { documentId?: string } | null)?.documentId;
    return documentId
      ? {
          url: `/page/${encodeURIComponent(documentId)}`,
          label: "Open the form's page",
          view: "editor",
        }
      : null;
  },
});
