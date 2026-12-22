import { acrobat } from "./acrobat";
import { amplitude } from "./amplitude";
import { appleNotes } from "./apple-notes";
import { chatgpt } from "./chatgpt";
import { claudeCode } from "./claude-code";
import { conductor } from "./conductor";
import { gmail } from "./gmail";
import { googleCalendar } from "./google-calendar";
import { googleDocs } from "./google-docs";
import { manus } from "./manus";
import { notion } from "./notion";
import { onenote } from "./onenote";
import { pitch } from "./pitch";
import { powerpoint } from "./powerpoint";
import { todoist } from "./todoist";
import type { GuideData } from "./types";
import { vsCode } from "./vs-code";
import { warp } from "./warp";
import { word } from "./word";

const pages: GuideData[] = [
  acrobat,
  amplitude,
  appleNotes,
  chatgpt,
  claudeCode,
  conductor,
  gmail,
  googleCalendar,
  googleDocs,
  manus,
  notion,
  onenote,
  pitch,
  powerpoint,
  todoist,
  vsCode,
  warp,
  word,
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
