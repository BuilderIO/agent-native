import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const conductorAlternatives: AlternativesGuide = {
  slug: "conductor",
  lead: "Conductor lets you run several coding agents at once on a Mac, each with its own copy of your project. T3 Code does the same on Mac, Windows and Linux, and its code is open. The apps are free, though Conductor’s cloud service needs a Pro plan. Choose by the computers you use and where you want the work to run.",
  overview:
    "**The main loss is Conductor Cloud.** With a Pro plan, your agents work on a hosted computer. Pro users can share a workspace with each other. Live teamwork needs a Team plan, which is invite-only for now. If you only run agents on your own Mac, T3 Code covers nearly everything, and adds Windows, Linux and Android.",
  original: {
    intro:
      "Conductor is a Mac app for running a team of coding agents, from first request to merged pull request.",
    unique:
      "Conductor gives every task a workspace, and lists them down the left with the state of each pull request. The chat sits in the middle, with the changed files and a terminal on the right. **It’s laid out around getting a change merged.**",
    good: "**It takes care of the chores around each task.** Every workspace gets its own branch, its own copied settings and its own set of ports. When the work is done, a Checks page shows what still stands between you and a merge. With a Pro plan, agents can also run in Conductor Cloud, where they keep going after you close your laptop.",
    bad: "**It only runs on a Mac, and its future is in Meta’s hands.** When Meta bought Conductor in November 2026, the company said its cloud service would close. It has since withdrawn that and says development will continue. You can’t see or change the code, and Conductor’s public pages don’t show what the Pro plan costs. It collects usage data and crash logs. Chats on your Mac stay there, while Cloud chats are kept on its servers.",
    slides: [
      {
        src: "/store-preview/guides/conductor/conductor-workspace.webp",
        alt: "Conductor window with a list of workspaces, a finished request in the chat and a green Ready to merge bar",
        caption:
          "Conductor keeps workspaces on the left, the chat in the middle and the pull request on the right.",
        source: "https://www.conductor.build/",
        width: 2798,
        height: 1344,
      },
      {
        src: "/store-preview/guides/conductor/conductor-artifact.webp",
        alt: "A checkout design open in Conductor with a comment on one step and a panel for publishing a link",
        caption:
          "Conductor can open a design an agent made, so you can comment on it or share a link.",
        source: "https://www.conductor.build/changelog",
        width: 2880,
        height: 1440,
      },
    ],
  },
  apps: {
    t3: {
      intro:
        "T3 Code is an open-source app that puts the coding agents on your computer into one window, and lets you carry on from your phone.",
      unique:
        "T3 Code looks similar, but the list on the left is made of conversations, called threads. **It works more like an inbox**: threads come back when an agent needs you, and you can snooze one or mark it settled. Changes, files, a browser and the terminal open beside the chat when you want them.",
      good: "**One window covers all your agents, on whatever computer you use.** It runs on Mac, Windows and Linux, with phone apps for iPhone and Android. As in Conductor, you can hand a conversation to a different agent partway through, so one can plan and another can write the code. Its code is open, so you can read it or change it.",
      bad: "**Your agents stop when the computer running them does.** There’s no hosted version, so working overnight means leaving a machine on. It can install Claude Code, Codex and Antigravity for you, and you add others, such as OpenCode, yourself. It also sends basic usage details to its makers unless you turn that off, though not your prompts or code.",
      slides: [
        {
          src: "/store-preview/guides/conductor/t3-thread.webp",
          alt: "T3 Code with a list of threads on the left and a request being worked on by four agents",
          caption:
            "T3 Code lists threads on the left. Here, one request is shared among four agents.",
          source: "https://t3.codes/",
        },
        {
          src: "/store-preview/guides/conductor/t3-phone.webp",
          alt: "T3 Code on a desktop with a finished request, and a phone in front of it showing Allow and Decline buttons",
          caption:
            "T3 Code on a computer and a phone, where an agent is asking for permission.",
          source: "https://github.com/pingdotgg/t3code",
          width: 2000,
          height: 1367,
        },
        {
          src: "/store-preview/guides/conductor/t3-tablet.webp",
          alt: "T3 Code on an iPad with conversations from several projects on the left and a finished request on the right",
          caption: "T3 Code on an iPad, in its maker’s own illustration.",
          source:
            "https://apps.apple.com/us/app/t3-code-remote-claude-more/id6787819824",
          width: 2752,
          height: 2064,
        },
      ],
    },
  },
};
