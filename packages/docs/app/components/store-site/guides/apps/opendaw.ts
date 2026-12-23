import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const opendaw: AppGuide = {
  id: "opendaw",
  name: "openDAW",
  path: "/apps/reviews/opendaw/",
  title:
    "openDAW review: Can a free browser studio replace Ableton Live in 2027?",
  description:
    "openDAW suits people starting out, teaching or sketching ideas on any computer. Keep Ableton Live if you play live, record a band or rely on plug-ins.",
  edition: "Tested December 2026 · openDAW 0.5.2",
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
      "openDAW is a music studio in a browser tab. The song runs across the top, the notes you’re working on sit below, and it brings its own drums, synths and effects. You can use it on its website or get it from our Store, and that choice decides whether you can plug in a microphone or a MIDI keyboard.",
    good: [
      "**You can start with nothing.** openDAW costs nothing and doesn’t ask for an account, and its website doesn’t need installing. The drums, bass and keys for a first beat are already inside.",
      "**It runs where Ableton Live doesn’t.** openDAW works in a browser, Linux included, so a class or a band can open the same studio on the computers they already have.",
      "**You can take your music with you.** openDAW exports the finished mix, a separate file for each track, or the notes as MIDI, so you can carry on in another program.",
    ],
    bad: [
      "**Your plug-ins won’t come along.** openDAW can’t load VSTs. It runs WebCLAP plug-ins, which are made for browsers, so look for a replacement before you move a song that leans on one synth.",
      "**The Store version can’t record a microphone or a MIDI keyboard.** Use the openDAW website when you want to sing or play something in.",
      "**You have to look after your own backups.** On the website, songs are kept in the browser’s storage, and clearing your browsing data can take them with it. Export a project bundle often.",
    ],
  },
  headline: "Can openDAW replace Ableton Live?",
  body: "**For making beats and learning how a song fits together, it can.** Tracks and blocks of music run across the top, and the notes inside a block open right below, so you can hear a change without losing your place. You can also start and stop groups of clips while the song plays, as you would in Ableton Live. **There are two versions.** The openDAW website needs no install and can record a microphone or a MIDI keyboard. The one in our Store opens like any other app, but it can’t record from either one.",
  result:
    "**Audio keeps its place and its volume when you export it.** Expect up to about a quarter of a second of silence at the end, though. Trim that off if you’re making a loop, or you’ll hear a gap each time it repeats. We checked this with short test clips, so listen through a full song before you share it.",
  snag: "**openDAW works best with the sounds it comes with.** It can’t load VST plug-ins, so any instruments and effects you’ve bought for Ableton Live stay behind. What it does run is WebCLAP, a kind of plug-in made for browsers. The website has a list of them to pick from. In the Store version you have to bring in the files yourself.",
  comparison: "Features",
  tradeoff:
    "openDAW is stronger on writing and arranging than on recording and performing. **Two things are yours for free that Ableton Live doesn’t offer at any price: it runs in a browser, and it runs on Linux.** Like Ableton Live, it can save every track as its own file, which is how you’d hand a song to someone who mixes in another program. It can also save a DAWproject file, which carries the arrangement and the mixer to other music programs that open that format.",
  compatibility: {
    heading: "Can I open my Ableton Live songs in openDAW?",
    body: "**No. Bring the sound and the notes, not the project.** In Ableton Live, export each track as audio from the same starting point, and export any melody you still want to change as MIDI. A MIDI file we opened in openDAW kept every note where it belonged, though that file didn’t come from Ableton Live. Your instruments, effects and clip grid won’t come across. Going the other way, openDAW’s MIDI files leave out the tempo and time signature, so set those by hand in the next program.",
    evidence: {
      label: "How notes held up between openDAW and another editor",
      href: "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/media/README.md#editing-a-midi-note-in-opendaw-and-helio",
    },
  },
  takeaway:
    "**Choose openDAW if you’re starting out, teaching, or sketching ideas on whatever computer is in front of you.** Finish one song in it and export every track, so nothing you make is stuck there. **Stay with Ableton Live if you play live, record a band, or rely on plug-ins.** Those are the jobs it’s built for, and openDAW is still early software. If you mostly write melodies and want your plug-ins, look at Helio too.",
  original: "ableton-live",
  stories: [
    {
      kind: "images",
      id: "beats",
      heading: "Can you make a full beat in openDAW?",
      body: "**Yes. Drums, bass and keys all come with openDAW**, so you can start with an empty project and no downloads. Click a block to see its notes, then drag them, stretch them or set how hard each one hits with the bars along the bottom. Here every second hi-hat is selected so they can be made softer together. Our Select alternates mod picks them for you. In Ableton Live you’d have more sounds to choose from, and you could add your own plug-ins.",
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
      body: "**Your songs are saved on your own computer, but keep a second copy.** A melody we’d edited opened again with every note where we’d left it. On the openDAW website, songs live inside your browser’s storage, and they don’t follow you to another browser or computer. **Export a project bundle when you finish for the day.** The website can back up to Google Drive or Dropbox as well.",
      images: [
        {
          label: "openDAW",
          src: "/store-preview/guides/opendaw/notes-opendaw.webp",
          alt: "A saved melody reopened in openDAW, with the note we edited still selected",
          width: 1440,
          height: 960,
        },
      ],
      credit: [],
    },
  ],
  notes: {
    loops: "Both start and stop groups of clips while the song plays.",
    "midi-keyboard":
      "The openDAW website can, and it remembers what you just played even if you forgot to press record. The Store version can’t.",
    warping:
      "Ableton Live calls this warping. openDAW can stretch audio to follow the tempo too.",
    takes:
      "Ableton Live lets you build one performance from the best parts of each take. The openDAW website keeps every take on its own track. The Store version can’t record a microphone or a MIDI keyboard.",
    controller:
      "The openDAW website can link a knob or pad to a control on screen. The Store version can’t.",
    notes: "",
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
      "Yes. openDAW is free and open source, and you don’t need an account. Ableton Live is a one-time purchase that starts at $99 for Intro, which is limited to 16 tracks. It’s $79 while Ableton’s sale lasts. The fuller editions cost several times that.",
      "Ableton’s prices",
      "https://www.ableton.com/en/shop/live/",
    ],
    [
      "Can openDAW use my MIDI keyboard or microphone?",
      "On the openDAW website, yes. Let the browser use the device, then pick it in the track’s menu. Wear wired headphones, because Bluetooth ones add a delay you’ll hear. The Store version of openDAW can’t use either.",
      "Recording in openDAW",
      "https://opendaw.studio/manuals/recording",
    ],
    [
      "Does openDAW work without the internet?",
      "The website needs a connection to open, and one person got a blank page without it. The Store version runs from your own computer, but it leaves out cloud backup, the online sample library and the plug-in list.",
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
      "Yes, if you like to learn by trying. It’s free, its website needs no install, and its own guides explain each part. A class can use it on almost any computer. Expect a full music studio, though, not a toy with a few buttons.",
      "openDAW’s guides",
      "https://opendaw.studio/manuals/",
    ],
  ],
  reports: [
    {
      name: "Ableton Live",
      love: "**People love how fast an idea turns into music in Ableton Live.** Several who came from other programs say it simply feels better to work in.",
      miss: "**People disagree about how reliable Ableton Live is.** Some report frequent crashes, while others go years without one. Some also want a Linux version.",
      quotes: [
        {
          text: "I switched from FL to Ableton a few months ago. workflow feels so much better imo",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/divinity808.bsky.social/post/3md4ud3fc6s23",
        },
        {
          text: "I have not seen any ableton crash for years, while using it almost daily",
          source: "Bluesky, 2025",
          href: "https://bsky.app/profile/enefkei.bsky.social/post/3maqfgbn5q225",
        },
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
      love: "**The surprise is that it runs in a browser at all.**",
      miss: "**They miss their plug-ins, and a way in without the internet.**",
      quotes: [
        {
          text: "Only played around for 10 minutes, but OMG!! It's so good! How is this possible in a browser?!",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/mikebrondbjerg.bsky.social/post/3mgrj75ikbk2f",
        },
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
