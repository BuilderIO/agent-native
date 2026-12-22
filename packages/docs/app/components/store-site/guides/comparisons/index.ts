import { arc } from "./arc";
import { dropbox } from "./dropbox";
import { excel } from "./excel";
import { googleChrome } from "./google-chrome";
import type { GuideData } from "./types";

const pages: GuideData[] = [arc, dropbox, excel, googleChrome];

export function guideData(slug: string | undefined) {
  return pages.find((page) => page.slug === slug);
}
