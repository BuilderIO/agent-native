import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const abletonLive: GuideData = {
  slug: "ableton-live",
  grid: {
    apps: ["Ableton Live", "openDAW", "Helio"],
    rows: [
      {
        id: "loops",
        name: "Launching loops live",
        values: ["verified", "verified", "missing"],
        note: "Ableton Live and openDAW launch groups of clips while the song plays. Helio repeats a stretch of the timeline.",
        sources: [
          "https://www.ableton.com/en/manual/session-view/",
          "https://github.com/andremichelle/openDAW/blob/main/packages/app/studio/src/ui/timeline/tracks/audio-unit/clips/GroupClipLauncher.ts",
          "https://github.com/helio-fm/helio-sequencer/blob/3fd7a39bd60282003ffaed900eb648ac3fcdb710/Source/UI/Sequencer/PatternRoll/PatternRoll.cpp#L1175-L1195",
        ],
      },
      {
        id: "microphone",
        name: "Recording a microphone",
        values: ["verified", "partial", "missing"],
        note: "The openDAW website can use a microphone. The Store version can’t.",
        sources: [
          "https://www.ableton.com/en/live/compare-editions/",
          "https://github.com/BuilderIO/agent-native/blob/c1660ce0f86150cbca547f63f038046b572691e9/mods/opendaw/SOURCE.md#L7",
          "https://github.com/helio-fm/helio-sequencer/blob/3.18/Docs/getting-started.md",
        ],
      },
      {
        id: "midi-keyboard",
        name: "Recording a MIDI keyboard",
        values: ["verified", "partial", "verified"],
        note: "Press F12 to record in Helio. The openDAW website can use a keyboard. The Store version can’t.",
        sources: [
          "https://www.ableton.com/en/live/compare-editions/",
          "https://github.com/BuilderIO/agent-native/blob/c1660ce0f86150cbca547f63f038046b572691e9/mods/opendaw/SOURCE.md#L7",
          "https://docs.helio.fm/print.html",
        ],
      },
      {
        id: "warping",
        name: "Fitting audio to the song’s tempo",
        values: ["verified", "verified", "missing"],
        note: "Ableton Live calls this warping. openDAW can stretch audio to follow the tempo too. Helio works with notes, not recordings.",
        sources: [
          "https://www.ableton.com/en/manual/audio-clips-tempo-and-warping/",
          "https://github.com/andremichelle/openDAW/blob/main/packages/studio/enums/src/AudioPlayback.ts",
          "https://github.com/helio-fm/helio-sequencer/blob/3.18/Docs/getting-started.md",
        ],
      },
      {
        id: "takes",
        name: "Recording several takes to choose from",
        values: ["verified", "partial", "missing"],
        note: "Ableton Live lets you build one performance from the best parts of each take. The openDAW website keeps every take on its own track. The Store version can’t record.",
        sources: [
          "https://www.ableton.com/en/live/compare-editions/",
          "https://opendaw.studio/manuals/recording",
          "https://github.com/helio-fm/helio-sequencer/blob/3.18/Docs/getting-started.md",
        ],
      },
      {
        id: "controller",
        name: "Knobs and pads on a MIDI controller",
        values: ["verified", "partial", "unknown"],
        note: "In Ableton Live you can link a knob or pad to almost anything on screen. The openDAW website can link them too. The Store version can’t.",
        sources: [
          "https://www.ableton.com/en/manual/midi-and-key-remote-control/",
          "https://github.com/BuilderIO/agent-native/blob/c1660ce0f86150cbca547f63f038046b572691e9/mods/opendaw/SOURCE.md#L7",
          "",
        ],
      },
      {
        id: "notes",
        name: "Editing notes",
        values: ["verified", "verified", "verified"],
        note: "Helio lights up the notes in your scale. openDAW also lets you enter a part one note at a time.",
        sources: [
          "https://www.ableton.com/en/live/compare-editions/",
          "https://opendaw.org/",
          "https://docs.helio.fm/print.html",
        ],
      },
      {
        id: "automation",
        name: "Automation",
        values: ["verified", "verified", "verified"],
        note: "openDAW can automate the tempo. Helio lets you draw curves by hand.",
        sources: [
          "https://www.ableton.com/en/live/compare-editions/",
          "https://opendaw.org/",
          "https://docs.helio.fm/print.html",
        ],
      },
      {
        id: "mix-export",
        name: "Exporting a finished mix",
        values: ["verified", "verified", "verified"],
        note: "openDAW can also export a separate file for each track.",
        sources: [
          "https://www.ableton.com/en/manual/managing-files-and-sets/",
          "https://opendaw.org/",
          "https://docs.helio.fm/print.html",
        ],
        tested: [1],
      },
      {
        id: "vst",
        name: "VST plug-ins",
        values: ["verified", "missing", "verified"],
        note: "Helio hosts them on a computer, not a phone. A report that the Vital synth crashes Helio is still open. openDAW only runs WebCLAP plug-ins, which are made for the browser.",
        sources: [
          "https://www.ableton.com/en/live/compare-editions/",
          "https://opendaw.studio/manuals/community-webclaps",
          "https://docs.helio.fm/print.html",
        ],
      },
      {
        id: "browser",
        name: "Runs in a browser",
        values: ["missing", "verified", "missing"],
        sources: [
          "https://www.ableton.com/en/shop/live/",
          "https://github.com/andremichelle/openDAW",
          "https://helio.fm",
        ],
        tested: [1],
      },
      {
        id: "linux",
        name: "Runs on Linux",
        values: ["missing", "verified", "verified"],
        note: "openDAW runs there in a browser. Some people run Ableton Live on Linux through Wine, which Ableton doesn’t offer itself.",
        sources: [
          "https://www.ableton.com/en/shop/live/",
          "https://github.com/andremichelle/openDAW",
          "https://helio.fm",
        ],
      },
      {
        id: "phone",
        name: "Runs on a phone",
        values: ["missing", "missing", "verified"],
        note: "openDAW’s source code shows a message on phones saying the app can’t run there.",
        sources: [
          "https://www.ableton.com/en/shop/live/",
          "https://github.com/andremichelle/openDAW/blob/main/packages/app/studio/src/main.ts",
          "https://helio.fm",
        ],
      },
      {
        id: "arpeggios",
        name: "Ready-made arpeggios",
        values: ["verified", "verified", "mod"],
        note: "openDAW has an Arpeggio device that plays a held chord one note at a time. The Arpeggio patterns mod for Helio tries five patterns on the chord you’ve selected.",
        sources: [
          "https://www.ableton.com/en/manual/live-midi-effect-reference/",
          "https://opendaw.studio/manuals/devices/midi/arpeggio",
          "https://www.agent-native.com/apps/store/helio/",
        ],
        mod: "helio-arpeggio-patterns",
      },
    ],
  },
  feedback: [
    {
      name: "Ableton Live",
      love: "**People love how fast ideas move in Ableton Live.** They praise its clean layout, its built-in effects and how it plays with the Push controller.",
      miss: "**They miss stability and a Linux version.** Crashes come up often, though others find it very stable, along with a dated note editor and big sets that strain the computer.",
      quotes: [
        {
          text: "Switched to Ableton a few days ago. Was concerned about doing it during the mix of our debut EP. Well, my fear allayed, Live is just better than Pro Tools. This is sounding like the best music ive made in 25 years",
          source: "Bluesky, 2023",
          href: "https://bsky.app/profile/j2ske.bsky.social/post/3kesoc7hxz42f",
        },
        {
          text: "what makes Ableton Live so valuable to me, is that there is no tinker. It's the fact that it is so bare-bones in a lot of ways, that makes it work for me",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=38894859",
        },
        {
          text: "I love Ableton and use it a ton, but man does it crash almost every session for me",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=35538063",
        },
        {
          text: "i'll need to use the trial more but i think ableton live might be the best daw fit for me, things feel rather simple once you get everything, i just wish the piano roll didn't feel like shit to use lmao",
          source: "Bluesky, 2025",
          href: "https://bsky.app/profile/melodytown.bsky.social/post/3ljmdrf3o322c",
        },
      ],
    },
    {
      name: "openDAW",
      love: "**People like that it runs in a browser at all.**",
      miss: "**They miss their own plug-ins and a way to work offline.**",
      quotes: [
        {
          text: "Only played around for 10 minutes, but OMG!! It's so good! How is this possible in a browser?!",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/mikebrondbjerg.bsky.social/post/3mgrj75ikbk2f",
        },
        {
          text: "I tried turning off my internet, and neither figma nor openDAW showed anything more than a blank page",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=43016690",
        },
      ],
    },
    {
      name: "Helio",
      love: "**People like its smooth, uncluttered look**, and the chord tool that suggests what fits.",
      miss: "**They miss clearer controls.** Even people who like the look say it takes some learning.",
      quotes: [
        {
          text: "I really liked the UI of this app. It feels very smooth and looks amazing",
          source: "Hacker News, 2021",
          href: "https://news.ycombinator.com/item?id=28384515",
        },
        {
          text: "The UI isn't 100% self explainatory, but incredibly sleek and probably worth learning if you compose/edit midi a lot",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=38580140",
        },
      ],
    },
  ],
  questions: [
    [
      "Is there a free version of Ableton Live?",
      "**Not one you can simply download and keep.** A small edition called Live Lite comes free with some keyboards, audio interfaces and apps. Otherwise there’s a 30-day trial, and the cheapest edition to buy is Intro at $99, or $79 until Live 13 arrives.",
      "Ableton’s prices",
      "https://www.ableton.com/en/shop/live/",
    ],
    [
      "Can I use my VST plug-ins?",
      "**Helio can host them on a computer. openDAW can’t**, because it runs in the browser and only takes WebCLAP plug-ins, a newer kind made for that. Turn those tracks into audio in Live before you move them.",
      "Plug-ins in openDAW",
      "https://opendaw.studio/manuals/community-webclaps",
    ],
    [
      "Which one helps me write in an unfamiliar scale?",
      "**Helio.** Pick the scale and its notes light up, so you can follow them until your ear takes over.",
      "Helio’s guide",
      "https://docs.helio.fm",
    ],
    [
      "Should I wait for Live 13?",
      "**You don’t need to.** Buying Live 12 now includes the same edition of Live 13 when it comes out.",
      "Ableton’s upgrade offer",
      "https://www.ableton.com/en/shop/live/",
    ],
    [
      "Can I record vocals in openDAW or Helio?",
      "**On the openDAW website, yes. In Helio, no.** The openDAW website can use your microphone and keeps every take on its own track. The version of openDAW in the Store can’t record. Helio works with notes, not recordings.",
      "Recording in openDAW",
      "https://opendaw.studio/manuals/recording",
    ],
  ],
  takeaway:
    "**Choose openDAW** if you make beats and arrangements with built-in sounds, teach music, or want something you can open in a browser on any computer.\n\n**Choose Helio** if you write melodies first and worry about production later.\n\n**Stay with Ableton Live** if you perform, record singers or instruments, or have years of sounds tied up in plug-ins. You pay for it once, and neither free app replaces those things today.",
  method:
    "Ableton Live, openDAW and Helio were compared on what each can do, what people say about them, what they cost and how actively they’re developed. Feature marks come from using openDAW and Helio, from their source code and from the makers’ own help pages. A feedback score needs 40 firsthand reports, and we’re still collecting them for openDAW and Helio. Bug trackers attract people with problems, so they’re quoted and never scored.\n\nPerformance has no grade because the three haven’t been timed on one Mac yet: importing an orchestral score, changing its busiest part and exporting the result.",
};
