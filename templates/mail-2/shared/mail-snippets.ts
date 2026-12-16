import { z } from "zod";

export const mailSnippetSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1),
    body: z.string().min(1),
    sends: z.number().int().nonnegative().optional(),
    opens: z.number().int().nonnegative().optional(),
    replies: z.number().int().nonnegative().optional(),
    modifiedAt: z.string().datetime().optional(),
    lastSentAt: z.string().datetime().optional(),
  })
  .strict();

export const mailSnippetListSchema = z.array(mailSnippetSchema).max(500);

export const mailSnippetListOutputSchema = z
  .object({ snippets: mailSnippetListSchema })
  .strict();

export type MailSnippetRecord = z.infer<typeof mailSnippetSchema>;
