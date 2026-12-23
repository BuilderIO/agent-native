import { abletonLiveAlternatives } from "../alternatives/ableton-live";
import { auditionAlternatives } from "../alternatives/audition";
import { capcutAlternatives } from "../alternatives/capcut";
import { finalCutProAlternatives } from "../alternatives/final-cut-pro";
import { premiereProAlternatives } from "../alternatives/premiere-pro";
import { substance3dDesignerAlternatives } from "../alternatives/substance-3d-designer";
import { audacity } from "../apps/audacity";
import { concat } from "../apps/concat";
import { filmcraft } from "../apps/filmcraft";
import { helio } from "../apps/helio";
import { kdenlive } from "../apps/kdenlive";
import { materialcraft } from "../apps/materialcraft";
import { opendaw } from "../apps/opendaw";
import { shotcut } from "../apps/shotcut";
import { soundcraft } from "../apps/soundcraft";
import { abletonLive as abletonLiveData } from "../comparisons/ableton-live";
import { audition as auditionData } from "../comparisons/audition";
import { capcut as capcutData } from "../comparisons/capcut";
import { finalCutPro as finalCutProData } from "../comparisons/final-cut-pro";
import { premierePro as premiereProData } from "../comparisons/premiere-pro";
import { substance3dDesigner as substance3dDesignerData } from "../comparisons/substance-3d-designer";
import { abletonLive } from "../originals/ableton-live";
import { audition } from "../originals/audition";
import { capcut } from "../originals/capcut";
import { finalCutPro } from "../originals/final-cut-pro";
import { premierePro } from "../originals/premiere-pro";
import { substance3dDesigner } from "../originals/substance-3d-designer";
import type { GuideGroup } from "../types";

export const cadAudioVideo: GuideGroup = {
  originals: [
    abletonLive,
    audition,
    capcut,
    finalCutPro,
    premierePro,
    substance3dDesigner,
  ],
  reviews: [
    opendaw,
    helio,
    audacity,
    soundcraft,
    materialcraft,
    kdenlive,
    shotcut,
    filmcraft,
    concat,
  ],
  alternatives: [
    abletonLiveAlternatives,
    auditionAlternatives,
    capcutAlternatives,
    finalCutProAlternatives,
    premiereProAlternatives,
    substance3dDesignerAlternatives,
  ],
  comparisons: [
    abletonLiveData,
    auditionData,
    capcutData,
    finalCutProData,
    premiereProData,
    substance3dDesignerData,
  ],
};
