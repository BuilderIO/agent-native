import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const arcAlternatives: AlternativesGuide = {
  slug: "arc",
  lead: "Arc is gone. You can’t sign in, and it no longer opens websites. If your spaces, pinned tabs and folders are still inside it, where can they go?",
  overview:
    "Zen comes closest to the way Arc worked, and it can bring your spaces across. Brave gives up more of that feel but keeps your Chrome extensions. **Whatever you choose, don’t delete Arc yet. You need it there to move your tabs.**",
  original: {
    intro:
      "The browser that put your tabs down the side and sorted them into spaces. **Its Mac and Windows apps stopped working on December 22, 2026.**",
    good: "**It made a tab something you keep or let go.** Pinned tabs stayed, the rest cleared themselves away, and each part of your life had its own space.",
    bad: "**It needed an account, and its maker moved on.** Active development stopped long before the end. A few people never got past the sign-up screen.",
    slides: [
      {
        src: "/store-preview/guides/arc/arc-library.webp",
        alt: "Arc, its Library panel, with Easels, Spaces and Boosts",
        caption:
          "Arc, its Library panel, with Easels, Spaces and Boosts. Picture by The Browser Company",
        source: "https://arc.net/",
        width: 2568,
        height: 1824,
      },
    ],
    review: {
      intro:
        "Arc treated a tab as something you keep or let go. Your tabs sat in a sidebar, sorted into a space for each part of your life, and the ones you ignored cleared themselves away. The Mac and Windows apps now open to a signed-out screen that can only save your tabs as a list of links.",
      good: [
        "**Old tabs tidied themselves.** Drag a tab above the line and it stayed. Leave it below and Arc put it away after a time you chose.",
        "**Links knew where to open.** You could send every GitHub link to your work space, for example, and it would always open there.",
        "**A quick look didn’t become another tab.** A link from your mail or another app opened in a small separate window, which you could keep or close.",
      ],
      bad: [
        "**It’s over.** Accounts closed on December 22, 2026, and there are no more updates. Its maker says it deletes personal data tied to an account within 30 days.",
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
      questions: [
        {
          q: "Can you rescue the passwords you saved in Arc?",
          a: "Yes, if Arc is still installed. Dia’s import brings them along. Zen’s code covers passwords too, but we couldn’t try it. The export on Arc’s signed-out screen leaves them out, so check your new browser before you remove Arc.",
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
          a: "No, but it’s from the same people and borrows a lot. Your spaces become profiles, folders become tab groups, and the rules that sent links to the right space come over too. The sidebar is there if you choose it.",
          sources: [["Arc’s farewell page", "https://arc.net/"]],
        },
      ],
    },
  },
  apps: {
    zen: {
      intro:
        "An open source browser built on Firefox, with a sidebar, spaces and link previews that Arc users will recognize.",
      good: "**Your old habits mostly still work.** Zen imports your spaces, pinned tabs, folders and the names you gave them. It keeps separate sign-ins for work and home, previews a link without leaving the page, and sends chosen sites to the right space.",
      bad: "**Your Chrome extensions stay behind**, because Zen uses Firefox add-ons. Netflix, Prime Video and similar services don’t play on Mac or Windows in the current release, though a fix has reached the preview version. There’s no phone app.",
      slides: [
        {
          src: "/store-preview/guides/arc/zen-gallery.webp",
          alt: "Zen, NASA’s Earth Observatory in one space",
          caption: "Zen, NASA’s Earth Observatory in one space",
        },
        {
          src: "/store-preview/guides/arc/zen-workspaces.webp",
          alt: "Zen, a second space for another project",
          caption: "Zen, a second space for another project",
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
          "Open Zen and much of it is where Arc left it: tabs in a sidebar, a space for each project, a link you can peek at without leaving the page. Underneath it’s Firefox, so your Chrome extensions and a few websites won’t carry over as neatly as your habits.",
        good: [
          "**It can bring your spaces across.** Pinned tabs, folders and the names you gave your tabs are part of the import, as long as Arc is still on your computer. We couldn’t try it ourselves, because Arc had already closed.",
          "**Links still go where they belong.** Pick a site and the space it should open in, as you did with Arc’s Air Traffic Control.",
          "**Quick looks stay quick.** From a pinned tab, a link to another site opens over the page, as Peek did. Links from other apps can open in a small window called Little Zen, much like Little Arc.",
        ],
        bad: [
          "**Your Chrome extensions stay behind.** Many have a Firefox version, but not all. One person who moved and stayed says the extensions are sometimes worse.",
          "**Streaming needs another browser for now.** Netflix, Disney+, Prime Video and Spotify’s web player don’t work in the current release on Mac or Windows. The maker’s notes say a fix is in the preview version.",
          "**Some sites don’t look or behave as they did.** One person used Zen for a year, then went back to Arc because interactive sites looked bad. Others complain about memory, though recent updates fixed several leaks.",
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
              ["Archive idle tabs", "https://www.agent-native.com/apps/mods"],
            ],
          },
          {
            q: "Do your separate work and personal sign-ins come across?",
            a: "Partly. They stay apart, but expect to sign in again, because we found nothing in Zen’s import that carries sign-ins over. Choose “All profiles” when Zen asks, and every profile except your main one gets its own container. They share one history and one set of extensions.",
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
            a: "Yes, by way of Firefox. There’s no Zen phone app, but sign in to the same free Mozilla account in Zen and in Firefox on your phone, and they share bookmarks, passwords and history.",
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
      good: "**Your extensions come with you, and sites behave the way they did in Arc.** Tabs can go down the side, two pages can share the window, and streaming works after you allow it once. It’s on your phone too.",
      bad: "**There are no spaces.** Named tab groups and separate profile windows cover part of the job. You may also want to hide extras such as a crypto wallet and rewards.",
      slides: [
        {
          src: "/store-preview/guides/google-chrome/brave-vertical.webp",
          alt: "Brave with its tabs down the side and in a named group",
          caption: "Brave with its tabs down the side and in a named group",
        },
        {
          src: "/store-preview/guides/google-chrome/brave-split.webp",
          alt: "Brave, two pages side by side",
          caption: "Brave, two pages side by side",
        },
        {
          src: "/store-preview/guides/google-chrome/brave-gallery.webp",
          alt: "Brave with its tabs along the top",
          caption: "Brave with its tabs along the top",
        },
        {
          src: "/store-preview/guides/google-chrome/brave-privacy.webp",
          alt: "Brave, what Shields blocked on this site",
          caption: "Brave, what Shields blocked on this site",
        },
      ],
      review: {
        intro:
          "Brave is the practical move. It runs on the same engine Arc did, so sites and extensions behave the way you’re used to. You can put your tabs down the side, but they’re ordinary tabs in groups. The feeling that Arc was organizing things for you is gone.",
        good: [
          "**You keep your Chrome extensions.** Brave uses the same Chrome Web Store as Arc. It also supplies the original uBlock Origin itself.",
          "**It’s on your phone as well.** Link your devices and they can share bookmarks, history, passwords and open tabs.",
          "**Streaming works.** Netflix and similar services play once you’ve allowed them. Brave asks the first time.",
        ],
        bad: [
          "**There are no spaces.** You can name a tab group for each project, but nothing gives each one a place of its own the way a space did.",
          "**Your Arc tabs have to be moved by hand.** Brave has no import for Arc’s spaces. You’d open the pages you need from Arc’s exported list of links and group them again.",
          "**The first new tab is busy.** You’ll see sponsored pictures, an invitation to a news feed and an offer for a VPN. All of it can be switched off.",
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
            a: "No, not even to sync. Arc made you sign up before you could browse. Brave gives you a private code that links your devices instead, and what they share is encrypted before it leaves each one.",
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
};
