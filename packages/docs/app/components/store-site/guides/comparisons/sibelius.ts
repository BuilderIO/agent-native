import { sibeliusMacTrial, sibeliusTrial } from "../sibelius-performance";
import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const sibelius: GuideData = {
  slug: "sibelius",
  links: [
    {
      label: "LilyPond: vocal music typesetting",
      href: "https://github.com/lilypond/lilypond/blob/v2.26.0/Documentation/en/notation/vocal.itely",
    },
    {
      label: "MuseScore Studio: lyrics handbook",
      href: "https://handbook.musescore.org/text/lyrics",
    },
    {
      label: "Sibelius: chord symbols guide",
      href: "https://sibaccess.github.io/Part-III-Writing-for-Keyboard-Guitar-and-Drums/",
    },
    {
      label: "Sibelius: slurs guide",
      href: "https://sibaccess.github.io/Part-II-Creating-a-Score-and-Parts/",
    },
  ],
  grid: {
    apps: ["Sibelius", "MuseScore Studio", "LilyPond and Frescobaldi"],
    rows: [
      {
        id: "midi-entry",
        name: "MIDI keyboard entry",
        values: ["verified", "verified", "verified"],
        note: "MuseScore Studio takes pitches one at a time or as you play. Sibelius calls playing along Flexi-time. Frescobaldi captures notes played on a MIDI keyboard into its text.",
        sources: [
          "https://resources.avid.com/SupportFiles/Sibelius/2024.3/Sibelius_Reference.pdf#page=285",
          "https://handbook.musescore.org/en_gb/basics/alternative-note-input-methods",
          "https://github.com/frescobaldi/frescobaldi/blob/v4.0.8/README.md",
        ],
      },
      {
        id: "parts",
        name: "Parts linked to the score",
        values: ["verified", "verified", "verified"],
        note: "MuseScore Studio creates parts by itself. In Sibelius, Artist has limited part editing and Ultimate has the full controls. Avid’s own pages disagree on whether the free edition can edit parts at all. In LilyPond, a change to the text reaches the score and the parts.",
        sources: [
          "https://resources.avid.com/SupportFiles/Sibelius/2024.3/Sibelius_Reference.pdf#page=16",
          "https://handbook.musescore.org/en_gb/basics/parts",
          "https://github.com/lilypond/lilypond/blob/v2.26.0/Documentation/en/web/introduction.itexi",
        ],
      },
      {
        id: "chords-and-lyrics",
        name: "Chord symbols and lyrics",
        values: ["verified", "verified", "verified"],
        note: "All three add chord symbols and lyrics that stay with the notes. LilyPond writes them in code, MuseScore Studio and Sibelius attach them to the notes you select.",
        sources: [
          "https://sibaccess.github.io/Part-I-Opening-and-Editing-a-Score/",
          "https://handbook.musescore.org/text/chord-symbols",
          "https://github.com/lilypond/lilypond/blob/v2.26.0/Documentation/en/notation/chords.itely",
        ],
      },
      {
        id: "playing-marks",
        name: "Dynamics, slurs and articulations",
        values: ["verified", "verified", "verified"],
        note: "All three add dynamics, slurs and articulations to notes. LilyPond writes them as commands after notes. In Sibelius you can select a note and use text styles, shortcuts or the keypad.",
        sources: [
          "https://sibaccess.github.io/Part-I-Opening-and-Editing-a-Score/",
          "https://handbook.musescore.org/notation/expressive-markings/dynamics-and-hairpins",
          "https://github.com/lilypond/lilypond/blob/v2.26.0/Documentation/en/notation/expressive.itely",
        ],
      },
      {
        id: "breaks",
        name: "Choosing page and line breaks",
        values: ["verified", "verified", "verified"],
        note: "Put a break after a rest to keep a page turn out of a difficult passage. In LilyPond you put a break or page break command in the text where you want it.",
        sources: [
          "https://www.avid.com/sibelius/comparison",
          "https://handbook.musescore.org/formatting/systems-and-horizontal-spacing",
          "https://github.com/lilypond/lilypond/blob/v2.26.0/Documentation/en/notation/spacing.itely",
        ],
      },
      {
        id: "repeats",
        name: "Repeats and rehearsal marks",
        values: ["verified", "verified", "verified"],
        note: "All three add repeat bars, first and second endings and rehearsal marks.",
        sources: [
          "https://online.berklee.edu/courses/music-notation-and-score-preparation-using-sibelius-ultimate",
          "https://handbook.musescore.org/notation/repeats/repeat-signs",
          "https://github.com/lilypond/lilypond/blob/v2.26.0/Documentation/en/notation/repeats.itely",
        ],
      },
      {
        id: "pdf-parts",
        name: "Printing parts as PDF",
        values: ["verified", "verified", "verified"],
        note: "MuseScore Studio can export every part as its own file in one pass. Sibelius First can’t export a PDF, and Avid’s own pages disagree on whether Artist can. LilyPond prints separate PDFs when each part is set up as its own book.",
        sources: [
          "https://resources.avid.com/SupportFiles/Sibelius/2024.3/Sibelius_Reference.pdf#page=16",
          "https://handbook.musescore.org/en_gb/basics/parts",
          "https://github.com/lilypond/lilypond/blob/v2.26.0/Documentation/en/notation/input.itely",
        ],
      },
      {
        id: "transpose",
        name: "Transpose a score or part",
        values: ["verified", "verified", "verified"],
        note: "Sibelius transposes a selection or the whole score, by key or by interval. LilyPond transposes music by an interval in code. MuseScore Studio transposes a selection, or the whole score if nothing is selected.",
        sources: [
          "https://www.scoringnotes.com/news/sibelius-for-mobile-adds-transpose/",
          "https://handbook.musescore.org/notation/pitch/transposition",
          "https://github.com/lilypond/lilypond/blob/v2.26.0/Documentation/en/notation/pitches.itely",
        ],
      },
      {
        id: "audio-export",
        name: "Practice recordings as MP3 or WAV",
        values: ["verified", "verified", "partial"],
        note: "In Sibelius this takes a paid edition. LilyPond does not make an MP3 or WAV itself. Its MIDI files contain no sound, so another program has to play one and convert it.",
        sources: [
          "https://resources.avid.com/SupportFiles/Sibelius/2024.3/Sibelius_Reference.pdf#page=16",
          "https://handbook.musescore.org/en_gb/file-management/file-export",
          "https://github.com/lilypond/lilypond/blob/v2.26.0/Documentation/en/notation/input.itely",
        ],
      },
      {
        id: "midi-export",
        name: "Sharing a MIDI file",
        values: ["verified", "verified", "verified"],
        note: "In Sibelius this takes a paid edition. LilyPond produces a MIDI file from a score when you include MIDI output in it.",
        sources: [
          "https://resources.avid.com/SupportFiles/Sibelius/2024.3/Sibelius_Reference.pdf#page=16",
          "https://handbook.musescore.org/en_gb/file-management/file-export",
          "https://github.com/lilypond/lilypond/blob/v2.26.0/Documentation/en/notation/input.itely",
        ],
      },
      {
        id: "musicxml",
        name: "Sharing scores as MusicXML",
        values: ["verified", "verified", "partial"],
        note: "Only paid Sibelius editions export MusicXML; Sibelius First only opens it. Imported notes, spacing and page turns can shift, most scores moved into LilyPond needed repairs, and Frescobaldi’s MusicXML export is experimental.",
        sources: [
          "https://resources.avid.com/SupportFiles/Sibelius/2024.3/Sibelius_Reference.pdf#page=16",
          "https://handbook.musescore.org/en_gb/file-management/working-with-musicxml-files",
          "https://github.com/frescobaldi/frescobaldi/blob/v4.0.8/README.md",
        ],
      },
      {
        id: "page-turns",
        name: "Warns about awkward page turns",
        values: ["partial", "mod", "partial"],
        note: "Sibelius Ultimate can break the page after a rest by itself and print a warning where a turn is hard. In MuseScore Studio, the Check page turns mod jumps to every page where a player has too little rest. LilyPond doesn’t warn you, but it can keep page turns to long rests or places you mark.",
        sources: [
          "https://resources.avid.com/SupportFiles/Sibelius/2024.3/Sibelius_Reference.pdf#page=660",
          "https://www.agent-native.com/apps/store/musescore/",
          "https://github.com/lilypond/lilypond/blob/v2.26.0/Documentation/en/notation/spacing.itely",
        ],
        mod: "Check page turns",
      },
      {
        id: "parallels",
        name: "Finds parallel fifths and octaves",
        values: ["partial", "mod", "missing"],
        note: "Sibelius does this with a plug-in that comes with its Ultimate edition. In MuseScore Studio, the Find parallels mod steps through them between two parts. We found no check like this in LilyPond or Frescobaldi.",
        sources: [
          "https://resources.avid.com/SupportFiles/Sibelius/2024.3/Sibelius_Reference.pdf",
          "https://www.agent-native.com/apps/store/musescore/",
          "https://github.com/frescobaldi/frescobaldi/blob/v4.0.8/README.md",
        ],
        mod: "Find parallels",
      },
      {
        id: "sib-files",
        name: "Opening Sibelius files",
        values: ["verified", "missing", "missing"],
        note: "Open the score in a paid edition of Sibelius, export MusicXML, and open that in MuseScore Studio. LilyPond has no Sibelius importer either. Use the same MusicXML route there.",
        sources: [
          "https://resources.avid.com/SupportFiles/Sibelius/2024.3/Sibelius_Reference.pdf#page=16",
          "https://github.com/musescore/MuseScore/blob/v4.7.8/README.md",
          "https://github.com/lilypond/lilypond/blob/v2.26.0/Documentation/en/usage/external.itely",
        ],
      },
      {
        id: "free-staves",
        name: "More than eight staves for free",
        values: ["missing", "verified", "verified"],
        note: "Sibelius First edits scores with up to eight staves. MuseScore Studio and LilyPond have no such limit.",
        sources: [
          "https://resources.avid.com/SupportFiles/Sibelius/2025.10/Whats_New_in_Sibelius.pdf",
          "https://musescore.org/en/handbook/musescore-product-description",
          "https://github.com/lilypond/lilypond/blob/v2.26.0/Documentation/en/notation/input.itely",
        ],
      },
      {
        id: "linux",
        name: "Runs on Linux",
        values: ["missing", "verified", "verified"],
        sources: [
          "https://www.avid.com/sibelius/comparison",
          "https://musescore.org/en/download",
          "https://github.com/frescobaldi/frescobaldi/blob/v4.0.8/README.md",
        ],
      },
    ],
  },
  gridIntro:
    "**All three cover core notation, linked parts and PDF export**, though Sibelius holds back PDF, audio, MIDI and MusicXML export for paid editions.\n\nMuseScore Studio and LilyPond remove the eight-stave limit for free, while neither can open a native Sibelius file directly.",
  feedback: [
    {
      name: "Sibelius",
      love: "**Revising scores quickly** as arrangements change during rehearsals.",
      miss: "**More reliable MusicXML exchange** with MuseScore.",
      quotes: [
        {
          text: "Sibelius was wonderful to use during those rigorous rehearsal schedules.",
          emphasis:
            "wonderful to use during those rigorous rehearsal schedules",
          source: "Conrad Askland, 2021, on four musicals",
          href: "https://conradaskland.com/why-i-use-sibelius-notation-software/",
        },
        {
          text: "Trying to read a score exported from Musescore as MusicXML in Sibelius or vice versa feels worse than switching between Microsoft Office and other ostensibly compatible formats.",
          emphasis: "feels worse than switching between Microsoft Office",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=38460821",
        },
      ],
    },
    {
      name: "MuseScore Studio",
      love: "**People love that MuseScore Studio is free and good enough to replace paid notation software.**",
      miss: "**They miss smoother note entry.**",
      quotes: [
        {
          text: "I tried it first and then said, well, let me try the commercial products, they MUST be better, right? But for what I need, I actually like MuseScore better and went back to it",
          emphasis: "for what I need, I actually like MuseScore better",
          source: "Mastodon, 2026",
          href: "https://hachyderm.io/@constantorbit/117102052943709235",
        },
        {
          text: "…muse score is incredibly stubborn about making sure that you have exactly the number of notes and durations in each bar.",
          emphasis: "incredibly stubborn about making sure",
          source: "Hacker News, 2022",
          href: "https://news.ycombinator.com/item?id=33992469",
        },
      ],
    },
  ],
  questions: [
    [
      "How much does Sibelius cost?",
      "**Nothing for scores with up to eight staves.** Beyond that you’ll need one of Avid’s paid editions.\n\nIts prices and offers change, so check the page before you decide. MuseScore Studio is free at any size.",
      "Sibelius on Avid’s site",
      "https://www.avid.com/sibelius",
    ],
    [
      "I click notes in Sibelius. Is LilyPond for me?",
      "**Only if typing text suits you.** In Frescobaldi you write the notes as text in an editor, run LilyPond to make the page, and fix the text when the page is wrong.\n\nClicking a note in the page takes you to its text. People who sketch by clicking and listening usually move more easily to MuseScore Studio.",
      "Frescobaldi on GitHub",
      "https://github.com/frescobaldi/frescobaldi/blob/v4.0.8/README.md",
    ],
    [
      "Can MuseScore Studio open my Sibelius files?",
      "**No, not directly.** Open the score in Sibelius, export MusicXML, and open that.\n\nThe free edition can’t export MusicXML, so do it before a paid subscription runs out. Print the score too, so you can see what the page used to look like.",
      "MuseScore Studio’s MusicXML guide",
      "https://handbook.musescore.org/en_gb/file-management/working-with-musicxml-files",
    ],
    [
      "Why does my part need an extra page after I move it?",
      "**Different fonts and spacing push lines onto extra pages**, even when MusicXML keeps your page breaks. Adjusting staff spacing or placing manual breaks pulls the layout back.",
      "Import options for MusicXML",
      "https://handbook.musescore.org/en_gb/file-management/working-with-musicxml-files",
    ],
    [
      "Why does my clarinet part look a step too high?",
      "**It probably isn’t wrong.** For a B-flat clarinet, the written note is a whole step above the sounding pitch.\n\nMuseScore Studio can show either. Switch Concert pitch on and off before you transpose anything.",
      "Concert pitch in MuseScore Studio",
      "https://handbook.musescore.org/notation/pitch/transposition",
    ],
    [
      "Can I export every part at once?",
      "**Yes.** In MuseScore Studio, choose File > Export, pick PDF as the format and tick the parts you want. Each part becomes its own file unless you ask for them combined.",
      "Exporting from MuseScore Studio",
      "https://handbook.musescore.org/en_gb/file-management/file-export",
    ],
    [
      "Is the free version of Sibelius enough?",
      "**For writing something small and playing it back, it can be.** You get up to eight staves and two voices on each.\n\nYou can share up to ten scores online, but you can’t export a PDF, MIDI, a recording or MusicXML. Moving your music to another app takes a paid edition.",
      "What each edition includes",
      "https://resources.avid.com/SupportFiles/Sibelius/2024.3/Sibelius_Reference.pdf#page=16",
    ],
    [
      "Will my Sibelius scores survive the move?",
      "**Check lyrics and rhythms before you give players their parts.** Of 63 unusually difficult medieval scores from Sibelius, 41 matched in MuseScore Studio and two in LilyPond.\n\nDifferent fonts can also move page turns off rests, and one musician who tried round-tripping between Sibelius and MuseScore had little success.",
      "Someone who tried it both ways",
      "https://news.ycombinator.com/item?id=38460821",
    ],
    [
      "Which app kept the layout when opening MusicXML?",
      "**MuseScore Studio produced the preferred layout most often.** One AI judge saw the pages without the app names. Across 13 scores, it picked MuseScore eight times and Sibelius First five times. It rated six MuseScore layouts good, five fair and two poor. For Sibelius the counts were four good, seven fair and two poor. LilyPond produced ten PDFs. Two were good, three fair and five poor. None came first.\n\nThree files started in MuseScore. Even without them, MuseScore came first on seven of the ten remaining scores and Sibelius on three. Check the tempo as well as the layout. MuseScore dropped the word “Moderato” from one score.",
      "MusicXML import and layout results",
      "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/musicxml-layout.md",
    ],
  ],
  takeaway:
    "**Choose MuseScore Studio if you teach, arrange for a school or community group, or write for more than eight staves** without paying. Starting a new piece there is the easiest way in.\n\n**Choose LilyPond with Frescobaldi if you’re happy typing music as text** and care most about the printed page. It suits new scores better than old ones, because most scores we moved into it needed repairs.\n\n**Stay with Sibelius if a publisher, copyist or ensemble expects Sibelius files**, or your parts are already in rehearsal. Neither free app opens Sibelius files.\n\nKeep Sibelius long enough to export older scores to MusicXML while you still have a paid edition, and save PDFs too if your edition allows it.",
  method:
    "On December 28 we opened 13 MusicXML files. MuseScore Studio kept the notes, rhythms, lyrics, dynamics, keys and time signatures in all 13 and exported all 13 as PDF, MusicXML and MIDI. File 01 lost its Moderato marking. Free Sibelius First 2026.11 opened all 13. We used print preview because PDF and MusicXML export require a paid edition. We left those exports unscored. Twice, this version quit when we tried to save MIDI.\n\nLilyPond 2.24.4 produced ten PDFs. LilyPond failed on file 05 and its MusicXML converter failed on 06 and 10. We confirmed a full match only for 03 and 13. LilyPond has no MusicXML export and we didn’t check MIDI. These results apply only to imported MusicXML.\n\nOne AI judge rated layouts without knowing the app names. Excluding files 09, 10 and 11, made in MuseScore, the good, fair and poor counts were 4, 5 and 1 for MuseScore, 2, 6 and 2 for Sibelius and 2, 2 and 4 for LilyPond. MuseScore placed first seven times, Sibelius three and LilyPond none. This check didn’t change the grades.\n\nSibelius is the reference for its own format, so its Compatibility says Native. Overall leaves it out.\n\nSibelius, MuseScore Studio and LilyPond were compared on what each can do, what people say about them, what they cost and how actively the two free choices are developed. LilyPond and Frescobaldi share one row, so a month counts when either of them had a release.\n\nFeature marks come from using MuseScore Studio, from its source code and from both makers’ help pages. Apart from the MusicXML test described below, the LilyPond and Frescobaldi marks were read from their manuals, guides and source.\n\nFor the pictures, we opened a Bach chorale and a Chopin prelude in Frescobaldi on Linux. We haven’t tried the other rows ourselves, so no row is marked as tested for them. We found no parallels check in Frescobaldi’s feature list or in the LilyPond and Frescobaldi manuals and code we searched.\n\nWe leave out App Store reviews of Sibelius’s iPhone and iPad app. Complaints that are only about musescore.com, a separate site, aren’t counted against MuseScore Studio.\n\nIn a command-line check, MuseScore Studio kept the transposed notes when it reopened its own short MusicXML score.\n\nThese 63 unusually difficult scores use medieval mensural notation for 13th- and 14th-century polyphony. They were exported from Sibelius 7.5.1 as MusicXML. The scores come from Measuring Polyphony, edited and encoded by Karen Desmond (CC BY 3.0 US).\n\nOn Linux we read back MusicXML from MuseScore Studio 4.7.8 and used LilyPond 2.26.0 with its default settings. Frescobaldi imports MusicXML with the same converter, musicxml2ly. A score without a PDF failed the LilyPond check.\n\nWe checked each part and bar for missing, added or changed notes, rests, note lengths, tuplets, lyrics, directions, dynamics, keys and time signatures. For those 63 scores we didn’t judge layout, colors, ties, slurs, articulations, barlines, clefs, audio or sending edits back to Sibelius.\n\nLilyPond’s converter treated 4,857 long notes without a written note type as whole notes. MuseScore sometimes dropped a second lyric when both entries on a note had the same verse number.",
  trial: sibeliusTrial,
  additionalTrials: [sibeliusMacTrial],
};
