import { braveScroll, clipSlide, zenScroll } from "../clips";
import type { AlternativesGuide } from "../types";
import { libraryOfCongress, works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const googleChromeAlternatives: AlternativesGuide = {
  slug: "google-chrome",
  credits: [
    libraryOfCongress("https://www.loc.gov/item/2011630340/"),
    {
      text: "On our two sample pages, Brave’s Shields panel shows 5 items blocked on Harbor Ferries and 0 on Larkhollow Journal.",
    },
  ],
  lead: "**One reason to leave Chrome is to keep using an extension Chrome dropped.** Where can you still use the original uBlock Origin?",
  quickTake:
    "**Firefox** is the best all-rounder. Keeping your Chrome extensions? **Brave**. Drowning in tabs? **Zen** has excellent project workspaces.",
  overview:
    "Firefox translates pages on your device and imports your Chrome bookmarks. Brave says it uses the same extension store as Chrome and blocks third-party ads from the start. **Zen gives each project its own space, but needs Firefox add-ons.**",
  original: {
    intro:
      "**Google’s browser keeps your bookmarks and passwords handy across devices when you sign in.**",
    good: "**Your bookmarks and passwords can follow you.** Google lets you sync open tabs and history too. You can also put tabs down the side or view two pages side by side.",
    bad: "**The original uBlock Origin no longer runs in it.** Chrome removes only the most intrusive ads by itself, so for the rest you need a newer, more limited kind of blocker.",
    slides: [
      {
        src: "/store-preview/guides/google-chrome/chrome-split.webp",
        alt: "Google Chrome with two NASA pages side by side, the Zambezi River Delta next to an aerial view of the Lena Delta",
        width: 2560,
        height: 1600,
      },
      {
        src: "/store-preview/guides/google-chrome/chrome-vertical.webp",
        alt: "Google Chrome with tabs down the left sidebar, showing the NASA Earth Observatory page",
        width: 2560,
        height: 1600,
      },
      {
        src: "/store-preview/guides/google-chrome/chrome-tabs.webp",
        alt: "Google Chrome with five tabs across the top, three of them in a blue Winter trip tab group, showing an invented Larkhollow Journal article with a coastal lighthouse photo",
        width: 1440,
        height: 900,
      },
    ],
    review: {
      intro:
        "Sign in on a new computer and you can get back the bookmarks and passwords you saved with Google. If you’ve used Chrome for years, **leaving is less about the browser than about everything it remembers for you**.",
      good: [
        "**You can pick up where you left off.** Google says Chrome can save bookmarks, passwords, payment details, extensions and settings to your account. You can turn on syncing for open tabs and history too.",
        "**It’s where people go when a site won’t work elsewhere.** Some describe opening Chrome because a site or a video gave them trouble in Firefox or Safari.",
        "**Work and home can stay apart.** Google says each Chrome profile has its own bookmarks, passwords and history. Give them different colors so you can tell them apart.",
      ],
      bad: [
        "**The original uBlock Origin no longer runs.** Google turned off the older kind of extension it uses. You can still install uBlock Origin Lite.",
        "**Your browsing can shape your search results.** Google says this can happen when you sync your history and save it to your account’s activity. You can switch that off.",
        "**People complain about heat, battery and memory.** One left because it kept warming up their Mac.",
      ],
      quotes: [
        {
          kind: "good",
          text: "Chrome is boring and reliable which is really what I want.",
          emphasis: "boring and reliable which is really what I want",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=46559535",
        },
        {
          kind: "good",
          text: "I gave up on safari and switched to chrome, because I also use windows and the sync is convenient.",
          emphasis: "the sync is convenient",
          source: "Hacker News, 2023",
          url: "https://news.ycombinator.com/item?id=37384648",
        },
        {
          kind: "bad",
          text: "I hope not, I switched from chrome to edge so I can continue using ublock origin.",
          emphasis: "I switched from chrome to edge",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=48472663",
        },
        {
          kind: "bad",
          text: "Chrome would heat up my Mac a lot and slows eventually, it always shows up eating lots of power.",
          emphasis: "heat up my Mac a lot",
          source: "Hacker News, 2022",
          url: "https://news.ycombinator.com/item?id=31541688",
        },
      ],
      link: ["Visit Google Chrome", "https://www.google.com/chrome/"],
      questions: [
        {
          q: "Is uBlock Origin Lite as good as the original?",
          a: "**Lite still blocks ads, but Chrome limits how many blocking rules it can use.** If ads still get through, try a browser that runs the original.",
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
          a: "**Yes, but your bookmarks and passwords then stay on that one computer.** They won’t appear on your phone or your next laptop.",
          sources: [
            [
              "Google on signing in to Chrome",
              "https://support.google.com/chrome/answer/165139",
            ],
          ],
        },
        {
          q: "Can you stop Google reading what Chrome syncs?",
          a: "**Yes, for most of it.** Add a passphrase in Chrome’s sync settings and Google stores the data without being able to read it. Payment methods and addresses from Google Wallet aren’t covered. You’ll need the passphrase on each device, and you can’t look up your passwords on Google’s website any more.",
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
        "Brave says Shields blocks third-party ads by default and lets you install extensions from the Chrome Web Store.",
      good: "**You can keep using the Chrome Web Store.** Brave imports your bookmarks and says Shields blocks third-party ads and trackers by default. It also offers the original uBlock Origin in its settings.",
      bad: "**Brave has its own sync.** If you want your tabs on your phone, you’ll need Brave there too. One person also reports seeing more checks that they’re human.",
      slides: [
        {
          src: "/store-preview/guides/google-chrome/brave-shields.webp?v=6cf9374530",
          alt: "Brave with the Shields panel open over a local schedule page, showing Shields up, 5 trackers, ads, and more blocked, and the expanded advanced options",
          width: 1280,
          height: 800,
        },
        {
          src: "/store-preview/guides/google-chrome/brave-tabs.webp",
          alt: "Brave with five tabs down the left sidebar, showing an invented magazine called Larkhollow Journal with photos of a lake, a mountain peak and a coastal lighthouse",
          width: 1440,
          height: 900,
        },
        clipSlide(braveScroll),
        {
          src: "/store-preview/guides/google-chrome/brave-shields-options.webp",
          alt: "Brave with Shields advanced options open over the local Larkhollow Journal page, showing controls for trackers and ads, HTTPS upgrades, scripts, fingerprinting and third-party cookies",
          width: 1440,
          height: 900,
        },
      ],
      review: {
        intro:
          "**If you’ve built your workday around Chrome extensions, Brave lets you keep using the same store.** The bigger change comes when you reach for your phone. Your Google Account won’t bring over the tabs you opened in Brave.",
        good: [
          "**You don’t need an extension to block ads.** Brave says Shields blocks third-party ads and trackers from the first page, so fewer outside sites hear from your browser, even when the page looks the same.",
          "**You can still use the Chrome Web Store.** Brave also offers the original uBlock Origin in its settings, so you can keep the blocker Chrome dropped.",
          "**Your phone and computer can match without an account.** Brave says you can link them with a private code to share bookmarks, passwords and open tabs.",
        ],
        bad: [
          "**You may still see ads in the browser itself.** One person left Brave over ads on the start page.",
          "**Some sites ask for extra checks.** One person says sites they used to visit without trouble started asking them to prove they were human.",
          "**Brave didn’t offer passwords in our Chrome import.** You can move them separately by CSV. Delete the file right after importing it because anyone who opens it can read the passwords.",
        ],
        quotes: [
          {
            kind: "good",
            text: "Fast, runs light on battery, i've seen zero ads since using Brave. it's baked in you don't even think about it.",
            emphasis: "i've seen zero ads since using Brave",
            source: "Hacker News, 2025",
            url: "https://news.ycombinator.com/item?id=43262727",
          },
          {
            kind: "good",
            text: "Brave is the only chromium-based browser that I'm aware of that continues to support Manifest V2 for UBlock Origin, which is critical for my use case.",
            emphasis: "continues to support Manifest V2 for UBlock Origin",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=49884015",
          },
          {
            kind: "bad",
            text: "Many websites that didn't show me those captchas and Cloudflare protection layers now have started to pop up on a regular basis.",
            emphasis: "Cloudflare protection layers now have started to pop up",
            source: "Hacker News, 2025",
            url: "https://news.ycombinator.com/item?id=44597599",
          },
          {
            kind: "bad",
            text: "I stopped using Brave after they began to shove ads into the splash screen.",
            emphasis: "began to shove ads into the splash screen",
            source: "Hacker News, 2025",
            url: "https://news.ycombinator.com/item?id=46299219",
          },
        ],
        questions: [
          {
            q: "Does Brave block YouTube ads?",
            a: "**People report mixed results.** One person went years without an ad on YouTube. Another saw ads get through for a day or two, and a third had to wait several seconds for videos to start.",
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
            a: "**Yes. The wallet and the rewards program do nothing until you turn them on.** One person who has used Brave for years says they’ve never made a crypto transaction and the features don’t get in the way.",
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
        "**Zen organizes tabs by project in a sidebar**, but you’ll need Firefox versions of your Chrome extensions.",
      good: "**Each project gets its own set of tabs.** You can put up to four pages in one window or peek at a link without losing your place.",
      bad: "**Zen needs Firefox add-ons instead of Chrome extensions, and has no phone app.** A protected test video played in Zen 1.28b on a Mac. We didn’t try Netflix.",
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
      review: {
        intro:
          "**Zen puts your tabs in a sidebar and gives each project its own workspace.** You can switch from work to home without picking through a row of tiny tabs, but you’ll need Firefox versions of the extensions you rely on.",
        good: [
          "**It gives a crowded tab bar some order.** Give each project a workspace and group the tabs you pin into folders.",
          "**You can keep the full uBlock Origin.** Zen offers to install it during setup. It’s preselected when available, and you can say no.",
          "**You can check a link without losing your place.** Glance opens it over the page you’re on. Close it, or keep it as a tab. Up to four pages can also sit side by side.",
        ],
        bad: [
          "**We haven’t tried Netflix itself in Zen.** A protected test video played in 1.28b on a Mac. Zen said protected video didn’t work in 1.27.1b.",
          "**There’s no Zen phone app.** You can use Firefox on your phone with the same Mozilla account.",
          "**Interactive sites looked wrong in Zen for one person, and Zen sometimes uses up memory for another.**",
        ],
        quotes: [
          {
            kind: "good",
            text: "Zen is my favorite browser experience by far, and I've been using the web since Netscape in 1994.",
            emphasis: "Zen is my favorite browser experience by far",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=49515282",
          },
          {
            kind: "bad",
            text: "I really want to like zen but every so often it eats all my RAM.",
            emphasis: "every so often it eats all my RAM",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=48558610",
          },
        ],
        questions: [
          {
            q: "Can you stay signed in to two Google accounts in Zen?",
            a: "**Yes.** Zen says you can put each account in its own container, then assign a container to each workspace. The spaces still share your history and extensions.",
            sources: [
              [
                "Zen on workspaces and containers",
                "https://docs.zen-browser.app/user-manual/workspaces",
              ],
            ],
          },
          {
            q: "Can Zen share bookmarks and passwords with your phone?",
            a: "**Yes, through Firefox.** Sign in to the same Mozilla account in Zen and in Firefox on your phone to share bookmarks, passwords and history.",
            sources: [
              [
                "Mozilla on Firefox Sync",
                "https://www.firefox.com/en-US/features/sync/",
              ],
            ],
          },
          {
            q: "Where do Zen’s security updates come from?",
            a: "**Zen takes security fixes from Firefox.** Keep Zen up to date to get those fixes.",
            sources: [
              ["Zen’s FAQ on safety", "https://docs.zen-browser.app/faq"],
              ["Zen’s release notes", "https://zen-browser.app/release-notes/"],
            ],
          },
        ],
      },
    },
    firefox: {
      keepsWindow: true,
      intro:
        "**Firefox is a free open-source browser not built on Chrome’s engine.** It uses its own add-ons, not the Chrome Web Store.",
      slides: [
        {
          src: "/store-preview/guides/google-chrome/firefox-earth.webp",
          alt: "Firefox on macOS open on NASA's Earth page, with the Earth tab and science.nasa.gov address bar visible above a photo of Earth from space beside the words Earth, Your home. Our mission.",
          width: 2312,
          height: 1636,
        },
        {
          src: "/store-preview/guides/google-chrome/firefox-moon-readerview.webp",
          alt: "Firefox on macOS in Reader View on NASA's Moon page, with Earth, Mars and Earth's Moon tabs and the science.nasa.gov address bar above the article Earth's Moon by Caela Barry and its Reader View controls on the left",
          width: 2312,
          height: 1636,
        },
        {
          src: "/store-preview/guides/google-chrome/firefox-apollo11.webp",
          alt: "Firefox on macOS open on NASA's Apollo 11 page, with the Apollo 11 tab and nasa.gov address bar above the mission facts and a photo of Buzz Aldrin on the Moon facing the deployed U.S. flag",
          width: 2312,
          height: 1636,
        },
      ],
      review: {
        intro:
          "**Firefox is the main alternative that does not share Chrome’s engine.** Its extensions come from Mozilla’s own add-on collections, so the move is about finding a Firefox version of what you use.",
        good: [
          "**You can bring your bookmarks, passwords and history.** Mozilla offers an import tool when you switch.",
          "**Trackers are blocked before you set anything up.** Mozilla says known trackers are blocked automatically, and ad trackers are blocked with no setup required.",
          "**Your phone can match your computer.** Firefox has iPhone and Android apps, and Mozilla says tabs, passwords and bookmarks sync across devices.",
        ],
        bad: [
          "**Chrome extensions do not carry over.** Firefox uses its own add-ons, so look for a Firefox version of each extension you rely on.",
          "**Firefox blocks trackers, but you may still see ads.** Mozilla recommends an extension to block ads.",
        ],
        quotes: [
          {
            kind: "good",
            emphasis: "uBlock Origin",
            text: "I switched over to Firefox with uBlock Origin a couple years ago and I will never go back to Google Chrome.",
            source: "Bluesky, 2026-02-23",
            url: "https://bsky.app/profile/hammerhead179.bsky.social/post/3mfkjrkfkns2n",
          },
        ],
        questions: [
          {
            q: "How does Firefox sync between devices?",
            a: "**Sign in to the same Mozilla account on each device.** Firefox Sync encrypts your tabs, history and passwords by default.",
            sources: [
              ["Mozilla’s Firefox page", "https://www.firefox.com/en-US/"],
            ],
          },
          {
            q: "Can Firefox block ads without an add-on?",
            a: "**It blocks ad trackers automatically.** Mozilla says Firefox blocks thousands of known trackers and over 2,000 ad trackers with no setup. For the ads themselves, Mozilla points to ad-blocking extensions.",
            sources: [
              [
                "Firefox protection features",
                "https://www.firefox.com/en-US/features/protection/",
              ],
            ],
          },
        ],
      },
    },
  },
  compatibility: {
    heading: "Can you take your bookmarks and passwords with you?",
    table: {
      takeaway:
        "**Brave, Zen and Firefox import Chrome bookmarks.** Zen and Firefox also brought our saved test password.",
      columns: [
        "Bookmarks from Chrome",
        "Tabs and passwords sync",
        "What to expect",
      ],
      rows: [
        {
          app: "Brave",
          cells: [
            { status: "verified", text: "Imports Chrome bookmarks" },
            { status: "verified", text: "With Brave’s own sync" },
            "Extensions come from the same Chrome Web Store. To see your tabs on your phone, **you need Brave there too**.",
          ],
        },
        {
          app: "Zen",
          cells: [
            { status: "verified", text: "Imports bookmarks and history" },
            {
              status: "partial",
              text: "Passwords, with a Mozilla account. We haven’t confirmed open tabs.",
            },
            "Needs Firefox add-ons instead of Chrome extensions. There’s no Zen phone app. Firefox on your phone can share bookmarks, passwords and history through the same Mozilla account.",
          ],
        },
        {
          app: "Firefox",
          cells: [
            { status: "verified", text: "Imports bookmarks" },
            { status: "verified", text: "With Firefox sync" },
            "Uses Firefox add-ons instead of Chrome extensions.",
          ],
        },
      ],
      caption: "We haven’t confirmed Zen’s open tabs.",
    },
    body: "**You can save your Google passwords to a file.** Anyone who opens that file can read it, so delete it once you’re done.",
    evidence: {
      label: "Google’s steps for exporting passwords",
      href: "https://support.google.com/chrome/answer/95606",
    },
  },
  outside: [
    {
      id: "firefox",
      name: "Firefox",
      icon: "firefox.svg",
      href: "https://www.firefox.com/en-US/",
      action: "Visit Firefox",
    },
  ],
};
