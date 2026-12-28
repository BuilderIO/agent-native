import { opendawEditMelody, opendawSaving } from "../clips";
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
  choice:
    "A free Ableton Live alternative for building beats and arranging tracks",
  reason:
    "openDAW lets you build beats and full arrangements with its own instruments, for free. It can’t load the VST plug-ins you already own.",
  slides: [],
  verdict: {
    intro:
      "Open openDAW in a browser and you can have drums, a bass line and keys going without buying a single sound. It gets a harder test **when you want to record a singer or use a synth you already own**.",
    good: [
      "**Built-in instruments are free.** Drums, synths and effects come included with no extra installs or licenses.",
      "**You can use it on almost any computer.** The website opens in a browser, so you and a bandmate can use the same studio on different machines.",
      "**The tempo can change with the song.** Speed up into a chorus or slow down for the ending.",
    ],
    bad: [
      "**Your VST plug-ins won’t load.** openDAW runs browser WebCLAP plug-ins instead, so export those parts from Live as audio or choose new sounds.",
      "**Recording works only on the website.** The edition you install with Get can’t hear a microphone or a MIDI keyboard.",
      "**Big songs can be slow.** Changing or exporting a very dense song on the website took long enough to interrupt your work.",
    ],
  },
  hideOriginalGallery: true,
  headline: "How does openDAW work next to Ableton Live?",
  body: "**If you launch clips in Ableton Live, openDAW will feel familiar.** As in Session View, you start groups of clips together, so you can try two bass lines against the same drums before you choose one for the chorus.",
  result:
    "**When the song is done, you can export the mix as audio.** Note and tempo edits stay inside the openDAW project itself.",
  snag: "**Your VST instruments won’t appear in openDAW.** It uses WebCLAP plug-ins, a newer kind made for browsers.",
  comparison: "Features",
  tradeoff:
    "**Vocal comping is a clear gap.** Ableton Live lets you build one vocal from the best parts of multiple takes, while openDAW puts each take on its own track and leaves the piecing together to you.",
  performance:
    "**Expect pauses once a song gets big.** In a very dense song on openDAW’s website, moving every note to a new key took several seconds and saving the audio took nearly half a minute.\n\nThe chart shows it beside Helio, a free note editor that did each of those jobs in under a second. Smaller songs may feel quicker, but we didn’t time one.\n\nWe timed the website against Ableton Live separately on a Mac with 16 audio tracks. The grade here comes from the Linux test against Helio.",
  compatibility: {
    heading: "Can I open my Ableton Live songs in openDAW?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "**openDAW can’t open Ableton Live Sets (.als).** Move parts over as MIDI for editable notes and aligned audio tracks for finished sounds.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Ableton Live Sets (.als)",
          cells: [
            { status: "missing", text: "Not supported" },
            "openDAW can’t open Live Sets; **original devices and the scene grid stay in Live**.",
          ],
        },
        {
          app: "VST plug-ins",
          cells: [
            { status: "missing", text: "Not supported" },
            "openDAW uses WebCLAP plug-ins instead, which are made for browsers.",
          ],
        },
        {
          app: "Project bundle (.odb)",
          cells: [
            { status: "verified", text: "Reopened on a second Mac" },
            "On the website, all 16 audio tracks played on the second Mac. We didn’t test a transfer between editions.",
          ],
        },
      ],
    },
    body: "For a bass line you want to rewrite, **export its clip from Live as MIDI**. To keep a synth’s sound, export the track as audio and give every audio track the same starting point so they line up in openDAW.",
    evidence: {
      label: "Exporting audio and MIDI from Ableton Live",
      href: "https://www.ableton.com/en/manual/managing-files-and-sets/",
    },
  },
  takeaway:
    "**Choose openDAW for beats and arrangements built around its own instruments**, especially if you’re starting out and don’t own plug-ins.\n\nMost people should use the openDAW website. The edition you install with Get needs developer tools and can’t record a microphone or MIDI keyboard.\n\n**Keep Ableton Live if you rely on VST plug-ins or assemble a vocal from several takes.**",
  method: [
    [
      "Ableton Live is the reference for its own format, so its Compatibility says Native. Overall leaves it out.",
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
        {
          text: [
            "**Yes. Drums, synths and effects come with openDAW.** Here drums, sub bass and keys sit on the timeline, with the drum notes open in the editor below.",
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
      heading: "Can I fix a wrong note without recording another take?",
      blocks: [
        {
          text: [
            "**In the note editor, you can change one note’s pitch, timing or loudness.** The rest of the melody stays in place.",
          ],
        },
        {
          text: [
            "A recorded vocal or guitar part is a single piece of audio. You can trim it or move it, but you can’t edit individual notes this way.",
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
      clip: opendawEditMelody,
      credit: ["openDAW Studio (AGPL-3.0-or-later)"],
    },
    {
      kind: "story",
      id: "saving",
      heading: "How do I take a song to another computer?",
      blocks: [
        {
          text: [
            "**Save it as a project bundle (.odb).** The notes stay editable, and you can do it on the website or in the edition you install with Get.",
          ],
        },
        {
          text: [
            "On a second Mac, we opened the bundle in a fresh browser profile on the openDAW website. **All 16 audio tracks played, and the stereo WAV export matched the first Mac’s file byte for byte.**",
          ],
        },
        {
          text: [
            "The website and the edition you install with Get keep separate libraries. We haven’t tried moving a bundle between them.",
          ],
        },
      ],
      clip: opendawSaving,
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
  ],
  notes: {
    "cut-clips": "Both let you split, trim and move audio on the timeline.",
    loops: "Both start and stop groups of clips while the song plays.",
    "midi-keyboard": "openDAW can record a MIDI keyboard only on its website.",
    warping:
      "Ableton Live calls this warping. openDAW can stretch audio to follow the tempo too.",
    takes:
      "Ableton Live lets you build one performance from the best parts of each take. openDAW keeps every take on its own track, and records only on its website.",
    controller:
      "openDAW can link a knob or pad to a control on screen only on its website.",
    notes: "In openDAW you can enter a part one note at a time.",
    automation: "openDAW can change the tempo over time too.",
    "mix-export": "Both can save a finished mix as audio.",
    vst: "openDAW runs WebCLAP plug-ins instead, which are made for the browser.",
    linux: "openDAW runs there in a browser.",
    phone: "openDAW needs a computer’s screen and doesn’t run on a phone.",
    arpeggios: "Both have a device that plays a held chord one note at a time.",
  },
  studies: {},
  questions: [
    [
      "Is openDAW really free?",
      "**Yes.** openDAW is free and open source. Ableton Live Intro normally costs $99 and allows up to 16 tracks.",
      "Ableton’s prices",
      "https://www.ableton.com/en/shop/live/",
    ],
    [
      "Can openDAW use my MIDI keyboard or microphone?",
      "**Only on the openDAW website**, which can use both. The edition you install with Get blocks them.",
      "Recording in openDAW",
      "https://opendaw.studio/manuals/recording",
    ],
    [
      "Does openDAW work without the internet?",
      "**Yes, in the edition you install with Get.** It runs on your computer, with openDAW’s instruments and your own audio files, but leaves out online samples and cloud services.\n\nOne person who tried the website without a connection got a blank page.",
      "What the Agent-Native version changes",
      "https://github.com/BuilderIO/agent-native/blob/c1660ce0f86150cbca547f63f038046b572691e9/mods/opendaw/SOURCE.md#L7",
    ],
    [
      "Can two people work on one song in openDAW?",
      "**Yes, on the openDAW website**, in what it calls a live room. The edition you install with Get doesn’t have it.",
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
      love: "**One group changed how they write songs.** They try ideas in Session View and leave the order of the song until mixdown. Another musician enjoys its simplicity.",
      miss: "**Stability matters on stage.** One musician reports crashes in almost every session. Another had trouble running Live on Linux.",
      quotes: [
        {
          text: "I love Ableton and use it a ton, but man does it crash almost every session for me",
          emphasis: "man does it crash almost every session",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=35538063",
        },
        {
          text: "I do music production as a hobby and Ableton Live doesn't play nice with Linux",
          emphasis: "doesn't play nice with Linux",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=45505305",
        },
        {
          text: "I recently bought an Akai MPK Mini IV and that's how I got into Ableton, which I really enjoy for its simplicity.",
          emphasis: "really enjoy for its simplicity",
          source: "HomeRecording, 2026",
          href: "https://homerecording.com/bbs/threads/studio-instruments-collection-and-ableton.431439/#post-4988249",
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
          emphasis: "I don't see anything indicating it supports VST",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=45271311",
        },
        {
          text: "I tried turning off my internet, and neither figma nor openDAW showed anything more than a blank page",
          emphasis: "neither figma nor openDAW showed anything",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=43015092",
        },
      ],
    },
  ],
};
