import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const zen: AppGuide = {
  id: "zen",
  name: "Zen",
  path: "/apps/reviews/zen/",
  title: "Zen review 2027: Is it the new Arc?",
  description:
    "Zen suits Arc users who want their spaces and pinned tabs back. Choose another browser if you watch Netflix on a Mac or Windows PC, or need a phone app.",
  intro:
    "Arc taught people that a browser could be tidy. Its Mac and Windows apps stopped working on December 22, 2026. Zen picks up the same ideas on a very different foundation, Firefox. If you watch Netflix in your browser, read on first.",
  edition: "Tested December 2026 · Zen 1.27 · Mac",
  choice: "A free, open-source browser that works like Arc",
  reason:
    "Zen comes closest to the way Arc organized tabs, and it can import your Arc spaces.",
  window: {
    src: "/store-preview/guides/arc/zen-gallery.webp",
    width: 2560,
    height: 1600,
    alt: "Zen, NASA’s Earth Observatory in its own space, with a folder of pinned pages",
  },
  slides: [
    {
      src: "/store-preview/guides/arc/zen-gallery.webp",
      alt: "Zen, NASA’s Earth Observatory in its own space, with a folder of pinned pages",
      caption:
        "Zen, NASA’s Earth Observatory in its own space, with a folder of pinned pages",
    },
    {
      src: "/store-preview/guides/arc/zen-compact.webp",
      alt: "Zen in compact mode, with nothing but the page",
      caption: "Zen in compact mode, with nothing but the page",
    },
    {
      src: "/store-preview/guides/arc/zen-workspaces.webp",
      alt: "Zen, the Park trip space with its own tabs",
      caption: "Zen, the Park trip space with its own tabs",
    },
    {
      src: "/store-preview/guides/arc/zen-split.webp",
      alt: "Zen, two river deltas side by side",
      caption: "Zen, two river deltas side by side",
    },
    {
      src: "/store-preview/guides/arc/zen-split4.webp",
      alt: "Zen, four images in one window",
      caption: "Zen, four images in one window",
    },
    {
      src: "/store-preview/guides/arc/zen-glance.webp",
      alt: "Zen, a photograph opened in Glance over the page it came from",
      caption: "Zen, a photograph opened in Glance over the page it came from",
    },
  ],
  headline: "What’s it like to look at all day?",
  body: "**Zen gets out of the way.** Everything lives in one narrow sidebar: the address bar, your pinned pages, today’s tabs and a row of small icons for your spaces. Turn on compact mode and even that slides away until you move the pointer to the edge.",
  result:
    "What feels familiar: if you used Arc, almost all of it. If you used Firefox, the menus, settings and add-ons underneath.",
  snag: "There’s no row of tabs along the top, and no setting to bring it back.",
  comparison: "Features",
  tradeoff:
    "Zen covers spaces, folders, split view and link previews. It doesn’t run Chrome extensions, has no phone app and can’t play Netflix on Mac or Windows in the current release.",
  compatibility: {
    heading: "Bringing your things from Arc or Chrome",
    body: "By Zen’s release notes and source, spaces, pinned tabs and folders come over from Arc while it’s still installed. Tabs you hadn’t pinned stay behind, so export Arc’s list of links too. If you kept separate Arc profiles, choose “All profiles”. Bookmarks come over from Chrome. Extensions don’t, so look for a Firefox version of each one.",
    evidence: {
      label: "Zen’s release notes",
      href: "https://zen-browser.app/release-notes/",
    },
  },
  takeaway:
    "Switch if you came from Arc, or if you juggle several projects and accounts at a computer. **It’s the most natural home for a tidy mind with too many tabs.**\n\nWait if you stream shows in your browser, or rely on a Chrome extension with no Firefox version.\n\nLook elsewhere if you want one browser on your computer and your phone. Zen syncs with Firefox on a phone, but it doesn’t have an app of its own.",
  feedback:
    "Zen’s grades cover features, user reports and development. Speed isn’t graded yet, so there’s no overall grade.",
  original: "arc",
  studies: {},
  method: [
    [
      "Last updated December 2026. Zen 1.27 on a Mac with new, empty profiles. We made spaces and folders, split two and four pages, opened a page in Glance, installed uBlock Origin and checked that a sign-in in one space stayed out of the other. We couldn’t import from Arc, because it had already closed. That answer comes from Zen’s release notes and source. Zen’s video answer is for Mac and Windows. The pages in the pictures are from NASA and the National Park Service.",
    ],
  ],
  stories: [
    {
      kind: "story",
      id: "can-it-keep-work-and-home-apart",
      heading: "Can it keep work and home apart?",
      blocks: [
        {
          images: [
            {
              label: "Zen",
              detail: "the Earth from Above space",
              src: "/store-preview/guides/arc/zen-gallery.webp",
              alt: "Zen, the Earth from Above space",
              width: 2560,
              height: 1600,
            },
            {
              label: "Zen",
              detail: "the Park trip space with its own tabs",
              src: "/store-preview/guides/arc/zen-workspaces.webp",
              alt: "Zen, the Park trip space with its own tabs",
              width: 2560,
              height: 1600,
            },
          ],
        },
        {
          text: [
            "Yes. Each space holds its own tabs, pins and folders, and you move between them from the bottom of the sidebar. A space can also have its own sign-ins, so you can be logged in to a site for work in one and logged out of it in the next.",
          ],
        },
        {
          text: [
            "What works well: **Work and home accounts can sit in one window without getting mixed up.**",
          ],
        },
        {
          text: [
            "What doesn’t: Separate sign-ins aren’t on by default. You choose a container for each space.",
          ],
        },
      ],
      credit: ["Pages: NASA and the National Park Service"],
    },
    {
      kind: "story",
      id: "can-i-see-two-pages-at-once",
      heading: "Can I see two pages at once?",
      blocks: [
        {
          images: [
            {
              label: "Zen",
              detail: "two river deltas side by side",
              src: "/store-preview/guides/arc/zen-split.webp",
              alt: "Zen, two river deltas side by side",
              width: 2560,
              height: 1600,
            },
            {
              label: "Zen",
              detail: "four images in one window",
              src: "/store-preview/guides/arc/zen-split4.webp",
              alt: "Zen, four images in one window",
              width: 2560,
              height: 1600,
            },
          ],
        },
        {
          text: [
            "Yes, or up to four. Each keeps its own back button and address, and the group stays together as one item in the sidebar.",
          ],
        },
        {
          text: [
            "What works well: **Comparing two images, two drafts or two prices no longer means arranging windows.**",
          ],
        },
        {
          text: ["What doesn’t: Four pages are cramped on a laptop."],
        },
      ],
      credit: ["Pages: NASA and the National Park Service"],
    },
    {
      kind: "story",
      id: "can-i-peek-at-a-link-without-leaving-the-page",
      heading: "Can I peek at a link without leaving the page?",
      blocks: [
        {
          images: [
            {
              label: "Zen",
              detail:
                "a photograph opened in Glance over the page it came from",
              src: "/store-preview/guides/arc/zen-glance.webp",
              alt: "Zen, a photograph opened in Glance over the page it came from",
              width: 2560,
              height: 1600,
            },
          ],
        },
        {
          text: [
            "Yes. Glance opens a link in a panel over the page you’re reading. Close it and you’re back where you were.",
          ],
        },
        {
          text: [
            "What works well: **It stops one article from becoming twelve tabs.**",
          ],
        },
        {
          text: [
            "What doesn’t: From an ordinary tab you need a shortcut: hold Shift and click. From a pinned tab, links to other sites open this way by themselves.",
          ],
        },
      ],
      credit: ["Pages: NASA and the National Park Service"],
    },
    {
      kind: "story",
      id: "can-it-play-netflix",
      heading: "Can it play Netflix?",
      blocks: [
        {
          text: [
            "Not on most computers yet. **Netflix, Prime Video and similar services don’t play on Mac or Windows in the current release.** A fix is already in Zen’s preview version. Until it arrives, keep a second browser for those. Ordinary video isn’t affected.",
          ],
        },
      ],
    },
  ],
  questions: [
    [
      "Coming from Chrome instead?",
      "The original uBlock Origin installs and runs in Zen, which Chrome no longer allows. Check that your other extensions have a Firefox version before you move.",
      "Best Google Chrome alternatives",
      "/apps/alternatives/google-chrome/",
    ],
    [
      "Is Zen safe to use?",
      "It’s built on Firefox and takes in its security updates. It’s made by a very small team, so keep it up to date and don’t skip releases.",
      "Zen’s release notes",
      "https://zen-browser.app/release-notes/",
    ],
    [
      "Can I use my Chrome extensions?",
      "No. Zen uses Firefox add-ons. Many popular extensions offer both.",
      "Zen’s FAQ",
      "https://docs.zen-browser.app/faq",
    ],
    [
      "Does it sync?",
      "Yes, with a free Mozilla account. Bookmarks, passwords and history follow you to other computers and to Firefox on your phone. Spaces and folders can sync between computers too, once you turn that on in Settings.",
      "Zen’s FAQ",
      "https://docs.zen-browser.app/faq",
    ],
  ],
  reports: [
    {
      name: "Zen",
      love: "**The way it organizes a day.**",
      miss: "**Polish and speed.** Some see it use a lot of memory. The data-loss report is one person’s account, and the same post describes a falling-out with Zen’s author. Still, turn on sync and keep a backup.",
      quotes: [
        {
          text: "It was almost feature complete for what I needed and haven’t looked back",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50755100",
        },
        {
          text: "my favorite browser experience by far",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=49515282",
        },
        {
          text: "notorious for losing user data",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=49949314",
        },
      ],
    },
    {
      name: "Arc",
      love: "**The way it thought about tabs.**",
      miss: "**A say in when tabs disappear.**",
      quotes: [
        {
          text: "It was a revelation when I first discovered it",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50202097",
        },
        {
          text: "missed it's tab management features so much",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=40213834",
        },
        {
          text: "I have too many long running projects",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=38147071",
        },
      ],
    },
  ],
  verdict: {
    intro:
      "Zen puts your address bar, pinned pages and tabs in one slim sidebar and gives the page the rest of the window. It will feel familiar if you used Arc, and it helps if you juggle several projects. In return you give up Chrome extensions, a phone app and, for now, Netflix and similar services on Mac and Windows.",
    good: [
      "**Every project can have its own space.** Tabs, pins and folders stay with the project, and you switch from the bottom of the sidebar. A space can have its own sign-ins too, so work and personal accounts don’t mix. That part isn’t automatic: you give each space a container, which is a separate set of sign-ins.",
      "**You can peek at a link and keep your place.** Glance opens it in a panel over what you’re reading. In an ordinary tab, hold Shift and click. In a pinned tab, links to other sites do it without the shortcut.",
      "**You can compare pages in one window.** Put up to four next to each other, each with its own address and back button. The sidebar treats them as one item. Four is a squeeze on a laptop.",
      "**The full uBlock Origin runs here.** We installed it and it worked, which Chrome no longer allows. Zen takes Firefox add-ons, so that’s where the rest of your extensions come from too.",
      "**Your Arc spaces can move in.** Zen’s release notes and code say it brings over spaces, folders and pinned tabs while Arc is still on your computer. We couldn’t test that, because we didn’t have Arc installed when it closed. Unpinned tabs stay behind, so open Arc and export its list of links as well.",
    ],
    bad: [
      "**You’ll need a second browser for streaming.** Zen says Netflix, Disney+, Prime Video and Spotify’s web player don’t work in the current release on Mac or Windows. A fix is in its preview version. Ordinary video isn’t affected.",
      "**Chrome extensions don’t work.** Look for a Firefox version of each one you rely on before you move. Many have one, but not all.",
      "**It lives on your computer only.** No phone app is planned. You can use Firefox on your phone and share bookmarks, passwords and history through a free Mozilla account.",
      "**Some people run into rough edges.** They complain that it uses a lot of memory and that some sites look wrong, since some are built with Chrome in mind. Recent updates fixed several memory leaks. A small team makes Zen and takes in Firefox’s security fixes, so don’t skip its updates.",
    ],
  },
};
