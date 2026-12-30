import { conductorPerformance } from "../conductor-performance";
import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const conductor: OriginalGuide = {
  slug: "conductor",
  performance: conductorPerformance,
  name: "Conductor",
  icon: "/store-preview/brands/conductor.png",
  window: {
    src: "/store-preview/guides/conductor/conductor-0.107.2-matrix1228-window.png",
    width: 1920,
    height: 960,
    alt: "Conductor chat showing changes to arithmetic functions in calc.py",
  },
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
    {
      name: "OpenCode",
      href: "/apps/reviews/opencode/",
      fit: "for switching between local and hosted models in one coding agent",
    },
    {
      name: "Paradev",
      href: "https://paradev.com/",
      fit: "for another open-source app that runs coding agents in parallel",
    },
    {
      name: "cmux",
      href: "https://cmux.com/",
      fit: "for running agents in a Mac terminal with vertical tabs",
    },
    {
      name: "Claude Squad",
      href: "https://smtg-ai.github.io/claude-squad/",
      fit: "for managing several agents without leaving the terminal",
    },
  ],
  guideLink: "See Conductor alternatives",
  studies: [],
};
