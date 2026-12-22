import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const helio: AppGuide = {
  id: "helio",
  name: "Helio",
  path: "/apps/reviews/helio/",
  title: "Helio review: A free, calm place to write music in 2027",
  description:
    "Helio is a free app for writing melodies and chords. See how it compares with Ableton Live, where people run into trouble, and who will enjoy it.",
  edition: "Tested December 2026 · Helio 3.18 for Mac",
  choice: "A free, quiet app for writing melodies and chords",
  reason:
    "Helio keeps the notes in front of you and most other things out of sight. It’s for writing a piece, not for recording or finishing one.",
  window: {
    src: "/store-preview/guides/helio/main-helio.webp",
    width: 2560,
    height: 1600,
    alt: "Helio’s example tune, with four colored parts on one large note grid and the scale named above each section",
  },
  slides: [
    {
      src: "/store-preview/guides/ableton-live/helio-main.webp",
      alt: "Four parts in different colors in Helio’s note editor, with A Dorian and A Ionian named along the top",
      caption:
        "Helio with the short tune it comes with. The scale is named along the top, and the rows behind the notes change when A Dorian becomes A Ionian.",
    },
  ],
  verdict: {
    intro:
      "Helio is closer to a composer’s notebook than a studio. Every part of the piece shares one grid, each in its own color, with the scale you’ve chosen lit up behind the notes. You write in Helio, then record and mix somewhere else.",
    good: [
      "**It helps you stay in key.** Name a scale and its rows turn lighter, so a wrong note stands out before you hear it. Helio’s chord menu also starts with chords that fit.",
      "**It goes where you go.** Helio runs on Windows, Mac, Linux, iPhone, iPad and Android, while Ableton Live is for Windows and Mac only. You move the project file between them yourself.",
      "**You can change your mind.** Helio keeps saved versions inside the project, so you can try a bolder ending and still go back to yesterday’s.",
    ],
    bad: [
      "**It has no place for recordings.** Helio works only with notes, so a voice, a guitar or a drum loop has to wait until you move to another app.",
      "**It’s short on sounds.** You start with a plain tone and a player for SoundFonts you download yourself. For other sounds, use your own plug-ins.",
      "**Plug-ins can be trouble.** Some people report Helio getting stuck while it looks for plug-ins, or the Vital synth crashing it. Try yours before you build a song on it.",
    ],
  },
  headline: "Can Helio replace Ableton Live?",
  body: "**For writing, yes. For recording, performing or mixing, no.** Helio is mostly one big grid of notes. Every part of the piece sits on it together, each in its own color, so you can see how the melody moves against the bass. Tools stay small at the edges and most of them have a keyboard shortcut. If Ableton Live’s panels pull your attention away from the tune, this is a relief.",
  result:
    "**Notes come out of Helio the way you wrote them.** A melody we opened as MIDI, changed and exported again kept every pitch, start and length. Helio made each note one step quieter out of 127, which you’re unlikely to hear.",
  snag: "**Helio has very few sounds of its own.** You start with a plain tone and a player for SoundFonts, which are free instrument sets you download yourself. It can use your VST plug-ins, but test your favorite one before you plan a song around it: reports of the search getting stuck and of the Vital synth crashing Helio are still open. Instruments are set up once for the whole app rather than saved in each song, so you may need to choose them again on another computer.",
  comparison: "Features",
  tradeoff:
    "Helio does less than Ableton Live on purpose. **It can’t record a voice or a guitar, and it doesn’t launch loops.** What you get instead is a deep set of writing tools: dozens of scales, a chord menu that fits your key, and a history of saved versions, so you can try a different ending and go back. Both programs can use unusual tunings.",
  compatibility: {
    heading: "Can I open my Ableton Live songs in Helio?",
    body: "**No, but you can bring the notes.** Export the melodies and chords you want to work on from Ableton Live as MIDI, then choose Open a project in Helio and pick the file. Each file becomes its own Helio project, so put every part you need in one. The sounds, effects and recordings stay in Live. You can go the other way as well: write in Helio, export MIDI, and finish the song in Ableton Live with your own instruments. We haven’t tried either trip with Ableton Live itself, so check a short piece first.",
    evidence: {
      label: "How notes held up in Helio",
      href: "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/media/README.md#editing-a-midi-note-in-opendaw-and-helio",
    },
  },
  takeaway:
    "**Choose Helio if you think in melodies and chords and want somewhere quiet to work them out**, if you use Linux, or if you’re curious about scales you’ve never played in. It’s free, so it costs nothing to use it beside Ableton Live. **Stay with Ableton Live for anything you have to record, perform or mix.** If you want beats and built-in sounds without paying, openDAW is the better free choice.",
  original: "ableton-live",
  stories: [
    {
      kind: "images",
      id: "scales",
      heading: "Can Helio help me write in a scale I don’t know?",
      body: "**Yes, and it’s the best reason to try it.** Name a scale at any point in the piece and the rows for its notes turn lighter. Stay on the light rows and you’re in key. The scale can change halfway through, as it does in Helio’s own example here, where Dorian gives way to a major scale. The Custom scale mod for the Store version of Helio adds another blues scale, one you can edit. Helio can move your notes to fit when you change a scale, so listen again afterwards. Ableton Live highlights scales too, so this is a reason to enjoy Helio, not a reason to leave Live.",
      images: [
        {
          label: "Helio, its example tune",
          src: "/store-preview/guides/helio/main-helio.webp",
          alt: "A Dorian section followed by an A Ionian section in Helio, with different rows highlighted in each",
        },
        {
          label: "Helio with the Custom scale mod",
          src: "/store-preview/guides/helio/scale-helio.webp",
          alt: "Helio’s example with its first section changed to a scale called Studio Blues, so some of the notes have moved",
        },
      ],
      credit: ["The tune is the example that comes with Helio."],
    },
    {
      kind: "images",
      id: "arpeggios",
      heading: "Can Helio turn chords into arpeggios?",
      body: "**Yes, with the Arpeggio patterns mod from our Store.** Helio has the tool but comes without any patterns to use in it. The mod adds five. Select a chord of three or more notes, open Arpeggiate and pick one. Press A to hear the patterns before you choose, and Undo to get your chord back. Helio can also apply a pattern in a way that leaves the chord itself editable. Ableton Live has an arpeggiator built in.",
      images: [
        {
          label: "Helio with the Arpeggio patterns mod",
          src: "/store-preview/guides/helio/arpeggio-helio.webp",
          alt: "Five arpeggio patterns in a Helio menu, from Alberti to Up and down, beside the notes one of them made",
        },
      ],
      credit: ["The tune is the example that comes with Helio."],
    },
    {
      kind: "images",
      id: "saving",
      heading: "Does Helio keep my work when I close it?",
      body: "**Yes. A melody we’d edited came back with every note in place after we quit and reopened Helio.** For bigger changes, save a version first. Helio keeps a list of them inside the project, so you can go back to yesterday’s idea without a folder full of copies. Keep one copy of the project somewhere else as well, and a note of which instruments it uses, because those settings aren’t saved in it.",
      images: [
        {
          label: "Helio, before we closed it",
          src: "/store-preview/guides/helio/notes-helio.webp",
          alt: "A sixteen-note melody in Helio with the highest note raised and selected",
        },
      ],
      credit: [],
    },
  ],
  notes: {
    loops: "Helio can repeat a stretch of the piece while you work on it.",
    microphone: "Helio works with notes, not recordings.",
    "midi-keyboard": "Press F12 to record in Helio.",
    warping:
      "Ableton Live calls this warping. Helio has no recordings to stretch.",
    takes:
      "Ableton Live lets you build one performance from the best parts of each take.",
    controller: "",
    notes: "",
    automation: "Draw the curve by hand in Helio.",
    "mix-export": "Helio saves WAV, FLAC and OGG.",
    vst: "On a computer, not a phone. Reports of a stuck search and of the Vital synth crashing Helio are still open.",
    linux: "",
    phone:
      "Helio has iPhone, iPad and Android versions. The one in our Store is for Mac.",
    arpeggios:
      "The Arpeggio patterns mod for Helio adds five patterns to a tool that comes empty.",
  },
  studies: {},
  questions: [
    [
      "Is Helio really free?",
      "Yes. Helio is free and open source, with no account and nothing to unlock. Ableton Live is a one-time purchase that starts at $99 for Intro, or $79 while Ableton’s sale lasts. The fuller editions cost several times that.",
      "Ableton’s prices",
      "https://www.ableton.com/en/shop/live/",
    ],
    [
      "Can Helio use my VST plug-ins?",
      "On a computer, yes. Add them on the page Helio calls the Orchestra Pit. If the search gets stuck, point Helio at a folder with only the plug-ins you want. People have reported trouble with Vital in particular.",
      "Plug-in reports for Helio",
      "https://github.com/helio-fm/helio-sequencer/issues/352",
    ],
    [
      "Can Helio export a finished song?",
      "Yes, as WAV, FLAC or OGG, and as MIDI if you’ll finish it elsewhere. We haven’t exported sound from Helio ourselves, so listen to the whole file before you share it.",
      "Helio’s export menu, in its code",
      "https://github.com/helio-fm/helio-sequencer/blob/3.18/Source/UI/Menus/ProjectMenu.cpp#L272-L282",
    ],
    [
      "Can I write music on my phone with Helio?",
      "Yes, on iPhone, iPad and Android. Fans like it for catching an idea away from the desk. It no longer syncs projects between devices by itself, so you move the file across and pick its instruments again.",
      "Helio’s downloads",
      "https://helio.fm",
    ],
    [
      "Does Helio work with a MIDI keyboard?",
      "Yes. Choose the keyboard in the audio settings and press F12 to record what you play. Helio can also send notes out to another synth, though setting that up has puzzled some people.",
      "Helio’s guide",
      "https://docs.helio.fm",
    ],
  ],
  reports: [
    {
      name: "Ableton Live",
      love: "**People love how fast an idea turns into music in Ableton Live.** Several who came from other programs say it simply feels better to work in.",
      miss: "**They miss being able to trust it in a big project.** Crashes come up again and again, along with note and audio editing that feels dated.",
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
          text: "Ableton Live most certainly is not perfect. It has a terrible piano roll",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=36028234",
        },
      ],
    },
    {
      name: "Helio",
      love: "**People love how Helio looks and how little it gets in the way.** One composer who was about to go back to paper for some peace wrote to its maker to say Helio is now their most opened music app.",
      miss: "**They miss clearer controls, and plug-ins that just work.** We’ve found too few reports to grade it yet.",
      quotes: [
        {
          text: "I really liked the UI of this app. It feels very smooth and looks amazing",
          source: "Hacker News, 2021",
          href: "https://news.ycombinator.com/item?id=28384515",
        },
        {
          text: "I'm trying to get Vital to work with Helio, but this seems to crash the application when I try to run the VST version of the plugin from the app",
          source: "GitHub, 2025",
          href: "https://github.com/helio-fm/helio-sequencer/issues/352",
        },
      ],
    },
  ],
};
