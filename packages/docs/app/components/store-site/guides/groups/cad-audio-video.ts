import { abletonLiveAlternatives } from "../alternatives/ableton-live";
import { auditionAlternatives } from "../alternatives/audition";
import { substance3dDesignerAlternatives } from "../alternatives/substance-3d-designer";
import { audacity } from "../apps/audacity";
import { helio } from "../apps/helio";
import { materialcraft } from "../apps/materialcraft";
import { opendaw } from "../apps/opendaw";
import { soundcraft } from "../apps/soundcraft";
import { abletonLive as abletonLiveData } from "../comparisons/ableton-live";
import { audition as auditionData } from "../comparisons/audition";
import { substance3dDesigner as substance3dDesignerData } from "../comparisons/substance-3d-designer";
import { abletonLive } from "../originals/ableton-live";
import { audition } from "../originals/audition";
import { substance3dDesigner } from "../originals/substance-3d-designer";
import type { GuideGroup } from "../types";

export const cadAudioVideo: GuideGroup = {
  originals: [abletonLive, audition, substance3dDesigner],
  reviews: [opendaw, helio, audacity, soundcraft, materialcraft],
  alternatives: [
    abletonLiveAlternatives,
    auditionAlternatives,
    substance3dDesignerAlternatives,
  ],
  comparisons: [abletonLiveData, auditionData, substance3dDesignerData],
};
