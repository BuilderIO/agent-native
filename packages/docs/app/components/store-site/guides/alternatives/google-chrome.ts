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
    review: {
      intro:
        "Chrome keeps out of the way: tabs, an address bar and the page. Sign in on a new computer and it already knows your bookmarks and passwords. If you’ve used it for years, leaving is less about the browser than about everything it remembers for you.",
      good: [
        "**A new computer feels like yours right away.** Sign in and your bookmarks, passwords, payment details, extensions and settings come back. You can add open tabs and history too.",
        "**It’s where people go when a site won’t work elsewhere.** Some describe opening Chrome because a site or a video gave them trouble in Firefox or Safari.",
        "**Work and home can stay apart.** Each profile keeps its own bookmarks, passwords and history, and you can give each one its own color.",
      ],
      bad: [
        "**The strongest ad blockers no longer run.** Chrome turned off older extensions for everyone in July 2025, and the original uBlock Origin was one of them. You can’t switch it back on.",
        "**Google can use what you browse.** Turn on history syncing and what you visit can shape your results in Search and other Google products, if it’s also saved to your account’s activity. You can switch that off.",
        "**People complain about heat, battery and memory.** One left because it kept warming up their Mac. Others had the same trouble with Firefox and found Chrome fixed it, so it depends on your computer.",
      ],
      quotes: [
        {
          kind: "good",
          text: "Chrome is boring and reliable which is really what I want.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=46559535",
        },
        {
          kind: "good",
          text: "I gave up on safari and switched to chrome, because I also use windows and the sync is convenient.",
          source: "Hacker News, 2023",
          url: "https://news.ycombinator.com/item?id=37384648",
        },
        {
          kind: "bad",
          text: "I hope not, I switched from chrome to edge so I can continue using ublock origin.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=48472663",
        },
        {
          kind: "bad",
          text: "Chrome would heat up my Mac a lot and slows eventually, it always shows up eating lots of power.",
          source: "Hacker News, 2022",
          url: "https://news.ycombinator.com/item?id=31541688",
        },
      ],
      link: ["Visit Google Chrome", "https://www.google.com/chrome/"],
      questions: [
        {
          q: "Is uBlock Origin Lite as good as the original?",
          a: "No, though it may be enough for you. It still blocks ads, but newer Chrome extensions work under tighter limits, such as a cap on blocking rules. If ads still get through with Lite, try a browser that runs the original.",
          sources: [
            [
              "Google’s timeline for older extensions",
              "https://developer.chrome.com/docs/extensions/develop/migrate/mv2-deprecation-timeline",
            ],
            [
              "Brave on what the new rules limit",
              "https://brave.com/blog/brave-shields-manifest-v3/",
            ],
          ],
        },
        {
          q: "Can you use Chrome without a Google Account?",
          a: "Yes. Your bookmarks and passwords then stay on that one computer, so they won’t appear on your phone or your next laptop.",
          sources: [
            [
              "Google on signing in to Chrome",
              "https://support.google.com/chrome/answer/165139",
            ],
          ],
        },
        {
          q: "Can you stop Google reading what Chrome syncs?",
          a: "Yes, for most of it. Add a passphrase in Chrome’s sync settings and Google stores the data without being able to read it. Payment methods and addresses from Google Wallet aren’t covered, and you can’t look up your passwords on Google’s website any more.",
          sources: [
            [
              "Google on sync passphrases",
              "https://support.google.com/chrome/answer/165139",
            ],
          ],
        },
      ],
    },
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
      review: {
        intro:
          "Brave looks so much like Chrome that you may forget you switched, until you notice the ads are missing. Menus, tabs and settings are where you expect them. Set aside a few minutes on the first day to hide the extras you didn’t ask for.",
        good: [
          "**The ad blocker is on from the start.** How much it changes depends on the site. National Geographic’s home page reached out to 10 other web addresses in Brave and at least 35 in Chrome. CNN and The Guardian showed no difference.",
          "**Your extensions come with you.** Brave uses the Chrome Web Store. It also supplies the original uBlock Origin itself, along with AdGuard, NoScript and uMatrix.",
          "**Your phone and computer can match without an account.** You link them with a private code, and what they share is encrypted before it leaves your device.",
        ],
        bad: [
          "**The first new tab is busy.** You’ll see sponsored pictures, an invitation to a news feed and an offer for a VPN. All of it can be switched off, but you’re the one doing the tidying.",
          "**Some sites push back.** A page can break, or keep asking you to prove you’re human. Turning Brave’s blocker off for that one site takes a click in the address bar.",
          "**Chrome’s saved passwords don’t come over by themselves.** On a Mac, Brave offered to bring bookmarks, history and extensions, but not passwords. Export those from Chrome first.",
        ],
        quotes: [
          {
            kind: "good",
            text: "Fast, runs light on battery, i've seen zero ads since using Brave. it's baked in you don't even think about it.",
            source: "Hacker News, 2025",
            url: "https://news.ycombinator.com/item?id=43262727",
          },
          {
            kind: "good",
            text: "Brave is the only chromium-based browser that I'm aware of that continues to support Manifest V2 for UBlock Origin, which is critical for my use case.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=49884015",
          },
          {
            kind: "bad",
            text: "Many websites that didn't show me those captchas and Cloudflare protection layers now have started to pop up on a regular basis.",
            source: "Hacker News, 2025",
            url: "https://news.ycombinator.com/item?id=44597599",
          },
          {
            kind: "bad",
            text: "I stopped using Brave after they began to shove ads into the splash screen.",
            source: "Hacker News, 2025",
            url: "https://news.ycombinator.com/item?id=46299219",
          },
        ],
        questions: [
          {
            q: "Does Brave block YouTube ads?",
            a: "Yes, most of the time. One person hasn’t seen an ad there in years. YouTube does fight back: one person saw ads get through for a day or two, and another waited several seconds for videos to start.",
            sources: [
              [
                "Brave’s list of built-in features",
                "https://brave.com/compare/chrome-vs-brave/",
              ],
              [
                "No ads in years",
                "https://news.ycombinator.com/item?id=45283039",
              ],
              [
                "A day or two of ads",
                "https://news.ycombinator.com/item?id=49516661",
              ],
              [
                "Waiting for videos",
                "https://news.ycombinator.com/item?id=44340641",
              ],
            ],
          },
          {
            q: "Can you use Brave and ignore the crypto?",
            a: "Yes. The wallet and the rewards program do nothing until you turn them on. One person who has used Brave for years says they’ve never made a crypto transaction and the features don’t get in the way.",
            sources: [
              ["Brave Rewards", "https://brave.com/brave-rewards/"],
              ["Brave Wallet", "https://brave.com/wallet/"],
              [
                "A longtime user",
                "https://news.ycombinator.com/item?id=44302663",
              ],
            ],
          },
        ],
      },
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
      review: {
        intro:
          "Zen puts your tabs in a sidebar and gives each project a workspace of its own, so work and home stop sharing one crowded row. The page gets the rest of the window. Give yourself some time to adjust, because this is a new way of working, not Chrome with a new look.",
        good: [
          "**It gives a crowded tab bar some order.** Keep a project’s tabs in its own workspace, pin the ones you return to and put the rest in folders.",
          "**The original uBlock Origin still runs.** Zen takes Firefox add-ons, so the blocker Chrome turned off works here in full.",
          "**You can check a link without losing your place.** Glance opens it over the page you’re on. Close it, or keep it as a tab. Up to four pages can also sit side by side.",
        ],
        bad: [
          "**Streaming needs another browser for now.** Netflix, Disney+, Prime Video and Spotify’s web player don’t work in the current release on Mac or Windows. The maker’s notes say a fix is in the preview version.",
          "**There’s no phone app, and none is planned.** The makers say they don’t have the time, and that the sidebar wouldn’t suit a small screen.",
          "**People complain about memory, and about sites that don’t look right.** Zen runs on Firefox’s engine, and some sites are built with Chrome in mind. Recent updates fixed several memory leaks.",
        ],
        quotes: [
          {
            kind: "good",
            text: "Zen is my favorite browser experience by far, and I've been using the web since Netscape in 1994.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=49515282",
          },
          {
            kind: "bad",
            text: "I really want to like zen but every so often it eats all my RAM.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=48558610",
          },
          {
            kind: "bad",
            text: "I've been trying zen browser as an alternative but many features are missing.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50202021",
          },
        ],
        questions: [
          {
            q: "Can you stay signed in to two Google accounts in Zen?",
            a: "Yes. Put each account in its own container, then assign a container to each workspace. Work and personal sign-ins stay separate, although your history and extensions are shared between them.",
            sources: [
              [
                "Zen on workspaces and containers",
                "https://docs.zen-browser.app/user-manual/workspaces",
              ],
            ],
          },
          {
            q: "Can Zen share bookmarks and passwords with your phone?",
            a: "Yes, by way of Firefox. Sign in to the same free Mozilla account in Zen and in Firefox on your phone, and they share bookmarks, passwords and history.",
            sources: [
              ["Zen’s FAQ on syncing", "https://docs.zen-browser.app/faq"],
            ],
          },
          {
            q: "Is Zen safe if only a small team makes it?",
            a: "Mostly, yes. It’s built on Firefox and takes in Firefox’s security fixes, and anyone can read its source. The team is small and says it takes the most critical problems first, so other reports can wait. Keep it updated.",
            sources: [
              ["Zen’s FAQ on safety", "https://docs.zen-browser.app/faq"],
              ["Zen’s release notes", "https://zen-browser.app/release-notes/"],
            ],
          },
        ],
      },
    },
  },
};
