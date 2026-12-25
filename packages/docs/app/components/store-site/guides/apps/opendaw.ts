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
  edition: "Agent-Native version · openDAW Studio, build 8984bf5",
  choice: "A free music studio that opens in your browser",
  reason:
    "openDAW lets you build beats and full arrangements with its own instruments, for free. It can’t load the VST plug-ins you already own.",
  slides: [],
  verdict: {
    intro:
      "openDAW is a free browser-based music studio with built-in instruments and clip launching across Mac, Windows and Linux. Unlike Ableton Live, it can’t load VST plug-ins, and **the Agent-Native edition blocks microphone and MIDI keyboard input** while keeping its own copy of your projects.",
    good: [
      "**The instruments are free.** Start with a drum pattern and add a bass line using the sounds that come with openDAW.",
      "**The same studio runs on Linux.** If your class uses a mix of Linux, Mac and Windows computers, everyone can work in the browser. On the openDAW website, you can export a bundle to take a project with you.",
      "**The tempo can change with the song.** Use tempo automation to slow down the last few bars.",
    ],
    bad: [
      "**Your plug-ins won’t come along.** openDAW can’t load VSTs. It runs WebCLAP plug-ins, which are made for browsers, so look for a replacement before you move a song that leans on one synth.",
      "**The Agent-Native version can’t record a microphone or a MIDI keyboard.** Use the openDAW website when you want to sing or play something in.",
      "**The website and the Agent-Native version keep separate copies.** The Agent-Native version saves projects in its own profile. Its Mac app can’t save a project bundle (.odb) until we fix saving.",
    ],
  },
  headline: "How does openDAW work next to Ableton Live?",
  body: "Like Ableton Live’s Session View, **openDAW lets you arrange parts as clips and launch groups of clips together**, so you can test competing bass lines against a drum pattern and plan which parts come in at the chorus.",
  result:
    "To send a singer a backing track, export the mix as audio. Keep the openDAW project too, in case the singer wants you to change the key or tempo.",
  snag: "A VST instrument won’t appear in openDAW’s instrument list. Its manual describes a different plug-in format called WebCLAP, made for browsers.",
  comparison: "Features",
  tradeoff:
    "**Recording a singer is where the difference shows.** Ableton’s guide describes how to piece together one vocal from the best lines of several takes. The openDAW manual says the website puts each take on a separate track. The Agent-Native version blocks microphone input altogether.",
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
            { status: "partial", text: "Website only" },
            "Export a bundle on the openDAW website to move between computers; the Agent-Native Mac app can’t save one until we fix saving.",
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
    "**Choose openDAW for beats and arrangements built around its own instruments.** Use the website to record a voice or play a MIDI keyboard. **Keep Ableton Live if you rely on VST plug-ins or assemble a vocal from several takes.**",
  method: [
    [
      "Ableton Live sets the standard for its own files, so we didn’t measure its A for compatibility.",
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
    {
      kind: "story",
      id: "saving",
      heading: "How do I take a song to another computer?",
      blocks: [
        {
          text: [
            "On the openDAW website, export a project bundle (.odb). Keep it alongside the finished mix so you can edit the notes again. The Agent-Native version keeps your projects and imported sounds in its own profile, and its Mac app can’t save a bundle until we fix saving.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "beats",
      heading: "How can I give a drum pattern more bounce?",
      blocks: [
        {
          text: [
            "Try softening every other hi-hat hit. With the Select alternates mod installed, you can select every second hi-hat in the Piano Roll at once and lower their velocities together instead of adjusting each note by hand.",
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
      "The website’s recording guide explains how to choose your input. The Agent-Native version blocks both devices, so use the website if you want to sing or play a part.",
      "Recording in openDAW",
      "https://opendaw.studio/manuals/recording",
    ],
    [
      "Does openDAW work without the internet?",
      "The Agent-Native version runs locally with software instruments and your own audio files. It blocks online samples and cloud services. One person who tried the website without a connection got a blank page.",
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
