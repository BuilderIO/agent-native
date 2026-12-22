import { googlePhotosAlternatives } from "../alternatives/google-photos";
import { indesignAlternatives } from "../alternatives/indesign";
import { lightroomAlternatives } from "../alternatives/lightroom";
import { photoshopAlternatives } from "../alternatives/photoshop";
import { compositor } from "../apps/compositor";
import { designcraft } from "../apps/designcraft";
import { immich } from "../apps/immich";
import { photocraft } from "../apps/photocraft";
import { squoosh } from "../apps/squoosh";
import { googlePhotos as googlePhotosData } from "../comparisons/google-photos";
import { indesign as indesignData } from "../comparisons/indesign";
import { lightroom as lightroomData } from "../comparisons/lightroom";
import { googlePhotos } from "../originals/google-photos";
import { indesign } from "../originals/indesign";
import { lightroom } from "../originals/lightroom";
import { photoshop } from "../originals/photoshop";
import { tinypng } from "../originals/tinypng";
import type { GuideGroup } from "../types";

export const photosIllustration: GuideGroup = {
  originals: [googlePhotos, indesign, lightroom, photoshop, tinypng],
  reviews: [photocraft, compositor, designcraft, immich, squoosh],
  alternatives: [
    googlePhotosAlternatives,
    indesignAlternatives,
    lightroomAlternatives,
    photoshopAlternatives,
  ],
  comparisons: [googlePhotosData, indesignData, lightroomData],
};
