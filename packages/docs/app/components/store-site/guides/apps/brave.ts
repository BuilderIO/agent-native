import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const brave: AppGuide = {
  id: "brave",
  name: "Brave",
  path: "/apps/reviews/brave/",
  title: "Brave review 2027: Chrome without the ads?",
  description:
    "Brave suits people who want Chrome without the ads and with most of their extensions. Keep Chrome if you rely on your Google Account to sync everything.",
  intro:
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
  feedback: "Brave’s grades cover features, user reports and development.",
  original: "google-chrome",
  studies: {},
  method: [
    [
      "Last updated December 2026. Brave 1.101 and Google Chrome 159 on a Mac, both with new, empty profiles. We used tab groups, vertical tabs, split view, Shields and Brave’s copy of uBlock Origin, and imported bookmarks from a Chrome profile made for the purpose. The number for National Geographic comes from four visits in each browser, and those for CNN and The Guardian from one. We didn’t try linking a phone. Answers about phones, sync and prices come from Brave’s own pages. The pages in the pictures are from NASA and the National Park Service. The photograph on Brave’s new tab is credited there to Queensland.",
    ],
    [
      "A Gemini model helped sort the user reviews on this page. Its maker, Google, also makes Google Chrome.",
    ],
    [
      "Google Chrome is a trademark of Google LLC. This review isn’t endorsed by or affiliated with Google in any way.",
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
      love: "**How little they have to think about it.**",
      miss: "**Restraint, and fewer broken pages.** Some fans switched the extras off first, and others never noticed them. Most other complaints are about browsing itself: pages that break or load slowly, trouble on phones and extra checks that you’re human.",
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
    },
    {
      name: "Google Chrome",
      love: "**Sites that just work, and passwords that follow them.**",
      miss: "**Their ad blocker, and a lighter touch on their computer.**",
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
    },
  ],
  verdict: {
    intro:
      "Brave feels like Chrome after someone has cleared most of the ads away. The habits you have still work, so the switch is mostly an evening of moving your passwords and turning off extras you never asked for.",
    good: [
      "**Ads are blocked before you touch a setting.** The blocker is called Shields, and it stops ads and trackers that come from other companies. You’ll notice it more on some sites than others. National Geographic’s home page contacted 10 other web addresses in Brave and at least 35 in Chrome. CNN and The Guardian contacted the same number in both.",
      "**You can still use the full uBlock Origin.** Chrome no longer runs it. Brave keeps its own copy in the extension settings, for when you want finer control than Shields gives you. For everything else there’s the Chrome Web Store, and Brave says any extension that works in Chrome works here.",
      "**Trying it doesn’t cost you Chrome.** The two browsers share nothing, so you can use both for a while and there’s nothing to undo. Brave offers to copy your bookmarks, history and extensions across.",
      "**Your phone can keep up without an account.** Install Brave there too and link the two with a private code. Brave’s documentation says bookmarks, passwords and open tabs can then follow you.",
    ],
    bad: [
      "**You have to tidy it first.** A new tab starts with sponsored ads, a news feed invitation and an offer for a VPN. One switch turns off the ads, and the rest have settings of their own. The crypto wallet and rewards stay off unless you start them.",
      "**Some sites fight back.** Now and then a page breaks, or a site keeps checking that you’re human. Click the lion in the address bar to turn Shields off for that site and leave it on everywhere else.",
      "**Your Google Account stops helping.** It won’t fill in your passwords here or show the tabs from your phone. On a Mac, you save your Chrome passwords to a file, import it into Brave, then delete the file because anyone who opens it can read it.",
      "**It won’t change how you organize your work.** You get named tab groups, along the top or down the side. If you want a separate place for each project, look at Zen.",
    ],
  },
};
