import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const claudeCodeAlternatives: AlternativesGuide = {
  slug: "claude-code",
  lead: "Claude Code reads your project, edits the files and runs the commands, and you need a paid Claude plan or an API account to use it. OpenCode does the same job with almost any model, including free ones and the ones on your own machine. Switching is easier than you might expect. Whether you should depends on the models you like.",
  overview:
    "Both let you watch the code change as you work. **Claude Code can show you several jobs at a glance**, with the ones waiting for you first. **OpenCode’s desktop app puts the changes beside the chat**, so you can read the request and the new code together.",
  original: {
    intro:
      "Claude Code is Anthropic’s own coding agent, built around Claude models and included in every paid Claude plan.",
    slides: [
      {
        src: "/store-preview/guides/claude-code/claude-code-editor.webp",
        alt: "VS Code with a TypeScript file in the middle and a Claude Code conversation on the right that has written a test file",
        caption: "Claude Code in VS Code, writing a test for the open file.",
        source: "https://code.claude.com/docs/en/vs-code",
        width: 2440,
        height: 1236,
      },
      {
        src: "/store-preview/guides/claude-code/claude-code-sessions.webp",
        alt: "Claude Code in a terminal with one session needing input, one working and two completed",
        caption:
          "Claude Code lists your background sessions, with the ones waiting for you first.",
        source: "https://code.claude.com/docs/en/agent-view",
        width: 1872,
        height: 680,
      },
    ],
    review: {
      intro:
        "You describe a job in plain English, and Claude Code reads your project, changes the files and runs the commands while you watch. It feels like working beside a quick colleague. In a terminal it gets on with most things by itself, with a second check looking for risky actions, and you can make it ask you first.",
      good: [
        "**It learns how you like things done.** It keeps its own notes on your corrections and preferences, so you don’t explain them again every morning.",
        "**It can start work without being asked.** Have it look over each new pull request on GitHub, or step in when another tool reports a problem. This part is still an early preview.",
        "**You can keep several jobs going.** One screen shows which are working, which are finished and which need an answer from you. It’s an early preview too.",
      ],
      bad: [
        "**You can run out partway through the day.** Most plans have a five-hour limit and a weekly one, and chatting on claude.ai uses up the same allowance. Type /usage to see what’s left.",
        "**Your instructions aren’t rules.** Claude treats CLAUDE.md as advice, and one person sees it slip more often once a conversation passes about 55% full. To stop something for certain, you have to write a hook.",
        "**A bug can cost you real money.** One person says Claude Code showed the wrong state for Fast Mode, and it cost them $150.",
      ],
      quotes: [
        {
          kind: "good",
          text: "I use Claude Code for code review, and honestly it catches more than human reviewers have in my experience.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=50130765",
        },
        {
          kind: "good",
          text: "Claude Code's memory is how the tool adapts to my own quirks, habits, flaws, terminology, and tracks minor but important details that otherwise I would be too lazy to focus on.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=50787342",
        },
        {
          kind: "bad",
          text: "A bug in the Claude Code UI where it would show the wrong Fast Mode state cost me $150.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=50793941",
        },
        {
          kind: "bad",
          text: "I'm often doing this with /fork and /rewind in Claude Code but the usability is terrible.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=50976029",
        },
      ],
      link: ["Visit Claude Code", "https://claude.com/product/claude-code"],
      questions: [
        {
          q: "Can you make Claude Code ask before it changes anything?",
          a: "Yes. Press Shift+Tab until it says Manual. It then stops before most edits, commands and web requests. You can make that the way every session starts in your settings.",
          sources: [
            [
              "Claude Code’s permission modes",
              "https://code.claude.com/docs/en/permission-modes",
            ],
          ],
        },
        {
          q: "Why are you being charged when you already pay for a plan?",
          a: "It may be a saved API key. If your computer has one set as ANTHROPIC_API_KEY, Claude Code can use it instead of your plan, and you pay for each use. Usage credits are the other place to look, because they keep you working past a limit at extra cost.",
          sources: [
            [
              "Claude Code with a paid plan",
              "https://support.claude.com/en/articles/11145838-using-claude-code-with-your-pro-or-max-plan",
            ],
            [
              "Claude’s usage limits",
              "https://support.claude.com/en/articles/11647753-how-do-usage-and-length-limits-work",
            ],
          ],
        },
        {
          q: "Do you have to stop when you reach a limit?",
          a: "No, but carrying on costs more. You can wait for the reset, move to a bigger plan, which starts right away, or turn on usage credits and pay for the extra.",
          sources: [
            [
              "Claude’s usage limits",
              "https://support.claude.com/en/articles/11647753-how-do-usage-and-length-limits-work",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    opencode: {
      intro:
        "OpenCode is an open-source coding agent that works with more than 200 model providers, so the tool stays the same when you change models.",
      slides: [
        {
          src: "/store-preview/guides/claude-code/opencode-session.webp",
          alt: "OpenCode in a terminal with added lines in green, a removed line in red and passing tests below",
          caption:
            "OpenCode shows each edit in color, with the conversation’s size on the right.",
          source:
            "https://github.com/anomalyco/opencode/tree/dev/services/site/public/brand/screenshots",
        },
        {
          src: "/store-preview/guides/claude-code/opencode-desktop.webp",
          alt: "OpenCode desktop app with a finished dark mode request on the left and the new code on the right",
          caption: "OpenCode’s desktop app puts the changes beside the chat.",
          source:
            "https://github.com/anomalyco/opencode/tree/dev/services/site/public/brand/screenshots",
          width: 1540,
          height: 950,
        },
      ],
      review: {
        intro:
          "OpenCode will feel familiar within minutes: you ask, it reads, edits and runs things, and the changes show up in color. The difference is the list of models. You can start on a free one, switch halfway through, or point it at one running on your own computer.",
        good: [
          "**A limit doesn’t have to end your day.** When one plan runs out, pick another model and stay in the same session. One person uses an add-on that switches for them.",
          "**It finds the models on your computer.** If Ollama is running, OpenCode adds its models to the list without a key or an account. It looks for LM Studio too.",
          "**You can try it for nothing.** One person says they build finished products on the free models, plus an occasional $20 plan.",
        ],
        bad: [
          "**The model decides how good it is.** A small one on your laptop may stall or fail partway through a job, and you’re the one who has to work out which to trust.",
          "**Free can mean you pay with your code.** About half the free models may use what you send to improve them. Check before you open a client’s project.",
          "**The last big update broke add-ons.** Plugins made for version 1 don’t run in version 2. Your settings, agents, commands and skills should carry over.",
        ],
        quotes: [
          {
            kind: "good",
            text: "I use opencode with local Qwen 3.6 or GLM 4.7 models, running in llama.cpp, and am very happy with it for a lot of coding and code analysis work.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=48223128",
          },
          {
            kind: "good",
            text: "I use only OpenCode free models and occasional 20$ sub from OpenAi or Anthropic. And get complete/working products out of them.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50016853",
          },
          {
            kind: "bad",
            text: "I used to use OpenCode for my API usage, but there are too many issues which have gone unfixed and too many weird issues that I became tired of working around, so I switched to Oh my Pi.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50375312",
          },
          {
            kind: "bad",
            text: "Last time I tried OpenCode was on a tiny VPS which stopped responding when OpenCode tried to eat over 2GB of RAM in launch.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50098853",
          },
        ],
        questions: [
          {
            q: "Can you use your ChatGPT plan in OpenCode?",
            a: "Yes. Sign in with ChatGPT Plus or Pro and use the models that come with it, with no separate key to buy.",
            sources: [
              ["OpenCode’s providers", "https://opencode.ai/docs/providers/"],
            ],
          },
          {
            q: "Does OpenCode ask before it changes things?",
            a: "Not by default. It edits files and runs commands without asking, inside your project or outside it. It does check before reading .env files, which often hold passwords. You can set any kind of action to ask first or to be blocked.",
            sources: [
              [
                "OpenCode’s permissions",
                "https://opencode.ai/docs/permissions/",
              ],
            ],
          },
        ],
      },
    },
  },
};
