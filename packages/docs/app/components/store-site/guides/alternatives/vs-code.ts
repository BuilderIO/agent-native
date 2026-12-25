import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const vsCodeAlternatives: AlternativesGuide = {
  slug: "vs-code",
  lead: "VS Code is already free, so what would you gain by switching? Its core is open source, but the app you download from Microsoft adds Microsoft’s own extras and has its own license. **VS Code (OSS)** is built from the open code and gets its extensions from Open VSX, an open alternative to Microsoft’s marketplace. We compared both with **Zed** to see which extensions and shortcuts you could keep.",
  overview:
    "**VS Code (OSS) keeps the familiar layout** inside Agent-Native. **Zed gives more of the window to your code** and shows several changed files in one scrolling view. Settings and shortcuts can be copied to VS Code (OSS); Zed imports font, tab and formatting choices, but extensions and custom shortcuts do not come along.",
  original: {
    intro:
      "**Microsoft’s free editor** has a catalog that includes tools you won’t find in either alternative, such as Pylance for Python.",
    slides: [
      {
        src: "/store-preview/guides/vs-code/d-vs-main.webp",
        alt: "VS Code with a project open.",
      },
      {
        src: "/store-preview/guides/vs-code/d-vs-git.webp",
        alt: "Reviewing changes in VS Code.",
      },
      {
        src: "/store-preview/guides/vs-code/d-vs-debug.webp",
        alt: "Debugging in VS Code.",
      },
      {
        src: "/store-preview/guides/vs-code/d-vs-term.webp",
        alt: "Terminal in VS Code.",
      },
    ],
    review: {
      intro:
        "Files on the left, code in the middle, a terminal underneath. **You build up the editor with extensions** as you need them.",
      good: [
        "**You can add support for a language as you go.** One developer says installing an extension was enough to get started in most languages.",
        "**You can leave the project on a server.** Microsoft’s Remote SSH extension lets you open the files and run commands there from the editor on your laptop.",
        "**Notebooks fit alongside your code.** Microsoft’s Jupyter extension lets you run a notebook in the same window as your project. One PyCharm user still opens VS Code for notebooks.",
      ],
      bad: [
        "**It can drag.** People describe lag while typing. Microsoft’s Extension Bisect command can help you check whether an extension is responsible.",
        "**Extensions need your trust.** One developer limits how many they install because of the access they get to the computer.",
      ],
      quotes: [
        {
          kind: "good",
          text: "VSCode over SSH kinda rocks honestly. I use it with my server all the time.",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=46431829",
        },
        {
          kind: "good",
          text: "I use PyCharm for .py files, which is still a bit broken for notebooks, but always go to VSC for notebooks.",
          source: "Hacker News, 2024",
          url: "https://news.ycombinator.com/item?id=42449953",
        },
        {
          kind: "bad",
          text: "… sometimes the way it bogs down my system drives me bananas.",
          source: "Hacker News, 2024",
          url: "https://news.ycombinator.com/item?id=40106312",
        },
      ],
      link: ["Visit VS Code", "https://code.visualstudio.com/"],
      questions: [
        {
          q: "Isn’t VS Code already open source?",
          a: "Mostly. The core is, but the app you download from Microsoft adds proprietary parts on top. Some of its best-known extensions, like Pylance, aren’t open source either.",
          sources: [
            [
              "Microsoft on what the app adds",
              "https://github.com/microsoft/vscode/wiki/Differences-between-the-repository-and-Visual-Studio-Code",
            ],
            [
              "Microsoft on Pylance",
              "https://github.com/microsoft/pylance-release/blob/main/FAQ.md",
            ],
          ],
        },
        {
          q: "Why did VS Code suddenly get slow?",
          a: "Check your extensions first. Run “Help: Start Extension Bisect” from the Command Palette. It turns half of them off at a time and asks if the problem is still there, until it finds the one to blame.",
          sources: [
            [
              "VS Code on finding a bad extension",
              "https://code.visualstudio.com/blogs/2021/02/16/extension-bisect",
            ],
          ],
        },
        {
          q: "Can I get rid of Copilot?",
          a: "Yes. Turn on the setting called chat.disableAIFeatures. It hides the chat and the suggestions, and disables the Copilot extension.",
          sources: [
            [
              "VS Code on turning off AI",
              "https://code.visualstudio.com/docs/setup/copilot",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    "code-server": {
      intro:
        "**VS Code (OSS) is built on VS Code’s open-source core.** The version in Apps & Mods opens inside Agent-Native.",
      review: {
        intro:
          "**You’ll recognize the layout, menus and settings.** Agent-Native runs code-server on your computer. You can also host it yourself to reach the same workspace from another device.",
        good: [
          "**You can work from a tablet if you host code-server yourself.** One developer used an iPad and keyboard on a long bus commute.",
          "**The app itself is yours to change.** Mods can go further than extensions. One moves your open files into a searchable sidebar, for example.",
          "**You can bring your shortcuts.** Coder’s guide explains how to copy your VS Code settings and keyboard shortcuts.",
        ],
        bad: [
          "**Remote access takes setup.** If you host code-server yourself, you need to keep that computer on and control who can connect.",
          "**Check your extensions first.** We found Python and Jupyter in Open VSX, but Pylance, Live Share and Microsoft’s C# and C++ tools were missing.",
          "**iPads can be fussy.** Safari may pause the tab when you switch apps, and then you lose your connection.",
        ],
        quotes: [
          {
            kind: "good",
            text: "If you offload the computer to the cloud, and don't need to do anything graphically intense, it makes daily driving an underpowered tablet very easy.",
            source: "Hacker News, 2024",
            url: "https://news.ycombinator.com/item?id=41366672",
          },
          {
            kind: "good",
            text: "I use it a lot on my Boox tablet with a bluetooth keyboard and it works great.",
            source: "Hacker News, 2023",
            url: "https://news.ycombinator.com/item?id=37278264",
          },
          {
            kind: "bad",
            text: "So when you switch from editor to webpage, it will often suspend your editor, forcing it to refresh when you flip back to it and you lose the ssh connection, debugger, or whatever else you have running.",
            source: "Hacker News, 2023",
            url: "https://news.ycombinator.com/item?id=36533442",
          },
        ],
        questions: [
          {
            q: "Can I really code on an iPad with it?",
            a: "Yes, if you host code-server on another computer and connect from the iPad’s browser. One iPad user got Cmd+N back by adding it to the home screen, but the keyboard stopped responding after a switch to Safari and back.",
            sources: [
              [
                "code-server’s iPad guide",
                "https://coder.com/docs/code-server/ipad",
              ],
              [
                "An iPad user’s experience",
                "https://news.ycombinator.com/item?id=29027498",
              ],
            ],
          },
          {
            q: "How do I protect a server I host myself?",
            a: "Anyone who signs in can run commands on the host. The setup guide recommends keeping the server private and connecting over SSH, or using HTTPS with a password.",
            sources: [
              [
                "code-server’s setup guide",
                "https://coder.com/docs/code-server/guide",
              ],
            ],
          },
          {
            q: "What if my extension isn’t in the catalog?",
            a: "Check whether its publisher offers a .vsix file for other editors. The code-server FAQ explains how to install one by hand. For Pylance, you’ll need a different Python tool.",
            sources: [
              ["code-server’s FAQ", "https://coder.com/docs/code-server/FAQ"],
            ],
          },
          {
            q: "How is this different from VSCodium?",
            a: "The version of VS Code (OSS) in Apps & Mods opens inside Agent-Native. VSCodium opens in its own window. Both are built from VS Code’s open core.",
            sources: [
              ["VSCodium", "https://vscodium.com/"],
              ["code-server on GitHub", "https://github.com/coder/code-server"],
            ],
          },
        ],
      },
    },
    zed: {
      intro:
        "**Zed is an open-source desktop editor** with live collaboration and a choice of coding agents.",
      slides: [
        {
          src: "/store-preview/guides/vs-code/d-zed-main.webp",
          alt: "Zed open on the scheduling project, with round-robin.ts code in the middle and the project files on the right",
        },
        {
          src: "/store-preview/guides/vs-code/d-zed-git.webp",
          alt: "Reviewing changes in Zed.",
        },
        {
          src: "/store-preview/guides/vs-code/d-zed-term.webp",
          alt: "Terminal in Zed.",
        },
        {
          src: "/store-preview/guides/vs-code/d-zed-conflict.webp",
          alt: "A merge conflict in Zed.",
        },
      ],
      review: {
        intro:
          "Zed gives most of the window to your code. The file tree sits on the right, there are few buttons, and the keyboard gets you almost everywhere. **If VS Code feels crowded, you’ll notice the quiet first.**",
        good: [
          "**People praise how fast it feels.** One person who switched says it doesn’t lag or eat all their memory.",
          "**You can edit search results right where they are.** Zed’s guide to multibuffers shows how to search a project and fix matches in one scrolling view without opening each file.",
          "**Pairing doesn’t need an extension.** Zed’s collaboration guide describes how to share a project, edit the same files and talk to a teammate as you work.",
        ],
        bad: [
          "**Your VS Code extensions stay behind.** Zed’s own can’t add a custom panel, so some of them can’t be rebuilt for it at all.",
          "**Try your own project before you switch.** One Python developer kept returning to PyCharm. Another found VS Code handled a large TypeScript project better.",
          "**Running a cell is different from editing a notebook.** Zed’s documentation shows how to run sections of an ordinary file. Microsoft’s Jupyter extension gives VS Code a dedicated notebook editor.",
        ],
        quotes: [
          {
            kind: "good",
            text: "I switched to Zed about three months ago, and honestly, I’m loving it. It just works, it doesn’t lag, and it doesn’t eat all my RAM.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=47952818",
          },
          {
            kind: "good",
            text: 'The multibuffer result is so nice for "hands-on" search and replace.',
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=47949703",
          },
          {
            kind: "bad",
            text: "I really like Zed, and I want to use it but I keep going back to VSCode when I need to be productive on my code instead of messing with my editor.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=46588830",
          },
        ],
        questions: [
          {
            q: "Will Zed bring over my VS Code settings?",
            a: "Many of them. It offers to import things like your font, tab size and formatting choices when you set it up. Extensions and any shortcuts you customized don’t come along.",
            sources: [
              [
                "Zed on moving from VS Code",
                "https://zed.dev/docs/migrate/vs-code",
              ],
            ],
          },
          {
            q: "Is Zed ready for Python?",
            a: "Zed’s Python guide covers error checking, formatting and debugging. Try your project’s virtual environment and run its tests before you switch.",
            sources: [
              ["Zed’s Python guide", "https://zed.dev/docs/languages/python"],
            ],
          },
          {
            q: "Can I use Zed without the AI?",
            a: "Yes. One setting hides every AI feature, and you don’t need an account to edit code.",
            sources: [
              ["Zed’s AI guide", "https://zed.dev/docs/ai/quick-start"],
              ["Zed on signing in", "https://zed.dev/docs/authentication"],
            ],
          },
        ],
      },
    },
  },
  compatibility: {
    heading: "Can I bring my VS Code setup?",
    table: {
      takeaway:
        "Copy the setup across, then check your extensions in the new marketplace.",
      columns: ["Settings and shortcuts", "Extensions", "What to expect"],
      rows: [
        {
          app: "VS Code (OSS)",
          cells: [
            { status: "verified", text: "Copyable" },
            { status: "partial", text: "From Open VSX" },
            "Coder’s guide explains how to copy your VS Code settings and keyboard shortcuts. Python and Jupyter are in Open VSX.",
          ],
        },
        {
          app: "Zed",
          cells: [
            { status: "partial", text: "Imports the basics" },
            { status: "missing", text: "Do not come along" },
            "Zed imports font, tab size and formatting choices at setup. Extensions and customized shortcuts do not come along.",
          ],
        },
      ],
      caption:
        "Pylance, Live Share and Microsoft’s C# and C++ tools were missing from Open VSX when we checked.",
    },
    body: "**Check your extensions first.** We found Python and Jupyter in Open VSX, but the Microsoft-only tools above were not there.",
    evidence: {
      label: "code-server guide",
      href: "https://coder.com/docs/code-server/guide",
    },
  },
};
