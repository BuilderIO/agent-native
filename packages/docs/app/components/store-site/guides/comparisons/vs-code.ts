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
        values: ["verified", "verified", "missing"],
        note: "In VS Code and VS Code (OSS), an extension can add a whole panel, such as a database browser or a live preview. Zed’s extensions add languages, themes, debuggers, snippets and AI tools, but no panels.",
        sources: [
          "https://code.visualstudio.com/api/extension-guides/webview",
          "https://github.com/microsoft/vscode/tree/main/src/vs/workbench/contrib/webview",
          "https://zed.dev/docs/extensions/developing-extensions",
        ],
      },
      {
        id: "notebooks",
        name: "Notebooks",
        values: ["verified", "verified", "partial"],
        note: "VS Code and VS Code (OSS) open Jupyter notebooks with a free extension. Zed can run code cells inside an ordinary file and show the results, but it doesn’t have a finished notebook editor.",
        sources: [
          "https://code.visualstudio.com/docs/datascience/jupyter-notebooks",
          "https://open-vsx.org/extension/ms-toolsai/jupyter",
          "https://zed.dev/docs/repl",
        ],
      },
      {
        id: "merge",
        name: "Resolving merge conflicts",
        values: ["verified", "verified", "partial"],
        note: "VS Code and VS Code (OSS) can show both versions above the result, which helps when two people changed the same lines. Zed marks the conflict in the file and lets you take either side or both.",
        sources: [
          "https://code.visualstudio.com/docs/sourcecontrol/merge-conflicts",
          "https://github.com/microsoft/vscode/tree/main/src/vs/workbench/contrib/mergeEditor",
          "https://zed.dev/docs/git",
        ],
      },
      {
        id: "browser",
        name: "Works in a browser",
        values: ["verified", "verified", "missing"],
        note: "VS Code (OSS) runs in a browser by design. VS Code can too, once you set up a tunnel to a computer that stays on. Zed is a desktop app only.",
        sources: [
          "https://code.visualstudio.com/docs/remote/tunnels",
          "https://github.com/coder/code-server",
          "https://zed.dev/docs/installation",
        ],
      },
      {
        id: "multi-file",
        name: "Edit several files in one view",
        values: ["partial", "partial", "verified"],
        note: "Zed puts search results, errors or changes from many files in one place and lets you edit them there. VS Code and VS Code (OSS) can do that with files you’ve already changed, but not with search results.",
        sources: [
          "https://code.visualstudio.com/updates/v1_85",
          "https://github.com/microsoft/vscode/tree/main/src/vs/workbench/contrib/multiDiffEditor",
          "https://zed.dev/docs/multibuffers",
        ],
      },
      {
        id: "web-requests",
        name: "Send web requests from a file",
        values: ["verified", "verified", "partial"],
        note: "A free extension called httpYac does this in VS Code and VS Code (OSS). It’s handy when you’re building or testing an API. In Zed, an extension called Kulala HTTP can do it once you install a separate tool and set up the command yourself.",
        sources: [
          "https://marketplace.visualstudio.com/items?itemName=anweber.vscode-httpyac",
          "https://open-vsx.org/extension/anweber/vscode-httpyac",
          "https://github.com/HusuSama/zed-kulala-http",
        ],
      },
      {
        id: "collab",
        name: "Live collaboration",
        values: ["verified", "partial", "verified"],
        note: "Zed has it built in. VS Code uses Microsoft’s Live Share extension, which still works but no longer gets new features. VS Code (OSS) can’t get Live Share. It can get a free extension called Open Collaboration Tools, but the public server for that is meant for open source work and trying it out, and its makers recommend that companies run their own.",
        sources: [
          "https://learn.microsoft.com/en-us/visualstudio/liveshare/faq",
          "https://open-vsx.org/extension/typefox/open-collaboration-tools",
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
        values: ["verified", "verified", "partial"],
        note: "VS Code and VS Code (OSS) list every test and its result in a sidebar. In Zed you start a test from beside its code, and there’s no list to work through.",
        sources: [
          "https://code.visualstudio.com/docs/debugtest/testing",
          "https://github.com/microsoft/vscode/tree/main/src/vs/workbench/contrib/testing",
          "https://zed.dev/docs/tasks",
        ],
      },
      {
        id: "shortcuts",
        name: "Custom keyboard shortcuts",
        values: ["verified", "partial", "verified"],
        note: "You can change the shortcuts in VS Code, VS Code (OSS) and Zed. In a normal browser tab, the browser keeps many of them for itself. Installing VS Code (OSS) as an app from Chrome gets them back.",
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
          "https://github.com/microsoft/vscode/tree/main/extensions/git",
          "https://zed.dev/docs/git",
        ],
      },
      {
        id: "compare",
        name: "Compare two files",
        values: ["verified", "verified", "verified"],
        note: "Pick any two files in VS Code, VS Code (OSS) or Zed and see what’s different.",
        sources: [
          "https://code.visualstudio.com/docs/editing/userinterface",
          "https://github.com/microsoft/vscode/tree/main/src/vs/workbench/contrib/files",
          "https://github.com/zed-industries/zed/blob/main/crates/project_panel/src/project_panel.rs",
        ],
      },
      {
        id: "refactoring",
        name: "Refactoring",
        values: ["verified", "verified", "verified"],
        note: "VS Code, VS Code (OSS) and Zed can rename a symbol everywhere or pull code into its own function. How much they can do depends on the language.",
        sources: [
          "https://code.visualstudio.com/docs/editing/refactoring",
          "https://github.com/microsoft/vscode/tree/main/extensions/typescript-language-features",
          "https://zed.dev/docs/configuring-languages",
        ],
      },
      {
        id: "debugging",
        name: "Debugging",
        values: ["verified", "verified", "verified"],
        note: "Zed comes with debuggers included.",
        sources: [
          "https://code.visualstudio.com/docs/debugtest/debugging",
          "https://open-vsx.org/extension/ms-python/debugpy",
          "https://zed.dev/docs/debugger",
        ],
      },
      {
        id: "ai",
        name: "AI assistant",
        values: ["verified", "verified", "verified"],
        note: "VS Code and VS Code (OSS) come with Copilot. Zed has its own agent panel.",
        sources: [
          "https://code.visualstudio.com/docs/setup/copilot",
          "https://github.com/microsoft/vscode/tree/main/extensions/copilot",
          "https://zed.dev/docs/ai/overview",
        ],
      },
      {
        id: "predictions",
        name: "Edit predictions",
        values: ["verified", "verified", "verified"],
        note: "VS Code, VS Code (OSS) and Zed suggest your next edit as you type. Copilot does it in both versions of VS Code, and Zed lets you choose the provider.",
        sources: [
          "https://code.visualstudio.com/docs/editing/ai-powered-suggestions",
          "https://github.com/microsoft/vscode/tree/main/extensions/copilot",
          "https://zed.dev/docs/ai/edit-prediction",
        ],
      },
      {
        id: "review-ai",
        name: "Accept or reject single AI changes",
        values: ["verified", "verified", "verified"],
        note: "You can keep one change from an agent and throw away the rest in VS Code, VS Code (OSS) and Zed.",
        sources: [
          "https://code.visualstudio.com/docs/agents/run/review-code-edits",
          "https://github.com/microsoft/vscode/tree/main/extensions/copilot",
          "https://zed.dev/docs/ai/agent-panel",
        ],
      },
      {
        id: "agents",
        name: "Bring your own coding agent",
        values: ["verified", "verified", "verified"],
        note: "Claude Code and Codex work in VS Code, VS Code (OSS) and Zed.",
        sources: [
          "https://code.visualstudio.com/docs/agents/run/agent-harnesses",
          "https://open-vsx.org/extension/Anthropic/claude-code",
          "https://zed.dev/docs/ai/external-agents",
        ],
      },
      {
        id: "parallel",
        name: "Several agents at once",
        values: ["verified", "verified", "verified"],
        note: "VS Code, VS Code (OSS) and Zed can run more than one agent at a time.",
        sources: [
          "https://code.visualstudio.com/docs/agents/overview",
          "https://github.com/microsoft/vscode/tree/main/extensions/copilot",
          "https://zed.dev/docs/ai/parallel-agents",
        ],
      },
      {
        id: "models",
        name: "Choice of AI models",
        values: ["verified", "verified", "verified"],
        note: "VS Code, VS Code (OSS) and Zed let you switch models or add your own API key.",
        sources: [
          "https://code.visualstudio.com/docs/agent-customization/language-models",
          "https://github.com/microsoft/vscode/tree/main/extensions/copilot",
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
        values: ["verified", "verified", "verified"],
        note: "One setting hides the built-in AI in VS Code, VS Code (OSS) and Zed.",
        sources: [
          "https://code.visualstudio.com/docs/setup/copilot",
          "https://github.com/microsoft/vscode/tree/main/extensions/copilot",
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
        values: ["verified", "verified", "verified"],
        note: "Built into Zed. An extension in both versions of VS Code.",
        sources: [
          "https://marketplace.visualstudio.com/items?itemName=vscodevim.vim",
          "https://open-vsx.org/extension/vscodevim/vim",
          "https://zed.dev/docs/vim",
        ],
      },
    ],
  },
  gridIntro:
    "**Zed covers most of what VS Code does without borrowing its code.** What you give up is VS Code’s extensions, a side-by-side view of merge conflicts and working in a browser, and notebooks are limited. In return, it’s better at editing many files at once. **VS Code (OSS) has nearly everything** because it’s built from VS Code. Live collaboration, dev containers and shortcuts just take more setup.",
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
  questions: [
    [
      "Isn’t VS Code already open source?",
      "Mostly. The core is, but the app you download from Microsoft adds proprietary parts on top. VS Code (OSS) is built from the open core. The version here is a project called code-server, which runs in a browser. If you’d rather have a desktop app, look at VSCodium, a separate build of the same open core.",
      "VSCodium",
      "https://vscodium.com/",
    ],
    [
      "Can I keep my VS Code extensions?",
      "Many of them, if you choose VS Code (OSS). It uses the Open VSX catalog, which has most of the popular ones, including Python and Jupyter. Copilot is built in. Pylance, C/C++, C#, Live Share and Microsoft’s remote tools are missing. Zed has its own extension system instead.",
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
      "In Zed, yes, and it’s built in. VS Code does it with the Live Share extension, which still works but no longer gets new features. VS Code (OSS) can’t get Live Share from its catalog. It can get a free one called Open Collaboration Tools, though its makers recommend that companies run their own server for it.",
      "Collaboration in Zed",
      "https://zed.dev/docs/collaboration/overview",
    ],
  ],
  takeaway:
    "If VS Code has started to feel slow or crowded, **look at Zed first**. Its users praise its speed and its Vim mode, and it still has the big features. If you like VS Code and want one you can open up and change, **go with VS Code (OSS)**.\n\nLeave VS Code installed for the first few weeks. Even people who are happy in Zed sometimes **go back for one extension they can’t replace**.\n\nStay put if you rely on Live Share, Pylance or Microsoft’s remote tools. If you work in notebooks, VS Code (OSS) can handle them too, but Zed isn’t the place for it.",
  method:
    "Features come from each project’s documentation, source code and extension pages. All three are checked against the same 28 features, including ones people ask for in their comments. An editor gets a full point for each one it has and half a point for partial support.\n\nWe ran all three editors for the pictures, which show editing, finding files, side-by-side files, debugging, Git changes, the terminal and merge conflicts. We read about the other features.\n\nCompatibility is about whether your files survive a move. It doesn’t apply here, because all three editors work on the same plain files.\n\nDevelopment is the share of the last 12 full months in which a project released a new version. The charts show changes to the code, which aren’t graded.\n\nUser feedback comes from people describing their own use in public posts and comments. For VS Code we also count Linux app store reviews. Positive ones count in full and mixed ones as half. An editor needs at least 40 reports in total to get a grade.\n\nSpeed isn’t graded. We don’t have a fair timing of Zed, so what we say about how fast it feels comes from the people who use it.\n\nA Claude model wrote this page, and Gemini and Muse models helped sort the user reviews. Their makers, Anthropic, Google and Meta, all make coding agents that compete with GitHub Copilot, one of the coding agents in VS Code.",
};
