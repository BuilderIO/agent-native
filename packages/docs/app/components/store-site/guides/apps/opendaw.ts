import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const opendaw: AppGuide = {
  id: "opendaw",
  name: "openDAW",
  path: "/apps/reviews/opendaw/",
  title:
    "openDAW review: Can a free browser studio replace Ableton Live in 2027?",
  description:
    "openDAW suits beat makers who want a free browser studio. Keep Ableton Live if you build a vocal from several takes or depend on VST plug-ins.",
  edition: "Tested December 2026 · openDAW Studio 0.5.2",
  choice: "A free music studio that opens in your browser",
  reason:
    "openDAW lets you build beats and full arrangements with its own instruments, without paying or signing up. It can’t load the VST plug-ins you already own.",
  window: {
    src: "/store-preview/guides/opendaw/beat-opendaw.webp",
    width: 2176,
    height: 1360,
    alt: "A beat in openDAW with drums, sub bass and keys on the timeline and the drum notes open in the editor below",
  },
  slides: [
    {
      src: "/store-preview/guides/ableton-live/opendaw-main.webp",
      alt: "A beat with drums, bass and keys in openDAW, with the drum notes open in the editor below the timeline",
      caption:
        "A beat in openDAW, with drums, bass and keys on the timeline and the drum notes open below.",
    },
  ],
  verdict: {
    intro:
      "You can build a beat in openDAW without installing a synth. The drums, bass and keys sit on the timeline above the notes you’re editing. **Use the website if you want to play those notes on a MIDI keyboard.** The Store edition blocks hardware input and keeps its own copy of your projects.",
    good: [
      "**You can start with nothing.** openDAW costs nothing and doesn’t ask for an account, and its website doesn’t need installing. The drums, bass and keys for a first beat are already inside.",
      "**The same studio runs on Linux.** If your class uses a mix of Linux, Mac and Windows computers, everyone can work in the browser. You can take a project with you by exporting a bundle.",
      "**You can send a mix in pieces.** Export the drums, bass and keys as separate audio files so the person mixing can turn one part up without touching the others.",
    ],
    bad: [
      "**Your plug-ins won’t come along.** openDAW can’t load VSTs. It runs WebCLAP plug-ins, which are made for browsers, so look for a replacement before you move a song that leans on one synth.",
      "**The Store version can’t record a microphone or a MIDI keyboard.** Use the openDAW website when you want to sing or play something in.",
      "**The website and the Store keep separate copies.** The website keeps songs in your browser. The Store saves them in its own profile. Export a project bundle (.odb) before you change computers or clear browser data.",
    ],
  },
  headline: "Can openDAW replace Ableton Live?",
  body: "**For making beats, start with the drum pattern.** Select a block on the timeline and the notes open underneath. You can soften a hi-hat and hear how it fits with the bass without switching views. Like Live, openDAW also lets you launch groups of clips while the song plays.",
  result:
    "Listen to the join before you repeat a loop. In our browser tests, short WAV clips started where we put them, but one export had about a quarter of a second of silence at the end. Trim any extra silence so the beat comes back in on time.",
  snag: "A VST instrument won’t appear in openDAW’s instrument list. Its manual describes a different plug-in format called WebCLAP, made for browsers.",
  comparison: "Features",
  tradeoff:
    "**Recording a singer is where the difference shows.** Ableton’s guide describes how to piece together one vocal from the best lines of several takes. The openDAW manual says the website puts each take on a separate track. The Store edition blocks microphone input altogether.",
  compatibility: {
    heading: "Can I open my Ableton Live songs in openDAW?",
    body: "**Keep the Live Set and export the parts you need.** For a bass line you want to rewrite, export its clip as MIDI. To keep the sound of the synth, export the track as audio. Give every audio track the same starting point so you can line them up in openDAW. The original devices and scene grid stay in Live.",
    evidence: {
      label: "Exporting audio and MIDI from Ableton Live",
      href: "https://www.ableton.com/en/manual/managing-files-and-sets/",
    },
  },
  takeaway:
    "**Choose openDAW for beats and arrangements built around its own instruments.** Use the website to record a voice or play a MIDI keyboard. **Keep Ableton Live if you rely on VST plug-ins or assemble a vocal from several takes.**",
  original: "ableton-live",
  stories: [
    {
      kind: "images",
      id: "beats",
      heading: "Can you make a full beat in openDAW?",
      body: "**Yes.** We put drums, bass and keys on the timeline. To give the hi-hat a little bounce, select every second hit and lower the bars underneath the notes. The Select alternates mod picks those hits for you. Live users who rely on a particular VST drum kit will need to bring that part over as audio.",
      images: [
        {
          label: "openDAW",
          src: "/store-preview/guides/opendaw/beat-opendaw.webp",
          alt: "Every second hi-hat selected in openDAW’s note editor, with their volume bars shown below",
        },
      ],
      credit: [],
    },
    {
      kind: "images",
      id: "saving",
      heading: "Will openDAW keep my songs safe?",
      body: "**Save a project bundle before you switch computers.** The website stores songs in the browser you used to make them. The Store edition keeps its own projects and imported sounds separately. A bundle (.odb) gives you a copy you can put somewhere else. Keep one alongside the finished mix so you can edit the notes again.",
      images: [
        {
          label: "openDAW",
          src: "/store-preview/guides/opendaw/notes-opendaw.webp",
          alt: "A melody in openDAW’s note editor with one note selected",
          width: 1440,
          height: 960,
        },
      ],
      credit: [],
    },
    {
      kind: "story",
      id: "vst-instruments",
      heading: "Can I keep the sound of a VST synth?",
      blocks: [
        {
          text: [
            "Save two copies of the part in Live. Export audio to keep the sound and MIDI to keep the notes editable. You can give the notes a new instrument in openDAW, but to change the original synth settings you’ll need the Live Set.",
          ],
        },
      ],
    },
  ],
  notes: {
    loops: "Both start and stop groups of clips while the song plays.",
    "midi-keyboard":
      "The openDAW website can record a MIDI keyboard. The Store edition blocks hardware MIDI.",
    warping:
      "Ableton Live calls this warping. openDAW can stretch audio to follow the tempo too.",
    takes:
      "Ableton Live lets you build one performance from the best parts of each take. The openDAW website keeps every take on its own track. The Store version can’t record a microphone or a MIDI keyboard.",
    controller:
      "The openDAW website can link a knob or pad to a control on screen. The Store version can’t.",
    notes:
      "In openDAW, select a block on the timeline to edit its notes below.",
    automation: "openDAW can change the tempo over time too.",
    "mix-export": "Both can also save a separate file for each track.",
    vst: "openDAW runs WebCLAP plug-ins instead, which are made for the browser.",
    linux: "openDAW runs there in a browser.",
    phone:
      "openDAW’s makers say it needs a computer’s screen and doesn’t run on a phone.",
    arpeggios: "Both have a device that plays a held chord one note at a time.",
  },
  studies: {},
  questions: [
    [
      "Is openDAW really free?",
      "Yes. openDAW is free and open source. The website doesn’t require an account to start a song. Ableton Live Intro normally costs $99 and allows up to 16 tracks.",
      "Ableton’s prices",
      "https://www.ableton.com/en/shop/live/",
    ],
    [
      "Can openDAW use my MIDI keyboard or microphone?",
      "The website’s recording guide explains how to choose your input. The Store edition blocks both devices, so use the website if you want to sing or play a part.",
      "Recording in openDAW",
      "https://opendaw.studio/manuals/recording",
    ],
    [
      "Does openDAW work without the internet?",
      "The Store edition runs locally with software instruments and your own audio files. It blocks online samples and cloud services. One person who tried the website without a connection got a blank page.",
      "What the Store version changes",
      "https://github.com/BuilderIO/agent-native/blob/c1660ce0f86150cbca547f63f038046b572691e9/mods/opendaw/SOURCE.md#L7",
    ],
    [
      "Can two people work on one song in openDAW?",
      "Yes, on the openDAW website, in what it calls a live room. The Store version doesn’t have it.",
      "Live rooms in openDAW",
      "https://opendaw.studio/manuals/live-rooms",
    ],
    [
      "Is openDAW good for beginners?",
      "Yes, if you want to learn by making a beat. Start with one drum pattern, add a bass line and change one note at a time. The website’s guides cover the instruments and effects.",
      "openDAW’s guides",
      "https://opendaw.studio/manuals/",
    ],
  ],
  reports: [
    {
      name: "Ableton Live",
      love: "**One group changed how they write songs.** They try ideas in Session View and leave the order of the song until mixdown.",
      miss: "**Stability matters on stage.** One musician reports crashes in almost every session. Another had trouble running Live on Linux.",
      quotes: [
        {
          text: "I love Ableton and use it a ton, but man does it crash almost every session for me",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=35538063",
        },
        {
          text: "I do music production as a hobby and Ableton Live doesn't play nice with Linux",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=45505305",
        },
      ],
    },
    {
      name: "openDAW",
      love: "**One musician singled out the instruments**, especially the way openDAW models physical sounds.",
      miss: "**VST support matters to some musicians.** One said they’d need it to use openDAW.",
      quotes: [
        {
          text: "I don't see anything indicating it supports VST",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=45271311",
        },
        {
          text: "I tried turning off my internet, and neither figma nor openDAW showed anything more than a blank page",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=43015092",
        },
      ],
    },
  ],
};
