import { browserTrial } from "../browser-performance";
import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const googleChrome: GuideData = {
  slug: "google-chrome",
  links: [
    { label: "Brave's feature list", href: "https://brave.com/features/" },
  ],
  trial: browserTrial,
  gridIntro:
    "Brave covers most of what Chrome does and adds the blocking Chrome leaves out. What it can’t copy is the Google Account. Zen is a different kind of browser: strong on organizing tabs, but with no phone app. Firefox isn’t in this table because we haven’t compared it feature by feature yet.",
  grid: {
    apps: ["Google Chrome", "Brave", "Zen"],
    rows: [
      {
        id: "chrome-web-store-extensions",
        name: "Chrome Web Store extensions",
        values: ["verified", "verified", "missing"],
        note: "Zen: It uses Firefox add-ons.",
        sources: [
          "https://www.google.com/chrome/",
          "https://brave.com/compare/chrome-vs-brave/",
          "https://docs.zen-browser.app/faq",
        ],
      },
      {
        id: "google-account-passwords-bookmarks-and-tabs",
        name: "Google Account passwords, bookmarks and tabs",
        values: ["verified", "missing", "missing"],
        note: "Brave syncs through its own service, and Zen uses a Mozilla account.",
        sources: [
          "https://support.google.com/chrome/answer/165139",
          "https://github.com/brave/brave-browser/wiki/Brave-Sync-v2",
          "https://docs.zen-browser.app/faq",
        ],
      },
      {
        id: "translate",
        name: "Translate a page",
        values: ["verified", "verified", "verified"],
        note: "Chrome, Brave and Zen translate a whole page without an add-on.",
        sources: [
          "https://library.etbi.ie/ps/it/browsers2",
          "https://brave.com/blog/brave-translate-expansion/",
          "https://docs.zen-browser.app/user-manual/translate",
        ],
      },
      {
        id: "import-your-bookmarks",
        name: "Import your bookmarks",
        values: ["verified", "verified", "verified"],
        sources: [
          "https://support.google.com/chrome/answer/96816",
          "https://brave.com/compare/chrome-vs-brave/",
          "https://zen-browser.app/release-notes/",
        ],
        note: "",
      },
      {
        id: "profiles",
        name: "Keep people or work apart",
        values: ["verified", "verified", "verified"],
        note: "Chrome keeps bookmarks, history and sign-ins separate. Brave profiles each keep their own bookmarks, history and sign-ins too. In Zen, each profile had its own bookmarks and history, and a made-up sign-in on a local page stayed separate in each profile after a restart. We haven’t tested Zen sign-ins on real sites or switched Zen profiles from a menu.",
        sources: [
          "https://taboverview.com/blog/chrome-profiles",
          "https://community.brave.app/t/can-we-use-two-instances-of-the-brave-browser-app-on-a-single-laptop-with-linux-mint-22-as-the-only-operating-system-for-work-purposes/592636",
          "",
        ],
        tested: [2],
      },
      {
        id: "tab-groups",
        name: "Tab groups",
        values: ["verified", "verified", "verified"],
        note: "Chrome and Brave call them tab groups. Zen calls them folders and pins the tabs you put in them.",
        sources: [
          "https://github.com/chromium/chromium/blob/ed314cdfeffb12f31d1c58212da593393b58576e/chrome/browser/ui/views/tabs/tab_group_header.cc",
          "https://github.com/brave/brave-browser/blob/a69e968e22508e8bcf3fa83f10d2f2eb3cdd2e74/CHANGELOG_DESKTOP.md",
          "https://github.com/zen-browser/desktop/blob/1.27.1b/src/zen/folders/ZenFolders.mjs#L455-L478",
        ],
      },
      {
        id: "reading-list",
        name: "Save a page to read later",
        values: ["verified", "verified", "missing"],
        note: "Chrome and Brave have a separate reading list for pages saved to read later. Zen’s manual covers bookmarks only, with no separate reading list.",
        sources: [
          "https://www.tabrecap.com/guides/save-tabs-in-chrome",
          "https://github.com/brave/brave-core/pull/13769",
          "https://docs.zen-browser.app/user-manual/bookmarks",
        ],
      },
      {
        id: "ads-blocked-from-the-start",
        name: "Ads blocked from the start",
        values: ["partial", "verified", "verified"],
        note: "Google Chrome: Only very intrusive ads. Zen preselects uBlock Origin, a free add-on, during setup when it’s available. You can say no.",
        sources: [
          "https://support.google.com/chrome/answer/7632919",
          "https://brave.com/shields/",
          "https://github.com/zen-browser/desktop/blob/1.27.1b/src/zen/welcome/ZenWelcome.mjs#L783-L821",
        ],
      },
      {
        id: "netflix-and-other-protected-video",
        name: "Netflix and other protected video",
        values: ["verified", "verified", "verified"],
        note: "Google says Chrome supports Widevine, the component Netflix uses for protected video. Brave says it asks before installing Widevine. Zen says 1.28b plays protected video. We haven’t tested it.",
        sources: [
          "https://developers.google.com/widevine/drm/overview",
          "https://brave.com/blog/native-arm64-windows-support/",
          "https://github.com/zen-browser/desktop/releases/tag/1.28b",
        ],
      },
      {
        id: "iphone-and-android-app",
        name: "iPhone and Android app",
        values: ["verified", "verified", "missing"],
        sources: [
          "https://www.google.com/chrome/",
          "https://brave.com/compare/chrome-vs-brave/",
          "https://docs.zen-browser.app/faq",
        ],
        note: "",
      },
      {
        id: "private-windows",
        name: "Private windows",
        values: ["verified", "verified", "verified"],
        note: "Brave: with an optional Tor window.",
        sources: [
          "https://www.google.com/chrome/",
          "https://brave.com/compare/chrome-vs-brave/",
          "https://zen-browser.app/release-notes/",
        ],
      },
      {
        id: "sync-between-computers",
        name: "Sync between computers",
        values: ["verified", "verified", "verified"],
        note: "Google Chrome: with a Google Account. Brave: with a private sync code. Zen: with a Mozilla account.",
        sources: [
          "https://support.google.com/chrome/answer/165139",
          "https://github.com/brave/brave-browser/wiki/Brave-Sync-v2",
          "https://docs.zen-browser.app/faq",
        ],
      },
      {
        id: "vertical-tabs",
        name: "Vertical tabs",
        values: ["verified", "verified", "verified"],
        note: "Zen: It’s the only layout.",
        sources: [
          "https://www.google.com/chrome/",
          "https://github.com/brave/brave-browser/blob/a69e968e22508e8bcf3fa83f10d2f2eb3cdd2e74/CHANGELOG_DESKTOP.md",
          "https://docs.zen-browser.app/",
        ],
      },
      {
        id: "two-pages-side-by-side",
        name: "Two pages side by side",
        values: ["verified", "verified", "verified"],
        note: "Zen: up to four.",
        sources: [
          "https://www.google.com/chrome/",
          "https://github.com/brave/brave-browser/blob/a69e968e22508e8bcf3fa83f10d2f2eb3cdd2e74/CHANGELOG_DESKTOP.md",
          "https://docs.zen-browser.app/user-manual/split-view",
        ],
      },
      {
        id: "the-original-ublock-origin",
        name: "The original uBlock Origin",
        values: ["missing", "verified", "verified"],
        note: "Brave: from Brave’s own settings. Zen offers to install the full uBlock Origin during setup.",
        sources: [
          "https://developer.chrome.com/docs/extensions/develop/migrate/mv2-deprecation-timeline",
          "https://brave.com/blog/brave-shields-manifest-v3/",
          "https://github.com/zen-browser/desktop/blob/1.27.1b/locales/en-US/browser/browser/zen-welcome.ftl#L26-L29",
        ],
      },
      {
        id: "built-in-ai-assistant",
        name: "Built-in AI assistant",
        values: ["verified", "verified", "missing"],
        note: "Google Chrome: Gemini. Brave: Leo. Zen turns off the chatbot that comes with Firefox.",
        sources: [
          "https://www.google.com/chrome/",
          "https://brave.com/leo/",
          "https://github.com/zen-browser/desktop/blob/1.27.1b/prefs/firefox/ai.yaml",
        ],
      },
    ],
  },
  feedback: [
    {
      name: "Google Chrome",
      love: "**People like that sites just work.** One person stays for password sync.",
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
    {
      name: "Brave",
      love: "**Pages without ads, and nothing to set up.**",
      miss: "**A simpler start.** Some turn off the extras first.",
      quotes: [
        {
          text: "I’ve seen zero ads since using Brave. it’s baked in you don’t even think about it",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=43262727",
        },
        {
          text: "happy using brave after disabling most of their own features",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=45374768",
        },
        {
          text: "crypto/wallets/coins/ads",
          source: "Hacker News, 2022",
          href: "https://news.ycombinator.com/item?id=31843333",
        },
      ],
    },
    {
      name: "Zen",
      love: "**The way it separates tabs you keep from tabs you don’t.**",
      miss: "**People want more speed and memory to spare.** Some find sites slow or unresponsive. Others say Zen uses a lot of RAM.",
      quotes: [
        {
          text: "a breath of fresh air",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=46530737",
        },
        {
          text: "I really want to like zen but every so often it eats all my RAM",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=48558610",
        },
      ],
    },
  ],
  questions: [
    [
      "Can I bring everything with me?",
      "Brave’s makers say it imports bookmarks from Chrome. Zen’s release notes say it imports Chrome bookmarks and history.\n\nIf you choose Zen, look for a Firefox version of each extension before you decide. **Start with your password manager and any work sign-in tool**, since those are the ones that can stop you.\n\nYou can also save the passwords in your Google Account to a file. In Chrome, open Google Password Manager, then Settings, and choose Download file beside Export Passwords. Anyone who opens that file can read it, so delete it once you’re done.\n\nYour phone is the part people forget. **If you want bookmarks and tabs to match everywhere, use the same browser on both.** Brave’s makers say it syncs with phones. Zen has no phone app, but its makers say it syncs through a free Mozilla account, which Firefox on your phone can use too.",
      "Google’s steps for exporting passwords",
      "https://support.google.com/chrome/answer/95606",
    ],
    [
      "What do they cost?",
      "All three browsers are free. Brave sells optional extras, including a VPN at $9.99 a month and Brave Origin for $59.99 once (free on Linux). Some Gemini features in Chrome need a paid Google AI plan.",
      "What Brave Origin costs",
      "https://brave.com/origin/",
    ],
    [
      "Will my Chrome extensions work in Brave?",
      "Yes. Brave installs them from the Chrome Web Store, and says any extension that works in Chrome works there too.",
      "Brave’s comparison with Chrome",
      "https://brave.com/compare/chrome-vs-brave/",
    ],
    [
      "Can I still use uBlock Origin?",
      "Not the original in Chrome. Brave offers it in its extension settings. Zen offers to install the full uBlock Origin during setup. Chrome users can install uBlock Origin Lite, which does less.",
      "Google’s timeline for older extensions",
      "https://developer.chrome.com/docs/extensions/develop/migrate/mv2-deprecation-timeline",
    ],
    [
      "What if a site breaks in Brave?",
      "Click the lion in the address bar and turn Shields off for that site. Turn them back on when you’re done.",
      "How Brave Shields work",
      "https://brave.com/shields/",
    ],
    [
      "Is Brave more private than Chrome?",
      "By default, yes. Brave says Shields blocks third-party ads and trackers by default and helps prevent fingerprinting. You’re still visible to any site you sign in to.",
      "How Brave Shields work",
      "https://brave.com/shields/",
    ],
    [
      "Can I use Chrome and Brave together?",
      "Yes. They keep separate profiles, so trying one doesn’t change the other.",
      "Brave’s comparison with Chrome",
      "https://brave.com/compare/chrome-vs-brave/",
    ],
  ],
  takeaway:
    "Stay with Chrome if your passwords, phone and work all run through a Google Account, or if an employer manages your browser.\n\nSwitch to Brave if you mostly want the ads gone. **It installs extensions from the Chrome Web Store**, and you can keep Chrome installed while you check the sites you depend on.\n\nSwitch to Zen if your real problem is too many tabs and you work mainly at a computer. If you stream video in your browser, check your services in version 1.28b or later first.",
  method:
    "Last updated December 2026. The feature table covers Google Chrome, Brave and Zen. We used the makers’ websites, documentation, release notes and public code, along with independent guides. We checked Zen’s profiles ourselves in Zen 1.27.1b on a Mac. Where we couldn’t find an answer there, we say so.\n\nA Gemini model helped sort the user reviews on this page. Its maker, Google, also makes Google Chrome.\n\nGoogle Chrome is a trademark of Google LLC. This guide isn’t endorsed by or affiliated with Google in any way.",
};
