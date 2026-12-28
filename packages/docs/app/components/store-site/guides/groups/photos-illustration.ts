import { googlePhotosAlternatives } from "../alternatives/google-photos";
import { illustratorAlternatives } from "../alternatives/illustrator";
import { indesignAlternatives } from "../alternatives/indesign";
import { lightroomAlternatives } from "../alternatives/lightroom";
import { photoshopAlternatives } from "../alternatives/photoshop";
import { tinypngAlternatives } from "../alternatives/tinypng";
import { googlePhotos as googlePhotosData } from "../comparisons/google-photos";
import { illustrator as illustratorData } from "../comparisons/illustrator";
import { indesign as indesignData } from "../comparisons/indesign";
import { lightroom as lightroomData } from "../comparisons/lightroom";
import { tinypng as tinypngData } from "../comparisons/tinypng";
import { googlePhotos } from "../originals/google-photos";
import { illustrator } from "../originals/illustrator";
import { indesign } from "../originals/indesign";
import { lightroom } from "../originals/lightroom";
import { photoshop } from "../originals/photoshop";
import { tinypng } from "../originals/tinypng";
import type { GuideGroup } from "../types";

export const photosIllustration: GuideGroup = {
  originals: [
    googlePhotos,
    illustrator,
    indesign,
    lightroom,
    photoshop,
    tinypng,
  ],
  alternatives: [
    googlePhotosAlternatives,
    illustratorAlternatives,
    indesignAlternatives,
    lightroomAlternatives,
    photoshopAlternatives,
    tinypngAlternatives,
  ],
  comparisons: [
    googlePhotosData,
    illustratorData,
    indesignData,
    lightroomData,
    tinypngData,
  ],
};
