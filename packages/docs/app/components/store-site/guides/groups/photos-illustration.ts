import { indesignAlternatives } from "../alternatives/indesign";
import { lightroomAlternatives } from "../alternatives/lightroom";
import { photoshopAlternatives } from "../alternatives/photoshop";
import { compositor } from "../apps/compositor";
import { photocraft } from "../apps/photocraft";
import { squoosh } from "../apps/squoosh";
import { indesign as indesignData } from "../comparisons/indesign";
import { lightroom as lightroomData } from "../comparisons/lightroom";
import { indesign } from "../originals/indesign";
import { lightroom } from "../originals/lightroom";
import { photoshop } from "../originals/photoshop";
import { tinypng } from "../originals/tinypng";
import type { GuideGroup } from "../types";

export const photosIllustration: GuideGroup = {
  originals: [indesign, lightroom, photoshop, tinypng],
  reviews: [photocraft, compositor, squoosh],
  alternatives: [
    indesignAlternatives,
    lightroomAlternatives,
    photoshopAlternatives,
  ],
  comparisons: [indesignData, lightroomData],
};
