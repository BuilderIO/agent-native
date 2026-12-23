import { z } from "zod";

/** What a page shown in a chat draws, as create-document and get-page-view answer it. */
export const pageViewSchema = z.object({
  id: z.string(),
  title: z.string(),
  icon: z.string().nullish(),
  content: z.string(),
  contentPage: z.object({ nextOffset: z.number().optional() }).optional(),
  privateMediaLinks: z
    .object({
      expiresAt: z.string().optional(),
      links: z.array(z.object({ src: z.string(), url: z.string() })),
    })
    .optional(),
});

export type PageView = z.infer<typeof pageViewSchema>;

export function requirePageView(value: unknown): PageView {
  return pageViewSchema.parse(value);
}

export function parsePageView(value: unknown): PageView | null {
  return pageViewSchema.safeParse(value).data ?? null;
}
