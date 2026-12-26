import { vsCodeTrial } from "../vs-code-performance";
import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const vsCode: GuideData = {
  slug: "vs-code",
  grid: {
    apps: ["VS Code", "VS Code (OSS)", "Zed"],
    rows: [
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
        id: "debugging",
        name: "Debugging",
        values: ["verified", "verified", "verified"],
        note: "VS Code and Zed have debuggers. Open VSX lists the Python debugger,. In VS Code (OSS), debugging works the same way, with language debuggers installed as extensions.",
        sources: [
          "https://code.visualstudio.com/docs/debugtest/debugging",
          "https://open-vsx.org/extension/ms-python/debugpy",
          "https://zed.dev/docs/debugger",
        ],
      },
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
        id: "ai",
        name: "AI assistant",
        values: ["verified", "missing", "verified"],
        note: "VS Code includes Copilot. Zed has its own agent panel. VS Code (OSS) includes no Copilot. Microsoft does not open-source the Copilot backend services, and the OSS build has no Microsoft sign-in for them.",
        sources: [
          "https://code.visualstudio.com/docs/setup/copilot",
          "https://code.visualstudio.com/docs/supporting/faq",
          "https://zed.dev/docs/ai/overview",
        ],
      },
      {
        id: "predictions",
        name: "Edit predictions",
        values: ["verified", "missing", "verified"],
        note: "In VS Code, Copilot suggests your next edit. Zed lets you choose the provider. VS Code (OSS) has no Copilot, so it has no edit predictions of its own.",
        sources: [
          "https://code.visualstudio.com/docs/editing/ai-powered-suggestions",
          "https://code.visualstudio.com/docs/supporting/faq",
          "https://zed.dev/docs/ai/edit-prediction",
        ],
      },
      {
        id: "tests",
        name: "Run and debug tests",
        values: ["verified", "verified", "partial"],
        note: "VS Code lists tests and their results in a sidebar. In Zed, you start a test beside its code. VS Code (OSS) runs and debugs tests the same way.",
        sources: [
          "https://code.visualstudio.com/docs/debugtest/testing",
          "https://code.visualstudio.com/docs/debugtest/testing",
          "https://zed.dev/docs/tasks",
        ],
      },
      {
        id: "review-ai",
        name: "Accept or reject single AI changes",
        values: ["verified", "partial", "verified"],
        note: "VS Code and Zed let you keep one change from an agent and discard the rest. In VS Code (OSS), that review works with an agent extension, such as Claude Code or Codex.",
        sources: [
          "https://code.visualstudio.com/docs/agents/run/review-code-edits",
          "https://github.com/microsoft/vscode/wiki/Differences-between-the-repository-and-Visual-Studio-Code",
          "https://zed.dev/docs/ai/agent-panel",
        ],
      },
      {
        id: "multi-file",
        name: "Edit several files in one view",
        values: ["partial", "partial", "verified"],
        note: "Zed lets you edit several files in one view, including search results. VS Code and VS Code (OSS) let you edit changed files together, but you can’t edit search results directly in either.",
        sources: [
          "https://code.visualstudio.com/updates/v1_85",
          "https://github.com/microsoft/vscode/wiki/Differences-between-the-repository-and-Visual-Studio-Code",
          "https://zed.dev/docs/multibuffers",
        ],
      },
      {
        id: "refactoring",
        name: "Refactoring",
        values: ["verified", "verified", "verified"],
        note: "VS Code, VS Code (OSS) and Zed can rename a symbol throughout a project or turn a block of code into a function. The options depend on the language.",
        sources: [
          "https://code.visualstudio.com/docs/editing/refactoring",
          "https://github.com/microsoft/vscode/wiki/Differences-between-the-repository-and-Visual-Studio-Code",
          "https://zed.dev/docs/configuring-languages",
        ],
      },
      {
        id: "compare",
        name: "Compare two files",
        values: ["verified", "verified", "verified"],
        note: "VS Code, VS Code (OSS) and Zed let you pick two files to see what’s different.",
        sources: [
          "https://code.visualstudio.com/docs/editing/userinterface",
          "https://github.com/microsoft/vscode/wiki/Differences-between-the-repository-and-Visual-Studio-Code",
          "https://github.com/zed-industries/zed/blob/main/crates/project_panel/src/project_panel.rs",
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
        id: "panels",
        name: "Extensions with their own panels",
        values: ["verified", "verified", "missing"],
        note: "Extensions in VS Code and VS Code (OSS) can add a panel, such as a database browser or a live preview. Zed’s extensions can’t add panels.",
        sources: [
          "https://code.visualstudio.com/api/extension-guides/webview",
          "https://github.com/microsoft/vscode/blob/c1c08d4bc39acf595a956a93846b9cd257d466af/src/vs/workbench/api/browser/mainThreadWebviewPanels.ts#L153",
          "https://zed.dev/docs/extensions/developing-extensions",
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
        id: "agents",
        name: "Bring your own coding agent",
        values: ["verified", "verified", "verified"],
        note: "VS Code and Zed support Claude Code and Codex. Open VSX lists both extensions,. VS Code (OSS) installs them from Open VSX instead of Microsoft’s Marketplace.",
        sources: [
          "https://code.visualstudio.com/docs/agents/run/agent-harnesses",
          "https://open-vsx.org/extension/Anthropic/claude-code",
          "https://zed.dev/docs/ai/external-agents",
        ],
      },
      {
        id: "parallel",
        name: "Several agents at once",
        values: ["verified", "partial", "verified"],
        note: "VS Code and Zed can run more than one agent at a time. In VS Code (OSS), agents come from extensions, so several can run through those.",
        sources: [
          "https://code.visualstudio.com/docs/agents/overview",
          "https://github.com/microsoft/vscode/wiki/Differences-between-the-repository-and-Visual-Studio-Code",
          "https://zed.dev/docs/ai/parallel-agents",
        ],
      },
      {
        id: "merge",
        name: "Resolving merge conflicts",
        values: ["verified", "verified", "partial"],
        note: "VS Code and VS Code (OSS) show the two versions above the result. Zed marks the conflict in the file and lets you take either side or both.",
        sources: [
          "https://code.visualstudio.com/docs/sourcecontrol/merge-conflicts",
          "https://github.com/microsoft/vscode/blob/c1c08d4bc39acf595a956a93846b9cd257d466af/src/vs/workbench/contrib/mergeEditor/browser/view/mergeEditor.ts#L112-L132",
          "https://zed.dev/docs/git",
        ],
      },
      {
        id: "notebooks",
        name: "Notebooks",
        values: ["verified", "verified", "partial"],
        note: "VS Code opens Jupyter notebooks with a free extension. VS Code (OSS) includes an editor for Jupyter notebook files. We haven’t checked whether it can run the cells. Zed can run cells in an ordinary file but lacks a full notebook editor.",
        sources: [
          "https://code.visualstudio.com/docs/datascience/jupyter-notebooks",
          "https://github.com/microsoft/vscode/blob/c1c08d4bc39acf595a956a93846b9cd257d466af/extensions/ipynb/package.json#L86-L96",
          "https://zed.dev/docs/repl",
        ],
      },
      {
        id: "web-requests",
        name: "Send web requests from a file",
        values: ["verified", "verified", "partial"],
        note: "VS Code has the free httpYac extension. Open VSX lists it too,, and it works in VS Code (OSS) the same way. Zed’s Kulala HTTP extension needs a separate tool.",
        sources: [
          "https://marketplace.visualstudio.com/items?itemName=anweber.vscode-httpyac",
          "https://open-vsx.org/extension/anweber/vscode-httpyac",
          "https://github.com/HusuSama/zed-kulala-http",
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
        id: "collab",
        name: "Live collaboration",
        values: ["verified", "partial", "verified"],
        note: "Zed has live collaboration built in. In VS Code, collaborators use Microsoft’s free Live Share extension, which is in maintenance mode with no new features planned. Coder’s guide for VS Code (OSS) explains how to configure code-server for CodeTogether. Free sessions last up to an hour.",
        sources: [
          "https://marketplace.visualstudio.com/items?itemName=MS-vsliveshare.vsliveshare",
          "https://coder.com/docs/code-server/collaboration",
          "https://zed.dev/docs/collaboration/overview",
        ],
      },
      {
        id: "vim",
        name: "Vim mode",
        values: ["verified", "verified", "verified"],
        note: "Zed has Vim mode built in. VS Code has a free extension. Open VSX lists Vim,, and VS Code (OSS) installs it from Open VSX.",
        sources: [
          "https://marketplace.visualstudio.com/items?itemName=vscodevim.vim",
          "https://open-vsx.org/extension/vscodevim/vim",
          "https://zed.dev/docs/vim",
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
        values: ["verified", "partial", "verified"],
        note: "VS Code and Zed each have one setting to hide the built-in AI tools. VS Code (OSS) bundles no Copilot, so there is no built-in AI to hide, and its chat view can be turned off in settings.",
        sources: [
          "https://code.visualstudio.com/docs/setup/copilot",
          "https://github.com/microsoft/vscode/wiki/Differences-between-the-repository-and-Visual-Studio-Code",
          "https://zed.dev/docs/ai/quick-start",
        ],
      },
      {
        id: "browser",
        name: "Works in a browser",
        values: ["verified", "verified", "missing"],
        note: "You can host code-server yourself to use VS Code (OSS) in a browser. Microsoft’s web editor handles light edits without a tunnel. For a terminal and debugger, connect to a computer running VS Code that stays on. Zed is a desktop app only.",
        sources: [
          "https://code.visualstudio.com/docs/remote/tunnels",
          "https://github.com/coder/code-server",
          "https://zed.dev/docs/installation",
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
    ],
  },
  gridIntro:
    "**Zed covers most of what VS Code does without borrowing its code.** What you give up is VS Code’s extensions, a side-by-side view of merge conflicts and working in a browser, and notebooks are limited. In return, it’s better at editing many files at once. **VS Code (OSS) shares VS Code’s open-source core.** Get installs code-server 4.150.0 inside Agent-Native. Live collaboration, dev containers and shortcuts just take more setup. Cursor isn’t in this table because we haven’t compared it feature by feature yet.",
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
  trial: vsCodeTrial,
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
    "If VS Code has started to feel slow or crowded, **look at Zed first**. Its users praise its speed and its Vim mode, and it still has the big features. If you like VS Code and want one you can open up and change, **go with VS Code (OSS)**. On very large files it took about 1.8 to 4.3 times as long as VS Code.\n\nLeave VS Code installed for the first few weeks. Some people who’ve tried Zed still **go back to VS Code for its extensions**.\n\nStay put if you rely on Pylance or Microsoft’s remote tools. If you rely on Jupyter notebooks, keep VS Code installed.",
  method:
    "For VS Code (OSS), we compared the Agent-Native version, which runs code-server 4.150.0. We withdrew the Features and Overall grades for VS Code (OSS) because we couldn’t verify enough features in the version Get installs. Features marked unknown may still work.\n\nFeatures come from each project’s documentation, source code and extension pages. All three are checked against the same 28 features, including ones people ask for in their comments. An editor gets a full point for each one it has and half a point for partial support.\n\nWe took the pictures of VS Code and Zed. The VS Code (OSS) picture comes from the listing of the Vertical Tabs mod. For VS Code (OSS), we checked extension listings in Open VSX.\n\nDevelopment tracks months with a dated public release from December 2025 through November 2026. The charts show changes to the code, which aren’t graded.\n\nUser feedback comes from people describing their own use in public posts and comments. Positive ones count in full and mixed ones as half. An editor needs at least 10 reports in total to get a grade.\n\nClaude drafted this guide, GPT edited it, and Gemini and Muse helped sort the user reports. Their makers, Anthropic, OpenAI, Google and Meta, all make coding agents that compete with GitHub Copilot, one of the coding agents in VS Code.",
};
