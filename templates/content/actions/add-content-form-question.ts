import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import {
  FORM_QUESTION_CHOICES_MAX,
  FORM_QUESTION_KINDS,
  FORM_QUESTION_WORDING_MAX_LENGTH,
} from "../shared/form-canvas.js";
import { contentFormPageColumnSchema } from "../shared/form-page-schemas.js";
import {
  FORM_QUESTION_HELP_MAX_LENGTH,
  FORM_QUESTION_PLACEHOLDER_MAX_LENGTH,
} from "../shared/form-question-block.js";
import { addContentFormQuestion } from "./_content-form-page.js";

export default defineAction({
  description:
    "Add a question to a collection's form page. To ask something new, give wording and kind: the collection gets a column named after the wording at once, and the question asks for it. To ask about a column the collection already has, give its propertyId and no kind (name asks for the record's title). The question goes at the end of the form's page, or right after the question named by after. Renaming the question later renames its column: use update-content-form-question. Needs edit access to the collection, and a page from create-content-form-page.",
  schema: z.object({
    databaseId: z.string().min(1).describe("Content collection ID"),
    viewId: z.string().min(1).describe("The collection's Form view ID"),
    wording: z
      .string()
      .max(FORM_QUESTION_WORDING_MAX_LENGTH)
      .optional()
      .describe("A new question's wording, which names its new column"),
    kind: z
      .enum(FORM_QUESTION_KINDS)
      .optional()
      .describe(
        "A new question's kind of answer, which is its new column's type",
      ),
    choices: z
      .array(z.string().max(500))
      .max(FORM_QUESTION_CHOICES_MAX)
      .optional()
      .describe("The choices of a new select or multi_select question"),
    propertyId: z
      .string()
      .min(1)
      .max(128)
      .optional()
      .describe(
        "Without kind: the column the collection already has to ask about. With kind: an id for the new column, so a retry with the same id makes no second column",
      ),
    required: z.boolean().optional(),
    help: z.string().max(FORM_QUESTION_HELP_MAX_LENGTH).optional(),
    placeholder: z
      .string()
      .max(FORM_QUESTION_PLACEHOLDER_MAX_LENGTH)
      .optional(),
    after: z
      .string()
      .min(1)
      .optional()
      .describe(
        "Put the question after this one, named by its propertyId or block id",
      ),
    placeOnPage: z
      .boolean()
      .optional()
      .describe("false makes only the column and leaves the page alone"),
    idempotencyKey: z
      .string()
      .min(16)
      .max(200)
      .optional()
      .describe(
        "Reuse unchanged to retry this addition after a lost response; give each new question its own key",
      ),
  }),
  outputSchema: z.object({
    column: contentFormPageColumnSchema,
    createdColumn: z.boolean(),
    blockId: z.string().nullable(),
    pageDocumentId: z.string().nullable(),
  }),
  mcpTool: "search",
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  run: async (args, ctx) => addContentFormQuestion(args, ctx),
});
