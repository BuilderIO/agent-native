import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const zed: AppGuide = {
  id: "zed",
  name: "Zed",
  path: "/apps/reviews/zed/",
  title: "Zed review 2027: Can it replace VS Code or Cursor?",
  description:
    "Zed suits people who want a free editor that works with the AI agent they choose. Keep VS Code for its extensions, or Cursor for its cloud agents.",
  edition: "December 2026 · Zed 1.33.0 · Mac, Windows and Linux",
  choice:
    "A free, open-source VS Code and Cursor alternative that runs the AI agent you choose",
  reason:
    "Zed keeps code at the center and lets you bring your own agent. Claude, Codex and others run in a panel beside your files, on the plan you already have. You don’t need an account to edit.",
  verdict: {
    intro:
      "Zed is a free, open-source code editor built from the ground up instead of on VS Code’s code. If you’ve used VS Code, the layout will look familiar, but some of what you’d add there with extensions is already inside.",
    good: [
      "**A lot comes in the box.** Debuggers for eight languages, a Git panel, Vim controls and live collaboration with voice are all part of Zed. None of them needs an extension.",
      "**You choose the AI, or none at all.** Run Claude, Codex, Copilot or OpenCode in a panel beside your code, on the plan you already have. Zed doesn’t charge for that. One setting turns all AI off.",
      "**People say it feels light.** They praise how fast it feels, often after leaving VS Code.",
    ],
    bad: [
      "**VS Code’s extensions don’t run in it.** Zed has its own, smaller catalog. Its extensions can’t add a panel of their own, so there’s no database browser or live preview to install.",
      "**Notebooks and merge conflicts get basic tools.** You can run code cells inside an ordinary file, but there’s no finished notebook editor. For a conflict you get three buttons, where VS Code has a full merge editor.",
      "**Language support is uneven.** Zed covers hundreds, but in 2025 one person still went back to PyCharm regularly for Python, and another said VS Code handled TypeScript better in projects with an unusual setup.",
    ],
  },
  window: {
    src: "/store-preview/guides/zed-review/c-zed-main.webp",
    width: 1760,
    height: 1100,
    alt: "Zed with one TypeScript file open, changed lines marked beside the line numbers, and the project’s folders on the right",
  },
  slides: [
    {
      src: "/store-preview/guides/zed-review/c-zed-main.webp",
      alt: "Zed with one TypeScript file open, changed lines marked beside the line numbers, and the project’s folders on the right",
      caption:
        "Zed keeps the code in front and puts the project’s folders on the right.",
      width: 1760,
      height: 1100,
    },
  ],
  originalLead: "/store-preview/guides/zed-review/c-vs-main.webp",
  headline: "What is Zed like next to VS Code and Cursor?",
  body: "Zed looks familiar: files down the side, tabs along the top, a terminal when you want one. What’s different is what comes in the box. **Debugging, Git, Vim controls, AI agents and working together live are all part of Zed**, where VS Code adds some of them with extensions. Cursor, now called Grok Build, started from VS Code’s code, though its newer agents window leaves that layout behind.",
  result:
    "Zed suits people who want an editor first and AI second. You can hide the AI completely, or line up several agents down the side and read their changes as they arrive.",
  snag: "Extensions are where Zed gives something up. It has its own catalog, and VS Code’s extensions don’t run in it. If one VS Code extension holds your work together, look for it in Zed before anything else. One person who moved from Cursor to Zed still opens VS Code now and then for exactly that reason.",
  comparison: "Features: can Zed replace VS Code or Cursor?",
  tradeoff:
    "Zed can replace VS Code or Cursor for everyday coding. Editing, Git, debugging and AI are all there, and the source is open. **Most of what you give up comes from VS Code’s extensions:** panels such as a database browser, full notebooks and a list of all your tests. You also lose a proper merge editor. Leaving Cursor costs one more thing, its cloud agents, which run on Cursor’s computers instead of yours. VS Code has cloud agents too, still marked experimental.",
  stories: [
    {
      kind: "story",
      id: "agents",
      heading: "Can Zed use the AI you already pay for?",
      blocks: [
        {
          text: [
            "Yes. Add Claude, Codex, Copilot or OpenCode from a list inside Zed, then sign in to that company, not to Zed. VS Code can run Claude and Codex too, and Cursor takes Claude’s extension.",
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
            "**Works well:** Zed doesn’t charge for this, and its documentation says you can run different agents side by side. Cursor’s own agent is stricter: the $8 plan covers only its own models, and Claude or Gemini need the $30 plan and cost extra.",
          ],
        },
        {
          text: [
            "**Falls short:** Agents don’t always behave in Zed as they do in their own apps. One person kept Codex in Zed but went back to Claude’s own app.",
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
          text: "Claude in VS Code and Cursor",
          href: "https://code.claude.com/docs/en/vs-code",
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
            "Yes. Zed shows old and new code next to each other, with every changed file in one long page. You can keep typing right there. Zed’s documentation says you can also accept or reject an agent’s changes piece by piece.",
          ],
        },
        {
          images: [
            {
              label: "Zed",
              src: "/store-preview/guides/zed-review/zed-changes.webp",
              alt: "Zed showing removed lines in red on the left and added lines in green on the right, with buttons to stage or restore each change",
              width: 2400,
              height: 1364,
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
            "**Works well:** One person who still checks code by hand calls it “a nice diff view”.",
          ],
        },
        {
          text: [
            "**Falls short:** Opinions are split. Another person finds one long page tiring for big changes and would rather see each file alone. A third loves Zed but says VS Code is still better for checking an AI’s work.",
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
          text: "Zed’s picture",
          href: "https://zed.dev/blog/split-diffs",
        },
        ". VS Code’s picture: ",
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
            "**Falls short:** VS Code has a real merge editor. It puts both versions on top and the result below, so you can build an answer from parts of each. In Zed you edit the file by hand. If you merge big branches every week, you’ll miss it.",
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
  ],
  compatibility: {
    heading: "Does your VS Code setup work in Zed?",
    body: "Partly. Zed’s documentation says it can import your VS Code settings, such as fonts, tabs, autosave and the terminal, and use VS Code’s standard shortcuts. It also reads the debug setups saved in your project. **It doesn’t bring over your extensions or your own shortcuts.** Cursor’s documentation says it does, in one click, though not every VS Code extension is in the catalog it uses. Your code needs no changes, so you can open the same folder in both editors while you decide.",
    evidence: {
      label: "Moving from VS Code to Zed",
      href: "https://zed.dev/docs/migrate/vs-code",
    },
  },
  takeaway:
    "**Switch from VS Code to Zed if you want fewer moving parts:** agents, debugging and live collaboration in one open-source app. **Switch from Cursor to Zed if you want an open-source editor that puts code first**, with the agent as your choice. Stay with VS Code if you depend on particular extensions, notebooks or its merge editor. Stay with Cursor for its cloud agents, or if you love its Tab suggestions. To find out, open one real project in Zed for a week and note each time you go back.",
  feedback:
    "The grades cover features, development and user feedback. User feedback comes from people who describe using each editor, and posts from an editor’s own community are left out. Speed isn’t graded. We don’t have a fair timing of Zed against VS Code or Cursor, so what we say about how fast it feels comes from the people who use it. Development is the share of the last 12 full months that brought a finished release. Compatibility doesn’t apply, because all three edit the same ordinary files. In Zed and VS Code, we ran debugging, the terminal, Git changes and a merge conflict on one sample project. We read the other rows in each maker’s documentation or code. We didn’t run Cursor. What we say about it comes from its documentation and the people who use it. A free extension counts in full for both. It counts as partly if you may also have to set up something the other editor doesn’t need, such as a separate tool or your own server. Cursor is now called Grok Build. We use the name most people still know.",
  method: [
    [
      "A Claude model wrote this review, and Gemini and Muse models helped sort the user reviews. Their makers, Anthropic, Google and Meta, all make coding agents that compete with Cursor, which we also cover here.",
    ],
  ],
  original: "vs-code",
  studies: {},
  questions: [
    [
      "Is Zed really free?",
      "**Yes.** The editor is free and works without an account, and so does adding your own AI agent. VS Code is free too. Zed Pro costs $10 a month. It adds Zed’s own suggestions as you type and $5 of AI use.",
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
      "**Very likely.** Zed covers hundreds. Common ones such as Python, JavaScript, Go, Rust and C++ are built in, and others need an extension. How good the help is varies, so try it on your own project first.",
      "Languages in Zed",
      "https://zed.dev/docs/languages",
    ],
    [
      "Is Cursor the same as Grok Build now?",
      "**Yes, it’s the new name.** New customers buy a Grok plan: free with limits, $8 a month for its own models, or $30 to add cloud agents and the option of Claude and Gemini, which cost extra. Older Cursor plans keep working.",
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
      love: "People praise **how fast and light it feels**, often after leaving VS Code. Several like the Vim controls, and a few like that the AI is optional.",
      miss: "**VS Code’s extensions and stronger language support.** Some want easier ways to review changes, and Zed’s own AI gets mixed reviews.",
      quotes: [
        {
          text: "It just works, it doesn’t lag, and it doesn’t eat all my RAM.",
          source: "Hacker News, April 2026",
          href: "https://news.ycombinator.com/item?id=47952818",
        },
        {
          text: "I've been really happy with Zed. Super easy to migrate to from VSCode and it feels a lot better to use. It also doesn't shove anything down your throat, AI is completely optional for example",
          source: "Bluesky, June 2026",
          href: "https://bsky.app/profile/volfmatyas.npmx.social/post/3mohqrxi6j222",
        },
        {
          text: "I gave Zed a try a few weeks ago, the Svelte extension is the only I miss to switch.",
          source: "Bluesky, November 2025",
          href: "https://bsky.app/profile/axelrock.com/post/3m6nxpxtpx22c",
        },
      ],
    },
    {
      name: "VS Code",
      love: "People like **the extensions**, the built-in AI assistant, and how easily it opens code on another computer.",
      miss: "**An editor that stays light.** Some find its AI features slow or unreliable, and some resent how hard it pushes Copilot.",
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
          text: "But the sole focus of every update is more and more slop. It's so much buggier and unstable.",
          source: "Bluesky, April 2026",
          href: "https://bsky.app/profile/squidz84.bsky.social/post/3mkiwfjfqgc2d",
        },
      ],
    },
    {
      name: "Cursor",
      love: "People praise **its Tab suggestions**. One likes being able to choose between models.",
      miss: "**It’s moving away from VS Code**, and some people who liked the old layout are leaving. Others say their money goes further on a plan from Claude or OpenAI.",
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
