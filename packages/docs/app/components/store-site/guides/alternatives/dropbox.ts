import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const dropboxAlternatives: AlternativesGuide = {
  slug: "dropbox",
  lead: "Save a photo to Dropbox and you can open it on a borrowed computer or send a client a link. If all you need is the same folder on your own laptop and desktop, could **Syncthing** do that for free?",
  overview:
    "**Close your laptop and the difference becomes clear.** A photo you’ve uploaded to Dropbox is still available online. If Syncthing hasn’t sent it to another device yet, the photo has to wait until you open the laptop again.",
  original: {
    intro:
      "Dropbox keeps a copy online so you can reach your files even when your computers are off.",
    good: "**A client can open a link without an account.** Dropbox also lets you keep large files online until you need them, leaving space on your drive.",
    bad: "**Space on the free plan is limited.** Dropbox Basic includes 2 GB. A larger photo library may need a paid plan.",
    slides: [
      {
        src: "/store-preview/guides/dropbox/dropbox-files.webp",
        alt: "A Dropbox folder in a web browser, with a team folder, a photo of a pink hibiscus and a PDF",
        caption:
          "Dropbox on the web shows the photo and PDF side by side. Picture by Dropbox, with profile photos covered.",
        source:
          "https://learn.dropbox.com/video-library/add-dropbox-to-file-explorer",
        width: 1920,
        height: 1080,
      },
      {
        src: "/store-preview/guides/dropbox/dropbox-online-only.webp",
        alt: "Dropbox on a Mac, moving a folder online to free up space",
        caption:
          "Choose Make online-only in Dropbox on a Mac to free up space on your drive. Picture by Dropbox.",
        source:
          "https://learn.dropbox.com/video-library/make-dropbox-files-available-offline",
        width: 1269,
        height: 710,
      },
      {
        src: "/store-preview/guides/dropbox/dropbox-menu.webp",
        alt: "Dropbox, sharing from a right-click",
        caption:
          "Copy Dropbox Link lets you share a file from its right-click menu. Illustration by Dropbox.",
        source: "https://www.dropbox.com/desktop",
      },
      {
        src: "/store-preview/guides/dropbox/dropbox-restore.webp",
        alt: "Dropbox, bringing back a deleted file",
        caption:
          "The Restore button in Dropbox’s Deleted Files list. Illustration by Dropbox.",
        source: "https://www.dropbox.com/features/sync",
      },
    ],
    review: {
      intro:
        "You can work in a folder on your computer and open the same files on the web. Dropbox’s help pages explain how to share them, save space and recover from mistakes.",
      good: [
        "**Clients can open a link without signing up.** Dropbox says a view-only link lets them read a file without changing your copy.",
        "**You get a second chance after a deletion.** Dropbox says even the free Basic plan lets you restore a deleted file for 30 days.",
        "**You can free up space on a small drive.** Dropbox’s Make online-only option leaves the folder in Finder so you can open it later with an internet connection.",
      ],
      bad: [
        "**A photo library can outgrow the free plan.** Dropbox lists 2 GB for Basic. Plus raises that to 2 TB for a monthly or yearly fee.",
        "**The app can interrupt you.** One Windows user left over repeated messages about new features and business sharing tools.",
        "**Lots of small files can slow a transfer.** One Dropbox user said a folder with more than 100,000 files took a full day to sync.",
      ],
      quotes: [
        {
          kind: "good",
          text: "super low latency sync and I’ve never lost data.",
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
          q: "Can I get a deleted file back on the free plan?",
          a: "Yes. Dropbox says Basic keeps deleted files for 30 days. Open Deleted files on the web, select the file and choose Restore.",
          sources: [
            [
              "Dropbox on restoring deleted files",
              "https://help.dropbox.com/delete-restore/recover-deleted-files-folders",
            ],
          ],
        },
        {
          q: "Can two people edit the same file in Dropbox?",
          a: "Dropbox says that if two people edit separate copies before they sync, you can end up with a “conflicted copy”. Compare the two files and bring the edits together by hand.",
          sources: [
            [
              "Dropbox on conflicted copies",
              "https://help.dropbox.com/organize/conflicted-copy",
            ],
          ],
        },
        {
          q: "Can you open Dropbox files without internet?",
          a: "Yes, if you have a local copy. Before you travel, choose Make available offline for the folders you’ll need and wait for them to download.",
          sources: [
            [
              "Dropbox on offline access",
              "https://help.dropbox.com/sync/access-files-offline",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    syncthing: {
      intro:
        "Syncthing is a free, open-source app that keeps folders in sync on devices you choose.",
      good: "**Your drives set the storage limit.** You choose which devices get each folder, and you can set one to receive changes without sending any back.",
      bad: "**Two devices have to be online together to sync.** If you close your laptop too soon, the changes wait. Syncthing has no download link to send a client.",
      slides: [
        {
          src: "/store-preview/guides/dropbox/syncthing-overview.webp",
          alt: "Syncthing, three shared folders and two other devices, all up to date",
          caption:
            "Syncthing shows three folders up to date on the studio Mac. Both the laptop and the office server are connected.",
        },
        {
          src: "/store-preview/guides/dropbox/syncthing-folder.webp",
          alt: "Syncthing, the details of one folder",
          caption:
            "Expand a folder in Syncthing to see who shares it and whether file versioning is on.",
        },
        {
          src: "/store-preview/guides/dropbox/syncthing-sharing.webp",
          alt: "Syncthing, choosing which devices get a folder",
          caption:
            "In Syncthing, the laptop and office server both get this folder. Clear a box to stop sharing it with that device.",
        },
        {
          src: "/store-preview/guides/dropbox/syncthing-versions.webp",
          alt: "Syncthing, bringing back an earlier file",
          caption:
            "Syncthing lists earlier copies of the captions and a photo under Restore Versions.",
        },
        {
          src: "/store-preview/guides/dropbox/syncthing-ignore.webp",
          alt: "Syncthing, keeping files out of a folder",
          caption:
            "Syncthing’s Ignore Patterns let this Mac skip the Archive folder and temporary files.",
        },
      ],
      review: {
        intro:
          "We used Syncthing on a Mac. Once you’ve paired your devices and chosen a folder in the browser, you can go back to working in Finder.",
        good: [
          "**Your files stay on your devices.** Syncthing says it encrypts transfers, even when a relay has to pass the data along.",
          "**There’s no storage subscription.** Your drives set the limit. Share a photo library with your desktop and leave it off your laptop if space is tight.",
          "**A home server can keep a copy handy.** One person described syncing a password database across Linux, Mac and Android for about ten years with a home server running.",
        ],
        bad: [
          "**A change can get stranded on your laptop.** With just two computers, both need to be online together. Wait for Syncthing to show the other computer is up to date before closing the lid.",
          "**You can’t send a client a download link.** The other person needs a compatible app and a paired device to get the folder.",
          "**You have to set up file recovery.** Turn on versioning for each folder on the receiving device before you need it. A deletion on that device won’t go into its own version history.",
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
            a: "The fiddly part is pairing. On the Mac, open Add Remote Device and enter the other computer’s ID. Add this Mac on the other computer too, then choose which folder to share.",
            sources: [
              [
                "Syncthing for Mac",
                "https://github.com/syncthing/syncthing-macos",
              ],
              [
                "Syncthing on pairing and relays",
                "https://docs.syncthing.net/users/faq.html",
              ],
            ],
          },
          {
            q: "Can Syncthing replace your backup?",
            a: "No. Syncthing’s FAQ warns that a deletion can spread to the other devices. Turn on file versioning to recover earlier copies and keep a separate backup.",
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
            a: "Yes. Share only the folders you need on that laptop. Within a shared folder, Syncthing’s Ignore Patterns let you skip files on just that device. Unlike Dropbox’s online-only files, the skipped files won’t appear in Finder for you to open later.",
            sources: [
              [
                "Syncthing on ignoring files",
                "https://docs.syncthing.net/users/ignoring.html",
              ],
              [
                "Dropbox on online-only files",
                "https://help.dropbox.com/sync/make-files-online-only",
              ],
            ],
          },
        ],
      },
    },
  },
};
