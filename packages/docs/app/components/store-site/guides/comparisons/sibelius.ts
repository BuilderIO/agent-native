import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const sibelius: GuideData = {
  slug: "sibelius",
  grid: {
    apps: ["Sibelius", "MuseScore Studio"],
    rows: [
      {
        id: "musicxml",
        name: "Sharing scores as MusicXML",
        values: ["verified", "verified"],
        note: "The notes travel well. Check spacing and page turns afterwards. In Sibelius you need a paid edition to export MusicXML. The free one can only open it.",
        sources: [
          "https://resources.avid.com/SupportFiles/Sibelius/2024.3/Sibelius_Reference.pdf#page=16",
          "https://handbook.musescore.org/en_gb/file-management/working-with-musicxml-files",
        ],
      },
      {
        id: "parts",
        name: "Parts linked to the score",
        values: ["verified", "verified"],
        note: "MuseScore Studio creates parts by itself. In Sibelius, Artist has limited part editing and Ultimate has the full controls. Avid’s own pages disagree on whether the free edition can edit parts at all.",
        sources: [
          "https://resources.avid.com/SupportFiles/Sibelius/2024.3/Sibelius_Reference.pdf#page=16",
          "https://handbook.musescore.org/en_gb/basics/parts",
        ],
      },
      {
        id: "breaks",
        name: "Choosing page and line breaks",
        values: ["verified", "verified"],
        note: "Put a break after a rest to keep a page turn out of a difficult passage.",
        sources: [
          "https://www.avid.com/sibelius/comparison",
          "https://handbook.musescore.org/formatting/systems-and-horizontal-spacing",
        ],
      },
      {
        id: "midi-entry",
        name: "MIDI keyboard entry",
        values: ["verified", "verified"],
        note: "MuseScore Studio takes pitches one at a time or as you play. Sibelius calls playing along Flexi-time.",
        sources: [
          "https://resources.avid.com/SupportFiles/Sibelius/2024.3/Sibelius_Reference.pdf#page=285",
          "https://handbook.musescore.org/en_gb/basics/alternative-note-input-methods",
        ],
      },
      {
        id: "pdf-parts",
        name: "Printing parts as PDF",
        values: ["verified", "verified"],
        note: "MuseScore Studio can export every part as its own file in one pass. The free edition of Sibelius can’t export a PDF. Avid’s own pages disagree on whether Sibelius Artist can, so check before you buy it.",
        sources: [
          "https://resources.avid.com/SupportFiles/Sibelius/2024.3/Sibelius_Reference.pdf#page=16",
          "https://handbook.musescore.org/en_gb/basics/parts",
        ],
      },
      {
        id: "midi-export",
        name: "Sharing a MIDI file",
        values: ["verified", "verified"],
        note: "In Sibelius this takes a paid edition.",
        sources: [
          "https://resources.avid.com/SupportFiles/Sibelius/2024.3/Sibelius_Reference.pdf#page=16",
          "https://handbook.musescore.org/en_gb/file-management/file-export",
        ],
      },
      {
        id: "audio-export",
        name: "Practice recordings as MP3 or WAV",
        values: ["verified", "verified"],
        note: "In Sibelius this takes a paid edition.",
        sources: [
          "https://resources.avid.com/SupportFiles/Sibelius/2024.3/Sibelius_Reference.pdf#page=16",
          "https://handbook.musescore.org/en_gb/file-management/file-export",
        ],
      },
      {
        id: "sib-files",
        name: "Opening Sibelius files",
        values: ["verified", "missing"],
        note: "Open the score in a paid edition of Sibelius, export MusicXML, and open that in MuseScore Studio.",
        sources: [
          "https://resources.avid.com/SupportFiles/Sibelius/2024.3/Sibelius_Reference.pdf#page=16",
          "https://github.com/musescore/MuseScore/blob/v4.7.8/README.md",
        ],
      },
      {
        id: "free-staves",
        name: "More than eight staves for free",
        values: ["missing", "verified"],
        note: "Sibelius First edits scores with up to eight staves.",
        sources: [
          "https://resources.avid.com/SupportFiles/Sibelius/2025.10/Whats_New_in_Sibelius.pdf",
          "https://musescore.org/en/handbook/musescore-product-description",
        ],
      },
      {
        id: "linux",
        name: "Runs on Linux",
        values: ["missing", "verified"],
        note: "",
        sources: [
          "https://www.avid.com/sibelius/comparison",
          "https://musescore.org/en/download",
        ],
      },
      {
        id: "page-turns",
        name: "Warns about awkward page turns",
        values: ["verified", "mod"],
        note: "Sibelius Ultimate can break the page after a rest by itself and print a warning where a turn is hard. In MuseScore Studio, the Check page turns mod jumps to every page where a player has too little rest.",
        sources: [
          "https://resources.avid.com/SupportFiles/Sibelius/2024.3/Sibelius_Reference.pdf#page=660",
          "https://www.agent-native.com/apps/store/musescore/",
        ],
        mod: "musescore-check-page-turns",
      },
      {
        id: "parallels",
        name: "Finds parallel fifths and octaves",
        values: ["verified", "mod"],
        note: "Sibelius does this with a plug-in that comes with its Ultimate edition. In MuseScore Studio, the Find parallels mod steps through them between two parts.",
        sources: [
          "https://resources.avid.com/SupportFiles/Sibelius/2024.3/Sibelius_Reference.pdf",
          "https://www.agent-native.com/apps/store/musescore/",
        ],
        mod: "musescore-find-parallels",
      },
    ],
  },
  feedback: [
    {
      name: "Sibelius",
      love: "**People love how well Sibelius fits their hands** once they’ve learned it, and how quickly they can put notes in from the keyboard.",
      miss: "**They miss easy access to what they paid for.** License and sign-in trouble comes up on the desktop. Most other complaints are about the iPhone and iPad app, which people say crashes and loses work.",
      quotes: [
        {
          text: "I work in Sibelius. I’ve tried many other IDEs (MuseScore, Finale, etc) and Sibelius is the most flexible with the most intuitive interface IMO",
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
      love: "**People love that MuseScore Studio is free and good enough to replace paid notation software.** They also praise how easy it is to learn and how its free sounds play back.",
      miss: "**They miss smoother note entry.** You’ll also see people complain about subscriptions on musescore.com. That’s a separate sheet music site, and you don’t need it for the app.",
      quotes: [
        {
          text: "Started using MuseScore since Finale announced its end-of-life plans and I wish I made the switch sooner. Just as easy to use as any of the big paid notation software while also being completely free",
          source: "Bluesky, 2025",
          href: "https://bsky.app/profile/jamesareillymusic.bsky.social/post/3lfzshx5sds2h",
        },
        {
          text: "Honestly amazed at how good musescore has become. The design is good, it’s easy to use, honestly a gamechanger for how I interact with sheet music",
          source: "Bluesky, 2025",
          href: "https://bsky.app/profile/transgirlonfire.bsky.social/post/3lzoyoyz5dc2f",
        },
        {
          text: "Visually it looks fine, industry standard, but note entry and editing is weirdly cumbersome",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/iamed2.bsky.social/post/3mo7xht2vj22x",
        },
        {
          text: "I love their composing software but absolutely cannot stand the music sharing site. The fact that now pressing full screen on a score is NOT full screen just so MS can promote “other versions of this score” is so stupid",
          source: "Bluesky, 2025",
          href: "https://bsky.app/profile/ericlbacon.bsky.social/post/3lh2nbnj3yk2w",
        },
      ],
    },
  ],
  questions: [
    [
      "How much does Sibelius cost?",
      "**Nothing for scores with up to eight staves.** Beyond that you’ll need one of Avid’s paid editions. Its prices and offers change, so check the page before you decide. MuseScore Studio is free at any size.",
      "Sibelius on Avid’s site",
      "https://www.avid.com/sibelius",
    ],
    [
      "Can MuseScore Studio open my Sibelius files?",
      "**No, not directly.** Open the score in Sibelius, export MusicXML, and open that. The free edition can’t export MusicXML, so do it before a paid subscription runs out. Print the score too, so you can see what the page used to look like.",
      "MuseScore Studio’s MusicXML guide",
      "https://handbook.musescore.org/en_gb/file-management/working-with-musicxml-files",
    ],
    [
      "Why does my part need an extra page after I move it?",
      "**The spacing changed.** MuseScore Studio keeps the page breaks from a MusicXML file, but different fonts and spacing can still push a line onto a new page. Compare it with the old printout, then adjust the staff spacing or add your own breaks.",
      "Import options for MusicXML",
      "https://handbook.musescore.org/en_gb/file-management/working-with-musicxml-files",
    ],
    [
      "Why does my clarinet part look a step too high?",
      "**It probably isn’t wrong.** Clarinets read higher than they sound, and MuseScore Studio can show either. Switch Concert pitch on and off before you transpose anything.",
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
      "**For writing something small and playing it back, it can be.** You get up to eight staves and two voices on each. You can share up to ten scores online, but you can’t export a PDF, MIDI, a recording or MusicXML. Moving your music to another app takes a paid edition.",
      "What each edition includes",
      "https://resources.avid.com/SupportFiles/Sibelius/2024.3/Sibelius_Reference.pdf#page=16",
    ],
    [
      "Will my Sibelius scores survive the move?",
      "**The notes should. The page needs checking.** Export MusicXML from a paid edition of Sibelius, because the free one can’t, and open it in MuseScore Studio. The format carries the notes, and a score you transpose in MuseScore Studio keeps its new notes when it’s saved and opened again. **Page turns are the real risk**, because spacing changes, and a turn that fell on a rest can land in the middle of a phrase.\n\nSo don’t move a concert the week before. Keep the printed Sibelius parts for anything already in rehearsal, and put the old printout or PDF beside the new part before you hand it out. One person who has tried it in both directions had little success, so test one real score before you commit.",
      "Someone who tried it both ways",
      "https://news.ycombinator.com/item?id=38460821",
    ],
  ],
  takeaway:
    "**Choose MuseScore Studio** if you teach, arrange for a school or community group, or write for more than eight staves and don’t want to pay for it. Starting a new piece there is the easy way in.\n\n**Stay with Sibelius** if a publisher, copyist or ensemble expects Sibelius files, or your parts are already approved and in rehearsal.\n\n**Keep both for a while** if you have a shelf of old scores. Export each one to MusicXML while you still have a paid edition, and to PDF too if your edition can.",
  method:
    "Sibelius and MuseScore Studio were compared on what each can do, what people say about them, what they cost and how actively MuseScore Studio is developed. Feature marks come from using MuseScore Studio, from its source code and from both makers’ help pages. App Store reviews of Sibelius’s iPhone and iPad app don’t count toward user feedback. Complaints that are only about musescore.com, a separate site, aren’t counted against MuseScore Studio.\n\nPerformance has no grade because the demanding jobs haven’t been timed on one Mac: opening a long quartet, transposing all of it and exporting a PDF. Moving real scores from Sibelius to MuseScore Studio and back hasn’t been graded either.",
};
