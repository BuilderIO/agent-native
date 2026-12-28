import { arcAlternatives } from "../alternatives/arc";
import { dropboxAlternatives } from "../alternatives/dropbox";
import { figmaAlternatives } from "../alternatives/figma";
import { finderAlternatives } from "../alternatives/finder";
import { googleChromeAlternatives } from "../alternatives/google-chrome";
import { midjourneyAlternatives } from "../alternatives/midjourney";
import { pixelmatorAlternatives } from "../alternatives/pixelmator";
import { arc as arcData } from "../comparisons/arc";
import { dropbox as dropboxData } from "../comparisons/dropbox";
import { figma as figmaData } from "../comparisons/figma";
import { finder as finderData } from "../comparisons/finder";
import { googleChrome as googleChromeData } from "../comparisons/google-chrome";
import { midjourney as midjourneyData } from "../comparisons/midjourney";
import { pixelmator as pixelmatorData } from "../comparisons/pixelmator";
import { arc } from "../originals/arc";
import { dropbox } from "../originals/dropbox";
import { figma } from "../originals/figma";
import { finder } from "../originals/finder";
import { googleChrome } from "../originals/google-chrome";
import { midjourney } from "../originals/midjourney";
import { pixelmator } from "../originals/pixelmator";
import type { GuideGroup } from "../types";

export const browsersFiles: GuideGroup = {
  originals: [
    arc,
    dropbox,
    figma,
    finder,
    googleChrome,
    midjourney,
    pixelmator,
  ],
  alternatives: [
    arcAlternatives,
    dropboxAlternatives,
    figmaAlternatives,
    finderAlternatives,
    googleChromeAlternatives,
    midjourneyAlternatives,
    pixelmatorAlternatives,
  ],
  comparisons: [
    arcData,
    dropboxData,
    figmaData,
    finderData,
    googleChromeData,
    midjourneyData,
    pixelmatorData,
  ],
};
