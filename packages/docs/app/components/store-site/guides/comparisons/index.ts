import { acrobat } from "./acrobat";
import { amplitude } from "./amplitude";
import { appleNotes } from "./apple-notes";
import { arc } from "./arc";
import { chatgpt } from "./chatgpt";
import { claudeCode } from "./claude-code";
import { conductor } from "./conductor";
import { dropbox } from "./dropbox";
import { finder } from "./finder";
import { googleChrome } from "./google-chrome";
import { manus } from "./manus";
import { midjourney } from "./midjourney";
import { notion } from "./notion";
import { onenote } from "./onenote";
import { pitch } from "./pitch";
import { pixelmator } from "./pixelmator";
import { powerpoint } from "./powerpoint";
import { todoist } from "./todoist";
import type { GuideData } from "./types";
import { vsCode } from "./vs-code";
import { warp } from "./warp";

const pages: GuideData[] = [
  acrobat,
  amplitude,
  appleNotes,
  arc,
  chatgpt,
  claudeCode,
  conductor,
  dropbox,
  finder,
  googleChrome,
  manus,
  midjourney,
  notion,
  onenote,
  pitch,
  pixelmator,
  powerpoint,
  todoist,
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
