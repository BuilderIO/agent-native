import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import { contentFormPageReadSchema } from "../shared/form-page-schemas.js";
import { readContentFormPage } from "./_content-form-page.js";

export default defineAction({
  description:
    "Read the form behind a form's page, or the page behind one Form view of a collection. Pass documentId (a page) or databaseId with viewId. Returns form null when the page asks no form's questions; otherwise the collection, the Form view, the page's ID (null until create-content-form-page makes one), whether the page is still in place with its title and body (readable by anyone who can view the collection, even when the page isn't shared with them) and whether you can open it, whether you can edit the collection, and the columns a question can ask about. Someone who can open the page but not view its collection gets only the page and the columns its questions ask, without the collection or Form view. A question's wording is its column's name; name is the record's title.",
  schema: z.union([
    z.object({
      documentId: z.string().min(1).describe("A page ID"),
    }),
    z.object({
      databaseId: z.string().min(1).describe("Content collection ID"),
      viewId: z.string().min(1).describe("The collection's Form view ID"),
    }),
  ]),
  outputSchema: contentFormPageReadSchema,
  http: { method: "GET" },
  readOnly: true,
  mcpTool: "search",
  mcpAnnotations: {
    readOnlyHint: true,
    destructiveHint: false,
    openWorldHint: false,
  },
  run: async (args) => readContentFormPage(args),
});
