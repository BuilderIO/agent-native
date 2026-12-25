import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const musescore: AppGuide = {
  id: "musescore",
  name: "MuseScore Studio",
  path: "/apps/reviews/musescore/",
  title: "MuseScore Studio review: Can it replace Sibelius in 2027?",
  description:
    "MuseScore Studio writes full scores with linked parts you can print and export for free, at orchestra size. See what happens to an old Sibelius score on the way in.",
  edition:
    "Tested December 2026 · MuseScore Studio 4.7.8 on a Mac with Apple silicon",
  choice: "A free, open-source notation app for ensembles of any size",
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
    {
      src: "/store-preview/guides/musescore/page-turns-musescore.webp",
      alt: "The Check page turns window in MuseScore Studio listing page turns with little or no rest",
      caption:
        "The Check page turns mod for MuseScore Studio, run here on the first violin in the full score.",
    },
  ],
  verdict: {
    intro:
      "MuseScore Studio is a clean page of music with the tools tucked away until you want them: keyboard note entry, playback as you write, and every player's part from the same score, free at orchestra size. The tradeoffs are old .sib files (MusicXML only), manual page turns, and a note-value key layout that differs from Sibelius.",
    good: [
      "**Nothing is held back for a paid edition.** Orchestra-sized scores, linked parts, PDFs, audio and MusicXML are all in the one free app. The free Sibelius stops at eight staves and can’t export a PDF.",
      "**You can hear the score as you write.** One musician especially liked hearing notes as they entered them. That’s useful for catching a wrong pitch before rehearsal.",
      "**It runs on Linux as well as Windows and Mac.** A school or choir can put the same app on every computer it has. Sibelius isn’t available for Linux.",
    ],
    bad: [
      "**You can’t open a .sib file directly.** Export MusicXML from Sibelius Artist or Ultimate while you have access. Save the printed parts too, so you can check the new layout.",
      "**Page turns are yours to fix.** Sibelius Ultimate can break pages at rests for you. MuseScore Studio needs a mod to point out the bad turns, and you move them yourself.",
      "**Sketching can feel rigid.** One musician found it hard to jot down an idea while keeping the right number of beats in every bar.",
    ],
  },
  headline: "What is MuseScore Studio like if you know Sibelius?",
  body: "The score gets most of the window. Note values and accidentals sit in one row above it, and everything else stays folded away in palettes until you need it. Your fingers will notice the change first. **Press 4 for a quarter note, as you do in Sibelius, and MuseScore Studio gives you an eighth.** The quarter note is on 5. You can reassign the keys if that drives you mad.",
  result:
    "We opened Beethoven’s Grosse Fuge and made a part for each member of the quartet. Open a player’s tab to check what they’ll see on the stand. A good page turn in the full score tells you little about the turns in the cello part.",
  snag: "Look closely at expression marks before printing. In the imported quartet, the word “sempre” overlaps the marking “pp”. It’s easy to miss at a full-page zoom.",
  comparison: "Features",
  tradeoff:
    "**You can write for a full orchestra and export the players’ parts for free.** Avid’s reference guide lists a limit of eight staves for Sibelius First. The advantage of Sibelius Ultimate comes at print time. It can place page breaks at rests. In MuseScore Studio the Check page turns mod shows you where to look, and you move the breaks yourself.",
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
            "MuseScore Studio can’t open a .sib file directly. Export MusicXML from Sibelius Artist or Ultimate; Avid’s reference guide says Sibelius First can open MusicXML but can’t export it.",
          ],
        },
        {
          app: "MusicXML opened in MuseScore Studio",
          cells: [
            { status: "partial", text: "Compare against the printout" },
            "Expression marks and page turns need checking: in an imported quartet, “sempre” overlapped “pp”. We haven’t tested whether Sibelius reopens scores edited in MuseScore Studio, because the trial didn’t activate in our setup.",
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
    body: "**Keep the .sib file and a printout of each part.** When you open the MusicXML, compare notes, expression marks and page turns against the printout before handing out copies.",
    evidence: {
      label: "What MuseScore Studio keeps from a MusicXML file",
      href: "https://handbook.musescore.org/en_gb/file-management/working-with-musicxml-files",
    },
  },
  takeaway:
    "**Choose MuseScore Studio if you teach, arrange for a school, church or community group, or are starting something new.** You’ll have everything you need to hand out parts. **Stay with Sibelius if a publisher or copyist expects Sibelius files**, if you rely on its automatic page layout, or if a concert is close and the parts are already on the stands. With a shelf of old scores, keep both for a while and move each piece when you next need it.",
  method: [
    [
      "Sibelius sets the standard for its own files, so we didn’t measure its A for compatibility.",
    ],
  ],
  credits: [
    {
      text: "Pictures: The Check page turns mod for MuseScore Studio, run here on the first violin in the full score, flags short rests in the first violin part. Check those spots before printing so the player has time to turn the page.",
    },
    {
      text: "The Sibelius picture shows Sibelius Ultimate, the paid edition with the most features. Sibelius is a trademark of Avid, which has no connection to this guide.",
    },
  ],
  original: "sibelius",
  stories: [
    {
      kind: "images",
      id: "opening-an-imported-score",
      heading: "Can MuseScore Studio open scores from other apps?",
      body: "**Yes, through MusicXML.** This copy of Beethoven’s Grosse Fuge came from an earlier version of MuseScore. The slurs and dynamics are there, but look closely at the violin line. The word “sempre” overlaps “pp”. **Check the markings in each player’s part at full size before printing.**",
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
      credit: [
        "Beethoven, Grosse Fuge, Op. 133, from ",
        {
          text: "OpenScore String Quartets",
          href: "https://musescore.com/user/37221589/scores/10502527",
        },
        ", CC0.",
      ],
    },
    {
      kind: "images",
      id: "page-turns",
      heading: "Can MuseScore Studio fix bad page turns?",
      body: "**The Check page turns mod finds awkward turns. You move the breaks.** Here we ran it on the first violin line in the full score. Before rehearsal, run it on the violinist’s own part. Jump to a flagged turn and move the break to a longer rest. Avid’s reference guide says Sibelius Ultimate can look for rests and place the breaks for you.",
      images: [
        {
          label: "MuseScore Studio",
          src: "/store-preview/guides/musescore/page-turns-musescore.webp",
          alt: "Check page turns in MuseScore Studio, set to four beats of rest, listing turns in the first violin in the full score",
        },
      ],
      credit: [
        "Beethoven, Grosse Fuge, Op. 133, from ",
        {
          text: "OpenScore String Quartets",
          href: "https://musescore.com/user/37221589/scores/10502527",
        },
        ", CC0.",
      ],
    },
    {
      kind: "images",
      id: "parallel-octaves",
      heading: "Can MuseScore Studio check for parallel fifths and octaves?",
      body: "**Yes, with the Find parallels mod.** Choose two parts that play one note at a time. The mod steps through matching intervals and highlights the notes without marking up the score. Here it found parallel octaves between the violins. Listen to the passage before you change it. A parallel octave can be a deliberate choice.",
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
      credit: [
        "Beethoven, Grosse Fuge, Op. 133, from ",
        {
          text: "OpenScore String Quartets",
          href: "https://musescore.com/user/37221589/scores/10502527",
        },
        ", CC0.",
      ],
    },
  ],
  notes: {
    musicxml:
      "Sibelius First opens MusicXML. Artist and Ultimate can export it too. Check the notes, spacing and page turns after import.",
    parts:
      "MuseScore Studio creates a part for every instrument by itself. Sibelius Ultimate has the fullest set of controls for splitting and managing them.",
    "pdf-parts":
      "MuseScore Studio can export each part to a separate PDF in one pass. Sibelius First can’t export a PDF. Avid’s pages disagree about Artist, so check before buying it.",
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
      "**No.** MuseScore Studio is a free app. The subscription is for musescore.com, a website for finding and sharing sheet music. You may still see offers for paid sounds from Muse Hub inside the app, and you can close them.",
      "MuseScore Studio’s source and license",
      "https://github.com/musescore/MuseScore",
    ],
    [
      "Why does MuseScore Studio say my file is corrupted?",
      "**One possible cause is a bar with too many or too few beats.** If the message names a bar and staff, compare that passage with the original or a backup before saving any changes.",
      "What MuseScore Studio checks when it opens a score",
      "https://github.com/musescore/MuseScore/blob/v4.7.8/src/engraving/dom/check.cpp#L190-L224",
    ],
    [
      "Can I make MuseScore Studio type notes like Sibelius?",
      "**Mostly.** Both let you choose a length and then a pitch. The number keys differ, so change them in MuseScore Studio’s shortcut settings if 4 has to mean a quarter note.",
      "MuseScore Studio’s keyboard shortcuts",
      "https://handbook.musescore.org/en_gb/customization/keyboard-shortcuts",
    ],
    [
      "Can two flutes share a staff and still get their own parts?",
      "**Yes.** Give each flute its own voice on the shared staff. Duplicate the part in MuseScore Studio, then choose which voice each copy shows.",
      "Parts in MuseScore Studio",
      "https://handbook.musescore.org/en_gb/basics/parts",
    ],
    [
      "How do I get better sounds in MuseScore Studio?",
      "**Install Muse Sounds.** They’re free downloads that MuseScore Studio assigns to your instruments by itself. On Mac and Windows they come through a second app called Muse Hub, which also sells other sounds.",
      "How to install Muse Sounds",
      "https://handbook.musescore.org/en_gb/sound-and-playback/musesounds",
    ],
  ],
  reports: [
    {
      name: "Sibelius",
      love: "**One musician found Sibelius easier to use** after years of working in Finale.",
      miss: "**Moving a score can be difficult.** One musician reported trouble exchanging MusicXML files between Sibelius and MuseScore in both directions.",
    },
    {
      name: "MuseScore Studio",
      love: "**You can hear notes as you enter them.** One musician praised the immediate playback and how quickly the notes appeared on the page.",
      miss: "**Counting beats can interrupt a sketch.** One musician found it hard to experiment while keeping every bar the right length.",
      quotes: [
        {
          text: "incredibly stubborn about making sure that you have exactly the number of notes and durations in each bar",
          source: "Hacker News, 2022",
          href: "https://news.ycombinator.com/item?id=33992469",
        },
      ],
    },
  ],
};
