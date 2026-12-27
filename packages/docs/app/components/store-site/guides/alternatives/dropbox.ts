import { clipSlide, syncthingFolder } from "../clips";
import type { AlternativesGuide } from "../types";
import { works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const dropboxAlternatives: AlternativesGuide = {
  slug: "dropbox",
  lead: "**Can a free app replace Dropbox without losing your share links and your online copy?** With Syncthing, your computers pass files directly between them, and both need to be online together.",
  overview:
    "**Where will your photos be when your laptop is off?** Dropbox keeps an online copy after you upload them. Nextcloud keeps one on your server, at home or with a hosting company. Syncthing passes changes directly between your devices, so another device needs a copy before you shut down.",
  original: {
    intro:
      "**Dropbox keeps a copy online** so you can reach your files even when your computers are off.",
    good: "**A client can open a link without an account.** Dropbox also lets you keep large files online until you need them, leaving space on your drive.",
    bad: "**Space on the free plan is limited.** Dropbox Basic includes 2 GB. A larger photo library may need a paid plan.",
    slides: [
      {
        src: "/store-preview/guides/dropbox/dropbox-files.webp",
        alt: "A Dropbox folder in a web browser, with a team folder, a photo of a pink hibiscus and a PDF",
        source:
          "https://learn.dropbox.com/video-library/add-dropbox-to-file-explorer",
        width: 1920,
        height: 1080,
      },
      {
        src: "/store-preview/guides/dropbox/dropbox-online-only.webp",
        alt: "Dropbox on a Mac, moving a folder online to free up space",
        source:
          "https://learn.dropbox.com/video-library/make-dropbox-files-available-offline",
        width: 1269,
        height: 710,
      },
      {
        src: "/store-preview/guides/dropbox/dropbox-menu.webp",
        alt: "Dropbox, sharing from a right-click",
        source: "https://www.dropbox.com/desktop",
      },
      {
        src: "/store-preview/guides/dropbox/dropbox-restore.webp",
        alt: "Dropbox, bringing back a deleted file",
        source: "https://www.dropbox.com/features/sync",
      },
    ],
    review: {
      intro:
        "**Dropbox is still the easiest of the three when you want your files everywhere and a link a client can open**, but a photo library can outgrow the free 2 GB.",
      good: [
        "**Clients can open a link without signing up.** A view-only link lets them read a file without changing your copy.",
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
          emphasis: "super low latency sync and I’ve never lost data",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=44867767",
        },
        {
          kind: "good",
          text: "I've tried to host Nextcloud and tried Syncthing as well, but Dropbox has always worked for when I just want the problem solved without worrying about something going down.",
          emphasis: "Dropbox has always worked",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=48288320",
        },
        {
          kind: "bad",
          text: "I stopped using Dropbox because I got sick of the client (on Windows) constantly blaring about new features and corporate sharing tools.",
          emphasis:
            "constantly blaring about new features and corporate sharing tools",
          source: "Hacker News, 2022",
          url: "https://news.ycombinator.com/item?id=31681866",
        },
        {
          kind: "bad",
          text: "I actually moved from Dropbox to Syncthing as I found Syncthing more reliable, as Dropbox would sometimes generate spurious conflicts even between my desktop devices.",
          emphasis:
            "generate spurious conflicts even between my desktop devices",
          source: "Hacker News, 2023",
          url: "https://news.ycombinator.com/item?id=35583438",
        },
      ],
      link: ["Visit Dropbox", "https://www.dropbox.com/"],
      questions: [
        {
          q: "How forgiving is Dropbox when something goes wrong?",
          a: "**Fairly forgiving, even on the free plan.** Dropbox says Basic keeps deleted files for 30 days: open Deleted files on the web, select the file and choose Restore. Shared edits are less forgiving. If two people change separate copies before they sync, you can end up with a “conflicted copy” to merge by hand.",
          sources: [
            [
              "Dropbox on restoring deleted files",
              "https://help.dropbox.com/delete-restore/recover-deleted-files-folders",
            ],
            [
              "Dropbox on conflicted copies",
              "https://help.dropbox.com/organize/conflicted-copy",
            ],
          ],
        },
        {
          q: "Can you count on Dropbox without internet?",
          a: "**Only for the folders you’ve prepared.** Online-only files save space on your drive but need a connection to open. Before you travel, choose Make available offline for the folders you’ll need and wait for them to download.",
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
    nextcloud: {
      intro:
        "**Nextcloud is free, open-source software for your own online storage**, with apps for your computer and phone. You run the server yourself or pay a company to run it.",
      slides: [
        {
          src: "/store-preview/guides/dropbox/files-nextcloud.webp",
          alt: "A folder in Nextcloud’s web page with photos of a fox, a bus and an owl and a text file, and links to recent files, shares and deleted files on the left",
          credit: works.owl,
        },
        {
          src: "/store-preview/guides/dropbox/share-nextcloud.webp",
          alt: "A photo of an old bus selected in Nextcloud, with a panel on the right for sharing it by link, where a password and an end date are switched on",
          width: 1920,
          height: 1200,
          credit: works.owl,
        },
      ],
      review: {
        intro:
          "**Nextcloud suits a household or a small business that has someone comfortable looking after a server.**",
        good: [
          "**You can send people a link.** A client can view and download without an account, and can’t change your copy unless you allow it.",
          "**Your computers can be off.** The server holds the online copy, and deleted files wait in a trash bin you can restore from.",
          "**You choose where the files live.** Keep the server at home, or pay a hosting company to run it for you.",
        ],
        bad: [
          "**You need a server, and that costs money.** The software is free, but an always-on computer at home or a hosting company’s monthly bill is not.",
          "**Setting it up is more work than Dropbox.** Someone has to install the server, keep it updated and back it up. That is you, or the hosting company you pay.",
          "**Android two-way sync is not finished.** Nextcloud says its Android app can’t yet fully keep a folder matched in both directions.",
        ],
        questions: [
          {
            q: "How good is Nextcloud for sharing with clients?",
            a: "**It covers what most client work needs.** A public link needs no account, and you can add a password and an end date after which it stops working. A folder link can also allow uploads and edits, so several people can add and change files in one place.",
            sources: [
              [
                "Nextcloud on file sharing",
                "https://docs.nextcloud.com/server/latest/user_manual/en/files/sharing.html",
              ],
            ],
          },
          {
            q: "What is Nextcloud like day to day?",
            a: "**You can do most things in a browser.** You can open, create and search your files there, with nothing to install, and apps for your computer and phone keep folders in sync. Your account lives on your own server, or on the hosting company’s if you pay one to run it.",
            sources: [
              [
                "Nextcloud on using the web interface",
                "https://docs.nextcloud.com/server/latest/user_manual/en/files/access_webgui.html",
              ],
              ["Nextcloud’s download page", "https://nextcloud.com/install/"],
            ],
          },
          {
            q: "How safe are your files on Nextcloud?",
            a: "**Mistakes are easy to undo, but the server itself is your responsibility.** Deleted files wait in a trash bin you can restore from, and the server keeps earlier versions of changed files in the Versions tab. None of that helps if the server fails, so back it up too.",
            sources: [
              [
                "Nextcloud on deleted files",
                "https://docs.nextcloud.com/server/latest/user_manual/en/files/deleted_file_management.html",
              ],
              [
                "Nextcloud on version control",
                "https://docs.nextcloud.com/server/latest/user_manual/en/files/version_control.html",
              ],
            ],
          },
        ],
      },
    },
    syncthing: {
      intro:
        "**Syncthing is a free, open-source app** that keeps folders in sync on devices you choose.",
      slides: [
        {
          src: "/store-preview/guides/dropbox/syncthing-dec23-folder-cropped.png",
          width: 1110,
          height: 864,
          alt: "Earth from Above in Syncthing, shared with Laptop and marked Up to Date",
        },
        clipSlide(syncthingFolder),
        {
          src: "/store-preview/guides/dropbox/syncthing-dec23-ignore.png",
          width: 1800,
          height: 1330,
          alt: "Ignore Patterns for the Earth from Above folder, with /Archive and *.tmp on separate lines",
        },
      ],
      good: "**Your drives set the storage limit.** You choose which devices get each folder, and you can set one to receive changes without sending any back.",
      bad: "**Two devices have to be online together to sync.** If you close your laptop too soon, the changes wait. Syncthing has no download link to send a client.",
      review: {
        intro:
          "**Syncthing is a good Dropbox replacement for keeping your own computers in step**, but not for sharing files with anyone else.",
        good: [
          "**Your files stay on your devices.** Syncthing says it encrypts transfers, even when a relay has to pass the data along.",
          "**There’s no storage subscription.** Your drives set the limit. Share a photo library with your desktop and leave it off your laptop if space is tight.",
          "**A home server can keep a copy handy.** One person described syncing a password database across Linux, Mac and Android for about ten years with a home server running.",
        ],
        bad: [
          "**With two computers, both need to be online together.** As one user explains, a home server that stays on can help if you rarely have both computers running at once.",
          "**Sharing takes more than sending a link.** The other person needs a compatible app and a device you’ve paired with yours.",
          "**You have to set up file recovery.** Turn on versioning for each folder on the receiving device before you need it. A deletion on that device won’t go into its own version history.",
        ],
        quotes: [
          {
            kind: "good",
            text: "The way I use it, it's a 1:1 replacement for the way I used Dropbox: a directory of files that are continuously synced across different machines, with a durable central copy that gets regular snapshotted backups.",
            emphasis:
              "a durable central copy that gets regular snapshotted backups",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=48296473",
          },
          {
            kind: "good",
            text: "As side note, Syncthing is an amazing piece of software. I sync everything for my other devices into a central PC and from there I do the backups.",
            emphasis: "Syncthing is an amazing piece of software",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=48186974",
          },
          {
            kind: "bad",
            text: "it's not perfect, pretty much needs a central server you manage",
            emphasis: "pretty much needs a central server you manage",
            source: "Hacker News, 2022",
            url: "https://news.ycombinator.com/item?id=32706097",
          },
          {
            kind: "bad",
            text: "Plot twist: I get far more sync conflicts with SyncThing than I do with iCloud Drive.",
            emphasis: "far more sync conflicts with SyncThing",
            source: "Hacker News, 2023",
            url: "https://news.ycombinator.com/item?id=37626998",
          },
        ],
        questions: [
          {
            q: "How hard is Syncthing to set up?",
            a: "**It takes more steps than signing in to Dropbox.** Syncthing gives each computer an ID. Add each one’s ID on the other, then share a folder from one computer and accept it on the other.",
            sources: [
              [
                "Syncthing’s setup guide",
                "https://docs.syncthing.net/intro/getting-started.html",
              ],
              ["Syncthing’s FAQ", "https://docs.syncthing.net/users/faq.html"],
            ],
          },
          {
            q: "Can Syncthing replace your backup?",
            a: "**No, and a mistake can travel: a deletion can spread to your other devices.** Nothing like Dropbox’s 30-day restore exists until you turn on file versioning for each folder. Keep a separate backup as well.",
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
            q: "How much control do you get over what syncs where?",
            a: "**Plenty, folder by folder.** You choose which devices get each folder, and a .stignore file skips files within one. A receive-only folder takes updates without sending your edits back. **A new draft added on one Mac was still missing from the other copy eleven seconds later on the same Mac.** What you can’t do is see a file in Finder and download it only when you open it, as Dropbox’s online-only files allow.",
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
    "google-drive": {
      intro:
        "**Google Drive is Google’s online storage for files**, in the same Google Account as Gmail and Google Photos. Uploaded files came back unchanged, including the ones in a subfolder.",
      review: {
        intro:
          "**Google Drive suits you if you want a link anyone can open and a copy online, without running a server.**",
        good: [
          "**You can share a file without requiring a Google Account.** Choose ‘Anyone with the link’ and set access to viewer, commenter or editor.",
          "**Deleted files and older versions get a second chance.** Files remain in Trash for 30 days, then they’re deleted forever, and you can restore a file from Trash before that. For uploaded files such as PDFs, Google may delete an older version after 30 days or 100 newer versions unless you select Keep forever.",
          "**Files can stay online until you open them.** With streaming in Drive for desktop, files are stored in the cloud and use very little space on your computer. With mirroring, a full copy stays on your computer and is always available offline.",
        ],
        bad: [
          "**No desktop app for Linux.** Drive for desktop runs on 64-bit Windows 10 and up and on macOS Ventura 13.0 or higher. On Linux the desktop version isn’t available, so Google points you to Drive on the web.",
          "**Files usually inherit the folder’s permissions.** To restrict some files, put them in a subfolder with limited access. In a shared drive, managers can still open it.",
          "**Streamed files still count toward your Google storage.** They use very little space on your computer, but they count if you own them, in the same shared space as Gmail and Google Photos.",
        ],
        questions: [
          {
            q: "What does Google Drive cost?",
            a: "**Free with 15 GB of storage, shared with Gmail and Google Photos.** In the US, 100 GB costs $1.99 a month. US prices, checked December 2026.",
            sources: [
              ["Google One plans", "https://one.google.com/about/plans"],
            ],
          },
          {
            q: "What happens to my Dropbox files if I move them to Drive?",
            a: "**Download your Dropbox files and upload them to Drive.** Open a few copies in Drive before deleting any originals.",
            sources: [],
          },
          {
            q: "What happens when I delete a file I share with other people?",
            a: "**If you own it, it goes to your trash.** Collaborators can still view, comment on or make a copy of it until you permanently delete it. If you don’t own the file, you cannot delete it. Removing it from a shared folder moves it to the owner’s My Drive.",
            sources: [
              [
                "Share and manage access to files and folders in Google Drive",
                "https://support.google.com/drive/answer/7166529",
              ],
              [
                "Recover a deleted file in Google Drive",
                "https://support.google.com/drive/answer/1716222",
              ],
            ],
          },
        ],
      },
    },
  },
  compatibility: {
    heading: "Can I move my files to Nextcloud, Syncthing or Google Drive?",
    table: {
      takeaway:
        "**None of them replaces a separate backup,** so set one up on the same day you move.",
      columns: [
        "Online copy and links",
        "Deleted and earlier versions",
        "What to expect",
      ],
      rows: [
        {
          app: "Dropbox",
          cells: [
            { status: "verified", text: "Online, link sharing" },
            { status: "verified", text: "30 days on Basic" },
            "Free Basic space is limited to 2 GB. Deleted files can be restored from the web within the window.",
          ],
        },
        {
          app: "Syncthing",
          cells: [
            { status: "missing", text: "No online copy or link" },
            { status: "partial", text: "Versioning you turn on" },
            "Devices sync only while both are online. A deletion can spread to your other devices, so turn on versioning for that folder on the receiving device to keep a recovery copy.",
          ],
        },
        {
          app: "Nextcloud",
          cells: [
            { status: "verified", text: "On your server" },
            { status: "verified", text: "Trash and versions" },
            "You run the server at home or pay a hosting company. Public links need no account. Nextcloud says Android two-way sync can’t yet fully keep a folder matched.",
          ],
        },
        {
          app: "Google Drive",
          cells: [
            { status: "verified", text: "Online copy, link sharing" },
            { status: "verified", text: "30 days in Trash" },
            "Streamed files still count toward your Google storage if you own them. Deleted files stay in Trash for 30 days, then they’re deleted forever. Restore from Trash before that. **All 17 files in a downloaded ZIP kept their names, locations and contents.**",
          ],
        },
      ],
    },
    body: "**Try one folder for a week before you cancel anything.** If you share by link from Nextcloud, set a password and an end date.",
    evidence: {
      label: "Nextcloud on public link shares",
      href: "https://docs.nextcloud.com/server/latest/user_manual/en/files/sharing.html",
    },
  },
  outside: [
    {
      id: "nextcloud",
      name: "Nextcloud",
      icon: "nextcloud.png",
      href: "https://nextcloud.com/",
      action: "Visit Nextcloud",
    },
    {
      id: "google-drive",
      name: "Google Drive",
      icon: "folder.svg",
      href: "https://drive.google.com/",
      action: "Visit Google Drive",
    },
  ],
};
