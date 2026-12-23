import { abletonLiveAlternatives } from "../alternatives/ableton-live";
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
import { filmcraft } from "../apps/filmcraft";
import { freecad } from "../apps/freecad";
import { helio } from "../apps/helio";
import { kdenlive } from "../apps/kdenlive";
import { librecad } from "../apps/librecad";
import { materialcraft } from "../apps/materialcraft";
import { opendaw } from "../apps/opendaw";
import { qcad } from "../apps/qcad";
import { shotcut } from "../apps/shotcut";
import { solidcraft } from "../apps/solidcraft";
import { soundcraft } from "../apps/soundcraft";
import { texturecraft } from "../apps/texturecraft";
import { abletonLive as abletonLiveData } from "../comparisons/ableton-live";
import { audition as auditionData } from "../comparisons/audition";
import { autocad as autocadData } from "../comparisons/autocad";
import { capcut as capcutData } from "../comparisons/capcut";
import { finalCutPro as finalCutProData } from "../comparisons/final-cut-pro";
import { premierePro as premiereProData } from "../comparisons/premiere-pro";
import { solidworks as solidworksData } from "../comparisons/solidworks";
import { substance3dDesigner as substance3dDesignerData } from "../comparisons/substance-3d-designer";
import { substance3dPainter as substance3dPainterData } from "../comparisons/substance-3d-painter";
import { abletonLive } from "../originals/ableton-live";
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
    abletonLive,
    audition,
    capcut,
    finalCutPro,
    premierePro,
    substance3dDesigner,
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
