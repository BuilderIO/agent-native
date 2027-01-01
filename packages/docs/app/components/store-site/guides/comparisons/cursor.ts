import { cursorTrial } from "../cursor-performance";
import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const cursor: GuideData = {
  slug: "cursor",
  trial: cursorTrial,
  grid: {
    apps: ["Cursor", "VS Code (OSS)", "Zed"],
    rows: [
      {
        id: "ai",
        name: "AI assistant",
        values: ["verified", "missing", "verified"],
        note: "Cursor and Zed have agents that can read your project and edit several files. VS Code (OSS) in Agent-Native includes GitHub Copilot. We reached GitHub sign-in but couldn’t verify suggestions or agent mode.",
        sources: [
          "https://docs.grok.com/build/agents-window/agent/overview",
          "https://code.visualstudio.com/docs/supporting/faq",
          "https://zed.dev/docs/ai/overview",
        ],
      },
      {
        id: "predictions",
        name: "Edit predictions",
        values: ["verified", "missing", "verified"],
        note: "Cursor Tab guesses your next edit, even in another file. Zed lets you choose the provider. We couldn’t confirm that VS Code (OSS) offers them.",
        sources: [
          "https://docs.grok.com/build/agents-window/help/ai-features/tab",
          "https://code.visualstudio.com/docs/supporting/faq",
          "https://zed.dev/docs/ai/edit-prediction",
        ],
      },
      {
        id: "review-ai",
        name: "Accept or reject single AI changes",
        values: ["verified", "partial", "verified"],
        note: "Cursor and Zed let you keep one change from an agent and discard the rest. In VS Code (OSS), that review works with an agent extension, such as Claude Code or Codex.",
        sources: [
          "https://docs.grok.com/build/agents-window/help/ai-features/agent",
          "https://github.com/microsoft/vscode/wiki/Differences-between-the-repository-and-Visual-Studio-Code",
          "https://zed.dev/docs/ai/agent-panel",
        ],
      },
      {
        id: "terminal",
        name: "Built-in terminal",
        values: ["verified", "verified", "verified"],
        note: "All three editors have a terminal. In VS Code (OSS), commands run on the computer hosting the editor.",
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
          "https://www.agent-native.com/apps/store/code-server/",
          "https://zed.dev/docs/git",
        ],
      },
      {
        id: "debugging",
        name: "Debugging",
        values: ["verified", "verified", "verified"],
        note: "Cursor and Zed have debuggers. Open VSX lists the Python debugger. In VS Code (OSS), debugging works the same way, with language debuggers installed as extensions.",
        sources: [
          "https://docs.grok.com/build/agents-window/guides/python",
          "https://open-vsx.org/extension/ms-python/debugpy",
          "https://zed.dev/docs/debugger",
        ],
      },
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
        id: "tests",
        name: "Run and debug tests",
        values: ["verified", "verified", "partial"],
        note: "In Cursor, the free DotRush extension lists tests and results for C#. In Zed, you start a test beside its code. VS Code (OSS) runs and debugs tests the same way.",
        sources: [
          "https://open-vsx.org/extension/nromanov/dotrush",
          "https://code.visualstudio.com/docs/debugtest/testing",
          "https://zed.dev/docs/tasks",
        ],
      },
      {
        id: "multi-file",
        name: "Edit several files in one view",
        values: ["partial", "partial", "verified"],
        note: "Zed lets you edit several files at once, including search results. Cursor’s documentation describes this only for changed files. VS Code (OSS) is the same.",
        sources: [
          "https://docs.grok.com/build/agents-window/agent/agents-window",
          "https://github.com/microsoft/vscode/wiki/Differences-between-the-repository-and-Visual-Studio-Code",
          "https://zed.dev/docs/multibuffers",
        ],
      },
      {
        id: "refactoring",
        name: "Refactoring",
        values: ["verified", "verified", "verified"],
        note: "Cursor, VS Code (OSS) and Zed can rename a symbol throughout a project or turn a block of code into a function. The options depend on the language. In Cursor, Red Hat’s free Java extension adds this for Java.",
        sources: [
          "https://open-vsx.org/extension/redhat/java",
          "https://github.com/microsoft/vscode/wiki/Differences-between-the-repository-and-Visual-Studio-Code",
          "https://zed.dev/docs/configuring-languages",
        ],
      },
      {
        id: "compare",
        name: "Compare two files",
        values: ["verified", "verified", "verified"],
        note: "Zed and VS Code (OSS) can compare two files. In Cursor, use the built-in Compare Active File With… command.",
        sources: [
          "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/vs-code-cursor/README.md#comparing-two-files",
          "https://github.com/microsoft/vscode/wiki/Differences-between-the-repository-and-Visual-Studio-Code",
          "https://github.com/zed-industries/zed/blob/main/crates/project_panel/src/project_panel.rs",
        ],
      },
      {
        id: "checkpoints",
        name: "Go back to before an AI change",
        values: ["verified", "missing", "partial"],
        note: "Cursor saves a point you can return to before each big change. Zed lets you reject an agent’s edits, but it doesn’t keep a list of saved points. VS Code (OSS) has no agent checkpoints like Cursor’s.",
        sources: [
          "https://docs.grok.com/build/agents-window/agent/overview",
          "https://github.com/microsoft/vscode/wiki/Differences-between-the-repository-and-Visual-Studio-Code",
          "https://zed.dev/docs/ai/agent-panel",
        ],
      },
      {
        id: "plan",
        name: "Plan before the agent edits",
        values: ["verified", "partial", "partial"],
        note: "Cursor writes a plan you can edit, then builds it when you say so. In Zed, you ask for a plan in Ask mode, then switch modes yourself. In VS Code (OSS), planning comes from an agent extension rather than the editor itself.",
        sources: [
          "https://docs.grok.com/build/agents-window/agent/plan-mode",
          "https://github.com/microsoft/vscode/wiki/Differences-between-the-repository-and-Visual-Studio-Code",
          "https://zed.dev/docs/ai/agent-profiles",
        ],
      },
      {
        id: "code-search",
        name: "Agents that search your project",
        values: ["verified", "partial", "verified"],
        note: "In Cursor and Zed you can ask about the code without pointing to a file. The agent searches the project for you. In VS Code (OSS), that searching comes from an agent extension.",
        sources: [
          "https://docs.grok.com/build/agents-window/agent/tools/search",
          "https://github.com/microsoft/vscode/wiki/Differences-between-the-repository-and-Visual-Studio-Code",
          "https://zed.dev/docs/ai/tools",
        ],
      },
      {
        id: "extensions",
        name: "Extension catalog",
        values: ["verified", "verified", "verified"],
        note: "Cursor and VS Code (OSS) use Open VSX, which is much bigger. Zed has a catalog of its own. Signed-out extension search in Cursor can fail or ask you to sign in, though you can still install Open VSX extensions by ID (Live Share and Microsoft’s C/C++ tools aren’t there).",
        sources: [
          "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/vs-code-cursor/README.md#merge-conflicts-and-extensions",
          "https://coder.com/docs/code-server/FAQ",
          "https://zed.dev/docs/extensions",
        ],
      },
      {
        id: "panels",
        name: "Extensions with their own panels",
        values: ["verified", "verified", "missing"],
        note: "Cursor and VS Code (OSS) extensions can add a panel, such as a database browser or a live preview. Zed’s extensions can’t add panels.",
        sources: [
          "https://code.claude.com/docs/en/vs-code",
          "https://github.com/microsoft/vscode/blob/c1c08d4bc39acf595a956a93846b9cd257d466af/src/vs/workbench/api/browser/mainThreadWebviewPanels.ts#L153",
          "https://zed.dev/docs/extensions/developing-extensions",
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
        id: "models",
        name: "Choice of AI models",
        values: ["partial", "verified", "verified"],
        tested: [0],
        note: "Cursor’s free plan limits you to its own models; on new individual plans, other providers in Cursor’s agent require Premium at $30 a month plus usage. For suggestions in Cursor and VS Code (OSS), the free Twinny extension supports Mistral, DeepSeek and OpenRouter. Zed also supports multiple providers. Providers may charge for use.",
        sources: [
          "https://docs.grok.com/build/agents-window/models-and-pricing",
          "https://docs.twinny.dev/providers/hosted-apis/",
          "https://zed.dev/docs/ai/models",
        ],
      },
      {
        id: "rules",
        name: "Project rules for agents",
        values: ["verified", "verified", "verified"],
        note: "Cursor, Zed and VS Code (OSS) can follow project instructions you write in an AGENTS.md file.",
        sources: [
          "https://docs.grok.com/build/agents-window/rules",
          "https://code.visualstudio.com/docs/agent-customization/custom-instructions",
          "https://zed.dev/docs/ai/instructions",
        ],
      },
      {
        id: "mcp",
        name: "Connect agents to other tools",
        values: ["verified", "partial", "verified"],
        note: "Cursor and Zed support MCP, a way to give an agent access to tools such as a database or a ticket tracker. VS Code (OSS) reads MCP server settings too, and agents reach them through an extension.",
        sources: [
          "https://docs.grok.com/build/agents-window/mcp",
          "https://code.visualstudio.com/docs/agents/run/manage-mcp-servers",
          "https://zed.dev/docs/ai/mcp",
        ],
      },
      {
        id: "agents",
        name: "Bring your own coding agent",
        values: ["verified", "verified", "verified"],
        note: "Cursor and Zed support Claude Code and Codex. Open VSX lists both extensions. VS Code (OSS) installs them from Open VSX instead of Microsoft’s Marketplace.",
        sources: [
          "https://code.claude.com/docs/en/vs-code",
          "https://open-vsx.org/extension/Anthropic/claude-code",
          "https://zed.dev/docs/ai/external-agents",
        ],
      },
      {
        id: "parallel",
        name: "Several agents at once",
        values: ["verified", "partial", "verified"],
        note: "Cursor and Zed can run more than one agent at a time. In VS Code (OSS), agents come from extensions, so several can run through those.",
        sources: [
          "https://docs.grok.com/build/agents-window/agent/agents-window",
          "https://github.com/microsoft/vscode/wiki/Differences-between-the-repository-and-Visual-Studio-Code",
          "https://zed.dev/docs/ai/parallel-agents",
        ],
      },
      {
        id: "merge",
        name: "Resolving merge conflicts",
        values: ["verified", "verified", "partial"],
        note: "In Cursor, you can keep either change or both right in the file, without AI. With the Git merge editor enabled, Cursor showed both changes side by side above the editable result. VS Code (OSS) shows the two versions above the result. Zed lets you take either side or both.",
        sources: [
          "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/vs-code-cursor/README.md#merge-conflicts-and-extensions",
          "https://github.com/microsoft/vscode/blob/c1c08d4bc39acf595a956a93846b9cd257d466af/src/vs/workbench/contrib/mergeEditor/browser/view/mergeEditor.ts#L112-L132",
          "https://zed.dev/docs/git",
        ],
      },
      {
        id: "notebooks",
        name: "Notebooks",
        values: ["verified", "verified", "partial"],
        note: "Cursor opens Jupyter notebooks with a free extension. VS Code (OSS) includes an editor for Jupyter notebook files. We haven’t checked whether it can run the cells. Zed can run cells in an ordinary file but lacks a full notebook editor.",
        sources: [
          "https://docs.grok.com/build/agents-window/guides/data-science",
          "https://github.com/microsoft/vscode/blob/c1c08d4bc39acf595a956a93846b9cd257d466af/extensions/ipynb/package.json#L86-L96",
          "https://zed.dev/docs/repl",
        ],
      },
      {
        id: "web-requests",
        name: "Send web requests from a file",
        values: ["verified", "verified", "partial"],
        note: "Cursor has the free httpYac extension. Open VSX lists it too, and it works in VS Code (OSS) the same way. Zed’s Kulala HTTP extension needs a separate tool.",
        sources: [
          "https://open-vsx.org/extension/anweber/vscode-httpyac",
          "https://open-vsx.org/extension/anweber/vscode-httpyac",
          "https://github.com/HusuSama/zed-kulala-http",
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
        id: "ports",
        name: "Port forwarding",
        values: ["partial", "verified", "verified"],
        note: "In VS Code (OSS) and Zed, you can open a site that’s running on another machine. In Zed you list the ports in your settings before you connect. Cursor’s documentation covers this for its paid cloud agents, but doesn’t mention it for other remote projects.",
        sources: [
          "https://docs.grok.com/build/agents-window/cloud-agent/setup",
          "https://coder.com/docs/code-server/guide",
          "https://zed.dev/docs/remote-development",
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
        id: "collab",
        name: "Live collaboration",
        values: ["partial", "partial", "verified"],
        note: "Zed has live collaboration built in. Cursor offers Open Collaboration Tools, whose public server is for open source projects and trials. In VS Code (OSS), Open Collaboration Tools installed and offered to start a session without an account. We didn’t try editing together.",
        sources: [
          "https://open-vsx.org/extension/typefox/open-collaboration-tools",
          "https://open-vsx.org/extension/typefox/open-collaboration-tools",
          "https://zed.dev/docs/collaboration/overview",
        ],
      },
      {
        id: "cloud-agents",
        name: "Agents that run in the cloud",
        values: ["partial", "missing", "missing"],
        note: "Cursor’s new Free and Plus plans exclude cloud agents. Zed’s agents run on your computer or a machine you connect to. VS Code (OSS) runs agents on your computer through extensions. It has no cloud agents of its own.",
        sources: [
          "https://docs.grok.com/build/agents-window/cloud-agent",
          "https://github.com/microsoft/vscode/wiki/Differences-between-the-repository-and-Visual-Studio-Code",
          "https://zed.dev/docs/ai/parallel-agents",
        ],
      },
      {
        id: "design-mode",
        name: "Point at a page to edit it",
        values: ["verified", "missing", "missing"],
        note: "In Cursor you can open your site, click the part you want changed and describe the change. In Zed you describe it in words or paste a screenshot. VS Code (OSS) has no point-and-describe design mode.",
        sources: [
          "https://docs.grok.com/build/agents-window/agent/design-mode",
          "https://github.com/microsoft/vscode/wiki/Differences-between-the-repository-and-Visual-Studio-Code",
          "https://zed.dev/docs/ai/agent-panel",
        ],
      },
      {
        id: "vim",
        name: "Vim mode",
        values: ["verified", "verified", "verified"],
        note: "Zed has Vim mode built in. Cursor has a free extension. Open VSX lists Vim, and VS Code (OSS) installs it from Open VSX.",
        sources: [
          "https://open-vsx.org/extension/vscodevim/vim",
          "https://open-vsx.org/extension/vscodevim/vim",
          "https://zed.dev/docs/vim",
        ],
      },
      {
        id: "own-keys",
        name: "Use your own AI account",
        values: ["verified", "verified", "verified"],
        note: "For suggestions in Cursor and VS Code (OSS), the free Twinny extension accepts Mistral, DeepSeek or OpenRouter keys. On new individual plans, using your key in Cursor’s own chat requires Premium. Zed accepts keys for suggestions too. The provider may charge for use.",
        sources: [
          "https://docs.grok.com/build/agents-window/help/models-and-usage/api-keys",
          "https://docs.twinny.dev/providers/hosted-apis/",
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
        id: "ai-off",
        name: "Turn off all AI",
        values: ["partial", "partial", "verified"],
        note: "Zed has one setting to hide its AI tools. Cursor lets you turn off Tab suggestions, but has no single switch for everything. In VS Code (OSS), you can turn off the chat view in settings.",
        sources: [
          "https://docs.grok.com/build/agents-window/help/ai-features/tab",
          "https://github.com/microsoft/vscode/wiki/Differences-between-the-repository-and-Visual-Studio-Code",
          "https://zed.dev/docs/ai/quick-start",
        ],
      },
      {
        id: "browser",
        name: "Works in a browser",
        tested: [0],
        values: ["partial", "verified", "missing"],
        note: "You can host code-server yourself to use VS Code (OSS) in a browser. Cursor’s cloud agents in the browser require a paid plan. The Cursor and Zed editors are desktop apps.",
        sources: [
          "https://docs.grok.com/build/agents-window/cloud-agent",
          "https://github.com/coder/code-server",
          "https://zed.dev/docs/installation",
        ],
      },
      {
        id: "open-source",
        name: "Fully open source",
        values: ["missing", "verified", "verified"],
        note: "Cursor is built on VS Code’s open core, but its own code is closed. The full source of VS Code (OSS) and Zed is public, and you can change it.",
        sources: [
          "https://cursor.com/terms-of-service",
          "https://github.com/coder/code-server",
          "https://github.com/zed-industries/zed",
        ],
      },
    ],
  },
  gridIntro:
    "**Cursor lets you click part of a page and ask its agent to change it.** Its Tab suggestions are a reason some people stay.\n\n**Zed lets you choose an agent** but does less for notebooks and tests. VS Code (OSS) in Agent-Native includes GitHub Copilot. We reached GitHub sign-in but couldn’t verify suggestions or agent mode.",
  feedback: [
    {
      name: "Cursor",
      love: "**The Tab suggestions**, and having AI built into the editor instead of a separate chat window.",
      miss: "**Costs they can predict**, and an agent that’s more dependable on larger projects.",
      quotes: [
        {
          text: "Cursor’s tab completion is just next level",
          emphasis: "tab completion is just next level",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=45114365",
        },
        {
          text: "Cursor gives you ability to see the changes, edit changes all using powerful GUI",
          emphasis: "edit changes all using powerful GUI",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=46469185",
        },
        {
          text: "it quickly gets expensive if you’re using the smarter models",
          emphasis: "it quickly gets expensive",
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
          emphasis: "makes daily driving an underpowered tablet very easy",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=41366672",
        },
        {
          text: "gives me a whole proper IDE in the browser.",
          emphasis: "a whole proper IDE in the browser",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=37278264",
        },
        {
          text: "iOS Safari aggressively suspends tabs in the background.",
          emphasis: "iOS Safari aggressively suspends tabs",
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
          emphasis: "It just works, it doesn’t lag",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47952818",
        },
        {
          text: "It is super fast, intuitive to use and open source.",
          emphasis: "super fast, intuitive to use and open source",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50381494",
        },
        {
          text: "the way the agent and editor are integrated still feels a bit lacking, and tab completion is the big one for me.",
          emphasis: "still feels a bit lacking",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=48190863",
        },
      ],
    },
  ],
  questions: [
    [
      "Is Cursor the same as Grok Build?",
      "Yes. Cursor became Grok Build on November 30, 2026.",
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
      "Zed lets you choose who supplies edit predictions. We couldn’t confirm next-edit predictions in VS Code (OSS).",
      "Edit predictions in Zed",
      "https://zed.dev/docs/ai/edit-prediction",
    ],
    [
      "Will my VS Code extensions work?",
      "Cursor and VS Code (OSS) both use Open VSX, which covers most popular VS Code extensions but lacks Pylance, Live Share and Microsoft’s C# and C++ tools. VS Code extensions don’t run in Zed, which has its own smaller catalog, though debugging, Vim mode and live sharing are built in.",
      "Zed’s extensions",
      "https://zed.dev/docs/extensions",
    ],
    [
      "Can I code without any AI?",
      "In Zed, one setting hides the AI tools. We couldn’t confirm an equivalent switch in VS Code (OSS). Cursor lets you turn off its suggestions, but its agent is a central part of the app.",
      "Turning AI off in Zed",
      "https://zed.dev/docs/ai/quick-start",
    ],
    [
      "Will your Cursor setup come with you?",
      "**Microsoft’s VS Code imports your Cursor profile settings and custom shortcuts**, though it skips Cursor’s Remote Containers extension. VS Code (OSS) uses the Open VSX catalog. Zed has a Cursor keymap but can’t run VS Code extensions.",
      "How extensions work in Cursor",
      "https://docs.grok.com/build/agents-window/help/customization/extensions",
    ],
  ],
  takeaway:
    "If Cursor’s bill keeps growing, or you mostly use Claude Code or Codex anyway, **try Zed first**. You keep the agents and get a free, open-source editor around them. For a familiar layout, **try VS Code (OSS)** and check your extensions before you switch. If you’d miss Tab every few minutes, **stay with Cursor**.\n\n**Mostly want the agent?** You may not need another editor. OpenCode is a free, open-source coding agent that runs as a desktop app or in your terminal, and it works with models from many companies.\n\nYou don’t have to choose on day one. All of these can open the same project, so **try one for a week** before you cancel anything.",
  method:
    "We timed three large-file edits while signed out. Separately, we tried one coding task on Cursor’s free plan while signed in. The result passed all four tests. We didn’t run the same task in every editor, so it doesn’t count toward speed. On a Mac, we also moved a test profile from Cursor 3.36.4 to Microsoft’s VS Code 1.151.1 while signed out of both (theme, settings and both custom shortcuts carried over, while Remote Containers didn’t). For VS Code (OSS), we compared the Agent-Native version, which runs code-server 4.150.0. We compared two files twice in Cursor 3.36.4 on a Mac using the built-in command. While signed out of Cursor, one session asked to sign in to search extensions and another returned no results for Python, while installing Python, Jupyter, Vim, Cline and httpYac by ID succeeded and Live Share and Microsoft’s C/C++ tools were unavailable. On a free account, Cursor’s website asked to upgrade for cloud agents and Cursor 3.36.4 asked to upgrade for more models. Cursor’s cloud agents count for half a point because they need a higher-priced plan.\n\nFeatures come from each product’s documentation, source code and extension pages. All three are checked against the same 36 features, including ones people ask for in their comments. An editor gets a full point for each one it has, even if a free extension adds it, and half a point for partial support.\n\nCursor’s pictures come from its website. The picture of parallel agents in Zed comes from Zed’s website. We took the other Zed pictures. The VS Code (OSS) picture comes from the listing of the Vertical Tabs mod. We checked Open VSX listings for VS Code (OSS) and found 36 of the 50 most installed VS Code extensions listed there.\n\nUser feedback comes from people describing their own use in public posts and comments. Positive ones count in full and mixed ones as half. An editor needs at least 3 reports in total to get a grade.\n\nClaude drafted this guide, GPT edited it, and Gemini and Muse helped sort the user reports. Their makers, Anthropic, OpenAI, Google and Meta, all make coding agents that compete with Cursor.",
};
