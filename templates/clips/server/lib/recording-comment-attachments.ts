import { z } from "zod";

export const commentAttachmentsSchema = z
  .array(
    z.object({
      url: z.string().min(1),
      name: z.string().optional(),
      contentType: z.string().optional(),
      provider: z.string().optional(),
    }),
  )
  .max(5);

const redactedImagesSchema = z.array(
  z.object({
    url: z.string().nullable(),
    name: z.string().nullable(),
    contentType: z.string().nullish(),
    provider: z.string().nullish(),
  }),
);

export function listedCommentAttachments(value: unknown) {
  if (!Array.isArray(value)) return [];
  return redactedImagesSchema
    .parse(value)
    .flatMap(({ url, name, contentType, provider }) =>
      url === null
        ? []
        : [
            {
              url,
              name: name ?? "image",
              ...(contentType ? { contentType } : {}),
              ...(provider ? { provider } : {}),
            },
          ],
    );
}
