import { photoshopAlternatives } from "../alternatives/photoshop";
import { compositor } from "../apps/compositor";
import { photocraft } from "../apps/photocraft";
import { photoshop } from "../originals/photoshop";
import type { GuideGroup } from "../types";

export const photosIllustration: GuideGroup = {
  originals: [photoshop],
  reviews: [photocraft, compositor],
  alternatives: [photoshopAlternatives],
  comparisons: [],
};
