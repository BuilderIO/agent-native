import { browsersFiles } from "./browsers-files";
import { cadAudioVideo } from "./cad-audio-video";
import { codeAiData } from "./code-ai-data";
import { documentsNotes } from "./documents-notes";
import { photosIllustration } from "./photos-illustration";
import { spreadsheetsMail } from "./spreadsheets-mail";

// Listed by hand: the sitemap plugin loads this in plain Node, where
// import.meta.glob does not exist. Reviews are listed in this order.
export const groups = [
  photosIllustration,
  codeAiData,
  documentsNotes,
  browsersFiles,
  spreadsheetsMail,
  cadAudioVideo,
];
