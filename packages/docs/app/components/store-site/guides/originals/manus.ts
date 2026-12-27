import { manusPerformance } from "../manus-performance";
import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const manus: OriginalGuide = {
  performance: manusPerformance,
  slug: "manus",
  name: "Manus",
  icon: "/store-preview/brands/manus.png",
  slides: [
    {
      src: "/store-preview/guides/manus/manus-result.webp",
      alt: "Manus with a list of finished files on the left and a video of two people in a garden on the right",
      source: "https://manus.im/docs/features/video-editor",
      width: 2048,
      height: 1555,
    },
    {
      src: "/store-preview/guides/manus/manus-models.webp",
      alt: "The Manus model menu with four choices, beside a list of outside model providers you can connect",
      source: "https://manus.im/blog/introducing-manus-flex",
      width: 2060,
      height: 1240,
    },
    {
      src: "/store-preview/guides/manus/manus-schedule.webp",
      alt: "Manus automation screen with choices for a schedule, a triggered task and an advanced automation",
      source: "https://manus.im/docs/automations",
      width: 2978,
      height: 1638,
    },
  ],
  plans:
    "Manus is free with 300 credits a day, up to 1,500 a month, for the lightest model. Pro starts at $20 a month for 4,000 credits, with 17% off for paying yearly. Checked December 2026.",
  choices: [],
  guideLink: "See Manus alternatives",
  studies: [
    {
      kind: "images",
      id: "openclaw-skills",
      heading: "Can you reuse instructions from a Manus skill?",
      body: "Both makers document the SKILL.md format, so **plain instructions can carry over to OpenClaw.** Any step that calls a tool only Manus provides has to be rewritten.",
      images: [
        {
          label: "Manus",
          src: "/store-preview/guides/manus/manus-skills.webp",
          alt: "Manus Skills page with a menu offering Build with Manus, Upload a skill, Add from official and Import from GitHub",
          width: 1440,
          height: 1040,
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "How OpenClaw skills work",
          href: "https://docs.openclaw.ai/tools/skills",
        },
        ", ",
        {
          text: "Manus lets you build a skill by describing it, or upload one",
          href: "https://manus.im/docs/features/skills",
        },
        ".",
      ],
    },
  ],
};
