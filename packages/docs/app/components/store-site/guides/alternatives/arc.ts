import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const arcAlternatives: AlternativesGuide = {
  slug: "arc",
  lead: "Arc is gone. You can’t sign in, and it no longer opens websites. If your spaces, pinned tabs and folders are still inside it, where can they go?",
  overview:
    "Zen comes closest to the way Arc worked, and it can bring your spaces across. Brave gives up more of that feel but keeps your Chrome extensions. **Whatever you choose, don’t delete Arc yet. You need it there to move your tabs.**",
  original: {
    intro:
      "The browser that put your tabs down the side and sorted them into spaces. **Its Mac and Windows apps stopped working on December 22, 2026.**",
    good: "**It made a tab something you keep or let go.** Pinned tabs stayed, the rest cleared themselves away, and each part of your life had its own space.",
    bad: "**It needed an account, and its maker moved on.** Active development stopped long before the end. A few people never got past the sign-up screen.",
    slides: [
      {
        src: "/store-preview/guides/arc/arc-library.webp",
        alt: "Arc, its Library panel, with Easels, Spaces and Boosts",
        caption:
          "Arc, its Library panel, with Easels, Spaces and Boosts. Picture by The Browser Company",
        source: "https://arc.net/",
        width: 2568,
        height: 1824,
      },
    ],
  },
  apps: {
    zen: {
      intro:
        "An open source browser built on Firefox, with a sidebar, spaces and link previews that Arc users will recognize.",
      good: "**Your old habits mostly still work.** Zen imports your spaces, pinned tabs, folders and the names you gave them. It keeps separate sign-ins for work and home, previews a link without leaving the page, and sends chosen sites to the right space.",
      bad: "**Your Chrome extensions stay behind**, because Zen uses Firefox add-ons. Netflix, Prime Video and similar services don’t play on Mac or Windows in the current release, though a fix has reached the preview version. There’s no phone app.",
      slides: [
        {
          src: "/store-preview/guides/arc/zen-gallery.webp",
          alt: "Zen, NASA’s Earth Observatory in one space",
          caption: "Zen, NASA’s Earth Observatory in one space",
        },
        {
          src: "/store-preview/guides/arc/zen-workspaces.webp",
          alt: "Zen, a second space for another project",
          caption: "Zen, a second space for another project",
        },
        {
          src: "/store-preview/guides/arc/zen-split.webp",
          alt: "Zen, two pages side by side",
          caption: "Zen, two pages side by side",
        },
        {
          src: "/store-preview/guides/arc/zen-glance.webp",
          alt: "Zen, a link opened in Glance over the current page",
          caption: "Zen, a link opened in Glance over the current page",
        },
      ],
    },
    brave: {
      intro:
        "An open source browser on the same engine as Arc and Chrome, with ad blocking built in.",
      good: "**Your extensions come with you, and sites behave the way they did in Arc.** Tabs can go down the side, two pages can share the window, and streaming works after you allow it once. It’s on your phone too.",
      bad: "**There are no spaces.** Named tab groups and separate profile windows cover part of the job. You may also want to hide extras such as a crypto wallet and rewards.",
      slides: [
        {
          src: "/store-preview/guides/google-chrome/brave-vertical.webp",
          alt: "Brave with its tabs down the side and in a named group",
          caption: "Brave with its tabs down the side and in a named group",
        },
        {
          src: "/store-preview/guides/google-chrome/brave-split.webp",
          alt: "Brave, two pages side by side",
          caption: "Brave, two pages side by side",
        },
        {
          src: "/store-preview/guides/google-chrome/brave-gallery.webp",
          alt: "Brave with its tabs along the top",
          caption: "Brave with its tabs along the top",
        },
        {
          src: "/store-preview/guides/google-chrome/brave-privacy.webp",
          alt: "Brave, what Shields blocked on this site",
          caption: "Brave, what Shields blocked on this site",
        },
      ],
    },
  },
};
