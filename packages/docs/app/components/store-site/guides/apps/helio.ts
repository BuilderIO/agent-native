import { abletonLivePerformance } from "../ableton-live-performance";
import { helioScales } from "../clips";
import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const helio: AppGuide = {
  id: "helio",
  name: "Helio",
  path: "/apps/reviews/helio/",
  title: "Helio review: A free, calm place to write music in 2027",
  description:
    "Helio is a free app for writing melodies and chords on one shared note grid. Recording voices or guitar and mixing happen in another app.",
  edition: "Tested December 2026 · Helio 3.18 for Mac",
  choice: "A free MIDI sequencer for writing melodies and chords",
  reason:
    "Helio puts the melody and bass on the same grid, with the notes of your scale lit up. Vocals and guitar recordings happen elsewhere.",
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
    },
  ],
  verdict: {
    intro:
      "Name a scale in Helio and its notes light up across one big grid, so you can work out a melody and hear where it’s going. It does much less than Ableton Live. **Would that help you finish the tune, or leave you stuck halfway through the song?**",
    good: [
      "**It helps you stay in key.** Name a scale and its rows turn lighter, so a wrong note stands out before you hear it. Helio’s chord menu also starts with chords that fit.",
      "**You can sketch on a phone.** Helio has mobile and desktop editions. If you start a tune on your phone, you’ll need to move the file to your computer yourself.",
      "**You can change your mind.** Helio keeps saved versions inside the project, so you can try a bolder ending and still go back to yesterday’s.",
    ],
    bad: [
      "**You’ll need a separate recorder.** Helio takes notes from a MIDI keyboard, but you can’t record a voice or guitar alongside them.",
      "**There are no preset arpeggios.** Helio’s Arpeggiate menu starts empty. You can make a pattern from a selection or add five with the mod from Apps & Mods.",
      "**Some VST instruments can crash Helio.** One musician reported crashes when loading the VST version of the Vital synth.",
    ],
  },
  hideOriginalGallery: true,
  headline: "How different is Helio from Ableton Live?",
  body: "**Expect a different way of working.** Every part shares one large note grid, each in its own color, so you can see how a melody moves against the bass.\n\nUse another app to record audio, mix tracks or launch clips on stage.",
  result:
    "**You can write the tune here and finish it in another app.** Exported MIDI notes can keep their pitches and timing, though ours came out slightly softer.\n\nWe haven’t opened a Helio MIDI file in another app yet.",
  snag: "**The same note can have different names in two editors.** Helio labels MIDI note 72 as C5, which can sit an octave off from another editor’s octave numbering.",
  comparison: "Features",
  tradeoff:
    "**Helio can repeat a passage while you work on it.** Live lets you launch different groups of clips as you play.\n\nIf you’re trying a new ending at your desk, Helio’s version history lets you keep the old one too.",
  performance: abletonLivePerformance.summary,
  compatibility: {
    heading: "Can I open my Ableton Live songs in Helio?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Move notes as MIDI, and keep the Live Set for everything recorded.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Live melody exported as MIDI, into Helio",
          cells: [
            { status: "verified", text: "All 8 notes came through" },
            "Export the clip from Live as MIDI. We did that in Live 12 with a short 8-note melody, and Helio 3.18 showed all 8 notes with the same pitches and order. We checked notes only.",
          ],
        },
        {
          app: "Ableton Live Set (.als)",
          cells: [
            { status: "missing", text: "Not supported" },
            "Helio opens its own projects and MIDI files. **Keep the Live Set** for your recordings, instruments and effects.",
          ],
        },
        {
          app: "Edited melody out as MIDI",
          cells: [
            { status: "partial", text: "Pitches carry; velocity shifts" },
            "Pitches and timing carried through in a short MIDI export, though each note came out slightly softer.",
          ],
        },
      ],
    },
    body: "",
    evidence: {
      label: "How we checked MIDI export in Helio for Mac",
      href: "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/media/README.md#editing-a-midi-note-in-opendaw-and-helio",
    },
  },
  takeaway:
    "**Choose Helio if you think in melodies and chords and want somewhere quiet to work them out**, if you use Linux, or if you’re curious about scales you’ve never played in. You’ll need another app to record vocals or guitar and mix the song.\n\nIt’s free, so it costs nothing to use it beside Ableton Live.\n\n**Stay with Ableton Live for audio recording, live performance or mixing.** If you want beats and built-in sounds without paying, openDAW is the better free choice.",
  method: [
    [
      "Ableton Live is the reference for its own format, so its Compatibility says Native. Overall leaves it out.",
    ],
    [
      "Helio has no Development grade, because we couldn’t verify release dates for the versions on its change list.",
    ],
    [
      "In a 16-note melody we exported from Helio on a Mac, every pitch, start time and note length matched what we’d written. Each note’s MIDI velocity dropped from 96 to 95. In Helio 3.18 for Mac, we exported four piano notes as WAV and FLAC. Both stereo files lasted 16 seconds and decoded to identical audio samples at 48 kHz. In a separate test, we recreated the project and clicked Render to OGG once. No file appeared, so we couldn’t verify that export. We didn’t judge sound quality.",
    ],
    [
      "In Helio 3.18 on a Mac, we chose an empty Ableton Live 9.1.5 Set in Open a project. Helio returned to Studio without adding the project. The same command opened our two-note MIDI file. We found no Live Set reader in Helio’s code.",
    ],
  ],
  credits: [
    {
      text: "Ableton and Live are trademarks of Ableton AG, which has no connection to this guide.",
    },
    {
      text: "Original screen recording of Helio 3.18 on Ubuntu 24.04 with an invented three-track MIDI project, Morning Tune.",
    },
  ],
  original: "ableton-live",
  stories: [
    {
      kind: "images",
      id: "scales",
      heading: "Can Helio help me write in a scale I don’t know?",
      body: "**Helio lights up the rows in your scale.** A note on a darker row stands out immediately.\n\nThe highlighted rows follow scale changes within a tune. Switch from C Ionian to C Phrygian and the highlighted rows change with you.\n\nHelio handles those scales on its own. The Custom scale mod adds Studio Blues, the editable scale shown here.\n\nChanging the scale can also move notes, so the same passage may sound different.",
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
      clip: helioScales,
    },
    {
      kind: "images",
      id: "arpeggios",
      heading: "Can Helio turn chords into arpeggios?",
      body: "**Helio needs a pattern before it can break a chord into individual notes.** Ableton Live comes with an arpeggiator ready to use.\n\nMake a pattern from your own notes or choose one of the five in the Arpeggio patterns mod. Your chord needs at least three notes, and undo brings it back.",
      images: [
        {
          label: "Helio with the Arpeggio patterns mod",
          src: "/store-preview/guides/helio/arpeggio-helio.webp",
          alt: "Five arpeggio patterns in a Helio menu, from Alberti to Up and down, beside the notes one of them made",
        },
      ],
    },
    {
      kind: "images",
      id: "saving",
      heading: "Can you go back to an earlier version?",
      body: "**Helio saves versions inside the project and branches from any earlier point.** Trying a new idea doesn’t mean losing the old one or keeping a folder full of copies.\n\nIn the Revision tree on the right, Base arrangement splits into Alternate ending and Strings variation. An edited melody stayed saved across a quit and reopen.",
      images: [
        {
          label: "Helio Versions page",
          src: "/store-preview/guides/ableton-live/helio-versions.webp?v=f8442c49af",
          alt: "Helio’s Versions page with an empty Project changes pane on the left and a Revision tree on the right where Base arrangement branches into Alternate ending and Strings variation above Project start",
          width: 1280,
          height: 800,
        },
      ],
    },
  ],
  notes: {
    "cut-clips":
      "Ableton Live lets you split, trim and move audio on the timeline. Helio works with notes, not recordings.",
    loops: "Helio can repeat a stretch of the piece while you work on it.",
    microphone: "Helio works with notes, not recordings.",
    "midi-keyboard": "Press F12 to record in Helio.",
    warping:
      "Ableton Live calls this warping. Helio has no recordings to stretch.",
    takes:
      "Ableton Live lets you build one performance from the best parts of each take.",
    controller:
      "We couldn’t confirm that turning a knob can control a setting in Helio.",
    notes:
      "Helio highlights the notes in your scale behind the parts on the grid.",
    automation: "Draw the curve by hand in Helio.",
    "mix-export":
      "We exported WAV and FLAC files in Helio for Mac. The menu also lists OGG, which we couldn’t verify.",
    vst: "Helio can host VST plug-ins on a computer. One musician reported a crash with the Vital synth.",
    linux:
      "Helio has a Linux edition. Ableton offers Live for Mac and Windows.",
    phone:
      "Helio has iPhone, iPad and Android versions. Get installs the Mac edition.",
    arpeggios:
      "The Arpeggio patterns mod for Helio adds five patterns to a tool that comes empty.",
  },
  studies: {},
  questions: [
    [
      "Is Helio really free?",
      "**Yes.** Helio is free and open source.\n\nAbleton Live Intro normally costs $99 and allows up to 16 tracks.",
      "Ableton’s prices",
      "https://www.ableton.com/en/shop/live/",
    ],
    [
      "Can Helio use my VST plug-ins?",
      "**On a computer, yes, though plug-in stability varies.** One musician reported that the VST version of Vital crashed Helio.",
      "Plug-in reports for Helio",
      "https://github.com/helio-fm/helio-sequencer/issues/352",
    ],
    [
      "Can Helio export a finished song?",
      "**Yes, as WAV or FLAC.** Both kept the same audio in our Mac test. We saw OGG in the menu but couldn’t verify the export. Choose MIDI if you want to edit the notes elsewhere.",
      "Helio’s export menu, in its code",
      "https://github.com/helio-fm/helio-sequencer/blob/3.18/Source/UI/Menus/ProjectMenu.cpp#L272-L282",
    ],
    [
      "Can I write music on my phone with Helio?",
      "**Yes.** Helio has versions for iPhone, iPad and Android.\n\nYou’ll need to move the file yourself when you switch devices.",
      "Helio’s downloads",
      "https://helio.fm",
    ],
    [
      "Does Helio work with a MIDI keyboard?",
      "**Yes.** Choose your keyboard in the audio settings and press F12 to record. We haven’t tried it.\n\nThis records the notes you play. To capture the sound of the keyboard itself, use an audio recorder.",
      "Helio’s guide",
      "https://docs.helio.fm",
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
      name: "Helio",
      love: "**The chord suggestions stand out.** One musician singled out the wheel that suggests chords. Another liked how smoothly the interface responds.",
      miss: "**The note names can take getting used to.** One musician wanted to see E-flat where Helio showed D-sharp.",
      quotes: [
        {
          text: "I really liked the UI of this app. It feels very smooth and looks amazing",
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
};
