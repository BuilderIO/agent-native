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
  studies: [],
};
