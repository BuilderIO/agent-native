import { zedChanges } from "../clips";
import type { AppGuide } from "../types";
import { vsCodePerformance } from "../vs-code-performance";
import { creditParts, works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const zed: AppGuide = {
  id: "zed",
  name: "Zed",
  path: "/apps/reviews/zed/",
  quickTake:
    "Try **Zed** for built-in Python and TypeScript debugging. You can start editing without an account.",
  title: "Zed review 2027: Can it replace VS Code or Cursor?",
  description:
    "Zed is a free, open-source code editor that runs the AI agent you choose, or none at all. You don’t need an account to edit.\n\nZed has its own extension catalog, so check for tools you depend on before switching.",
  edition: "Tested December 2026 · Zed 1.33.0 for Mac",
  choice:
    "A free, open-source VS Code and Cursor alternative that runs the AI agent you choose",
  reason:
    "Zed puts code at the center and lets you choose an AI agent, or none, for people who edit across several files at once. You don’t need an account to edit. VS Code goes further with extensions, notebooks and harder merge conflicts.",
  verdict: {
    intro:
      "If you browse databases inside VS Code, switching to **Zed** may mean opening another app. Its extensions can’t add panels.",
    good: [
      "**You can start debugging without an extension.** Zed lists built-in debuggers for eight languages, including Python and TypeScript.",
      "**You choose the AI, or none at all.** Zed lists Claude, Codex, Copilot and OpenCode as outside agents you can connect. One setting hides the AI tools.",
      "**People say it feels light.** Some who switched from VS Code praise Zed’s speed.",
    ],
    bad: [
      "**Zed extensions cannot add custom panels such as a database browser.**",
      "**There’s no full notebook editor.** Zed says it can run code cells in an ordinary file and show the results. VS Code opens Jupyter notebooks with a free extension.",
      "**People coming from PyCharm often go back.** One Python developer kept going back to PyCharm. Another found VS Code handled a large TypeScript project better.",
    ],
  },
  window: {
    src: "/store-preview/guides/vs-code/d-zed-main.webp",
    width: 1600,
    height: 1000,
    alt: "Zed open on the scheduling project, with round-robin.ts code in the middle and the project files on the right",
  },
  slides: [
    {
      src: "/store-preview/guides/vs-code/d-zed-main.webp",
      alt: "Zed open on the scheduling project, with round-robin.ts code in the middle and the project files on the right",
      width: 1600,
      height: 1000,
    },
  ],
  originalLead: "/store-preview/guides/vs-code/d-vs-main.webp",
  headline: "What is Zed like next to VS Code?",
  body: "**Zed leaves most of the window for your code.** VS Code gives you more to keep open around it, from a list of tests to whole panels added by extensions. If you use those every day, you’ll notice the gap.",
  result:
    "Zed also lets you edit right in the search results. When a name changes in several files, you can check the surrounding lines and fix each one without opening a row of tabs.",
  snag: "There’s no list of tests to work through in Zed. You start each one beside its code.",
  comparison: "Features: can Zed replace VS Code?",
  tradeoff:
    "**Zed covers everyday editing, Git and debugging, but VS Code goes further for some projects.** VS Code can open a project in a container while Zed’s support is still in development. Zed says you can run agents on your computer or one you connect to.",
  stories: [
    {
      kind: "story",
      id: "agents",
      heading: "Can Zed use the AI you already pay for?",
      blocks: [
        {
          text: [
            "**You can connect Claude, Codex, Copilot or OpenCode, Zed says.** Your provider handles sign-in and billing, and Zed doesn’t charge a separate connection fee.",
          ],
        },
        {
          text: [
            "**Which agent you can use depends on your provider’s plan.**",
          ],
        },
        {
          images: [
            {
              label: "Zed",
              src: "/store-preview/guides/zed-review/zed-agents.webp",
              alt: "Zed with a list of AI conversations grouped by project, and one of them working through a plan",
              width: 2400,
              height: 1358,
            },
            {
              label: "Cursor",
              src: "/store-preview/guides/zed-review/cursor-agents.webp",
              alt: "Cursor with a list of agents on the left, a summary of finished work, and the changed files on the right",
              width: 1846,
              height: 972,
            },
          ],
        },
        {
          text: [
            "**An agent may behave differently inside Zed.** One person used Codex in Zed but preferred Claude in its own app.",
          ],
        },
        {
          text: ["We haven’t connected these agents ourselves."],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "Agents that work in Zed",
          href: "https://zed.dev/docs/ai/external-agents",
        },
        ", ",
        {
          text: "One person’s experience",
          href: "https://news.ycombinator.com/item?id=50237099",
        },
        ", ",
        {
          text: "Zed’s picture",
          href: "https://zed.dev/blog/parallel-agents",
        },
        ", ",
        {
          text: "Cursor’s picture",
          href: "https://cursor.com/blog/cursor-3",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "changes",
      heading: "How easy is it to review changes across several files?",
      blocks: [
        {
          text: [
            "**Zed suits a fix that touches a handful of files.** Every changed file is on one page, with old and new code side by side, and you can correct a line without leaving the review. One developer who still checks code by hand calls it “a nice diff view”.",
          ],
        },
        {
          images: [
            {
              label: "Zed",
              src: "/store-preview/guides/cursor/d-zed-git.webp",
              alt: "Zed showing old and new lines side by side in the README and round-robin.ts, with additions in green",
              width: 1600,
              height: 1000,
            },
            {
              label: "VS Code",
              src: "/store-preview/guides/zed-review/vs-code-side-by-side.webp",
              alt: "VS Code showing one file’s old lines on the left and its new lines on the right, with additions in green",
              width: 1801,
              height: 1045,
            },
          ],
        },
        {
          text: [
            "That one page can become tiring when an agent changes a lot of files. One developer found it hard going, and another who likes Zed still prefers VS Code for checking AI edits.",
          ],
        },
        {
          text: [
            "**Zed keeps the whole review together.** VS Code lets you focus on one file at a time.",
          ],
        },
      ],
      clip: zedChanges,
      credit: [
        "Sources: ",
        { text: "Git in Zed", href: "https://zed.dev/docs/git" },
        ", ",
        {
          text: "Reviewing an agent’s changes",
          href: "https://zed.dev/docs/ai/agent-panel",
        },
        ", ",
        {
          text: "Likes Zed’s view",
          href: "https://news.ycombinator.com/item?id=50753492",
        },
        ", ",
        {
          text: "Finds it tiring",
          href: "https://news.ycombinator.com/item?id=47960850",
        },
        ", ",
        {
          text: "Prefers VS Code for this",
          href: "https://news.ycombinator.com/item?id=49871211",
        },
        ", ",
        {
          text: "How Zed shows changes side by side",
          href: "https://zed.dev/blog/split-diffs",
        },
        ". Picture: ",
        ...creditParts([works.diffEditor]),
      ],
    },
    {
      kind: "story",
      id: "conflicts",
      heading: "Can I combine two versions of a conflicting line?",
      blocks: [
        {
          text: [
            "**Zed is fine when one side is clearly right.** It marks each clash in the file, and you choose your version, theirs or both.",
          ],
        },
        {
          images: [
            {
              label: "Zed",
              src: "/store-preview/guides/zed-review/d-zed-conflict.webp",
              alt: "Zed showing a conflict inside the file, one version in green above the other in blue, with the buttons Use HEAD, Use no-show-tiebreak and Use Both",
              width: 1600,
              height: 1000,
            },
            {
              label: "VS Code",
              src: "/store-preview/guides/zed-review/d-vs-merge.webp",
              alt: "VS Code’s merge editor on the same conflict, with the incoming and current versions side by side above the result",
              width: 1600,
              height: 1000,
            },
          ],
        },
        {
          text: [
            "**VS Code is better when the answer needs parts of each version.** It shows both above a separate result, so you can see what you’re combining. In Zed you have to edit that mix in the file by hand.",
          ],
        },
        {
          text: [
            "If your team often changes the same code, that’s a good reason to keep VS Code installed.",
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "Merge conflicts in Zed",
          href: "https://zed.dev/docs/git",
        },
        ", ",
        {
          text: "VS Code’s merge editor",
          href: "https://code.visualstudio.com/docs/sourcecontrol/merge-conflicts",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "debugging",
      heading: "Is Zed’s debugger good enough to leave VS Code?",
      blocks: [
        {
          text: [
            "**For a small TypeScript project, Zed covered the basics.** You can stop at a line, step through the code, check your variables and try an expression. The main difference from VS Code is where things sit.",
          ],
        },
        {
          text: [
            "Zed keeps them in one panel below the code, while VS Code puts the call stack and breakpoints down the left side.",
          ],
        },
        {
          images: [
            {
              label: "Zed",
              src: "/store-preview/guides/vs-code/d-zed-debug.webp",
              alt: "Zed paused on line 16 of a script, with the debugger’s frames, console and terminal in a row below the code",
              width: 1600,
              height: 1000,
            },
          ],
        },
        {
          text: [
            "**Your language matters more than the layout.** Zed supports Python, JavaScript, Go, Rust and C++ out of the box, and other languages need an extension.",
          ],
        },
      ],
      credit: [
        "Source: ",
        {
          text: "Zed’s debugger",
          href: "https://zed.dev/docs/debugger",
        },
        ".",
      ],
    },
  ],
  performance: vsCodePerformance.summary,
  compatibility: {
    heading: "Does your VS Code setup work in Zed?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "**Your project files stay usable in Zed.** Our edits matched the originals almost byte for byte; one file gained a final newline.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "VS Code settings (fonts, tabs, autosave, terminal)",
          cells: [
            { status: "partial", text: "Basic settings imported" },
            "Zed imported our font, font size, tab width, autosave and terminal font size. Check terminal variables. Zed 1.33.0 added extra quotes to both values we imported from VS Code 1.151.1.",
          ],
        },
        {
          app: "Extensions and your own shortcuts",
          cells: [
            { status: "missing", text: "Not brought over" },
            "**Set custom shortcuts again.** Neither of ours transferred, but both worked when we added them in Zed. VS Code extensions don’t transfer.",
          ],
        },
        {
          app: "Project code (same folder)",
          cells: [
            { status: "verified", text: "No changes needed" },
            "Both editors work directly on your source files, so there’s no project to convert.",
          ],
        },
      ],
    },
    body: "**Zed has its own extension catalog, and it cannot run VS Code extensions.**",
    evidence: {
      label: "Zed 1.33.0 default settings",
      href: "https://github.com/zed-industries/zed/blob/v1.33.0/assets/settings/default.json",
    },
  },
  takeaway:
    "**Try Zed if you often edit several files together** or want to use Claude Code or Codex beside your code. **Keep VS Code for notebooks, its merge editor or an extension you can’t replace.** Stay with Cursor if you’d miss its Tab suggestions.\n\nOpen a real project in Zed for a week and note each time you go back.",
  feedback:
    "The grades compare Zed with VS Code. We used both Mac apps to edit files, run a program in the terminal, debug it, review Git changes and resolve a merge conflict.\n\nOther features come from documentation and public code. We used Cursor’s documentation, pictures and user reports for the advice on switching from Cursor.\n\nDevelopment tracks months with a dated public release from December 2025 through November 2026. Comments on how fast Zed feels come from users.",
  method: [
    [
      "We used AI models from Anthropic, OpenAI, Google and Meta to help prepare this review and sort user reports. Some of these companies also make competing coding tools.",
    ],
    [
      "We made a one-word edit in 10 projects in Zed and compared the saved files with the originals. Nine matched exactly; one gained a final newline in package.json. In a separate check, Zed kept an extra blank line at the end of package.json in 0 of 10 projects.",
    ],
  ],
  original: "vs-code",
  studies: {},
  notes: {
    "vscode-extensions":
      "Zed has its own extensions. It can’t run VS Code extensions.",
    panels:
      "VS Code extensions can add a whole panel, such as a database browser. Zed extensions can add languages, themes and tools, but no panels.",
    notebooks:
      "VS Code opens Jupyter notebooks with a free extension. Zed can run cells in an ordinary file and show the results, but it lacks a full notebook editor.",
    merge:
      "VS Code can show the two versions above the result. Zed marks the conflict inside the file and lets you take either side or both.",
    browser:
      "Zed runs on the desktop. For full access to VS Code in a browser, set up a tunnel to a computer that stays on.",
    "multi-file":
      "Zed lets you edit files right in the search results. VS Code can show several changed files together for editing, but its search results don’t work that way.",
    "web-requests":
      "VS Code has the free httpYac extension. Zed’s Kulala HTTP extension needs a separate tool.",
    collab:
      "Zed has live collaboration built in. In VS Code, collaborators use Microsoft’s free Live Share extension.",
    containers:
      "VS Code can open a project in a container. Zed’s support is still in development.\n\nYou have to restart the container yourself after changing its settings.",
    tests:
      "VS Code lists tests and their results in a sidebar. In Zed you start a test beside its code, with no list to work through.",
    shortcuts: "You can change keyboard shortcuts in both editors.",
    extensions: "Zed has its own catalog. VS Code has a much larger selection.",
    terminal: "Both editors have a built-in terminal.",
    git: "You can review changes and commit them in either editor.",
    compare: "In either editor, pick two files to see what’s different.",
    refactoring:
      "Both editors can rename a symbol throughout a project or turn a block of code into a function. The options depend on the language.",
    debugging: "Both Zed and VS Code have debuggers.",
    ai: "VS Code includes Copilot. Zed has its own agent panel.",
    predictions:
      "Copilot suggests your next edit in VS Code. Zed lets you choose the provider.",
    "review-ai":
      "In either editor, you can keep one change from an agent and discard the rest.",
    agents: "Both editors support Claude Code and Codex.",
    parallel: "Both editors let you run several agents at once.",
    models: "Both editors let you switch models or use your own API key.",
    "local-models":
      "Both editors can use a model running on your own computer through a tool such as Ollama.",
    "open-source":
      "Zed is fully open source. VS Code’s core is open source, but the app you download from Microsoft adds proprietary parts.",
    "ai-off": "In either editor, one setting hides the built-in AI tools.",
    remote: "Both desktop apps let you open a project on another computer.",
    ports:
      "Both editors let you open a site running on another computer. In Zed, list the ports in your settings before connecting.",
    vim: "Zed has Vim mode built in. VS Code has a free Vim extension.",
  },
  questions: [
    [
      "Is Zed really free?",
      "**Yes.** You can edit without an account. Zed doesn’t charge for connecting an outside agent, but its provider may require an account or a paid plan.\n\nZed lists its own unlimited edit predictions on the $10 monthly Pro plan.",
      "Zed’s plans",
      "https://zed.dev/docs/account/plans-and-pricing",
    ],
    [
      "Can I use Zed without any AI?",
      "**Yes.** One setting turns all of it off. Editing, Git and debugging work as before.",
      "Turning AI off in Zed",
      "https://zed.dev/docs/ai/quick-start",
    ],
    [
      "Do VS Code extensions work in Zed?",
      "**No.** Zed has its own, and many add a language or a theme.",
      "Zed’s extensions",
      "https://zed.dev/extensions",
    ],
    [
      "Does Zed support my programming language?",
      "**Zed supports Python, JavaScript, Go, Rust and C++ out of the box.** Other languages need an extension.",
      "Languages in Zed",
      "https://zed.dev/docs/languages",
    ],
    [
      "Is Cursor the same as Grok Build now?",
      "**Yes.** Cursor became Grok Build in November 2026.",
      "Cursor is now Grok Build",
      "https://grok.com/news/cursor-is-now-grok-build",
    ],
    [
      "Can two people edit the same file in Zed?",
      "**Yes, live, with voice.** Both of you need to sign in. Share only with people you trust, because they can reach the files in that project.",
      "Working together in Zed",
      "https://zed.dev/docs/collaboration/overview",
    ],
  ],
  reports: [
    {
      name: "Zed",
      love: "People praise **how fast and light Zed feels**. One developer who switched from VS Code liked being able to turn off AI.",
      miss: "**Extensions they use in VS Code.** One developer couldn’t bring over a tool for chip designers. Another found it tiring to review many changed files in one view.",
      quotes: [
        {
          text: "It just works, it doesn’t lag, and it doesn’t eat all my RAM.",
          emphasis: "It just works, it doesn’t lag",
          source: "Hacker News, April 2026",
          href: "https://news.ycombinator.com/item?id=47952818",
        },
        {
          text: "It is super fast, intuitive to use and open source.",
          emphasis: "super fast, intuitive to use and open source",
          source: "Hacker News, November 2026",
          href: "https://news.ycombinator.com/item?id=50381494",
        },
        {
          text: "I would love to port it to Zed, but I can't because it's a visualization extension with a custom webview.",
          emphasis: "but I can't because it's a visualization extension",
          source: "Hacker News, January 2026",
          href: "https://news.ycombinator.com/item?id=46506897",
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
    {
      name: "Cursor",
      love: "People praise **Cursor’s Tab suggestions**. One developer keeps the editor and the agents window open on the same project.",
      miss: "**The familiar VS Code layout.** One developer was thinking of leaving Cursor because of the change.",
      quotes: [
        {
          text: 'Cursor Tab is just far better than any other "next edit" prediction I\'ve used.',
          emphasis: "Cursor Tab is just far better than any other",
          source: "Hacker News, August 2026, from someone who moved to Zed",
          href: "https://news.ycombinator.com/item?id=49137325",
        },
        {
          text: "Cursor still supports both the IDE and the Agents window, open at the same time, in the same project. I frequently use both and switch back and forth between them.",
          emphasis: "supports both the IDE and the Agents window",
          source: "Hacker News, May 2026",
          href: "https://news.ycombinator.com/item?id=48224036",
        },
        {
          text: "I am using Cursor but now has departed from VS code like UI so probably going back to neovim and opencode",
          emphasis: "probably going back to neovim and opencode",
          source: "Hacker News, December 2026",
          href: "https://news.ycombinator.com/item?id=50752154",
        },
      ],
    },
  ],
};
