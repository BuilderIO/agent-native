import { browserPerformance } from "../browser-performance";
import { braveScroll, braveVerticalTabs, clipSlide } from "../clips";
import type { AppGuide } from "../types";
import { libraryOfCongress } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const brave: AppGuide = {
  id: "brave",
  name: "Brave",
  path: "/apps/reviews/brave/",
  quickTake:
    "**Brave** suits Chrome users who want built-in ad blocking and access to the Chrome Web Store. To sync devices, you’ll need to link them with a private code.",
  title: "Brave Browser review 2027: Is it worth switching from Chrome?",
  description:
    "Brave suits Chrome users who want built-in ad blocking and access to the Chrome Web Store. Keep Chrome if you rely on Google to sync your devices.",
  intro:
    "Brave is a Chrome-like browser with ad blocking built in. **Can it give you fewer ads without giving up your extensions, tabs and passwords?**",
  performance: browserPerformance.summary,
  edition:
    "December 2026 · Brave 1.101.67 for Mac · Based on documentation, plus our speed test of 1.101.68",
  choice: "A free Google Chrome alternative with built-in ad blocking",
  reason:
    "Brave says it blocks third-party ads from the start, and it takes Chrome extensions.",
  slides: [clipSlide(braveScroll)],
  hideOriginalGallery: true,
  headline: "What can I keep from Chrome?",
  body: "**Your tab groups can look much the same in Brave.** As in Chrome, you can name a group, move your tabs to a sidebar or put two pages side by side.",
  result: "Brave says you can install extensions from the Chrome Web Store.",
  snag: "Brave won’t sync your passwords or tabs through your Google Account. It uses its own sync service.",
  notes: {
    translate: "Chrome and Brave translate a whole page without an add-on.",
    profiles:
      "Chrome gives each profile its own bookmarks, passwords and extensions. Brave does the same.",
    "tab-groups": "Chrome and Brave call them tab groups.",
    "reading-list":
      "Chrome and Brave have a separate reading list for pages saved to read later.",
    "private-windows": "Brave: with an optional Tor window.",
    "chrome-web-store-extensions":
      "Brave says you can install extensions from the Chrome Web Store.",
    "google-account-passwords-bookmarks-and-tabs":
      "Brave links devices with a private code.",
    "ads-blocked-from-the-start":
      "Chrome blocks only very intrusive ads. Brave says Shields blocks third-party ads.",
    "the-original-ublock-origin":
      "Brave supplies its own copy of the extension.",
    "built-in-ai-assistant": "Chrome has Gemini. Brave has Leo.",
    "netflix-and-other-protected-video":
      "A protected test video played in Brave 1.101.68 on a Mac after we turned Widevine on. We didn’t try Netflix itself.",
    "sync-between-computers":
      "Chrome uses a Google Account. Brave uses a private sync code.",
    "vertical-tabs": "Both browsers offer a sidebar for tabs.",
    "two-pages-side-by-side": "Both browsers support split view.",
  },
  comparison: "Features",
  tradeoff:
    "**The biggest difference is what happens before you install an ad blocker.** Chrome filters out only the most intrusive ads, while Brave says Shields blocks third-party ads and trackers by default.",
  compatibility: {
    heading: "Moving over from Chrome",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Your Google Account won’t carry your passwords and tabs into Brave.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Chrome bookmarks",
          cells: [
            {
              status: "verified",
              text: "Brave’s code imports them",
              source:
                "https://github.com/brave/brave-core/blob/v1.101.67/common/importer/chrome_importer_utils.cc#L134-L266",
            },
            "**Brave imports Chrome bookmarks.** All three of our test bookmarks arrived with their folders.",
          ],
        },
        {
          app: "Chrome extensions",
          cells: [
            {
              status: "partial",
              text: "Web Store extensions only",
              source:
                "https://github.com/brave/brave-core/blob/v1.101.67/common/importer/chrome_importer_utils.cc#L134-L266",
            },
            "Brave says you can install extensions from the Chrome Web Store. It also offers its own copy of uBlock Origin.",
          ],
        },
        {
          app: "Saved passwords",
          cells: [
            {
              status: "partial",
              text: "By file, not direct import",
              source:
                "https://github.com/brave/brave-core/blob/v1.101.67/common/importer/chrome_importer_utils.cc#L134-L266",
            },
            "Google explains how to export passwords from Chrome. **Anyone who opens the file can read them, so delete it when you’re done.**",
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
      caption: "We didn’t try moving a Chrome profile.",
    },
    body: "**Keep Chrome installed until you can open your saved sites and sign in to them from Brave.**",
    evidence: {
      label: "Google’s steps for exporting passwords",
      href: "https://support.google.com/chrome/answer/95606",
    },
  },
  takeaway:
    "**Try Brave if you like Chrome’s layout and want fewer ads.** Brave’s Chrome importer didn’t offer passwords in our test. Keep Chrome handy for sign-ins or move passwords separately by CSV. Delete the readable file right after importing it.\n\nStay with Chrome if your employer manages it or if you want your phone and computer to keep sharing tabs through Google.\n\nTry Zen if you want a separate space for each project and can use Firefox add-ons.",
  feedback:
    "This review compares Brave with Google Chrome. The Arc guide uses a different checklist.",
  original: "google-chrome",
  studies: {},
  method: [
    [
      "Last updated December 2026. We compared Brave 1.101.67 and Google Chrome 159.0.8154.113 for Mac using the browsers’ documentation and release notes.",
    ],
    [
      "We tried importing bookmarks from made-up Chrome data. Our answers about syncing devices and blocking ads come from Brave. We played a protected test video in Brave 1.101.68 on a Mac, but didn’t try Netflix.",
    ],
    [
      "A Gemini model helped sort the user reviews on this page. Its maker, Google, also makes Google Chrome.",
    ],
    [
      "Google Chrome is a trademark of Google LLC. This review isn’t endorsed by or affiliated with Google in any way.",
    ],
  ],
  credits: [
    libraryOfCongress("https://www.loc.gov/item/2011630340/"),
    {
      text: "On our two sample pages, Brave’s Shields panel shows 5 items blocked on Harbor Ferries and 0 on Larkhollow Journal.",
    },
    {
      text: "Brave (MPL-2.0) for the start page picture.",
    },
  ],
  stories: [
    {
      kind: "story",
      id: "can-i-bring-everything-from-chrome",
      heading: "What carries over from Chrome?",
      blocks: [
        {
          text: [
            "**Brave says it can import your Chrome bookmarks.** You can install extensions from the Chrome Web Store.",
          ],
        },
        {
          text: [
            "**Your Google Account won’t keep the two browsers in sync.** To share tabs and passwords with your phone, install Brave there and link your devices with a private sync code.",
          ],
        },
        {
          text: [
            "You can keep Chrome installed alongside Brave while you switch.",
          ],
        },
        {
          images: [
            {
              label: "Brave (Linux)",
              detail: "Import options",
              src: "/store-preview/guides/google-chrome/brave-import-chrome.webp?v=9d1a025398",
              alt: "Brave on Linux with the Import bookmarks and settings dialog open for a sample Google Chrome Fieldnotes profile, with Browsing history, Favorites/Bookmarks and Extensions checked beside the Cancel and Import buttons, options shown only with Cancel clicked and no import completed",
              width: 1536,
              height: 1017,
            },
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
            "**There’s nothing extra to install.** Brave says Shields blocks third-party ads and trackers by default. On our two sample pages, the lion in the address bar reported five items blocked on Harbor Ferries and none on Larkhollow Journal.",
          ],
        },
        {
          text: ["You may still see ads on Brave’s own start page."],
        },
        {
          images: [
            {
              label: "Brave",
              detail: "Shields on",
              src: "/store-preview/guides/google-chrome/brave-shields.webp?v=6cf9374530",
              alt: "Brave with the Shields panel open over a local schedule page, showing Shields up, 5 trackers, ads, and more blocked, and the expanded advanced options",
              width: 1280,
              height: 800,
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
            "If a page stops working, turn Shields off for that site and try again. Advanced options let you change one thing at a time, such as scripts or third-party cookies.",
          ],
        },
        {
          text: [
            "For more control, Brave also offers its own copy of uBlock Origin, the blocker Chrome no longer runs.",
          ],
        },
        {
          text: [
            "One Brave user noticed more interruptions while browsing. They wrote, ",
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
            "**Brave says its wallet and rewards program stay off until you turn them on.**",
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
        {
          images: [
            {
              label: "Brave",
              detail: "Start page",
              src: "/store-preview/guides/google-chrome/brave-newtab.webp",
              alt: "Brave’s start page with a plain background and a search box. Stats below show 0 trackers and ads blocked, and a Rewards panel offers rewards that stay off until you start them",
              width: 1440,
              height: 900,
            },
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
            "**You can try a sidebar without giving up the top row for good.** Brave lets you switch back. Chrome offers both layouts too, so vertical tabs alone are a poor reason to move.",
          ],
        },
        {
          images: [
            {
              label: "Brave",
              src: "/store-preview/guides/google-chrome/brave-tabs.webp",
              alt: "Brave with five tabs down the left sidebar, showing an invented magazine called Larkhollow Journal with photos of a lake, a mountain peak and a coastal lighthouse",
              width: 1440,
              height: 900,
            },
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
      clip: braveVerticalTabs,
    },
  ],
  questions: [
    [
      "Does Brave sync through Google?",
      "**No, Brave syncs its own way.** It links devices with a private code for bookmarks, passwords and open tabs, instead of a Google Account.",
      "How Brave Sync works",
      "https://github.com/brave/brave-browser/wiki/Brave-Sync-v2",
    ],
    [
      "How do I move passwords saved in Chrome?",
      "**Export them from Chrome, import them into Brave, then delete the file.** Anyone who opens a plain-text password file can read every password in it.",
      "Google’s steps for exporting passwords",
      "https://support.google.com/chrome/answer/95606",
    ],
    [
      "Which ads does Brave block?",
      "**Brave says Shields blocks third-party ads and trackers by default.** Not every ad disappears: one user left Brave over ads on its start page.",
      "How Brave Shields work",
      "https://brave.com/shields/",
    ],
    [
      "Will my Chrome extensions work?",
      "**Brave installs extensions from the Chrome Web Store.** Individual extensions weren’t tested, so a password manager may not work there.",
      "Brave’s comparison with Chrome",
      "https://brave.com/compare/chrome-vs-brave/",
    ],
    [
      "Does Netflix work?",
      "**Turn on Widevine for protected video.** After we did, a protected test video played in Brave 1.101.68 on a Mac. We didn’t try Netflix itself.",
      "Brave on how it installs Widevine",
      "https://brave.com/blog/native-arm64-windows-support/",
    ],
  ],
  reports: [
    {
      name: "Brave",
      love: "**How little they have to think about it.**",
      miss: "**Fewer ads and interruptions.** One person left over ads on the splash screen. Another moved to Firefox after it grew slow.",
      quotes: [
        {
          text: "i've seen zero ads since using Brave. it's baked in you don't even think about it.",
          emphasis: "i've seen zero ads since using Brave",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=43262727",
        },
        {
          text: "Many websites that didn't show me those captchas and Cloudflare protection layers now have started to pop up on a regular basis.",
          emphasis: "Cloudflare protection layers now have started to pop up",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=44597599",
        },
        {
          text: "after they began to shove ads into the splash screen",
          emphasis: "began to shove ads into the splash screen",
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
          emphasis: "I keep my passwords synced over my Google Account",
          source: "Hacker News, 2019",
          href: "https://news.ycombinator.com/item?id=20049042",
        },
        {
          text: "would heat up my Mac a lot",
          emphasis: "would heat up my Mac a lot",
          source: "Hacker News, 2022",
          href: "https://news.ycombinator.com/item?id=31541688",
        },
        {
          text: "switched from chrome to edge so I can continue using ublock origin",
          emphasis: "switched from chrome to edge",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=48472663",
        },
      ],
    },
  ],
  verdict: {
    intro:
      "**Brave** brought over all three of our Chrome bookmarks with their folders intact. Keeping tabs and passwords in sync with a phone takes a separate step.",
    good: [
      "**Ad blocking is on from the start.** Brave says Shields blocks third-party ads and trackers without any setup.",
      "**You can still use the full uBlock Origin.** Chrome no longer runs it, while Brave keeps its own copy in extension settings for finer control alongside the Chrome Web Store.",
      "**You can bring your bookmarks.** Ours arrived from Chrome with their folders. Keep both browsers while you check the sites you depend on.",
      "**Your phone can keep up without an account.** Install Brave there and link your devices with a private code. Brave says that syncs bookmarks, passwords and open tabs.",
    ],
    bad: [
      "**You may still see ads on the start page.** One person says that’s why they left. Its crypto wallet and rewards program stay off unless you turn them on.",
      "**Some sites ask for extra checks.** One user says sites that used to open straight away now ask them to prove they’re human.",
      "**Your Google Account won’t keep the two browsers in sync.** Passwords and tabs don’t move through it.",
      "**Tab groups only go so far.** You get named tab groups, along the top or down the side. If you want a separate place for each project, look at Zen.",
    ],
  },
};
