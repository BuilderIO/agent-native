import { auditionTrial } from "../audition-performance";
import { auditionQuote } from "../review-quotes";
import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const audition: GuideData = {
  slug: "audition",
  trial: auditionTrial,
  grid: {
    apps: ["Adobe Audition", "Audacity", "SoundCraft"],
    rows: [
      {
        id: "recording",
        name: "Recording a new take",
        values: ["verified", "missing", "missing"],
        tested: [1],
        note: "On our Mac, Audacity 4.0.2 recorded when we opened it from Finder. The same app gave a sample rate error when we launched it from Agent-Native. We used BlackHole 2ch, a virtual audio input. We didn’t test a physical microphone. SoundCraft needs its separate desktop app to record.",
        sources: [
          "https://helpx.adobe.com/audition/desktop/importing-recording-and-playing/recording-audio.html",
          "https://www.audacityteam.org/manual/getting-started/make-your-first-recording",
          "https://github.com/BuilderIO/agent-native-desktop/blob/755c2be09fa2a83c428c486b9c72cb7bdf71db41/apps/desktop/src/electron/LauncherPackages.ts#L1145-L1146",
        ],
      },
      {
        id: "cut-clips",
        name: "Cut and trim clips",
        values: ["verified", "verified", "verified"],
        note: "You can cut, trim and move parts of a recording in all three.",
        sources: [
          "https://guides.lib.utc.edu/audition",
          "https://www.audacityteam.org/manual/clips/split/",
          "https://github.com/storytold/soundcraft/blob/8e700934fd37f74377b21d8625329ac517012e54/crates/engine/src/cmd/edit.rs#L96-L190",
        ],
      },
      {
        id: "fades",
        name: "Fades and crossfades",
        values: ["verified", "verified", "verified"],
        note: "All three fade a clip in and out and crossfade two clips where they meet. SoundCraft draws fades from the clip corners in five shapes.",
        sources: [
          "https://guides.lib.utc.edu/audition",
          "https://www.audacityteam.org/manual/effects/fading/",
          "https://github.com/storytold/soundcraft/blob/v0.21.0/README.md",
        ],
      },
      {
        id: "multitrack",
        name: "Mixing several tracks",
        values: ["verified", "verified", "verified"],
        note: "SoundCraft adds sends and buses, so several voices can share one effect.",
        sources: [
          "https://helpx.adobe.com/audition/desktop/mixing-multitrack-sessions/multitrack-editor-overview.html",
          "https://www.audacityteam.org/manual/getting-started/where-to-go-next",
          "https://github.com/storytold/soundcraft",
        ],
        tested: [2],
      },
      {
        id: "noise-reduction",
        name: "Removing steady noise",
        values: ["verified", "verified", "missing"],
        note: "SoundCraft has gates and a de-esser, but nothing that learns a fan or a hum and removes it. Clean the recording in Audacity first.",
        sources: [
          "https://helpx.adobe.com/audition/desktop/effects-reference/noise-reduction-restoration-effects.html",
          "https://www.audacityteam.org/manual/effects/noise-removal-and-repair/noise-reduction",
          "https://github.com/storytold/soundcraft/blob/v0.21.0/docs/plugin-parity.md",
        ],
      },
      {
        id: "loudness",
        name: "Match loudness or peak level across clips",
        values: ["verified", "partial", "verified"],
        note: "Adobe Audition matches loudness across several clips at once. In SoundCraft, one use of Normalize brought two clips to the same visible peak. Audacity sets the audio you select to one loudness target, so you match clips one at a time.",
        sources: [
          "https://guides.lib.utc.edu/audition",
          "https://www.audacityteam.org/manual/effects/volume-and-compression/loudness-normalisation/",
          "",
        ],
        tested: [2],
      },
      {
        id: "volume-automation",
        name: "Volume that changes over time",
        values: ["verified", "verified", "verified"],
        note: "In Audacity 4, turn on Clip gain and draw the level. In SoundCraft, ride the fader while the show plays.",
        sources: [
          "https://helpx.adobe.com/audition/desktop/mixing-multitrack-sessions/automating-mixes-envelopes1.html",
          "https://www.audacityteam.org/manual/clips/clip-gain",
          "https://github.com/storytold/soundcraft",
        ],
        tested: [1, 2],
      },
      {
        id: "dynamics",
        name: "Compressor and limiter",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://helpx.adobe.com/audition/desktop/effects-reference/amplitude-compression-effects.html",
          "https://www.audacityteam.org/manual/effects/volume-and-compression",
          "https://github.com/storytold/soundcraft/blob/8e700934fd37f74377b21d8625329ac517012e54/README.md?plain=1#L124",
        ],
        tested: [2],
      },
      {
        id: "wav-mix",
        name: "Exporting a WAV mix",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://helpx.adobe.com/audition/desktop/saving-and-exporting/saving-exporting-files1.html",
          "https://www.audacityteam.org/manual/getting-started/export-your-audio",
          "https://github.com/storytold/soundcraft",
        ],
        note: "SoundCraft’s mix export turned mono recordings into stereo files, with each side 3 dB lower.",
        tested: [1, 2],
      },
      {
        id: "mp3",
        name: "MP3",
        values: ["verified", "verified", "partial"],
        note: "SoundCraft opens an MP3 but can’t save one. Export WAV and turn it into an MP3 in Audacity.",
        sources: [
          "https://helpx.adobe.com/audition/desktop/saving-and-exporting/saving-exporting-files1.html",
          "https://www.audacityteam.org/manual/getting-started/export-your-audio",
          "https://github.com/storytold/soundcraft/blob/8e700934fd37f74377b21d8625329ac517012e54/docs/file-format-parity.md?plain=1#L41",
        ],
      },
      {
        id: "spectral-selection",
        name: "Selecting a sound by pitch",
        values: ["verified", "verified", "missing"],
        note: "Both Audition and Audacity let you select a beep by time and frequency. We reduced a beep over speech in Audacity. We didn’t test removal in Audition. SoundCraft selects a stretch of time across tracks.",
        sources: [
          "https://helpx.adobe.com/audition/desktop/editing-audio-files/selecting-audio.html",
          "https://www.audacityteam.org/manual/effects/spectral-tools/spectral-delete",
          "https://github.com/storytold/soundcraft/blob/8e700934fd37f74377b21d8625329ac517012e54/crates/engine/src/cmd/edit.rs#L499-L535",
        ],
        tested: [0, 1],
      },
      {
        id: "sibilance",
        name: "Softens harsh S sounds",
        values: ["verified", "mod", "verified"],
        note: "Audition and SoundCraft have a de-esser built in. Audacity gets one from the Tame sibilance mod.",
        sources: [
          "https://helpx.adobe.com/audition/desktop/effects-reference/amplitude-compression-effects.html",
          "https://www.agent-native.com/apps/store/audacity/",
          "https://github.com/storytold/soundcraft/blob/8e700934fd37f74377b21d8625329ac517012e54/README.md?plain=1#L124",
        ],
        mod: "Tame sibilance",
        tested: [2],
      },
      {
        id: "reverb",
        name: "Reverb",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://helpx.adobe.com/audition/desktop/effects-reference/reverb-effects.html",
          "https://www.audacityteam.org/manual/effects/delay-and-reverb/reverb",
          "https://github.com/storytold/soundcraft/blob/8e700934fd37f74377b21d8625329ac517012e54/README.md?plain=1#L125",
        ],
        tested: [2],
      },
      {
        id: "macros",
        name: "Batch macros",
        values: ["verified", "missing", "missing"],
        note: "Audition can run one job over a whole folder of files. Audacity 4.0 doesn’t have macros. They’re in a test version of 4.1, which won’t import your old ones, so stay on version 3 for now if you depend on them. We found no macros in the Store version of SoundCraft. Its separate command-line tool runs saved commands on one session at a time.",
        tested: [2],
        sources: [
          "https://helpx.adobe.com/audition/desktop/saving-and-exporting/saving-exporting-files1.html",
          "https://github.com/audacity/audacity/releases/tag/Audacity-4.0.0",
          "https://github.com/storytold/soundcraft/blob/v0.21.0/docs/cli.md",
        ],
      },
      {
        id: "omf",
        name: "Sending a session to another studio (OMF)",
        values: ["verified", "missing", "missing"],
        note: "Neither Audacity nor SoundCraft can package a session as an OMF file. Send separate WAV files that start at the same moment.",
        sources: [
          "https://helpx.adobe.com/audition/desktop/saving-and-exporting/saving-exporting-files1.html",
          "https://www.audacityteam.org/manual/getting-started/export-your-audio",
          "https://github.com/storytold/soundcraft/blob/8e700934fd37f74377b21d8625329ac517012e54/docs/file-format-parity.md?plain=1#L23",
        ],
      },
    ],
  },
  gridIntro:
    "**Neither free editor replaces both halves of Audition on its own.** Audacity covers recording, spectral selection and steady noise removal, while SoundCraft brings a fuller mixing desk with sends, buses and a built-in de-esser.\n\nIf you rely on folder-wide batch macros or OMF handoffs to another studio, Audition is the only one here that includes both.",
  feedback: [
    {
      name: "Adobe Audition",
      quotes: [auditionQuote],
      miss: "**They miss owning it.**",
    },
    {
      name: "Audacity",
      love: "**People love that Audacity is quick, free and always there.** Some use it to trim, clean up or record audio, and several have used it for ten years or more.",
      miss: "**People want more stability and a clearer layout.** They describe crashes and lost work. One person wanted to go back to version 3 after trying Audacity 4.",
      quotes: [
        {
          text: "It's probably the oldest piece of software I still use at least weekly. It's simple and just works, plus I can use on my Mac, Linux and Windows machines",
          emphasis: "It's simple and just works",
          source: "Hacker News, 2025, before Audacity 4",
          href: "https://news.ycombinator.com/item?id=44500040",
        },
        {
          text: "I am extremely disappointed with Audacity 4.0 and have decided to stop using this version because its numerous problems make even basic audio editing unnecessarily difficult.",
          emphasis: "decided to stop using this version",
          source: "Audacity Forum, 2026",
          href: "https://forum.audacityteam.org/t/audacity-4-0-is-unusable-for-serious-audio-editing-multiple-critical-usability-problems/154788/1",
        },
      ],
    },
    {
      name: "SoundCraft",
      love: "**One person says its link to AI agents works smoothly.**",
      miss: "**People miss polish and stability.** SoundCraft is still early, and its makers call it pre-alpha.",
      quotes: [
        {
          text: "the MCP integration works remarkably smooth in real-world workflows",
          emphasis: "works remarkably smooth in real-world workflows",
          source: "GitHub, 2026",
          href: "https://github.com/storytold/soundcraft/issues/1345",
        },
        {
          text: "I spent some time with Soundcraft. It is no way a clone, or even a blurry reflection of any of the leading DAWs like Ableton, FL Studio, Logic, etc. It has some passing resemblance to Reaper, but Soundcraft isn't even close in usability and cohesiveness",
          emphasis: "isn't even close in usability and cohesiveness",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50441208",
        },
      ],
    },
  ],
  questions: [
    [
      "How much does Audition cost?",
      "**It comes with an Adobe subscription, and there’s no one-time price.** Adobe changes its plans and offers often, so check its page before you decide. Audacity and SoundCraft are free.",
      "Audition on Adobe’s site",
      "https://www.adobe.com/products/audition.html",
    ],
    [
      "Can Audacity remove fan noise without hurting the voice?",
      "**Steady fan noise is the best case.** Audacity documents taking a noise profile from a stretch with just the fan.\n\nListen to what the filter would remove. If you hear words, reduce the strength.",
      "Audacity’s noise reduction guide",
      "https://www.audacityteam.org/manual/effects/noise-removal-and-repair/noise-reduction",
    ],
    [
      "Can I use my VST plug-ins?",
      "**Audacity from its own site supports VST3.** The Agent-Native version of Audacity leaves out outside plug-ins.\n\nSoundCraft’s desktop app should run VST3 too. We haven’t tried plug-ins in either SoundCraft edition.",
      "What Audacity 4 supports",
      "https://github.com/audacity/audacity/releases/tag/Audacity-4.0.0",
    ],
    [
      "Can I use Audacity and SoundCraft together?",
      "**Yes, and it’s a good pairing.** Clean each voice in Audacity, export it as WAV, then mix in SoundCraft.",
      "What SoundCraft can open",
      "https://github.com/storytold/soundcraft/blob/main/docs/file-format-parity.md",
    ],
    [
      "What should I send someone who has to change the music later?",
      "**Separate files for voice and music that start at the same moment.** That way the editor can replace or lower the music without changing the voice.",
      "Exporting from Audacity",
      "https://www.audacityteam.org/manual/getting-started/export-your-audio",
    ],
  ],
  takeaway:
    "**Choose Audacity if you record and clean up voices**: podcasts, narration, lectures, interviews. On our Mac, we had to open Audacity from Finder to record.\n\n**Choose SoundCraft if your recordings are already clean** and you want to mix them properly with music.\n\n**Stay with Audition if you rescue difficult recordings for a living**, rely on particular plug-ins, or trade projects with a team on Adobe apps. Neither free app does both halves of its job alone.\n\nTo move a project out of Audition, plan on exporting a separate WAV file for each track.",
  method:
    "We tried recording in Audacity 4.0.2 on a Mac with Agent-Native 0.2.2439. We used BlackHole 2ch, a virtual audio input. We didn’t test a physical microphone.\n\nThe 20 recordings are five-second excerpts from a public collection made for sound recognition research. All 20 recordings we edited in Audacity opened in Audition with the edits intact.\n\nOn Linux, we used Audacity 4.0.2 to make one second of each of 20 five-second mono recordings 3 dB quieter, then opened the WAV copies in Audition.\n\nAll 20 recordings we edited in SoundCraft’s web edition opened in Audition with the edits intact.\n\nAudition, Audacity and SoundCraft were compared on what each can do, what people say about them, what they cost and how actively they’re developed. Feature marks come from using the apps, from their source code and from the makers’ own help pages.\n\nWe combine firsthand opinions across sources. Bug trackers and support forums help us identify problems but don’t count toward a feedback grade.\n\nAgent-Native installs SoundCraft’s web edition. On a Mac, we mixed six voice clips and three pieces of music.\n\nIts maximizer brought that mix to −16 LUFS. With one clip still selected, SoundCraft exported only 20 seconds of the four-minute show.\n\nWe exported the separate tracks with SoundCraft’s command-line tool.\n\nOn a Mac, SoundCraft 0.21.0 dropped the last 22 minutes of a nearly two-hour 44.1 kHz recording in a 48 kHz session. On Linux, its Bounce Mix command turned mono recordings into stereo, with each side 3 dB lower.\n\nThe version of Audacity 3 we refer to is 3.7.9. The test version of 4.1 came out on December 18, 2026.\n\nIn SoundCraft’s web edition (0.21.0), we made one second of each of 20 short mono recordings 3 dB quieter. We used Export Clips as Files and opened the WAV copies in Audition.\n\nWe didn’t judge the sound by ear.\n\nIn Audition itself, we made the same change to the same 20 recordings: one second lowered by 3 dB, saved as WAV, closed and reopened. 20 of the 20 came back right.\n\nNothing outside the edited second changed in any file, and the edit measures 3 dB in all 20. This is one kind of edit on short mono recordings, so it says nothing about multitrack projects, effects, stereo or long files.\n\nAI models judged pictures of the waveform, not sound, and nobody listened to the files. One file passed with two of three votes.\n\nRecordings: ESC-50 (ESC-10 subset) by Karol J. Piczak, CC BY 3.0, clips from Freesound, https://github.com/karolpiczak/ESC-50.\n\nWe changed the volume.\n\nIn SoundCraft’s web edition, one use of Normalize brought two clips to the same visible peak: the waveforms went from 14 and 27 pixels to 29 each. No audio measurement was made, and we do not claim equal perceived loudness.",
};
