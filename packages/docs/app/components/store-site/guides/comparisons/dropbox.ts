import { dropboxTrial } from "../dropbox-performance";
import { syncTrial } from "../dropbox-sync";
import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const dropbox: GuideData = {
  slug: "dropbox",
  trial: syncTrial,
  additionalTrials: [dropboxTrial],
  gridIntro:
    "Dropbox, Syncthing and Nextcloud all keep files matched across computers and work offline. **Nextcloud is the closest match to Dropbox for links and an online copy**, but you must run a server or pay a hosting company to hold it.\n\nSyncthing pulls ahead on privacy and space, with no server to run. Google Drive matches Dropbox on links and an online copy, inside Google’s own storage limits.",
  grid: {
    apps: ["Dropbox", "Syncthing", "Nextcloud", "Google Drive"],
    rows: [
      {
        id: "a-copy-online-even-with-your-computers-off",
        name: "A copy online, even with your computers off",
        values: ["verified", "missing", "verified", "verified"],
        sources: [
          "https://www.dropbox.com/features/sync",
          "https://docs.syncthing.net/users/faq.html",
          "https://docs.nextcloud.com/server/latest/user_manual/en/files/desktop_mobile_sync.html",
          "https://support.google.com/drive/answer/7329379",
        ],
        note: "Nextcloud: Yes, on the server you choose. Keep that server switched on, or pay a hosting company for one. Google Drive: files are stored in Google’s cloud and sync to your computer.",
      },
      {
        id: "a-download-link-for-anyone",
        name: "A download link for anyone",
        values: ["verified", "missing", "verified", "verified"],
        sources: [
          "https://help.dropbox.com/share/share-outside-dropbox",
          "https://github.com/syncthing/syncthing/blob/v2.2.0/README.md",
          "https://docs.nextcloud.com/server/latest/user_manual/en/files/sharing.html",
          "https://support.google.com/drive/answer/7166529",
        ],
        note: "Syncthing shares folders between paired devices. A client can’t download a file just by opening a link. Nextcloud: A public link lets anyone view and download, with no account on your server. Google Drive: anyone with the link can open a file, with viewer, commenter or editor access.",
      },
      {
        id: "work-offline",
        name: "Work offline",
        values: ["verified", "verified", "verified", "verified"],
        sources: [
          "https://help.dropbox.com/sync/access-files-offline",
          "https://docs.syncthing.net/users/faq.html",
          "https://docs.nextcloud.com/server/latest/user_manual/en/desktop/macosfileprovider.html",
          "https://support.google.com/drive/answer/2375012",
        ],
        note: "Syncthing keeps a local copy. You can work on it offline and sync changes when the devices reconnect. Nextcloud: Files you keep downloaded stay available offline, and classic sync keeps a local copy. Google Drive: mirrored files stay available offline; streamed files can be made available offline too.",
      },
      {
        id: "earlier-versions-and-deleted-files",
        name: "Earlier versions and deleted files",
        values: ["verified", "partial", "verified", "verified"],
        note: "Dropbox: 30 days on Basic. Syncthing: You turn it on, and it saves only changes that come from other devices. Nextcloud: Deleted files go to a trash bin you can restore from, and the server keeps earlier versions of changed files. Google Drive: deleted files stay in Trash for 30 days, and Google may delete an older version of an uploaded file after 30 days or 100 newer versions unless you choose Keep forever.",
        sources: [
          "https://help.dropbox.com/delete-restore/version-history-overview",
          "https://docs.syncthing.net/users/versioning.html",
          "https://docs.nextcloud.com/server/latest/user_manual/en/files/deleted_file_management.html",
          "https://support.google.com/drive/answer/2409045",
        ],
      },
      {
        id: "share-without-letting-others-make-changes",
        name: "Share without letting others make changes",
        values: ["verified", "verified", "verified", "verified"],
        note: "Syncthing: Set your folder to Send Only to keep changes from paired devices out of your copy. Nextcloud: A public folder link can be read only, for viewing and downloading. Google Drive: viewers cannot make changes, add comments or share the file further.",
        sources: [
          "https://help.dropbox.com/share/share-outside-dropbox",
          "https://docs.syncthing.net/users/foldertypes.html",
          "https://docs.nextcloud.com/server/latest/user_manual/en/files/sharing.html",
          "https://support.google.com/drive/answer/7166529",
        ],
      },
      {
        id: "files-that-stay-online-until-you-open-them",
        name: "Files that stay online until you open them",
        values: ["verified", "missing", "verified", "verified"],
        sources: [
          "https://help.dropbox.com/sync/make-files-online-only",
          "https://docs.syncthing.net/users/contrib.html",
          "https://docs.nextcloud.com/server/latest/user_manual/en/desktop/macosfileprovider.html",
          "https://support.google.com/drive/answer/7329379",
        ],
        note: "Syncthing: No online-only files. Synctrain, a separate Mac app, lets you download only the files you choose. We haven’t tried it. Nextcloud: On a Mac, File Provider shows files online and downloads them when you open them. Classic sync copies the folders you choose. Google Drive: streaming a file uses almost no computer space; mirroring downloads a full copy.",
      },
      {
        id: "choose-what-each-computer-keeps",
        name: "Choose what each computer keeps",
        values: ["verified", "verified", "verified", "verified"],
        note: "Syncthing: with a list of rules. Nextcloud: Choose what to sync on each computer, or use File Provider on a Mac to keep files online until opened. Google Drive: mirror whole folders, or make specific streamed files available offline.",
        sources: [
          "https://help.dropbox.com/sync/selective-sync-overview",
          "https://docs.syncthing.net/users/ignoring.html",
          "https://docs.nextcloud.com/server/latest/user_manual/en/desktop/usage.html",
          "https://support.google.com/drive/answer/2375012",
        ],
      },
      {
        id: "iphone-and-ipad-app",
        name: "iPhone and iPad app",
        values: ["verified", "partial", "verified", "verified"],
        note: "Syncthing: Made by other developers. Nextcloud: It makes the iPhone and iPad app. Google Drive: it makes iPhone and iPad apps.",
        sources: [
          "https://www.dropbox.com/mobile",
          "https://docs.syncthing.net/users/faq.html",
          "https://docs.nextcloud.com/server/latest/user_manual/en/files/desktop_mobile_sync.html",
          "https://workspace.google.com/products/drive/",
        ],
      },
      {
        id: "android-app",
        name: "Android app",
        values: ["verified", "partial", "partial", "verified"],
        note: "Syncthing: Made by other developers. Nextcloud: It makes the Android app, but its manual says two-way sync on Android is not yet fully implemented. Google Drive: it makes an Android app.",
        sources: [
          "https://www.dropbox.com/mobile",
          "https://docs.syncthing.net/users/contrib.html",
          "https://docs.nextcloud.com/server/latest/user_manual/en/files/desktop_mobile_sync.html",
          "https://workspace.google.com/products/drive/",
        ],
      },
      {
        id: "straight-across-your-home-or-office-network",
        name: "Straight across your home or office network",
        values: ["partial", "verified", "partial", "missing"],
        note: "Dropbox: Not in the Mac version Dropbox recommends. Nextcloud: Computers sync with your server, not directly with each other. A server at home keeps those transfers on your network. Google Drive syncs each computer with Google’s cloud, so two computers on one network still go through Google’s servers.",
        sources: [
          "https://help.dropbox.com/sync/lan-sync-overview",
          "https://docs.syncthing.net/users/security.html",
          "https://docs.nextcloud.com/server/latest/user_manual/en/files/desktop_mobile_sync.html",
          "https://support.google.com/drive/answer/10838124",
        ],
      },
      {
        id: "no-storage-limit",
        name: "No storage limit",
        values: ["missing", "verified", "partial", "missing"],
        sources: [
          "https://www.dropbox.com/plans",
          "https://docs.syncthing.net/users/faq.html",
          "https://docs.nextcloud.com/server/latest/user_manual/en/files/quota.html",
          "https://support.google.com/drive/answer/2375123",
        ],
        note: "Nextcloud: With your own server, your disk sets the limit and an administrator can set a quota, a size limit for your account. With a hosting company, its plan sets the limit. Google Drive: 15 GB free, shared across Drive, Gmail and Photos; more space needs a paid plan.",
      },
      {
        id: "files-stay-off-a-companys-servers",
        name: "Files stay off a company’s servers",
        values: ["missing", "verified", "partial", "missing"],
        sources: [
          "https://help.dropbox.com/security/physical-location-data-storage",
          "https://syncthing.net/",
          "https://nextcloud.com/install/",
          "https://support.google.com/drive/answer/7329379",
        ],
        note: "Nextcloud: On a server you run yourself, files stay off Nextcloud’s servers. With a hosting company, that company holds them instead. Google Drive: files are stored in Google’s cloud by design.",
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
          emphasis: "super low latency sync and I’ve never lost data",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=44867767",
        },
        {
          text: "sharing outside my org is way easier and more reliable with Dropbox",
          emphasis: "way easier and more reliable with Dropbox",
          source: "Hacker News, 2021",
          href: "https://news.ycombinator.com/item?id=26438217",
        },
        {
          text: "constantly blaring about new features and corporate sharing tools",
          emphasis:
            "constantly blaring about new features and corporate sharing tools",
          source: "Hacker News, 2022",
          href: "https://news.ycombinator.com/item?id=31681866",
        },
        {
          text: "lots of small files slow down sync to a crawl",
          emphasis: "slow down sync to a crawl",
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
          emphasis: "it has worked great",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50960388",
        },
        {
          text: "pretty much needs a central server you manage",
          emphasis: "pretty much needs a central server you manage",
          source: "Hacker News, 2022",
          href: "https://news.ycombinator.com/item?id=32706097",
        },
        {
          text: "i have regular conflicts which i just deal with manually",
          emphasis: "regular conflicts which i just deal with manually",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=37253055",
        },
      ],
    },
    { name: "Nextcloud" },
  ],
  questions: [
    [
      "How safe are my files in each one?",
      "Dropbox says **the free Basic plan keeps deleted files for 30 days.** Nextcloud keeps deleted files in a trash bin and earlier versions on the server.\n\nSyncthing’s guide warns that **deleting a photo can remove it from the other computers too.** Look for a recovery copy on a device that received the deletion, if versioning is on there. The device where you deleted the file won’t save one.\n\nNone of them replaces a separate backup.",
      "Syncthing’s guide to file versioning",
      "https://docs.syncthing.net/users/versioning.html",
    ],
    [
      "What do they cost?",
      "Dropbox Basic is free, with 2 GB. Plus has 2 TB for one person, at US$9.99 a month paid yearly or US$11.99 paid monthly.\n\nSyncthing is free for any use. **The real cost is a computer that stays on**, if you want your devices to catch up at any hour. An old laptop or a small home server will do.\n\nNextcloud’s software is free, but **you still pay for the server**: an always-on computer at home, or a hosting company that charges by the month and the space you use. Nextcloud’s own Enterprise support starts at 71.29 euros per user per year for 100 users. Most homes won’t need it.",
      "Dropbox plans",
      "https://www.dropbox.com/plans",
    ],
    [
      "Can I edit files in Syncthing while my other computer is off?",
      "Yes. You can edit the local copy. With just two computers, Syncthing waits until both are connected to pass along your edits.",
      "Syncthing’s FAQ",
      "https://docs.syncthing.net/users/faq.html",
    ],
    [
      "Can I send someone a file with Syncthing?",
      "You both add each other’s device IDs and share a folder first. For a one-off file, a Dropbox link saves the recipient those steps.",
      "Syncthing’s setup guide",
      "https://docs.syncthing.net/intro/getting-started.html",
    ],
    [
      "Can other people see my Syncthing files?",
      "Syncthing encrypts transfers and only shares folders with devices you approve. Anyone who has access to a local copy can still read it.",
      "Syncthing",
      "https://syncthing.net/",
    ],
    [
      "Is there an iPhone app for Syncthing?",
      "There’s no official one from Syncthing. Synctrain, from another developer, works with Syncthing, but iPhones limit what an app can do in the background, so expect to open it now and then. Nextcloud makes its own iPhone and iPad app.",
      "Syncthing’s list of community apps",
      "https://docs.syncthing.net/users/contrib.html",
    ],
    [
      "What happens in Syncthing if I edit the same file on two devices?",
      "**Syncthing keeps both copies** and puts “sync-conflict” in one filename. It leaves you to decide which edits to keep.",
      "How Syncthing handles conflicts",
      "https://docs.syncthing.net/users/syncing.html",
    ],
    [
      "How do I move to Syncthing?",
      "**Make the Dropbox folder available offline**, then copy it outside Dropbox. Share that copy through Syncthing and accept it on the other computer.\n\nFor Nextcloud, put a copy in a folder on your server and share it from there.",
      "Syncthing’s documentation",
      "https://docs.syncthing.net/",
    ],
    [
      "What is Nextcloud, and do I need a server?",
      "Nextcloud is a server program plus apps for your computer and phone. The server holds your files, so they are there even when your computers are off. You can run the server on a computer at home, or pay a hosting company to run one for you. Without a server, the desktop app has nowhere to sync.",
      "Nextcloud on using the desktop and mobile clients",
      "https://docs.nextcloud.com/server/latest/user_manual/en/files/desktop_mobile_sync.html",
    ],
    [
      "Do I need an account with Nextcloud to use it?",
      "No. You make an account on your own server, or on the hosting company’s server. A person you send a public link to needs no account at all.",
      "Nextcloud on public link shares",
      "https://docs.nextcloud.com/server/latest/user_manual/en/files/sharing.html",
    ],
  ],
  takeaway:
    "**Stay with Dropbox** if clients open your links every day, you work from borrowed computers, and you want everything handled for you.\n\nChoose **Google Drive** if clients just need a link and you don’t want to run a server. Its free 15 GB is shared with Gmail and Google Photos.\n\nChoose Nextcloud if you want Dropbox-style links and an online copy, and you can run a server yourself or pay a hosting company by the month. The software is free, but the server isn’t. It isn’t in Apps & Mods.\n\nChoose Syncthing if it’s mostly you and your own computers, privacy matters most, and something at home can stay on. You don’t need a server.\n\nUse more than one if that fits: **Nextcloud for the files you share, Syncthing for the heavy folders between your own computers.**",
  method:
    "Last updated December 2026. We based the feature table on the makers’ help and documentation pages, read on December 24, 2026. Dropbox Basic found a file by name. Four minutes after saving it, a search for a word inside it returned nothing. We couldn’t tell whether indexing had finished. We didn’t test sharing with another person. We uploaded a folder to Google Drive and downloaded it as a ZIP. All 17 files kept their names, paths and contents. We didn’t edit the files after downloading them or test Dropbox links or version history in this check. In a separate check with two copies of Syncthing on one Mac, a draft added to a receive-only folder was absent from the other copy eleven seconds later. We ran Nextcloud 35.0.4 for the pictures and used its manuals to check features. We timed Syncthing, Dropbox and Google Drive between two Macs on December 27. We also timed Syncthing and Nextcloud on Linux on December 26. We drew on user reports for what happens when devices are offline or two people edit the same file.",
};
