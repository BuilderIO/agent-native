import { acrobat } from "./acrobat";
import { amplitude } from "./amplitude";
import { excel } from "./excel";
import { pitch } from "./pitch";
import { powerpoint } from "./powerpoint";
import type { GuideData } from "./types";

const pages: GuideData[] = [acrobat, amplitude, excel, pitch, powerpoint];

export function guideData(slug: string | undefined) {
  return pages.find((page) => page.slug === slug);
}
