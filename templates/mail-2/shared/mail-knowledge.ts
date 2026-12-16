import { z } from "zod";

export const KNOWLEDGE_FILE_LIMIT = 2 * 1024 * 1024;
export const knowledgeKindSchema = z.enum(["file", "link", "text"]);
export type KnowledgeKind = z.infer<typeof knowledgeKindSchema>;
const identity = {
  id: z
    .string()
    .uuid()
    .describe("A stable entry UUID; reuse it when retrying a create."),
  name: z
    .string()
    .trim()
    .min(1)
    .max(200)
    .describe("A short name for this private knowledge source."),
};
const publicLink = z
  .string()
  .trim()
  .max(4096)
  .url()
  .refine((value) => {
    if (!URL.canParse(value)) return false;
    const url = new URL(value);
    return (
      ["http:", "https:"].includes(url.protocol) &&
      !url.username &&
      !url.password
    );
  }, "Enter an HTTP or HTTPS link without credentials.");
export const knowledgeDraftSchema = z.discriminatedUnion("kind", [
  z
    .object({
      ...identity,
      kind: z.literal("text"),
      text: z
        .string()
        .trim()
        .min(1)
        .max(100000)
        .describe("The source text to save."),
    })
    .strict(),
  z
    .object({
      ...identity,
      kind: z.literal("link"),
      url: publicLink.describe(
        "The source link. Saving a link does not fetch its contents.",
      ),
    })
    .strict(),
  z
    .object({
      ...identity,
      kind: z.literal("file"),
      fileName: z.string().min(1).max(255).describe("The uploaded file name."),
      mediaType: z
        .string()
        .min(1)
        .max(200)
        .describe("The file MIME type, or application/octet-stream."),
      data: z
        .string()
        .min(1)
        .max(Math.ceil(KNOWLEDGE_FILE_LIMIT / 3) * 4)
        .regex(
          /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/,
        )
        .describe(
          "File bytes as canonical base64; maximum decoded size 2 MiB.",
        ),
    })
    .strict(),
]);
export type KnowledgeDraft = z.infer<typeof knowledgeDraftSchema>;
export const knowledgeSummarySchema = z
  .object({
    id: z.string().uuid(),
    name: identity.name,
    kind: knowledgeKindSchema,
    createdAt: z.string().datetime(),
  })
  .strict();
const created = { createdAt: z.string().datetime() };
export const knowledgeEntrySchema = z.union([
  knowledgeDraftSchema.options[0].extend(created),
  knowledgeDraftSchema.options[1].extend(created),
  knowledgeDraftSchema.options[2].extend(created),
]);
export type KnowledgeEntry = KnowledgeDraft & { createdAt: string };
export type KnowledgeSummary = Pick<
  KnowledgeEntry,
  "id" | "kind" | "name" | "createdAt"
>;

export function summarizeKnowledge(entry: KnowledgeEntry): KnowledgeSummary {
  return {
    id: entry.id,
    kind: entry.kind,
    name: entry.name,
    createdAt: entry.createdAt,
  };
}
