import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const conductor: OriginalGuide = {
  slug: "conductor",
  name: "Conductor",
  icon: "/store-preview/brands/conductor.png",
  slides: [
    {
      src: "/store-preview/guides/conductor/conductor-workspace.webp",
      alt: "Conductor window with a list of workspaces, a finished request in the chat and a green Ready to merge bar",
      source: "https://www.conductor.build/",
      width: 2798,
      height: 1344,
    },
    {
      src: "/store-preview/guides/conductor/conductor-artifact.webp",
      alt: "A checkout design open in Conductor with a comment on one step and a panel for publishing a link",
      source: "https://www.conductor.build/changelog",
      width: 2880,
      height: 1440,
    },
  ],
  plans:
    "Conductor is free on your Mac, using your own plans or keys for each agent. Conductor Cloud needs a paid plan, and its public pages don’t show the price. Checked December 2026.",
  choices: [
    [
      "Paradev",
      "https://paradev.com/",
      "for another open-source app that runs coding agents in parallel",
    ],
    [
      "cmux",
      "https://cmux.com/",
      "for running agents in a Mac terminal with vertical tabs",
    ],
    [
      "Claude Squad",
      "https://smtg-ai.github.io/claude-squad/",
      "for managing several agents without leaving the terminal",
    ],
  ],
  guideLink: "See Conductor alternatives",
  studies: [
    {
      kind: "images",
      id: "t3-copies",
      heading: "Will two agents edit the same files?",
      body: "Conductor gives each task a separate copy of the project automatically. T3 Code starts in your current checkout. **Choose New worktree before starting a second task** to give it a separate copy. Finished copies stay on disk unless you enable cleanup.",
      images: [
        {
          label: "T3 Code",
          src: "/store-preview/guides/t3-review/t3-task-setup.webp",
          alt: "T3 Code’s message box, with Current checkout on the left below it, and the branch and Full access on the right",
          width: 1600,
          height: 640,
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "Worktrees in T3 Code",
          href: "https://github.com/pingdotgg/t3code/blob/v0.1.17/docs/user/thread-sidebar.md",
        },
        ", ",
        {
          text: "Cleanup in T3 Code",
          href: "https://github.com/pingdotgg/t3code/blob/v0.1.17/docs/user/project-settings.md#storage-cleanup",
        },
        ", ",
        {
          text: "Worktrees in Conductor",
          href: "https://www.conductor.build/docs/concepts/git-worktrees",
        },
        ".",
      ],
    },
  ],
};
