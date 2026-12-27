import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const musescore: AppGuide = {
  id: "musescore",
  name: "MuseScore Studio",
  path: "/apps/reviews/musescore/",
  title: "MuseScore Studio review: Can it replace Sibelius in 2027?",
  description:
    "MuseScore Studio writes full scores with linked parts you can print and export for free, at orchestra size. See what survives a move from Sibelius and where layout shifts.",
  edition:
    "Tested December 2026 · MuseScore Studio 4.7.8 on a Mac with Apple silicon",
  choice: "A free, open-source Sibelius alternative for ensembles of any size",
  reason:
    "MuseScore Studio gives you a full score, linked parts and the export formats you’ll need without a paid edition, on Mac, Windows and Linux.",
  window: {
    src: "/store-preview/guides/musescore/score-musescore.webp",
    width: 2200,
    height: 1380,
    alt: "The first page of Beethoven’s Grosse Fuge for string quartet open in MuseScore Studio, with note values above the page and palettes on the left",
  },
  slides: [
    {
      src: "/store-preview/guides/musescore/score-musescore.webp",
      alt: "The first page of Beethoven’s Grosse Fuge for string quartet open in MuseScore Studio",
    },
  ],
  verdict: {
    intro:
      "With MuseScore Studio you can type in a tune, hear it back and print a part for every player. Before you leave Sibelius for it, find out **what would happen to your old scores and to the page turns your players rely on**.",
    good: [
      "**Nothing is held back for a paid edition.** Orchestra-sized scores, linked parts, PDFs, audio and MusicXML are all in the one free app. The free Sibelius stops at eight staves and can’t export a PDF.",
      "**You can hear the score as you write.** One musician especially liked hearing notes as they entered them. That’s useful for catching a wrong pitch before rehearsal.",
      "**It runs on Linux as well as Windows and Mac.** A school or choir can put the same app on every computer it has. Sibelius isn’t available for Linux.",
    ],
    bad: [
      "**You can’t open a .sib file directly.** Moving a score requires exporting MusicXML from Sibelius Artist or Ultimate while you still have access, since Sibelius First can’t export it.",
      "**Page turns are yours to fix.** Sibelius Ultimate can break pages at rests for you. MuseScore Studio needs a mod to point out the bad turns, and you move them yourself.",
      "**Sketching can feel rigid.** One musician found it hard to jot down an idea while keeping the right number of beats in every bar.",
    ],
  },
  hideOriginalGallery: true,
  headline: "What is MuseScore Studio like if you know Sibelius?",
  body: "**The keyboard shortcuts take some relearning.** Press 4 for a quarter note, as you do in Sibelius, and MuseScore Studio gives you an eighth. The quarter note is on 5. You can reassign the keys if that drives you mad.",
  result:
    "**Each player gets a part in a tab of its own**, linked to the full score. Good page turns in the full score don’t guarantee clean turns in an individual part.",
  snag: "**Imported words and dynamics can land on top of each other.** Overlapping marks are easy to miss when viewing a full page.",
  comparison: "Features",
  tradeoff:
    "**You can write for a full orchestra and export the players’ parts for free.** The free Sibelius stops at eight staves.\n\n**Sibelius Ultimate saves you work at print time.** It can place page breaks at rests, while in MuseScore Studio you move them yourself.",
  compatibility: {
    heading: "Can I bring my Sibelius scores with me?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Export MusicXML while you still have access to Sibelius Artist or Ultimate.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: ".sib scores",
          cells: [
            { status: "missing", text: "No direct open" },
            "Export MusicXML from Sibelius Artist or Ultimate first. The free edition, Sibelius First, can’t export it.",
          ],
        },
        {
          app: "MusicXML opened in MuseScore Studio",
          cells: [
            { status: "partial", text: "8 of 12 scores matched" },
            "Some imported scores can lose lyrics or **require ignoring score warnings**, which can alter note lengths (in our 12 Sibelius scores, one lost two lyrics and three needed warnings ignored, with note lengths changed and 24 lyrics dropped in one).",
          ],
        },
        {
          app: "New scores written in MuseScore Studio",
          cells: [
            { status: "verified", text: "Parts, PDF and MusicXML included" },
            "A full score makes linked parts for each player, with PDF, audio and MusicXML export in the free app.",
          ],
        },
      ],
    },
    body: "**MusicXML carries notes and parts, not guaranteed page layout.** Imported fonts and spacing can shift page turns and stack expression marks, so original .sib files and printed parts remain the layout reference.",
    evidence: {
      label: "What MuseScore Studio keeps from a MusicXML file",
      href: "https://handbook.musescore.org/en_gb/file-management/working-with-musicxml-files",
    },
  },
  takeaway:
    "**Choose MuseScore Studio if you teach, arrange for a school, church or community group, or are starting something new.** Linked parts and printing cost nothing at any size.\n\nTo bring a Sibelius score across, you’ll need a MusicXML export from a paid Sibelius edition.\n\n**Stay with Sibelius if a publisher or copyist expects Sibelius files**, if you rely on its automatic page layout, or if a concert is close and the parts are already on the stands. With a shelf of old scores, keep both for a while and move each piece when you next need it.",
  method: [
    [
      "We opened 12 medieval scores exported from Sibelius 7.5.1 as MusicXML in MuseScore Studio 4.7.8 on Linux. We read the imported scores back as MusicXML and compared parts, measures, pitches, written rhythms and lyrics. We ignored rounding that left the written rhythm intact.",
    ],
    [
      "Eight of the 12 matched. One score lost two lyric entries. MuseScore’s converter stopped on the other three. When we told it to ignore score warnings, it changed some note lengths in all three and dropped 24 lyric entries in one.",
    ],
    ["We didn’t check layout, playback or sending edits back to Sibelius."],
    [
      "Sibelius is the reference for its own format, so we didn’t test it separately. It counts as full marks in Overall.",
    ],
  ],
  credits: [
    {
      text: "Medieval scores from Measuring Polyphony, edited and encoded by Karen Desmond.",
      href: "https://github.com/MeasuringPolyphony/mp-music-files/tree/de9817b3b2fdc51894859a1874c7aaf6bd6f57ad/MusicXML",
      license: {
        name: "CC BY 3.0 US",
        href: "https://creativecommons.org/licenses/by/3.0/us/",
      },
    },
    { text: "Sibelius picture: the paid Ultimate edition." },
    {
      text: "Sibelius is a trademark of Avid, which has no connection to this guide.",
    },
  ],
  original: "sibelius",
  performance:
    "**MuseScore Studio keeps up with you as you edit.** Opening and transposing a long score both feel nearly instant.\n\nIn the chart below, LilyPond (a free text-based engraver) recalculates every page after each change, causing a noticeable pause on a long score. Shorter pieces may feel quicker, though we didn’t time one, and we didn’t time Sibelius.",
  stories: [
    {
      kind: "images",
      id: "notation-and-parts",
      heading:
        "Can MuseScore Studio write, split parts and export an ensemble score?",
      body: "**Yes, with linked parts and full export included for free.** Note values sit along the top toolbar beside palettes for dynamics and articulations, and playback follows the score bar by bar in the opening clip.\n\nEach player gets a linked part tab, and the Export dialog lets you pick the main score or individual parts as PDF, audio, MIDI or MusicXML.",
      images: [
        {
          label: "MuseScore Studio, cello part",
          src: "/store-preview/guides/sibelius-alternatives/musescore-parts.webp",
          alt: "The cello part of the Grosse Fuge in MuseScore Studio, with a tab for each of the four players",
          width: 3456,
          height: 2168,
        },
        {
          label: "MuseScore Studio, Export dialog",
          src: "/store-preview/guides/musescore/export-musescore.webp",
          alt: "The Export dialog in MuseScore Studio for String Quartet in G, with checkboxes for the main score and each player’s part beside a Format menu listing PDF, PNG, SVG, audio, MIDI and MusicXML",
          width: 1280,
          height: 800,
        },
      ],
    },
    {
      kind: "images",
      id: "opening-an-imported-score",
      heading: "Can MuseScore Studio open scores from other apps?",
      body: "**Yes, through MusicXML, though overlapping marks can show up.** In the Beethoven quartet below, slurs and dynamics came across, while “sempre” landed on top of “pp”.\n\nThat score came from an earlier version of MuseScore, so a Sibelius export may behave differently.",
      images: [
        {
          label: "MuseScore Studio, page one",
          src: "/store-preview/guides/musescore/score-musescore.webp",
          alt: "Page one of the Grosse Fuge in MuseScore Studio",
        },
        {
          label: "MuseScore Studio, close up",
          src: "/store-preview/guides/musescore/overlap-musescore.webp",
          alt: "Overlapping sempre and pp markings in MuseScore Studio",
        },
      ],
    },
    {
      kind: "images",
      id: "page-turns",
      heading: "Can MuseScore Studio fix bad page turns?",
      body: "**A mod can find them, but you move the breaks.** Run Check page turns on each player’s own part, not just the full score.\n\nJump to a flagged turn and move the break to a longer rest. Sibelius Ultimate can look for rests and place the breaks for you.",
      images: [
        {
          label: "MuseScore Studio",
          src: "/store-preview/guides/musescore/page-turns-musescore.webp",
          alt: "Check page turns in MuseScore Studio, set to four beats of rest, listing turns in the first violin in the full score",
        },
      ],
    },
    {
      kind: "images",
      id: "parallel-octaves",
      heading: "Can MuseScore Studio check for parallel fifths and octaves?",
      body: "**Yes, with the Find parallels mod.** Choose two parts that play one note at a time.\n\nThe mod steps through matching intervals and highlights the notes without marking up the score. Listen to the passage before you change it, because a parallel octave can be a deliberate choice.",
      images: [
        {
          label: "MuseScore Studio, the list",
          src: "/store-preview/guides/musescore/parallels-musescore.webp",
          alt: "Find parallels in MuseScore Studio listing parallel octaves between the first and second violins",
        },
        {
          label: "MuseScore Studio, in the score",
          src: "/store-preview/guides/musescore/parallels-score-musescore.webp",
          alt: "The first pair of parallel octaves highlighted in blue in both violin parts in MuseScore Studio",
        },
      ],
    },
  ],
  notes: {
    "midi-entry":
      "MuseScore Studio takes pitches one at a time or as you play. Sibelius calls playing along Flexi-time.",
    "chords-and-lyrics":
      "Both attach chord symbols and lyrics to the notes you select, and they stay with those notes.",
    "playing-marks":
      "Both add dynamics, slurs and articulations to notes. In Sibelius you can select a note and use text styles, shortcuts or the keypad.",
    breaks:
      "Put a break after a rest to keep a page turn out of a difficult passage.",
    repeats:
      "Both add repeat bars, first and second endings and rehearsal marks.",
    transpose:
      "Sibelius transposes a selection or the whole score, by key or by interval. MuseScore Studio transposes a selection, or the whole score if nothing is selected.",
    musicxml:
      "Sibelius First opens MusicXML, while Artist and Ultimate also export it. Notes, spacing and page turns can shift on import.",
    parts:
      "MuseScore Studio creates a part for every instrument by itself. Sibelius Ultimate has the fullest set of controls for splitting and managing them.",
    "pdf-parts":
      "MuseScore Studio exports each part to a separate PDF in one pass. Sibelius First can’t export a PDF, and Avid’s own pages disagree on whether Artist can.",
    "midi-export": "Sibelius does this in its paid editions.",
    "audio-export": "Sibelius does this in its paid editions.",
    "sib-files":
      "Export MusicXML from Sibelius Artist or Ultimate and open it in MuseScore Studio.",
    "free-staves":
      "Sibelius First edits scores with up to eight staves. MuseScore Studio lets you write for a larger group for free.",
    "page-turns":
      "Sibelius Ultimate can also break the page at a rest for you. The Check page turns mod for MuseScore Studio finds the bad turns and leaves the fix to you.",
    parallels:
      "Sibelius Ultimate writes its findings into the score. The Find parallels mod for MuseScore Studio steps through them between two single-note parts.",
  },
  studies: {},
  questions: [
    [
      "Do I need a musescore.com subscription to use MuseScore Studio?",
      "**No.** MuseScore Studio is a free app.\n\nThe subscription is for musescore.com, a website for finding and sharing sheet music. You may still see offers for paid sounds from Muse Hub inside the app, and you can close them.",
      "MuseScore Studio’s source and license",
      "https://github.com/musescore/MuseScore",
    ],
    [
      "Why does MuseScore Studio say my file is corrupted?",
      "**One possible cause is a bar with too many or too few beats.** When MuseScore Studio flags a bar and staff, ignoring the warning can alter note lengths in that passage.",
      "What MuseScore Studio checks when it opens a score",
      "https://github.com/musescore/MuseScore/blob/v4.7.8/src/engraving/dom/check.cpp#L190-L224",
    ],
    [
      "Can I make MuseScore Studio type notes like Sibelius?",
      "**Mostly.** Both let you choose a length and then a pitch.\n\nThe number keys differ, so change them in MuseScore Studio’s shortcut settings if 4 has to mean a quarter note.",
      "MuseScore Studio’s keyboard shortcuts",
      "https://handbook.musescore.org/en_gb/customization/keyboard-shortcuts",
    ],
    [
      "Can two flutes share a staff and still get their own parts?",
      "**Yes.** Give each flute its own voice on the shared staff.\n\nDuplicate the part in MuseScore Studio, then choose which voice each copy shows.",
      "Parts in MuseScore Studio",
      "https://handbook.musescore.org/en_gb/basics/parts",
    ],
    [
      "How do I get better sounds in MuseScore Studio?",
      "**Install Muse Sounds.** They’re free downloads that MuseScore Studio assigns to your instruments by itself.\n\nOn Mac and Windows they come through a second app called Muse Hub, which also sells other sounds.",
      "How to install Muse Sounds",
      "https://handbook.musescore.org/en_gb/sound-and-playback/musesounds",
    ],
  ],
  reports: [
    {
      name: "Sibelius",
      quotes: [
        {
          text: "Sibelius is great for composing but I never liked engraving in it.",
          emphasis: "great for composing but I never liked engraving",
          source: "Hacker News, February 26, 2022",
          href: "https://news.ycombinator.com/item?id=30480805",
        },
      ],
      love: "**One musician found Sibelius easier to use** after years of working in Finale.",
      miss: "**Moving a score can be difficult.** One musician reported trouble exchanging MusicXML files between Sibelius and MuseScore in both directions.",
    },
    {
      name: "MuseScore Studio",
      love: "**It can be enough next to paid programs.** One person tried commercial ones and went back to MuseScore.",
      miss: "**Counting beats can interrupt a sketch.** One musician found it hard to experiment while keeping every bar the right length.",
      quotes: [
        {
          text: "incredibly stubborn about making sure that you have exactly the number of notes and durations in each bar",
          emphasis: "incredibly stubborn about making sure",
          source: "Hacker News, 2022",
          href: "https://news.ycombinator.com/item?id=33992469",
        },
      ],
    },
  ],
};
