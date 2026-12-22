import { acrobatAlternatives } from "../alternatives/acrobat";
import { amplitudeAlternatives } from "../alternatives/amplitude";
import { appleNotesAlternatives } from "../alternatives/apple-notes";
import { gmailAlternatives } from "../alternatives/gmail";
import { googleCalendarAlternatives } from "../alternatives/google-calendar";
import { googleDocsAlternatives } from "../alternatives/google-docs";
import { notionAlternatives } from "../alternatives/notion";
import { onenoteAlternatives } from "../alternatives/onenote";
import { pitchAlternatives } from "../alternatives/pitch";
import { powerpointAlternatives } from "../alternatives/powerpoint";
import { todoistAlternatives } from "../alternatives/todoist";
import { wordAlternatives } from "../alternatives/word";
import { appflowy } from "../apps/appflowy";
import { deckcraft } from "../apps/deckcraft";
import { memos } from "../apps/memos";
import { notecraft } from "../apps/notecraft";
import { openslide } from "../apps/openslide";
import { pdfcraft } from "../apps/pdfcraft";
import { posthog } from "../apps/posthog";
import { superProductivity } from "../apps/super-productivity";
import { wordcraft } from "../apps/wordcraft";
import { acrobat as acrobatData } from "../comparisons/acrobat";
import { amplitude as amplitudeData } from "../comparisons/amplitude";
import { appleNotes as appleNotesData } from "../comparisons/apple-notes";
import { gmail as gmailData } from "../comparisons/gmail";
import { googleCalendar as googleCalendarData } from "../comparisons/google-calendar";
import { googleDocs as googleDocsData } from "../comparisons/google-docs";
import { notion as notionData } from "../comparisons/notion";
import { onenote as onenoteData } from "../comparisons/onenote";
import { pitch as pitchData } from "../comparisons/pitch";
import { powerpoint as powerpointData } from "../comparisons/powerpoint";
import { todoist as todoistData } from "../comparisons/todoist";
import { word as wordData } from "../comparisons/word";
import { acrobat } from "../originals/acrobat";
import { amplitude } from "../originals/amplitude";
import { appleNotes } from "../originals/apple-notes";
import { gmail } from "../originals/gmail";
import { googleCalendar } from "../originals/google-calendar";
import { googleDocs } from "../originals/google-docs";
import { notion } from "../originals/notion";
import { onenote } from "../originals/onenote";
import { pitch } from "../originals/pitch";
import { powerpoint } from "../originals/powerpoint";
import { todoist } from "../originals/todoist";
import { word } from "../originals/word";
import type { GuideGroup } from "../types";

export const documentsNotes: GuideGroup = {
  originals: [
    acrobat,
    amplitude,
    appleNotes,
    gmail,
    googleCalendar,
    googleDocs,
    notion,
    onenote,
    pitch,
    powerpoint,
    todoist,
    word,
  ],
  reviews: [
    appflowy,
    memos,
    notecraft,
    superProductivity,
    deckcraft,
    openslide,
    pdfcraft,
    posthog,
    wordcraft,
  ],
  alternatives: [
    acrobatAlternatives,
    amplitudeAlternatives,
    appleNotesAlternatives,
    gmailAlternatives,
    googleCalendarAlternatives,
    googleDocsAlternatives,
    notionAlternatives,
    onenoteAlternatives,
    pitchAlternatives,
    powerpointAlternatives,
    todoistAlternatives,
    wordAlternatives,
  ],
  comparisons: [
    acrobatData,
    amplitudeData,
    appleNotesData,
    gmailData,
    googleCalendarData,
    googleDocsData,
    notionData,
    onenoteData,
    pitchData,
    powerpointData,
    todoistData,
    wordData,
  ],
};
