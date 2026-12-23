import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const dropboxAlternatives: AlternativesGuide = {
  slug: "dropbox",
  lead: "Dropbox makes files feel like they’re simply everywhere. You pay for that every month, and a company keeps the copies. What if your own computers could keep each other up to date?",
  overview:
    "Syncthing does exactly that, for free, with no account. **But it moves files between your devices. It doesn’t keep them somewhere for you.** That one difference decides whether you can leave.",
  original: {
    intro:
      "An online folder that shows up on all your devices and can be shared with anyone.",
    good: "**Your files are there even when your computer isn’t.** You can open them on a borrowed laptop, send a client a link that needs no account, or bring back something you deleted last week. Files can stay online until you open them, which saves space on a small drive.",
    bad: "**You keep paying to keep your space.** The free plan stops at 2 GB and three devices, so a photo library soon needs a subscription. Your files also sit on Dropbox’s servers.",
    slides: [
      {
        src: "/store-preview/guides/dropbox/dropbox-files.webp",
        alt: "A Dropbox folder in a web browser, with a team folder, a photo of a pink hibiscus and a PDF",
        caption:
          "Dropbox on the web shows a preview of each file. Picture by Dropbox, with profile photos covered",
        source:
          "https://learn.dropbox.com/video-library/add-dropbox-to-file-explorer",
        width: 1920,
        height: 1080,
      },
      {
        src: "/store-preview/guides/dropbox/dropbox-online-only.webp",
        alt: "Dropbox on a Mac, moving a folder online to free up space",
        caption:
          "Dropbox on a Mac, moving a folder online to free up space. Picture by Dropbox",
        source:
          "https://learn.dropbox.com/video-library/make-dropbox-files-available-offline",
        width: 1269,
        height: 710,
      },
      {
        src: "/store-preview/guides/dropbox/dropbox-menu.webp",
        alt: "Dropbox, sharing from a right-click",
        caption: "Dropbox, sharing from a right-click. Illustration by Dropbox",
        source: "https://www.dropbox.com/desktop",
      },
      {
        src: "/store-preview/guides/dropbox/dropbox-restore.webp",
        alt: "Dropbox, bringing back a deleted file",
        caption:
          "Dropbox, bringing back a deleted file. Illustration by Dropbox",
        source: "https://www.dropbox.com/features/sync",
      },
    ],
    review: {
      intro:
        "Dropbox is a folder on your computer that’s also a website. Save something there and it turns up on your other laptop, on your phone and in any browser you sign in to. There isn’t much more to learn, which is why people who like it stay for years.",
      good: [
        "**Anyone can open what you send.** They don’t need an account to look at a shared file. You can also ask for files, and a client can upload them to you without signing up.",
        "**It forgives mistakes.** Deleted files and earlier versions wait for at least 30 days, on the free plan too. You don’t have to turn anything on.",
        "**People trust it to work.** Longtime customers describe years without losing a file. Linux users are grateful to have a maintained app at all.",
      ],
      bad: [
        "**The free plan runs out quickly.** You get 2 GB, and signing in to the app on a fourth device means signing out of another.",
        "**It’s no longer just a folder.** One person left over constant messages about new features and business sharing tools. Others call the app bloated.",
        "**Folders with a huge number of small files are a struggle.** One person’s laptop worked for 24 hours to sync a folder with more than 100,000 of them.",
      ],
      quotes: [
        {
          kind: "good",
          text: "Dropbox has been solid — super low latency sync and I’ve never lost data.",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=44867767",
        },
        {
          kind: "good",
          text: "I've tried to host Nextcloud and tried Syncthing as well, but Dropbox has always worked for when I just want the problem solved without worrying about something going down.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=48288320",
        },
        {
          kind: "bad",
          text: "I stopped using Dropbox because I got sick of the client (on Windows) constantly blaring about new features and corporate sharing tools.",
          source: "Hacker News, 2022",
          url: "https://news.ycombinator.com/item?id=31681866",
        },
        {
          kind: "bad",
          text: "I actually moved from Dropbox to Syncthing as I found Syncthing more reliable, as Dropbox would sometimes generate spurious conflicts even between my desktop devices.",
          source: "Hacker News, 2023",
          url: "https://news.ycombinator.com/item?id=35583438",
        },
      ],
      link: ["Visit Dropbox", "https://www.dropbox.com/"],
      questions: [
        {
          q: "Can Dropbox staff see your files?",
          a: "Yes, in rare cases. Dropbox says a small number of people can open files when the law requires it, to keep the service working, or to enforce its terms. If you’re on a work account, your admin can open your files too.",
          sources: [
            [
              "Dropbox on who can see your files",
              "https://help.dropbox.com/security/file-access",
            ],
          ],
        },
        {
          q: "Can two people edit the same file in Dropbox?",
          a: "It depends on the file. Two people can work together in Dropbox Paper or Microsoft Office Online. With an ordinary file, the second save becomes a “conflicted copy”, and you compare the two yourself.",
          sources: [
            [
              "Dropbox on conflicted copies",
              "https://help.dropbox.com/organize/conflicted-copy",
            ],
          ],
        },
        {
          q: "Can you open Dropbox files without internet?",
          a: "Yes, if you marked them to stay on that device first. Files set to online-only save space, but they need a connection to open.",
          sources: [
            [
              "Dropbox on saving drive space",
              "https://help.dropbox.com/sync/make-files-online-only",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    syncthing: {
      intro:
        "A free, open source app that keeps folders the same across your own devices, with no company in the middle.",
      good: "**There’s no storage bill and no storage limit except your own drives.** Your files go straight from one device to another, encrypted on the way. You choose which devices get each folder, and one can be set to receive changes without sending any back.",
      bad: "**Two devices have to be on at the same time.** Close the laptop before your desktop wakes up and nothing moves. There’s no website to log in to and no link to send a client. Setup asks more of you too: you pair devices with long codes in a browser window, and Windows has no official installer.",
      slides: [
        {
          src: "/store-preview/guides/dropbox/syncthing-overview.webp",
          alt: "Syncthing, three shared folders and two other devices, all up to date",
          caption:
            "Syncthing, three shared folders and two other devices, all up to date",
        },
        {
          src: "/store-preview/guides/dropbox/syncthing-folder.webp",
          alt: "Syncthing, the details of one folder",
          caption: "Syncthing, the details of one folder",
        },
        {
          src: "/store-preview/guides/dropbox/syncthing-sharing.webp",
          alt: "Syncthing, choosing which devices get a folder",
          caption: "Syncthing, choosing which devices get a folder",
        },
        {
          src: "/store-preview/guides/dropbox/syncthing-versions.webp",
          alt: "Syncthing, bringing back an earlier file",
          caption: "Syncthing, bringing back an earlier file",
        },
        {
          src: "/store-preview/guides/dropbox/syncthing-ignore.webp",
          alt: "Syncthing, keeping files out of a folder",
          caption: "Syncthing, keeping files out of a folder",
        },
      ],
      review: {
        intro:
          "Syncthing has no account to create and no website holding your files. You pick a folder, pair two of your devices, and the folder stays the same on both. Once that’s done there’s little to look at, and you work in Finder or File Explorer as usual.",
        good: [
          "**Nobody else holds your files.** They travel encrypted, straight from one of your devices to another. If a direct route isn’t possible, a volunteer’s server passes them along without being able to read them.",
          "**You’ll never be asked to buy more space.** The limit is the size of your own drives, and there’s no paid plan.",
          "**It can run for years without trouble.** One person has kept their passwords matched across a Linux desktop, a MacBook and an Android phone for about ten years, with a home server that’s always on.",
        ],
        bad: [
          "**Two devices have to be awake together.** Close your laptop too soon and today’s work stays on it. A small computer that never sleeps fixes this.",
          "**It only shares with people who run it too.** There’s no link to send a client, so you’ll need another service for that.",
          "**Your phone is the weak spot.** The Android and iPhone apps come from other developers, and an iPhone may not catch up until you open the app.",
        ],
        quotes: [
          {
            kind: "good",
            text: "The way I use it, it's a 1:1 replacement for the way I used Dropbox: a directory of files that are continuously synced across different machines, with a durable central copy that gets regular snapshotted backups.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=48296473",
          },
          {
            kind: "good",
            text: "As side note, Syncthing is an amazing piece of software. I sync everything for my other devices into a central PC and from there I do the backups.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=48186974",
          },
          {
            kind: "bad",
            text: "it's not perfect, pretty much needs a central server you manage",
            source: "Hacker News, 2022",
            url: "https://news.ycombinator.com/item?id=32706097",
          },
          {
            kind: "bad",
            text: "Plot twist: I get far more sync conflicts with SyncThing than I do with iCloud Drive.",
            source: "Hacker News, 2023",
            url: "https://news.ycombinator.com/item?id=37626998",
          },
        ],
        questions: [
          {
            q: "Is Syncthing hard to set up?",
            a: "It depends on your computer. On a Mac there’s an official app that sits in the menu bar. Windows has no official installer, so you either set it up by hand or pick a community version. Either way, each device has a long ID, and both have to accept each other before anything syncs.",
            sources: [
              [
                "Syncthing for Mac",
                "https://github.com/syncthing/syncthing-macos",
              ],
              [
                "Syncthing on starting automatically",
                "https://docs.syncthing.net/users/autostart.html",
              ],
              [
                "Why pairing takes two steps",
                "https://docs.syncthing.net/users/faq.html",
              ],
            ],
          },
          {
            q: "Can Syncthing replace your backup?",
            a: "No, and its own makers say so. A deleted or damaged file is copied to your other devices like any other change. Keep a separate backup, and turn on file versioning as well.",
            sources: [
              [
                "Syncthing’s FAQ on backups",
                "https://docs.syncthing.net/users/faq.html",
              ],
              [
                "Syncthing on file versioning",
                "https://docs.syncthing.net/users/versioning.html",
              ],
            ],
          },
          {
            q: "Can you keep big folders off your laptop?",
            a: "Yes. Share only the folders that laptop needs, or list what to skip in a small text file called .stignore. Each device has its own list. Syncthing won’t download the files you skip. Unlike Dropbox, it won’t show them as online-only files either. Synctrain is a separate app that works with Syncthing. Its developer says the Mac version lets you choose which files to keep and stream others on demand. We haven’t tried it.",
            sources: [
              [
                "Syncthing on ignoring files",
                "https://docs.syncthing.net/users/ignoring.html",
              ],
              [
                "Syncthing’s list of community apps",
                "https://docs.syncthing.net/users/contrib.html",
              ],
              [
                "Synctrain’s developer on the Mac app",
                "https://forum.syncthing.net/t/syncthing-native-app-for-macos-synctrain-ios-based/22885",
              ],
            ],
          },
        ],
      },
    },
  },
};
