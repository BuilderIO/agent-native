import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const musescore: AppGuide = {
  id: "musescore",
  name: "MuseScore Studio",
  path: "/apps/reviews/musescore/",
  title: "MuseScore Studio review: Can it replace Sibelius in 2027?",
  description:
    "MuseScore Studio is free and doesn’t care how big your ensemble is. The hard part of leaving Sibelius is getting your old scores out and proofreading what arrives.",
  edition:
    "Tested December 2026 · MuseScore Studio 4.7.8 on a Mac with Apple silicon",
  choice: "A free, open-source notation app for ensembles of any size",
  reason:
    "MuseScore Studio gives you a full score, linked parts and the export formats you’ll need without a paid edition. It suits new music better than old Sibelius files.",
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
      caption:
        "Beethoven’s Grosse Fuge in MuseScore Studio. Note values run along the top, and the palettes of symbols are on the left.",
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
      "MuseScore Studio is a clean page of music with the tools tucked away until you want them. You enter notes from the keyboard, hear them played back, and make every player’s part from the same score. If you know Sibelius, the page will look familiar and your fingers will need some time to catch up.",
    good: [
      "**Nothing is held back for a paid edition.** Orchestra-sized scores, linked parts, PDFs, audio and MusicXML are all in the one free app. The free Sibelius stops at eight staves and can’t export a PDF.",
      "**The free sounds are convincing.** People who add Muse Sounds say so again and again, which helps when you’re writing for players you won’t hear until the first rehearsal.",
      "**It runs on Linux as well as Windows and Mac.** A school or choir can put the same app on every computer it has. Sibelius isn’t available for Linux.",
    ],
    bad: [
      "**It can’t open a Sibelius file.** Each old score has to be exported as MusicXML from a paid edition of Sibelius or its trial, then proofread in MuseScore Studio before anyone plays from it.",
      "**Page turns are yours to fix.** Sibelius Ultimate can break pages at rests for you. MuseScore Studio needs a mod to point out the bad turns, and you move them yourself.",
      "**It isn’t made for rough sketches.** It keeps every bar filled with the right number of beats as you go, and some composers find that gets in the way when they only want to jot an idea down.",
    ],
  },
  headline: "What is MuseScore Studio like if you know Sibelius?",
  body: "The score gets most of the window. Note values and accidentals sit in one row above it, and everything else stays folded away in palettes until you need it. Your fingers will notice the change first. **Press 4 for a quarter note, as you do in Sibelius, and MuseScore Studio gives you an eighth.** The quarter note is on 5. You can reassign the keys if that drives you mad.",
  result:
    "A full string quartet opens in MuseScore Studio looking like something you could put on a stand, with tempo markings, fermatas, slurs and dynamics in place. **There’s only one edition and it has no limits**, so the same free app works for a piano lesson and an orchestra.",
  snag: '**An imported score may be greeted with the words "File is corrupted".** With an import it usually means some bars don’t add up to the right number of beats, and MuseScore Studio names each one. Choose Open anyway, then check those bars first. If it happens to a score you saved in MuseScore Studio yourself, go back to a backup instead.',
  comparison: "Features",
  tradeoff:
    "MuseScore Studio puts in one free app much of what Avid splits across three editions. **Parts, PDFs, MIDI, audio files and MusicXML are all there for free**, while the free Sibelius First can’t export a PDF. Sibelius still does more of the thinking for you. Ultimate can break pages at rests by itself, warn players about a hard turn and check your harmony. MuseScore Studio needs mods to find those problems, and you fix them yourself.",
  compatibility: {
    heading: "Can I bring my Sibelius scores with me?",
    body: "**Yes, but you need Sibelius to get them out, and probably not the free edition.** MuseScore Studio can’t open a Sibelius file. You export MusicXML from Sibelius and open that instead. Avid’s comparison says the free Sibelius First only opens MusicXML, while Artist and Ultimate can export it too. If you’re on First, Avid offers a time-limited trial of Ultimate, so have your scores ready before you start it. **MusicXML carries the notes well and the page less well**, so save or print the Sibelius pages too and proofread against them.",
    evidence: {
      label: "What MuseScore Studio keeps from a MusicXML file",
      href: "https://handbook.musescore.org/en_gb/file-management/working-with-musicxml-files",
    },
  },
  takeaway:
    "**Choose MuseScore Studio if you teach, arrange for a school, church or community group, or are starting something new.** You’ll have everything you need to hand out parts. **Stay with Sibelius if a publisher or copyist expects Sibelius files**, if you rely on its automatic page layout, or if a concert is close and the parts are already on the stands. With a shelf of old scores, keep both for a while and move each piece when you next need it.",
  original: "sibelius",
  stories: [
    {
      kind: "images",
      id: "opening-an-imported-score",
      heading: "Can MuseScore Studio open scores from other apps?",
      body: '**Yes, if the other app can save MusicXML.** What works: this quartet arrives ready to read, with its slurs, tempo changes and dynamics. What doesn’t: small collisions. Here "sempre" and "pp" have landed on top of each other, so the violinist has to guess. This file came from an older version of MuseScore. We haven’t tried one exported from Sibelius yet, so **read every imported part at full size before you print it.**',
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
      body: "**It can find them, and you fix them.** Sibelius Ultimate can look for rests and break the page there for you, or print a warning when it can’t. In MuseScore Studio, the Check page turns mod from our Store lists each turn with too little rest and takes you to it. Then you add the page break yourself. The picture shows the first violin in the full score. For a performance, check the player’s own part instead, because those are the pages they’ll be turning.",
      images: [
        {
          label: "MuseScore Studio",
          src: "/store-preview/guides/musescore/page-turns-musescore.webp",
          alt: "Check page turns in MuseScore Studio, set to four beats of rest, listing turns in the first violin in the full score",
          width: 1120,
          height: 903,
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
      body: "**Yes, between two single-note parts, with the Find parallels mod from our Store.** It steps from one to the next and highlights both notes without writing on your music. Sibelius Ultimate has a checker built in that writes its findings into the score. What the mod can’t do is tell a slip from a decision. It flags the octaves in the opening bars of the Grosse Fuge, and Beethoven meant those.",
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
      "The notes travel well. Check spacing and page turns afterwards. The free Sibelius First opens MusicXML but can’t export it.",
    parts:
      "MuseScore Studio creates a part for every instrument by itself. Sibelius Ultimate has the fullest set of controls for splitting and managing them.",
    "pdf-parts":
      "MuseScore Studio can export every part as its own file in one pass. The free Sibelius First can’t export a PDF.",
    "midi-export": "Sibelius does this in its paid editions.",
    "audio-export": "Sibelius does this in its paid editions.",
    "sib-files":
      "Export MusicXML from a paid edition of Sibelius or its trial, then open that in MuseScore Studio.",
    "free-staves":
      "Sibelius First edits scores with up to eight staves. MuseScore Studio has one edition with no limits, and it comes with orchestra templates.",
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
      "**Usually because a bar has too many or too few beats.** The message names the bar and the staff. Choose Open anyway, go to those bars and compare them with your original. If you saved the score in MuseScore Studio yourself, open a backup and compare.",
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
      love: "**People like the flexibility of Sibelius** and how quickly they can enter notes with familiar shortcuts.",
      miss: "**They miss simply opening what they paid for.** Some people have trouble getting Sibelius to accept an existing license.",
      quotes: [
        {
          text: "Sibelius is the most flexible with the most intuitive interface",
          source: "Bluesky, 2025",
          href: "https://bsky.app/profile/lillypip.bsky.social/post/3lxxe3qvjnc2i",
        },
        {
          text: "trying to get avid link to accept my (existing! Not even new!) Sibelius activation ID",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/andrewrbutler.bsky.social/post/3mcnf7w3ftk2k",
        },
      ],
    },
    {
      name: "MuseScore Studio",
      love: "**People love getting a serious notation app for nothing.** Many are surprised by how good it has become, and by how well its free sounds play a score back.",
      miss: "**They miss a looser way to write.** MuseScore Studio wants every bar to add up as you go, which gets in the way of sketching. Complaints about musescore.com, a separate sheet music site, aren’t counted here.",
      quotes: [
        {
          text: "Just as easy to use as any of the big paid notation software while also being completely free",
          source: "Bluesky, 2025",
          href: "https://bsky.app/profile/jamesareillymusic.bsky.social/post/3lfzshx5sds2h",
        },
        {
          text: "I use MuseScore 4 (free) with the free/excellent MuseSounds packs. These let you play back the compositions and have them sound convincingly good",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/julianday.ca/post/3mgedzqbl6k2s",
        },
        {
          text: "note entry and editing is weirdly cumbersome",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/iamed2.bsky.social/post/3mo7xht2vj22x",
        },
        {
          text: "incredibly stubborn about making sure that you have exactly the number of notes and durations in each bar",
          source: "Hacker News, 2022",
          href: "https://news.ycombinator.com/item?id=33992469",
        },
      ],
    },
  ],
};
