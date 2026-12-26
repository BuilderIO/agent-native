import {
  audacityPlay,
  clipSlide,
  soundcraftMixer,
  soundcraftZoom,
} from "../clips";
import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const auditionAlternatives: AlternativesGuide = {
  slug: "audition",
  credits: [
    {
      text: "Speed test: “Frost Waltz” and “Reawakening” by Kevin MacLeod (incompetech.com), CC BY 4.0, cut and mixed by us. The LibriVox reading of “Farthest North” by Charles Lanman.",
      href: "https://incompetech.com",
      license: "https://creativecommons.org/licenses/by/4.0/",
    },
    {
      text: "Audition spectral-editing picture: Narration: Farthest North, LibriVox, public domain.",
    },
    {
      text: "Audacity picture: Tame sibilance is our mod. It doesn’t come with Audacity.",
    },
  ],
  lead: "**Audacity and SoundCraft together can replace much of Adobe Audition for free, though neither does both halves of Audition’s job alone.** Audacity cleans up voices and SoundCraft mixes tracks with music; to move a project out of Audition, plan on exporting separate WAV files per track.",
  overview:
    "**Audacity** is the straightforward choice for recording, trimming and removing steady background noise. **SoundCraft** adds a Pro Tools-style mixer for clean tracks, though its makers still call it pre-alpha. Keep **Audition** for hard audio repairs or teams trading Adobe projects.",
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
        credit: {
          text: "Narration: Farthest North, LibriVox, public domain. Music: Frost Waltz, Reawakening and Ascending the Vale by Kevin MacLeod (incompetech.com), CC BY 4.0.",
        },
      },
      {
        src: "/store-preview/guides/audition/audition-spectral.webp",
        alt: "Audition’s spectral view of a voice recording, with one of two bright bars selected",
        caption: "Narration: Farthest North, LibriVox, public domain.",
        credit: {
          text: "Narration: Farthest North, LibriVox, public domain.",
        },
      },
      {
        src: "/store-preview/guides/audition/audition-mixer.webp",
        alt: "Audition’s mixer while an episode plays, with the narrator’s meter high and the music lower",
        credit: {
          text: "Narration: Farthest North, LibriVox, public domain. Music: Frost Waltz, Reawakening and Ascending the Vale by Kevin MacLeod (incompetech.com), CC BY 4.0.",
        },
      },
    ],
    review: {
      intro:
        "Audition puts spectral repair and a full multitrack mixer in one app, so you can fix a bad sound and balance the episode without switching tools.",
      good: [
        "**Surgical repair sits right beside the mix.** In the spectral view you can box a single beep under a voice without cutting the whole word, then switch straight to multitrack.",
        "**Repetitive cleanup can run in batches.** Adobe’s batch tools apply the same edits across a whole folder of recordings, something missing in Audacity 4.0.",
      ],
      bad: [
        "**Even occasional repairs cost a subscription.** Adobe doesn’t sell a one-time license for the current version.",
      ],
      quotes: [
        {
          text: "Anyone who has been paying a subscription for this has been getting ripped off wholesale.",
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
          a: "**It depends on how much repair you do.** Resolve’s free version has an audio section called Fairlight. One person moved there with their VST3 plug-ins and only misses Audition for fixing damaged recordings. Another found it cramped and clumsy.",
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
          a: "**It depends on your computer.** One former tester still worked in the CS6 version in 2022. Have a second app ready before you change computers.",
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
        "Audacity is the free audio editor that has taught a generation to record and trim sound. **For a day that is mostly voices, it covers the whole job**: record, clean, cut, export.",
      unique:
        "**Audacity can learn the sound of steady hiss for free.** Its manual recommends selecting a stretch of noise without speech to build a noise profile, then applying noise reduction to the recording. Loud or changing noise won’t come out as cleanly.",
      good: "In Audacity’s spectrogram you can select a beep separately from the voice, just as in Audition. **Audacity 4 lets you select several clips and move, trim or stretch them together**, which helps when you’re arranging a whole show.",
      bad: "**Audacity’s big redesign left some things behind.** Batch macros, the mixer panel and MIDI tracks are missing in version 4.0, so a weekly folder-processing routine needs checking before an upgrade. The Agent-Native version also leaves out outside plug-ins.",
      slides: [
        {
          src: "/store-preview/guides/audacity/main-audacity.webp",
          alt: "A narrated episode in Audacity 4, with a colored track each for the narrator, theme, underscore and closing music",
          credit: {
            text: "Narration: Farthest North, LibriVox, public domain. Music: Frost Waltz, Reawakening and Ascending the Vale by Kevin MacLeod (incompetech.com), CC BY 4.0.",
          },
        },
        clipSlide(audacityPlay),
        {
          src: "/store-preview/guides/audition/tame-sibilance-audacity.webp",
          alt: "A computer voice recording in Audacity 4 with the Tame sibilance window open, set to start at 5,500 hertz",
          caption: "Tame sibilance is our mod. It doesn’t come with Audacity.",
          width: 1920,
          height: 960,
        },
      ],
      review: {
        intro:
          "Audacity is still the quickest free tool for recording and tidying up voices, though its version 4 redesign left out several longtime features and the Agent-Native version omits outside plug-ins.",
        good: [
          "**Everyday voice editing is low-friction.** One REAPER user still keeps Audacity for recording voice clips with less hassle, and you can dip music under speech on a volume line.",
          "**Steady hiss can be reduced for free.** Its manual explains how to sample a stretch of background noise and clean the rest of the recording.",
          "**It moves cleanly between platforms.** One longtime user runs it across Mac, Windows and Linux.",
        ],
        bad: [
          "**Version 4.0 leaves out some version 3 tools.** Batch macros, the mixer panel and MIDI tracks aren’t in 4.0, and one teacher couldn’t find the tape-style speed change, so an existing routine may need 3.7.9 for now.",
          "**Multi-channel mics can hit limits.** One person with an 8-channel microphone could only choose one or two channels in version 4.",
          "**Stability is a recurring complaint.** Users report crashes and lost work, so save backups on long recordings.",
        ],
        quotes: [
          {
            text: "I use REAPER for most things, but audacity has found a nice little niche when it comes to recording voice clips because it just does it with less hassle.",
            source: "Hacker News, 2026, from a REAPER user",
            url: "https://news.ycombinator.com/item?id=49549562",
            kind: "good",
          },
        ],
        questions: [
          {
            q: "Should I get Audacity 4 or stay on version 3?",
            a: "**It depends on the tools you use.** Version 4 is fine to start with. If you already have a routine that works in 3.7.9, keep it for now. A test version of 4.1, released on December 18, 2026, brings back some of the missing tools, though its makers say to open only copies of your projects in it.",
            sources: [
              [
                "Audacity’s release notes",
                "https://github.com/audacity/audacity/releases",
              ],
            ],
          },
          {
            q: "Which Audacity should I use to record a voice?",
            a: "**The download from Audacity’s site is the one to record with.** Its manual explains how to choose a microphone. Microphone recording has not been checked in the Agent-Native version.",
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
      bad: "**Record elsewhere first.** Agent-Native installs SoundCraft’s web edition, which can’t use a microphone or learn the sound of steady hiss. On Linux, Bounce Mix turned mono recordings into stereo, with each side 3 dB lower.",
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
          credit: {
            text: "SoundCraft on a Mac. Narration: Farthest North, LibriVox, public domain. Music: Frost Waltz, Reawakening and Ascending the Vale by Kevin MacLeod (incompetech.com), CC BY 4.0.",
          },
        },
      ],
      review: {
        intro:
          "SoundCraft brings a real multitrack mixer for free, though Get installs its web edition (which can’t record from a microphone or clean up steady hiss), and its makers still call it pre-alpha.",
        good: [
          "**Full mixes and separate stems hold up.** On a Mac, its maximizer brought a speech-and-music mix to −16 LUFS, and its command-line tool exported separate voice and music files that matched the pre-maximized mix.",
          "**Its mixer is documented for full shows.** Its documentation covers track effects chains, shared reverb sends and group faders.",
          "**An AI agent can drive the controls.** One audio engineer reported that its MCP link worked smoothly in real workflows.",
        ],
        bad: [
          "**Record elsewhere first.** Get installs the web edition, which can’t use a microphone.",
          "**Long recordings can lose their ending silently.** On a Mac, version 0.21.0 dropped the last 22 minutes of a nearly two-hour 44.1 kHz recording in a 48 kHz session. Match the sample rates and check the length after import.",
          "**Clear your selection before exporting.** With one clip still selected on a Mac, SoundCraft exported only 20 seconds of a four-minute show. It also shows the loudness only after export.",
          "**It feels early and unfamiliar.** One Audacity user found nothing intuitive in its menus, and a DAW user said it isn’t close to Reaper in usability yet.",
        ],
        quotes: [
          {
            text: "…the MCP integration works remarkably smooth in real-world workflows.",
            source: "GitHub, 2026, on using it with an AI agent",
            url: "https://github.com/storytold/soundcraft/issues/1345",
            kind: "good",
          },
          {
            text: "Nothing is intuitive to me.",
            source: "GitHub, 2026, from an Audacity user",
            url: "https://github.com/storytold/soundcraft/issues/1228",
            kind: "bad",
          },
          {
            text: "I saw no warning that audio had been omitted.",
            source: "GitHub, 2026, on a long recording",
            url: "https://github.com/storytold/soundcraft/issues/2466",
            kind: "bad",
          },
        ],
        questions: [
          {
            q: "Is SoundCraft good for a first podcast?",
            a: "**No, start with Audacity.** SoundCraft’s menus and buttons left one Audacity user with no idea what to do. Come back to it when you have several voices and music to balance.",
            sources: [
              [
                "An Audacity user on SoundCraft",
                "https://github.com/storytold/soundcraft/issues/1228",
              ],
            ],
          },
          {
            q: "Can SoundCraft handle a two-hour interview?",
            a: "**It depends on the file.** On the Mac, our 44.1 kHz recording lost its ending in a 48 kHz session. When we made them match, all of it came in.",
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
        "Export a WAV for each track, and check the timing against a reference mix.",
      columns: ["Edited WAV files", "Audition session", "What to expect"],
      rows: [
        {
          app: "Audacity",
          cells: [
            { status: "verified", text: "20 of 20 reopened in Audition" },
            { status: "unknown", text: "Not tried" },
            "The edits were intact in all 20 short mono recordings. Audacity added very faint noise outside the edited part, too small to see in Audition’s normal view.",
          ],
        },
        {
          app: "SoundCraft",
          cells: [
            { status: "verified", text: "20 of 20 reopened in Audition" },
            { status: "unknown", text: "Not tried" },
            "The edits were intact in all 20 short mono recordings. SoundCraft saves 16-bit recordings as 24-bit files, so the copies are larger. Check the length of long recordings, because a nearly two-hour one lost its last 22 minutes on import when the sample rates didn’t match.",
          ],
        },
      ],
      caption:
        "We haven’t tried the transfer from Audition into either app. Export a WAV for each track from the same starting point and place them all at the start of the new project.",
    },
    body: "**Volume edits in short mono WAV files survived the trip back to Audition in both apps**, though Audacity added faint noise and SoundCraft saved 16-bit files as 24-bit. Keep the Audition session itself whenever you still need editable multitrack cuts, fades or effects.",
    evidence: {
      label: "Exporting from Audition",
      href: "https://helpx.adobe.com/audition/desktop/saving-and-exporting/saving-exporting-files1.html",
    },
  },
};
