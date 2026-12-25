import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const dropboxAlternatives: AlternativesGuide = {
  slug: "dropbox",
  credits: [
    {
      text: "Dropbox picture: The profile photos are covered.",
    },
    {
      text: "Nextcloud pictures: Your files are on a server you choose, not with Nextcloud. We made up this folder on a test server; the password and end date weren’t saved yet.",
    },
  ],
  lead: "Save a photo to Dropbox and you can open it on a borrowed computer or send a client a link. **Nextcloud** does that too, but you run the server yourself or pay a company to run it. If all you need is the same folder on your own laptop and desktop, **Syncthing** does that for free without a server.",
  overview:
    "**Where will your photos be when your laptop is off?** Dropbox keeps an online copy after you upload them. Nextcloud keeps one on your server, at home or with a hosting company. Syncthing’s documentation says your devices exchange files with each other, so another device needs a copy before you shut down.",
  original: {
    intro:
      "Dropbox keeps a copy online so you can reach your files even when your computers are off.",
    good: "**A client can open a link without an account.** Dropbox also lets you keep large files online until you need them, leaving space on your drive.",
    bad: "**Space on the free plan is limited.** Dropbox Basic includes 2 GB. A larger photo library may need a paid plan.",
    slides: [
      {
        src: "/store-preview/guides/dropbox/dropbox-files.webp",
        alt: "A Dropbox folder in a web browser, with a team folder, a photo of a pink hibiscus and a PDF",
        caption: "The profile photos are covered.",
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
        "You can work in a folder on your computer and open the same files on the web. Dropbox’s help pages explain how to share them, save space and recover from mistakes.",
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
          a: "If two people edit separate copies before they sync, you can end up with a “conflicted copy”. Compare the two files and bring the edits together by hand.",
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
    nextcloud: {
      intro:
        "Nextcloud is free, open-source software for your own online storage, with apps for your computer and phone. You run the server yourself or pay a company to run it.",
      slides: [
        {
          src: "/store-preview/guides/dropbox/files-nextcloud.webp",
          alt: "A folder in Nextcloud’s web page with photos of a fox, a bus and an owl and a text file, and links to recent files, shares and deleted files on the left",
          caption: "Your files are on a server you choose, not with Nextcloud.",
          credit: {
            text: "Eagle owl: indygnome, CC BY 2.0. Fox: Jonatan Pie. Bus: Pablo Garcia Saldaña, both CC0",
            href: "https://commons.wikimedia.org/wiki/File:Bubo_bubo_portrait.jpg",
            license: "https://creativecommons.org/licenses/by/2.0/",
          },
        },
        {
          src: "/store-preview/guides/dropbox/share-nextcloud.webp",
          alt: "A photo of an old bus selected in Nextcloud, with a panel on the right for sharing it by link, where a password and an end date are switched on",
          caption:
            "We made up this folder on a test server. The password and end date weren’t saved yet.",
          width: 1920,
          height: 1200,
          credit: {
            text: "Eagle owl: indygnome, CC BY 2.0. Fox: Jonatan Pie, CC0. Bus: Pablo Garcia Saldaña, CC0",
            href: "https://commons.wikimedia.org/wiki/File:Bubo_bubo_portrait.jpg",
            license: "https://creativecommons.org/licenses/by/2.0/",
          },
        },
      ],
      review: {
        intro:
          "Nextcloud is two parts. The server program holds your files and their earlier versions. The desktop app on your computer keeps a matching folder, or, on a Mac, shows your files online and downloads them when you open them. People you share with can open a public link in a browser, with no account. We opened our files in a browser on a test server; the rest follows Nextcloud’s manuals. Everything here is in the free version, not the paid Enterprise edition.",
        good: [
          "**You can send people a link.** A client can view and download without an account, and can’t change your copy unless you allow it.",
          "**Your computers can be off.** The server holds the online copy, and deleted files wait in a trash bin you can restore from.",
          "**You choose where the files live.** Keep the server at home, or pay a hosting company to run it for you.",
        ],
        bad: [
          "**You need a server, and that costs money.** The software is free, but an always-on computer at home or a hosting company’s monthly bill is not.",
          "**Setting it up is more work than Dropbox.** Someone has to install the server, keep it updated and back it up. That is you, or the hosting company you pay.",
          "**Android two-way sync is not finished.** Nextcloud’s manual says its Android app can’t yet fully keep a folder matched in both directions.",
        ],
        questions: [
          {
            q: "Can I put a password and an end date on a public link?",
            a: "Yes. When you make a public link, you can password-protect it and set an expiration date, after which the link stops working. The person opening the link still needs no account on your server.",
            sources: [
              [
                "Nextcloud on file sharing",
                "https://docs.nextcloud.com/server/latest/user_manual/en/files/sharing.html",
              ],
            ],
          },
          {
            q: "Can I use Nextcloud in a web browser, without installing anything?",
            a: "Yes. You can open, create and search your files there. Your account lives on your server, or on the hosting company’s server if you pay one to run it.",
            sources: [
              [
                "Nextcloud on using the web interface",
                "https://docs.nextcloud.com/server/latest/user_manual/en/files/access_webgui.html",
              ],
              ["Nextcloud’s download page", "https://nextcloud.com/install/"],
            ],
          },
          {
            q: "Can several people add files to the same shared folder?",
            a: "Yes. Besides a read-only link for viewing and downloading, a public folder link can allow upload and editing, so several people can add and change files in that one folder.",
            sources: [
              [
                "Nextcloud on file sharing",
                "https://docs.nextcloud.com/server/latest/user_manual/en/files/sharing.html",
              ],
            ],
          },
          {
            q: "Can I get a deleted file back?",
            a: "Yes, while it is still in the trash bin. The server also keeps earlier versions of changed files, which you can restore or download from the Versions tab.",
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
        "Syncthing is a free, open-source app that keeps folders in sync on devices you choose.",
      good: "**Your drives set the storage limit.** You choose which devices get each folder, and you can set one to receive changes without sending any back.",
      bad: "**Two devices have to be online together to sync.** If you close your laptop too soon, the changes wait. Syncthing has no download link to send a client.",
      review: {
        intro:
          "You can set a folder to receive changes without sending any back. We paired two copies of Syncthing 2.2.0 on one Mac and called them Studio and Laptop. Studio appears as “Studio Mac” in the pictures. A blank test JPEG and its caption matched on both. We then added a draft to a receive-only folder on Laptop, and eleven seconds later it was still absent from Studio.",
        good: [
          "**Your files stay on your devices.** Syncthing says it encrypts transfers, even when a relay has to pass the data along.",
          "**There’s no storage subscription.** Your drives set the limit. Share a photo library with your desktop and leave it off your laptop if space is tight.",
          "**A home server can keep a copy handy.** One person described syncing a password database across Linux, Mac and Android for about ten years with a home server running.",
        ],
        bad: [
          "**With two computers, both need to be online together.** As one user explains, a home server that stays on can help if you rarely have both computers running at once.",
          "**Sharing takes more than sending a link.** Syncthing’s guide says the other person needs a compatible app and a device you’ve paired with yours.",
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
            q: "How do I connect two computers?",
            a: "Syncthing gives each computer an ID. Add the laptop’s ID on the desktop and the desktop’s ID on the laptop. Share a folder from one computer and accept it on the other.",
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
            a: "No. A deletion can spread to your other devices. Turn on file versioning to recover earlier copies and keep a separate backup.",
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
            a: "Yes. Share only the folders you need on that laptop. You can also skip files within a shared folder by listing them in a .stignore file on that laptop. If you want to see a file in Finder and download it when you open it, Dropbox offers that option.",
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
  compatibility: {
    heading: "Can I move my files to Nextcloud or Syncthing?",
    table: {
      takeaway:
        "None of the three replaces a separate backup, so set one up on the same day you move.",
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
            "You run the server at home or pay a hosting company. Public links need no account. Nextcloud’s manual says Android two-way sync can’t yet fully keep a folder matched.",
          ],
        },
      ],
    },
    body: "**Try one folder first.** Make it available offline, copy it out of your Dropbox folder, share that copy for a week, and use it before you cancel anything. If you share by link from Nextcloud, set a password and an end date.",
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
  ],
};
