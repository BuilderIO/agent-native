import type { Trial } from "../store-fieldwork";

const summary =
  "**MuseScore Studio keeps up with you as you edit.** It opened a long score in about a second, and changed the key of the whole piece almost at once.\n\nLilyPond works out every page again after a change. With the same score, the new key took more than ten seconds to appear, so expect a pause whenever you want to check a correction.\n\nShorter pieces may be quicker, but we didn’t time one. We didn’t time Sibelius.";
const method =
  "We timed MuseScore Studio 4.7.8 and LilyPond 2.24.3 with Frescobaldi 3.3.0 on December 26, 2026, on the same Linux machine (8 cores). Each app ran three rounds, alternating which app went first, after untimed practice passes, and the middle time counts. Each app gets a tenth of a second per job without a deduction, and a job only counts if at least one app needed a second or more. Opening runs from the confirming input (Run in Frescobaldi’s MusicXML import, Return in MuseScore Studio’s open dialog) until the finished pages first appear in a screen recording and then stay unchanged for two seconds; those two seconds are not counted. Transposing runs from OK in the transpose dialog in both apps to the same screen end; in Frescobaldi the extra Engrave click after the rewrite is inside that time. Exporting as MIDI runs from the final click until the exported file stops changing. We checked the finished pages in every round and that every MIDI file held the same 7,680 transposed notes.";
const limits =
  "Transposing in Frescobaldi needs one more click (Engrave) before the new pages appear, and that click is inside the timed job. The screen was recorded during the first two jobs in both apps, which made engraving in Frescobaldi about 6% slower; without that effect its score would be 6.1, still a D. The letters stay the same without any one round. We timed this again because our first script had measured its own fixed pauses.";
const source =
  "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/musescore-lilypond/README.md";

export const sibeliusTrial: Trial = {
  platform: "linux",
  summary,
  method: method + " " + limits,
  source,
  gradeNotes: {
    "LilyPond and Frescobaldi":
      "Our speed test used LilyPond 2.24.3. The MusicXML file check on this page used LilyPond 2.24.4.",
  },
  images: [],
  runs: [
    {
      app: "MuseScore Studio",
      tasks: [
        {
          task: "Open a 240-measure MusicXML score",
          ms: [1055.6, 1055.2, 1055.0],
          rounds: [1, 2, 3],
        },
        {
          task: "Transpose the whole score up a major third",
          ms: [336.0, 327.4, 335.6],
          rounds: [1, 2, 3],
        },
        {
          task: "Export the transposed score as MIDI",
          ms: [281.8, 280.4, 281.0],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "LilyPond and Frescobaldi",
      tasks: [
        {
          task: "Open a 240-measure MusicXML score",
          ms: [11602.5, 11673.2, 11410.8],
          rounds: [1, 2, 3],
        },
        {
          task: "Transpose the whole score up a major third",
          ms: [13464.0, 13472.0, 13807.4],
          rounds: [1, 2, 3],
        },
        {
          task: "Export the transposed score as MIDI",
          ms: [6088.1, 6253.6, 6099.1],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};

export const sibeliusPerformance = {
  summary,
  method,
  limits,
  scope: "Median times for three jobs, three rounds each · December 26, 2026",
  evidence: "How we timed it, and every run",
};
