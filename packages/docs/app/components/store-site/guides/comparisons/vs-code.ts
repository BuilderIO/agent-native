import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const vsCode: GuideData = {
  slug: "vs-code",
  grid: {
    apps: ["VS Code", "VS Code (OSS)", "Zed"],
    rows: [
      {
        id: "vscode-extensions",
        name: "VS Code extensions",
        values: ["verified", "partial", "missing"],
        note: "VS Code (OSS) runs them, but it gets them from an open catalog called Open VSX instead of Microsoft’s. Most of the popular ones are there. Zed can’t run them.",
        sources: [
          "https://marketplace.visualstudio.com/vscode",
          "https://coder.com/docs/code-server/FAQ",
          "https://zed.dev/docs/extensions",
        ],
      },
      {
        id: "panels",
        name: "Extensions with their own panels",
        values: ["verified", "unknown", "missing"],
        note: "Extensions in VS Code can add a panel, such as a database browser or a live preview. Zed’s extensions can’t add panels.",
        sources: [
          "https://code.visualstudio.com/api/extension-guides/webview",
          "",
          "https://zed.dev/docs/extensions/developing-extensions",
        ],
      },
      {
        id: "notebooks",
        name: "Notebooks",
        values: ["verified", "unknown", "partial"],
        note: "VS Code opens Jupyter notebooks with a free extension. Open VSX lists Jupyter, but we couldn’t verify that it works in VS Code (OSS). Zed can run cells in an ordinary file but lacks a full notebook editor.",
        sources: [
          "https://code.visualstudio.com/docs/datascience/jupyter-notebooks",
          "https://open-vsx.org/extension/ms-toolsai/jupyter",
          "https://zed.dev/docs/repl",
        ],
      },
      {
        id: "merge",
        name: "Resolving merge conflicts",
        values: ["verified", "unknown", "partial"],
        note: "VS Code shows the two versions above the result. Zed marks the conflict in the file and lets you take either side or both.",
        sources: [
          "https://code.visualstudio.com/docs/sourcecontrol/merge-conflicts",
          "",
          "https://zed.dev/docs/git",
        ],
      },
      {
        id: "browser",
        name: "Works in a browser",
        values: ["verified", "verified", "missing"],
        note: "You can host code-server yourself to use VS Code (OSS) in a browser. VS Code can too, once you set up a tunnel to a computer that stays on. Zed is a desktop app only.",
        sources: [
          "https://code.visualstudio.com/docs/remote/tunnels",
          "https://github.com/coder/code-server",
          "https://zed.dev/docs/installation",
        ],
      },
      {
        id: "multi-file",
        name: "Edit several files in one view",
        values: ["partial", "unknown", "verified"],
        note: "Zed lets you edit several files in one view, including search results. VS Code lets you edit changed files together, but you can’t edit its search results directly.",
        sources: [
          "https://code.visualstudio.com/updates/v1_85",
          "",
          "https://zed.dev/docs/multibuffers",
        ],
      },
      {
        id: "web-requests",
        name: "Send web requests from a file",
        values: ["verified", "unknown", "partial"],
        note: "VS Code has the free httpYac extension. Open VSX lists it too, but we couldn’t verify it in VS Code (OSS). Zed’s Kulala HTTP extension needs a separate tool.",
        sources: [
          "https://marketplace.visualstudio.com/items?itemName=anweber.vscode-httpyac",
          "https://open-vsx.org/extension/anweber/vscode-httpyac",
          "https://github.com/HusuSama/zed-kulala-http",
        ],
      },
      {
        id: "collab",
        name: "Live collaboration",
        values: ["unknown", "partial", "verified"],
        note: "Zed has live collaboration built in. We couldn’t verify it in VS Code. Coder’s guide for VS Code (OSS) explains how to configure code-server for CodeTogether. Free sessions last up to an hour.",
        sources: [
          "",
          "https://coder.com/docs/code-server/collaboration",
          "https://zed.dev/docs/collaboration/overview",
        ],
      },
      {
        id: "containers",
        name: "Dev containers",
        values: ["verified", "partial", "partial"],
        note: "VS Code can open a project inside its own container. Zed can too, but the feature is still in development, and you restart the container yourself after changing its settings. Microsoft’s extension for this isn’t in VS Code (OSS)’s catalog, so you’d set up the container first and run the editor inside it.",
        sources: [
          "https://code.visualstudio.com/docs/devcontainers/containers",
          "https://github.com/coder/devcontainer-features",
          "https://zed.dev/docs/dev-containers",
        ],
      },
      {
        id: "tests",
        name: "Run and debug tests",
        values: ["verified", "unknown", "partial"],
        note: "VS Code lists tests and their results in a sidebar. In Zed, you start a test beside its code. We couldn’t confirm that the Agent-Native version of VS Code (OSS) can run and debug tests.",
        sources: [
          "https://code.visualstudio.com/docs/debugtest/testing",
          "",
          "https://zed.dev/docs/tasks",
        ],
      },
      {
        id: "shortcuts",
        name: "Custom keyboard shortcuts",
        values: ["verified", "partial", "verified"],
        note: "You can change the shortcuts in VS Code, VS Code (OSS) and Zed. If you host code-server yourself, your browser may intercept some shortcuts. Installing it as a web app in Chrome gives them back.",
        sources: [
          "https://code.visualstudio.com/docs/configure/keybindings",
          "https://coder.com/docs/code-server/FAQ",
          "https://zed.dev/docs/key-bindings",
        ],
      },
      {
        id: "open-source",
        name: "Fully open source",
        values: ["partial", "verified", "verified"],
        note: "VS Code’s core is open source. The app you download from Microsoft adds proprietary parts.",
        sources: [
          "https://github.com/microsoft/vscode",
          "https://github.com/coder/code-server",
          "https://github.com/zed-industries/zed",
        ],
      },
      {
        id: "extensions",
        name: "Extension catalog",
        values: ["verified", "verified", "verified"],
        note: "VS Code has by far the biggest catalog. VS Code (OSS) uses a smaller one called Open VSX. Zed has a catalog of its own.",
        sources: [
          "https://code.visualstudio.com/docs/configure/extensions/extension-marketplace",
          "https://coder.com/docs/code-server/FAQ",
          "https://zed.dev/docs/extensions",
        ],
      },
      {
        id: "terminal",
        name: "Built-in terminal",
        values: ["verified", "verified", "verified"],
        note: "All three have one. In VS Code (OSS), commands run on whichever machine hosts the editor.",
        sources: [
          "https://code.visualstudio.com/docs/terminal/basics",
          "https://coder.com/docs/workspaces/workspace-access/code-server",
          "https://zed.dev/docs/terminal",
        ],
      },
      {
        id: "git",
        name: "Git",
        values: ["verified", "verified", "verified"],
        note: "You can review changes and commit without leaving VS Code, VS Code (OSS) or Zed.",
        sources: [
          "https://code.visualstudio.com/docs/sourcecontrol/overview",
          "https://www.agent-native.com/apps/store/code-server/",
          "https://zed.dev/docs/git",
        ],
      },
      {
        id: "compare",
        name: "Compare two files",
        values: ["verified", "unknown", "verified"],
        note: "VS Code and Zed let you pick two files to see what’s different.",
        sources: [
          "https://code.visualstudio.com/docs/editing/userinterface",
          "",
          "https://github.com/zed-industries/zed/blob/main/crates/project_panel/src/project_panel.rs",
        ],
      },
      {
        id: "refactoring",
        name: "Refactoring",
        values: ["verified", "unknown", "verified"],
        note: "VS Code and Zed can rename a symbol throughout a project or turn a block of code into a function. The options depend on the language.",
        sources: [
          "https://code.visualstudio.com/docs/editing/refactoring",
          "",
          "https://zed.dev/docs/configuring-languages",
        ],
      },
      {
        id: "debugging",
        name: "Debugging",
        values: ["verified", "unknown", "verified"],
        note: "VS Code and Zed have debuggers. Open VSX lists the Python debugger, but we couldn’t verify debugging in VS Code (OSS).",
        sources: [
          "https://code.visualstudio.com/docs/debugtest/debugging",
          "https://open-vsx.org/extension/ms-python/debugpy",
          "https://zed.dev/docs/debugger",
        ],
      },
      {
        id: "ai",
        name: "AI assistant",
        values: ["verified", "unknown", "verified"],
        note: "VS Code includes Copilot. Zed has its own agent panel. We couldn’t confirm whether the Agent-Native version of VS Code (OSS) includes Copilot.",
        sources: [
          "https://code.visualstudio.com/docs/setup/copilot",
          "",
          "https://zed.dev/docs/ai/overview",
        ],
      },
      {
        id: "predictions",
        name: "Edit predictions",
        values: ["verified", "unknown", "verified"],
        note: "In VS Code, Copilot suggests your next edit. Zed lets you choose the provider.",
        sources: [
          "https://code.visualstudio.com/docs/editing/ai-powered-suggestions",
          "",
          "https://zed.dev/docs/ai/edit-prediction",
        ],
      },
      {
        id: "review-ai",
        name: "Accept or reject single AI changes",
        values: ["verified", "unknown", "verified"],
        note: "VS Code and Zed let you keep one change from an agent and discard the rest.",
        sources: [
          "https://code.visualstudio.com/docs/agents/run/review-code-edits",
          "",
          "https://zed.dev/docs/ai/agent-panel",
        ],
      },
      {
        id: "agents",
        name: "Bring your own coding agent",
        values: ["verified", "unknown", "verified"],
        note: "VS Code and Zed support Claude Code and Codex. Open VSX lists both extensions, but we couldn’t verify them in VS Code (OSS).",
        sources: [
          "https://code.visualstudio.com/docs/agents/run/agent-harnesses",
          "https://open-vsx.org/extension/Anthropic/claude-code",
          "https://zed.dev/docs/ai/external-agents",
        ],
      },
      {
        id: "parallel",
        name: "Several agents at once",
        values: ["verified", "unknown", "verified"],
        note: "VS Code and Zed can run more than one agent at a time.",
        sources: [
          "https://code.visualstudio.com/docs/agents/overview",
          "",
          "https://zed.dev/docs/ai/parallel-agents",
        ],
      },
      {
        id: "models",
        name: "Choice of AI models",
        values: ["verified", "verified", "verified"],
        note: "VS Code and Zed let you switch models. For suggestions in VS Code (OSS), the free Twinny extension supports Mistral, DeepSeek and OpenRouter. Providers may charge for use.",
        sources: [
          "https://code.visualstudio.com/docs/agent-customization/language-models",
          "https://docs.twinny.dev/providers/hosted-apis/",
          "https://zed.dev/docs/ai/llm-providers",
        ],
      },
      {
        id: "local-models",
        name: "AI models on your own computer",
        values: ["verified", "verified", "verified"],
        note: "VS Code, VS Code (OSS) and Zed can use a model running on your own machine through a tool such as Ollama. For VS Code (OSS), that means the computer hosting it, and a free extension called Cline does the work.",
        sources: [
          "https://code.visualstudio.com/docs/agent-customization/language-models",
          "https://docs.cline.bot/running-models-locally/overview",
          "https://zed.dev/docs/ai/use-a-local-model",
        ],
      },
      {
        id: "ai-off",
        name: "Turn off all AI",
        values: ["verified", "unknown", "verified"],
        note: "VS Code and Zed each have one setting to hide the built-in AI tools.",
        sources: [
          "https://code.visualstudio.com/docs/setup/copilot",
          "",
          "https://zed.dev/docs/ai/quick-start",
        ],
      },
      {
        id: "remote",
        name: "Remote development",
        values: ["verified", "verified", "verified"],
        note: "Zed opens projects on another machine from the desktop app. VS Code (OSS) runs on that machine and you connect with a browser.",
        sources: [
          "https://code.visualstudio.com/docs/remote/ssh",
          "https://github.com/coder/code-server",
          "https://zed.dev/docs/remote-development",
        ],
      },
      {
        id: "ports",
        name: "Port forwarding",
        values: ["verified", "verified", "verified"],
        note: "You can open a site running on another machine from VS Code, VS Code (OSS) or Zed. In Zed you list the ports in your settings before you connect.",
        sources: [
          "https://code.visualstudio.com/docs/debugtest/port-forwarding",
          "https://coder.com/docs/code-server/guide",
          "https://zed.dev/docs/remote-development",
        ],
      },
      {
        id: "vim",
        name: "Vim mode",
        values: ["verified", "unknown", "verified"],
        note: "Zed has Vim mode built in. VS Code has a free extension. Open VSX lists Vim, but we couldn’t verify it in VS Code (OSS).",
        sources: [
          "https://marketplace.visualstudio.com/items?itemName=vscodevim.vim",
          "https://open-vsx.org/extension/vscodevim/vim",
          "https://zed.dev/docs/vim",
        ],
      },
    ],
  },
  gridIntro:
    "**Zed covers most of what VS Code does without borrowing its code.** What you give up is VS Code’s extensions, a side-by-side view of merge conflicts and working in a browser, and notebooks are limited. In return, it’s better at editing many files at once. **VS Code (OSS) shares VS Code’s open-source core.** Get installs code-server 4.150.0 inside Agent-Native. Live collaboration, dev containers and shortcuts just take more setup.",
  feedback: [
    {
      name: "VS Code",
      love: "**The extensions**, the built-in AI assistant, and working over SSH on another machine.",
      miss: "**An editor that stays light.** Some also find its AI features slow or unreliable.",
      quotes: [
        {
          text: "VSCode over SSH kinda rocks honestly. I use it with my server all the time.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=46431829",
        },
        {
          text: "I could instantly get set up with most languages by installing an extension",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=40034438",
        },
        {
          text: "still vscode is very far from being as snappy as (n)vim.",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=39127285",
        },
      ],
    },
    {
      name: "VS Code (OSS)",
      love: "**Coding from a tablet or any browser**, with the real work running on another machine.",
      miss: "**VS Code’s full extension catalog.** A few people also lose shortcuts to the browser or get disconnected on a tablet.",
      quotes: [
        {
          text: "it makes daily driving an underpowered tablet very easy.",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=41366672",
        },
        {
          text: "gives me a whole proper IDE in the browser.",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=37278264",
        },
        {
          text: "iOS Safari aggressively suspends tabs in the background.",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=36533442",
        },
      ],
    },
    {
      name: "Zed",
      love: "**The speed** and the Vim mode, along with its built-in AI chat and editing.",
      miss: "**VS Code’s extensions and stronger language support**, plus easier ways to review changes. Its AI agent gets mixed reviews.",
      quotes: [
        {
          text: "It just works, it doesn’t lag, and it doesn’t eat all my RAM.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47952818",
        },
        {
          text: "It is super fast, intuitive to use and open source.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50381494",
        },
        {
          text: "I would love to port it to Zed, but I can't because it's a visualization extension with a custom webview.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=46506897",
        },
      ],
    },
  ],
  trial: {
    summary:
      "In our test with a file of 520,000 lines, Zed sorted the lines almost eight times as fast as VS Code and changed 10,000 matches at once in about two thirds of the time. VS Code replaced 260,000 matches faster.",
    method:
      "December 23, 2026 · We ran these tests on a rented Mac, not on one of our own: a Mac mini with M4, 16 GB, macOS 26.6.2. VS Code 1.151.1 and Zed 1.33.0, signed out, with no extensions. Three rounds, taking turns to go first. Each time runs from the first key press to the saved file.",
    source: "/oss-benchmarks/methodology/",
    runs: [
      {
        app: "VS Code",
        tasks: [
          {
            task: "Replace 260,000 matches and save",
            ms: [756.5, 737.4, 701.1],
            rounds: [1, 2, 3],
          },
          {
            task: "Sort 520,000 lines and save",
            ms: [1864.7, 1887.6, 1844.3],
            rounds: [1, 2, 3],
          },
          {
            task: "Change 10,000 matches at once and save",
            ms: [1534.2, 1521.6, 1514.8],
            rounds: [1, 2, 3],
          },
        ],
      },
      {
        app: "Zed",
        tasks: [
          {
            task: "Replace 260,000 matches and save",
            ms: [1159.5, 1163.3, 1162.1],
            rounds: [1, 2, 3],
          },
          {
            task: "Sort 520,000 lines and save",
            ms: [257.3, 241.3, 233.6],
            rounds: [1, 2, 3],
          },
          {
            task: "Change 10,000 matches at once and save",
            ms: [1055.3, 1021.9, 959.7],
            rounds: [1, 2, 3],
          },
        ],
      },
    ],
    images: [],
  },
  questions: [
    [
      "Isn’t VS Code already open source?",
      "Mostly. The core is, but the app you download from Microsoft adds proprietary parts on top. VS Code (OSS) is built from the open core. The version in Apps & Mods uses code-server and opens inside Agent-Native. If you’d rather have a desktop app, look at VSCodium, a separate build of the same open core.",
      "VSCodium",
      "https://vscodium.com/",
    ],
    [
      "Can I keep my VS Code extensions?",
      "VS Code (OSS) uses Open VSX, which lists Python and Jupyter. A listing alone doesn’t tell you whether an extension works in that editor. Pylance, C/C++, C#, Live Share and Microsoft’s remote tools are missing. Zed has its own extension system instead.",
      "Extensions in VS Code (OSS)",
      "https://coder.com/docs/code-server/FAQ",
    ],
    [
      "Does VS Code (OSS) get VS Code’s updates?",
      "Yes. It’s built on VS Code’s own code, and new releases usually arrive within a few days, though some are skipped.",
      "VS Code (OSS) releases",
      "https://github.com/coder/code-server/releases",
    ],
    [
      "Can I code from an iPad?",
      "Yes, with VS Code (OSS). Run it on a computer or server you control, then open it in the tablet’s browser. Bring a real keyboard.",
      "Using VS Code (OSS) on an iPad",
      "https://coder.com/docs/code-server/ipad",
    ],
    [
      "Can a teammate join my session?",
      "In Zed, yes, and it’s built in. We couldn’t verify live collaboration in VS Code. Coder’s guide explains how to set up CodeTogether in code-server. Free sessions last up to an hour.",
      "Collaboration in Zed",
      "https://zed.dev/docs/collaboration/overview",
    ],
  ],
  takeaway:
    "If VS Code has started to feel slow or crowded, **look at Zed first**. Its users praise its speed and its Vim mode, and it still has the big features. If you like VS Code and want one you can open up and change, **go with VS Code (OSS)**.\n\nLeave VS Code installed for the first few weeks. Some people who’ve tried Zed still **go back to VS Code for its extensions**.\n\nStay put if you rely on Pylance or Microsoft’s remote tools. If you rely on Jupyter notebooks, keep VS Code installed.",
  method:
    "For VS Code (OSS), we compared the Agent-Native version, which runs code-server 4.150.0. We withdrew the Features and Overall grades for VS Code (OSS) because we couldn’t verify enough features in the version Get installs. Features marked unknown may still work.\n\nFeatures come from each project’s documentation, source code and extension pages. All three are checked against the same 28 features, including ones people ask for in their comments. An editor gets a full point for each one it has and half a point for partial support.\n\nWe took the pictures of VS Code and Zed. The VS Code (OSS) picture comes from the listing of the Vertical Tabs mod. For VS Code (OSS), we checked extension listings in Open VSX.\n\nDevelopment tracks months with a dated public release from December 2025 through November 2026. The charts show changes to the code, which aren’t graded.\n\nUser feedback comes from people describing their own use in public posts and comments. Positive ones count in full and mixed ones as half. An editor needs at least 40 reports in total to get a grade.\n\nClaude drafted this guide, GPT edited it, and Gemini and Muse helped sort the user reports. Their makers, Anthropic, OpenAI, Google and Meta, all make coding agents that compete with GitHub Copilot, one of the coding agents in VS Code.",
};
