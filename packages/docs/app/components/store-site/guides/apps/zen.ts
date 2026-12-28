import { browserPerformance } from "../browser-performance";
import { clipSlide, zenScroll, zenSplitView } from "../clips";
import type { AppGuide } from "../types";
import { creditParts, works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const zen: AppGuide = {
  id: "zen",
  name: "Zen",
  path: "/apps/reviews/zen/",
  title: "Zen review 2027: Is it the new Arc?",
  description:
    "Zen groups tabs in spaces like Arc. Zen says its importer skips unpinned tabs.",
  intro:
    "Zen is a free browser built on Firefox that organizes tabs into spaces by project. **Can your Arc setup, tabs, pins and sign-ins, come with you?**",
  performance: browserPerformance.summary,
  edition:
    "December 2026 · Zen 1.27.1b for Mac · Based on documentation, plus our speed test",
  choice: "A free Arc browser alternative with vertical tabs",
  reason:
    "Zen puts each project’s tabs in its own space and, Zen says, lets you keep work and personal sign-ins apart with separate containers.",
  window: {
    src: "/store-preview/apps/zen.webp",
    width: 2176,
    height: 1360,
    alt: "Two pages side by side in Zen, one with a photo of the whole Earth and one with the Earth above the Moon, and the tabs in a sidebar on the left",
  },
  slides: [
    {
      src: "/store-preview/apps/zen.webp",
      alt: "Two pages side by side in Zen, one with a photo of the whole Earth and one with the Earth above the Moon, and the tabs in a sidebar on the left",
      width: 2176,
      height: 1360,
      credit: [works.blueMarble, works.earthrise],
    },
    clipSlide(zenScroll),
  ],
  hideOriginalGallery: true,
  headline: "Can I organize tabs the way I did in Arc?",
  body: "**Each project can have its own space.** Zen puts tabs down the side, with folders for the pages you pin. You can keep a work project separate from your weekend plans without opening another window.",
  result:
    "**Zen’s import keeps pinned tabs.** We read its code and release notes but didn’t try it ourselves, so save your unpinned links from Arc’s signed-out screen too.",
  snag: "There’s no row of tabs along the top, and no setting to bring it back.",
  notes: {
    "your-arc-spaces-imported":
      "Zen documents the import. We didn’t try it. Arc: this is about leaving Arc, so it doesn’t apply to Arc itself.",
    "a-space-for-each-project":
      "Each Zen space has its own tabs, pins and folders.",
    "different-sign-ins-side-by-side":
      "Choose a different container for each Zen space.",
    "folders-for-tabs": "Zen keeps folders in the sidebar.",
    "old-tabs-cleared-away": "Zen needs the Archive idle tabs mod for this.",
    "peek-at-a-link-without-leaving-the-page": "Zen calls this Glance.",
    "links-that-open-in-the-right-space":
      "In Zen 1.28b on a Mac, clicking a matching link switched us to the chosen space.",
    "change-how-a-site-looks": "Zen also calls this Boosts.",
    "netflix-and-other-protected-video":
      "A protected test video played in Zen 1.28b on a Mac. We didn’t try Netflix itself. Zen said protected video didn’t work in 1.27.1b.",
    "pinned-tabs-that-stay-put": "Zen’s import includes pinned tabs.",
  },
  comparison: "Features",
  tradeoff:
    "Zen covers spaces, folders, split view and link previews. **You’ll need Firefox add-ons in place of Chrome extensions.** Two public Widevine test videos played in Zen 1.28b on a Mac. We didn’t try Netflix.",
  compatibility: {
    heading: "Bringing your things from Arc or Chrome",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "**Save your unpinned links separately.** Zen’s import covers pinned tabs.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Arc spaces, folders and pinned tabs",
          cells: [
            {
              status: "verified",
              text: "Zen’s code imports them",
              source:
                "https://github.com/zen-browser/desktop/blob/1.27.1b/src/zen/migration/ZenMigrationUtils.sys.mjs",
            },
            "Zen’s code and release notes describe this import. **Choose “All profiles” if you used more than one.**\n\nWe couldn’t try the import ourselves.",
          ],
        },
        {
          app: "Unpinned Arc tabs",
          cells: [
            { status: "missing", text: "Skipped by the import" },
            "Save the list of links from Arc’s signed-out screen too, and check you can sign in to the sites you need.",
          ],
        },
        {
          app: "Chrome bookmarks, history and passwords",
          cells: [
            {
              status: "verified",
              text: "Came across in our test",
              source: "https://zen-browser.app/release-notes/",
            },
            "Our test bookmarks, history and saved password came across. Chrome extensions don’t run in Zen, but one more click added Dark Reader, which we had in Chrome.",
          ],
        },
      ],
    },
    body: "**Keep Arc installed until you’ve checked your spaces and sign-ins in Zen.**",
    evidence: {
      label: "Zen’s release notes",
      href: "https://zen-browser.app/release-notes/",
    },
  },
  takeaway:
    "**Try Zen if you want your Arc sidebar back.**\n\nTwo public Widevine test videos played in Zen 1.28b on a Mac. We didn’t try Netflix. Keep a second browser if you need a Chrome extension with no Firefox equivalent.\n\nIf you want the same browser on your phone and computer, try Brave instead.",
  feedback:
    "Zen’s feature grade compares it with Arc. The Chrome guide uses a different checklist.",
  credits: [
    {
      text: "Zen (MPL-2.0). The Trail Notes pages in the glance picture are our own sample pages.",
    },
  ],
  original: "arc",
  studies: {},
  method: [
    [
      "Arc stopped working on Mac and Windows on December 22, 2026, according to ",
      { text: "The Browser Company", href: "https://arc.net/" },
      ". Zen’s ",
      {
        text: "import code",
        href: "https://github.com/zen-browser/desktop/blob/1.27.1b/src/zen/migration/ZenMigrationUtils.sys.mjs",
      },
      " shows which tabs it skips.",
    ],
    [
      "Last updated December 2026. This review covers Zen 1.27.1b for Mac. In Zen 1.28b on a Mac, we used a script to create a space and a rule matching part of a web address. We checked where links opened, without setting up the rule through Settings. We couldn’t confirm what happens when you click a nonmatching link inside a page. The Studio picture is a separate example.",
    ],
    [
      "We used Zen’s documentation for sign-ins and streaming in 1.27.1b. On December 27, we played public Widevine videos from Shaka Player and Bitmovin in Zen 1.28b on a Mac. We didn’t sign in to a streaming service. We read its code to check what it imports from Arc and how it offers uBlock Origin during setup.",
    ],
  ],
  stories: [
    {
      kind: "story",
      id: "can-it-keep-work-and-home-apart",
      heading: "Can I stay signed in to two accounts on the same site?",
      blocks: [
        {
          text: [
            "**Zen says you can sign in to the same site twice in one window, with a separate container for each space.** Then open your work inbox in one space and your personal inbox in the other.",
          ],
        },

        {
          text: [
            "Zen says the containers still share your history and extensions. If work has to stay completely separate, use another browser for it.",
          ],
        },
        {
          images: [
            {
              label: "Zen",
              detail: "Spaces",
              src: "/store-preview/guides/arc/zen-spaces.webp",
              alt: "Zen’s Manage Spaces screen, showing a Personal space and a Work space with different tabs open in each",
              width: 1440,
              height: 900,
            },
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "can-i-see-two-pages-at-once",
      heading: "Can I see two pages at once?",
      blocks: [
        {
          text: [
            "**Split view is most useful for comparing two pages.** Put two drafts side by side and their tabs share one row in the sidebar.",
          ],
        },
        {
          images: [
            {
              label: "Zen",
              detail: "1.27b",
              src: "/store-preview/apps/zen.webp",
              alt: "Two pages side by side in Zen, one with a photo of the whole Earth and one with the Earth above the Moon, and the tabs in a sidebar on the left",
              width: 2176,
              height: 1360,
            },
          ],
        },
        {
          text: [
            "You can have up to four pages in one window. On a laptop, that leaves little room for each one.",
          ],
        },
      ],
      clip: zenSplitView,
      credit: [
        ...creditParts([works.blueMarble, works.earthrise]),
        " · Source: ",
        {
          text: "Zen’s guide to split view",
          href: "https://docs.zen-browser.app/user-manual/split-view",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "can-it-play-netflix",
      heading: "Can it play Netflix?",
      blocks: [
        {
          text: [
            "**A protected test video played in Zen 1.28b on a Mac.** We didn’t try Netflix itself.",
          ],
        },
        {
          text: [
            "Two public videos using Widevine, the copy protection Netflix uses, played in 1.28b on a Mac. We could skip ahead five minutes in one, and the other played at 1080p. Zen said protected video didn’t work in 1.27.1b.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "links-in-the-right-space",
      heading: "Can links open in the right space?",
      blocks: [
        {
          text: [
            "**Zen can send matching links to a chosen space.** For example, a link to your company’s site could open alongside your work tabs, much like Air Traffic Control in Arc.",
          ],
        },
        {
          images: [
            {
              label: "Zen",
              detail: "1.28b",
              src: "/store-preview/guides/arc/zen-space-route.webp",
              alt: "Zen’s routing panel, where a link that contains a chosen address opens in a space called Studio",
              width: 1440,
              height: 900,
            },
          ],
        },
        {
          text: [
            "You choose part of a web address and the space where matching links should open.",
          ],
        },
        {
          text: [
            "In Zen 1.28b on a Mac, clicking a matching link on a page switched us to the chosen space. Opening the same link from outside Zen put a tab in that space in the background. An outside link that didn’t match opened in a separate small window.",
          ],
        },
      ],
      credit: [
        "Source: ",
        {
          text: "Zen’s release notes",
          href: "https://zen-browser.app/release-notes/",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "can-i-peek-at-a-link-without-leaving-the-page",
      heading: "Can I peek at a link without leaving the page?",
      blocks: [
        {
          text: [
            "**Glance is handy when you want to check a reference without losing your place.** The link opens in a panel over the article. Close the panel and you’re back where you were.",
          ],
        },

        {
          text: [
            "In an ordinary tab, you have to hold Shift while you click. From a pinned tab, links to other sites open this way by themselves.",
          ],
        },
        {
          images: [
            {
              label: "Zen",
              detail: "Glance",
              src: "/store-preview/guides/arc/zen-glance.webp?v=558a96016d",
              alt: "A Zen glance panel over a trail guide article, showing a hand-drawn Cedar Ridge loop map while the article stays visible behind it",
              width: 1185,
              height: 900,
            },
          ],
        },
      ],
    },
  ],
  questions: [
    [
      "How do I recover tabs I didn’t pin in Arc?",
      "**Open Arc and export the list of links from the signed-out screen.** Keep the list while you check your new spaces.\n\nIt leaves out passwords, and sign-ins don’t move with the list.",
      "The Browser Company’s notice",
      "https://arc.net/",
    ],
    [
      "Coming from Chrome instead?",
      "**Zen brought our test bookmarks, history and password from Chrome.** If you rely on Google to sync open tabs, check how you’ll share them with your phone before switching.",
      "Best Google Chrome alternatives",
      "/apps/alternatives/google-chrome/",
    ],
    [
      "Does Zen get Firefox’s security updates?",
      "**Yes, Zen takes Firefox’s security fixes.** Keep Zen up to date to get those fixes.",
      "Zen’s release notes",
      "https://zen-browser.app/release-notes/",
    ],
    [
      "Can I use my Chrome extensions?",
      "**Not as they are, because Zen uses Firefox add-ons.** Its Chrome import can offer one again: Dark Reader installed after one click. Check that your password manager has a Firefox add-on.",
      "Zen’s FAQ",
      "https://docs.zen-browser.app/faq",
    ],
    [
      "Does it sync?",
      "**Yes, through a Mozilla account.** You can share bookmarks, passwords and history with Firefox on your phone, and Zen describes syncing spaces and folders between computers.",
      "Zen’s FAQ",
      "https://docs.zen-browser.app/faq",
    ],
  ],
  reports: [
    {
      name: "Zen",
      love: "**The way it organizes a day.**",
      miss: "**Speed, and memory to spare.** One person says Zen sometimes eats up all their memory. Another found it too slow and went back to their old browser.",
      quotes: [
        {
          text: "it was almost feature complete for what I needed and haven't looked back.",
          emphasis: "almost feature complete for what I needed",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50755100",
        },
        {
          text: "my favorite browser experience by far",
          emphasis: "my favorite browser experience by far",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=49515282",
        },
        {
          text: "I really want to like zen but every so often it eats all my RAM.",
          emphasis: "every so often it eats all my RAM",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=48558610",
        },
      ],
    },
    {
      name: "Arc",
      love: "**The way it thought about tabs.**",
      miss: "**One person dislikes tabs disappearing during long projects.**",
      quotes: [
        {
          text: "it was a revelation when I first discovered it.",
          emphasis: "a revelation when I first discovered it",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50202097",
        },
        {
          text: "missed it's tab management features so much",
          emphasis: "missed it's tab management features so much",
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
      "**Can Zen bring back the way you worked in Arc’s spaces?** Its release notes and code describe how to bring over folders and pinned tabs. We couldn’t try the import ourselves.\n\nSave your unpinned links separately and look for Firefox versions of your Chrome extensions.",
    good: [
      "**Every project can have its own space.** Zen says you can keep the tabs, pins and folders for each project together. Zen says each space can have its own container, keeping work and personal sign-ins apart.",
      "**You can peek at a link and keep your place.** Glance opens it in a panel over what you’re reading. In an ordinary tab, hold Shift and click.\n\nIn a pinned tab, links to other sites do it without the shortcut.",
      "**You can compare pages in one window.** Split view fits up to four pages. For reading two drafts side by side, start with two.",
      "**You can start with an ad blocker.** Zen offers to install the full uBlock Origin during setup. It’s preselected when available, and you can say no.",
    ],
    bad: [
      "**We haven’t tried Netflix itself.** A protected test video played in Zen 1.28b on a Mac. Zen said protected video didn’t work in 1.27.1b.",
      "**Chrome extensions don’t work.** Look for a Firefox version of each one you rely on before you move. Many have one, but not all.",
      "**There’s no Zen phone app.** Zen says Firefox on your phone can share bookmarks, passwords and history with Zen through a Mozilla account.",
      "**Memory and site glitches put some people off.** One user reports high memory use. Another went back to Arc because interactive sites looked wrong.",
    ],
  },
};
