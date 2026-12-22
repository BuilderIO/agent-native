import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const typora: GuideData = {
  "slug": "typora",
  "grid": {
    "apps": [
      "Typora",
      "MarkText",
      "Zettlr"
    ],
    "rows": [
      {
        "id": "open-source",
        "name": "Open source",
        "values": [
          "missing",
          "verified",
          "verified"
        ],
        "sources": [
          "https://store.typora.io/",
          "https://github.com/marktext/marktext",
          "https://github.com/Zettlr/Zettlr"
        ]
      },
      {
        "id": "export-word",
        "name": "Save as a Word document",
        "values": [
          "partial",
          "missing",
          "verified"
        ],
        "sources": [
          "https://support.typora.io/Export/",
          "https://marktext.me/docs/export",
          "https://docs.zettlr.com/en/first-time-users/exporting-files.html"
        ],
        "note": "Typora needs a free helper called Pandoc for this. Zettlr has it built in."
      },
      {
        "id": "slides",
        "name": "Turn a document into slides",
        "values": [
          "partial",
          "missing",
          "verified"
        ],
        "sources": [
          "https://support.typora.io/Export/",
          "https://marktext.me/docs/export",
          "https://docs.zettlr.com/en/guides/presentations.html"
        ],
        "note": "Zettlr’s slides open in a browser. Typora needs Pandoc for this."
      },
      {
        "id": "citations",
        "name": "Work with Zotero and other reference managers",
        "values": [
          "missing",
          "unknown",
          "verified"
        ],
        "sources": [
          "https://bsky.app/profile/krantz.io/post/3mil3p4tzd22g",
          "",
          "https://docs.zettlr.com/en/editor/citations.html"
        ],
        "note": "Typora users have asked for a link to Zotero. For Zettlr, you first save your Zotero library to a file."
      },
      {
        "id": "one-document",
        "name": "Save several chapters as one document",
        "values": [
          "missing",
          "missing",
          "verified"
        ],
        "sources": [
          "https://support.typora.io/Export/",
          "https://marktext.me/docs/export",
          "https://docs.zettlr.com/en/file-manager/projects.html"
        ],
        "note": "In Zettlr, a folder can become one project. The export guides for the other two cover one file at a time."
      },
      {
        "id": "daily-count",
        "name": "See how much you wrote each day",
        "values": [
          "unknown",
          "unknown",
          "verified"
        ],
        "sources": [
          "https://support.typora.io/Word-Count/",
          "",
          "https://docs.zettlr.com/en/scientific-technical/writing-statistics.html"
        ],
        "note": "Typora counts the words in a document."
      },
      {
        "id": "mac-check",
        "name": "Checked by Apple for Mac",
        "values": [
          "verified",
          "missing",
          "verified"
        ],
        "sources": [
          "https://typora.io/releases/all",
          "https://github.com/marktext/marktext/releases/tag/v0.24.0",
          "https://github.com/Zettlr/Zettlr/blob/v4.11.1/forge.config.js"
        ],
        "note": "MarkText’s maker tells you to run a Terminal command before you open it on a Mac.",
        "tested": [
          0,
          2
        ]
      },
      {
        "id": "format-in-place",
        "name": "See the finished page as you type",
        "values": [
          "verified",
          "verified",
          "verified"
        ],
        "sources": [
          "https://typora.io/",
          "https://github.com/marktext/marktext",
          "https://docs.zettlr.com/en/editor/appearance.html"
        ],
        "note": "In all three, the symbols come back while you edit that spot.",
        "tested": [
          0,
          2
        ]
      },
      {
        "id": "export-pdf",
        "name": "Save as a PDF",
        "values": [
          "verified",
          "verified",
          "verified"
        ],
        "sources": [
          "https://support.typora.io/Export/",
          "https://marktext.me/docs/export",
          "https://docs.zettlr.com/en/first-time-users/exporting-files.html"
        ],
        "note": "Zettlr makes a simple PDF on its own. One laid out like a printed paper needs another program, usually LaTeX."
      },
      {
        "id": "phone",
        "name": "An app for your phone or tablet",
        "values": [
          "missing",
          "missing",
          "missing"
        ],
        "sources": [
          "https://store.typora.io/",
          "https://github.com/marktext/marktext",
          "https://www.zettlr.com/download"
        ],
        "note": "All three are for computers only."
      },
      {
        "id": "tables",
        "name": "Edit tables without typing symbols",
        "values": [
          "verified",
          "verified",
          "verified"
        ],
        "sources": [
          "https://support.typora.io/Table-Editing/",
          "https://marktext.me/docs/editing",
          "https://docs.zettlr.com/en/editor/tables.html"
        ]
      },
      {
        "id": "search-folder",
        "name": "Search a whole folder",
        "values": [
          "verified",
          "verified",
          "verified"
        ],
        "sources": [
          "https://support.typora.io/Search/",
          "https://marktext.me/docs/basics",
          "https://docs.zettlr.com/en/file-manager/search.html"
        ],
        "tested": [
          2
        ]
      },
      {
        "id": "outline",
        "name": "See an outline of the page",
        "values": [
          "verified",
          "verified",
          "verified"
        ],
        "sources": [
          "https://support.typora.io/Outline/",
          "https://marktext.me/docs/basics",
          "https://docs.zettlr.com/en/sidebar/table-of-contents.html"
        ],
        "tested": [
          2
        ]
      },
      {
        "id": "footnotes",
        "name": "Footnotes",
        "values": [
          "verified",
          "verified",
          "verified"
        ],
        "sources": [
          "https://support.typora.io/Markdown-Reference/",
          "https://marktext.me/docs/markdown-syntax",
          "https://docs.zettlr.com/en/syntax/footnotes.html"
        ],
        "note": "In MarkText, you turn them on in its Markdown preferences.",
        "tested": [
          2
        ]
      },
      {
        "id": "paste-images",
        "name": "Paste a picture straight in",
        "values": [
          "verified",
          "verified",
          "verified"
        ],
        "sources": [
          "https://support.typora.io/Images/",
          "https://github.com/marktext/marktext",
          "https://github.com/Zettlr/Zettlr/blob/v4.11.1/source/app/service-providers/commands/save-image-from-clipboard.ts"
        ]
      },
      {
        "id": "math",
        "name": "Math formulas",
        "values": [
          "verified",
          "verified",
          "verified"
        ],
        "sources": [
          "https://support.typora.io/Math/",
          "https://marktext.me/docs/markdown-syntax",
          "https://docs.zettlr.com/en/scientific-technical/math.html"
        ]
      },
      {
        "id": "diagrams",
        "name": "Diagrams from text",
        "values": [
          "verified",
          "verified",
          "verified"
        ],
        "sources": [
          "https://support.typora.io/Draw-Diagrams-With-Markdown/",
          "https://marktext.me/docs/markdown-syntax",
          "https://docs.zettlr.com/en/scientific-technical/mermaid.html"
        ]
      },
      {
        "id": "web-page",
        "name": "Save as a web page",
        "values": [
          "verified",
          "verified",
          "verified"
        ],
        "sources": [
          "https://support.typora.io/Export/",
          "https://marktext.me/docs/export",
          "https://docs.zettlr.com/en/first-time-users/exporting-files.html"
        ]
      },
      {
        "id": "themes",
        "name": "Change how it looks",
        "values": [
          "verified",
          "verified",
          "verified"
        ],
        "sources": [
          "https://support.typora.io/About-Themes/",
          "https://marktext.me/docs/themes",
          "https://docs.zettlr.com/en/guides/custom-css.html"
        ]
      },
      {
        "id": "plain-files",
        "name": "Keeps ordinary files in your own folders",
        "values": [
          "verified",
          "verified",
          "verified"
        ],
        "sources": [
          "https://support.typora.io/File-Management/",
          "https://marktext.me/docs/basics",
          "https://docs.zettlr.com/en/first-time-users/workspaces.html"
        ],
        "tested": [
          0,
          2
        ]
      },
      {
        "id": "linux",
        "name": "Works on Mac, Windows and Linux",
        "values": [
          "verified",
          "verified",
          "verified"
        ],
        "sources": [
          "https://store.typora.io/",
          "https://github.com/marktext/marktext",
          "https://www.zettlr.com/"
        ]
      }
    ]
  },
  "feedback": [
    {
      "name": "Typora",
      "love": "**Typora shows the finished page while you type**, and people love how little gets in the way. Its math, and how it handles pasted pictures, earn praise too.",
      "miss": "**A missing editing feature is the most common complaint about Typora.** Others want better ways to organize notes, built-in syncing, or an app for their phone.",
      "quotes": [
        {
          "text": "Typora is the best markdown authoring experience out there, even surpassing obsidian imho. I wish I could use it every time I interact with markdown.",
          "source": "Hacker News, 2026",
          "href": "https://news.ycombinator.com/item?id=46564048"
        },
        {
          "text": "Thinking and taking notes over typing on Typora is a godsend. Best $15 I have spent. Writing todos as checkable list items in markdown and hitting them off one by one and tracking notes on the same md under different headings works like a charm.",
          "source": "Hacker News, 2024",
          "href": "https://news.ycombinator.com/item?id=40871213"
        },
        {
          "text": "I have recently come to dig Typora. If they would allow a Zotero connector, I would be one happy camper.",
          "source": "Bluesky, 2026",
          "href": "https://bsky.app/profile/krantz.io/post/3mil3p4tzd22g"
        },
        {
          "text": "I like Typora, it's just not web-based so I can't use it from mobile and/or Chrome OS devices",
          "source": "Bluesky, 2024",
          "href": "https://bsky.app/profile/tezrak.bsky.social/post/3laypq4mfjc2l"
        }
      ]
    }
  ],
  "questions": [
    [
      "Is Typora free?",
      "No. You can try it free for 15 days. After that it costs $14.99 once.",
      "Typora’s price",
      "https://store.typora.io/"
    ],
    [
      "Is Typora open source?",
      "No. MarkText and Zettlr are.",
      "MarkText on GitHub",
      "https://github.com/marktext/marktext"
    ],
    [
      "What is the best free Typora alternative?",
      "On paper, MarkText is the closest match, because its maker describes the same way of writing. We haven’t opened it ourselves. Zettlr is the better choice for long or academic work.",
      "Zettlr",
      "https://www.zettlr.com/"
    ],
    [
      "Can I open Typora files in another app?",
      "Yes. They’re ordinary Markdown files, so nearly any Markdown editor can open them.",
      "Typora quick start",
      "https://support.typora.io/Quick-Start/"
    ],
    [
      "Does Typora work on iPhone or Android?",
      "No. It’s for Mac, Windows and Linux.",
      "Where Typora runs",
      "https://store.typora.io/"
    ]
  ],
  "takeaway": "**Switch to MarkText** if you like how Typora works and want open source.\n\n**Switch to Zettlr** if you’re writing a thesis, a book or anything with sources.\n\n**Who should stay with Typora?** Stay if you’ve bought it and enjoy it. It’s polished, it’s still being updated, and your files are never locked in. You can change your mind any day.",
  "method": "We opened an exhibition plan in Typora 1.14.18 and a four-chapter guide in Zettlr 4.11.1, both on a Mac. We searched the guide and looked at the export menu, but we didn’t save finished documents from either app. We haven’t opened MarkText. What we say about it, and its pictures, come from its maker, and so does the Typora picture of a folder search. Prices come from each maker’s own pages.\n\nEach report is one person describing their own use. They were picked from Hacker News, Bluesky and blogs, so they show patterns, not what everyone thinks. Lists of bug reports are never scored, because people go there when something breaks. Most of the Typora reports come from Hacker News, which attracts programmers.\n\nThe exhibition in our pictures is a sample plan. The prints are real works by Katsushika Hokusai, from The Met’s Open Access collection."
};
