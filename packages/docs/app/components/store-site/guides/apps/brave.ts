import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const brave: AppGuide = {
  id: "brave",
  name: "Brave",
  path: "/apps/reviews/brave/",
  title: "Brave review 2027: Chrome without the ads?",
  description:
    "Leaving Chrome sounds like a chore until you see how little changes in Brave. The pages look the same, only calmer, and your extensions come along. So what’s the catch? Mostly a first evening of switching things off, and life without your Google Account.",
  edition: "Tested December 2026 · Brave 1.101 · Mac",
  choice:
    "A free, open-source browser that works like Chrome, with ad blocking",
  reason:
    "Brave feels like Chrome, blocks ads from the start and takes Chrome extensions.",
  window: {
    src: "/store-preview/guides/google-chrome/brave-gallery.webp",
    width: 2560,
    height: 1600,
    alt: "Brave, NASA’s Earth Observatory with a group of image tabs",
  },
  slides: [
    {
      src: "/store-preview/guides/google-chrome/brave-gallery.webp",
      alt: "Brave, NASA’s Earth Observatory with a group of image tabs",
      caption: "Brave, NASA’s Earth Observatory with a group of image tabs",
    },
    {
      src: "/store-preview/guides/google-chrome/brave-vertical.webp",
      alt: "Brave, the same tabs down the side",
      caption: "Brave, the same tabs down the side",
    },
    {
      src: "/store-preview/guides/google-chrome/brave-privacy.webp",
      alt: "Brave, what Shields blocked on this site",
      caption: "Brave, what Shields blocked on this site",
    },
    {
      src: "/store-preview/guides/google-chrome/brave-newtab.webp",
      alt: "Brave, a new tab on the first day",
      caption:
        "Brave, a new tab on the first day. Photo by Queensland, chosen by Brave",
    },
    {
      src: "/store-preview/guides/google-chrome/brave-split.webp",
      alt: "Brave, two pages side by side",
      caption: "Brave, two pages side by side",
    },
  ],
  headline: "Will it feel like Chrome?",
  body: "**If you know Chrome, you already know Brave.** Tabs, bookmarks, menus and settings are where you expect them.",
  result:
    "What feels familiar: nearly everything, including the Chrome Web Store.",
  snag: "Your Google Account no longer fills in passwords or brings over tabs from your phone. New windows also greet you with extras you may not want.",
  comparison: "Features",
  tradeoff:
    "Brave matches Chrome on everyday features and adds ad blocking. What it can’t copy is your Google Account.",
  compatibility: {
    heading: "Moving over from Chrome",
    body: "Do the passwords first. In Chrome, open Google Password Manager, then Settings, and choose Download file beside Export Passwords. Import that file into Brave and delete it, because anyone who opens it can read it. Then try whatever you sign in to work with, before you make Brave your main browser.",
    evidence: {
      label: "Google’s steps for exporting passwords",
      href: "https://support.google.com/chrome/answer/95606",
    },
  },
  takeaway:
    "Switch if you like how Chrome works and dislike the ads. **It’s the smallest change with the biggest difference.**\n\nWait if your passwords all live in your Google Account and you haven’t moved them yet. Do that first.\n\nLook elsewhere if your work manages your browser, or if you want a new way to organize tabs. Zen is better at that.",
  feedback:
    "Brave’s grades cover features, user reports and development. Speed isn’t graded yet, so there’s no overall grade.",
  original: "google-chrome",
  studies: {},
  method: [
    [
      "Last updated December 2026. Brave 1.101 and Google Chrome 159 on a Mac, both with new, empty profiles. We used tab groups, vertical tabs, split view, Shields and Brave’s copy of uBlock Origin, and imported bookmarks from a Chrome profile made for the purpose. The number for National Geographic comes from four visits in each browser, and those for CNN and The Guardian from one. Answers about phones, sync and prices come from Brave’s own pages. The pages in the pictures are from NASA and the National Park Service. The photograph on Brave’s new tab is credited there to Queensland.",
    ],
  ],
  stories: [
    {
      kind: "story",
      id: "can-it-block-ads-without-any-setup",
      heading: "Can it block ads without any setup?",
      blocks: [
        {
          images: [
            {
              label: "Brave",
              detail: "what Shields blocked on this site",
              src: "/store-preview/guides/google-chrome/brave-privacy.webp",
              alt: "Brave, what Shields blocked on this site",
              width: 2560,
              height: 1600,
            },
            {
              label: "Google Chrome",
              detail: "the controls for the same site",
              src: "/store-preview/guides/google-chrome/chrome-privacy.webp",
              alt: "Google Chrome, the controls for the same site",
              width: 2560,
              height: 1600,
            },
          ],
        },
        {
          text: [
            "Yes. Brave’s blocker, Shields, is on from the first page and stops ads and trackers that come from other companies. How much that changes depends on the site. National Geographic’s home page contacted 10 other web addresses in Brave and at least 35 in Chrome. On CNN and The Guardian the number was the same in both.",
          ],
        },
        {
          text: [
            "What works well: **There’s nothing to install.** Want finer control? Brave also supplies its own copy of uBlock Origin, the blocker Chrome no longer runs. You’ll find it in the extension settings.",
          ],
        },
        {
          text: [
            "What doesn’t: Now and then a page breaks, or a site asks you to prove you’re human. ",
            {
              text: "“Many websites that didn’t show me those captchas and Cloudflare protection layers now have started to pop up on a regular basis,”",
              href: "https://news.ycombinator.com/item?id=44597599",
            },
            " one person writes. Click the lion in the address bar and you can turn Shields off for that site alone.",
          ],
        },
      ],
      credit: ["Pages: NASA and the National Park Service"],
    },
    {
      kind: "story",
      id: "can-i-bring-everything-from-chrome",
      heading: "Can I bring everything from Chrome?",
      blocks: [
        {
          text: [
            "Nearly. Brave finds Chrome on your computer and offers to bring over your bookmarks, history and extensions. One person who came from Zen says they ",
            {
              text: "“migrated in a few minutes literally.”",
              href: "https://news.ycombinator.com/item?id=50198316",
            },
          ],
        },
        {
          text: [
            "What works well: **You can keep Chrome while you try it.** The two don’t share anything, so there’s nothing to undo.",
          ],
        },
        {
          text: [
            "What doesn’t: On a Mac, saved passwords aren’t part of it, so they take a separate step. To keep your phone in step, you install Brave there too and link the two with a private code. After that it can carry bookmarks, passwords and open tabs.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "can-i-turn-off-the-crypto-and-the-sponsored-ads",
      heading: "Can I turn off the crypto and the sponsored ads?",
      blocks: [
        {
          images: [
            {
              label: "Brave",
              detail:
                "a new tab on the first day. Photo by Queensland, chosen by Brave",
              src: "/store-preview/guides/google-chrome/brave-newtab.webp",
              alt: "Brave, a new tab on the first day",
              width: 2560,
              height: 1600,
            },
          ],
        },
        {
          text: [
            "Yes. On the first day a new tab shows a photograph, an invitation to a news feed and an offer to try Brave’s VPN, and sponsored ads are on. The crypto wallet and rewards stay off until you start them.",
          ],
        },
        {
          text: [
            "What works well: One switch turns off the sponsored ads, and the picture, news and cards have their own settings. One user says it takes ",
            {
              text: "“like 20 seconds.”",
              href: "https://news.ycombinator.com/item?id=49520243",
            },
          ],
        },
        {
          text: [
            "What doesn’t: **It’s odd to clean up a browser you chose for being clean.**",
          ],
        },
      ],
      credit: ["Photo on Brave’s new tab: Queensland"],
    },
    {
      kind: "story",
      id: "can-i-put-my-tabs-down-the-side",
      heading: "Can I put my tabs down the side?",
      blocks: [
        {
          images: [
            {
              label: "Brave",
              detail: "tabs and a tab group down the side",
              src: "/store-preview/guides/google-chrome/brave-vertical.webp",
              alt: "Brave, tabs and a tab group down the side",
              width: 2560,
              height: 1600,
            },
            {
              label: "Brave",
              detail: "two pages side by side",
              src: "/store-preview/guides/google-chrome/brave-split.webp",
              alt: "Brave, two pages side by side",
              width: 2560,
              height: 1600,
            },
          ],
        },
        {
          text: [
            "Yes, or along the top. Tabs can sit in named groups, and two pages can share a window.",
          ],
        },
        {
          text: [
            "What works well: **You can choose the layout, which Zen doesn’t allow.**",
          ],
        },
        {
          text: [
            "What doesn’t: There’s nothing like Zen’s spaces for separate projects. If you want those, read the ",
            {
              text: "Zen review",
              href: "/apps/reviews/zen/",
            },
            ".",
          ],
        },
      ],
      credit: ["Pages: NASA and the National Park Service"],
    },
  ],
  questions: [
    [
      "Is Brave safe to use?",
      "It’s built on Chromium, the same open source foundation as Chrome, and blocks third-party trackers from the start. Keep it up to date.",
      "How Brave Shields work",
      "https://brave.com/shields/",
    ],
    [
      "Will my Chrome extensions work?",
      "Yes. Brave installs them from the Chrome Web Store, and says any extension that works in Chrome works there too.",
      "Brave’s comparison with Chrome",
      "https://brave.com/compare/chrome-vs-brave/",
    ],
    [
      "Does Netflix work?",
      "Yes, after you allow it. The first time, Brave asks before it adds support for protected video.",
      "Brave’s help page on protected video",
      "https://support.brave.app/hc/en-us/articles/360023851591",
    ],
  ],
  reports: [
    {
      name: "Brave",
      period: "January 2017 to December 2026",
      href: "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/brave-browser.md",
      sources: [],
      quotes: [
        {
          text: "I’ve seen zero ads since using Brave. it’s baked in you don’t even think about it",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=43262727",
        },
        {
          text: "couldn’t get these ‘Sign in with Google’ popups to stop",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=44717919",
        },
        {
          text: "after they began to shove ads into the splash screen",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=46299219",
        },
      ],
      love: "**How little they have to think about it.**",
      miss: "**Restraint, and fewer broken pages.** Some fans switched the extras off first, and others never noticed them. Most other complaints are about browsing itself: pages that break or load slowly, trouble on phones and extra checks that you’re human.",
    },
    {
      name: "Google Chrome",
      period: "December 2009 to October 2026",
      href: "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/google-chrome.md",
      sources: [],
      quotes: [
        {
          text: "Nowadays I stay because I keep my passwords synced over my Google Account",
          source: "Hacker News, 2019",
          href: "https://news.ycombinator.com/item?id=20049042",
        },
        {
          text: "would heat up my Mac a lot",
          source: "Hacker News, 2022",
          href: "https://news.ycombinator.com/item?id=31541688",
        },
        {
          text: "switched from chrome to edge so I can continue using ublock origin",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=48472663",
        },
      ],
      love: "**Sites that just work, and passwords that follow them.**",
      miss: "**Their ad blocker, and a lighter touch on their computer.**",
    },
  ],
};
