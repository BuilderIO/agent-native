import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const todoist: OriginalGuide = {
  slug: "todoist",
  name: "Todoist",
  icon: "/store-preview/brands/todoist.png",
  plans:
    "Todoist is free with five personal and five team projects. Pro costs $5 a month paid yearly, or $7 month to month. Business costs $8 a person each month paid yearly, or $10 month to month. Tax is extra. Every plan holds 300 open tasks in a project. Checked December 2026.",
  slides: [],
  interfaceLink: {
    text: "See Todoist on its site",
    href: "https://www.todoist.com/",
  },
  choices: [],
  guideLink: "See Todoist alternatives",
  studies: [
    {
      kind: "images",
      id: "vikunja-repeating-in-vikunja",
      heading: "What date does a repeating task start on?",
      body: "Vikunja recognized “every 2 weeks” but also set the first due date to today without being asked. **Check the first date before you rely on the repeat.** Its guide says rules such as the third Friday of each month aren’t supported yet.",
      images: [
        {
          label: "Vikunja, a task we typed with “every 2 weeks”",
          src: "/store-preview/guides/vikunja/typed-vikunja.webp",
          alt: "Vikunja task “Call the framer” with a Prints label, High priority, a repeat every two weeks and a due date today",
        },
      ],
      credit: [
        {
          text: "Dates and reminders",
          href: "https://vikunja.io/help/dates-and-reminders",
        },
        {
          text: "Typing dates",
          href: "https://vikunja.io/help/quick-add-magic",
        },
        {
          text: "Todoist’s reminders",
          href: "https://www.todoist.com/help/articles/introduction-to-reminders-9PezfU",
        },
      ],
    },
  ],
};
