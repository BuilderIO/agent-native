import { abletonLiveAlternatives } from "../alternatives/ableton-live";
import { auditionAlternatives } from "../alternatives/audition";
import { audacity } from "../apps/audacity";
import { helio } from "../apps/helio";
import { opendaw } from "../apps/opendaw";
import { abletonLive as abletonLiveData } from "../comparisons/ableton-live";
import { audition as auditionData } from "../comparisons/audition";
import { abletonLive } from "../originals/ableton-live";
import { audition } from "../originals/audition";
import type { GuideGroup } from "../types";

export const cadAudioVideo: GuideGroup = {
  originals: [abletonLive, audition],
  reviews: [opendaw, helio, audacity],
  alternatives: [abletonLiveAlternatives, auditionAlternatives],
  comparisons: [abletonLiveData, auditionData],
};
