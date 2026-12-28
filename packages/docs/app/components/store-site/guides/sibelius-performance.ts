import type { Trial } from "../store-fieldwork";

const summary =
  "MuseScore Studio transposed 240 bars in 0.33 seconds on Linux, compared with 13.47 seconds in Frescobaldi. The Mac comparison with Sibelius First uses a much longer score, so the times aren’t directly comparable.";
const method =
  "We timed MuseScore Studio 4.7.8 and LilyPond 2.24.3 with Frescobaldi 3.3.0 on December 26, 2026, on the same Linux machine (8 cores). Each app ran three rounds, alternating which app went first, after untimed practice passes, and the middle time counts. Each app gets a tenth of a second per job without a deduction, and a job only counts if at least one app needed a second or more. Opening runs from the confirming input (Run in Frescobaldi’s MusicXML import, Return in MuseScore Studio’s open dialog) until the finished pages first appear in a screen recording and then stay unchanged for two seconds; those two seconds are not counted. Transposing runs from OK in the transpose dialog in both apps to the same screen end; in Frescobaldi the extra Engrave click after the rewrite is inside that time. Exporting as MIDI runs from the final click until the exported file stops changing. We checked the finished pages in every round and that every MIDI file held the same 7,680 transposed notes.";
const limits =
  "Transposing in Frescobaldi needs one more click (Engrave) before the new pages appear, and that click is inside the timed job. The screen was recorded during the first two jobs in both apps, which made engraving in Frescobaldi about 6% slower; without that effect its score would be 6.1, still a D.";
const source =
  "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/musescore-lilypond/README.md";

export const sibeliusTrial: Trial = {
  fullGroup: true,
  timedAs: { Sibelius: "Sibelius First" },
  gradeNotes: {
    "Sibelius First":
      "The Sibelius grade covers the free Mac edition, Sibelius First. MuseScore Studio’s grade on this page comes from the same Mac test.",
  },
  platform: "linux",
  summary,
  method: method + " " + limits,
  source,
  detailNotes: {
    "LilyPond and Frescobaldi":
      "Our speed test used LilyPond 2.24.3. The MusicXML file check on this page used LilyPond 2.26.0.",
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

const macSummary =
  "MuseScore Studio was quick to open the long score and paste all its notes, but slow to transpose it and add staccato. Sibelius First was quick to transpose and add staccato, but slow to open the score and paste.";
export const sibeliusMacTrial: Trial = {
  summary: macSummary,
  graded: true,
  apart: true,
  fullGroup: true,
  platform: "mac",
  metric: "Editing a 1,920-bar score on a Mac",
  scope: "December 27, 2026 · Mac",
  method:
    "We tested the free Sibelius First 26.11 and MuseScore Studio 4.7.8 on one M4 Mac. We timed each job to the last visible change and checked the result on screen. Our four-staff MusicXML score had 1,920 bars and 61,440 notes, far longer than most scores. Gaps will usually be smaller on shorter pieces. We didn’t time the full edition of Sibelius. To time pasting, we transposed the score and then pasted the original notes back over it. In MuseScore the paste started at the second note. Which app went first alternated for the other jobs. It didn’t strictly alternate for pasting, because we had to repeat some Sibelius First tries after our test setup failed.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/sibelius-mac/README.md",
  images: [],
  runs: [
    {
      app: "Sibelius First",
      tasks: [
        {
          task: "Open the MusicXML score",
          ms: [9974.3, 10007, 10124.3],
          rounds: [1, 2, 3],
        },
        {
          task: "Paste all the notes",
          ms: [109337.2, 110285.8, 110360.9],
          rounds: [1, 2, 3],
        },
        {
          task: "Transpose all 61,440 notes",
          ms: [2526.9, 2518.5, 2513.6],
          rounds: [1, 2, 3],
        },
        {
          task: "Add staccato to every note",
          ms: [1611.8, 1628.4, 1615.2],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "MuseScore Studio",
      tasks: [
        {
          task: "Open the MusicXML score",
          ms: [1927.9, 1941.7, 1946.6],
          rounds: [1, 2, 3],
        },
        {
          task: "Paste all the notes",
          ms: [2143.3, 2158.2, 2160.5],
          rounds: [1, 2, 3],
        },
        {
          task: "Transpose all 61,440 notes",
          ms: [25844.3, 25922.7, 25971.1],
          rounds: [1, 2, 3],
        },
        {
          task: "Add staccato to every note",
          ms: [2459, 2442.6, 2436.8],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};
