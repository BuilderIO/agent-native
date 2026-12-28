import { abletonLiveTrial } from "../ableton-live-performance";
import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const abletonLive: GuideData = {
  slug: "ableton-live",
  trial: abletonLiveTrial,
  grid: {
    apps: ["Ableton Live", "openDAW", "Helio"],
    rows: [
      {
        id: "microphone",
        name: "Recording a microphone",
        values: ["verified", "missing", "missing"],
        note: "openDAW can record one only on its website.",
        sources: [
          "https://www.ableton.com/en/live/compare-editions/",
          "https://github.com/BuilderIO/agent-native/blob/c1660ce0f86150cbca547f63f038046b572691e9/mods/opendaw/SOURCE.md#L7",
          "https://github.com/helio-fm/helio-sequencer/blob/3.18/Docs/getting-started.md",
        ],
      },
      {
        id: "midi-keyboard",
        name: "Recording a MIDI keyboard",
        values: ["verified", "missing", "verified"],
        note: "Press F12 to record in Helio. openDAW can record a keyboard only on its website.",
        sources: [
          "https://www.ableton.com/en/live/compare-editions/",
          "https://github.com/BuilderIO/agent-native/blob/c1660ce0f86150cbca547f63f038046b572691e9/mods/opendaw/SOURCE.md#L7",
          "https://docs.helio.fm/print.html",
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
        id: "cut-clips",
        name: "Cut and trim clips",
        values: ["verified", "verified", "missing"],
        note: "Ableton Live and openDAW let you split, trim and move audio on the timeline. Helio works with notes, not recordings.",
        sources: [
          "https://www.ableton.com/en/manual/arrangement-view/#splitting-clips",
          "https://github.com/andremichelle/openDAW/blob/8984bf5adf302d12e2da3a00200fc24e086d946e/packages/app/studio/src/ui/timeline/tracks/audio-unit/regions/RegionPointerTool.tsx#L256-L265",
          "https://github.com/helio-fm/helio-sequencer/blob/3.18/Source/Core/Tree/ProjectNode.h",
        ],
      },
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
        note: "All three can save a finished mix as audio.",
        sources: [
          "https://www.ableton.com/en/manual/managing-files-and-sets/",
          "https://opendaw.org/",
          "https://docs.helio.fm/print.html",
        ],
      },
      {
        id: "takes",
        name: "Recording several takes to choose from",
        values: ["verified", "missing", "missing"],
        note: "Ableton Live lets you build one performance from the best parts of each take. openDAW keeps every take on its own track, and records only on its website.",
        sources: [
          "https://www.ableton.com/en/live/compare-editions/",
          "https://opendaw.studio/manuals/recording",
          "https://github.com/helio-fm/helio-sequencer/blob/3.18/Docs/getting-started.md",
        ],
      },
      {
        id: "controller",
        name: "Knobs and pads on a MIDI controller",
        values: ["verified", "missing", "missing"],
        note: "In Ableton Live you can link a knob or pad to almost anything on screen. openDAW can do it only on its website. Helio passes knob and pad moves on to your instrument, but we found no way to link them to its own controls.",
        sources: [
          "https://www.ableton.com/en/manual/midi-and-key-remote-control/",
          "https://github.com/BuilderIO/agent-native/blob/c1660ce0f86150cbca547f63f038046b572691e9/mods/opendaw/SOURCE.md#L7",
          "https://github.com/helio-fm/helio-sequencer/blob/3.18/Source/Core/Audio/Instruments/Instrument.cpp#L1065-L1068",
        ],
      },
      {
        id: "vst",
        name: "VST plug-ins",
        values: ["verified", "missing", "verified"],
        note: "Helio hosts them on a computer, not a phone. One musician reported that the VST version of Vital crashed Helio. openDAW only runs WebCLAP plug-ins, which are made for the browser.",
        sources: [
          "https://www.ableton.com/en/live/compare-editions/",
          "https://opendaw.studio/manuals/community-webclaps",
          "https://docs.helio.fm/print.html",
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
        mod: "Arpeggio patterns",
      },
      {
        id: "instruments",
        name: "Built-in instruments",
        values: ["verified", "verified", "partial"],
        note: "Helio has a piano and a SoundFont player for sounds you bring.",
        sources: [
          "https://www.ableton.com/en/manual/live-instrument-reference/",
          "https://opendaw.studio/manuals/devices/instruments/vaporisateur",
          "https://github.com/helio-fm/helio-sequencer/blob/3.18/README.md#L44",
        ],
      },
      {
        id: "effects",
        name: "Built-in audio effects",
        values: ["verified", "verified", "missing"],
        note: "Helio has none of its own. You add effects as VST plug-ins.",
        sources: [
          "https://www.ableton.com/en/manual/live-audio-effect-reference/",
          "https://opendaw.studio/manuals/devices/audio/reverb",
          "https://docs.helio.fm/print.html",
        ],
      },
      {
        id: "sidechain",
        name: "Sidechain compression",
        values: ["verified", "verified", "missing"],
        sources: [
          "https://www.ableton.com/en/manual/live-audio-effect-reference/",
          "https://github.com/andremichelle/openDAW/blob/8984bf5adf302d12e2da3a00200fc24e086d946e/packages/studio/forge-boxes/src/schema/devices/audio-effects/CompressorDeviceBox.ts",
          "https://docs.helio.fm/print.html",
        ],
      },
    ],
  },
  gridIntro:
    "**Ableton Live is the only one here that pairs audio recording, take comping and VST plug-ins in one studio.** All three let you edit notes, draw automation and export a finished mix.\n\nopenDAW brings loop launching and audio warping to a browser, though recording only works on its website and it doesn’t load VSTs. Helio runs on a phone and hosts VSTs on a computer, but works with MIDI notes rather than audio recordings.",
  feedback: [
    {
      name: "Ableton Live",
      love: "**It keeps things simple.** People praise its straightforward workflow and lack of unnecessary tinkering.",
      miss: "**Fewer crashes.** One person who loves it says it crashes “almost every session”.",
      quotes: [
        {
          text: "I recently bought an Akai MPK Mini IV and that's how I got into Ableton, which I really enjoy for its simplicity.",
          emphasis: "really enjoy for its simplicity",
          source: "HomeRecording, 2026",
          href: "https://homerecording.com/bbs/threads/studio-instruments-collection-and-ableton.431439/#post-4988249",
        },
        {
          text: "I love Ableton and use it a ton, but man does it crash almost every session for me.",
          emphasis: "man does it crash almost every session",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=35538063",
        },
      ],
    },
    {
      name: "openDAW",
      love: "**Its instruments.** One person was particularly impressed by them.",
      miss: "**They miss their own plug-ins and a way to work offline.**",
      quotes: [
        {
          text: "The interface looks excellent, and I'm particularly impressed by the instruments, especially the physical modelling synthesis.",
          emphasis: "The interface looks excellent",
          source: "GitHub, 2026",
          href: "https://github.com/andremichelle/openDAW/issues/589",
        },
        {
          text: "I tried turning off my internet, and neither figma nor openDAW showed anything more than a blank page",
          emphasis: "neither figma nor openDAW showed anything",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=43015092",
        },
      ],
    },
    {
      name: "Helio",
      love: "**People like its smooth, uncluttered look**, and sketching ideas away from their desk.",
      miss: "**VST stability and clearer controls.** One user hit crashes with a VST synth, and even fans say it takes some learning.",
      quotes: [
        {
          text: "I really liked the UI of this app. It feels very smooth and looks amazing.",
          emphasis: "feels very smooth and looks amazing",
          source: "Hacker News, 2021",
          href: "https://news.ycombinator.com/item?id=28384515",
        },
        {
          text: "I'm trying to get Vital to work with Helio, but this seems to crash the application when I try to run the VST version of the plugin from the app",
          emphasis: "this seems to crash the application",
          source: "GitHub, 2025",
          href: "https://github.com/helio-fm/helio-sequencer/issues/352",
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
      "**On the openDAW website, yes. In Helio, no.**\n\nopenDAW’s website keeps every take on its own track, but the edition you install with Get can’t record.\n\nHelio works with notes, not recordings.",
      "Recording in openDAW",
      "https://opendaw.studio/manuals/recording",
    ],
  ],
  takeaway:
    "**Choose openDAW if you make beats and arrangements with built-in sounds**, teach music, or want a studio you can open in a browser.\n\n**Choose Helio if you write melodies first** and worry about production later.\n\n**Stay with Ableton Live if you comp vocal takes** or rely on VST instruments on stage. Neither free app opens a Live Set.",
  method:
    "Ableton Live is the reference for its own format, so its Compatibility says Native. Overall leaves it out.\n\nHelio 3.18 has no Live Set reader in its code. On a Mac, selecting an empty Set from Live 9.1.5 returned us to Studio without opening the project. The same command opened a MIDI file we made. openDAW also can’t open Live Sets.\n\nAbleton Live, openDAW and Helio were compared on what each can do, what people say about them, what they cost and how actively they’re developed. We checked features against source code and the makers’ help pages.\n\nA feedback score needs 3 firsthand reports. Bug trackers attract people with problems, so they’re quoted and never scored.",
};
