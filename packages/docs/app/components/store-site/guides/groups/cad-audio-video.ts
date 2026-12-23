import { abletonLiveAlternatives } from "../alternatives/ableton-live";
import { auditionAlternatives } from "../alternatives/audition";
import { autocadAlternatives } from "../alternatives/autocad";
import { solidworksAlternatives } from "../alternatives/solidworks";
import { substance3dDesignerAlternatives } from "../alternatives/substance-3d-designer";
import { substance3dPainterAlternatives } from "../alternatives/substance-3d-painter";
import { audacity } from "../apps/audacity";
import { cadcraft } from "../apps/cadcraft";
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
import { solidworks as solidworksData } from "../comparisons/solidworks";
import { substance3dDesigner as substance3dDesignerData } from "../comparisons/substance-3d-designer";
import { substance3dPainter as substance3dPainterData } from "../comparisons/substance-3d-painter";
import { abletonLive } from "../originals/ableton-live";
import { audition } from "../originals/audition";
import { autocad } from "../originals/autocad";
import { premierePro } from "../originals/premiere-pro";
import { solidworks } from "../originals/solidworks";
import { substance3dDesigner } from "../originals/substance-3d-designer";
import { substance3dPainter } from "../originals/substance-3d-painter";
import type { GuideGroup } from "../types";

export const cadAudioVideo: GuideGroup = {
  originals: [
    abletonLive,
    audition,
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
  ],
  alternatives: [
    abletonLiveAlternatives,
    auditionAlternatives,
    substance3dDesignerAlternatives,
    autocadAlternatives,
    solidworksAlternatives,
    substance3dPainterAlternatives,
  ],
  comparisons: [
    abletonLiveData,
    auditionData,
    substance3dDesignerData,
    autocadData,
    solidworksData,
    substance3dPainterData,
  ],
};
