import { acrobatAlternatives } from "../alternatives/acrobat";
import { amplitudeAlternatives } from "../alternatives/amplitude";
import { appleNotesAlternatives } from "../alternatives/apple-notes";
import { notionAlternatives } from "../alternatives/notion";
import { onenoteAlternatives } from "../alternatives/onenote";
import { pitchAlternatives } from "../alternatives/pitch";
import { powerpointAlternatives } from "../alternatives/powerpoint";
import { todoistAlternatives } from "../alternatives/todoist";
import { appflowy } from "../apps/appflowy";
import { memos } from "../apps/memos";
import { notecraft } from "../apps/notecraft";
import { superProductivity } from "../apps/super-productivity";
import { acrobat as acrobatData } from "../comparisons/acrobat";
import { amplitude as amplitudeData } from "../comparisons/amplitude";
import { appleNotes as appleNotesData } from "../comparisons/apple-notes";
import { notion as notionData } from "../comparisons/notion";
import { onenote as onenoteData } from "../comparisons/onenote";
import { pitch as pitchData } from "../comparisons/pitch";
import { powerpoint as powerpointData } from "../comparisons/powerpoint";
import { todoist as todoistData } from "../comparisons/todoist";
import { acrobat } from "../originals/acrobat";
import { amplitude } from "../originals/amplitude";
import { appleNotes } from "../originals/apple-notes";
import { notion } from "../originals/notion";
import { onenote } from "../originals/onenote";
import { pitch } from "../originals/pitch";
import { powerpoint } from "../originals/powerpoint";
import { todoist } from "../originals/todoist";
import type { GuideGroup } from "../types";

export const documentsNotes: GuideGroup = {
  originals: [
    acrobat,
    amplitude,
    appleNotes,
    notion,
    onenote,
    pitch,
    powerpoint,
    todoist,
  ],
  reviews: [appflowy, memos, notecraft, superProductivity],
  alternatives: [
    acrobatAlternatives,
    amplitudeAlternatives,
    appleNotesAlternatives,
    notionAlternatives,
    onenoteAlternatives,
    pitchAlternatives,
    powerpointAlternatives,
    todoistAlternatives,
  ],
  comparisons: [
    acrobatData,
    amplitudeData,
    appleNotesData,
    notionData,
    onenoteData,
    pitchData,
    powerpointData,
    todoistData,
  ],
};
