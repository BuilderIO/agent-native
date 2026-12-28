import type { Trial } from "../store-fieldwork";

const summary =
  "**Helio stays quick even with a very dense song.** Opening the notes, moving them all to a new key and saving the finished audio were each done in under a second.\n\nopenDAW made us wait on the same song. Moving every note took several seconds and saving the audio took about 16, so expect pauses in a big arrangement. Smaller songs may feel quicker, but we didn’t time one.\n\nThese results apply to openDAW’s website. Get installs a different edition. Ableton Live’s results cover 16 audio tracks, so they don’t show how it handles this MIDI song.";
const method =
  "On December 27, 2026, we timed Helio 3.18 and the openDAW Studio website (release fd15acfc, in Chrome 159.0.8154.113) on one Mac with an M4 chip, 16 GB of memory and macOS 26.6.2. We built Helio for this Mac from the maker’s 3.18 source code. Both apps used the same MIDI file of 24,000 notes, 125 seconds long. Each app did each job three times, we alternated which went first, and the middle time counts. Each app gets a tenth of a second per job without a deduction, and a job only counts if at least one app needed a second or more. Importing ran until the notes were showing in the note editor. Moving selected every note and raised it one semitone. Exporting ran until the stereo WAV file was written. File windows weren’t timed.";
const limits =
  "This was a separate test from the one with Ableton Live. A screen timer waited for two still seconds after each step and didn’t count openDAW’s small animation after moving notes. Both apps moved all 24,000 notes to the right pitch and time. Note lengths weren’t exact: Helio shortened every note, and openDAW changed 528. One openDAW round was run again because our timer stopped early. This test covers three MIDI jobs on one made-up song; recording and mixing weren’t timed.";
export const abletonLiveTrial: Trial = {
  fullGroup: true,
  platform: "mac",
  separateGradeSources: {
    shared: "openDAW",
    other: "Helio",
    extra: "Ableton Live",
    sentence:
      "Ableton Live’s and openDAW’s speed grades compare them on a Mac with 16 audio tracks. Helio’s grade compares it with openDAW on MIDI jobs on a Mac.",
  },
  summary,
  method: method + " " + limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/helio-opendaw-mac/README.md",
  gradeNotes: {
    "Ableton Live":
      "This grade compares Ableton Live with openDAW on a Mac with 16 audio tracks. Helio’s grade compares it with openDAW on MIDI jobs on a Mac.",
    openDAW: "Opening the note editor counts in openDAW’s first job.",
  },
  detailNotes: {
    Helio:
      "We timed Helio 3.18 on a Mac, built from its source code, on the same MIDI file as openDAW.",
    openDAW:
      "We timed openDAW Studio in Chrome 159.0.8154.113 on a Mac, on the same MIDI file as Helio.",
  },
  images: [],
  runs: [
    {
      app: "Helio",
      tasks: [
        {
          task: "Import a 24,000-note MIDI file into the piano roll",
          ms: [424.0, 440.5, 408.4],
          rounds: [1, 2, 3],
        },
        {
          task: "Select all 24,000 notes and transpose up one semitone",
          ms: [515.7, 521.3, 511.3],
          rounds: [1, 2, 3],
        },
        {
          task: "Export the 125-second song as 16-bit, 48 kHz stereo WAV",
          ms: [608.2, 603.7, 603.5],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "openDAW",
      tasks: [
        {
          task: "Import a 24,000-note MIDI file into the piano roll",
          ms: [2254.6, 2418.4, 2427.5],
          rounds: [1, 2, 3],
        },
        {
          task: "Select all 24,000 notes and transpose up one semitone",
          ms: [6828.9, 6779.2, 6676.9],
          rounds: [1, 2, 3],
        },
        {
          task: "Export the 125-second song as 16-bit, 48 kHz stereo WAV",
          ms: [17079.1, 16154.2, 16475.5],
          rounds: [1, 2, 3],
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
    "Median times for three MIDI and WAV jobs, three rounds each · December 27, 2026",
  evidence: "How we timed it, and every run",
};

const audioSummary =
  "All 16 tracks appeared in about a fifth of a second in Ableton Live and five and a half seconds in openDAW. Live can play the tracks while it draws their waveforms. Live also finished the WAV export and reopened the saved session sooner.";
export const liveAudioTrial: Trial = {
  summary: audioSummary,
  metric: "Mixing 16 audio tracks on a Mac",
  scope:
    "Three imports, three exports and five reopens · Mac · December 27, 2026",
  method:
    "On one M4 Mac with 16 GB of memory and macOS 26.6.2, we imported 16 synthetic stereo WAV files of 90 seconds each into the Ableton Live 12 Suite desktop trial and openDAW in Chrome 159. openDAW took the same files in an uncompressed ZIP. We repeated the imports using screen recordings because the earlier software checks could lag behind the screen. We stopped at the first frame showing all 16 tracks in place with the import dialog gone. The median was 192.8 ms in Live and 5594.9 ms in openDAW. In a separate check, both apps started playback on the first press of the space bar. Live was still drawing its waveforms. We timed each stereo mix through the last change to the complete WAV on disk, leaving out time spent entering the path. We checked the 44.1 kHz, 16-bit files after timing. We repeated the exports because the original clocks stopped at different points. We kept all five rounds for reopening each app’s own saved session. Live’s reopening times ranged from 0.82 to 1.01 seconds. We alternated which app went first.",
  platform: "mac",
  graded: true,
  apart: true,
  fullGroup: true,
  images: [],
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/live-opendaw/README.md",
  runs: [
    {
      app: "Ableton Live",
      tasks: [
        {
          task: "Import 16 audio tracks",
          ms: [149.1, 192.8, 195.7],
          rounds: [1, 2, 3],
        },
        {
          task: "Export a stereo WAV file",
          ms: [852.9670238494873, 784.4617366790771, 777.8174877166748],
          rounds: [1, 2, 3],
        },
        {
          task: "Reopen the saved session",
          ms: [816, 826, 1009, 827, 848],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "openDAW",
      tasks: [
        {
          task: "Import 16 audio tracks",
          ms: [5491.0, 5594.9, 5609.6],
          rounds: [1, 2, 3],
        },
        {
          task: "Export a stereo WAV file",
          ms: [2378.124475479126, 2366.2283420562744, 2403.6521911621094],
          rounds: [1, 2, 3],
        },
        {
          task: "Reopen the saved session",
          ms: [2487, 2444, 2458, 2465, 2469],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
  ],
};
