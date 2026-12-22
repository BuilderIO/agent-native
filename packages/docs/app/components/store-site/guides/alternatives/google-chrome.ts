import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const googleChromeAlternatives: AlternativesGuide = {
  slug: "google-chrome",
  lead: "Chrome works with nearly everything, and that’s hard to walk away from. It also comes from an advertising company, and it no longer runs the original uBlock Origin. Could you leave without breaking your day?",
  overview:
    "Brave keeps the engine and extensions you’re used to and blocks ads from the first page. Zen starts again with a calmer layout built on Firefox. **The hard part of leaving isn’t the websites. It’s everything tied to your Google Account.**",
  original: {
    intro:
      "The browser most sites are built for, tied closely to your Google Account.",
    good: "**Sites and web apps rarely give you trouble**, and passwords, bookmarks and open tabs follow your Google Account to any phone or computer. Developers often praise its tools. In 2026 it gained vertical tabs and a split view.",
    bad: "**The original uBlock Origin no longer runs in it.** Chrome removes only the most intrusive ads by itself, so for the rest you need a newer, more limited kind of blocker.",
    slides: [
      {
        src: "/store-preview/guides/google-chrome/chrome-gallery.webp",
        alt: "Google Chrome, NASA’s Earth Observatory with a group of related tabs",
        caption:
          "Google Chrome, NASA’s Earth Observatory with a group of related tabs",
      },
      {
        src: "/store-preview/guides/google-chrome/chrome-vertical.webp",
        alt: "Google Chrome with its tabs down the side",
        caption: "Google Chrome with its tabs down the side",
      },
      {
        src: "/store-preview/guides/google-chrome/chrome-split.webp",
        alt: "Google Chrome, two pages side by side",
        caption: "Google Chrome, two pages side by side",
      },
      {
        src: "/store-preview/guides/google-chrome/chrome-privacy.webp",
        alt: "Google Chrome, the controls for one site",
        caption: "Google Chrome, the controls for one site",
      },
    ],
  },
  apps: {
    brave: {
      intro:
        "An open source browser on the same engine as Chrome, with ad and tracker blocking built in.",
      good: "**You can switch in minutes and keep most of your extensions.** It installs them from the same Chrome Web Store, imports your bookmarks and blocks ads and trackers on every page. On some sites that means far fewer outside connections. National Geographic’s home page contacted 10 other web addresses in Brave and at least 35 in Chrome, though on CNN and The Guardian the number was the same. It also supplies its own copy of uBlock Origin, for people who want finer control.",
      bad: "**Your Google Account doesn’t come with you.** Brave has its own sync, so your phone needs Brave too. A new tab also comes with sponsored ads and a VPN offer, and there’s a crypto wallet built in. Some people switch these off. Blocking can trip up a checkout or bring more “are you human” checks.",
      slides: [
        {
          src: "/store-preview/guides/google-chrome/brave-gallery.webp",
          alt: "Brave, the same page and tab group",
          caption: "Brave, the same page and tab group",
        },
        {
          src: "/store-preview/guides/google-chrome/brave-vertical.webp",
          alt: "Brave with its tabs down the side",
          caption: "Brave with its tabs down the side",
        },
        {
          src: "/store-preview/guides/google-chrome/brave-split.webp",
          alt: "Brave, two pages side by side",
          caption: "Brave, two pages side by side",
        },
        {
          src: "/store-preview/guides/google-chrome/brave-privacy.webp",
          alt: "Brave, what Shields blocked on this site",
          caption: "Brave, what Shields blocked on this site",
        },
      ],
    },
    zen: {
      intro:
        "An open source browser built on Firefox, with your tabs down the side and a separate workspace for each project.",
      good: "**It’s the calmest place to keep a lot of tabs.** Each project gets its own workspace, up to four pages can share the window, and a link can open as a quick preview. The original uBlock Origin still works, because Zen uses Firefox add-ons.",
      bad: "**Netflix, Prime Video and similar services don’t play on Mac or Windows in the current release.** A fix has reached Zen’s preview version. There’s no phone app, Chrome extensions don’t work, and tabs can’t go back to the top of the window.",
      slides: [
        {
          src: "/store-preview/guides/arc/zen-gallery.webp",
          alt: "Zen, the same page in a workspace",
          caption: "Zen, the same page in a workspace",
        },
        {
          src: "/store-preview/guides/arc/zen-workspaces.webp",
          alt: "Zen, a second workspace for another project",
          caption: "Zen, a second workspace for another project",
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
  },
};
