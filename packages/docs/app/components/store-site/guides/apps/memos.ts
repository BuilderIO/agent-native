import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const memos: AppGuide = {
  id: "memos",
  name: "Memos",
  path: "/apps/reviews/memos/",
  title: "Memos review: can a private feed replace Apple Notes in 2027?",
  description:
    "Memos is a free stream of notes that lives on your own machine. See how it handles search, shared lists, long notes and getting everything back out.",
  edition:
    "Tested December 2026 · Memos 26.11.3 · Any browser, from a computer or server you run",
  choice: "A free, open-source stream of quick notes",
  reason:
    "Memos suits people who write many short notes and want them on their own machine. **You type, press Save and carry on.**",
  window: {
    src: "/store-preview/guides/apple-notes/notes-memos.webp",
    width: 1920,
    height: 1200,
    alt: "Memos with exhibition notes, Hokusai’s Great Wave and a checklist in its stream",
  },
  slides: [
    {
      src: "/store-preview/guides/apple-notes/pictures-memos.webp",
      alt: "Memos with every attached picture shown together",
      caption: "Memos gathers every picture you’ve attached in one place.",
    },
    {
      src: "/store-preview/guides/apple-notes/list-memos.webp",
      alt: "Memos with a wall label and a table of prints",
      caption: "Memos handles tables, quotes and pictures inside a note.",
    },
  ],
  originalLead: "/store-preview/guides/apple-notes/official-apple-notes.webp",
  verdict: {
    intro:
      "Memos is for people who jot. You type in a box, press Save and move on, and everything you’ve written sits in one stream in your browser. It’s free, but it runs on a computer or server that you look after.",
    good: [
      "**Writing something down takes no decisions.** There’s no title to think up and no folder to choose. A note can still hold a checklist, a table or pictures, and a # turns any word into a tag.",
      "**Old notes are easy to find.** Search shows each matching note in full with your word highlighted, and the first few letters are enough. If you only remember roughly when you wrote it, look through the calendar. Apple Notes goes further and finds words in handwriting and photos.",
      "**You can share a note for a limited time.** Make a link that stops working after a day, a week or a month. That’s handy for showing someone a note, but not for working on it together.",
      "**You can take everything with you.** One button saves all your notes and pictures as ordinary files in a zip. Only the person who runs the server can use it. In our Store edition the button may not save the file yet, so check that it arrived.",
    ],
    bad: [
      "**It’s a poor fit for a family list.** Other people on your server can read a shared list and comment on it, but only its writer or an admin can tick things off. An admin can also read everyone’s private notes.",
      "**You do the upkeep.** Updates that break something are the most common complaint in the bug reports we read. Back up the database and attachments before each one, because the export leaves out accounts and settings. Our Store edition needs no setup, but it keeps your notes on one Mac.",
      "**Your Apple Notes won’t come with you.** Memos only imports notes that came out of Memos, so you’d copy each Apple note across by hand. It’s easier to leave the old ones where they are and start fresh.",
      "**It isn’t made for long documents.** A new server refuses any note over about 8,000 characters until you raise the limit in the settings. Even then, a stream can feel like a pile if you often go back and rework what you wrote.",
    ],
  },
  headline: "How does Memos feel next to Apple Notes?",
  body: "Apple Notes opens on folders and a list of titles. Memos opens on an empty box with your latest notes underneath, pictures and all. **You don’t name a note or pick a folder.** You type, press Save and carry on.",
  result:
    "Add a word with a # in front, and Memos turns it into a tag in the side bar.",
  snag: "If your notes are long documents that you return to and rework, the Memos stream can feel like a pile.",
  comparison: "Features",
  tradeoff:
    "Memos covers checklists, tables, pictures, tags, a calendar and search. You give up Apple Notes’ scanner, its full handwriting tools and easy shared lists.",
  compatibility: {
    heading: "Can I bring my Apple Notes into Memos?",
    body: "Not in one go. Memos has an import button, but **it only accepts notes that came out of Memos**. From Apple Notes, you copy each note across and add its pictures by hand. Consider leaving the old notes where they are and writing only new ones in Memos.",
    evidence: {
      label: "What Memos can import and export",
      href: "https://usememos.com/docs/usage/export-import",
    },
  },
  takeaway:
    "**Switch to Memos if you write many short notes, want them on your own machine and don’t mind looking after it.** Stay with Apple Notes if you share lists with family, scan paper, write by hand or want notes on an iPhone with nothing to set up.",
  feedback:
    "Memos has no overall grade yet, because its speed hasn’t been measured. There isn’t enough feedback in any one place to grade that either. Most of what we read comes from its public list of bug reports, where people go when something breaks.",
  original: "apple-notes",
  studies: {},
  stories: [
    {
      kind: "images",
      id: "finding-a-note-in-memos",
      heading: "Can I find a note months later in Memos?",
      body: "Yes, and it’s one of the best things about Memos. Search shows whole notes with your word highlighted, and the first few letters are enough. **When you’ve forgotten the words but remember the week, the Memos calendar shows what you wrote each day.** There are no ordinary folders to browse, so add tags as you go. Apple Notes also finds words in handwriting and photos.",
      images: [
        {
          label: "Memos search",
          src: "/store-preview/guides/apple-notes/search-memos.webp",
          alt: "Memos showing notes that contain Fuji, with the word highlighted",
        },
        {
          label: "Memos calendar",
          src: "/store-preview/guides/apple-notes/calendar-memos.webp",
          alt: "Memos with a month of days, and one day showing its notes and two small prints",
        },
      ],
      credit: [
        {
          text: "Prints by Katsushika Hokusai, The Metropolitan Museum of Art",
          href: "https://www.metmuseum.org/art/collection/search/45434",
        },
      ],
    },
    {
      kind: "images",
      id: "sharing-a-list-in-memos",
      heading: "Can I share a list with someone in Memos?",
      body: "Most people can read it, but not tick it off. This is where Memos struggles. Other people on your server can open a note you share and comment on it, but **only the person who wrote the list, or an admin of the server, can tick things off**. An admin can read every private note, too. In Apple Notes, the people you invite can edit. Memos is better at showing someone a note, with a link that can stop working after a day, a week or a month.",
      images: [
        {
          label: "Memos shared checklist",
          src: "/store-preview/guides/apple-notes/shared-list-memos.webp",
          alt: "A shared checklist in Memos as the other person sees it, with a button to comment",
        },
        {
          label: "Apple Notes, a shared trip plan",
          src: "/store-preview/guides/apple-notes/official-apple-notes.webp",
          alt: "Apple Notes on an iPad with a shared camping trip plan and its checklist",
        },
      ],
      credit: [
        {
          text: "Another person’s report about shared lists in Memos",
          href: "https://github.com/usememos/memos/issues/5994",
        },
        " · ",
        {
          text: "How sharing works in Memos",
          href: "https://usememos.com/docs/usage/sharing",
        },
        " · ",
        {
          text: "Apple Notes picture by Apple",
          href: "https://apps.apple.com/us/app/notes/id1110145109",
        },
      ],
    },
    {
      kind: "images",
      id: "long-notes-in-memos",
      heading: "Can I write long notes in Memos?",
      body: "Not until you change a setting. A new server accepts about 8,000 characters in a note, or a few printed pages, and Memos refuses to save anything longer. **Your text stays in the box, so nothing is lost**, but you have to shorten it or raise the limit in the settings. Do that on the first day if you write meeting notes or drafts.",
      images: [
        {
          label: "Memos length limit",
          src: "/store-preview/guides/apple-notes/long-note-memos.webp",
          alt: "Memos with a long passage in the writing box and a message that it’s over the 8 KB limit",
        },
      ],
      credit: ["Text from Moby-Dick by Herman Melville, public domain"],
    },
    {
      kind: "images",
      id: "taking-notes-out-of-memos",
      heading: "Can I take everything out of Memos again?",
      body: "Yes, more easily than from Apple Notes. **One button saves every note you wrote, with its pictures, in a single zip.** Each note in it is an ordinary text file. Only the person who runs the Memos server can export, so if a friend hosts yours, you’ll have to ask. In the edition from our Store, the button may not save the file yet, so check that it really arrived.",
      images: [
        {
          label: "Memos export",
          src: "/store-preview/guides/apple-notes/export-memos.webp",
          alt: "The Export and Import page in Memos, with one button to export every memo",
        },
      ],
      credit: [
        {
          text: "What the Memos export includes",
          href: "https://usememos.com/docs/usage/export-import",
        },
        " · ",
        {
          text: "Apple’s guide to exporting notes",
          href: "https://support.apple.com/guide/notes/import-export-and-print-notes-not201900c07/mac",
        },
      ],
    },
  ],
  questions: [
    [
      "Is Memos free?",
      "Yes, all of it. You only pay for a server if you decide to rent one.",
      "Memos pricing",
      "https://usememos.com/pricing",
    ],
    [
      "Does Memos work on my phone?",
      "Yes, in the phone’s browser, as long as the phone can reach the computer Memos runs on. Away from home, that takes a rented server or a private network. Other people also make phone apps for it, such as Moe Memos, which works offline. We used it only on a computer. One person says placing the cursor on their Android phone is unreliable.",
      "Moe Memos, a phone app made by other people",
      "https://github.com/mudkipme/MoeMemos",
    ],
    [
      "Do I need a server for Memos?",
      "You need a computer to run it on, and your own will do. You install it with Docker or as a program you start yourself. The edition in our Store keeps notes on one Mac with nothing to set up. Its export button may not work there, so check that the file really arrived.",
      "Memos in our Store",
      "https://www.agent-native.com/apps/store/memos/",
    ],
    [
      "Do Memos updates go smoothly?",
      "Not always. One person couldn’t open Memos after skipping a version it required. Most of the update complaints we read name an older version. Back up the database and attachments, and read the upgrade guide before each update. The export button isn’t a full backup, because it leaves out accounts and settings.",
      "Memos’s upgrade guide",
      "https://usememos.com/docs/operations/upgrade",
    ],
    [
      "Can Memos scan paper or take handwriting?",
      "You can draw a sketch, mark up a picture or attach a photo of a page. We haven’t tried the drawing tools, and we found no scanner in Memos’s guide. Apple Notes does both.",
      "Drawings and attachments in Memos",
      "https://usememos.com/docs/usage/attachments",
    ],
  ],
  notes: {
    "own-server": "",
    "shared-list":
      "In Memos, people can read a shared note and comment on it. Only its writer or an admin of the server can change it.",
    scan: "Apple Notes scans with an iPhone or iPad. In Memos, you can add a photo.",
    "lock-note":
      "In Memos, new notes start private, except in a shared space, where its members can see them. Whoever runs the server can read them all.",
    handwriting:
      "In Memos, you draw in a separate sketch or on a picture, not in the note itself. We haven’t tried it.",
    "import-folder":
      "Apple Notes can import a whole folder of Markdown files. Memos only accepts notes that came out of Memos.",
    "save-all":
      "Apple’s guide describes exporting one note at a time. Memos puts every note and picture in one zip.",
    "open-source": "",
    "record-audio":
      "Apple Notes also writes out what was said. Memos can too, if its admin connects an AI service.",
  },
  method: [
    [
      "We ran Memos 26.11.3 on a Mac in December 2026 and used it in a browser. We shared a note with a second person on the same server, tried notes on both sides of the length limit, and opened the export to check that every note and picture was there. For search we loaded 2,432 pages of public documentation. We haven’t used Apple Notes for this review. What we say about it comes from ",
      {
        text: "Apple’s guide",
        href: "https://support.apple.com/guide/notes/welcome/mac",
      },
      ", and its pictures are Apple’s own.",
    ],
    [
      "The exhibition is a sample plan. The prints are by Katsushika Hokusai, from ",
      {
        text: "The Met’s Open Access collection",
        href: "https://www.metmuseum.org/art/collection/search/45434",
      },
      ".",
    ],
  ],
};
