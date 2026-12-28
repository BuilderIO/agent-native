import type { Trial } from "../store-fieldwork";

const summary =
  "**MuseScore Studio opened the score fastest. Sibelius First was quickest to change its key.** On a Mac, both transposed it in under a second and exported MIDI almost instantly. LilyPond with Frescobaldi took several seconds to open and transpose the score.\n\nOn a much longer score, Sibelius transposed far faster, while MuseScore opened and pasted far faster.";
const method =
  "We tested the free Sibelius First 26.11, MuseScore Studio 4.7.8 and Frescobaldi 4.0.8 with LilyPond 2.26.0 on one M4 Mac with 16 GB of memory and macOS 26.6.2 on December 27, 2026. All three opened the same 240-bar score with 7,680 notes, transposed all of it up a major third and exported it as MIDI. Each app ran five rounds, the order rotated each round, and the middle time counts. Each app stayed open, with no score loaded, between rounds. We timed opening and transposing from the confirming click or key to the last visible change in a screen recording, and MIDI export until the file was written. Every MIDI file had all 7,680 transposed notes at the right pitch and time. Each app gets a tenth of a second per job without a deduction, and a job only counts if at least one app needed a second or more. We didn’t time the full edition of Sibelius.";
const limits =
  "Transposing in Frescobaldi needs one more step (Engrave), and that step is inside its time. Frescobaldi makes a MIDI file each time it engraves, so exporting MIDI means engraving again. We turned MIDI on with a small edit to its score text before timing. In the recordings we ignored changes smaller than 40 pixels, the same for all three apps. We set that limit after the rounds, because video noise had counted as change. The times for the 1,920-bar score come from a separate Mac test and don’t count toward the grades.";
const source =
  "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/sibelius-240-mac/README.md";

const rounds = [1, 2, 3, 4, 5];
const jobs = (open: number[], transpose: number[], midi: number[]) => [
  { task: "Open a 240-measure MusicXML score", ms: open, rounds },
  {
    task: "Transpose the whole score up a major third",
    ms: transpose,
    rounds,
  },
  { task: "Export the transposed score as MIDI", ms: midi, rounds },
];

export const sibeliusTrial: Trial = {
  fullGroup: true,
  timedAs: { Sibelius: "Sibelius First" },
  platform: "mac",
  summary,
  method: method + " " + limits,
  source,
  images: [],
  runs: [
    {
      app: "Sibelius First",
      tasks: jobs(
        [1333, 1367, 1300, 1333, 1333],
        [400, 433, 400, 400, 400],
        [89, 73, 88, 81, 89],
      ),
    },
    {
      app: "MuseScore Studio",
      tasks: jobs(
        [767, 767, 833, 767, 767],
        [567, 567, 567, 567, 533],
        [87, 84, 69, 69, 88],
      ),
    },
    {
      app: "LilyPond and Frescobaldi",
      tasks: jobs(
        [4533, 4433, 4433, 4433, 4367],
        [3233, 3200, 3233, 3200, 3200],
        [1887, 1889, 1864, 1879, 1875],
      ),
    },
  ],
};

export const sibeliusPerformance = {
  summary,
  method,
  limits,
  scope: "Median times for three jobs, five rounds each · December 27, 2026",
  evidence: "How we timed it, and every run",
};

const macSummary =
  "MuseScore Studio was quick to open the long score and paste all its notes, but slow to transpose it and add staccato. Sibelius First was quick to transpose and add staccato, but slow to open the score and paste.";
export const sibeliusMacTrial: Trial = {
  summary: macSummary,
  fullGroup: true,
  platform: "mac",
  metric: "Editing a 1,920-bar score on a Mac",
  scope: "December 27, 2026 · Mac",
  method:
    "We tested the free Sibelius First 26.11 and MuseScore Studio 4.7.8 on one M4 Mac. We timed each job to the last visible change and checked the result on screen. Our four-staff MusicXML score had 1,920 bars and 61,440 notes, far longer than most scores. Gaps will usually be smaller on shorter pieces. We didn’t time the full edition of Sibelius. To time pasting, we transposed the score and then pasted the original 1,920 bars back over it. Which app went first alternated each round.",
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
          ms: [110596, 110168, 110315],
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
          ms: [1934, 1945, 1940],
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
