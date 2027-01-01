import { clipSlide, zedEdit } from "../clips";
import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const vsCodeAlternatives: AlternativesGuide = {
  slug: "vs-code",
  lead: "Most VS Code alternatives feel familiar within minutes. How much of **your setup** can you bring with you?",
  quickTake:
    "**VS Code** for catalog size, Copilot, Live Share and notebooks.\n**VS Code (OSS)** for Open VSX agents.\n**Zed** for speed, Vim and live collaboration.",
  overview:
    "**VS Code (OSS) keeps the familiar layout** inside Agent-Native, and you can host it yourself to reach the same workspace from another device. **Zed gives more of the window to your code.** **Cursor puts the agent first** and lets you drop into the code.",
  original: {
    intro:
      "**Microsoft’s free editor** has a catalog that includes Microsoft’s own tools, such as Pylance for Python.",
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
      intro: "**You build up the editor with extensions** as you need them.",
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
          emphasis: "use it with my server all the time",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=46431829",
        },
        {
          kind: "good",
          text: "I use PyCharm for .py files, which is still a bit broken for notebooks, but always go to VSC for notebooks.",
          emphasis: "always go to VSC for notebooks",
          source: "Hacker News, 2024",
          url: "https://news.ycombinator.com/item?id=42449953",
        },
        {
          kind: "bad",
          text: "… sometimes the way it bogs down my system drives me bananas.",
          emphasis: "it bogs down my system drives me bananas",
          source: "Hacker News, 2024",
          url: "https://news.ycombinator.com/item?id=40106312",
        },
      ],
      link: ["Visit VS Code", "https://code.visualstudio.com/"],
      questions: [
        {
          q: "Isn’t VS Code already open source?",
          a: "**Mostly.** The core is open source, but the app you download from Microsoft adds proprietary parts on top. Some of its best-known extensions, like Pylance, aren’t open source either.",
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
          a: "Check your extensions first. Microsoft’s Extension Bisect turns half of them off at a time and asks if the problem is still there, until it finds the one to blame.",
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
        "**VS Code (OSS) keeps the familiar editor layout** but uses Open VSX for extensions, where we couldn’t find Pylance.",
      review: {
        intro:
          "**You’ll recognize the layout, menus and settings.** Agent-Native runs code-server on your computer. You can also host it yourself to reach the same workspace from another device.",
        good: [
          "**You can work from a tablet if you host code-server yourself.** One developer used an iPad and keyboard on a long bus commute.",
          "**The app itself is yours to change.** Mods can go further than extensions. One moves your open files into a searchable sidebar, for example.",
          "**You can bring your VS Code settings.** Ours still worked after a restart in self-hosted code-server. We haven’t tried the move in the version you install here.",
        ],
        bad: [
          "**Remote access takes setup.** If you host code-server yourself, you need to keep that computer on and control who can connect.",
          "**Open VSX is missing some of Microsoft’s most popular extensions.** Pylance, Live Share and Microsoft’s C# and C++ tools are not listed there. Python and Jupyter are.",
          "**iPads can be fussy.** Safari may pause the tab when you switch apps, and then you lose your connection.",
        ],
        quotes: [
          {
            kind: "good",
            text: "If you offload the computer to the cloud, and don't need to do anything graphically intense, it makes daily driving an underpowered tablet very easy.",
            emphasis: "makes daily driving an underpowered tablet very easy",
            source: "Hacker News, 2024",
            url: "https://news.ycombinator.com/item?id=41366672",
          },
          {
            kind: "good",
            text: "I use it a lot on my Boox tablet with a bluetooth keyboard and it works great.",
            emphasis: "use it a lot on my Boox tablet",
            source: "Hacker News, 2023",
            url: "https://news.ycombinator.com/item?id=37278264",
          },
          {
            kind: "bad",
            text: "So when you switch from editor to webpage, it will often suspend your editor, forcing it to refresh when you flip back to it and you lose the ssh connection, debugger, or whatever else you have running.",
            emphasis: "you lose the ssh connection, debugger",
            source: "Hacker News, 2023",
            url: "https://news.ycombinator.com/item?id=36533442",
          },
        ],
        questions: [
          {
            q: "Can I really code on an iPad with it?",
            a: "**Yes, if you host code-server on another computer** and connect from the iPad’s browser. One iPad user got Cmd+N back by adding it to the home screen, but the keyboard stopped responding after a switch to Safari and back.",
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
            a: "**Keep the server private and connect over SSH, or use HTTPS with a password.** Anyone who signs in can run commands on the host, so treat access as control of that computer.",
            sources: [
              [
                "code-server’s setup guide",
                "https://coder.com/docs/code-server/guide",
              ],
            ],
          },
          {
            q: "What if my extension isn’t in the catalog?",
            a: "**Check whether its publisher offers a .vsix file for other editors.** You can install one by hand. For Pylance, you’ll need a different Python tool.",
            sources: [
              ["code-server’s FAQ", "https://coder.com/docs/code-server/FAQ"],
            ],
          },
          {
            q: "How is this different from VSCodium?",
            a: "**The version in Apps & Mods is Coder’s code-server, opened inside Agent-Native; VSCodium opens in its own window.** Both are built from VS Code’s open core.",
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
        "**Zed puts changes from several files in one scrolling view** so you can review them together.",
      slides: [
        {
          src: "/store-preview/guides/vs-code/d-zed-main.webp",
          width: 1280,
          height: 800,
          alt: "Zed with the trail-log project on the left and TypeScript code for hikes in index.ts",
        },
        clipSlide(zedEdit),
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
          "**Zed puts code at the center and lets you choose an AI agent, or none.**",
        good: [
          "**People praise how fast it feels.** One person who switched says it doesn’t lag or eat all their memory.",
          "**You can edit search results right where they are.** Zed shows how to search a project and fix matches in one scrolling view without opening each file.",
          "**Pairing doesn’t need an extension.** Zed describes sharing a project, editing the same files and talking to a teammate as you work.",
        ],
        bad: [
          "**Your VS Code extensions stay behind.** Zed’s own can’t add a custom panel, so some of them can’t be rebuilt for it at all.",
          "**People coming from PyCharm often go back.** One Python developer kept returning to PyCharm. Another found VS Code handled a large TypeScript project better.",
          "**Running a cell is different from editing a notebook.** Zed shows how to run sections of an ordinary file. Microsoft’s Jupyter extension gives VS Code a dedicated notebook editor.",
        ],
        quotes: [
          {
            kind: "good",
            text: "I switched to Zed about three months ago, and honestly, I’m loving it. It just works, it doesn’t lag, and it doesn’t eat all my RAM.",
            emphasis: "It just works, it doesn’t lag",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=47952818",
          },
          {
            kind: "good",
            text: 'The multibuffer result is so nice for "hands-on" search and replace.',
            emphasis: "The multibuffer result is so nice",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=47949703",
          },
          {
            kind: "bad",
            text: "I really like Zed, and I want to use it but I keep going back to VSCode when I need to be productive on my code instead of messing with my editor.",
            emphasis: "keep going back to VSCode",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=46588830",
          },
        ],
        questions: [
          {
            q: "Will Zed bring over my VS Code settings?",
            a: "**Many of them.** It offers to import your font, tab size and formatting choices when you set it up. Extensions and any shortcuts you customized don’t come along.",
            sources: [
              [
                "Zed on moving from VS Code",
                "https://zed.dev/docs/migrate/vs-code",
              ],
            ],
          },
          {
            q: "Is Zed ready for Python?",
            a: "**Zed covers error checking, formatting and debugging for Python.**",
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
    cursor: {
      intro:
        "**Cursor lets you switch between writing code and managing agents.** Its editor grew out of VS Code, so the layout will feel familiar. This comparison covers signed-out use only.",
      slides: [
        {
          src: "/store-preview/guides/cursor/c-cur-main.webp",
          alt: "Cursor with a list of agents, a chat and the changed files.",
          source: "https://cursor.com/changelog/3-0",
        },
        {
          src: "/store-preview/guides/cursor/c-cur-editor.webp",
          alt: "A code file open in Cursor.",
          source: "https://cursor.com/changelog/2-3",
        },
        {
          src: "/store-preview/guides/cursor/c-cur-changes.webp",
          alt: "Reviewing an agent’s changes in Cursor.",
          source: "https://cursor.com/blog/cursor-3",
        },
      ],
      review: {
        intro:
          "**Cursor’s Tab suggestions are the hardest thing to replace.** The bill can grow past the monthly fee.",
        good: [
          "**Tab guesses where you’re going.** One user describes it filling in names across files and adding Python imports with a tap of Tab. Some people who tried leaving missed it.",
          "**You can take back a bad AI edit.** Cursor says it saves a point before each big change, so you can return to it and ask again.",
          "**You can import your VS Code setup.** One click brings over settings, shortcuts and extensions, replacing your current setup. Some Microsoft extensions aren’t available.",
        ],
        bad: [
          "**The monthly fee may be only part of the bill.** On new individual plans, using third-party models in Cursor’s agent costs extra and requires Premium ($30 a month) or higher.",
          "**Big projects can trip up the agent.** Some people build whole features with it. Others spend their time cleaning up after it.",
          "**The agents window takes some getting used to.** One developer considered leaving when Cursor moved away from the VS Code layout. The editor is still available alongside the agents window.",
        ],
        quotes: [
          {
            kind: "good",
            text: "I tried Zed for a few days and loved it, but had to switch back to Cursor because I've become dependent on Cursor Tab.",
            emphasis: "I've become dependent on Cursor Tab",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=47959294",
          },
          {
            kind: "good",
            text: "… especially the inline autocomplete is like reading my mind and making the work MUCH faster.",
            emphasis: "inline autocomplete is like reading my mind",
            source: "Hacker News, 2025",
            url: "https://news.ycombinator.com/item?id=43961650",
          },
          {
            kind: "bad",
            text: "I've been using Cursor for a year and struggle to get the agent to make competent changes in a medium sized code base.",
            emphasis: "struggle to get the agent to make competent changes",
            source: "Hacker News, 2025",
            url: "https://news.ycombinator.com/item?id=44068819",
          },
        ],
        questions: [
          {
            q: "What changed when Cursor became Grok Build?",
            a: "**Not much, Cursor’s makers say.** SpaceX bought Cursor in August 2026, and it became Grok Build on November 30. They say the core app works as before. We call it Cursor here because that’s the name most people know.",
            sources: [
              [
                "The makers’ announcement",
                "https://grok.com/news/cursor-is-now-grok-build",
              ],
            ],
          },
          {
            q: "What does Cursor really cost?",
            a: "**More than the plan price if you want other companies’ models.** On new individual plans, Free and Plus give Cursor’s agent only Grok Build’s own models. Claude, GPT and other third-party models start on the $30 monthly Premium plan and draw on prepaid credit at the provider’s API rates. Older Cursor plans keep their terms.",
            sources: [
              [
                "Cursor’s models and pricing",
                "https://docs.grok.com/build/agents-window/models-and-pricing",
              ],
              ["Grok Build pricing", "https://grok.com/pricing"],
            ],
          },
          {
            q: "How well do the editor and the agents fit together?",
            a: "**Well, if you’re happy with two windows.** Cursor has a separate agents window, and one developer keeps it open beside the editor on the same project, switching between the two. If you mostly write the code yourself, the editor still looks a lot like VS Code.",
            sources: [
              ["Cursor’s agents window", "https://cursor.com/blog/cursor-3"],
              [
                "Using both windows",
                "https://news.ycombinator.com/item?id=48224036",
              ],
              [
                "Missing the VS Code layout",
                "https://news.ycombinator.com/item?id=50752154",
              ],
            ],
          },
        ],
      },
    },
  },
  outside: [
    {
      id: "cursor",
      name: "Cursor",
      icon: "cursor.png",
      href: "https://cursor.com/",
      action: "Visit Cursor",
    },
  ],
  compatibility: {
    heading: "Can I bring my VS Code setup?",
    table: {
      takeaway:
        "**Copy the setup across,** then check your extensions in the new marketplace.",
      columns: ["Settings and shortcuts", "Extensions", "What to expect"],
      rows: [
        {
          app: "VS Code (OSS)",
          cells: [
            { status: "verified", text: "Copyable" },
            { status: "partial", text: "From Open VSX" },
            "**You can bring your VS Code settings.** Ours still worked after a restart in self-hosted code-server. We haven’t tried the move in the version you install here. Python and Jupyter are in Open VSX.",
          ],
        },
        {
          app: "Zed",
          cells: [
            { status: "partial", text: "Imports the basics" },
            { status: "missing", text: "Do not come along" },
            "Zed imports basics like font, tab width and autosave. **Set custom shortcuts again.** VS Code extensions don’t transfer.",
          ],
        },
        {
          app: "Cursor",
          cells: [
            { status: "verified", text: "Imports from VS Code in one click" },
            {
              status: "partial",
              text: "From Open VSX, and some Microsoft tools are missing",
            },
            "Cursor imports VS Code settings, shortcuts and extensions in one click, replacing your current setup. Some Microsoft extensions are not available.",
          ],
        },
      ],
      caption:
        "Pylance, Live Share and Microsoft’s C# and C++ tools were missing from Open VSX when we checked.",
    },
    body: "**A few missing tools matter more than a familiar layout.**",
    evidence: {
      label: "code-server guide",
      href: "https://coder.com/docs/code-server/guide",
    },
  },
};
