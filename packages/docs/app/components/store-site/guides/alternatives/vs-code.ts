import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const vsCodeAlternatives: AlternativesGuide = {
  slug: "vs-code",
  lead: "VS Code is already free, so people leave because it feels heavy, because the AI keeps growing, or because they want an editor that’s open source all the way through. We compared it with **VS Code (OSS)** and **Zed** to see which one you could actually work in.",
  overview:
    "**VS Code (OSS) is the easy one**: it’s VS Code, open all the way through, so there’s very little to relearn. **Zed is where you start to notice a different idea** of what an editor should be: less around the edges, more room for code.",
  original: {
    intro:
      "The original, from Microsoft: **the editor most people already know**, with more extensions than anything else.",
    slides: [
      {
        src: "/store-preview/guides/vs-code/d-vs-main.webp",
        alt: "VS Code with a project open.",
        caption:
          "The layout everyone else gets compared with. Icons down the left, tabs on top.",
      },
      {
        src: "/store-preview/guides/vs-code/d-vs-git.webp",
        alt: "Reviewing changes in VS Code.",
        caption: "Old and new code side by side, before you commit.",
      },
      {
        src: "/store-preview/guides/vs-code/d-vs-debug.webp",
        alt: "Debugging in VS Code.",
        caption: "Pause on any line and step through the program from there.",
      },
      {
        src: "/store-preview/guides/vs-code/d-vs-term.webp",
        alt: "Terminal in VS Code.",
        caption: "The terminal sits right under your code.",
      },
    ],
    review: {
      intro:
        "If you’ve written code in the last few years, you’ve probably used this one. Files on the left, code in the middle, a terminal underneath. **It starts out fairly plain, and you build it up with extensions as you need them.**",
      good: [
        "**A new language is usually one install away.** Add the Python or Java extension and you get suggestions and error checking without writing config files. It’s the reason some people switched to it in the first place.",
        "**Working on another computer feels normal.** Connect over SSH and your files, terminal and extensions all run over there, while you type here.",
        "**It’s a good home for notebooks.** You can run a Jupyter notebook in the same window as the rest of your project, and some people keep VS Code around just for this.",
      ],
      bad: [
        "**It can drag.** People describe lag while typing, and laptops that bog down. If yours suddenly slows, an extension may be the cause.",
        "**Extensions get a lot of access.** One can read your files, use the network and run other programs, so stick to publishers you trust.",
        "**People don’t agree on Copilot.** One says it won them over from Emacs. Another turned it off because the code it wrote had become a hurdle.",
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
        "**VS Code, completely open source, and yours to change.** This version, a project called code-server, is built on VS Code’s own code, runs in a browser, and takes mods that reshape the app itself.",
      slides: [
        {
          src: "/store-preview/guides/vs-code/d-oss-main.webp",
          alt: "VS Code (OSS) with the same project open.",
          caption:
            "You’ll know your way around. Same layout, same menus, same settings.",
        },
        {
          src: "/store-preview/guides/vs-code/d-oss-three.webp",
          alt: "Resolving a merge conflict in VS Code (OSS).",
          caption: "The same three-way merge editor as VS Code.",
        },
        {
          src: "/store-preview/guides/vs-code/d-oss-debug.webp",
          alt: "Debugging in VS Code (OSS).",
          caption: "Breakpoints and stepping work the way you’re used to.",
        },
        {
          src: "/store-preview/guides/vs-code/d-oss-side.webp",
          alt: "Two files side by side in VS Code (OSS).",
          caption: "Split the window as often as you like.",
        },
      ],
      review: {
        intro:
          "This is VS Code in a browser tab. You run it on a computer you control, open its address and type a password. **From there it’s the layout, menus and settings you already know.**",
        good: [
          "**Your laptop can be the weak one.** The heavy work happens on the computer that hosts it, so people code from old laptops and small tablets.",
          "**The app itself is yours to change.** Mods can go further than extensions. One moves your open files into a searchable sidebar, for example.",
          "**It isn’t a stripped-down copy.** Debugging, the merge editor and Copilot come with it, and Python and Jupyter are in its catalog.",
        ],
        bad: [
          "**You’re the one who looks after it.** Something has to stay switched on, and you have to keep strangers out. A few people describe fighting with Docker and Git logins.",
          "**It’s made for one person.** There are no separate accounts for a team. Its makers suggest a virtual machine for each person instead.",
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
            a: "Yes, and people do. Open it in Safari and choose Add to Home Screen, which gives you more room and more of your shortcuts. Bring a real keyboard. Cmd+N still opens a browser window instead of a new file.",
            sources: [
              [
                "code-server’s iPad guide",
                "https://coder.com/docs/code-server/ipad",
              ],
            ],
          },
          {
            q: "Is it safe to put on the internet?",
            a: "Only behind a password and an encrypted connection. Anyone who gets in has your terminal, and so your whole computer. One safe setup is to keep it private and reach it over SSH.",
            sources: [
              [
                "code-server’s setup guide",
                "https://coder.com/docs/code-server/guide",
              ],
            ],
          },
          {
            q: "What if my extension isn’t in the catalog?",
            a: "Microsoft doesn’t let other editors use its marketplace. If its makers offer a .vsix file, you can add that by hand. Microsoft’s own tools, like Pylance, are the ones you’ll probably have to give up.",
            sources: [
              ["code-server’s FAQ", "https://coder.com/docs/code-server/FAQ"],
            ],
          },
          {
            q: "How is this different from VSCodium?",
            a: "VSCodium is a desktop app and code-server runs in a browser. Both are built from VS Code’s open core. Pick VSCodium if you only work on one computer and don’t want to host anything.",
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
        "**Written from scratch in Rust to feel instant**, with coding agents and live collaboration built in.",
      slides: [
        {
          src: "/store-preview/guides/vs-code/d-zed-main.webp",
          alt: "Zed with the same project open.",
          caption:
            "The icon rail is gone, and the file tree sits on the right.",
        },
        {
          src: "/store-preview/guides/vs-code/d-zed-git.webp",
          alt: "Reviewing changes in Zed.",
          caption: "Review and commit without leaving the editor.",
        },
        {
          src: "/store-preview/guides/vs-code/d-zed-term.webp",
          alt: "Terminal in Zed.",
          caption: "Docked under the file you’re working on.",
        },
        {
          src: "/store-preview/guides/vs-code/d-zed-conflict.webp",
          alt: "A merge conflict in Zed.",
          caption: "Pick a side, or keep both, right in the file.",
        },
      ],
      review: {
        intro:
          "Zed gives most of the window to your code. The file tree sits on the right, there are few buttons, and the keyboard gets you almost everywhere. **If VS Code feels crowded, you’ll notice the quiet first.**",
        good: [
          "**People praise how fast it feels.** One person who switched says it doesn’t lag or eat all their memory. We don’t have a fair timing of Zed, so that’s their experience and not our result.",
          "**You can edit search results right where they are.** Search the whole project, then fix every match in one scrolling view without opening each file.",
          "**Pairing doesn’t need an extension.** Share your project with a teammate and type in the same files. Voice chat is built in too.",
        ],
        bad: [
          "**Your VS Code extensions stay behind.** Zed’s own can’t add a custom panel, so some of them can’t be rebuilt for it at all.",
          "**Python and TypeScript don’t suit everyone.** Simple projects are usually fine. People run into trouble with unusual setups and Python version managers.",
          "**Notebooks aren’t there yet.** You can run code a piece at a time in an ordinary file, but one regular notebook user points out that it can’t play audio.",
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
            a: "For many projects, yes. Error checking, formatting and a debugger work without extra extensions, and its terminal turns on your virtual environment for you. Try it on your own project before you commit, because this is where people’s experiences differ most.",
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
};
