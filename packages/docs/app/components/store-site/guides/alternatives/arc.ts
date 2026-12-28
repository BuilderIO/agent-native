import { clipSlide, zenScroll } from "../clips";
import type { AlternativesGuide } from "../types";
import { libraryOfCongress } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const arcAlternatives: AlternativesGuide = {
  slug: "arc",
  credits: [
    libraryOfCongress("https://www.loc.gov/item/2011630340/"),
    {
      text: "On our two sample pages, Brave’s Shields panel shows 5 items blocked on Harbor Ferries and 0 on Larkhollow Journal.",
    },
  ],
  lead: "**Your pinned Arc tabs can move to Zen, but the unpinned ones won’t follow.** Arc’s list of links can help you rebuild your tabs. It leaves out passwords.",
  quickTake:
    "**Zen** to keep Arc spaces, pinned tabs and link peeks. **Brave** for Chrome extensions and a phone app, groups rebuilt by hand. Keep **Arc** installed until sign-ins check out.",
  overview:
    "Zen says it can import your spaces, folders and pinned tabs. Brave lets you use Chrome extensions, but **spaces come back as tab groups you rebuild yourself**. **Arc’s own list of links is the fallback for both**, covering the tabs neither importer takes.",
  original: {
    intro:
      "Arc put tabs in a sidebar and sorted them into spaces. **The Mac and Windows apps have stopped working.**",
    good: "**It made a tab something you keep or let go.** Pinned tabs stayed, the rest cleared themselves away, and each part of your life had its own space.",
    bad: "**It needed an account, and its maker moved on.** Active development stopped long before the end. A few people never got past the sign-up screen.",
    slides: [],
    review: {
      intro:
        "**Arc’s self-tidying sidebar and spaces are what people miss**, and with the apps shut down, the job now is getting your tabs out.",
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
          emphasis: "it was a revelation when I first discovered it",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=50202097",
        },
        {
          kind: "good",
          text: "…I like how you can just drag tabs up and they will be saved (like Bookmarks, but I actually use it)",
          emphasis: "drag tabs up and they will be saved",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=45130715",
        },
        {
          kind: "bad",
          emphasis: "until they added the mandatory account requirement",
          text: "I was using Arc as my main browser until they added the mandatory account requirement.",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=43205014",
        },
        {
          kind: "bad",
          text: "I just couldn't get used to the layout with the tabs on the side instead of the top.",
          emphasis: "couldn't get used to the layout",
          source: "Hacker News, 2023",
          url: "https://news.ycombinator.com/item?id=37755051",
        },
      ],
      link: ["Visit Arc", "https://arc.net/"],
      questions: [
        {
          q: "Can you rescue the passwords you saved in Arc?",
          a: "**Possibly, but not from Arc’s list of links, which leaves them out.** The Browser Company says Dia can import them from an installed copy of Arc. Zen’s import code also covers passwords, but that import hasn’t been tried, so sign-ins may not come with you.",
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
          a: "**No.** The company says it can no longer identify or retrieve Arc users’ data, so what’s left is whatever Arc saved on your own computer.",
          sources: [["Arc’s farewell page", "https://arc.net/"]],
        },
        {
          q: "Is Dia just Arc with a new name?",
          a: "**No.** The Browser Company says Dia turns Arc spaces into profiles and folders into tab groups, and it brings over your rules for opening links. You can turn on a sidebar if you prefer it.",
          sources: [["Arc’s farewell page", "https://arc.net/"]],
        },
      ],
    },
  },
  apps: {
    zen: {
      keepsWindow: true,
      intro:
        "An open-source browser built on Firefox with **a sidebar, spaces and link previews** that Arc users will recognize.",
      good: "**Your projects can keep their spaces.** Zen says it imports Arc’s spaces, pinned tabs, folders and tab names. Zen says you can give each space its own sign-ins and open a link over the page you’re reading.",
      bad: "**Your Chrome extensions stay behind.** Zen uses Firefox add-ons and has no phone app. Two public Widevine test videos played in Zen 1.28b on a Mac. We didn’t try Netflix.",
      slides: [
        {
          src: "/store-preview/guides/arc/zen-spaces.webp",
          alt: "Zen’s Manage Spaces screen, showing a Personal space and a Work space with different tabs open in each",
          width: 1440,
          height: 900,
        },
        clipSlide(zenScroll),
      ],
      review: {
        intro:
          "**Zen is the closest thing to Arc you can still install**, as long as you can live without your Chrome extensions.",
        good: [
          "**Your pinned tabs can come with you.** Zen says it imports Arc spaces, pinned tabs, folders and tab names, though that import hasn’t been tried.",
          "**Links still go where they belong.** In Zen 1.28b on a Mac, clicking a matching link on a page switched us to the space we chose. Opening the same link from another app put it there in the background.",
          "**You can still peek at a link.** In a pinned tab, a link to another site opens over the page. Close the panel to return to what you were reading.",
          "**You can start with an ad blocker.** The full uBlock Origin can be installed during setup, preselected when available.",
        ],
        bad: [
          "**Your Chrome extensions stay behind.** Many have a Firefox version, but not all. One person who moved and stayed says the extensions are sometimes worse.",
          "**We haven’t tried Netflix itself in Zen.** A protected test video played in 1.28b on a Mac. Zen said protected video didn’t work in 1.27.1b.",
          "**Interactive sites looked wrong in Zen for one person who went back to Arc, and Zen sometimes uses up memory for another.**",
        ],
        quotes: [
          {
            kind: "good",
            text: "Can highly recommend it as a near drop-in replacement for Arc, albeit built on Firefox.",
            emphasis: "near drop-in replacement for Arc",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50201028",
          },
          {
            kind: "good",
            text: "Works phenomenal on my older machine (surprisingly). At first I turned my nose up at all of the mods, but now that I've tried some I'm hooked.",
            emphasis: "Works phenomenal on my older machine",
            source: "Flathub, 2026",
            url: "https://flathub.org/apps/app.zen_browser.zen",
          },
          {
            kind: "bad",
            text: "I really want to like zen but every so often it eats all my RAM.",
            emphasis: "every so often it eats all my RAM",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=48558610",
          },
          {
            kind: "bad",
            text: "Zen has a really nice ui and lots of QOL features, but unfortunately there's some issues with it not using hardware decoding, and missing support for codecs on fedora (where regular firefox seems to get them fine) This causes it to lag like crazy on some websites.",
            emphasis: "lag like crazy on some websites",
            source: "Flathub, 2026",
            url: "https://flathub.org/apps/app.zen_browser.zen",
          },
        ],
        questions: [
          {
            q: "Does Zen clear away old tabs like Arc did?",
            a: "**Not by itself.** Pinned tabs and loose tabs are kept apart, but the loose ones stay until you close them. Our Archive idle tabs mod finds the ones you haven’t used and puts them away once you agree.",
            sources: [
              [
                "Archive idle tabs",
                "https://www.agent-native.com/apps/mods/zen-tab-cleanup/",
              ],
            ],
          },
          {
            q: "How well does Zen keep work and personal browsing apart?",
            a: "**Well enough for sign-ins, but plan to sign in again.** Zen’s import code shows that choosing “All profiles” gives each extra Arc profile its own container. That keeps sign-ins separate, but the containers share history and extensions.",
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
            q: "How does Zen fit with your phone?",
            a: "**Only through Firefox.** Zen has no phone app, but its FAQ says you can share bookmarks, passwords and history with Firefox on your phone by using the same Mozilla account in both.",
            sources: [
              ["Zen’s FAQ on syncing", "https://docs.zen-browser.app/faq"],
            ],
          },
        ],
      },
    },
    brave: {
      intro:
        "An open-source browser on the same engine as Arc and Chrome, with **ad blocking and Chrome extensions built in**.",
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
          src: "/store-preview/guides/google-chrome/brave-shields.webp?v=6cf9374530",
          alt: "Brave with the Shields panel open over a local schedule page, showing Shields up, 5 trackers, ads, and more blocked, and the expanded advanced options",
          width: 1280,
          height: 800,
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
          "**Brave is the better choice if you can’t give up a Chrome extension or want the same browser on your phone**, but you’ll rebuild your spaces by hand.",
        good: [
          "**You can use the Chrome Web Store.** Brave also offers the original uBlock Origin in its own extension settings.",
          "**You can use Brave on your phone too.** Brave says linked devices can share bookmarks, history, passwords and open tabs.",
          "**You don’t need an extension to block ads.** Brave says Shields blocks third-party ads and trackers by default.",
        ],
        bad: [
          "**Work links open in containers only behind an experimental flag.** Brave can send a link to a container, but “Enable Traffic Control” is off by default, so you turn it on first.",
          "**Arc spaces don’t come across.** Arc’s list of links is the way back to the pages you need, rebuilt into Brave tab groups.",
          "**You may still see ads on the start page.** One person says that was enough to make them leave.",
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
            emphasis: "got annoyed by how slow it has become",
            text: "I've been using Brave Browser for personal use since maybe 2019, and just this week finally got annoyed by how slow it has become and have moved to Firefox.",
            source: "Mastodon, 2026",
            url: "https://mstdn.party/@zed/117405235511233951",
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
            q: "Do you need an account to use Brave?",
            a: "**No, not even to sync.** Brave says a private code links your devices, and each one encrypts what it shares before sending it.",
            sources: [
              [
                "How Brave’s sync works",
                "https://github.com/brave/brave-browser/wiki/Brave-Sync-v2",
              ],
            ],
          },
          {
            q: "Can you use Brave and ignore the crypto?",
            a: "**Yes.** The wallet and the rewards program do nothing until you turn them on. One person who has used Brave for years says they’ve never made a crypto transaction and the features don’t get in the way.",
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
        "Save Arc’s list of links before switching, and **check sign-ins before removing Arc**.",
      columns: [
        "Spaces and pinned tabs",
        "Passwords and saved links",
        "What to expect",
      ],
      rows: [
        {
          app: "Zen",
          cells: [
            {
              status: "verified",
              text: "Zen lists the import",
              source: "https://zen-browser.app/release-notes/",
            },
            {
              status: "verified",
              text: "In Zen’s import code",
              source: "https://zen-browser.app/release-notes/",
            },
            "Zen’s release notes and code describe importing spaces, pinned tabs, folders and tab names. **Unpinned tabs are skipped**, and Arc’s list of links covers them.",
          ],
        },
        {
          app: "Brave",
          cells: [
            { status: "missing", text: "Spaces aren’t imported" },
            {
              status: "missing",
              text: "No Arc import in its code",
              source:
                "https://github.com/brave/brave-core/blob/v1.101.67/common/importer/chrome_importer_utils.cc#L134-L266",
            },
            "Open the pages you need from Arc’s list of links and put them into tab groups yourself. **The list leaves passwords out.** You can install your Chrome extensions again from the same store.",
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
