import { abletonLiveAlternatives } from "../alternatives/ableton-live";
import { afterEffectsAlternatives } from "../alternatives/after-effects";
import { auditionAlternatives } from "../alternatives/audition";
import { substance3dDesignerAlternatives } from "../alternatives/substance-3d-designer";
import { audacity } from "../apps/audacity";
import { effectcraft } from "../apps/effectcraft";
import { helio } from "../apps/helio";
import { hyperframes } from "../apps/hyperframes";
import { kdenlive } from "../apps/kdenlive";
import { materialcraft } from "../apps/materialcraft";
import { musescore } from "../apps/musescore";
import { opendaw } from "../apps/opendaw";
import { shotcut } from "../apps/shotcut";
import { soundcraft } from "../apps/soundcraft";
import { abletonLive as abletonLiveData } from "../comparisons/ableton-live";
import { afterEffects as afterEffectsData } from "../comparisons/after-effects";
import { audition as auditionData } from "../comparisons/audition";
import { substance3dDesigner as substance3dDesignerData } from "../comparisons/substance-3d-designer";
import { abletonLive } from "../originals/ableton-live";
import { afterEffects } from "../originals/after-effects";
import { audition } from "../originals/audition";
import { premierePro } from "../originals/premiere-pro";
import { substance3dDesigner } from "../originals/substance-3d-designer";
import type { GuideGroup } from "../types";

export const cadAudioVideo: GuideGroup = {
  originals: [
    afterEffects,
    abletonLive,
    audition,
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
    effectcraft,
    hyperframes,
    musescore,
  ],
  alternatives: [
    abletonLiveAlternatives,
    afterEffectsAlternatives,
    auditionAlternatives,
    substance3dDesignerAlternatives,
  ],
  comparisons: [
    abletonLiveData,
    afterEffectsData,
    auditionData,
    substance3dDesignerData,
  ],
};
