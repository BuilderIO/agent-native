import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const summary =
  "Expect a longer wait in SoundCraft when you limit and export a half-hour recording: about 49 seconds, against about seven in Audacity. Mixing 12 two-minute tracks took about five seconds in SoundCraft and three in Audacity. Both opened the half-hour recording in about three seconds. We haven’t timed Audition yet.";
const method =
  "We timed the apps on two Mac minis of the same model (M4, 16 GB of memory, macOS 26.6.2): Audacity 4.0.2 on one, SoundCraft 0.21.0 in Chrome on the other. Each app did every job five times and the middle time counts. The clock stops when the picture has stopped changing or the file is complete. Each app gets a tenth of a second per job without a deduction, and a job only counts if at least one app needed a second or more. A separate reader checked the pictures without seeing the times and confirmed where our timer stopped. We add up the app’s waits. Opening runs from the first click on the File menu until the whole waveform is shown and answers two clicks. Limiting runs from selecting the whole recording, through the limiter and the export windows, until the new WAV file is completely written. Mixing runs from the first click on the File menu until the new file is completely written. Importing and lining up the tracks isn’t counted, and neither is time spent typing or moving the pointer. The recording is one stereo WAV file, 30 minutes long, 518 MB, 48 kHz, 24-bit. The mix uses 12 stereo WAV files of 35 MB each.";
const limits =
  "SoundCraft’s opening times are a bit lower, but a stricter check of when its picture was really finished turns the order around, so we don’t name a faster app there. The limiter was set to −6 dB beforehand in both apps. SoundCraft imported the recording into an empty session, Audacity opened it directly. SoundCraft gets 0.11 seconds added to the limit job and the mix before grading. Its progress sign finishes slightly before the save window appears, and our timer watches that sign. We decided this before the first practice. The table shows the measured times. SoundCraft’s D comes mostly from the limit job. Without that job it would get 78.3, a B. One Audacity round was thrown out before the counted ones: our own check of the output folder stopped it before the input. Neither app crashed in a counted round.";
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
    "Median times for three jobs with one half-hour recording and twelve short tracks, five rounds each · December 25, 2026",
  evidence: "How we timed it, and every run",
};
