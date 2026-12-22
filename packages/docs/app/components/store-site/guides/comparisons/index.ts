import { arc } from "./arc";
import { chatgpt } from "./chatgpt";
import { claudeCode } from "./claude-code";
import { conductor } from "./conductor";
import { dropbox } from "./dropbox";
import { finder } from "./finder";
import { googleChrome } from "./google-chrome";
import { manus } from "./manus";
import { midjourney } from "./midjourney";
import { pixelmator } from "./pixelmator";
import type { GuideData } from "./types";
import { vsCode } from "./vs-code";
import { warp } from "./warp";

const pages: GuideData[] = [
  arc,
  chatgpt,
  claudeCode,
  conductor,
  dropbox,
  finder,
  googleChrome,
  manus,
  midjourney,
  pixelmator,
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
