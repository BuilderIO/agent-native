import { appleNotesPerformance } from "../apple-notes-performance";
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
  slides: [],
  originalLead: "/store-preview/guides/apple-notes/notes-checklist-photo.webp",
  verdict: {
    intro:
      "**Memos is a free notebook for people who save lots of short notes and find them by tag or search.** Choose it for personal lists and ideas, and keep Apple Notes if your family needs to tick off items together.",
    good: [
      "**Keep a recipe and its shopping list together.** A note can hold a checklist, a table and pictures.",
      "**Narrow a search with tags.** Add #dinner to a recipe, then search within that tag for an ingredient.",
      "**You can share a note for a limited time.** Make a link that stops working after a day, a week or a month. That’s handy for showing someone a note, but not for working on it together.",
      "**You can read the files outside Memos.** The export format stores notes as Markdown files and attachments separately.",
    ],
    bad: [
      "**Keep the family list in Apple Notes.** One Memos user reported that people they shared a checklist with couldn’t tick off items.",
      "**Choose a server you trust.** Its operator can read even notes marked private, and running your own means managing updates and backups.",
      "**Keep your Apple Notes for now.** We found no way to bring them in on Memos’ import page. Try it with new notes before moving your archive.",
    ],
  },
  headline: "How does Memos feel next to Apple Notes?",
  body: "**Apple Notes users can keep using tags, but there are no folders to choose from.** A recipe tagged #dinner and #vegetarian appears under both headings in the same stream.",
  result:
    "In Memos the tags sit in the sidebar, alongside a single stream of notes.",
  snag: "If you use folders to separate work from home, think about how you’d find those notes by tag instead.",
  comparison: "Features",
  tradeoff:
    "**You can keep a photo of a page in Memos.** We found no scanner in its guide.\n\nThe guide describes drawing in a separate sketch or on a picture, which we haven’t tried.\n\nApple Notes lets you scan paper and write directly in a note.",
  performance: appleNotesPerformance.summary,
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
            { status: "missing", text: "Doesn’t open them" },
            "Memos’ import page takes only a ZIP file exported by Memos. We tried 10 published Markdown notes from Apple Notes on Linux and it refused every one as not a ZIP file. You can paste one note at a time into its editor instead, and the text saves.",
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
    body: "**The Agent-Native version needs no setup**, but it keeps your notes on one Mac. Its export button may not work there.\n\nEven if a message says the export started, look for the ZIP file in your downloads before you rely on it. You can also use Copy Content for a note’s text, but save photos and other files separately.",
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
      heading: "Can I find an old note quickly?",
      blocks: [
        {
          text: [
            "**A word or a tag is often enough.** Search highlights matching words, so you can tell similar notes apart without opening each one.",
          ],
        },
        {
          images: [
            {
              label: "Memos in Agent-Native",
              src: "/store-preview/guides/memos/memos-search.webp",
              alt: "Memos inside Agent-Native filtered to “notebook”, showing matching stationery-shop notes with the term highlighted and tags in the sidebar",
              width: 1572,
              height: 1012,
            },
          ],
        },
        {
          text: [
            "For a few short notes you look up occasionally, a stream works well. If you keep revising the same long documents, Apple Notes’ folders make it easier to return to them.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "organize-by-tag",
      heading: "How well does Memos keep notes organized?",
      blocks: [
        {
          text: [
            "**Memos works well when a note belongs in more than one place.** A garden checklist can sit under both the project and the season. You only have one list to keep up to date.",
          ],
        },
        {
          images: [
            {
              label: "Memos",
              src: "/store-preview/guides/memos/memos-notes.png",
              alt: "Memos with one note, Balcony garden, first jobs, a checklist of three tasks and the tags garden and spring in the sidebar",
              width: 2880,
              height: 1800,
            },
            {
              label: "Apple Notes",
              src: "/store-preview/guides/apple-notes/notes-tags-photo.webp",
              alt: "Apple Notes with #coast and #packing selected and two matching notes, Friday at the shore and Saturday picnic",
              width: 2032,
              height: 1072,
            },
          ],
        },
        {
          text: [
            "Apple Notes lets you narrow a search with several tags too. If you also need separate folders for work and home, Apple Notes gives you both.",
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
            "**If you run Memos yourself, your phone can reach your notes only while the server is on.** Your own computer can do the job.",
          ],
        },
        {
          text: [
            "**Back up the database and attachments before updating.** A normal export leaves out accounts and settings.",
          ],
        },
        {
          text: [
            "Read the upgrade guide before skipping a release. One user couldn’t open Memos after missing a required version.",
          ],
        },
        {
          text: [
            "The Agent-Native version avoids the setup, but your notes stay on one Mac. If you export them, check that the file actually arrived.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "share-a-list",
      heading: "Can I use Memos for a family checklist?",
      blocks: [
        {
          text: [
            "**Keep a shared packing list in Apple Notes.** Memos is fine for your own errands, but a family needs to see what someone else has already packed.",
          ],
        },
        {
          images: [
            {
              label: "Apple Notes",
              src: "/store-preview/guides/apple-notes/notes-checklist-photo.webp",
              alt: "Apple Notes on a Mac showing a checklist with two items ticked above a lighthouse photo",
              width: 2032,
              height: 1072,
            },
          ],
        },
        {
          text: [
            "One Memos user said the people they shared a checklist with couldn’t tick off items. A link works better when your family only needs to read the list. You can set it to expire after a day, a week or a month.",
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
      "**Your own computer can run Memos.** Install it with Docker or start the program yourself.\n\nThe version Get installs needs no setup but keeps your notes on one Mac. Check Downloads after exporting, because the ZIP file may never arrive.",
      "Memos in Apps & Mods",
      "https://www.agent-native.com/apps/store/memos/",
    ],
    [
      "Do Memos updates go smoothly?",
      "**Check the upgrade guide first.** One person couldn’t open Memos after skipping a required release.\n\nBack up the database and attachments before updating. The export alone leaves out accounts and settings.",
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
      "The highlighted search results are from Agent-Native. On Linux, Memos rejected all ten published Markdown notes from Apple Notes because its importer expects a Memos ZIP file.",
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
};
