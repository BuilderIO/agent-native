import { excel } from "./excel";
import type { GuideData } from "./types";

const pages: GuideData[] = [excel];

export function guideData(slug: string | undefined) {
  return pages.find((page) => page.slug === slug);
}
