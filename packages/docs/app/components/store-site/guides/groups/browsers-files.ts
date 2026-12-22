import { arcAlternatives } from "../alternatives/arc";
import { dropboxAlternatives } from "../alternatives/dropbox";
import { finderAlternatives } from "../alternatives/finder";
import { googleChromeAlternatives } from "../alternatives/google-chrome";
import { pixelmatorAlternatives } from "../alternatives/pixelmator";
import { brave } from "../apps/brave";
import { rustyfiles } from "../apps/rustyfiles";
import { syncthing } from "../apps/syncthing";
import { zen } from "../apps/zen";
import { arc as arcData } from "../comparisons/arc";
import { dropbox as dropboxData } from "../comparisons/dropbox";
import { finder as finderData } from "../comparisons/finder";
import { googleChrome as googleChromeData } from "../comparisons/google-chrome";
import { pixelmator as pixelmatorData } from "../comparisons/pixelmator";
import { arc } from "../originals/arc";
import { dropbox } from "../originals/dropbox";
import { finder } from "../originals/finder";
import { googleChrome } from "../originals/google-chrome";
import { pixelmator } from "../originals/pixelmator";
import type { GuideGroup } from "../types";

export const browsersFiles: GuideGroup = {
  originals: [arc, dropbox, finder, googleChrome, pixelmator],
  reviews: [brave, rustyfiles, syncthing, zen],
  alternatives: [
    arcAlternatives,
    dropboxAlternatives,
    finderAlternatives,
    googleChromeAlternatives,
    pixelmatorAlternatives,
  ],
  comparisons: [
    arcData,
    dropboxData,
    finderData,
    googleChromeData,
    pixelmatorData,
  ],
};
