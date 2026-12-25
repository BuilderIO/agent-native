import type { AppGuide } from "../types";
import { vsCodePerformance } from "../vs-code-performance";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const zed: AppGuide = {
  id: "zed",
  name: "Zed",
  path: "/apps/reviews/zed/",
  title: "Zed review 2027: Can it replace VS Code or Cursor?",
  description:
    "Zed is a free, open-source code editor that runs the AI agent you choose, or none at all. You don’t need an account to edit. Your VS Code extensions stay behind, because Zed has its own catalog.",
  edition: "Tested December 2026 · Zed 1.33.0 for Mac",
  choice:
    "A free, open-source VS Code and Cursor alternative that runs the AI agent you choose",
  reason:
    "Zed keeps code at the center and lets you choose an agent. Its guide explains how to connect Claude or Codex. You don’t need an account to edit.",
  verdict: {
    intro:
      "Zed can put every file you’ve changed on one page and let you edit right there. **That’s handy for a fix that spans several files. VS Code extensions stay behind (Zed has its own catalog), and notebooks and merge conflicts get basic tools.** How much of your setup from VS Code or Cursor, now called Grok Build, can you bring along?",
    good: [
      "**Eight languages have debuggers built in.** Zed’s list includes Python and TypeScript. We stepped through the same program in Zed and VS Code on a Mac.",
      "**You choose the AI, or none at all.** Zed’s guide lists Claude, Codex, Copilot and OpenCode as outside agents. Zed doesn’t charge to connect them, though your provider may. One setting hides the AI tools.",
      "**People say it feels light.** Some who switched from VS Code praise Zed’s speed.",
    ],
    bad: [
      "**Your VS Code extensions stay behind.** Zed has its own catalog. Its documentation lists what an extension can add, and a custom panel such as a database browser isn’t on the list.",
      "**Notebooks and merge conflicts get basic tools.** Zed’s guide shows how to run code cells in an ordinary file, but there’s no finished notebook editor. For a conflict you get three buttons, where VS Code has a full merge editor.",
      "**Try your project’s language tools first.** One Python developer kept going back to PyCharm. Another found VS Code handled a large TypeScript project better.",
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
  body: "In our Mac project, Zed put the files on the right and gave most of the window to the code. VS Code kept its column of tools on the left. **The biggest difference comes when a change spans several files.** Zed lets you work through them in one view.",
  result:
    "Zed’s guide shows how to edit search results too. When a name changes in several files, you can check the surrounding lines and fix each occurrence without opening a row of tabs.",
  snag: "For a big change, one long list can be hard to follow. One developer preferred checking each file separately, especially after an agent had changed several at once.",
  comparison: "Features: can Zed replace VS Code?",
  tradeoff:
    "**You can review changes side by side in Zed and VS Code.** Resolving a conflict is different. VS Code shows both versions above the result, while Zed puts the choices inside the file. VS Code also has a notebook editor and a sidebar for tests. Cursor’s paid cloud agents can keep working after you close your laptop. Zed’s guide describes running agents on your computer or one you connect to.",
  stories: [
    {
      kind: "story",
      id: "agents",
      heading: "Can Zed use the AI you already pay for?",
      blocks: [
        {
          text: [
            "Zed’s documentation lists Claude, Codex, Copilot and OpenCode as agents you can connect. Each provider handles its own sign-in and billing.",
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
            "**On the plus side:** Zed’s guide says you can run several agents at once without paying Zed to connect them. On Cursor’s new individual plans, using third-party models in its own agent requires Premium or higher. Premium costs $30 a month, plus usage.",
          ],
        },
        {
          text: [
            "**Falls short:** Agents don’t always behave in Zed as they do in their own apps. One person used Codex in Zed but preferred to use Claude in its own app.",
          ],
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
          text: "Cursor’s plans and models",
          href: "https://docs.grok.com/build/agents-window/models-and-pricing",
        },
        ", ",
        {
          text: "Grok Build pricing",
          href: "https://grok.com/pricing",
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
      heading: "Can you review changes side by side in Zed?",
      blocks: [
        {
          text: [
            "Yes. Zed shows old and new code next to each other, with every changed file in one long page. Typing can continue right there. An agent’s changes can also be accepted or rejected piece by piece, by Zed’s documentation. In our Zed window, the change to the README sits above the change to the code.",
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
            "**Works well:** You can correct a line as you review it without going back to the file tree. One developer who still checks code by hand calls it “a nice diff view”.",
          ],
        },
        {
          text: [
            "**Falls short:** For an agent’s changes, the layout can matter as much as the controls. One developer who likes Zed still prefers VS Code for reviewing AI edits.",
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "Git in Zed",
          href: "https://zed.dev/docs/git",
        },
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
        ". Our Zed screenshot shows the Agent-Native scheduling example. VS Code’s picture: ",
        {
          text: "Diff editor, Staging and committing changes",
          href: "https://code.visualstudio.com/docs/sourcecontrol/staging-commits",
        },
        ". © Microsoft Corporation. ",
        {
          text: "Creative Commons Attribution 3.0 United States",
          href: "https://creativecommons.org/licenses/by/3.0/us/",
        },
        ". Converted to WebP, full frame.",
      ],
    },
    {
      kind: "story",
      id: "conflicts",
      heading: "Can Zed sort out merge conflicts?",
      blocks: [
        {
          text: [
            "The simple ones. Zed marks each clash in the file and gives you three buttons: keep yours, keep theirs, or keep both.",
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
            "**Works well:** That’s enough when one side is plainly right.",
          ],
        },
        {
          text: [
            "**Falls short:** VS Code shows both versions above a separate result, so you can build an answer from parts of each. In Zed you make that edit in the file itself.",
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
      heading: "Can you track down a bug in Zed?",
      blocks: [
        {
          text: [
            "Yes, and you don’t have to add a debugger first. Click beside a line to set a breakpoint, and your code stops there when it runs. **Zed keeps everything in one panel under the code**: how you got to that line, your variables and a place to try an expression.",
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
            {
              label: "VS Code",
              src: "/store-preview/guides/vs-code/d-vs-debug.webp",
              alt: "VS Code paused on the same line, with the call stack and breakpoints on the left and the debug console below the code",
              width: 1600,
              height: 1000,
            },
          ],
        },
        {
          text: [
            "We paused the same TypeScript script in both. VS Code puts the call stack and breakpoints down the left side instead. If your project needs an unusual language, check that Zed has a debugger for it before you switch.",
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
    {
      kind: "story",
      id: "two-files",
      heading: "Can you work on two files at once in Zed?",
      blocks: [
        {
          text: [
            "Yes. Type part of a file’s name to open it, then split the window. **Each side keeps its own tabs**, so you can read the rules in one file while you change the code that uses them.",
          ],
        },
        {
          images: [
            {
              label: "Zed",
              detail: "finding a file",
              src: "/store-preview/guides/vs-code/d-zed-find.webp",
              alt: "Zed listing files that match the letters slot, with slots.ts second in the list",
              width: 1600,
              height: 1000,
            },
            {
              label: "Zed",
              detail: "two files open",
              src: "/store-preview/guides/vs-code/d-zed-side.webp",
              alt: "Zed with slots.ts on the left and rules.ts on the right, each side with its own tabs",
              width: 1600,
              height: 1000,
            },
          ],
        },
        {
          text: [
            "The list can be longer than you expect. For “slot”, it also offered looser matches such as time.ts. The file we wanted was second, just under the one we already had open.",
          ],
        },
      ],
    },
  ],
  performance: vsCodePerformance.summary,
  compatibility: {
    heading: "Does your VS Code setup work in Zed?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Your code needs no changes, so the same folder can stay open in both editors while you decide.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "VS Code settings (fonts, tabs, autosave, terminal)",
          cells: [
            { status: "partial", text: "Documented import" },
            "Those settings can be imported and VS Code’s standard shortcuts used, by Zed’s documentation, and debug setups saved in your project are read.",
          ],
        },
        {
          app: "Extensions and your own shortcuts",
          cells: [
            { status: "missing", text: "Not brought over" },
            "Zed has its own catalog, and a custom panel such as a database browser isn’t in its documented extension capabilities. Cursor’s documentation says it brings these over in one click, though not every VS Code extension is in the catalog it uses.",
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
    body: "**Search Zed’s catalog for the extensions you rely on before you move.** Try your formatter and debugger on a real project, too.",
    evidence: {
      label: "Moving from VS Code to Zed",
      href: "https://zed.dev/docs/migrate/vs-code",
    },
  },
  takeaway:
    "**Try Zed if you often edit several files together** or want to use Claude Code or Codex beside your code. **Keep VS Code for notebooks, its merge editor or an extension you can’t replace.** Stay with Cursor if you’d miss Tab or rely on its paid cloud agents. Open a real project in Zed for a week and note each time you go back.",
  feedback:
    "The grades compare Zed with VS Code. We used both Mac apps to edit files, run a program in the terminal, debug it, review Git changes and resolve a merge conflict. Other features come from documentation and public code. We used Cursor’s documentation, pictures and user reports for the advice on switching from Cursor. Overall counts Features and Development. Development tracks months with a dated public release from December 2025 through November 2026. Comments on how fast Zed feels come from users.",
  method: [
    [
      "Claude drafted this review, GPT edited it, and Gemini and Muse helped sort the user reports. Their makers, Anthropic, OpenAI, Google and Meta, offer coding tools that compete with GitHub Copilot and Cursor.",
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
      "VS Code has a free extension called httpYac for this. Zed’s Kulala HTTP extension also needs a separate tool and a command you set up yourself.",
    collab: "Zed has live collaboration built in. It is unverified in VS Code.",
    containers:
      "VS Code can open a project in a container. Zed’s support is still in development. You have to restart the container yourself after changing its settings.",
    tests:
      "VS Code lists tests and their results in a sidebar. In Zed you start a test beside its code, with no list to work through.",
    shortcuts: "You can change keyboard shortcuts in both editors.",
    extensions: "Zed has its own catalog. VS Code has a much larger selection.",
    terminal: "Both editors have a built-in terminal.",
    git: "You can review changes and commit them in either editor.",
    compare: "In either editor, pick two files to see what’s different.",
    refactoring:
      "Both editors can rename a symbol throughout a project or turn a block of code into a function. The options depend on the language.",
    debugging: "Zed comes with debuggers included.",
    ai: "VS Code includes Copilot. Zed has its own agent panel.",
    predictions:
      "Copilot suggests your next edit in VS Code. Zed lets you choose the provider.",
    "review-ai":
      "In either editor, you can keep one change from an agent and discard the rest.",
    agents: "Claude Code and Codex work in both editors.",
    parallel: "Both editors let you run several agents at once.",
    models: "Both editors let you switch models or use your own API key.",
    "local-models":
      "Both editors can use a model running on your own computer through a tool such as Ollama.",
    "ai-off": "In either editor, one setting hides the built-in AI tools.",
    remote: "Both desktop apps let you open a project on another computer.",
    ports:
      "Both editors let you open a site running on another computer. In Zed, list the ports in your settings before connecting.",
    vim: "Zed has Vim mode built in. VS Code uses an extension.",
  },
  questions: [
    [
      "Is Zed really free?",
      "**Yes.** You can edit without an account. Zed doesn’t charge for connecting an outside agent, but its provider may require an account or a paid plan. Zed lists its own unlimited edit predictions on the $10 monthly Pro plan.",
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
      "**No.** Zed has its own, and many add a language or a theme. Search Zed’s catalog for the ones you rely on before you move.",
      "Zed’s extensions",
      "https://zed.dev/extensions",
    ],
    [
      "Does Zed support my programming language?",
      "**Check the language guide for your project.** Zed lists Python, JavaScript, Go, Rust and C++ among the languages it supports out of the box. Other languages need an extension. Try your formatter and debugger on a real project before you switch.",
      "Languages in Zed",
      "https://zed.dev/docs/languages",
    ],
    [
      "Is Cursor the same as Grok Build now?",
      "**Yes.** Cursor became Grok Build in November 2026. Older Cursor plans keep their terms. On new individual plans, Premium ($30 a month) adds cloud agents. Premium also lets you use third-party models in Cursor’s agent, with usage charged on top.",
      "Plans for Grok Build",
      "https://grok.com/pricing",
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
          source: "Hacker News, April 2026",
          href: "https://news.ycombinator.com/item?id=47952818",
        },
        {
          text: "It is super fast, intuitive to use and open source.",
          source: "Hacker News, November 2026",
          href: "https://news.ycombinator.com/item?id=50381494",
        },
        {
          text: "I would love to port it to Zed, but I can't because it's a visualization extension with a custom webview.",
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
          source: "Hacker News, December 2025",
          href: "https://news.ycombinator.com/item?id=46431829",
        },
        {
          text: "I could instantly get set up with most languages by installing an extension",
          source: "Hacker News, April 2024",
          href: "https://news.ycombinator.com/item?id=40034438",
        },
        {
          text: "… sometimes the way it bogs down my system drives me bananas.",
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
          source: "Hacker News, August 2026, from someone who moved to Zed",
          href: "https://news.ycombinator.com/item?id=49137325",
        },
        {
          text: "Cursor still supports both the IDE and the Agents window, open at the same time, in the same project. I frequently use both and switch back and forth between them.",
          source: "Hacker News, May 2026",
          href: "https://news.ycombinator.com/item?id=48224036",
        },
        {
          text: "I am using Cursor but now has departed from VS code like UI so probably going back to neovim and opencode",
          source: "Hacker News, December 2026",
          href: "https://news.ycombinator.com/item?id=50752154",
        },
      ],
    },
  ],
};
