import { chatgpt } from "./chatgpt";
import { claudeCode } from "./claude-code";
import { conductor } from "./conductor";
import { datagrip } from "./datagrip";
import { excel } from "./excel";
import { manus } from "./manus";
import { tableplus } from "./tableplus";
import type { GuideData } from "./types";
import { vsCode } from "./vs-code";
import { warp } from "./warp";

const pages: GuideData[] = [
  chatgpt,
  claudeCode,
  conductor,
  datagrip,
  excel,
  manus,
  tableplus,
  vsCode,
  warp,
];

export function guideData(slug: string | undefined) {
  return pages.find((page) => page.slug === slug);
}
