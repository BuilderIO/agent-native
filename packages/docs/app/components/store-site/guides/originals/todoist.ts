import { todoistPerformance } from "../todoist-performance";
import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const todoist: OriginalGuide = {
  slug: "todoist",
  performance: todoistPerformance,
  name: "Todoist",
  icon: "/store-preview/brands/todoist.png",
  window: {
    src: "/store-preview/guides/todoist/todoist-picture.png",
    width: 2200,
    height: 1400,
    alt: "Todoist showing garden party tasks with priorities and due dates",
  },
  plans:
    "Todoist is free with five personal and five team projects. Pro costs $5 a month paid yearly, or $7 month to month. Business costs $8 a person each month paid yearly, or $10 month to month. Tax is extra. Every plan holds 300 open tasks in a project. Checked December 2026.",
  slides: [],
  interfaceLink: {
    text: "See Todoist on its site",
    href: "https://www.todoist.com/",
  },
  choices: [
    {
      name: "Microsoft To Do",
      href: "https://apps.apple.com/us/app/microsoft-to-do/id1274495053",
      fit: "for free, simple lists and reminders; it isn’t open source",
    },
    {
      name: "TickTick",
      href: "https://ticktick.com/about/upgrade",
      fit: "for tasks and calendar views, free up to 9 lists with 99 tasks each; it isn’t open source",
    },
  ],
  guideLink: "See Todoist alternatives",
  studies: [],
};
