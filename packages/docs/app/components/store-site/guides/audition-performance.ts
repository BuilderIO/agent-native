import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const summary =
  "**Audition and Audacity keep you waiting less when a long recording is ready to export.** Taming the peaks in a half-hour recording and saving it took about seven seconds in either one and about 49 in SoundCraft, a pause you’ll feel every time you redo an export.\n\nOpening a long recording and mixing a dozen short tracks took a few seconds in all three, so they won’t decide it. Those are the only jobs we timed.";
const method =
  "We timed the apps on three Mac minis of the same model (M4, 16 GB of memory, macOS 26.6.2): Adobe Audition 27.0.1, Audacity 4.0.2 and SoundCraft 0.21.0 in Chrome, one app per machine. Each app did every job five times and the middle time counts. The main figure uses the timer’s own end for all three apps, stopping when the picture has stopped changing or the file is complete. Each app gets a tenth of a second per job without a deduction, and a job only counts if at least one app needed a second or more. A separate reader checked the pictures without seeing the times and confirmed where our timer stopped. We add up the app’s waits. Opening runs from the first click on the File menu until the whole waveform is shown and answers two clicks. Limiting runs from selecting the whole recording, through the limiter and the export windows, until the new WAV file is completely written. Mixing runs from the first click on the File menu until the new file is completely written. Importing and lining up the tracks isn’t counted, and neither is time spent typing or moving the pointer. The recording is one stereo WAV file, 30 minutes long, 518 MB, 48 kHz, 24-bit. The mix uses 12 stereo WAV files of 35 MB each.";
const limits =
  "The main figure uses the timer’s own end for all three apps. Checking proven macOS Open and Save window exceptions as a second figure gives the same letters and the same fastest app on every job (Audition 97.7, A; Audacity 94.1, A; SoundCraft 43.3, D). The exception couldn't be checked for Audacity's limit and mix steps; the timer's end is used. Audition and Audacity are within 0.03 seconds on limiting (6.93 against 6.95 seconds), so we don’t name a faster app there. If any machine were 5% faster or slower, Audacity’s score would move between 87.2 (B) and 95.9 (A), while Audition stays A (92.1 to 100) and SoundCraft stays D (39.2 to 47.4). Leaving out any one round leaves all three letters unchanged. In Audition, our script answered the quick on-screen checks during the rounds without opening pictures; afterwards we compared every round’s pictures against practice by pixel count and had an independent reader check the finished job pictures and save steps from all five rounds, with zero failures. Audition took 5.38 seconds to open and 6.51 seconds to mix in round 5, and 8.96 seconds to limit in round 1; the middle time counts. The limiter was set to −6 dB beforehand in all three apps. SoundCraft imported the recording into an empty session; Audition and Audacity opened it directly. SoundCraft gets 0.11 seconds added to the limit job and the mix before grading. Its progress sign finishes slightly before the save window appears, and our timer watches that sign. We decided this before the first practice. The table shows the measured times. SoundCraft’s D comes mostly from the limit job. Without that job it would get 75.5, a B. One Audacity round was thrown out before the counted ones: our own check of the output folder stopped it before the input. No Audition or SoundCraft rounds were thrown out, and none of the three apps crashed in a counted round.";
// The SoundCraft review says this itself, so only the guide adds it here.
const memory =
  "One SoundCraft export failed in an untimed rehearsal on December 24. Exporting the 30-minute recording stopped with “audio I/O failed: out of memory”, in a browser session we had already used for other rehearsals. We don’t know the cause. In a new session the same export worked, and it worked in all five counted rounds.";

export const auditionTrial: Trial = {
  fullGroup: true,
  summary,
  method: method + " " + limits + " " + memory,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/audacity-soundcraft/README.md",
  images: [],
  runs: [
    {
      app: "Adobe Audition",
      tasks: [
        {
          task: "Open a 30-minute recording",
          ms: [2444.86, 2449.32, 2468.54, 2458.87, 5379.56],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Limit a 30-minute recording to −6 dB and export it",
          ms: [8961.22, 6927.32, 6966.01, 6900.57, 6672.27],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Mix 12 two-minute tracks into one WAV file",
          ms: [3151.2, 3109.92, 3160.54, 3108.94, 6514.61],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "Audacity",
      tasks: [
        {
          task: "Open a 30-minute recording",
          ms: [3210.09, 3178.64, 3204.34, 3192.65, 3202.74],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Limit a 30-minute recording to −6 dB and export it",
          ms: [6996.86, 6933.84, 6992.3, 6954.29, 6947.42],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Mix 12 two-minute tracks into one WAV file",
          ms: [2838.48, 2841.89, 2841.57, 2854.55, 2819.15],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "SoundCraft",
      tasks: [
        {
          task: "Open a 30-minute recording",
          ms: [2775.31, 2706.79, 2751.61, 2729.06, 2759.83],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Limit a 30-minute recording to −6 dB and export it",
          ms: [49070.33, 49061.73, 49285.97, 49256.49, 49276.22],
          rounds: [1, 2, 3, 4, 5],
          addedMs: 110,
        },
        {
          task: "Mix 12 two-minute tracks into one WAV file",
          ms: [4715.6, 4683.67, 4681.34, 4688.76, 4692.24],
          rounds: [1, 2, 3, 4, 5],
          addedMs: 110,
        },
      ],
    },
  ],
};

export const auditionPerformance = {
  summary,
  method,
  limits,
  scope:
    "Median times for three jobs with one half-hour recording and twelve short tracks, five rounds each · December 25–26, 2026",
  evidence: "How we timed it, and every run",
};
