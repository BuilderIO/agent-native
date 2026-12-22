import { lightroomAlternatives } from "../alternatives/lightroom";
import { photoshopAlternatives } from "../alternatives/photoshop";
import { compositor } from "../apps/compositor";
import { photocraft } from "../apps/photocraft";
import { squoosh } from "../apps/squoosh";
import { lightroom as lightroomData } from "../comparisons/lightroom";
import { lightroom } from "../originals/lightroom";
import { photoshop } from "../originals/photoshop";
import { tinypng } from "../originals/tinypng";
import type { GuideGroup } from "../types";

export const photosIllustration: GuideGroup = {
  originals: [lightroom, photoshop, tinypng],
  reviews: [photocraft, compositor, squoosh],
  alternatives: [lightroomAlternatives, photoshopAlternatives],
  comparisons: [lightroomData],
};
