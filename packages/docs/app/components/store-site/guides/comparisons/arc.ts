import { browserTrial } from "../browser-performance";
import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const arcNote =
  "Arc wasn’t timed here, so these grades don’t say how they compare with Arc.";

export const arc: GuideData = {
  slug: "arc",
  trial: {
    ...browserTrial,
    gradeNotes: {
      Zen: arcNote,
      Brave: arcNote,
    },
  },
  gridIntro:
    "**Zen feels closer to Arc**, matching its spaces, tab folders, link previews and Arc import.\n\nBrave keeps Chrome extensions and phone apps working, but you rebuild your spaces as tab groups and lose automatic tab archiving.",
  grid: {
    apps: ["Arc", "Zen", "Brave"],
    rows: [
      {
        id: "a-space-for-each-project",
        name: "A space for each project",
        values: ["verified", "verified", "partial"],
        note: "Brave: Named tab groups.",
        sources: [
          "https://resources.arc.net/hc/en-us/articles/44413129117591-Move-from-Arc-to-Dia",
          "https://docs.zen-browser.app/user-manual/workspaces",
          "https://github.com/brave/brave-browser/blob/master/CHANGELOG_DESKTOP.md",
        ],
      },
      {
        id: "different-sign-ins-side-by-side",
        name: "Different sign-ins side by side",
        values: ["verified", "verified", "partial"],
        note: "Brave has containers, but they’re off by default. You can also use a second profile window.",
        sources: [
          "https://resources.arc.net/hc/en-us/articles/44413129117591-Move-from-Arc-to-Dia",
          "https://docs.zen-browser.app/user-manual/workspaces",
          "https://github.com/brave/brave-browser/blob/master/CHANGELOG_DESKTOP.md",
        ],
      },
      {
        id: "folders-for-tabs",
        name: "Folders for tabs",
        values: ["verified", "verified", "partial"],
        note: "Brave: Tab groups.",
        sources: [
          "https://resources.arc.net/hc/en-us/articles/44413577819159-Arc-Sunset-Frequently-Asked-Questions",
          "https://zen-browser.app/release-notes/",
          "https://github.com/brave/brave-browser/blob/master/CHANGELOG_DESKTOP.md",
        ],
      },
      {
        id: "peek-at-a-link-without-leaving-the-page",
        name: "Peek at a link without leaving the page",
        values: ["verified", "verified", "partial"],
        note: "Zen: It’s called Glance. In Brave, we saw no preview when hovering, in the right-click menu or with Shift-click, but Brave can open a link beside the page in split view. We didn’t test Option-click or middle-click.",
        sources: [
          "https://resources.arc.net/hc/en-us/articles/44413577819159-Arc-Sunset-Frequently-Asked-Questions",
          "https://docs.zen-browser.app/user-manual/glance",
          "https://brave.com/whats-new/desktop/",
        ],
      },
      {
        id: "chrome-extensions",
        name: "Chrome extensions",
        values: ["verified", "missing", "verified"],
        note: "Zen: It uses Firefox add-ons.",
        sources: [
          "https://resources.arc.net/hc/en-us/articles/44413577819159-Arc-Sunset-Frequently-Asked-Questions",
          "https://docs.zen-browser.app/faq",
          "https://brave.com/compare/chrome-vs-brave/",
        ],
      },
      {
        id: "old-tabs-cleared-away",
        name: "Old tabs cleared away",
        values: ["verified", "mod", "missing"],
        note: "Zen: Archive idle tabs. We searched Brave’s settings for “archive”, “close” and “inactive” and found no option that closes or archives old tabs by itself. Memory Saver frees a tab’s memory but keeps the tab.",
        tested: [2],
        sources: [
          "https://news.ycombinator.com/item?id=38147071",
          "https://www.agent-native.com/apps/mods/zen-tab-cleanup/",
          "",
        ],
        mod: "Archive idle tabs",
      },
      {
        id: "pinned-tabs-that-stay-put",
        name: "Pinned tabs that stay put",
        values: ["verified", "verified", "partial"],
        sources: [
          "https://resources.arc.net/hc/en-us/articles/44413129117591-Move-from-Arc-to-Dia",
          "https://zen-browser.app/release-notes/",
          "https://github.com/brave/brave-core/pull/41994",
        ],
        note: "Brave: The close shortcut also closes a pinned tab. A change is on the way.",
      },
      {
        id: "links-that-open-in-the-right-space",
        name: "Links that open in the right space",
        values: ["verified", "verified", "partial"],
        sources: [
          "https://resources.arc.net/hc/en-us/articles/44413577819159-Arc-Sunset-Frequently-Asked-Questions",
          "https://zen-browser.app/release-notes/",
          "",
        ],
        tested: [1, 2],
        note: "Brave: only behind an experimental flag that’s off by default. One rule sent our test link to the right container.",
      },
      {
        id: "two-pages-side-by-side",
        name: "Two pages side by side",
        values: ["verified", "verified", "verified"],
        note: "Zen: up to four.",
        sources: [
          "https://resources.arc.net/hc/en-us/articles/44413577819159-Arc-Sunset-Frequently-Asked-Questions",
          "https://docs.zen-browser.app/user-manual/split-view",
          "https://github.com/brave/brave-browser/blob/master/CHANGELOG_DESKTOP.md",
        ],
      },
      {
        id: "change-how-a-site-looks",
        name: "Change how a site looks",
        values: ["verified", "verified", "partial"],
        note: "Zen: It’s also called Boosts. Brave: with an extension.",
        sources: [
          "https://www.engadget.com/the-arc-internet-browser-lets-you-customize-or-vandalize-any-website-130010555.html",
          "https://zen-browser.app/release-notes/",
          "https://brave.com/compare/chrome-vs-brave/",
        ],
      },
      {
        id: "netflix-and-other-protected-video",
        name: "Protected video (DRM test)",
        values: ["unknown", "verified", "verified"],
        note: "A protected test video played in Zen 1.28b and in Brave 1.101.68 on a Mac. Brave needed Widevine turned on first. We didn’t try Netflix itself. Zen said protected video didn’t work in 1.27.1b. Arc couldn’t be tested: a new install of Arc 1.178.2 on a Mac showed only a closing message, with no way to sign in.",
        reasons: ["Arc has shut down"],
        shown: [0],
        tested: [1, 2],
        sources: [
          "",
          "https://github.com/zen-browser/desktop/releases/tag/1.28b",
          "https://brave.com/blog/native-arm64-windows-support/",
        ],
      },
      {
        id: "iphone-and-android-app",
        name: "iPhone and Android app",
        values: ["verified", "missing", "verified"],
        sources: [
          "https://resources.arc.net/hc/en-us/articles/25482329571479-Arc-for-iOS-Android-Arc-Search",
          "https://docs.zen-browser.app/faq",
          "https://brave.com/compare/chrome-vs-brave/",
        ],
        note: "",
      },
      {
        id: "your-arc-spaces-imported",
        name: "Your Arc spaces, imported",
        values: ["unknown", "verified", "missing"],
        note: "On a Mac, Zen 1.28b offered Arc as an import source, with spaces and pinned tabs. Brave 1.101.68 offered only Google Chrome and a bookmarks file. We couldn’t move real spaces, because a new Arc install won’t let you sign in. Arc: this was about leaving Arc, so it doesn’t apply.",
        reasons: ["Arc has shut down"],
        shown: [0],
        tested: [2],
        sources: [
          "",
          "https://zen-browser.app/release-notes/",
          "https://github.com/brave/brave-core/blob/v1.101.67/common/importer/chrome_importer_utils.cc#L227-L266",
        ],
      },
    ],
  },
  feedback: [
    {
      name: "Arc",
      love: "**The way it thought about tabs.**",
      miss: "**One person dislikes tabs disappearing during long projects.**",
      quotes: [
        {
          text: "It was a revelation when I first discovered it",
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
          emphasis: "too many long running projects",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=38147071",
        },
      ],
    },
    {
      name: "Zen",
      love: "**It feels like Arc.**",
      miss: "**Speed, and sites that look right.** Zen runs on Firefox’s engine, which some sites handle less well.",
      quotes: [
        {
          text: "a near drop-in replacement for Arc, albeit built on Firefox",
          emphasis: "near drop-in replacement for Arc",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50201028",
        },
        {
          text: "Works phenomenal on my older machine (surprisingly). At first I turned my nose up at all of the mods, but now that I've tried some I'm hooked.",
          emphasis: "Works phenomenal on my older machine",
          source: "Flathub, 2026",
          href: "https://flathub.org/apps/app.zen_browser.zen",
        },
        {
          text: "I like the UX, even more than Arc in many places. But it is just too slow for me on an M1 Max",
          emphasis: "it is just too slow for me",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=44954982",
        },
        {
          text: "almost all interactive websites look bad on the Firefox engine",
          emphasis: "interactive websites look bad on the Firefox engine",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=46300305",
        },
      ],
    },
    {
      name: "Brave",
      love: "**Familiar ground**, and extensions that keep working.",
      miss: "**A simpler start.**",
      quotes: [
        {
          text: "I settled on Brave for now because I won't give up uBlock Origin",
          emphasis: "I won't give up uBlock Origin",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=45383563",
        },
        {
          text: "happy using brave after disabling most of their own features",
          emphasis: "disabling most of their own features",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=45374768",
        },
        {
          text: "I've been using Brave Browser for personal use since maybe 2019, and just this week finally got annoyed by how slow it has become and have moved to Firefox.",
          emphasis: "got annoyed by how slow it has become",
          source: "Mastodon, 2026",
          href: "https://mstdn.party/@zed/117405235511233951",
        },
      ],
    },
  ],
  questions: [
    [
      "What should I do before I delete Arc?",
      "**Keep Arc installed while you move.** The maker has closed every account and says it deletes personal data within 30 days, but what Arc saved on your device stays there. Import into your new browser, choosing “All profiles” in Zen if you kept separate Arc profiles. Then open Arc once: its signed-out screen can still export your tabs as a list of links, so save that too.\n\n**Anything that lived only in your Arc account may already be out of reach.** If your work was in Easels, look for copies you shared or saved elsewhere, because the list of links may not include them.",
      "The Browser Company’s notice",
      "https://arc.net/",
    ],
    [
      "Will my spaces really come across?",
      "Zen says it can import them from an installed copy of Arc, along with pinned tabs, folders and renamed tabs. That import hasn’t been tried, because Arc had already closed. **Tabs you hadn’t pinned stay behind**, so pick those up from the list of links. Folders more than five levels deep get flattened, and Favorites become Essentials, Zen’s row of sites that stay at the top.\n\nBrave’s Mac importer doesn’t bring Arc spaces over, so rebuild each project as a tab group from Arc’s list of links. Set aside some time. It’s a fair moment to let old tabs go.",
      "Zen’s release notes",
      "https://zen-browser.app/release-notes/",
    ],
    [
      "What about Dia?",
      "**Dia is the browser Arc’s maker built to replace it.** The Browser Company says Dia can import passwords, history, spaces, folders, pinned tabs and extensions, turning spaces into profiles. It’s free without its AI features, with paid plans from $10 a month, and isn’t open source so it isn’t graded here.",
      "Dia’s plans",
      "https://www.diabrowser.com/pricing",
    ],
    [
      "Can I still use Arc?",
      "**No.** It stopped working on Mac and Windows on December 22, 2026, and accounts are closed. Arc Search still runs on iPhone as a basic browser, while the Android version has left the Play Store (export open tabs from its settings if you still have it).",
      "The Browser Company’s notice",
      "https://arc.net/",
    ],
    [
      "Can I still get my tabs out?",
      "**Yes, if Arc is still installed.** Import into Zen or Dia, then open Arc and export its list of links too.",
      "The Browser Company’s notice",
      "https://arc.net/",
    ],
    [
      "Is Zen made by the same people as Arc?",
      "**No.** It’s an independent open-source project built on Firefox. Dia comes from Arc’s maker.",
      "Zen’s source",
      "https://github.com/zen-browser/desktop",
    ],
    [
      "Will Zen close too?",
      "**Nobody can promise it won’t**, but its source is public so others could carry it on, which was never possible with Arc.",
      "Zen’s source",
      "https://github.com/zen-browser/desktop",
    ],
    [
      "What replaces Boosts?",
      "**Zen has its own feature called Boosts** for changing how a site looks. Expect to make yours again, because Boosts aren’t in the list of what Zen imports from Arc.",
      "Zen’s release notes",
      "https://zen-browser.app/release-notes/",
    ],
  ],
  takeaway:
    "**Choose Zen first** if spaces, pinned tabs and link previews were the reason you used Arc.\n\n**Choose Brave** if you depend on a Chrome extension or want the same browser on your phone.\n\n**Consider Dia** if passwords and extensions matter most. The Browser Company says Dia imports both from Arc. We didn’t test or time that transfer.",
  method:
    "Last updated December 2026. The feature table covers Arc, Zen and Brave. Its answers come from the makers’ websites, documentation, release notes and public code, and from published reports about Arc. We tested Brave 1.101.68 ourselves on December 23, 2026 for old tabs, link previews and opening links in a chosen space. We tried Zen’s Glance in Zen 1.27.1b ourselves on December 23, 2026: Shift-click opened our test link over the page. In Zen 1.28b on a Mac, we used a script to create a space and a rule matching part of a web address. We checked where links opened, without setting up the rule through Settings. We couldn’t confirm what happens when you click a nonmatching link inside a page. On December 27 we also played public Widevine test videos on a Mac in Zen 1.28b, a later release than the 1.27.1b build we reviewed, and in Brave 1.101.68. Everything about Arc’s closing comes from its maker’s site, read on the day it closed. Arc had already closed, so we couldn’t try moving real Arc spaces into Zen. The compatibility grade measures whether edited bookmark titles and folders survived export and import across 20 project links. We left bookmarks and syncing between computers out of the feature table, because we couldn’t check them in Arc. What Zen imports comes from its release notes and source code. The list reflects what some Arc users want, like bringing Arc spaces over, so these grades differ from the ones on our Chrome page. The video check covers Mac only. Brave’s no for Arc spaces comes from the Mac import code in version 1.101.67. We also opened the import windows in Zen 1.28b and Brave 1.101.68. Two rows give Arc no points. We couldn’t verify Netflix playback, and importing spaces from Arc only applies to browsers you switch to.",
};
