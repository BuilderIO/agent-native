import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const memos: AppGuide = {
  id: "memos",
  name: "Memos",
  path: "/apps/reviews/memos/",
  opensWithClip: true,
  title: "Memos review: Can a private feed replace Apple Notes in 2027?",
  description:
    "Memos is a private stream of short notes with checklists, tables and tags, on a computer or server you run. See what moving Apple Notes over involves.",
  edition:
    "December 2026 · Memos 26.11.3 · Any browser, from a computer or server you run",
  choice: "A free, open-source stream of quick notes",
  reason:
    "Write short notes with checklists, pictures and several tags, and keep them on a machine you run.",
  slides: [
    {
      src: "/store-preview/guides/memos/memos-notes.png",
      alt: "Memos with one note, Balcony garden, first jobs, a checklist of three tasks and the tags garden and spring in the sidebar",
      caption: "Memos 26.11.3 with a made-up note.",
      width: 2880,
      height: 1800,
    },
    {
      src: "/store-preview/guides/memos/memos-search.webp",
      alt: "Memos inside Agent-Native filtered to “notebook”, showing matching stationery-shop notes with the term highlighted and tags in the sidebar",
      width: 1572,
      height: 1012,
    },
  ],
  originalLead: "/store-preview/guides/apple-notes/notes-checklist-photo.webp",
  verdict: {
    intro:
      "Memos is a stream of short notes with checklists and tags, free to run on a computer or server you look after. We found no way to import Apple Notes, and one user reported that people they shared a checklist with couldn’t tick off items.",
    good: [
      "**Keep a recipe and its shopping list together.** A note can hold a checklist, a table and pictures.",
      "**Narrow a search with tags.** Add #dinner to a recipe, then search within that tag for an ingredient.",
      "**You can share a note for a limited time.** Make a link that stops working after a day, a week or a month. That’s handy for showing someone a note, but not for working on it together.",
      "**You can read the files outside Memos.** The export format stores notes as Markdown files and attachments separately.",
    ],
    bad: [
      "**Keep the family list in Apple Notes.** One Memos user reported that people they shared a checklist with couldn’t tick off items.",
      "**You do the upkeep.** Back up the database and attachments before each update, because the export leaves out accounts and settings. The Agent-Native version needs no setup, but it keeps your notes on one Mac.",
      "**Keep your Apple Notes for now.** We found no way to bring them in on Memos’ import page. Try it with new notes before moving your archive.",
    ],
  },
  headline: "How does Memos feel next to Apple Notes?",
  body: "**Memos sorts with tags instead of folders.** Apple Notes has both. In Memos, your notes run in one stream, and a recipe tagged #dinner and #vegetarian turns up under either tag.",
  result:
    "Add a word with a # in front, and Memos turns it into a tag in the sidebar.",
  snag: "If your notes are long documents that you return to and rework, the Memos stream can feel like a pile.",
  comparison: "Features",
  tradeoff:
    "Memos covers checklists, tables, pictures, tags and search. You give up Apple Notes’ scanner, its full handwriting tools and easy shared lists.",
  compatibility: {
    heading: "Can I bring my Apple Notes into Memos?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Start with new short notes, and keep your Apple Notes archive where it is.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Notes from Apple Notes",
          cells: [
            { status: "unknown", text: "No import found" },
            "Memos’ import page asks for a ZIP file exported by Memos. We found no way there to bring in a note from Apple Notes.",
          ],
        },
        {
          app: "Notes exported from Memos",
          cells: [
            { status: "partial", text: "Markdown and attachments" },
            "The export format stores notes as Markdown files and attachments separately. It leaves out accounts and settings, so back up the database and attachments before each update.",
          ],
        },
      ],
    },
    body: "**The Agent-Native version needs no setup**, but it keeps your notes on one Mac. Its export button may not work there, so check that the file really arrived.",
    evidence: {
      label: "What Memos can import and export",
      href: "https://usememos.com/docs/usage/export-import",
    },
  },
  takeaway:
    "**Switch to Memos if you write many short notes, want them on your own machine and don’t mind looking after it.** Stay with Apple Notes if you share lists with family, scan paper, write by hand or want notes on an iPhone with nothing to set up.",
  feedback:
    "Memos’ public list of bug reports is never scored, because people go there when something breaks.",
  original: "apple-notes",
  stories: [
    {
      kind: "story",
      id: "find-a-note",
      heading: "Is Memos good for finding an old note?",
      blocks: [
        {
          text: [
            "**Yes, if you remember to tag things.** One note can carry several tags, so you can search for an ingredient within #dinner. Apple Notes has tags too, so this alone isn’t a reason to switch.",
          ],
        },
        {
          text: [
            "Memos suits short notes you look up now and then. If you return to the same long documents and rework them, a stream of notes can feel like a pile, and Apple Notes’ folders are easier to live with.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "share-a-list",
      heading: "Can you share a list with your family?",
      blocks: [
        {
          text: [
            "**Keep that one in Apple Notes.** One Memos user reported that people they shared a checklist with couldn’t tick off items, which defeats the point of a shopping list.",
          ],
        },
        {
          text: [
            "Sharing a note to read is a better fit. You can make a link that stops working after a day, a week or a month.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "look-after-memos",
      heading: "How much work is it to run Memos?",
      blocks: [
        {
          text: [
            "**More than Apple Notes, which asks nothing of you.** You need a computer that stays on, and your phone can’t reach your notes when it’s off. Back up the database and attachments before each update, because the export leaves out accounts and settings. One person couldn’t open Memos after skipping a version it required.",
          ],
        },
        {
          text: [
            "The Agent-Native version avoids the setup, but it keeps your notes on one Mac.",
          ],
        },
      ],
    },
  ],
  studies: {},
  questions: [
    [
      "Is Memos free?",
      "Yes, all of it. You only pay for a server if you decide to rent one.",
      "Memos pricing",
      "https://usememos.com/pricing",
    ],
    [
      "Does Memos work on my phone?",
      "Yes, in the phone’s browser, as long as the phone can reach the computer Memos runs on. If that computer is off, your browser can’t reach your notes. Other people also make phone apps for it, such as Moe Memos, which works offline.",
      "Moe Memos, a phone app made by other people",
      "https://github.com/mudkipme/MoeMemos",
    ],
    [
      "Do I need a server for Memos?",
      "You need a computer to run it on, and your own will do. You install it with Docker or as a program you start yourself. The Agent-Native version keeps notes on one Mac with nothing to set up. Its export button may not work there, so check that the file really arrived.",
      "Memos in Apps & Mods",
      "https://www.agent-native.com/apps/store/memos/",
    ],
    [
      "Do Memos updates go smoothly?",
      "Not always. One person couldn’t open Memos after skipping a version it required. Back up the database and attachments, and read the upgrade guide before each update. The export button isn’t a full backup, because it leaves out accounts and settings.",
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
      "One Memos user reported that people they shared a checklist with couldn’t tick off items.",
    scan: "Apple Notes scans with an iPhone or iPad. In Memos, you can add a photo.",
    "lock-note":
      "The person who runs a Memos server can read private notes on it.",
    handwriting:
      "In Memos, you draw in a separate sketch or on a picture, not in the note itself. We haven’t tried it.",
    "import-folder":
      "Apple’s guide says Notes can import a whole folder of Markdown files. Memos documents how to restore its own backups.",
    "save-all":
      "Apple’s guide describes exporting one note at a time. The Memos export format uses Markdown files for notes and separate files for attachments.",
    "open-source": "",
    "record-audio":
      "Apple Notes also writes out what was said. Memos can too, if its admin connects an AI service.",
  },
  method: [
    [
      "We removed Apple Notes’ Features grade because we couldn’t confirm Windows and Linux use, offline use, or keeping notes on your own server.",
    ],
    [
      "We removed the Development grade for Apple Notes because Apple’s security updates date macOS releases without saying when Notes changed.",
    ],
    [
      "For Memos we used its documentation, published code and user reports. We tried importing files into Apple Notes and made a sample checklist on a Mac. We also used ",
      {
        text: "Apple’s App Store description of Notes",
        href: "https://apps.apple.com/us/app/notes/id1110145109",
      },
      " and its Mac import and export guide.",
    ],
  ],
  credits: [
    {
      text: "The screenshots show our own made-up notes in Memos 26.11.3, the Agent-Native version of Memos, and Apple Notes 4.13.",
    },
  ],
};
