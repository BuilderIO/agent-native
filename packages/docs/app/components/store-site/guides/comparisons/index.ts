import { arc } from "./arc";
import { dropbox } from "./dropbox";
import { finder } from "./finder";
import { googleChrome } from "./google-chrome";
import { midjourney } from "./midjourney";
import { pixelmator } from "./pixelmator";
import type { GuideData } from "./types";

const pages: GuideData[] = [
  arc,
  dropbox,
  finder,
  googleChrome,
  midjourney,
  pixelmator,
];

export function guideData(slug: string | undefined) {
  return pages.find((page) => page.slug === slug);
}

export function sharedEntry<T>(
  entries: Partial<Record<string, T>>,
  slug: string | undefined,
) {
  return slug && !guideData(slug) ? entries[slug] : undefined;
}
