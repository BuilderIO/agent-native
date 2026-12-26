import { clipSlide, zenScroll } from "../clips";
import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const arcAlternatives: AlternativesGuide = {
  slug: "arc",
  credits: [
    {
      text: "Zen picture: Both pages in this picture of Zen 1.27b are made up.",
    },
    {
      text: "Brave pictures: Taken in Brave 1.101.68 on an invented local magazine called Larkhollow Journal (larkhollow.localhost). The Shields panel shows 0 blocked because it is our own local test page, not a measure of how much Brave blocks.",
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
  lead: "Arc no longer opens websites on a Mac or Windows PC, but you may still have years of tabs on your computer. Can **Zen** or **Brave** bring back the way you worked?",
  overview:
    "Zen says it can import your spaces, folders and pinned tabs. Brave lets you use Chrome extensions, but spaces come back as tab groups you rebuild yourself. **Arc’s own list of links is the fallback for both**, covering the tabs neither importer takes.",
  original: {
    intro:
      "Arc put tabs in a sidebar and sorted them into spaces. **The Mac and Windows apps stopped working on December 22, 2026.**",
    good: "**It made a tab something you keep or let go.** Pinned tabs stayed, the rest cleared themselves away, and each part of your life had its own space.",
    bad: "**It needed an account, and its maker moved on.** Active development stopped long before the end. A few people never got past the sign-up screen.",
    slides: [
      {
        src: "/store-preview/guides/arc/arc-library.webp",
        alt: "Arc’s Library with Downloads selected and Easels, Spaces and Boosts in the sidebar",
        source: "https://arc.net/",
        width: 2568,
        height: 1824,
      },
    ],
    review: {
      intro:
        "Arc kept the sites you used every day above a line in the sidebar and cleared away the tabs below it. Its signed-out screen holds a list of links, a way to find pages again even if your new browser skips a tab.",
      good: [
        "**Old tabs tidied themselves.** Drag a tab above the line and it stayed. Leave it below and Arc put it away after a time you chose.",
        "**Links knew where to open.** You could send every GitHub link to your work space, for example, and it would always open there.",
        "**A quick look didn’t become another tab.** A link from your mail or another app opened in a small separate window, which you could keep or close.",
      ],
      bad: [
        "**Your account is closed.** The Browser Company says it deletes personal data tied to an account within 30 days. That leaves you with what Arc saved on your computer.",
        "**You needed an account just to browse.** Some people gave up at the sign-up screen, and one person who used it as their main browser left when it became required.",
        "**It stopped growing long before it closed.** The company had turned to its next browser. The Windows version lagged behind the Mac one, and Linux never got one.",
      ],
      quotes: [
        {
          kind: "good",
          text: "It's so conducive to the way my brain works, it's not an exaggeration when I say it was a revelation when I first discovered it.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=50202097",
        },
        {
          kind: "good",
          text: "…I like how you can just drag tabs up and they will be saved (like Bookmarks, but I actually use it)",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=45130715",
        },
        {
          kind: "bad",
          text: "I was using Arc as my main browser until they added the mandatory account requirement.",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=43205014",
        },
        {
          kind: "bad",
          text: "I just couldn't get used to the layout with the tabs on the side instead of the top.",
          source: "Hacker News, 2023",
          url: "https://news.ycombinator.com/item?id=37755051",
        },
      ],
      link: ["Visit Arc", "https://arc.net/"],
      questions: [
        {
          q: "Can you rescue the passwords you saved in Arc?",
          a: "Arc’s list of links leaves passwords out. The Browser Company says Dia can import them from an installed copy of Arc. Zen’s import code also covers passwords, but that import has not been tried here. Sign-ins need checking before Arc is removed.",
          sources: [
            ["Arc’s farewell page", "https://arc.net/"],
            [
              "Zen’s import code",
              "https://github.com/zen-browser/desktop/blob/1.27.1b/src/zen/migration/ZenProfileMigrators.sys.mjs",
            ],
            [
              "Firefox’s import code, which Zen uses",
              "https://github.com/mozilla-firefox/firefox/blob/FIREFOX_162_0_1_RELEASE/browser/components/migration/ChromeProfileMigrator.sys.mjs",
            ],
          ],
        },
        {
          q: "Can you ask for a copy of your Arc data?",
          a: "No. The company says it can no longer identify or retrieve Arc users’ data. What’s left is whatever Arc saved on your own computer.",
          sources: [["Arc’s farewell page", "https://arc.net/"]],
        },
        {
          q: "Is Dia just Arc with a new name?",
          a: "No. The Browser Company says Dia turns Arc spaces into profiles and folders into tab groups. It also brings over your rules for opening links. You can turn on a sidebar if you prefer it.",
          sources: [["Arc’s farewell page", "https://arc.net/"]],
        },
      ],
    },
  },
  apps: {
    zen: {
      intro:
        "An open source browser built on Firefox, with a sidebar, spaces and link previews that Arc users will recognize.",
      good: "**Your projects can keep their spaces.** Zen says it imports Arc’s spaces, pinned tabs, folders and tab names. You can give each space its own sign-ins and open a link over the page you’re reading.",
      bad: "**Your Chrome extensions stay behind.** Zen uses Firefox add-ons and has no phone app. Zen says protected video such as Netflix won’t play in the Mac and Windows release we reviewed.",
      slides: [
        {
          src: "/store-preview/apps/zen.webp",
          alt: "Two pages side by side in Zen, one with a photo of the whole Earth and one with the Earth above the Moon, and the tabs in a sidebar on the left",
          caption: "Both pages in this picture of Zen 1.27b are made up.",
          width: 2176,
          height: 1360,
          credit: {
            text: "Photos: The Blue Marble, NASA/Apollo 17 crew. Earthrise, NASA/Bill Anders. Public domain",
            href: "https://commons.wikimedia.org/wiki/File:The_Earth_seen_from_Apollo_17.jpg",
          },
        },
        clipSlide(zenScroll),
      ],
      review: {
        intro:
          "Zen will feel familiar: sidebar tabs, a space for each project and link previews without leaving the page. Underneath it’s Firefox, so Chrome extensions and a few websites won’t carry over as neatly as your habits.",
        good: [
          "**Your pinned tabs can come with you.** Zen’s release notes and code describe an import for spaces, pinned tabs, folders and tab names. Unpinned tabs are skipped, and Arc’s list of links covers them. We couldn’t try the import ourselves.",
          "**Links still go where they belong.** Zen’s release notes describe how to send a site to a chosen space, much like Arc’s Air Traffic Control.",
          "**You can still peek at a link.** In a pinned tab, a link to another site opens over the page. Close the panel to return to what you were reading.",
          "**You can start with an ad blocker.** The full uBlock Origin can be installed during setup, preselected when available.",
        ],
        bad: [
          "**Your Chrome extensions stay behind.** Many have a Firefox version, but not all. One person who moved and stayed says the extensions are sometimes worse.",
          "**Keep a second browser for Netflix.** Zen says Netflix, Disney+, Prime Video and Spotify’s web player don’t work in the Mac and Windows release we reviewed. Its notes put the fix in the preview version.",
          "**Check the sites you use every day.** One person went back to Arc because interactive sites looked wrong in Zen. Another says Zen sometimes uses up their memory.",
        ],
        quotes: [
          {
            kind: "good",
            text: "Can highly recommend it as a near drop-in replacement for Arc, albeit built on Firefox.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50201028",
          },
          {
            kind: "good",
            text: "…I switched to Zen and it was almost feature complete for what I needed and haven't looked back.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50755100",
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
            q: "Does Zen clear away old tabs like Arc did?",
            a: "Not by itself. Pinned tabs and loose tabs are kept apart, but the loose ones stay until you close them. Our Archive idle tabs mod finds the ones you haven’t used and puts them away once you agree.",
            sources: [
              [
                "Archive idle tabs",
                "https://www.agent-native.com/apps/mods/zen-tab-cleanup/",
              ],
            ],
          },
          {
            q: "Do your separate work and personal sign-ins come across?",
            a: "Plan to sign in again. Zen’s import code shows that choosing “All profiles” gives each extra Arc profile its own container. That keeps sign-ins separate, but the containers share history and extensions.",
            sources: [
              [
                "Zen’s import code",
                "https://github.com/zen-browser/desktop/blob/1.27.1b/src/zen/migration/ZenProfileMigrators.sys.mjs",
              ],
              [
                "Zen on workspaces and containers",
                "https://docs.zen-browser.app/user-manual/workspaces",
              ],
            ],
          },
          {
            q: "Can Zen share anything with your phone?",
            a: "Zen has no phone app. Its FAQ says you can share bookmarks, passwords and history with Firefox on your phone by using the same Mozilla account in both.",
            sources: [
              ["Zen’s FAQ on syncing", "https://docs.zen-browser.app/faq"],
            ],
          },
        ],
      },
    },
    brave: {
      intro:
        "An open source browser on the same engine as Arc and Chrome, with ad blocking built in.",
      good: "**You can install Chrome extensions again.** Brave also lets you put tabs down the side and open two pages side by side.",
      bad: "**You’ll need to rebuild your spaces on Mac.** Brave’s code lists what its Mac importer brings over, and Arc spaces aren’t on it. You can group your tabs by project instead.",
      slides: [
        {
          src: "/store-preview/guides/google-chrome/brave-tabs.webp",
          alt: "Brave with five tabs down the left sidebar, showing an invented magazine called Larkhollow Journal with photos of a lake, a mountain peak and a coastal lighthouse",
          width: 1440,
          height: 900,
        },
        {
          src: "/store-preview/guides/google-chrome/brave-shields.webp",
          alt: "Brave with the Shields panel open over the local Larkhollow Journal page, showing Shields up and 0 trackers, ads, and more blocked",
          width: 1440,
          height: 900,
        },
        {
          src: "/store-preview/guides/google-chrome/brave-shields-options.webp",
          alt: "Brave with Shields advanced options open over the local Larkhollow Journal page, showing controls for trackers and ads, HTTPS upgrades, scripts, fingerprinting and third-party cookies",
          width: 1440,
          height: 900,
        },
      ],
      review: {
        intro:
          "If a Chrome extension is the one thing you can’t give up, Brave lets you install it from the same store Arc used. You can put your tabs down the side and group them by project.",
        good: [
          "**You can use the Chrome Web Store.** Brave also offers the original uBlock Origin in its own extension settings.",
          "**You can use Brave on your phone too.** Brave says linked devices can share bookmarks, history, passwords and open tabs.",
          "**You don’t need an extension to block ads.** Brave says Shields blocks third-party ads and trackers by default.",
        ],
        bad: [
          "**Check how you open work links.** Brave can send a link to a container, but only after you turn on its experimental “Enable Traffic Control” flag, which is off by default.",
          "**Arc spaces don’t come across.** Arc’s list of links is the way back to the pages you need, rebuilt into Brave tab groups.",
          "**You may still see ads on the start page.** One person says that was enough to make them leave.",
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
            q: "Do you need an account to use Brave?",
            a: "No. Brave says you can even sync without an account. A private code links your devices, and each one encrypts what it shares before sending it.",
            sources: [
              [
                "How Brave’s sync works",
                "https://github.com/brave/brave-browser/wiki/Brave-Sync-v2",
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
  },
  compatibility: {
    heading: "Can you bring your Arc tabs and setup?",
    table: {
      takeaway:
        "Save Arc’s list of links before switching, and check sign-ins before removing Arc.",
      columns: [
        "Spaces and pinned tabs",
        "Passwords and saved links",
        "What to expect",
      ],
      rows: [
        {
          app: "Zen",
          cells: [
            { status: "unknown", text: "Described by Zen, not tried" },
            { status: "unknown", text: "In its import code, not tried" },
            "Zen’s release notes and code describe importing spaces, pinned tabs, folders and tab names. Unpinned tabs are skipped, and Arc’s list of links covers them.",
          ],
        },
        {
          app: "Brave",
          cells: [
            { status: "missing", text: "Spaces aren’t imported" },
            { status: "unknown", text: "Not confirmed" },
            "Open the pages you need from Arc’s list of links and put them into tab groups yourself. The list leaves passwords out. You can install your Chrome extensions again from the same store.",
          ],
        },
      ],
    },
    body: "**Keep Arc installed until you’ve checked your new browser.** Zen imports from an installed copy of Arc.",
    evidence: {
      label: "Zen’s migration code",
      href: "https://github.com/zen-browser/desktop/blob/1.27.1b/src/zen/migration/ZenProfileMigrators.sys.mjs",
    },
  },
};
