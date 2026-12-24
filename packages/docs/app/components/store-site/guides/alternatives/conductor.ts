import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const conductorAlternatives: AlternativesGuide = {
  slug: "conductor",
  lead: "**Conductor** gives each coding task a separate copy of your project. In **T3 Code**, choose New worktree to do the same on Mac, Windows or Linux. Conductor’s Overall grade went from an A to a B because working with your laptop closed needs its paid Cloud plan.",
  overview:
    "**Conductor lists workspaces. T3 Code lists conversations.** Conductor puts the pull request beside the chat so you can see what’s left before you merge. T3 Code brings a conversation back to the top when an agent needs an answer.",
  original: {
    intro:
      "Conductor is a Mac app for running a team of coding agents, from first request to merged pull request.",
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
    review: {
      intro:
        "Conductor turns coding with AI into something like running a small team. You give each job its own workspace, named after a city, and check in on them from a list down the side. When one looks right, you review the changes and merge without leaving the window.",
      good: [
        "**You can run two versions of your app at once.** Conductor’s docs say each local workspace gets its own copy of the project and ten ports for running servers.",
        "**It tells you what’s left before you merge.** Failing tests, unanswered comments and your own to-dos are collected in one Checks tab.",
        "**You can close things without losing them.** Archive a finished workspace, and it can come back later with its chats.",
      ],
      bad: [
        "**Cloud work costs extra.** Conductor’s cloud workspaces require a paid plan and only take projects hosted on GitHub. On your Mac, you can use other Git hosts too.",
        "**A separate copy doesn’t limit what an agent can reach.** Conductor says local agents have the same access to files on your Mac that you do.",
        "**Crashes can get in the way.** One user reported that Conductor kept crashing at startup. Another stopped using it after having to restart their laptop twice a day.",
      ],
      quotes: [
        {
          kind: "good",
          text: "Worktrees took way too much setup and hand-holding for me, but https://conductor.build made it easy!",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=46492661",
        },
        {
          kind: "good",
          text: "They basically took 90% of the friction out of working with and using worktrees.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=50370861",
        },
        {
          kind: "bad",
          text: "I really didn't like the extra stuff conductor added to the UX (the text rendering always drove me nuts).",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=48239761",
        },
        {
          kind: "bad",
          text: "I find myself switching panes between conductor or codex and zed because of code navigation.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=47627210",
        },
      ],
      link: ["Visit Conductor", "https://www.conductor.build/"],
      questions: [
        {
          q: "Do you pay for Claude again inside Conductor?",
          a: "No. It uses the sign-in already on your Mac, so your Claude Pro or Max plan carries over. If you signed in to Claude Code with an API key, it uses that instead, and you pay for each use.",
          sources: [
            ["Conductor’s FAQ", "https://www.conductor.build/docs/faq"],
          ],
        },
        {
          q: "Does Conductor copy your .env file into each workspace?",
          a: "Yes, on your Mac, if Git ignores it. Add any other private files under “Files to copy” in the project’s settings. If you write your own list, put .env* on it too, because your list replaces the usual one.",
          sources: [
            [
              "Conductor on files to copy",
              "https://www.conductor.build/docs/reference/files-to-copy",
            ],
          ],
        },
        {
          q: "Can Conductor read your chats?",
          a: "It depends on where the work runs. Chats from work on your Mac stay on your Mac and go straight to the AI company you use. Chats from cloud work are kept on Conductor’s servers. Either way, it collects usage data and crash logs.",
          sources: [
            [
              "Conductor on privacy",
              "https://www.conductor.build/docs/reference/privacy",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    t3: {
      intro:
        "T3 Code is an open-source app that puts the coding agents on your computer into one window, and lets you carry on from your phone.",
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
            "The work runs on the computer. Here the phone shows a request for permission to run a command.",
          source: "https://github.com/pingdotgg/t3code",
          width: 2000,
          height: 1367,
        },
        {
          src: "/store-preview/guides/conductor/t3-tablet.webp",
          alt: "T3 Code on an iPad with conversations from several projects on the left and a task summary on the right",
          caption:
            "T3 Code’s iPad app puts chats from several projects next to the one you’re reading.",
          source:
            "https://apps.apple.com/us/app/t3-code-remote-claude-more/id6787819824",
          width: 2752,
          height: 2064,
        },
      ],
      review: {
        intro:
          "T3 Code treats your agents like an inbox. Start a few conversations, get on with something else, and the ones that need you come back to the top. You can answer from your desk or your phone, but the work itself always happens on a computer you keep running.",
        good: [
          "**You can put a task aside without stopping it.** T3 Code’s guide says a snoozed conversation keeps running and comes back early if the agent needs an answer.",
          "**You can change agents mid-chat.** Both apps let another agent take over. T3 Code’s docs say long conversations get shortened and attachments stay behind, so resend any files the next agent needs.",
          "**You can answer from an Android phone.** T3 Code lists apps for both iPhone and Android. Conductor’s phone app is for iPhone.",
        ],
        bad: [
          "**It needs a computer that’s awake.** Close the last window and the desktop app stops its server too, unless you’ve set up the background service.",
          "**New tasks can change the same files.** T3 Code starts in your current copy of the project. Choose New worktree for a separate copy and Supervised to have the agent ask before editing.",
          "**It’s still a beta, and it can feel like one.** One person gave up after a short try because of bugs. Another who switched misses how neatly Conductor cleans up old copies of a project.",
        ],
        quotes: [
          {
            kind: "good",
            text: "I love T3 code. Works like inbox zero, hiding running threads until Claude needs input or is done.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50495888",
          },
          {
            kind: "good",
            text: "T3 Code here, I've been a hardcore user of Conductor for a while but T3 is excellent.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50370254",
          },
          {
            kind: "bad",
            text: "I tried a T3 code for a hot second, but found it too buggy and missing features I missed from Claude Code Desktop.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50385453",
          },
          {
            kind: "bad",
            text: "I've taken up T3Code but I genuinely miss some of the out-of-the-box features of Conductor.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50477897",
          },
        ],
        questions: [
          {
            q: "Can you use T3 Code from your phone when you’re out?",
            a: "Yes. On your computer, turn on T3 Connect under Sharing & access. Sign in with the same account on your phone and leave the computer awake. The free plan covers three computers, and your phone doesn’t count toward that limit.",
            sources: [
              [
                "T3 Code on remote access",
                "https://github.com/pingdotgg/t3code/blob/v0.1.17/docs/user/remote-access.md",
              ],
            ],
          },
          {
            q: "Does T3 Code clean up old copies of your project?",
            a: "Yes, once you turn it on. Under Worktrees, open Cleanup and choose when to remove copies. If you keep files that Git ignores, such as .env, choose Any local files to protect them too.",
            sources: [
              [
                "T3 Code’s cleanup settings",
                "https://github.com/pingdotgg/t3code/blob/v0.1.17/docs/user/project-settings.md#storage-cleanup",
              ],
            ],
          },
          {
            q: "Can you turn off T3 Code’s usage reports?",
            a: "Yes. On a Mac or Linux, add export DO_NOT_TRACK=1 to your shell profile. On Windows, add DO_NOT_TRACK=1 to your environment variables. Then restart the app. The reports cover things like which model you used, not your prompts or files.",
            sources: [
              [
                "T3 Code on usage data",
                "https://github.com/pingdotgg/t3code/blob/v0.1.17/docs/user/telemetry.md",
              ],
            ],
          },
        ],
      },
    },
  },
};
