import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const onenoteAlternatives: AlternativesGuide = {
  slug: "onenote",
  lead: "OneNote is the notebook many of us started in and never left. It’s free, it lets you write anywhere on the page, and it’s on your phone, tablet and computer. The trouble begins when you want to leave. Years of notes sit in a format that few other apps can read.",
  overview:
    "NoteCraft opens OneNote notebooks and turns them into ordinary folders on your computer, in a layout you’ll recognize at once. AFFiNE is the more modern choice, with documents and whiteboards in one place. **NoteCraft is the way out for old notebooks. It’s also young enough that you should keep the originals.**",
  original: {
    intro:
      "OneNote is a free notebook with sections and pages, where you can type, draw or drop something anywhere.",
    slides: [
      {
        src: "/store-preview/guides/onenote/official-onenote.webp",
        alt: "OneNote for Mac with handwritten notes around a hummingbird diagram",
        caption:
          "OneNote, handwriting over a diagram. Used with permission from Microsoft.",
        source:
          "https://support.microsoft.com/en-us/onenote/media/on16-onenote2016-mac-screenshot.png",
      },
    ],
    review: {
      intro:
        "OneNote feels like a ring binder with no lines on the paper. You open a notebook, pick a colored section, then a page, and put words, pictures or pen marks wherever there’s room. It saves on its own, and the same notebook opens on your phone and your other computers.",
      good: [
        "**One search covers everything you’ve kept.** It looks through all your notebooks at once, including words inside photos and in your own handwriting. People use it as a filing cabinet for exactly that reason.",
        "**Handwriting and typing share the page.** You can write over a lecture slide, circle something in red and record the talk beside it. For classes and meetings, people find that hard to replace.",
        "**It keeps up with you for years.** One person has kept the same notebook for 20 years and says it stays in step on their computers and phone.",
      ],
      bad: [
        "**Getting a whole notebook out takes some work.** The website exports personal notebooks only. One from work or school has to go through OneNote for Windows. On a Mac, you’d copy its sections into a personal notebook first.",
        "**Syncing can let you down.** People describe notes stuck on one device, pages that turn read-only and, for a few, lost work. After glitches and crashes, it’s the complaint that comes up most.",
        "**All that freedom can turn into a mess.** With text boxes anywhere and pages inside sections inside notebooks, some people never find a system that sticks.",
      ],
      quotes: [
        {
          kind: "good",
          text: "OneNote has been my prep tool for over 10 years. I love the flexibility of where I can put text",
          source: "Bluesky, 2025",
          url: "https://bsky.app/profile/dnaphil.bsky.social/post/3lgeoqksvy22f",
        },
        {
          kind: "bad",
          text: "I've never gotten OneNote to work for me. I can't get organized within it. It seems to always turn into a mess, and I've tried many times",
          source: "Hacker News, 2024",
          url: "https://news.ycombinator.com/item?id=41001980",
        },
        {
          kind: "bad",
          text: "I used OneNote for some time but I realized there is a lock-in because it saves its notes in its proprietary format.",
          source: "Hacker News, 2024",
          url: "https://news.ycombinator.com/item?id=40956193",
        },
        {
          kind: "good",
          text: "My life is in there - 20 years worth of todos, lists, thoughts, ideas, etc.. always evolving, perfectly synchronized across computers and mobile",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=46236948",
        },
      ],
      questions: [
        {
          q: "Is OneNote being shut down?",
          a: "No. Only the old “OneNote for Windows 10” app has ended, in October 2025. You can still read and export notes there, but not edit them. The app now simply called OneNote carries on.",
          sources: [
            [
              "Microsoft’s help page",
              "https://support.microsoft.com/en-us/office/what-is-happening-to-onenote-for-windows-10-2b453bfe-66bc-4ab2-9118-01e7eb54d2d6",
            ],
          ],
        },
        {
          q: "If I export a OneNote notebook, can I open it again later?",
          a: "Yes. In OneNote itself, that only works on a Windows computer, because Microsoft has retired the import button on the website. NoteCraft’s desktop app can also convert OneNote section files and notebook packages.",
          sources: [
            [
              "Microsoft’s help page",
              "https://support.microsoft.com/en-us/onenote/export-and-import-onenote-notebooks",
            ],
          ],
        },
        {
          q: "Can OneNote turn my handwriting into text on a Mac?",
          a: "No. You can write and draw in OneNote for Mac, but turning that into typed text isn’t offered there.",
          sources: [
            [
              "Microsoft’s help page",
              "https://support.microsoft.com/en-us/office/draw-and-annotate-with-ink-in-onenote-for-mac-07dcdd04-140c-4e1e-9e01-ed40938f21a9",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    notecraft: {
      intro:
        "NoteCraft is a free notebook app that looks and works much like OneNote, with your notes in ordinary folders.",
      slides: [
        {
          src: "/store-preview/guides/onenote/page-notecraft.webp",
          alt: "NoteCraft with two Hokusai prints, typed notes and “hang higher” written in red pen on one page",
          caption: "NoteCraft, two prints on one page with a handwritten note.",
        },
        {
          src: "/store-preview/guides/onenote/anywhere-notecraft.webp",
          alt: "NoteCraft with a new text box in an empty part of a page of prints",
          caption: "NoteCraft, typing in an empty part of the page.",
        },
        {
          src: "/store-preview/guides/onenote/checklist-notecraft.webp",
          alt: "NoteCraft with a checklist, Hokusai’s Great Wave and a table of prints",
          caption: "NoteCraft, a checklist, a picture and a table.",
        },
        {
          src: "/store-preview/guides/onenote/search-notecraft.webp",
          alt: "NoteCraft with five search results for “mountain” beside a page",
          caption: "NoteCraft, searching every notebook for “mountain”.",
        },
      ],
      review: {
        intro:
          "NoteCraft looks so much like OneNote that you won’t need a tour. The ribbon, the colored sections and the click-anywhere page are all where you’d expect. What’s different is underneath: every notebook is a normal folder on your computer, with your text and pictures inside.",
        good: [
          "**It can open the notebooks you already have.** NoteCraft’s app for your computer converts whole OneNote notebooks, even ones holding more than a thousand pictures, along with typed notes, slides and pen strokes.",
          "**Your notes outlast the app.** Each page is a web page or plain text file with its pictures beside it. If you stop using NoteCraft tomorrow, you can still open them all.",
          "**You decide where notes live.** There’s no account. Keep them on one computer, or put the folder in Dropbox or iCloud and it syncs like any other files.",
        ],
        bad: [
          "**Handwriting can land in the wrong place.** On the marked-up pages we checked, underlines and highlights sat about two lines above their words. Keep the original notebook if you annotate slides.",
          "**It’s early software, and its makers say so.** Trouble installing or starting it came up most in the bug reports we read. Keep a backup of anything you care about.",
          "**The browser version forgets your notes.** Close the tab and they’re gone unless you exported them first. That’s also the edition in our Store, so get the app for your computer for real notes.",
        ],
        quotes: [
          {
            kind: "bad",
            text: "I've finally found an alternative to OneNote. Unfortunately, I can't really use it yet because the touch and pen support isn't working properly",
            source: "GitHub, 2026",
            url: "https://github.com/AlienTechSoftware/notecraft/issues/901",
          },
          {
            kind: "good",
            text: "I am loving notecraft and all the development and enhacements made over one note so far.",
            source: "GitHub, 2026",
            url: "https://github.com/AlienTechSoftware/notecraft/issues/314",
          },
          {
            kind: "good",
            text: "I have imported one of my smaller notebooks and it now works perfectly :)",
            source: "GitHub, 2026",
            url: "https://github.com/AlienTechSoftware/notecraft/issues/416",
          },
          {
            kind: "bad",
            text: "OneNote allows Left/Center/Right/Justification, I use it and I miss it here.",
            source: "GitHub, 2026",
            url: "https://github.com/AlienTechSoftware/notecraft/issues/934",
          },
        ],
        questions: [
          {
            q: "Does everything come across from OneNote to NoteCraft?",
            a: "No. Password-protected sections stay locked out, page dates are lost, and a section with pictures, files or handwriting loses its tags. When we brought notebooks in, some were missing a picture or a file. NoteCraft says so when it happens, so read its message before you delete anything.",
            sources: [
              [
                "NoteCraft’s documentation",
                "https://github.com/AlienTechSoftware/notecraft#status-and-what-is-missing",
              ],
            ],
          },
          {
            q: "Can I take handwritten notes in NoteCraft?",
            a: "It depends on your computer. A red arrow or a word in the margin works fine. On a Mac it can’t sense how hard you press, and one person on Windows found their palm left marks as they wrote. If you fill pages by hand, stay with OneNote for now.",
            sources: [
              [
                "NoteCraft’s documentation",
                "https://github.com/AlienTechSoftware/notecraft/blob/main/docs/how-to/draw-with-a-pen.md",
              ],
              [
                "A NoteCraft bug report",
                "https://github.com/AlienTechSoftware/notecraft/issues/901",
              ],
            ],
          },
          {
            q: "Can I share a NoteCraft notebook with someone?",
            a: "Yes, if you take turns. Put the notebook in a shared folder and either of you can open it. NoteCraft can’t merge changes when you both edit the same page.",
            sources: [
              [
                "NoteCraft’s documentation",
                "https://github.com/AlienTechSoftware/notecraft/blob/main/docs/feature-parity.md",
              ],
            ],
          },
        ],
      },
    },
    affine: {
      intro:
        "AFFiNE is a free workspace where a page can turn into a whiteboard and back again.",
      slides: [
        {
          src: "/store-preview/guides/onenote/board-affine.webp",
          alt: "AFFiNE with the exhibition plan laid out on its whiteboard",
          caption: "AFFiNE, a page on its whiteboard.",
        },
        {
          src: "/store-preview/guides/onenote/plan-affine.webp",
          alt: "AFFiNE with an exhibition plan titled Thirty-six Views of Mount Fuji and Hokusai’s Great Wave",
          caption: "AFFiNE, the exhibition plan with Hokusai’s Great Wave.",
        },
        {
          src: "/store-preview/guides/onenote/table-affine.webp",
          alt: "AFFiNE with a table of prints, their sizes, rooms and status",
          caption: "AFFiNE, the table of prints.",
        },
        {
          src: "/store-preview/guides/onenote/label-affine.webp",
          alt: "AFFiNE with Hokusai’s Red Fuji above its wall label",
          caption: "AFFiNE, a wall label under Red Fuji.",
        },
      ],
      review: {
        intro:
          "AFFiNE is a tidy page with a whiteboard behind it. You write a normal document, press one button, and the same words sit on an endless board where you can draw, add sticky notes and pull arrows between things. It’s cleaner to look at than OneNote, and less like a notebook.",
        good: [
          "**You get the open canvas without the clutter.** Keep the page as a clean document, and switch to the board only when you want to sketch or spread things out.",
          "**You can try it without signing up.** AFFiNE opens in a browser with no account, and there are apps for Windows, Mac, Linux, iPhone and Android when you want to stay.",
          "**It does more than notes.** A list can become a table or a task board on the same page, which OneNote was never built for.",
        ],
        bad: [
          "**Moving old notebooks in is a gamble.** AFFiNE itself labels its OneNote importer experimental, and it’s only in the desktop app. We haven’t tried it. Test one notebook before you count on it.",
          "**Your notebook tabs don’t have a match.** There are no notebooks split into colored sections. You’d rebuild that order with folders, tags and links.",
          "**Notes made in a browser can disappear.** They stay in that browser until you turn on sync, and AFFiNE warns they may be cleared when space runs low.",
        ],
        quotes: [
          {
            kind: "good",
            text: "…while it still has a few rough edges here and there, I have to say it’s pretty amazing.",
            source: "Bluesky, 2025",
            url: "https://bsky.app/profile/bomberstudios.com/post/3lpetqo5qt22o",
          },
          {
            kind: "good",
            text: "…so far Affine seems to broadly do most of the Miro-y things I’m interested in.",
            source: "Bluesky, 2026",
            url: "https://bsky.app/profile/beewubs.bsky.social/post/3mx4f4als6k2n",
          },
          {
            kind: "bad",
            text: "I'm back to Notion after my brief test of AFFiNE. Not a huge fan of what seems like arbitrary limits on storage use? It's self host... It's storage I own. What?",
            source: "Bluesky, 2025",
            url: "https://bsky.app/profile/nickdjm.ca/post/3lkyqyjixms26",
          },
          {
            kind: "bad",
            text: "…it also lacks basic quality of life features like formatting parts of a text in board mode, comments like miro, and scroll to zoom where you mouse is",
            source: "Bluesky, 2026",
            url: "https://bsky.app/profile/techdesign.rocks/post/3mevh7sx4pk2v",
          },
        ],
        questions: [
          {
            q: "Can I write by hand in AFFiNE?",
            a: "Yes, but only on its whiteboard, and the full whiteboard is for a computer. AFFiNE’s phone apps are for jotting and reading. If you write on a tablet, or scribble between typed lines, stay with OneNote.",
            sources: [
              ["AFFiNE’s download page", "https://affine.pro/download"],
            ],
          },
          {
            q: "Will my AFFiNE notes sync for free?",
            a: "Yes, up to 10 GB, once you make an account. The free plan takes files up to 10 MB each and three signed-in devices, so one phone, one tablet and one computer uses it up.",
            sources: [["AFFiNE’s pricing", "https://affine.pro/pricing"]],
          },
        ],
      },
    },
  },
  outside: [
    {
      id: "affine",
      name: "AFFiNE",
      icon: "affine.png",
      href: "https://affine.pro",
      action: "Visit AFFiNE",
    },
  ],
};
