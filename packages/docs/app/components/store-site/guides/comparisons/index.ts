import { chatgpt } from "./chatgpt";
import { claudeCode } from "./claude-code";
import { conductor } from "./conductor";
import { excel } from "./excel";
import { googleSheets } from "./google-sheets";
import { manus } from "./manus";
import type { GuideData } from "./types";
import { vsCode } from "./vs-code";
import { warp } from "./warp";

const pages: GuideData[] = [
  chatgpt,
  claudeCode,
  conductor,
  excel,
  googleSheets,
  manus,
  vsCode,
  warp,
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
