import { z } from "zod";

const pageViewSchema = z.object({
  id: z.string(),
  title: z.string(),
  icon: z.string().nullish(),
  content: z.string(),
  contentPage: z.object({ nextOffset: z.number().optional() }).optional(),
  privateMediaLinks: z
    .object({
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

export function pageViewMediaLinks(page: PageView) {
  return (page.privateMediaLinks?.links ?? []).map(({ src, url }) => ({
    src,
    url: `${url}${url.includes("?") ? "&" : "?"}bytes=1`,
  }));
}
