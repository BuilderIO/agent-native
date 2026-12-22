import { claudeCode } from "./claude-code";
import { conductor } from "./conductor";
import { excel } from "./excel";
import { manus } from "./manus";
import type { GuideData } from "./types";
import { vsCode } from "./vs-code";
import { warp } from "./warp";

const pages: GuideData[] = [claudeCode, conductor, excel, manus, vsCode, warp];

export function guideData(slug: string | undefined) {
  return pages.find((page) => page.slug === slug);
}
