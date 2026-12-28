import { acrobatAlternatives } from "../alternatives/acrobat";
import { amplitudeAlternatives } from "../alternatives/amplitude";
import { appleNotesAlternatives } from "../alternatives/apple-notes";
import { googleDocsAlternatives } from "../alternatives/google-docs";
import { granolaAlternatives } from "../alternatives/granola";
import { notionAlternatives } from "../alternatives/notion";
import { onenoteAlternatives } from "../alternatives/onenote";
import { pitchAlternatives } from "../alternatives/pitch";
import { powerpointAlternatives } from "../alternatives/powerpoint";
import { todoistAlternatives } from "../alternatives/todoist";
import { typoraAlternatives } from "../alternatives/typora";
import { wisprFlowAlternatives } from "../alternatives/wispr-flow";
import { wordAlternatives } from "../alternatives/word";
import { acrobat as acrobatData } from "../comparisons/acrobat";
import { amplitude as amplitudeData } from "../comparisons/amplitude";
import { appleNotes as appleNotesData } from "../comparisons/apple-notes";
import { googleDocs as googleDocsData } from "../comparisons/google-docs";
import { granola as granolaData } from "../comparisons/granola";
import { notion as notionData } from "../comparisons/notion";
import { onenote as onenoteData } from "../comparisons/onenote";
import { pitch as pitchData } from "../comparisons/pitch";
import { powerpoint as powerpointData } from "../comparisons/powerpoint";
import { todoist as todoistData } from "../comparisons/todoist";
import { typora as typoraData } from "../comparisons/typora";
import { wisprFlow as wisprFlowData } from "../comparisons/wispr-flow";
import { word as wordData } from "../comparisons/word";
import { acrobat } from "../originals/acrobat";
import { amplitude } from "../originals/amplitude";
import { appleNotes } from "../originals/apple-notes";
import { googleDocs } from "../originals/google-docs";
import { granola } from "../originals/granola";
import { notion } from "../originals/notion";
import { onenote } from "../originals/onenote";
import { pitch } from "../originals/pitch";
import { powerpoint } from "../originals/powerpoint";
import { todoist } from "../originals/todoist";
import { typora } from "../originals/typora";
import { wisprFlow } from "../originals/wispr-flow";
import { word } from "../originals/word";
import type { GuideGroup } from "../types";

export const documentsNotes: GuideGroup = {
  originals: [
    acrobat,
    amplitude,
    appleNotes,
    googleDocs,
    granola,
    notion,
    onenote,
    pitch,
    powerpoint,
    todoist,
    typora,
    wisprFlow,
    word,
  ],
  alternatives: [
    acrobatAlternatives,
    amplitudeAlternatives,
    appleNotesAlternatives,
    googleDocsAlternatives,
    granolaAlternatives,
    notionAlternatives,
    onenoteAlternatives,
    pitchAlternatives,
    powerpointAlternatives,
    todoistAlternatives,
    typoraAlternatives,
    wisprFlowAlternatives,
    wordAlternatives,
  ],
  comparisons: [
    acrobatData,
    amplitudeData,
    appleNotesData,
    googleDocsData,
    granolaData,
    notionData,
    onenoteData,
    pitchData,
    powerpointData,
    todoistData,
    typoraData,
    wisprFlowData,
    wordData,
  ],
};
