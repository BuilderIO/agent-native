import { abletonLiveAlternatives } from "../alternatives/ableton-live";
import { afterEffectsAlternatives } from "../alternatives/after-effects";
import { auditionAlternatives } from "../alternatives/audition";
import { autocadAlternatives } from "../alternatives/autocad";
import { capcutAlternatives } from "../alternatives/capcut";
import { finalCutProAlternatives } from "../alternatives/final-cut-pro";
import { premiereProAlternatives } from "../alternatives/premiere-pro";
import { solidworksAlternatives } from "../alternatives/solidworks";
import { substance3dDesignerAlternatives } from "../alternatives/substance-3d-designer";
import { substance3dPainterAlternatives } from "../alternatives/substance-3d-painter";
import { audacity } from "../apps/audacity";
import { cadcraft } from "../apps/cadcraft";
import { concat } from "../apps/concat";
import { effectcraft } from "../apps/effectcraft";
import { filmcraft } from "../apps/filmcraft";
import { freecad } from "../apps/freecad";
import { helio } from "../apps/helio";
import { hyperframes } from "../apps/hyperframes";
import { kdenlive } from "../apps/kdenlive";
import { librecad } from "../apps/librecad";
import { materialcraft } from "../apps/materialcraft";
import { musescore } from "../apps/musescore";
import { opendaw } from "../apps/opendaw";
import { qcad } from "../apps/qcad";
import { shotcut } from "../apps/shotcut";
import { solidcraft } from "../apps/solidcraft";
import { soundcraft } from "../apps/soundcraft";
import { texturecraft } from "../apps/texturecraft";
import { abletonLive as abletonLiveData } from "../comparisons/ableton-live";
import { afterEffects as afterEffectsData } from "../comparisons/after-effects";
import { audition as auditionData } from "../comparisons/audition";
import { autocad as autocadData } from "../comparisons/autocad";
import { capcut as capcutData } from "../comparisons/capcut";
import { finalCutPro as finalCutProData } from "../comparisons/final-cut-pro";
import { premierePro as premiereProData } from "../comparisons/premiere-pro";
import { solidworks as solidworksData } from "../comparisons/solidworks";
import { substance3dDesigner as substance3dDesignerData } from "../comparisons/substance-3d-designer";
import { substance3dPainter as substance3dPainterData } from "../comparisons/substance-3d-painter";
import { abletonLive } from "../originals/ableton-live";
import { afterEffects } from "../originals/after-effects";
import { audition } from "../originals/audition";
import { autocad } from "../originals/autocad";
import { capcut } from "../originals/capcut";
import { finalCutPro } from "../originals/final-cut-pro";
import { premierePro } from "../originals/premiere-pro";
import { solidworks } from "../originals/solidworks";
import { substance3dDesigner } from "../originals/substance-3d-designer";
import { substance3dPainter } from "../originals/substance-3d-painter";
import type { GuideGroup } from "../types";

export const cadAudioVideo: GuideGroup = {
  originals: [
    afterEffects,
    abletonLive,
    audition,
    premierePro,
    substance3dDesigner,
    capcut,
    finalCutPro,
    autocad,
    solidworks,
    substance3dPainter,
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
    cadcraft,
    solidcraft,
    texturecraft,
    freecad,
    qcad,
    librecad,
    filmcraft,
    concat,
  ],
  alternatives: [
    abletonLiveAlternatives,
    afterEffectsAlternatives,
    auditionAlternatives,
    capcutAlternatives,
    finalCutProAlternatives,
    premiereProAlternatives,
    substance3dDesignerAlternatives,
    autocadAlternatives,
    solidworksAlternatives,
    substance3dPainterAlternatives,
  ],
  comparisons: [
    abletonLiveData,
    afterEffectsData,
    auditionData,
    capcutData,
    finalCutProData,
    premiereProData,
    substance3dDesignerData,
    autocadData,
    solidworksData,
    substance3dPainterData,
  ],
};
