import { acrobat } from "./acrobat";
import { amplitude } from "./amplitude";
import { appleNotes } from "./apple-notes";
import { notion } from "./notion";
import { onenote } from "./onenote";
import { pitch } from "./pitch";
import { powerpoint } from "./powerpoint";
import { todoist } from "./todoist";
import type { GuideData } from "./types";

const pages: GuideData[] = [
  acrobat,
  amplitude,
  appleNotes,
  notion,
  onenote,
  pitch,
  powerpoint,
  todoist,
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
