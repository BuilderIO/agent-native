import { chatgpt } from "./chatgpt";
import { claudeCode } from "./claude-code";
import { conductor } from "./conductor";
import { cursor } from "./cursor";
import { datagrip } from "./datagrip";
import { dbdiagramIo } from "./dbdiagram-io";
import { lucidchart } from "./lucidchart";
import { manus } from "./manus";
import { miro } from "./miro";
import { omnigraffle } from "./omnigraffle";
import { sibelius } from "./sibelius";
import { tableplus } from "./tableplus";
import { tldraw } from "./tldraw";
import type { GuideData } from "./types";
import { vsCode } from "./vs-code";
import { warp } from "./warp";

const pages: GuideData[] = [
  chatgpt,
  claudeCode,
  conductor,
  cursor,
  datagrip,
  dbdiagramIo,
  lucidchart,
  manus,
  miro,
  omnigraffle,
  sibelius,
  tableplus,
  tldraw,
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
