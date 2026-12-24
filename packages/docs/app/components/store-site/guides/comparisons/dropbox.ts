import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const dropbox: GuideData = {
  slug: "dropbox",
  gridIntro:
    "Both keep a folder matched across computers, work offline and let you choose what goes where. **Dropbox pulls ahead when other people are involved.** Syncthing pulls ahead on privacy and space.",
  grid: {
    apps: ["Dropbox", "Syncthing"],
    rows: [
      {
        id: "a-copy-online-even-with-your-computers-off",
        name: "A copy online, even with your computers off",
        values: ["verified", "missing"],
        sources: [
          "https://www.dropbox.com/features/sync",
          "https://docs.syncthing.net/users/faq.html",
        ],
        note: "",
      },
      {
        id: "a-download-link-for-anyone",
        name: "A download link for anyone",
        values: ["verified", "missing"],
        sources: [
          "https://help.dropbox.com/share/share-outside-dropbox",
          "https://github.com/syncthing/syncthing/blob/v2.2.0/README.md",
        ],
        note: "Syncthing shares folders between paired devices. A client can’t download a file just by opening a link.",
      },
      {
        id: "work-offline",
        name: "Work offline",
        values: ["verified", "verified"],
        sources: [
          "https://help.dropbox.com/sync/access-files-offline",
          "https://docs.syncthing.net/users/faq.html",
        ],
        note: "Syncthing keeps a local copy. You can work on it offline and sync changes when the devices reconnect.",
      },
      {
        id: "earlier-versions-and-deleted-files",
        name: "Earlier versions and deleted files",
        values: ["verified", "partial"],
        note: "Dropbox: 30 days on Basic. Syncthing: You turn it on, and it saves only changes that come from other devices.",
        sources: [
          "https://help.dropbox.com/delete-restore/version-history-overview",
          "https://docs.syncthing.net/users/versioning.html",
        ],
      },
      {
        id: "share-without-letting-others-make-changes",
        name: "Share without letting others make changes",
        values: ["verified", "verified"],
        note: "Syncthing: between paired devices. Their edits never reach your copy.",
        sources: [
          "https://help.dropbox.com/share/share-outside-dropbox",
          "https://docs.syncthing.net/users/foldertypes.html",
        ],
      },
      {
        id: "files-that-stay-online-until-you-open-them",
        name: "Files that stay online until you open them",
        values: ["verified", "missing"],
        sources: [
          "https://help.dropbox.com/sync/make-files-online-only",
          "https://docs.syncthing.net/users/contrib.html",
        ],
        note: "Syncthing: No online-only files. Synctrain, a separate Mac app, lets you download only the files you choose. We haven’t tried it.",
      },
      {
        id: "choose-what-each-computer-keeps",
        name: "Choose what each computer keeps",
        values: ["verified", "verified"],
        note: "Syncthing: with a list of rules.",
        sources: [
          "https://help.dropbox.com/sync/selective-sync-overview",
          "https://docs.syncthing.net/users/ignoring.html",
        ],
      },
      {
        id: "iphone-and-ipad-app",
        name: "iPhone and iPad app",
        values: ["verified", "partial"],
        note: "Syncthing: Made by other developers.",
        sources: [
          "https://www.dropbox.com/mobile",
          "https://docs.syncthing.net/users/faq.html",
        ],
      },
      {
        id: "android-app",
        name: "Android app",
        values: ["verified", "partial"],
        note: "Syncthing: Made by other developers.",
        sources: [
          "https://www.dropbox.com/mobile",
          "https://docs.syncthing.net/users/contrib.html",
        ],
      },
      {
        id: "straight-across-your-home-or-office-network",
        name: "Straight across your home or office network",
        values: ["partial", "verified"],
        note: "Dropbox: Not in the Mac version Dropbox recommends.",
        sources: [
          "https://help.dropbox.com/sync/lan-sync-overview",
          "https://docs.syncthing.net/users/security.html",
        ],
      },
      {
        id: "no-storage-limit",
        name: "No storage limit",
        values: ["missing", "verified"],
        sources: [
          "https://www.dropbox.com/plans",
          "https://docs.syncthing.net/users/faq.html",
        ],
        note: "",
      },
      {
        id: "files-stay-off-a-companys-servers",
        name: "Files stay off a company’s servers",
        values: ["missing", "verified"],
        sources: [
          "https://help.dropbox.com/security/physical-location-data-storage",
          "https://syncthing.net/",
        ],
        note: "",
      },
    ],
  },
  feedback: [
    {
      name: "Dropbox",
      love: "**It just works.** Files show up everywhere, and people trust it not to lose them.",
      miss: "**A simpler app.** Some find it has grown bloated, and a folder with a huge number of small files can take a long time.",
      quotes: [
        {
          text: "super low latency sync and I’ve never lost data",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=44867767",
        },
        {
          text: "sharing outside my org is way easier and more reliable with Dropbox",
          source: "Hacker News, 2021",
          href: "https://news.ycombinator.com/item?id=26438217",
        },
        {
          text: "constantly blaring about new features and corporate sharing tools",
          source: "Hacker News, 2022",
          href: "https://news.ycombinator.com/item?id=31681866",
        },
        {
          text: "lots of small files slow down sync to a crawl",
          source: "Hacker News, 2021",
          href: "https://news.ycombinator.com/item?id=28158738",
        },
      ],
    },
    {
      name: "Syncthing",
      love: "**Years of quiet service.** Several people have kept it running for years without trouble.",
      miss: "**Something to fill the gap when devices sleep.** Editing the same note in two places can also leave an extra copy to sort out.",
      quotes: [
        {
          text: "about 10 years and it has worked great",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50960388",
        },
        {
          text: "pretty much needs a central server you manage",
          source: "Hacker News, 2022",
          href: "https://news.ycombinator.com/item?id=32706097",
        },
        {
          text: "i have regular conflicts which i just deal with manually",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=37253055",
        },
      ],
    },
  ],
  questions: [
    [
      "Is it safe to rely on?",
      "Dropbox says **the free Basic plan keeps deleted files for 30 days.**\n\nSyncthing’s guide warns that **deleting a photo can remove it from the other computers too.** Turn on versioning for each folder you want to protect. Look for a recovery copy on a device that received the deletion. The device where you deleted the file won’t save one.\n\nNeither one replaces a real backup. If you leave Dropbox, set one up on the same day.",
      "Syncthing’s guide to file versioning",
      "https://docs.syncthing.net/users/versioning.html",
    ],
    [
      "What do they cost?",
      "Dropbox Basic is free, with 2 GB. Plus has 2 TB for one person, at US$9.99 a month paid yearly or US$11.99 paid monthly.\n\nSyncthing is free for any use. **The real cost is a computer that stays on**, if you want your devices to catch up at any hour. An old laptop or a small home server will do.",
      "Dropbox plans",
      "https://www.dropbox.com/plans",
    ],
    [
      "Can I edit files while my other computer is off?",
      "Yes. You can edit the local copy. With just two computers, Syncthing waits until both are connected to pass along your edits.",
      "Syncthing’s FAQ",
      "https://docs.syncthing.net/users/faq.html",
    ],
    [
      "Can I send someone a file with Syncthing?",
      "Syncthing’s setup guide says you both need to add each other’s device IDs and share a folder. For a one-off file, a Dropbox link saves the recipient those steps.",
      "Syncthing’s setup guide",
      "https://docs.syncthing.net/intro/getting-started.html",
    ],
    [
      "Can other people see my files?",
      "Syncthing says it encrypts transfers and only shares folders with devices you approve. Anyone who has access to a local copy can still read it.",
      "Syncthing",
      "https://syncthing.net/",
    ],
    [
      "Is there an iPhone app?",
      "There’s no official one. Synctrain, from another developer, works with Syncthing, but iPhones limit what an app can do in the background, so expect to open it now and then.",
      "Syncthing’s list of community apps",
      "https://docs.syncthing.net/users/contrib.html",
    ],
    [
      "What happens if I edit the same file on two devices?",
      "Syncthing’s documentation says it keeps both copies and puts “sync-conflict” in one filename. Compare the two and decide which changes to keep. Dropbox also describes how conflicting edits can leave you with two copies.",
      "How Syncthing handles conflicts",
      "https://docs.syncthing.net/users/syncing.html",
    ],
    [
      "How do I move?",
      "Try one folder first. Make it available offline, copy it out of your Dropbox folder, share that copy with Syncthing between two computers, and use it for a week before you cancel anything.",
      "Syncthing’s documentation",
      "https://docs.syncthing.net/",
    ],
  ],
  takeaway:
    "Stay with Dropbox if clients open your links, you work from borrowed computers, or you want deleted files rescued without thinking about it.\n\nSwitch to Syncthing if it’s mostly you and your own computers, privacy matters to you, and something at home can stay on.\n\nLook at Nextcloud if you want links and an online copy, and can run a server yourself. It isn’t in Apps & Mods and we haven’t graded it.\n\nUse both if that sounds like most of your files but not all of them. **A free Dropbox account for links, with Syncthing for the heavy folders, can end the subscription without ending the convenience.**",
  method:
    "We removed Dropbox’s Development grade because we couldn’t confirm whether its file sync app changed in July, August or September.\n\nLast updated December 2026. We based the feature table on Syncthing’s documentation and Dropbox’s help and pricing pages. We drew on user reports for what happens when devices are offline or two people edit the same file.",
};
