import type { Trial } from "../store-fieldwork";

export const smallSongMethod =
  "On December 28 we tried openDAW alone at opendaw.studio (fd15acfc) in Chrome 159 on an M4 Mac mini with 16 GB of memory and macOS 27.2. The three-minute song had 4,320 notes on eight tracks, all playing a sine tone. Across five runs, the median time to open the MIDI file and see the bass in the piano roll was 0.68 seconds. Raising its 720 notes one semitone took 0.51 seconds (0.32 to 1.96). Exporting a 16-bit WAV took 3.38 seconds. The WAV clipped at the default levels. With or without the edit, 22 bass notes came out short in the MIDI export (390 ticks instead of 400). This single-app test has no grade. We didn’t test the edition Get installs.";
const summary =
  "**Helio and Ableton Live stayed quick with a very dense song.** openDAW made us wait when moving every note and saving the audio. In a smaller song, moving the bass line took about half a second, but the audio clipped on export at the default volume.\n\nThese results apply to openDAW’s website. Get installs a different edition.";
const method =
  "On December 28, 2026 we timed Ableton Live 12.4.17 Suite (trial), Helio 3.18 and the openDAW Studio website (release fd15acfc, in Chrome 159.0.8154.113) on one Mac with an M4 chip, 16 GB of memory and macOS 26.6.2. We built Helio for this Mac from the maker’s 3.18 source code. All three used the same MIDI file of 24,000 notes, 125 seconds long. Each app did each job five times, the app order changed between rounds, and the middle time counts. Each app gets a tenth of a second per job without a deduction, and a job only counts if at least one app needed a second or more. Importing means opening the file and then the note editor, added together. Live also needed one click to accept the file’s tempo. Moving means selecting every note and raising it one semitone, added together. Exporting ran until the stereo WAV file was written. Choosing files wasn’t timed. Live played the notes with its default instrument, and openDAW and Helio with a simple tone.";
const limits =
  "A step ends at the last change on screen before two still seconds; an export ends when the file is written. Live moved all 24,000 notes exactly. openDAW changed the length of 528, and we checked Helio’s notes by start and pitch. One Live export took about 2.2 seconds against about 1.5 in the others; we kept all five. In a separate test on December 27, showing 16 imported audio tracks took Live about a fifth of a second and openDAW about five and a half seconds. It doesn’t count toward these grades. Recording and mixing weren’t timed.";
export const abletonLiveTrial: Trial = {
  fullGroup: true,
  platform: "mac",
  summary,
  method: method + " " + limits + "\n\n" + smallSongMethod,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/helio-opendaw-mac/README.md",
  detailNotes: {
    Helio:
      "We timed Helio 3.18 on a Mac, built from its source code, on the same MIDI file as openDAW.",
    openDAW:
      "We timed openDAW Studio in Chrome 159.0.8154.113 on a Mac, on the same MIDI file as Helio.",
  },
  images: [],
  runs: [
    {
      app: "Ableton Live",
      tasks: [
        {
          task: "Import a 24,000-note MIDI file into the piano roll",
          ms: [745.1, 717.1, 705.8, 741.6, 678.7],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Select all 24,000 notes and transpose up one semitone",
          ms: [294.1, 302.4, 282.6, 326.2, 292.1],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Export the 125-second song as 16-bit, 48 kHz stereo WAV",
          ms: [1423.3, 1516.9, 1484.3, 2204.2, 1524.6],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "openDAW",
      tasks: [
        {
          task: "Import a 24,000-note MIDI file into the piano roll",
          ms: [2286.9, 2454.9, 2312.7, 2336.5, 2346.9],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Select all 24,000 notes and transpose up one semitone",
          ms: [6406.9, 6305.7, 7332.3, 6914.6, 7187.2],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Export the 125-second song as 16-bit, 48 kHz stereo WAV",
          ms: [16274.5, 16603.5, 16345.6, 17427.8, 16439.3],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "Helio",
      tasks: [
        {
          task: "Import a 24,000-note MIDI file into the piano roll",
          ms: [458.1, 448.9, 430.6, 459.6, 441.3],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Select all 24,000 notes and transpose up one semitone",
          ms: [498.3, 532.2, 508.7, 522.3, 478.0],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Export the 125-second song as 16-bit, 48 kHz stereo WAV",
          ms: [610.7, 609.5, 606.0, 609.9, 613.9],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
  ],
};

export const abletonLivePerformance = {
  summary,
  method,
  limits,
  scope:
    "Median times for three MIDI and WAV jobs, five rounds each · December 28, 2026",
  evidence: "How we timed it, and every run",
};
