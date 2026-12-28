import { auditionPerformance } from "../audition-performance";
import { clipSlide, soundcraftMixer, soundcraftZoom } from "../clips";
import type { AppGuide } from "../types";
import { creditParts, works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const soundcraft: AppGuide = {
  id: "soundcraft",
  name: "SoundCraft",
  path: "/apps/reviews/soundcraft/",
  quickTake:
    "Mix existing WAV files in **SoundCraft**. Record voices elsewhere because the installed edition can’t use a microphone.",
  title: "SoundCraft review: Can it replace Audition in 2027?",
  description:
    "SoundCraft is a free, open-source mixing studio for finishing a show from clean voices and music. Rescuing noisy recordings and shared team sessions are where Audition differs.",
  edition: "December 2026 · SoundCraft 0.21.0 · Get installs the web edition",
  choice: "A free Adobe Audition alternative for mixing voices and music",
  reason:
    "SoundCraft is for finishing a show: balancing voices, fading music under them and getting the whole thing to the right loudness.",
  window: {
    src: "/store-preview/apps/soundcraft-clip.webp",
    width: 1280,
    height: 744,
    alt: "SoundCraft with six tracks of drums, bass, keys, pads, lead and arp on the timeline",
  },
  slides: [
    {
      src: "/store-preview/guides/audition/soundcraft-main.webp",
      alt: "A narrated episode in SoundCraft, with voice clips on one track and volume lines dipping under them on two music tracks",
      credit: works.macleod,
    },
    clipSlide(soundcraftZoom),
    {
      src: "/store-preview/guides/audition/soundcraft-mixer.webp",
      alt: "The SoundCraft mixer with EQ, compressor and maximizer windows open",
      credit: works.macleod,
    },
  ],
  headline: "Will SoundCraft feel familiar after Audition?",
  body: "**It will if you’ve used Pro Tools.** SoundCraft is laid out the same way, with a timeline for arranging and a separate mixer for balancing.\n\nComing from Audacity, expect a learning curve. It looks intimidating until you notice that every voice and every piece of music has the same strip with the same few controls.",
  result:
    "**Plan one more step if you publish an MP3.** SoundCraft saves WAV, AIFF or FLAC, so you’ll need another app for the final file.",
  snag: "**Long recordings can lose their ending silently.** Setting the session to your recording’s sample rate kept our full recording intact.",
  comparison: "Features",
  tradeoff:
    "**SoundCraft mixes better than it repairs.** It has a de-esser and a noise gate, but nothing that learns a fan or a hum and takes it out.\n\nThe Agent-Native version can’t record from a microphone either, so do your recording and cleanup somewhere else.",
  performance: auditionPerformance.summary,
  compatibility: {
    heading: "Can I bring in my Audition sessions?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "**Audition sessions don’t open directly in SoundCraft.** Simple WAV edits came back intact in Audition, while mismatched sample rates cut a long recording short.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Audition session into SoundCraft",
          cells: [
            {
              status: "missing",
              text: "No session import listed",
              source:
                "https://github.com/storytold/soundcraft/blob/main/docs/file-format-parity.md",
            },
            "SoundCraft doesn’t open Audition sessions, so editable cuts, fades and effects stay in Audition. Moving tracks takes exporting each one as WAV from the same starting point, which we haven’t tried.",
          ],
        },
        {
          app: "SoundCraft edits out to Audition (WAV)",
          cells: [
            { status: "verified", text: "20 of 20 intact" },
            "Short mono WAV edits came back intact in Audition. SoundCraft saves 16-bit recordings as 24-bit files, so the copies are larger.",
          ],
        },
        {
          app: "Final MP3 out",
          cells: [
            { status: "missing", text: "Can’t save MP3" },
            "SoundCraft opens MP3 and saves WAV, AIFF or FLAC. **Another app makes the final MP3.**",
          ],
        },
        {
          app: "Long recording (mismatched sample rate)",
          cells: [
            { status: "partial", text: "Ending can be cut off" },
            "A mismatched session rate can cut off the end silently. **Match the session to the recording’s sample rate** to keep the full length.",
          ],
        },
      ],
    },
    body: "",
    evidence: {
      label: "See which files SoundCraft opens and saves",
      href: "https://github.com/storytold/soundcraft/blob/main/docs/file-format-parity.md",
    },
  },
  takeaway:
    "**Choose SoundCraft if your voices are already clean and you want real control over the mix without paying every month.** Its makers still call it pre-alpha.\n\nStay with Audition if you rescue noisy recordings or hand sessions to a team that uses Adobe’s apps.",
  method: [
    [
      "The 20 recordings are five-second excerpts from a public collection made for sound recognition research. All 20 recordings we edited in its web edition opened in Audition with the edits intact.",
    ],
    [
      "With Surge XT installed, we reloaded SoundCraft 0.21.0 in Agent-Native. Its VST3 and CLAP lists were both empty. On a Mac we mixed six clips of one narrator’s voice with three pieces of music. We made the separate voice and music files with SoundCraft’s command-line tool, and they matched the mix as it was before we raised the loudness.",
    ],
    [
      "The maximizer raised that mix from −21.5 to −16 LUFS. With one clip still selected, the Mac exported only that clip.",
    ],
    [
      "The recording that lost its ending was 115 minutes long at 44.1 kHz. In a 48 kHz session on a Mac, SoundCraft 0.21.0 dropped about 22 minutes in both the app and the command-line tool.",
    ],
    [
      "One export of a 30-minute recording stopped with “audio I/O failed: out of memory” in a browser session we’d already used for other work. It worked in a fresh session and in five more timed exports, and we don’t know the cause.",
    ],
    [
      "On Linux, we tried Bounce Mix on 20 mono field recordings. Each side came out 3 dB lower.",
    ],
    [
      "In SoundCraft’s web edition (0.21.0), we made one second of each of 20 short mono recordings 3 dB quieter. We used Export Clips as Files and opened the WAV copies in Audition.",
    ],
    ["We didn’t judge the sound by ear."],
    [
      "In Audition itself, we made the same change to the same 20 recordings: one second lowered by 3 dB, saved as WAV, closed and reopened. All 20 kept the 3 dB edit, and nothing outside the edited second changed.",
    ],
    [
      "This is one kind of edit on short mono recordings, so it says nothing about multitrack projects, effects, stereo or long files. AI models judged pictures of the waveform, not sound, and nobody listened to the files.",
    ],
    ["One file passed with two of three votes."],
  ],
  credits: [works.esc50, works.macleod],
  original: "audition",
  stories: [
    {
      kind: "images",
      id: "music-under-voice",
      heading: "Can SoundCraft fade music under a voice?",
      body: "**You draw the fade on the music track.** Lower the volume line where the voice comes in and bring it back up after the last word. Moving a dot shifts the fade.\n\n**Clear your selection before you export the whole show.** If one clip is still selected, SoundCraft exports only that clip.",
      images: [
        {
          label: "SoundCraft",
          src: "/store-preview/guides/audition/soundcraft-main.webp",
          alt: "Volume lines dipping under the narrator’s voice on two music tracks in SoundCraft",
        },
      ],
      credit: [...creditParts([works.macleod])],
    },
    {
      kind: "images",
      id: "podcast-loudness",
      heading: "Can SoundCraft get a podcast to the right loudness?",
      body: "**We raised our podcast mix from −21.5 to −16 LUFS.** Lowering the threshold on the master track’s maximizer brings up the level.\n\nSoundCraft only shows the loudness reading after export, so each adjustment takes another export to check.",
      images: [
        {
          label: "SoundCraft",
          ...clipSlide(soundcraftMixer),
        },
      ],
      credit: [...creditParts([works.macleod])],
    },
    {
      kind: "images",
      id: "long-recording",
      heading: "Why did the end of a long recording disappear?",
      body: "**A sample rate mismatch cost us the last 22 minutes.** SoundCraft gave no warning when we imported a nearly two-hour recording at 44.1 kHz into a 48 kHz session.\n\nSetting the session to the recording’s 44.1 kHz rate before importing brought the full recording in.",
      images: [
        {
          label: "48 kHz session",
          src: "/store-preview/guides/audition/soundcraft-long-recording-cut.webp",
          alt: "The recording stops at 93 minutes, 22 minutes before the marker",
        },
        {
          label: "44.1 kHz session",
          src: "/store-preview/guides/audition/soundcraft-long-recording-whole.webp",
          alt: "The same recording reaches the marker at 115 minutes",
        },
      ],
    },
  ],
  verdict: {
    intro:
      "**SoundCraft** can silently cut off the end of a long recording if the session uses a different sample rate.",
    good: [
      "**You get a whole mixing desk for free.** Each voice can have its own EQ, de-esser and compressor, and voices can share one reverb so they sound like they’re in the same room.",
      "**Nothing is locked in when the mix is done.** You can also export the voice and the music as separate files, so someone can swap a song later. To do that, turn off the maximizer (the loudness control), solo one track at a time and export the same stretch of time for each.",
      "**You can hand the tedious parts to an AI agent.** SoundCraft can be controlled by the agent you already use. One audio engineer says this runs remarkably smoothly in real work.",
    ],
    bad: [
      "**Long recordings can lose their ending silently.** Ours lost its last 22 minutes when the session’s sample rate didn’t match, while setting the session to the recording’s rate before importing kept the full file.",
      "**Start a fresh session before a long export.** One of our long exports ran out of memory in a session we’d already used for other work. It went through in a fresh one.",
      "**Bounce Mix makes mono voices stereo and quieter.** Each side came out 3 dB lower in our mono clips; Export Clips as Files avoids that when you don’t need mixer effects.",
      "**You’ll need a second app for rescue work.** A noise gate can hush the gaps between words, but nothing here learns a fan or a hum and takes it out. Clean the voice in Audacity, then bring it over as WAV.",
      "**You’re left to work it out yourself.** A newcomer who knew Audacity couldn’t find help files and found the menus confusing, and its makers still call it pre-alpha.",
    ],
  },
  notes: {
    "cut-clips": "You can cut, trim and move parts of a recording in both.",
    fades:
      "Both fade a clip in and out and crossfade two clips where they meet. SoundCraft draws fades from the clip corners in five shapes.",
    loudness:
      "Audition matches loudness across several clips at once. In SoundCraft, one use of Normalize brought two clips to the same visible peak.",
    recording:
      "The edition of SoundCraft you install with Get can’t use a microphone. The desktop version from its own site can record.",
    "noise-reduction":
      "SoundCraft’s noise gate can quiet the gaps between words. It can’t learn a fan’s hum and remove it from speech.",
    "spectral-selection":
      "Audition lets you select a beep by time and frequency. SoundCraft selects a stretch of time across tracks.",
    "volume-automation":
      "In SoundCraft, move the fader as the show plays to record changes in volume.",
    "wav-mix":
      "SoundCraft’s Bounce Mix turned mono recordings into stereo, with each side 3 dB lower.",
    mp3: "SoundCraft opens MP3 files. To make one, export a WAV and convert it in another app.",
    omf: "SoundCraft can’t package a session as an OMF file. Send separate WAV files that start at the same moment.",
    macros:
      "Audition can process a folder of recordings at once. We found no macros in the Store version of SoundCraft. Its separate command-line tool runs saved commands on one session at a time.",
    sibilance: "Both apps have a de-esser built in.",
  },
  studies: {},
  questions: [
    [
      "Is SoundCraft free?",
      "**Yes.** SoundCraft is open source, and you can mix a show for free.",
      "SoundCraft on GitHub",
      "https://github.com/storytold/soundcraft",
    ],
    [
      "Can SoundCraft record my podcast?",
      "**The Agent-Native version can’t use a microphone.** The desktop version from its own site can.\n\nOr record in Audacity, which is also free, and bring the file over.",
      "SoundCraft on GitHub",
      "https://github.com/storytold/soundcraft",
    ],
    [
      "Can SoundCraft run my plug-ins?",
      "**Keep Audition if you rely on plug-ins.** SoundCraft in Agent-Native didn’t list VST3 or CLAP plug-ins. The maker lists VST3, CLAP and Audio Units for its separate desktop app.",
      "What SoundCraft doesn’t do yet",
      "https://github.com/storytold/soundcraft/blob/main/docs/gaps.md",
    ],
    [
      "Does SoundCraft work with my audio interface?",
      "**The desktop version lets you pick one to play and record through.** What it can’t do yet is send each input to its own track, so it isn’t ready for recording a whole band.",
      "SoundCraft and audio interfaces",
      "https://github.com/storytold/soundcraft/blob/main/docs/gaps.md",
    ],
    [
      "Can I make music in SoundCraft too?",
      "**Yes.** It comes with two synths and a sampler.\n\nThe Strum chords mod makes stiff chords sound played by hand, and Select alternates picks every other note so you can soften it.",
      "Mods for SoundCraft",
      "https://www.agent-native.com/apps/store/soundcraft/",
    ],
  ],
};
