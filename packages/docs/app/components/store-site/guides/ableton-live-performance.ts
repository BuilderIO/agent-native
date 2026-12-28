import type { Trial } from "../store-fieldwork";

const summary =
  "**Helio stays quick even with a very dense song.** Opening the notes, moving them all to a new key and saving the finished audio were each done in under a second.\n\nopenDAW made us wait on the same song. Moving every note took several seconds and saving the audio took nearly half a minute, so expect pauses in a big arrangement. Smaller songs may feel quicker, but we didn’t time one.\n\nThese results apply to openDAW’s website. Get installs a different edition. Ableton Live’s Mac results cover 16 audio tracks, so they don’t show how it handles this MIDI song.";
const method =
  "We timed Helio 3.18 (its native Linux desktop build from the official GitHub 3.18 release) and openDAW Studio (web release fd15acfc-48b9-4f13-b96c-326309ab7083 in Chrome for Testing 159.0.8154.112) on December 26, 2026, on the same Ubuntu 24.04 Linux machine (8 cores, 32 GB of memory, no graphics card). Helio rendered audio through a local 48 kHz dummy JACK server. Both apps worked on the same self-made CC0 Format 0 MIDI file (24,000 notes arranged as 2,000 twelve-note chords at 120 BPM, 125 seconds long) and the same self-made 3 KB CC0 sine-wave SoundFont loaded into each app’s built-in SoundFont player before timing started. Each app ran all three jobs three times in alternating order, one app open at a time with a fresh profile, and the middle time counts. Each app gets a tenth of a second per job without a deduction, and a job only counts if at least one app needed a second or more. Importing runs from confirming the MIDI file until the piano roll stops changing for two seconds; in openDAW the first job includes opening the note editor, so this adds the wait to import onto the timeline and the wait after double-clicking the region header to open the note editor. Transposing adds the wait for Ctrl+A and the wait for Up arrow in both apps until the piano roll stops changing for two seconds. Exporting times audio synthesis and writing the 24 MB WAV file to disk in both apps without counting file-dialog navigation: in Helio from clicking Render until the WAV file stops changing; in openDAW from clicking Export until the Save button appears plus from pressing Return in the save window until the WAV file stops changing.";
const limits =
  "We tested on Linux without a graphics card. Helio uses software rendering by default on desktop operating systems, and openDAW’s timeline, piano roll, MIDI editing and offline WAV mixdown run on 2D canvas and CPU audio rather than WebGL2. Ableton Live was outside this Linux test. Helio’s default SoundFont gain exported a louder song than openDAW’s, with more clipping. This test covers only three MIDI and SoundFont jobs on one synthetic score; live recording, audio warping, VST plug-ins and multi-track mixing weren’t timed.";
export const abletonLiveTrial: Trial = {
  fullGroup: true,
  platform: "linux",
  separateGradeSources: {
    shared: "openDAW",
    other: "Helio",
    extra: "Ableton Live",
    sentence:
      "Ableton Live’s and openDAW’s speed grades compare them on a Mac with 16 audio tracks. Helio’s grade compares it with openDAW on MIDI jobs on Linux.",
  },
  summary,
  method: method + " " + limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/helio-opendaw/README.md",
  gradeNotes: {
    "Ableton Live":
      "This grade compares Ableton Live with openDAW on a Mac with 16 audio tracks. Helio’s grade compares it with openDAW on MIDI jobs on Linux.",
    openDAW: "Opening the note editor counts in openDAW’s first job.",
  },
  detailNotes: {
    Helio:
      "We timed Helio 3.18 on Linux without a graphics card, using the same SoundFont as openDAW. Most of our other Helio checks were on a Mac.",
    openDAW:
      "We timed openDAW Studio in Chrome for Testing 159.0.8154.112 on Linux without a graphics card, using the same SoundFont as Helio.",
  },
  images: [],
  runs: [
    {
      app: "Helio",
      tasks: [
        {
          task: "Import a 24,000-note MIDI file into the piano roll",
          ms: [205.6, 222.1, 222.1],
          rounds: [1, 2, 3],
        },
        {
          task: "Select all 24,000 notes and transpose up one semitone",
          ms: [262.4, 265.7, 262.4],
          rounds: [1, 2, 3],
        },
        {
          task: "Export the 125-second song as 16-bit, 48 kHz stereo WAV",
          ms: [640.6, 639.7, 638.6],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "openDAW",
      tasks: [
        {
          task: "Import a 24,000-note MIDI file into the piano roll",
          ms: [3922.4, 3665, 3666.1],
          rounds: [1, 2, 3],
        },
        {
          task: "Select all 24,000 notes and transpose up one semitone",
          ms: [8999.9, 7834.4, 8157],
          rounds: [1, 2, 3],
        },
        {
          task: "Export the 125-second song as 16-bit, 48 kHz stereo WAV",
          ms: [28699.8, 25938.9, 26822.8],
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
    "Median times for three MIDI and WAV jobs, three rounds each · December 26, 2026",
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
