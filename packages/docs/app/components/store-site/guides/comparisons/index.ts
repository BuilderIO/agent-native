import { acrobat } from "./acrobat";
import { amplitude } from "./amplitude";
import { pitch } from "./pitch";
import { powerpoint } from "./powerpoint";
import type { GuideData } from "./types";

const pages: GuideData[] = [acrobat, amplitude, pitch, powerpoint];

export function guideData(slug: string | undefined) {
  return pages.find((page) => page.slug === slug);
}

export function sharedEntry<T>(
  entries: Partial<Record<string, T>>,
  slug: string | undefined,
) {
  return slug && !guideData(slug) ? entries[slug] : undefined;
}
