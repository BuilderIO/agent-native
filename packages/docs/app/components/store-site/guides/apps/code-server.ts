import { clipSlide, codeServerEdit, codeServerFold } from "../clips";
import type { AppGuide } from "../types";
import { vsCodePerformance } from "../vs-code-performance";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const codeServer: AppGuide = {
  id: "code-server",
  name: "VS Code (OSS)",
  path: "/apps/reviews/code-server/",
  title: "VS Code (OSS) review 2027: Can it replace Visual Studio Code?",
  description:
    "VS Code (OSS) opens your existing projects inside Agent-Native, but its extension catalog is missing some of Microsoft’s most popular tools.",
  edition:
    "December 2026 · VS Code (OSS) in Agent-Native · code-server 4.150.0",
  choice: "An open-source VS Code you can customize down to the layout",
  reason:
    "VS Code (OSS) is the open-source editor behind VS Code, for people who want the same editor without Microsoft’s own build. Your projects and Git repositories carry over, but extensions come from Open VSX, which lacks some of Microsoft’s most popular tools. Run it inside Agent-Native, or host code-server yourself and use it in a browser.",
  verdict: {
    intro:
      "VS Code (OSS) is the open-source editor behind VS Code, with the same editor, your projects and your Git repositories. **Will your extensions and setup feel at home there?**",
    good: [
      "**Coder says you can copy settings and shortcuts from VS Code.** We haven’t checked which ones work after the move.",
      "**You can share one setup across devices.** If you host code-server yourself, you can reach your tools from another laptop or an iPad with a keyboard.",
      "**You can change the editor itself.** Coder publishes the source for code-server, so you can adapt it and host your own copy.",
    ],
    bad: [
      "**Check your extensions first.** Open VSX is missing some of Microsoft’s most popular VS Code extensions, including Pylance, Live Share and Microsoft’s C# and C++ tools.",
      "**If you host it yourself, you look after the server.** Anyone who gets in can run commands on that computer. Keep the password on, and use SSH or an encrypted web address to reach it from outside your home.",
      "**A browser tab can get in the way.** If you host code-server yourself, the browser may intercept some shortcuts. On an iPad, Safari can pause the editor when you switch away.",
    ],
  },
  window: {
    src: "/store-preview/guides/code-server-review/oss-notebook.webp",
    width: 2000,
    height: 1250,
    alt: "VS Code (OSS) with a notebook open in the editor",
  },
  slides: [clipSlide(codeServerEdit), clipSlide(codeServerFold)],
  originalLead: "/store-preview/guides/vs-code/d-vs-main.webp",
  headline: "What is VS Code (OSS) like next to VS Code?",
  body: "**It feels like the VS Code you know, because it is built from the same open-source core.** Your projects and Git repositories open as they are.\n\nWhat changes is where the editor runs. The Agent-Native version runs code-server on your computer and opens your project inside Agent-Native, or you can host code-server yourself and connect from a browser on another device.",
  result:
    "With your own server, you can move between a laptop and a tablet without setting up the project twice. One developer kept it on a home server for years and could edit from wherever they were.",
  snag: "An iPad takes some patience. Adding the editor to the home screen brought back Cmd+N for one person, but switching back from Safari left their keyboard unresponsive.",
  comparison: "Features: can VS Code (OSS) replace VS Code?",
  tradeoff:
    "**Start with the extensions you use every day.** If you work in a container, you’ll need to set it up yourself and run code-server inside it.\n\nOpen VSX didn’t list Microsoft’s Dev Containers extension. If you just want to edit from a browser now and then, Microsoft’s free web editor does that. Open VSX is missing some popular Microsoft extensions, including Pylance and Live Share, so check yours first.",
  stories: [
    {
      kind: "story",
      id: "extensions",
      heading: "Do VS Code extensions work in VS Code (OSS)?",
      blocks: [
        {
          text: [
            "**This is the likeliest reason to stay with VS Code.** VS Code (OSS) gets its extensions from Open VSX, a separate catalog from Microsoft’s. It lists many popular extensions, including GitLens, Prettier and ESLint.",
          ],
        },
        {
          text: [
            "Pylance, Microsoft’s C# and C++ tools, Live Share and Remote SSH weren’t there. If your work depends on one of them, that may settle it.",
          ],
        },
        {
          images: [
            {
              label: "VS Code (OSS)",
              src: "/store-preview/guides/code-server-review/oss-pylance.webp",
              alt: "VS Code (OSS) Extensions sidebar searching for python.vscode-pylance and showing No extensions found",
              width: 600,
              height: 420,
            },
          ],
        },
        {
          text: [
            "A listing doesn’t guarantee that an extension works in this editor, so try the ones you use every day before you move.",
          ],
        },
        {
          text: [
            "**Agents and MCP servers work through extensions.** You can hand work between agents in the Agents panel, and connect MCP servers for databases and ticket trackers.",
          ],
        },
        {
          text: [
            "VS Code (OSS) reads MCP server settings itself, and agents reach them through an extension.",
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "Why it can’t use Microsoft’s catalog",
          href: "https://coder.com/docs/code-server/FAQ#why-cant-code-server-use-microsofts-extension-marketplace",
        },
        ", ",
        {
          text: "Search Open VSX",
          href: "https://open-vsx.org/",
        },
        ", ",
        {
          text: "Chose VS Code instead",
          href: "https://news.ycombinator.com/item?id=37402015",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "feel",
      heading: "Can you keep your VS Code shortcuts?",
      blocks: [
        {
          text: [
            "**You can copy your VS Code shortcuts, Coder says, but check which ones work.** If you host the editor yourself, your browser keeps some shortcuts, such as the one that closes a tab.",
          ],
        },
        {
          images: [
            {
              label: "VS Code (OSS)",
              src: "/store-preview/guides/vs-code/d-oss-find.webp",
              alt: "VS Code (OSS) with Quick Open listing slots.ts, SlotPicker.tsx and slots.test.ts over a TypeScript file",
              width: 1440,
              height: 900,
            },
          ],
        },
        {
          text: [
            "Installing VS Code (OSS) as an app from Chrome gets around that. In other browsers you may have to pick new shortcuts for a few things.",
          ],
        },
        {
          text: [
            "It won’t bother everyone. One person who uses the editor in a browser says even the shortcuts work perfectly.",
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "Fixing keyboard shortcuts",
          href: "https://coder.com/docs/code-server/FAQ#how-do-i-make-my-keyboard-shortcuts-work",
        },
        ", ",
        {
          text: "Shortcuts work",
          href: "https://news.ycombinator.com/item?id=43183357",
        },
        ", ",
        {
          text: "Reusing your VS Code settings",
          href: "https://coder.com/docs/code-server/FAQ#how-can-i-reuse-my-vs-code-configuration",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "own-server",
      heading: "Can you run VS Code (OSS) on your own server?",
      blocks: [
        {
          text: [
            "**It’s a good fit if you’re already comfortable looking after a server.** Your code and terminal stay on that computer, whichever screen you use. The makers recommend reaching it over SSH, or through a web address with encryption if you’ll use an iPad.",
          ],
        },
        {
          text: [
            "For a quick edit, Microsoft’s free web editor saves you that setup. For a terminal and debugger there, you’ll need a tunnel to a computer running VS Code.",
          ],
        },
        {
          text: [
            "To run it yourself, install code-server on a computer you look after and open it in a browser. Several people keep it on a home server or a rented one, and some run it in a container.",
          ],
        },
        {
          text: [
            "It isn’t made for sharing with a team. There’s one password and no separate accounts, so each person needs their own copy.",
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "Setting it up safely",
          href: "https://coder.com/docs/code-server/guide",
        },
        ", ",
        {
          text: "Passwords and sharing a server",
          href: "https://coder.com/docs/code-server/FAQ",
        },
        ", ",
        {
          text: "At home",
          href: "https://news.ycombinator.com/item?id=28860451",
        },
        ", ",
        {
          text: "On a rented server",
          href: "https://news.ycombinator.com/item?id=40607107",
        },
        ", ",
        {
          text: "In a container",
          href: "https://news.ycombinator.com/item?id=24811474",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "tablet",
      heading: "Can you code on an iPad with VS Code (OSS)?",
      blocks: [
        {
          text: [
            "**You can code on an iPad, but keep a laptop for longer sessions.** Safari can pause the editor when you switch away, and one person gave up after months.",
          ],
        },
        {
          text: [
            "It does work for some people. One developer coded on an 8-inch iPad during a long bus commute, connected to a rented server.",
          ],
        },
        {
          text: [
            "Bring a keyboard, and add code-server to the home screen. That frees up screen space and unlocks more shortcuts.",
          ],
        },
        {
          images: [
            {
              label: "VS Code (OSS)",
              src: "/store-preview/guides/code-server-review/oss-tablet.webp",
              alt: "code-server at tablet width showing the file explorer on the left and Express lib/view.js open in the editor",
              width: 2000,
              height: 1390,
            },
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "VS Code (OSS) on an iPad",
          href: "https://coder.com/docs/code-server/ipad",
        },
        ", ",
        {
          text: "The bus commute",
          href: "https://news.ycombinator.com/item?id=41366672",
        },
        ", ",
        {
          text: "Gave up on the iPad",
          href: "https://news.ycombinator.com/item?id=36533442",
        },
        ", ",
        {
          text: "Shortcuts on an iPad",
          href: "https://news.ycombinator.com/item?id=29027498",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "open-files",
      heading: "Can you see all your open files at once?",
      blocks: [
        {
          text: [
            "**Worth adding if you keep a lot of files open.** A row of tabs along the top soon gets too crowded to read, so the Vertical Tabs mod lists your files down the side instead, where there’s room for their full names.",
          ],
        },
        {
          text: ["With only a few files open, the ordinary tabs are fine."],
        },
        {
          text: [
            "If you split the window, the list is grouped by side, so you can tell which file is where. You can search it too.",
          ],
        },
        {
          images: [
            {
              label: "VS Code (OSS) with the Vertical Tabs mod",
              src: "/store-preview/mods/code-server-vertical-tabs-detail.webp",
              alt: "VS Code (OSS) with the Vertical Tabs mod listing six open files in two groups beside the code",
              width: 2880,
              height: 1800,
            },
          ],
        },
      ],
    },
  ],
  performance: vsCodePerformance.summary,
  compatibility: {
    heading: "Does your VS Code setup work in VS Code (OSS)?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "**Your project files work as they are,** but some extensions may be missing.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Project files",
          cells: [
            { status: "verified", text: "Same files" },
            "Both editors open the same local folders and Git repositories without converting project files.",
          ],
        },
        {
          app: "Settings & shortcuts",
          cells: [
            { status: "unknown", text: "Documented, not tested" },
            "**Coder says you can copy settings and shortcuts from VS Code.** Self-hosted browser tabs can intercept some shortcuts.",
          ],
        },
        {
          app: "VS Code extensions",
          cells: [
            { status: "partial", text: "36 of 50 listed" },
            "Open VSX listed 36 of the 50 most installed VS Code extensions we checked (including GitLens, Prettier and ESLint). **Pylance, Live Share, Remote SSH, Dev Containers and Microsoft C#/C++ were missing.**",
          ],
        },
      ],
      caption:
        "We counted listings in Open VSX. We didn’t test whether the extensions work in the Agent-Native version.",
    },
    body: "**Check for .vsix packages if an extension is missing.** If Open VSX doesn’t list one you depend on, see whether the publisher offers a .vsix download for other editors.",
    evidence: {
      label: "Reusing your VS Code settings",
      href: "https://coder.com/docs/code-server/FAQ#how-can-i-reuse-my-vs-code-configuration",
    },
  },
  takeaway:
    "**Try VS Code (OSS) if you want to customize the editor inside Agent-Native.** Check your five most-used extensions in Open VSX first.\n\n**Keep VS Code if you rely on Pylance or Microsoft’s C# or C++ tools.** To use one project from a laptop and a tablet, you can host code-server yourself.",
  feedback:
    "We checked the projects’ documentation, public code and Open VSX listings. We didn’t sign in to any AI service.\n\nDevelopment tracks months with a dated public release from December 2025 through November 2026.",
  method: [
    [
      "We withdrew the Features and Overall grades for VS Code (OSS) because we couldn’t verify enough features in the version Get installs. Features marked unknown may still work.",
    ],
    [
      "Claude drafted this review, GPT edited it, and Gemini and Muse helped sort the user reports. Their makers, Anthropic, OpenAI, Google and Meta, offer coding tools that compete with GitHub Copilot.",
    ],
  ],
  original: "vs-code",
  studies: {},
  notes: {
    "open-source":
      "VS Code (OSS) comes from VS Code’s open-source core. The app you download from Microsoft adds proprietary parts on top of that core.",
    "vscode-extensions":
      "VS Code (OSS) uses Open VSX. We found 36 of the 50 most installed VS Code extensions listed there.",
    panels:
      "VS Code extensions can add panels, such as a database browser or a live preview.",
    notebooks:
      "VS Code opens Jupyter notebooks with a free extension. Open VSX lists Jupyter, but we couldn’t verify that it works in VS Code (OSS).",
    merge:
      "VS Code can show the two versions above the result when people change the same lines.",
    browser:
      "You can host code-server yourself to use VS Code (OSS) in a browser. For full access to VS Code in a browser, set up a tunnel to a computer that stays on.",
    "multi-file":
      "In VS Code you can edit several changed files together. You can’t edit the files directly in search results.",
    "web-requests":
      "VS Code has the free httpYac extension. Open VSX lists it too, but we couldn’t verify it in VS Code (OSS).",
    collab:
      "We couldn’t verify live collaboration in VS Code. VS Code (OSS) supports CodeTogether (documented), with free sessions up to an hour.",
    containers:
      "VS Code can open a project in a container. Open VSX didn’t list Microsoft’s extension for this.\n\nWith VS Code (OSS), set up the container first and run code-server inside it.",
    tests:
      "VS Code lists tests and their results in a sidebar. We couldn’t confirm that the Agent-Native version of VS Code (OSS) can run and debug tests.",
    shortcuts:
      "Both editors let you change shortcuts. If you host code-server yourself, your browser may keep some shortcuts for itself.\n\nInstalling it as a web app in Chrome gets them back.",
    extensions:
      "VS Code uses Microsoft’s larger catalog. VS Code (OSS) uses Open VSX.",
    terminal:
      "Both have a terminal. In VS Code (OSS), commands run on the computer hosting the editor.",
    git: "You can review changes and commit them in either editor.",
    compare: "In VS Code, pick two files to see what’s different.",
    refactoring:
      "VS Code can rename a symbol throughout a project or turn a block of code into a function. The options depend on the language.",
    debugging:
      "VS Code lets you set breakpoints. Open VSX lists the Python debugger, but we couldn’t verify debugging in VS Code (OSS).",
    ai: "Microsoft’s VS Code includes Copilot. We couldn’t confirm whether the Agent-Native version of VS Code (OSS) includes it.",
    predictions: "In Microsoft’s VS Code, Copilot suggests your next edit.",
    "review-ai":
      "In VS Code, you can keep one change from an agent and discard the rest.",
    agents:
      "VS Code supports Claude Code and Codex. Open VSX lists both extensions, but we couldn’t verify them in VS Code (OSS).",
    parallel: "VS Code can run several agents at once.",
    models:
      "VS Code lets you switch models. For suggestions in VS Code (OSS), the free Twinny extension supports Mistral, DeepSeek and OpenRouter.\n\nProviders may charge for use.",
    "local-models":
      "Both editors can use a model running through a tool such as Ollama. In VS Code (OSS), the free Cline extension connects to the model on the computer hosting the editor.",
    "ai-off": "In VS Code, one setting hides the built-in AI tools.",
    remote:
      "VS Code can open a project over SSH. To work remotely with VS Code (OSS), host code-server on the remote computer and connect in a browser.",
    ports: "Both editors let you open a site running on another computer.",
    vim: "VS Code has a free Vim extension. Open VSX lists Vim, but we couldn’t verify it in VS Code (OSS).",
  },
  questions: [
    [
      "Is VS Code (OSS) the same as VS Code?",
      "**They share the same open-source core.** Microsoft adds its own catalog, extensions and license to VS Code. The Agent-Native version of VS Code (OSS) runs Coder’s code-server inside Agent-Native.",
      "How the two differ",
      "https://coder.com/docs/code-server/FAQ#why-cant-code-server-use-microsofts-extension-marketplace",
    ],
    [
      "Is VS Code (OSS) free?",
      "**Yes,** and so is VS Code. The Agent-Native version runs on your computer.\n\nIf you choose to host code-server on a rented server, you pay the hosting company.",
      "The license",
      "https://github.com/coder/code-server/blob/main/LICENSE",
    ],
    [
      "Can it run on a small or old computer?",
      "**It depends on the project.** The computer running code-server needs enough memory for the editor and your tools. If you host it on a more powerful machine, you can connect from a tablet or an older computer.",
      "What it needs",
      "https://coder.com/docs/code-server/requirements",
    ],
    [
      "Can I use Claude Code or Codex in it?",
      "**Open VSX lists both extensions.** We couldn’t verify that they work in the version Get installs. Try the one you use before you rely on it.",
      "Claude Code on Open VSX",
      "https://open-vsx.org/extension/Anthropic/claude-code",
    ],
    [
      "Can I host code-server on Windows?",
      "**Yes.** Coder offers a Windows download from its GitHub releases page.\n\nYou can also connect from Windows to a host running macOS or Linux.",
      "The first Windows release",
      "https://github.com/coder/code-server/releases/tag/v4.137.0",
    ],
    [
      "Can VS Code run in a browser too?",
      "**Yes.** Microsoft’s free web editor works for light edits. For a terminal and debugger, you can connect to a computer running VS Code through a tunnel.",
      "VS Code on the web",
      "https://code.visualstudio.com/docs/setup/vscode-web",
    ],
  ],
  reports: [
    {
      name: "VS Code (OSS)",
      love: "People like **coding from a tablet or browser**, with the real work running on another computer. Several host it themselves.",
      miss: "**VS Code’s full set of extensions.** People using an iPad also describe losing keyboard shortcuts or getting disconnected when they switch tabs.",
      quotes: [
        {
          text: "I use it a lot on my Boox tablet with a bluetooth keyboard and it works great.",
          emphasis: "I use it a lot on my Boox tablet",
          source: "Hacker News, August 2023",
          href: "https://news.ycombinator.com/item?id=37278264",
        },
        {
          text: "If you offload the computer to the cloud, and don't need to do anything graphically intense, it makes daily driving an underpowered tablet very easy.",
          emphasis: "makes daily driving an underpowered tablet very easy",
          source: "Hacker News, August 2024",
          href: "https://news.ycombinator.com/item?id=41366672",
        },
        {
          text: "iOS Safari aggressively suspends tabs in the background.",
          emphasis: "iOS Safari aggressively suspends tabs",
          source: "Hacker News, June 2023",
          href: "https://news.ycombinator.com/item?id=36533442",
        },
      ],
    },
    {
      name: "VS Code",
      love: "People like **how quickly they can add support for another language** and open a project on a server over SSH.",
      miss: "**An editor that stays responsive.** One developer sometimes switches to Sublime Text for a few days when VS Code slows down the computer.",
      quotes: [
        {
          text: "VSCode over SSH kinda rocks honestly. I use it with my server all the time.",
          emphasis: "VSCode over SSH kinda rocks honestly",
          source: "Hacker News, December 2025",
          href: "https://news.ycombinator.com/item?id=46431829",
        },
        {
          text: "I could instantly get set up with most languages by installing an extension",
          emphasis: "instantly get set up with most languages",
          source: "Hacker News, April 2024",
          href: "https://news.ycombinator.com/item?id=40034438",
        },
        {
          text: "… sometimes the way it bogs down my system drives me bananas.",
          emphasis: "the way it bogs down my system drives me bananas",
          source: "Hacker News, April 2024",
          href: "https://news.ycombinator.com/item?id=40106312",
        },
      ],
    },
  ],
};
