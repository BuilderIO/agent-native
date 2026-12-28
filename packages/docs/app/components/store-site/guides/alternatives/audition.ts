import {
  audacityPlay,
  clipSlide,
  soundcraftMixer,
  soundcraftZoom,
  soundcraftLong,
} from "../clips";
import type { AlternativesGuide } from "../types";
import { works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const auditionAlternatives: AlternativesGuide = {
  slug: "audition",
  credits: [works.macleod],
  lead: "**Check the levels before you send the mix.** SoundCraft turned our mono recording into a quieter stereo file.",
  quickTake:
    "**Audacity** for voice cleanup in podcasts and narration. **SoundCraft** for mixing already clean tracks. **Adobe Audition** for hard rescue work and OMF handoffs.",
  overview:
    "Audacity is the straightforward choice for recording, trimming and removing steady background noise. SoundCraft adds a Pro Tools-style mixer for clean tracks, though its makers still call it pre-alpha. **Keep Audition for hard audio repairs or teams trading Adobe projects.**",
  original: {
    intro:
      "Audition is Adobe’s audio editor for podcasts, dialogue and broadcast, on Mac and Windows. **Its strength is having the repair bench and the mixing desk side by side**, so you never leave to fix one bad word.",
    unique:
      "Audition repairs and mixes in one app. In its spectral view, you can **select a beep by time and frequency** and work on it separately from the rest of the recording.",
    good: "Audition puts noise cleanup, spectral repair and a full multitrack mixer in one app, and **it supports VST and VST3 effects**. If you edit video in Premiere Pro, it’s the audio tool made to sit beside it.",
    bad: "**Audition requires a subscription**, even if you only need it for occasional repairs. A former beta tester still used CS6 in 2022.",
    slides: [
      {
        src: "/store-preview/guides/audition/audition-main.webp",
        alt: "A narrated episode in Audition’s Multitrack view, with voice clips on one track and music on three others",
        credit: works.macleod,
      },
      {
        src: "/store-preview/guides/audition/audition-spectral.webp",
        alt: "Audition’s spectral view of a voice recording, with one of two bright bars selected",
      },
      {
        src: "/store-preview/guides/audition/audition-mixer.webp",
        alt: "Audition’s mixer while an episode plays, with the narrator’s meter high and the music lower",
        credit: works.macleod,
      },
    ],
    review: {
      intro:
        "**Audition puts spectral repair and a full multitrack mixer in one app**, so you can fix a bad sound and balance the episode without switching tools.",
      good: [
        "**Surgical repair sits right beside the mix.** In the spectral view you can box a single beep under a voice without cutting the whole word, then switch straight to multitrack.",
        "**Repetitive cleanup can run in batches.** Adobe’s batch tools apply the same edits across a whole folder of recordings, something missing in Audacity 4.",
      ],
      bad: [
        "**Even occasional repairs cost a subscription.** Adobe doesn’t sell a one-time license for the current version.",
      ],
      quotes: [
        {
          text: "Anyone who has been paying a subscription for this has been getting ripped off wholesale.",
          emphasis: "getting ripped off wholesale",
          source: "Hacker News, 2022, from a former beta tester",
          url: "https://news.ycombinator.com/item?id=32856021",
          kind: "bad",
        },
      ],
      link: [
        "Visit Adobe Audition",
        "https://www.adobe.com/products/audition.html",
      ],
      questions: [
        {
          q: "Can DaVinci Resolve replace Audition?",
          a: "**It depends on how much repair you do.** Resolve’s free version has an audio section called Fairlight.\n\nOne person moved there with their VST3 plug-ins and only misses Audition for fixing damaged recordings. Another found it cramped and clumsy.",
          sources: [
            [
              "A user on moving to Resolve",
              "https://news.ycombinator.com/item?id=38710290",
            ],
            [
              "A user on Resolve’s audio section",
              "https://news.ycombinator.com/item?id=41965058",
            ],
          ],
        },
        {
          q: "Can I keep using an old copy of Audition?",
          a: "**It depends on your computer.** One former tester still worked in the CS6 version in 2022.\n\nHave a second app ready before you change computers.",
          sources: [
            [
              "A former beta tester on Audition",
              "https://news.ycombinator.com/item?id=32856021",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    audacity: {
      intro:
        "**Audacity is a free choice for editing speech.** On our Mac, we had to open it from Finder to record.",
      unique:
        "**Audacity can learn the sound of steady hiss for free.** Its manual recommends selecting a stretch of noise without speech to build a noise profile, then applying noise reduction to the recording. Loud or changing noise won’t come out as cleanly.",
      good: "In Audacity’s spectrogram you can select a beep separately from the voice, just as in Audition. **Audacity 4 lets you select several clips and move, trim or stretch them together**, which helps when you’re arranging a whole show.",
      bad: "**Audacity’s redesign left some tools behind.** Batch macros, the mixer panel and MIDI tracks are missing in Audacity 4, and the Agent-Native version leaves out outside plug-ins.",
      slides: [
        {
          src: "/store-preview/guides/audacity/main-audacity.webp",
          alt: "A narrated episode in Audacity 4, with a colored track each for the narrator, theme, underscore and closing music",
          credit: works.macleod,
        },
        clipSlide(audacityPlay),
      ],
      review: {
        intro:
          "**Audacity can clean up a voice recording for free.** It has no mixer window, so a show with many tracks is easier in Audition or SoundCraft.",
        good: [
          "**Everyday voice editing is low-friction.** One REAPER user still keeps Audacity for recording voice clips with less hassle, and you can dip music under speech on a volume line.",
          "**Steady hiss can be reduced for free.** Audacity documents sampling a stretch of background noise to clean the rest of the recording.",
          "**It moves cleanly between platforms.** One longtime user runs it across Mac, Windows and Linux.",
        ],
        bad: [
          "**Audacity 4 leaves out some version 3 tools.** Batch macros, the mixer panel and MIDI tracks aren’t in Audacity 4, and one teacher couldn’t find the tape-style speed change, so keep version 3 if your routine relies on them.",
          "**Multi-channel mics can hit limits.** One person with an 8-channel microphone could only choose one or two channels in version 4.",
          "**Stability is a recurring complaint.** Users report crashes and lost work, and Audacity 4 has no automatic crash recovery yet.",
        ],
        quotes: [
          {
            text: "I use REAPER for most things, but audacity has found a nice little niche when it comes to recording voice clips because it just does it with less hassle.",
            emphasis: "just does it with less hassle",
            source: "Hacker News, 2026, from a REAPER user",
            url: "https://news.ycombinator.com/item?id=49549562",
            kind: "good",
          },
          {
            text: "I am extremely disappointed with Audacity 4.0 and have decided to stop using this version because its numerous problems make even basic audio editing unnecessarily difficult.",
            emphasis: "decided to stop using this version",
            source: "Audacity Forum, 2026",
            url: "https://forum.audacityteam.org/t/audacity-4-0-is-unusable-for-serious-audio-editing-multiple-critical-usability-problems/154788/1",
            kind: "bad",
          },
        ],
        questions: [
          {
            q: "Should I get Audacity 4 or stay on version 3?",
            a: "**It depends on the tools you use.** Version 4 is fine to start with.\n\nIf you already have a routine that works in version 3, keep it for now. A test version of 4.1 brings back some of the missing tools, though its makers say to open only copies of your projects in it.",
            sources: [
              [
                "Audacity’s release notes",
                "https://github.com/audacity/audacity/releases",
              ],
            ],
          },
          {
            q: "Which Audacity should I use to record a voice?",
            a: "**If recording fails on a Mac, try opening Audacity from Finder.** On our Mac, Audacity 4.0.2 recorded when we opened it from Finder. The same app gave a sample rate error when we launched it from Agent-Native. We used BlackHole 2ch, a virtual audio input. We didn’t test a physical microphone.",
            sources: [
              [
                "Recording in Audacity",
                "https://www.audacityteam.org/manual/menu-bar/record/",
              ],
            ],
          },
        ],
      },
    },
    soundcraft: {
      intro:
        "SoundCraft is a new open-source studio for mixing music and spoken shows, laid out like Pro Tools. **It’s for the second half of the job**: once the voices are clean, this is where a show or a song comes together.",
      unique:
        "**SoundCraft has a real mixing desk.** Send three voices to one shared reverb, group them on a single fader, and ride the level by hand while the app remembers every move.",
      good: "Each SoundCraft track takes a chain of effects, with a compressor, limiter, de-esser and reverb included. After each export it tells you how loud the show came out, and **software instruments can play along beside the narration**.",
      bad: "**Record elsewhere first.** The edition you install with Get can’t use a microphone, and SoundCraft has nothing that learns the sound of steady hiss and removes it. Its mix export also turned our mono recordings into quieter stereo ones.",
      slides: [
        clipSlide(soundcraftZoom),
        {
          src: "/store-preview/apps/soundcraft-clip.webp",
          alt: "Six generated music tracks in SoundCraft, with drums, bass, keys, pads, lead and arp on the timeline",
        },
        clipSlide(soundcraftMixer),
        {
          src: "/store-preview/guides/audition/soundcraft-mixer.webp",
          alt: "The mixer in SoundCraft with a fader and an effects chain for each track",
          credit: works.macleod,
        },
        clipSlide(soundcraftLong),
      ],
      review: {
        intro:
          "**SoundCraft is a free multitrack mixer** for shows and songs whose recordings are already clean. Its makers still call it pre-alpha, and recording or noise cleanup belongs in another app.",
        good: [
          "**Full mixes and separate stems hold up.** Its maximizer brought a speech-and-music mix up to the loudness we wanted. Separate voice and music files matched the mix as it was before that.",
          "**Its mixer covers full shows.** Each track takes an effects chain, and SoundCraft documents shared reverb sends and group faders.",
          "**An AI agent can drive the controls.** One audio engineer reported that its MCP link worked smoothly in real workflows.",
        ],
        bad: [
          "**Record elsewhere first.** The edition you install with Get can’t use a microphone. The desktop version from SoundCraft’s own site can.",
          "**Long recordings can lose their ending silently.** Ours lost its last 22 minutes when the recording and session used different sample rates; setting the session to the recording’s rate kept the full file.",
          "**Clear your selection before exporting.** With one clip still selected, SoundCraft exported only that clip instead of the whole show. It also shows the loudness only after export.",
          "**It feels early and unfamiliar.** One Audacity user found nothing intuitive in its menus, and a DAW user said it isn’t close to Reaper in usability yet.",
        ],
        quotes: [
          {
            text: "…the MCP integration works remarkably smooth in real-world workflows.",
            emphasis: "works remarkably smooth in real-world workflows",
            source: "GitHub, 2026, on using it with an AI agent",
            url: "https://github.com/storytold/soundcraft/issues/1345",
            kind: "good",
          },
          {
            text: "It has some passing resemblance to Reaper, but Soundcraft isn't even close in usability and cohesiveness",
            emphasis: "isn't even close in usability and cohesiveness",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50441208",
            kind: "bad",
          },
          {
            text: "I saw no warning that audio had been omitted.",
            emphasis: "no warning that audio had been omitted",
            source: "GitHub, 2026, on a long recording",
            url: "https://github.com/storytold/soundcraft/issues/2466",
            kind: "bad",
          },
        ],
        questions: [
          {
            q: "Is SoundCraft good for a first podcast?",
            a: "**No, start with Audacity.** SoundCraft’s menus and buttons left one Audacity user with no idea what to do.\n\nCome back to it when you have several voices and music to balance.",
            sources: [
              [
                "An Audacity user on SoundCraft",
                "https://github.com/storytold/soundcraft/issues/1228",
              ],
            ],
          },
          {
            q: "Can SoundCraft handle a two-hour interview?",
            a: "**Yes, if the session and the recording use the same sample rate.** When ours didn’t match, the ending went missing.\n\nWhen we made them match, all of it came in.",
            sources: [
              [
                "The bug with long recordings",
                "https://github.com/storytold/soundcraft/issues/2466",
              ],
            ],
          },
        ],
      },
    },
  },
  compatibility: {
    heading: "Can I keep working on my Audition sessions?",
    table: {
      takeaway:
        "**Multitrack sessions don’t transfer directly.** Export a WAV for each track from the same starting point; we haven’t tried importing an Audition session into either app.",
      columns: ["Edited WAV files", "Audition session", "What to expect"],
      rows: [
        {
          app: "Audacity",
          cells: [
            { status: "verified", text: "20 of 20 reopened in Audition" },
            {
              status: "missing",
              text: "No session import listed",
              source:
                "https://manual.audacityteam.org/man/importing_audio.html",
            },
            "Short mono WAV edits came back intact, though Audacity can add **very faint noise outside the edited part**, too small to see in Audition’s normal view.",
          ],
        },
        {
          app: "SoundCraft",
          cells: [
            { status: "verified", text: "20 of 20 reopened in Audition" },
            {
              status: "missing",
              text: "No session import listed",
              source:
                "https://github.com/storytold/soundcraft/blob/main/docs/file-format-parity.md",
            },
            "Short mono WAV edits came back intact, though SoundCraft saves 16-bit files as 24-bit, so copies are larger. Our nearly two-hour recording **lost its last 22 minutes on import**, with no warning, when sample rates didn’t match.",
          ],
        },
      ],
      caption:
        "We haven’t tried the transfer from Audition into either app. Export a WAV for each track from the same starting point and place them all at the start of the new project.",
    },
    body: "**Keep the Audition session itself whenever you still need editable multitrack cuts, fades or effects.** Simple WAV volume edits can travel back to Audition from either app, with the small file changes noted in the table.",
    evidence: {
      label: "Exporting from Audition",
      href: "https://helpx.adobe.com/audition/desktop/saving-and-exporting/saving-exporting-files1.html",
    },
  },
};
