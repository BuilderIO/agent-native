import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const conductorAlternatives: AlternativesGuide = {
  slug: "conductor",
  lead: "Conductor lets you run several coding agents at once on a Mac, each with its own copy of your project. T3 Code does the same on Mac, Windows and Linux, and its code is open. The apps are free, though Conductor’s cloud service needs a Pro plan. Choose by the computers you use and where you want the work to run.",
  overview:
    "Both keep your agents in a list on the left. **Conductor treats them like a small team**, with a workspace for each job. **T3 Code treats them like an inbox**: the conversations that need you come back to the top, and you can answer from your phone.",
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
        "**You can start a second job without breaking the first.** Each one works in its own copy of the project. Your .env files come along, and each gets ten ports, so two versions of your app can run at once.",
        "**It tells you what’s left before you merge.** Failing tests, unanswered comments and your own to-dos are collected in one Checks tab.",
        "**You can close things without losing them.** Archive a finished workspace, and it can come back later with its chats.",
      ],
      bad: [
        "**Its owner has already changed its mind once.** When it joined Meta in November 2026, Conductor said its cloud service would close, then took that back. Nobody outside can see or continue the code.",
        "**Agents can reach your whole Mac.** They run with the same access you have, not only inside the project. Conductor suggests a separate machine if that worries you.",
        "**Bugs drove at least one fan away.** An early user stopped when their laptop needed two restarts a day, and says a later version got stuck when they tried again.",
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
          text: "Conductor began to feel stale, pricey, and understandably but annoying for me moving toward enterprise.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=50376205",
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
      review: {
        intro:
          "T3 Code treats your agents like an inbox. Start a few conversations, get on with something else, and the ones that need you come back to the top. You can answer from your desk or your phone, but the work itself always happens on a computer you keep running.",
        good: [
          "**The list stays short.** Snooze a conversation and it comes back at the time you pick. Finished ones fold away under Settled.",
          "**You aren’t tied to one AI company.** Move a conversation from Claude to Codex halfway through and it takes the history along. Long ones are shortened and attachments don’t follow, so repeat anything that matters.",
          "**Your phone is a real way in.** Read, reply and start new work from an iPhone, an Android phone or a browser.",
        ],
        bad: [
          "**It needs a computer that’s awake.** Close the last window and the desktop app stops its server too, unless you’ve set up the background service.",
          "**Agents start with no brakes.** The usual setting lets them run commands and change files without asking. Pick a stricter one in settings before your first real project.",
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
            a: "Yes, if the computer doing the work stays on and awake. Sign in to T3 Connect on both and they find each other. It’s free for three computers, and your phone doesn’t count as one.",
            sources: [
              [
                "T3 Code on remote access",
                "https://github.com/pingdotgg/t3code/blob/main/docs/user/remote-access.md",
              ],
            ],
          },
          {
            q: "Does T3 Code clean up old copies of your project?",
            a: "Yes, once you turn it on. Look for Cleanup in the Worktrees settings, where you can also delete old copies right away. It’s worth doing, because each task can leave a full copy behind.",
            sources: [
              [
                "T3 Code’s FAQ",
                "https://github.com/pingdotgg/t3code/blob/main/docs/user/faq.md",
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
