import { z } from "zod";

import { CONTENT_FORM_ANSWER_TYPES } from "./content-forms";
import { DOCUMENT_PROPERTY_TYPES } from "./properties";

export const contentFormPageColumnSchema = z.object({
  id: z.string(),
  name: z.string(),
  type: z.enum(DOCUMENT_PROPERTY_TYPES),
  answerType: z.enum(CONTENT_FORM_ANSWER_TYPES).nullable(),
  choices: z.array(
    z.object({
      id: z.string(),
      label: z.string(),
      color: z.enum([
        "gray",
        "brown",
        "orange",
        "yellow",
        "green",
        "blue",
        "purple",
        "pink",
        "red",
      ]),
    }),
  ),
  primaryBody: z.boolean(),
});
export type ContentFormPageColumn = z.infer<typeof contentFormPageColumnSchema>;

export const contentFormPageFillSchema = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("ready"),
    questions: z.array(
      z.object({
        key: z.string(),
        blockId: z.string().nullable(),
        required: z.boolean(),
      }),
    ),
  }),
  z.object({ status: z.literal("unavailable") }),
]);
export type ContentFormPageFill = z.infer<typeof contentFormPageFillSchema>;

export const contentFormPageSchema = z.object({
  databaseId: z.string(),
  viewId: z.string(),
  viewName: z.string(),
  databaseDocumentId: z.string(),
  pageDocumentId: z.string().nullable(),
  pageAvailable: z.boolean(),
  canEdit: z.boolean(),
  columns: z.array(contentFormPageColumnSchema),
  fill: contentFormPageFillSchema
    .nullable()
    .describe(
      "The questions the form asks, in order, once per column, as answering it resolves them; null while the form has no live page",
    ),
  page: z
    .object({
      title: z.string(),
      content: z.string(),
      revision: z.string(),
      canOpen: z
        .boolean()
        .describe(
          "Whether you can open the page itself; false when only the collection is shared with you",
        ),
    })
    .nullable()
    .describe(
      "The form's page as answering the form shows it: its title and body, for anyone who can read the form, even without access to the page itself; null while the form has no live page",
    ),
});
export type ContentFormPage = z.infer<typeof contentFormPageSchema>;

export const contentFormPageReadSchema = z.object({
  form: contentFormPageSchema.nullable(),
});
export type ContentFormPageRead = z.infer<typeof contentFormPageReadSchema>;

export const contentFormQuestionSettingsSchema = z.object({
  propertyId: z.string(),
  required: z.boolean(),
  help: z.string().optional(),
  placeholder: z.string().optional(),
});
