import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import {
  FORM_QUESTION_CHOICES_MAX,
  FORM_QUESTION_KINDS,
  FORM_QUESTION_WORDING_MAX_LENGTH,
} from "../shared/form-canvas.js";
import {
  contentFormPageColumnSchema,
  contentFormQuestionSettingsSchema,
} from "../shared/form-page-schemas.js";
import {
  FORM_QUESTION_HELP_MAX_LENGTH,
  FORM_QUESTION_PLACEHOLDER_MAX_LENGTH,
} from "../shared/form-question-block.js";
import { updateContentFormQuestion } from "./_content-form-page.js";

export default defineAction({
  description:
    "Change one question on a collection's form page, named by the propertyId of the column it asks for; the page must ask that column (use configure-document-property for the collection's other columns). wording renames that column, since a question's wording is its column's name; only the name changes, so the column's choices, values and other settings stay. kind changes the column's type, only while no record holds an answer in it and no saved view filters, sorts, groups or dates by it; a choice question that becomes another kind loses its choices. addChoices and removeChoices edit a choice question's choices; a choice a record or a saved view's filter uses stays. The column's changes commit together or not at all. required, help and placeholder change the question on the page; null clears help or placeholder. Removing a question from the page with edit-document keeps its column and every answer in it. Needs edit access to the collection.",
  schema: z.object({
    databaseId: z.string().min(1).describe("Content collection ID"),
    viewId: z.string().min(1).describe("The collection's Form view ID"),
    propertyId: z
      .string()
      .min(1)
      .max(128)
      .describe(
        "The column the question asks for; name for the record's title",
      ),
    wording: z.string().max(FORM_QUESTION_WORDING_MAX_LENGTH).optional(),
    kind: z.enum(FORM_QUESTION_KINDS).optional(),
    addChoices: z
      .array(z.string().max(500))
      .max(FORM_QUESTION_CHOICES_MAX)
      .optional()
      .describe("Choices to add to a select or multi_select question"),
    removeChoices: z
      .array(z.string().min(1))
      .max(FORM_QUESTION_CHOICES_MAX)
      .optional()
      .describe("Option ids to remove; a choice someone already picked stays"),
    required: z.boolean().optional(),
    help: z.string().max(FORM_QUESTION_HELP_MAX_LENGTH).nullable().optional(),
    placeholder: z
      .string()
      .max(FORM_QUESTION_PLACEHOLDER_MAX_LENGTH)
      .nullable()
      .optional(),
    idempotencyKey: z
      .string()
      .min(16)
      .max(200)
      .optional()
      .describe(
        "Reuse unchanged to retry this change after a lost response; give each new change its own key",
      ),
  }),
  outputSchema: z.object({
    column: contentFormPageColumnSchema,
    blockId: z.string().nullable(),
    question: contentFormQuestionSettingsSchema.nullable(),
    changed: z
      .array(z.enum(["wording", "kind", "choices"]))
      .describe("What changed on the question's column"),
  }),
  mcpTool: "search",
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    openWorldHint: false,
  },
  run: async (args, ctx) => updateContentFormQuestion(args, ctx),
});
