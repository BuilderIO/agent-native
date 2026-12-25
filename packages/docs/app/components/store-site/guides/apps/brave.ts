import { browserPerformance } from "../browser-performance";
import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const brave: AppGuide = {
  id: "brave",
  name: "Brave",
  path: "/apps/reviews/brave/",
  title: "Brave Browser review 2027: Is it worth switching from Chrome?",
  description:
    "Brave suits Chrome users who want built-in ad blocking and access to the Chrome Web Store. Keep Chrome if you rely on Google to sync your devices.",
  intro:
    "Brave promises to block third-party ads while letting you keep your Chrome extensions. What happens to the passwords and open tabs you’ve been sharing through your Google Account?",
  performance: browserPerformance.summary,
  edition:
    "December 2026 · Brave 1.101.67 for Mac · Based on documentation, plus our speed test of 1.101.68",
  choice:
    "A free, open-source browser that works like Chrome, with ad blocking",
  reason:
    "Brave blocks third-party ads from the start and takes Chrome extensions.",
  slides: [
    {
      src: "/store-preview/guides/google-chrome/brave-tabs.webp",
      alt: "Brave with five tabs down the left sidebar, showing an invented magazine called Larkhollow Journal with photos of a lake, a mountain peak and a coastal lighthouse",
      width: 1440,
      height: 900,
    },
  ],
  headline: "What can I keep from Chrome?",
  body: "**You can keep your Chrome extensions.** Brave also offers familiar ways to organize your tabs, from named groups to a sidebar.",
  result:
    "Extensions install directly from the Chrome Web Store (documented, not tested).",
  snag: "Brave won’t sync your passwords or tabs through your Google Account. It uses its own sync service.",
  notes: {
    "chrome-web-store-extensions":
      "Brave lets you install extensions from the Chrome Web Store.",
    "google-account-passwords-bookmarks-and-tabs":
      "Brave links devices with a private code.",
    "ads-blocked-from-the-start":
      "Chrome blocks only very intrusive ads. Brave blocks third-party ads.",
    "the-original-ublock-origin":
      "Brave supplies its own copy of the extension.",
    "built-in-ai-assistant": "Chrome has Gemini. Brave has Leo.",
    "netflix-and-other-protected-video":
      "Prompts to install Widevine for protected video such as Netflix (documented; not tested with a Netflix account).",
    "sync-between-computers":
      "Chrome uses a Google Account. Brave uses a private sync code.",
    "vertical-tabs": "Both browsers offer a sidebar for tabs.",
    "two-pages-side-by-side": "Both browsers support split view.",
  },
  comparison: "Features",
  tradeoff:
    "Brave offers Chrome Web Store extensions and built-in ad blocking. To share passwords and open tabs with your phone, you’ll need Brave there too.",
  compatibility: {
    heading: "Moving over from Chrome",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Your Google Account won’t carry your passwords and tabs into Brave, so plan for that before you switch.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Chrome bookmarks",
          cells: [
            { status: "unknown", text: "Import documented" },
            "Brave’s documentation says it imports Chrome bookmarks; we didn’t test importing them.",
          ],
        },
        {
          app: "Chrome extensions",
          cells: [
            { status: "unknown", text: "Documented, not tested" },
            "Brave says you can install extensions from the Chrome Web Store. It also offers its own copy of uBlock Origin.",
          ],
        },
        {
          app: "Saved passwords",
          cells: [
            { status: "unknown", text: "Export from Chrome" },
            "Google’s guide explains how to export passwords from Chrome. Anyone who opens the file can read them, so delete it when you’re done.",
          ],
        },
        {
          app: "Google Account sync",
          cells: [
            { status: "missing", text: "Not supported" },
            "Brave uses its own private sync code instead of Google; install Brave on your phone to share tabs and passwords.",
          ],
        },
      ],
      caption:
        "Based on Brave 1.101.67 and Google Chrome documentation; we didn’t try moving a Chrome profile.",
    },
    body: "**Keep Chrome installed until you can open your saved sites and sign in to them from Brave.**",
    evidence: {
      label: "Google’s steps for exporting passwords",
      href: "https://support.google.com/chrome/answer/95606",
    },
  },
  takeaway:
    "**Try Brave if you like Chrome’s layout and want fewer ads.** Keep Chrome installed while you check your sign-ins and the sites you use at work.\n\nStay with Chrome if your employer manages it or if you want your phone and computer to keep sharing tabs through Google.\n\nTry Zen if you want a separate space for each project and can use Firefox add-ons.",
  feedback:
    "This review compares Brave with Google Chrome. The Arc guide uses a different checklist.",
  original: "google-chrome",
  studies: {},
  method: [
    [
      "Last updated December 2026. We compared Brave 1.101.67 and Google Chrome 159.0.8154.113 for Mac using the browsers’ documentation and release notes. Our answers about importing bookmarks, syncing devices and blocking ads come from Brave. We didn’t verify playback with a Netflix account.",
    ],
    [
      "A Gemini model helped sort the user reviews on this page. Its maker, Google, also makes Google Chrome.",
    ],
    [
      "Google Chrome is a trademark of Google LLC. This review isn’t endorsed by or affiliated with Google in any way.",
    ],
  ],
  credits: [
    {
      text: "Pictures of Brave 1.101.68 and Google Chrome 159.0.8154.113 show an invented local magazine called Larkhollow Journal (larkhollow.localhost). Brave’s Shields panel shows 0 blocked because it is our own local test page, not a measure of how much Brave blocks.",
    },
    {
      text: "Photo: Sunrise Over Moraine Lake by Andrew Svk, Unsplash License",
      href: "https://unsplash.com/photos/00VPCxkLBbo",
    },
    {
      text: "Photo: Matterhorn by Tingwei Zhang, Unsplash License, cropped",
      href: "https://unsplash.com/photos/majestic-snow-capped-matterhorn-peak-under-a-clear-blue-sky-3GQEHUHzghw",
    },
    {
      text: "Photo: Heceta Head Lighthouse, Carol M. Highsmith Archive, Library of Congress, cropped",
      href: "https://www.loc.gov/item/2011630340/",
    },
  ],
  stories: [
    {
      kind: "story",
      id: "can-i-bring-everything-from-chrome",
      heading: "Can I bring everything from Chrome?",
      blocks: [
        {
          text: [
            "Brave supports importing Chrome bookmarks and installing extensions from the Chrome Web Store (documented, not tested).",
          ],
        },
        {
          text: [
            "**You can keep Chrome while you try Brave.** Start with a few sites you use every day. Check that you can sign in and that your password manager works.",
          ],
        },
        {
          text: [
            "Your Google Account won’t keep the two browsers in sync. To share tabs and passwords with your phone, install Brave there and link devices with a private sync code.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "can-it-block-ads-without-any-setup",
      heading: "Can it block ads without any setup?",
      blocks: [
        {
          text: [
            "Yes. **There’s nothing to install.** Brave says Shields blocks third-party ads and trackers from the start. Click the lion in the address bar to see what it’s doing on the page you’re reading. The count here is 0 because this is our own test page, not a measure of how much Brave blocks.",
          ],
        },
        {
          images: [
            {
              label: "Brave",
              detail: "Shields on",
              src: "/store-preview/guides/google-chrome/brave-shields.webp",
              alt: "Brave with the Shields panel open over the local Larkhollow Journal page, showing Shields up and 0 trackers, ads, and more blocked",
              width: 1440,
              height: 900,
            },
            {
              label: "Brave",
              detail: "Advanced options",
              src: "/store-preview/guides/google-chrome/brave-shields-options.webp",
              alt: "Brave with Shields advanced options open over the local Larkhollow Journal page, showing controls for trackers and ads, HTTPS upgrades, scripts, fingerprinting and third-party cookies",
              width: 1440,
              height: 900,
            },
          ],
        },
        {
          text: [
            "If a page stops working, turn Shields off for that site and try again. Advanced options let you change one thing at a time, such as scripts or third-party cookies. For more control, Brave also offers its own copy of uBlock Origin, the blocker Chrome no longer runs.",
          ],
        },
        {
          text: [
            "You may meet more checks that you’re human. One person writes, ",
            {
              text: "“Many websites that didn't show me those captchas and Cloudflare protection layers now have started to pop up on a regular basis.”",
              href: "https://news.ycombinator.com/item?id=44597599",
            },
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "can-i-turn-off-the-crypto-and-the-sponsored-ads",
      heading: "Do I have to use the crypto features?",
      blocks: [
        {
          text: [
            "No. Its wallet and rewards program stay off until you turn them on (documented).",
          ],
        },
        {
          text: [
            "One person says turning off unwanted extras took ",
            {
              text: "“like 20 seconds”",
              href: "https://news.ycombinator.com/item?id=49520243",
            },
            ".",
          ],
        },
        {
          text: [
            "**The browser itself can still show ads.** One person left Brave over ads on the start page.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "can-i-put-my-tabs-down-the-side",
      heading: "Can I put my tabs down the side?",
      blocks: [
        {
          text: [
            "Yes. **You can switch between a sidebar and the familiar row at the top.** You can also name groups of tabs and put two pages side by side.",
          ],
        },
        {
          text: [
            "If you want a separate set of tabs for each project, see the ",
            {
              text: "Zen review",
              href: "/apps/reviews/zen/",
            },
            ".",
          ],
        },
      ],
    },
  ],
  questions: [
    [
      "Does Brave sync through Google?",
      "No. Brave uses its own sync for bookmarks, passwords and open tabs, linking devices with a private code instead of a Google Account.",
      "How Brave Sync works",
      "https://github.com/brave/brave-browser/wiki/Brave-Sync-v2",
    ],
    [
      "How do I move passwords saved in Chrome?",
      "Export your saved passwords from Chrome’s Password Manager as a plain-text file, import them into Brave, then delete the file right away since anyone who opens it can read every password.",
      "Google’s steps for exporting passwords",
      "https://support.google.com/chrome/answer/95606",
    ],
    [
      "Which ads does Brave block?",
      "Shields blocks third-party ads and trackers by default (documented), though not every ad disappears: one user left Brave over ads on its start page.",
      "How Brave Shields work",
      "https://brave.com/shields/",
    ],
    [
      "Will my Chrome extensions work?",
      "Extensions that work in Chrome install from the Chrome Web Store (documented, not tested), and Brave also supplies its own copy of uBlock Origin.",
      "Brave’s comparison with Chrome",
      "https://brave.com/compare/chrome-vs-brave/",
    ],
    [
      "Does Netflix work?",
      "Brave prompts to install Widevine for protected video like Netflix (documented; we didn’t test playback with a Netflix account).",
      "Brave on how it installs Widevine",
      "https://brave.com/blog/native-arm64-windows-support/",
    ],
  ],
  reports: [
    {
      name: "Brave",
      love: "**How little they have to think about it.**",
      miss: "**Fewer ads and interruptions.** One person left over ads on the splash screen. Another saw more checks that they were human.",
      quotes: [
        {
          text: "i've seen zero ads since using Brave. it's baked in you don't even think about it.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=43262727",
        },
        {
          text: "Many websites that didn't show me those captchas and Cloudflare protection layers now have started to pop up on a regular basis.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=44597599",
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
  ],
  verdict: {
    intro:
      "Brave has familiar tab groups and the same extension store as Chrome. **You can block third-party ads without installing a thing.** Before you switch, check how you’ll get to your saved passwords, especially on your phone.",
    good: [
      "**Ad blocking is on from the start.** Shields blocks third-party ads and trackers by default (documented).",
      "**You can still use the full uBlock Origin.** Chrome no longer runs it, while Brave keeps its own copy in extension settings for finer control alongside the Chrome Web Store.",
      "**You can bring your bookmarks.** Brave supports importing bookmarks from Chrome (documented); keep both browsers while you check the sites you depend on.",
      "**Your phone can keep up without an account.** Install Brave on your phone and link devices with a private code to sync bookmarks, passwords and open tabs (documented).",
    ],
    bad: [
      "**You may still see ads on the start page.** One person says that’s why they left. Its crypto wallet and rewards program stay off unless you turn them on.",
      "**Some sites ask for extra checks.** One user says sites that used to open straight away now ask them to prove they’re human.",
      "**Your Google Account won’t keep the two browsers in sync.** Make sure you can sign in to your work sites before you make Brave your main browser.",
      "**Tab groups only go so far.** You get named tab groups, along the top or down the side. If you want a separate place for each project, look at Zen.",
    ],
  },
};
