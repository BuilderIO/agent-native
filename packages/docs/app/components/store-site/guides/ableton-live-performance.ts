import type { Trial } from "../store-fieldwork";

const summary =
  "**Helio stays quick even with a very dense song.** Opening the notes, moving them all to a new key and saving the finished audio were each done in under a second.\n\nopenDAW made us wait on the same song. Moving every note took several seconds and saving the audio took nearly half a minute, so expect pauses in a big arrangement. Smaller songs may feel quicker, but we didn’t time one.\n\nWe timed openDAW’s website, not the edition Get installs. We didn’t time Ableton Live.";
const method =
  "We timed Helio 3.18 (its native Linux desktop build from the official GitHub 3.18 release) and openDAW Studio (web release fd15acfc-48b9-4f13-b96c-326309ab7083 in Chrome for Testing 159.0.8154.112) on December 26, 2026, on the same Ubuntu 24.04 Linux machine (8 cores, 32 GB of memory, no graphics card). Helio rendered audio through a local 48 kHz dummy JACK server. Both apps worked on the same self-made CC0 Format 0 MIDI file (24,000 notes arranged as 2,000 twelve-note chords at 120 BPM, 125 seconds long) and the same self-made 3 KB CC0 sine-wave SoundFont loaded into each app’s built-in SoundFont player before timing started. Each app ran all three jobs three times in alternating order, one app open at a time with a fresh profile, and the middle time counts. Each app gets a tenth of a second per job without a deduction, and a job only counts if at least one app needed a second or more. Importing runs from confirming the MIDI file until the piano roll stops changing for two seconds; in openDAW the first job includes opening the note editor, so this adds the wait to import onto the timeline and the wait after double-clicking the region header to open the note editor. Transposing adds the wait for Ctrl+A and the wait for Up arrow in both apps until the piano roll stops changing for two seconds. Exporting times audio synthesis and writing the 24 MB WAV file to disk in both apps without counting file-dialog navigation: in Helio from clicking Render until the WAV file stops changing; in openDAW from clicking Export until the Save button appears plus from pressing Return in the save window until the WAV file stops changing.";
const limits =
  "We tested on Linux without a graphics card. Helio uses software rendering by default on desktop operating systems, and openDAW’s timeline, piano roll, MIDI editing and offline WAV mixdown run on 2D canvas and CPU audio rather than WebGL2. Ableton Live wasn’t timed. Helio’s default SoundFont gain exported a louder song than openDAW’s, with more clipping. This test covers only three MIDI and SoundFont jobs on one synthetic score; live recording, audio warping, VST plug-ins and multi-track mixing weren’t timed.";

export const abletonLiveTrial: Trial = {
  fullGroup: true,
  summary,
  method: method + " " + limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/helio-opendaw/README.md",
  gradeNotes: {
    "Ableton Live":
      "We didn’t time Ableton Live because we don’t have a signed-in copy.",
    Helio:
      "We timed Helio on Linux without a graphics card, using the same SoundFont as openDAW. Most other checks on this page used Helio on a Mac.",
    openDAW:
      "We timed openDAW Studio on Linux without a graphics card, using the same SoundFont as Helio. Opening the note editor counts in its first job.",
  },
  detailNotes: {
    Helio: "Our Linux speed test and Mac feature checks both used Helio 3.18.",
    openDAW: "We timed openDAW Studio in Chrome for Testing 159.0.8154.112.",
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
