import { abletonLivePerformance } from "../ableton-live-performance";
import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const opendaw: AppGuide = {
  id: "opendaw",
  name: "openDAW",
  path: "/apps/reviews/opendaw/",
  opensWithClip: true,
  title:
    "openDAW review: Can a free browser studio replace Ableton Live in 2027?",
  description:
    "openDAW is a free browser music studio with built-in instruments and clip launching, without VST plug-in support or multi-take vocal comping.",
  edition: "Agent-Native version · openDAW Studio, build 8984bf5",
  choice: "A free music studio that opens in your browser",
  reason:
    "openDAW lets you build beats and full arrangements with its own instruments, for free. It can’t load the VST plug-ins you already own.",
  slides: [],
  verdict: {
    intro:
      "openDAW is a free browser-based music studio with built-in instruments and clip launching across Mac, Windows and Linux. Unlike Ableton Live, it can’t load VST plug-ins, and **the Agent-Native edition blocks microphone and MIDI keyboard input** while keeping its own copy of your projects.",
    good: [
      "**Built-in instruments are free.** Drums, synths and effects come included with no extra installs or licenses.",
      "**Runs across Mac, Windows and Linux in the browser.** Everyone can use the same studio regardless of OS, and the website exports portable project bundles (.odb).",
      "**Supports tempo automation.** Arrangements can shift tempo over time rather than staying locked to one BPM.",
    ],
    bad: [
      "**Your VST plug-ins won’t load.** openDAW runs browser WebCLAP plug-ins instead, so songs built around VST synths need audio bounces or replacements.",
      "**The Agent-Native version blocks hardware input.** Microphone and MIDI keyboard recording work only on the openDAW website.",
      "**The website and the Agent-Native version keep separate copies.** Save a project bundle (.odb) to keep a copy of your own.",
    ],
  },
  headline: "How does openDAW work next to Ableton Live?",
  body: "**If you launch clips in Ableton Live, openDAW will feel familiar.** As in Session View, you arrange parts as clips and start groups of them together, so you can test competing bass lines against a drum pattern and plan which parts come in at the chorus.",
  result:
    "Finished mixes export as audio, while keeping the openDAW project preserves editable notes, key and tempo.",
  snag: "VST instruments don’t appear in openDAW; it uses browser WebCLAP plug-ins instead.",
  comparison: "Features",
  tradeoff:
    "**Vocal comping is a clear gap.** Ableton Live lets you build one vocal from the best parts of multiple takes, while the openDAW website puts each take on a separate track and the Agent-Native version blocks microphone input altogether.",
  performance: abletonLivePerformance.summary,
  compatibility: {
    heading: "Can I open my Ableton Live songs in openDAW?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Keep your Ableton Live Set and move parts over as MIDI and aligned audio tracks.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Ableton Live Sets (.als)",
          cells: [
            { status: "missing", text: "Not supported" },
            "openDAW can’t open Live Sets; original devices and the scene grid stay in Live.",
          ],
        },
        {
          app: "VST plug-ins",
          cells: [
            { status: "missing", text: "Not supported" },
            "openDAW’s manual describes WebCLAP plug-ins instead, which are made for browsers.",
          ],
        },
        {
          app: "Project bundle (.odb)",
          cells: [
            { status: "partial", text: "Can be saved" },
            "The openDAW website and the Agent-Native Mac app can both save one. We haven’t checked whether it opens with its sounds on another Mac.",
          ],
        },
      ],
    },
    body: "For a bass line you want to rewrite, export its clip from Live as MIDI. To keep a synth’s sound, export the track as audio and give every audio track the same starting point so they line up in openDAW.",
    evidence: {
      label: "Exporting audio and MIDI from Ableton Live",
      href: "https://www.ableton.com/en/manual/managing-files-and-sets/",
    },
  },
  takeaway:
    "**Choose openDAW for beats and arrangements built around its own instruments.** Use the website to record a voice or play a MIDI keyboard.\n\n**Keep Ableton Live if you rely on VST plug-ins or assemble a vocal from several takes.**",
  method: [
    [
      "Ableton Live is the reference for its own format, so we didn’t test it separately. It counts as full marks in Overall.",
    ],
  ],
  credits: [
    {
      text: "Ableton and Live are trademarks of Ableton AG, which has no connection to this guide.",
    },
  ],
  original: "ableton-live",
  stories: [
    {
      kind: "story",
      id: "beats",
      heading: "Can I make a beat without buying sounds?",
      blocks: [
        { text: ["**Yes. Drums, synths and effects come with openDAW.**"] },
        {
          text: [
            "Here drums, sub bass and keys sit on the timeline, with the drum notes open in the editor below.",
          ],
        },
        {
          text: [
            "**Stay with Ableton Live if your beats rely on a VST synth you already own.** openDAW can’t load it.",
          ],
        },
        {
          images: [
            {
              label: "openDAW",
              src: "/store-preview/guides/opendaw/beat-opendaw.webp",
              alt: "A beat in openDAW with drums, sub bass and keys on the timeline, and the drum notes open below with every second hi-hat selected",
              width: 2176,
              height: 1360,
            },
          ],
        },
      ],
      credit: ["openDAW Studio (AGPL-3.0-or-later)"],
    },
    {
      kind: "story",
      id: "edit-a-melody",
      heading: "How easy is it to edit a melody?",
      blocks: [
        {
          text: [
            "**You can fix a wrong note without playing the whole part again.** Each note’s pitch, timing and loudness can change on its own.",
          ],
        },
        {
          text: [
            "That only works for parts made of notes. A recorded voice or guitar is audio, so you can trim or move it but not change its notes.",
          ],
        },
        {
          text: [
            "If you build vocals from the best parts of several takes, Ableton Live is the better choice because it can combine them into one.",
          ],
        },
        {
          images: [
            {
              label: "openDAW",
              src: "/store-preview/guides/opendaw/notes-opendaw.webp",
              alt: "A melody open in openDAW’s note editor with one note selected",
              width: 1440,
              height: 960,
            },
          ],
        },
      ],
      credit: ["openDAW Studio (AGPL-3.0-or-later)"],
    },
    {
      kind: "story",
      id: "vst-instruments",
      heading: "What can I bring over from Ableton Live?",
      blocks: [
        {
          text: [
            "**You can bring your sound and notes, but not the Live project itself.** The Import menu lists audio files, zipped stems and DAWproject files, among others, with no entry for Ableton Live projects.",
          ],
        },
        {
          text: [
            "To keep a synth’s sound, export each track from Live as audio, all from the same starting point.",
          ],
        },
        {
          text: [
            "For parts you want to rewrite, export MIDI too, and add it from a track’s own menu in openDAW. To change the original synth patch, go back to the Live Set.",
          ],
        },
        {
          images: [
            {
              label: "openDAW",
              src: "/store-preview/guides/opendaw/menu-import.webp",
              alt: "openDAW’s Import menu open, listing Audio Files, Stems (Zip), Neural Demux, Soundfont Files, Preset Bundle and DAWproject",
              width: 2000,
              height: 1250,
            },
          ],
        },
      ],
      credit: ["openDAW Studio (AGPL-3.0-or-later)"],
    },
    {
      kind: "story",
      id: "saving",
      heading: "How do I take a song to another computer?",
      blocks: [
        {
          text: [
            "**Save it as a project bundle (.odb).** The openDAW website and the Agent-Native Mac app can both do that, and the notes stay editable.",
          ],
        },
        {
          text: [
            "The Agent-Native version otherwise keeps projects and imported sounds in its own profile.",
          ],
        },
        {
          text: [
            "We haven’t checked whether a bundle opens with its sounds on another Mac, so save a finished audio mix too.",
          ],
        },
      ],
    },
  ],
  notes: {
    loops: "Both start and stop groups of clips while the song plays.",
    "midi-keyboard":
      "The openDAW website can record a MIDI keyboard. The Agent-Native version blocks hardware MIDI.",
    warping:
      "Ableton Live calls this warping. openDAW can stretch audio to follow the tempo too.",
    takes:
      "Ableton Live lets you build one performance from the best parts of each take. The openDAW website keeps every take on its own track. The Agent-Native version can’t record a microphone or a MIDI keyboard.",
    controller:
      "The openDAW website can link a knob or pad to a control on screen. The Agent-Native version can’t.",
    notes: "In openDAW you can enter a part one note at a time.",
    automation: "openDAW can change the tempo over time too.",
    "mix-export": "Both can save a finished mix as audio.",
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
      "Yes. openDAW is free and open source. Ableton Live Intro normally costs $99 and allows up to 16 tracks.",
      "Ableton’s prices",
      "https://www.ableton.com/en/shop/live/",
    ],
    [
      "Can openDAW use my MIDI keyboard or microphone?",
      "**Only on the openDAW website**, which supports audio and MIDI inputs. The Agent-Native version blocks both devices.",
      "Recording in openDAW",
      "https://opendaw.studio/manuals/recording",
    ],
    [
      "Does openDAW work without the internet?",
      "The Agent-Native version runs locally with software instruments and your own audio files. It blocks online samples and cloud services.\n\nOne person who tried the website without a connection got a blank page.",
      "What the Agent-Native version changes",
      "https://github.com/BuilderIO/agent-native/blob/c1660ce0f86150cbca547f63f038046b572691e9/mods/opendaw/SOURCE.md#L7",
    ],
    [
      "Can two people work on one song in openDAW?",
      "Yes, on the openDAW website, in what it calls a live room. The Agent-Native version doesn’t have it.",
      "Live rooms in openDAW",
      "https://opendaw.studio/manuals/live-rooms",
    ],
    [
      "Is openDAW good for beginners?",
      "**Yes, for beat-making without setup.** Built-in instruments, effects and step-by-step manuals let you start in a browser without installing plug-ins.",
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
