import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const cursor: GuideData = {
  slug: "cursor",
  grid: {
    apps: ["Cursor", "VS Code (OSS)", "Zed"],
    rows: [
      {
        id: "vscode-extensions",
        name: "VS Code extensions",
        values: ["partial", "partial", "missing"],
        note: "Cursor and VS Code (OSS) both get most popular ones from an open catalog called Open VSX. Cursor also makes its own versions of some that Microsoft keeps to VS Code. Zed can’t run them.",
        sources: [
          "https://docs.grok.com/build/agents-window/help/customization/extensions",
          "https://coder.com/docs/code-server/FAQ",
          "https://zed.dev/docs/extensions",
        ],
      },
      {
        id: "panels",
        name: "Extensions with their own panels",
        values: ["verified", "verified", "missing"],
        note: "In Cursor and VS Code (OSS), an extension can add a whole panel, such as a database browser or a live preview. Zed’s extensions add languages, themes, debuggers, snippets and AI tools, but no panels.",
        sources: [
          "https://code.claude.com/docs/en/vs-code",
          "https://github.com/microsoft/vscode/tree/main/src/vs/workbench/contrib/webview",
          "https://zed.dev/docs/extensions/developing-extensions",
        ],
      },
      {
        id: "cloud-agents",
        name: "Agents that run in the cloud",
        values: ["verified", "verified", "missing"],
        note: "Cursor can run an agent on its own remote computer, so work carries on after you close the laptop. You need the $30 plan or higher. In VS Code (OSS), Copilot can do it for projects stored on GitHub, with a paid Copilot plan from $10 a month. Zed’s agents run on your computer, or on a machine you connect to.",
        sources: [
          "https://docs.grok.com/build/agents-window/cloud-agent",
          "https://docs.github.com/en/copilot/how-tos/copilot-in-your-ide/use-copilot-agents/use-cloud-agent-in-your-ide",
          "https://zed.dev/docs/ai/parallel-agents",
        ],
      },
      {
        id: "design-mode",
        name: "Point at a page to edit it",
        values: ["verified", "missing", "missing"],
        note: "In Cursor you can open your site, click the part you want changed and describe the change. VS Code can do this too, but only in Microsoft’s desktop app, not in VS Code (OSS). There and in Zed, you describe it in words or paste a screenshot.",
        sources: [
          "https://docs.grok.com/build/agents-window/agent/design-mode",
          "https://github.com/microsoft/vscode/blob/main/src/vs/workbench/contrib/browserView/browser/browserView.contribution.ts",
          "https://zed.dev/docs/ai/agent-panel",
        ],
      },
      {
        id: "checkpoints",
        name: "Go back to before an AI change",
        values: ["verified", "verified", "partial"],
        note: "Cursor saves a point you can return to before each big change, and so does Copilot in VS Code (OSS). Zed lets you reject an agent’s edits, but it doesn’t keep a list of saved points.",
        sources: [
          "https://docs.grok.com/build/agents-window/agent/overview",
          "https://code.visualstudio.com/docs/agents/run/review-code-edits",
          "https://zed.dev/docs/ai/agent-panel",
        ],
      },
      {
        id: "plan",
        name: "Plan before the agent edits",
        values: ["verified", "verified", "partial"],
        note: "Cursor writes a plan you can edit, then builds it when you say so. Copilot does the same in VS Code (OSS). In Zed, you ask for a plan in its read-only Ask mode, then switch modes yourself.",
        sources: [
          "https://docs.grok.com/build/agents-window/agent/plan-mode",
          "https://code.visualstudio.com/docs/agents/run/planning",
          "https://zed.dev/docs/ai/agent-profiles",
        ],
      },
      {
        id: "notebooks",
        name: "Notebooks",
        values: ["verified", "verified", "partial"],
        note: "Cursor and VS Code (OSS) open Jupyter notebooks with a free extension. Zed can run code cells inside an ordinary file and show the results, but it doesn’t have a finished notebook editor.",
        sources: [
          "https://docs.grok.com/build/agents-window/guides/data-science",
          "https://open-vsx.org/extension/ms-toolsai/jupyter",
          "https://zed.dev/docs/repl",
        ],
      },
      {
        id: "merge",
        name: "Resolving merge conflicts",
        values: ["partial", "verified", "partial"],
        note: "VS Code (OSS) can show both versions above the result, or hand the conflict to an agent. In Cursor, you can ask its agent to resolve one conflict, or all of them in a file. Its documentation doesn’t mention a side-by-side view. Zed marks the conflict in the file and lets you take either side or both.",
        sources: [
          "https://docs.grok.com/build/agents-window/help/integrations/git",
          "https://github.com/microsoft/vscode/tree/main/src/vs/workbench/contrib/mergeEditor",
          "https://zed.dev/docs/git",
        ],
      },
      {
        id: "tests",
        name: "Run and debug tests",
        values: ["verified", "verified", "partial"],
        note: "With an extension for your language, VS Code (OSS) lists every test and its result in a sidebar. In Cursor, for example, a free extension called DotRush does this for C#. In Zed you start a test from beside its code, and there’s no list to work through.",
        sources: [
          "https://open-vsx.org/extension/nromanov/dotrush",
          "https://github.com/microsoft/vscode/tree/main/src/vs/workbench/contrib/testing",
          "https://zed.dev/docs/tasks",
        ],
      },
      {
        id: "containers",
        name: "Dev containers",
        values: ["verified", "partial", "partial"],
        note: "Cursor can open a project inside its own container. Zed can too, but the feature is still in development, and you restart the container yourself after changing its settings. With VS Code (OSS), you set up the container first and run the editor inside it.",
        sources: [
          "https://docs.grok.com/build/agents-window/guides/data-science",
          "https://github.com/coder/devcontainer-features",
          "https://zed.dev/docs/dev-containers",
        ],
      },
      {
        id: "web-requests",
        name: "Send web requests from a file",
        values: ["verified", "verified", "partial"],
        note: "A free extension called httpYac does this in Cursor and VS Code (OSS). It’s handy when you’re building or testing an API. In Zed, an extension called Kulala HTTP can do it once you install a separate tool and set up the command yourself.",
        sources: [
          "https://open-vsx.org/extension/anweber/vscode-httpyac",
          "https://open-vsx.org/extension/anweber/vscode-httpyac",
          "https://github.com/HusuSama/zed-kulala-http",
        ],
      },
      {
        id: "browser",
        name: "Works in a browser",
        values: ["partial", "verified", "missing"],
        note: "You can host code-server yourself to use VS Code (OSS) in a browser. Cursor’s website lets you start agents and check their work from any device, but the editor itself is a desktop app. So is Zed.",
        sources: [
          "https://docs.grok.com/build/agents-window/cloud-agent",
          "https://github.com/coder/code-server",
          "https://zed.dev/docs/installation",
        ],
      },
      {
        id: "ai-off",
        name: "Turn off all AI",
        values: ["partial", "verified", "verified"],
        note: "One setting hides the built-in AI in VS Code (OSS) and Zed. Cursor lets you turn off Tab suggestions, but it’s built around its agent and has no single switch.",
        sources: [
          "https://docs.grok.com/build/agents-window/help/ai-features/tab",
          "https://github.com/microsoft/vscode/tree/main/extensions/copilot",
          "https://zed.dev/docs/ai/quick-start",
        ],
      },
      {
        id: "collab",
        name: "Live collaboration",
        values: ["partial", "partial", "verified"],
        note: "Zed has it built in. Microsoft’s Live Share isn’t in the catalog Cursor and VS Code (OSS) use. A free extension called Open Collaboration Tools is, but its public server is meant for open source work and trying it out, and its makers recommend that companies run their own.",
        sources: [
          "https://open-vsx.org/extension/typefox/open-collaboration-tools",
          "https://open-vsx.org/extension/typefox/open-collaboration-tools",
          "https://zed.dev/docs/collaboration/overview",
        ],
      },
      {
        id: "multi-file",
        name: "Edit several files in one view",
        values: ["partial", "partial", "verified"],
        note: "Zed puts search results, errors or changes from many files in one place and lets you edit them there. VS Code (OSS) can do that with files you’ve already changed, but not with search results. Cursor’s documentation describes it only for changed files.",
        sources: [
          "https://docs.grok.com/build/agents-window/agent/agents-window",
          "https://github.com/microsoft/vscode/tree/main/src/vs/workbench/contrib/multiDiffEditor",
          "https://zed.dev/docs/multibuffers",
        ],
      },
      {
        id: "shortcuts",
        name: "Custom keyboard shortcuts",
        values: ["verified", "partial", "verified"],
        note: "You can change the shortcuts in all three. If you host code-server yourself, your browser may intercept some shortcuts. Installing it as a web app in Chrome gives them back.",
        sources: [
          "https://docs.grok.com/build/agents-window/help/customization/keyboard-shortcuts",
          "https://coder.com/docs/code-server/FAQ",
          "https://zed.dev/docs/key-bindings",
        ],
      },
      {
        id: "ports",
        name: "Port forwarding",
        values: ["partial", "verified", "verified"],
        note: "In VS Code (OSS) and Zed, you can open a site that’s running on another machine. In Zed you list the ports in your settings before you connect. Cursor’s documentation covers this for its cloud agents, but doesn’t mention it for other remote projects.",
        sources: [
          "https://docs.grok.com/build/agents-window/cloud-agent/setup",
          "https://coder.com/docs/code-server/guide",
          "https://zed.dev/docs/remote-development",
        ],
      },
      {
        id: "open-source",
        name: "Fully open source",
        values: ["missing", "verified", "verified"],
        note: "Cursor is built on VS Code’s open core, but its own code is closed. The full source of VS Code (OSS) and Zed is public, and you can change it. Copilot’s models still run on GitHub’s servers.",
        sources: [
          "https://cursor.com/terms-of-service",
          "https://github.com/coder/code-server",
          "https://github.com/zed-industries/zed",
        ],
      },
      {
        id: "extensions",
        name: "Extension catalog",
        values: ["verified", "verified", "verified"],
        note: "Cursor and VS Code (OSS) use Open VSX, which is much bigger. Zed has a catalog of its own.",
        sources: [
          "https://docs.grok.com/build/agents-window/help/customization/extensions",
          "https://coder.com/docs/code-server/FAQ",
          "https://zed.dev/docs/extensions",
        ],
      },
      {
        id: "terminal",
        name: "Built-in terminal",
        values: ["verified", "verified", "verified"],
        note: "All three have one, and their agents can run commands in it.",
        sources: [
          "https://docs.grok.com/build/agents-window/help/ai-features/terminal",
          "https://coder.com/docs/workspaces/workspace-access/code-server",
          "https://zed.dev/docs/terminal",
        ],
      },
      {
        id: "git",
        name: "Git",
        values: ["verified", "verified", "verified"],
        note: "You can review changes and commit without leaving any of the three.",
        sources: [
          "https://docs.grok.com/build/agents-window/help/integrations/git",
          "https://github.com/microsoft/vscode/tree/main/extensions/git",
          "https://zed.dev/docs/git",
        ],
      },
      {
        id: "compare",
        name: "Compare two files",
        values: ["verified", "verified", "verified"],
        note: "Open any two files and see what’s different. In Cursor, a free extension called Partial Diff does it.",
        sources: [
          "https://open-vsx.org/extension/ryu1kn/partial-diff",
          "https://github.com/microsoft/vscode/tree/main/src/vs/workbench/contrib/files",
          "https://github.com/zed-industries/zed/blob/main/crates/project_panel/src/project_panel.rs",
        ],
      },
      {
        id: "refactoring",
        name: "Refactoring",
        values: ["verified", "verified", "verified"],
        note: "All three can rename a symbol everywhere or pull code into its own function. How much they can do depends on the language. In Cursor, for example, Red Hat’s free Java extension adds this for Java.",
        sources: [
          "https://open-vsx.org/extension/redhat/java",
          "https://github.com/microsoft/vscode/tree/main/extensions/typescript-language-features",
          "https://zed.dev/docs/configuring-languages",
        ],
      },
      {
        id: "debugging",
        name: "Debugging",
        values: ["verified", "verified", "verified"],
        note: "Zed comes with debuggers included. Cursor and VS Code (OSS) use the same debugging extensions as VS Code.",
        sources: [
          "https://docs.grok.com/build/agents-window/guides/python",
          "https://open-vsx.org/extension/ms-python/debugpy",
          "https://zed.dev/docs/debugger",
        ],
      },
      {
        id: "ai",
        name: "AI assistant",
        values: ["verified", "verified", "verified"],
        note: "All three have an agent that can read your project and edit several files. In VS Code (OSS), that’s Copilot, which comes built in.",
        sources: [
          "https://docs.grok.com/build/agents-window/agent/overview",
          "https://github.com/microsoft/vscode/tree/main/extensions/copilot",
          "https://zed.dev/docs/ai/overview",
        ],
      },
      {
        id: "predictions",
        name: "Edit predictions",
        values: ["verified", "verified", "verified"],
        note: "Cursor Tab guesses your next edit, even in another file. Copilot does it in VS Code (OSS), and Zed lets you choose the provider.",
        sources: [
          "https://docs.grok.com/build/agents-window/help/ai-features/tab",
          "https://github.com/microsoft/vscode/tree/main/extensions/copilot",
          "https://zed.dev/docs/ai/edit-prediction",
        ],
      },
      {
        id: "review-ai",
        name: "Accept or reject single AI changes",
        values: ["verified", "verified", "verified"],
        note: "You can keep one change from an agent and throw away the rest.",
        sources: [
          "https://docs.grok.com/build/agents-window/help/ai-features/agent",
          "https://github.com/microsoft/vscode/tree/main/extensions/copilot",
          "https://zed.dev/docs/ai/agent-panel",
        ],
      },
      {
        id: "agents",
        name: "Bring your own coding agent",
        values: ["verified", "verified", "verified"],
        note: "Claude Code and Codex both work in all three.",
        sources: [
          "https://code.claude.com/docs/en/vs-code",
          "https://open-vsx.org/extension/Anthropic/claude-code",
          "https://zed.dev/docs/ai/external-agents",
        ],
      },
      {
        id: "parallel",
        name: "Several agents at once",
        values: ["verified", "verified", "verified"],
        note: "All three can run more than one agent at a time.",
        sources: [
          "https://docs.grok.com/build/agents-window/agent/agents-window",
          "https://github.com/microsoft/vscode/tree/main/extensions/copilot",
          "https://zed.dev/docs/ai/parallel-agents",
        ],
      },
      {
        id: "models",
        name: "Choice of AI models",
        values: ["verified", "verified", "verified"],
        note: "All three let you switch between models from several companies. In Cursor, you need the $30 plan or higher to use anyone’s but its own.",
        sources: [
          "https://docs.grok.com/build/agents-window/models-and-pricing",
          "https://github.com/microsoft/vscode/tree/main/extensions/copilot",
          "https://zed.dev/docs/ai/models",
        ],
      },
      {
        id: "own-keys",
        name: "Use your own AI account",
        values: ["verified", "verified", "verified"],
        note: "Zed takes your API keys for free, for its suggestions too. VS Code (OSS) takes them for free in chat and agents. Cursor’s own chat takes them on its $30 plan and up. For suggestions as you type in either one, a free extension called Twinny works with a Mistral, DeepSeek or OpenRouter key.",
        sources: [
          "https://docs.grok.com/build/agents-window/help/models-and-usage/api-keys",
          "https://code.visualstudio.com/docs/agent-customization/model-providers",
          "https://zed.dev/docs/ai/llm-providers",
        ],
      },
      {
        id: "local-models",
        name: "AI models on your own computer",
        values: ["verified", "verified", "verified"],
        note: "Zed does this itself, through a tool such as Ollama. In Cursor and VS Code (OSS), a free extension called Cline does. For VS Code (OSS), that means the computer hosting it. Cursor’s own agent can’t.",
        sources: [
          "https://docs.cline.bot/getting-started/installing-cline",
          "https://docs.cline.bot/running-models-locally/overview",
          "https://zed.dev/docs/ai/use-a-local-model",
        ],
      },
      {
        id: "rules",
        name: "Project rules for agents",
        values: ["verified", "verified", "verified"],
        note: "Write your project’s conventions down once in an AGENTS.md file, and the agents in all three follow them.",
        sources: [
          "https://docs.grok.com/build/agents-window/rules",
          "https://code.visualstudio.com/docs/agent-customization/custom-instructions",
          "https://zed.dev/docs/ai/instructions",
        ],
      },
      {
        id: "mcp",
        name: "Connect agents to other tools",
        values: ["verified", "verified", "verified"],
        note: "All three support MCP, a common way to give an agent access to things like a database or a ticket tracker.",
        sources: [
          "https://docs.grok.com/build/agents-window/mcp",
          "https://code.visualstudio.com/docs/agent-customization/mcp-servers",
          "https://zed.dev/docs/ai/mcp",
        ],
      },
      {
        id: "code-search",
        name: "Agents that search your project",
        values: ["verified", "verified", "verified"],
        note: "You can ask about code without pointing at a file, and the agent finds it for you.",
        sources: [
          "https://docs.grok.com/build/agents-window/agent/tools/search",
          "https://code.visualstudio.com/docs/agents/reference/workspace-context",
          "https://zed.dev/docs/ai/tools",
        ],
      },
      {
        id: "remote",
        name: "Remote development",
        values: ["verified", "verified", "verified"],
        note: "Cursor and Zed can open a project on another machine from the desktop app. VS Code (OSS) runs on that machine and you connect with a browser.",
        sources: [
          "https://docs.grok.com/build/agents-window/guides/data-science",
          "https://github.com/coder/code-server",
          "https://zed.dev/docs/remote-development",
        ],
      },
      {
        id: "vim",
        name: "Vim mode",
        values: ["verified", "verified", "verified"],
        note: "Built into Zed. A free extension in Cursor and VS Code (OSS).",
        sources: [
          "https://open-vsx.org/extension/vscodevim/vim",
          "https://open-vsx.org/extension/vscodevim/vim",
          "https://zed.dev/docs/vim",
        ],
      },
    ],
  },
  gridIntro:
    "**Cursor and VS Code (OSS) cover a lot of the same ground.** Cursor has the edge in AI. Its documentation shows how to click part of a page to change it, and its Tab suggestions are what people praise most. **VS Code (OSS) gets most of its AI from Copilot**, and it also runs in a browser. On paper, **Zed builds in the most control over the AI**, but it does less for notebooks and tests.",
  feedback: [
    {
      name: "Cursor",
      love: "**The Tab suggestions**, and having AI built into the editor instead of a separate chat window.",
      miss: "**Costs they can predict**, and an agent that’s more dependable on larger projects.",
      quotes: [
        {
          text: "Cursor’s tab completion is just next level",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=45114365",
        },
        {
          text: "Cursor gives you ability to see the changes, edit changes all using powerful GUI",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=46469185",
        },
        {
          text: "it quickly gets expensive if you’re using the smarter models",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=43721733",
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
          text: "the way the agent and editor are integrated still feels a bit lacking, and tab completion is the big one for me.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=48190863",
        },
      ],
    },
  ],
  questions: [
    [
      "Is Cursor the same as Grok Build?",
      "Yes. Cursor became Grok Build on November 30, 2026, after SpaceX bought it in August. Its makers say the editor and your agent sessions work as they did before.",
      "Cursor is now Grok Build",
      "https://grok.com/news/cursor-is-now-grok-build",
    ],
    [
      "Can I keep using Cursor’s agent in Zed?",
      "Yes. Cursor’s agent can run inside Zed’s agent panel, and so can Claude Code and Codex. You won’t get Cursor’s Tab suggestions that way.",
      "Agents that run in Zed",
      "https://zed.dev/docs/ai/external-agents",
    ],
    [
      "Do the others have anything like Cursor Tab?",
      "Yes. Both suggest your next edit as you type. In VS Code (OSS) it’s Copilot, and in Zed you can choose the provider. Several people who’ve tried Zed and Cursor prefer Cursor’s.",
      "Edit predictions in Zed",
      "https://zed.dev/docs/ai/edit-prediction",
    ],
    [
      "Will my VS Code extensions work?",
      "Most popular ones work in Cursor and VS Code (OSS), which use the same catalog. None of them run in Zed, which has its own smaller catalog, though debugging, Vim mode and live sharing are built in.",
      "Zed’s extensions",
      "https://zed.dev/docs/extensions",
    ],
    [
      "Can I code without any AI?",
      "Yes. One setting hides the built-in AI in VS Code (OSS) and in Zed, and both editors are free. Cursor lets you turn off its suggestions, but its agent is a central part of the app.",
      "Turning AI off in Zed",
      "https://zed.dev/docs/ai/quick-start",
    ],
    [
      "Will your Cursor setup come with you?",
      "**Most of it will, if you pick VS Code (OSS).** Both editors started from VS Code and both get extensions from Open VSX. You’d lose Cursor’s own shortcuts, and the replacements it makes for some of Microsoft’s extensions. **Your extensions won’t come to Zed**, but your habits can. It has a set of Cursor shortcuts you can turn on, and its own catalog for languages and themes. Look up the extensions you use every day before you move.",
      "How extensions work in Cursor",
      "https://docs.grok.com/build/agents-window/help/customization/extensions",
    ],
  ],
  takeaway:
    "If Cursor’s bill keeps growing, or you mostly use Claude Code or Codex anyway, **try Zed first**. You keep the agents and get a free, open-source editor around them. If you can’t give up your extensions, **go with VS Code (OSS)**. If you’d miss Tab every few minutes, **stay with Cursor**.\n\n**Mostly want the agent?** You may not need another editor. OpenCode is a free, open-source coding agent that runs as a desktop app or in your terminal, and it works with models from many companies.\n\nYou don’t have to choose on day one. All of these can open the same project, so **try one for a week** before you cancel anything.",
  method:
    "Features come from each product’s documentation, source code and extension pages. All three are checked against the same 36 features, including ones people ask for in their comments. An editor gets a full point for each one it has, even if a free extension adds it, and half a point for partial support.\n\nWe ran VS Code (OSS) and Zed for our own pictures, which show editing, Git changes, the terminal and merge conflicts. We read about their other features. We didn’t sign in to Cursor or Copilot for this comparison, so there’s no picture of agents at work in VS Code (OSS). What we say about their features comes from documentation, extension pages and, for VS Code (OSS), its public source code. We didn’t run the extensions named in the table either. Cursor’s pictures are its own.\n\nCompatibility is about whether your files survive a move. It doesn’t apply here, because all three editors work on the same plain files.\n\nDevelopment is the share of the last 12 full months in which a product released something new. The dates for VS Code (OSS) and Zed come from their releases. Cursor isn’t graded, because we couldn’t confirm whether its desktop app had a release in July 2026. The charts show changes to the code, which aren’t graded.\n\nUser feedback comes from people describing their own use in public posts and comments. Positive ones count in full and mixed ones as half. An editor needs at least 40 reports in total to get a grade.\n\nSpeed isn’t graded. We don’t have a fair timing of Zed against Cursor, so what we say about how fast Zed feels comes from the people who use it.\n\nA Claude model wrote this page, and Gemini and Muse models helped sort the user reviews. Their makers, Anthropic, Google and Meta, all make coding agents that compete with Cursor.",
};
