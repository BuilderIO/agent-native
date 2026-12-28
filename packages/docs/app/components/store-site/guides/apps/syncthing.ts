import { clipSlide, syncthingFileVersioning, syncthingFolder } from "../clips";
import { syncPerformance } from "../dropbox-sync";
import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const syncthing: AppGuide = {
  id: "syncthing",
  name: "Syncthing",
  path: "/apps/reviews/syncthing/",
  opensWithClip: true,
  title: "Syncthing review 2027: Can it replace Dropbox?",
  description:
    "Syncthing keeps folders in sync between your own devices for free. Both devices need to be online together, and there’s no Dropbox-style link to send a client.",
  intro:
    "Syncthing keeps folders in step across your own computers, directly between them. That costs nothing, until **you need a file while every computer is off**.",
  edition: "Syncthing 2.2.0 on Mac · December 2026",
  choice: "A free Dropbox alternative for keeping your own devices in step",
  reason:
    "Syncthing keeps folders in sync across your own computers. Unlike Dropbox, it doesn’t give you a link you can send to a client.",
  slides: [
    clipSlide(syncthingFolder),
    {
      src: "/store-preview/guides/dropbox/syncthing-dec23-folder-cropped.png",
      width: 1110,
      height: 864,
      alt: "Earth from Above in Syncthing, shared with Laptop and marked Up to Date",
    },
    {
      src: "/store-preview/guides/dropbox/syncthing-dec23-ignore.png",
      width: 1800,
      height: 1330,
      alt: "Ignore Patterns for the Earth from Above folder, with /Archive and *.tmp on separate lines",
    },
  ],
  hideOriginalGallery: true,
  headline: "How do I share a folder?",
  body: "**Start with the two computers you want to connect.** Add each computer’s device ID on the other, share a folder from one, then accept it on the other and choose where to save it.\n\nDropbox is simpler when a file has to reach a client. On a Mac, you can copy a link from Finder, and the client can open it in a browser.",
  result:
    "**A deletion travels just like an edit.** If you delete a photo on one computer, it can disappear from the other too. Keep a separate backup.",
  snag: "For someone who just wants to read a PDF, pairing devices is a lot to ask.",
  comparison: "Features",
  tradeoff:
    "**Syncthing lets you decide which devices store each folder** and which can send changes back. There is no online copy waiting when every computer is off, and no link to send other people.",
  compatibility: {
    heading: "Moving a folder from Dropbox",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "**Copy one folder out of Dropbox and try Syncthing for a week** before cancelling anything.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Dropbox folder onto your own devices",
          cells: [
            { status: "partial", text: "Copy it out first" },
            "Copy the folder outside Dropbox, then share that copy between two computers with Syncthing.",
          ],
        },
        {
          app: "Folder shared between two copies of Syncthing",
          cells: [
            { status: "verified", text: "Edits and a deletion came across" },
            "Edits to a caption and a deleted JPEG reached the other copy. Separate computers weren’t tested.",
          ],
        },
        {
          app: "Draft added to a receive-only folder",
          cells: [
            { status: "verified", text: "Stayed off the other copy" },
            "A receive-only folder can take changes without sending local edits back. **A new draft was still missing from the other copy eleven seconds later.**",
          ],
        },
        {
          app: "Recovery of a deleted file",
          cells: [
            { status: "partial", text: "Versioning must be on first" },
            "Turn on versioning for each folder on the receiving device. It won’t save its own deletions.\n\nSyncthing listed an older copy of the deleted JPEG, but **restoring it wasn’t tried**.",
          ],
        },
      ],
    },
    body: "**Make files available offline first.** In Dropbox on a Mac, choose “Make available offline” and wait for the download to finish before you copy the folder.",
    evidence: {
      label: "Dropbox on offline access",
      href: "https://help.dropbox.com/sync/access-files-offline",
    },
  },
  takeaway:
    "**Switch to Syncthing** if you mostly move files between your own computers and they’re often online together. If they rarely overlap, a home server can hold the latest copy for you.\n\nFactor in the cost if you’d need to buy one.\n\n**Keep Dropbox** if you send clients links, open files on borrowed computers or need online-only folders to save disk space.\n\nBefore you switch, try one folder you’ve made available offline. Keep a separate backup and turn on versioning on the devices that receive changes.",
  performance: syncPerformance.summary,
  original: "dropbox",
  studies: {},
  method: [
    [
      "We removed Dropbox’s Development grade because we couldn’t confirm whether its file sync app changed in July, August or September.",
    ],
    [
      "We used a script to set up two local copies of Syncthing 2.2.0 on one Mac. We checked ignore rules in one of the three shared folders.\n\nSyncthing listed one version each for the caption and the deleted JPEG. We didn’t restore either file.\n\nThe feature table draws on Syncthing’s documentation and Dropbox’s help and pricing pages.",
    ],
    [
      "Syncthing explains how to ",
      {
        text: "pair devices and share folders",
        href: "https://docs.syncthing.net/intro/getting-started.html",
      },
      " and how to ",
      {
        text: "limit which devices can send changes",
        href: "https://docs.syncthing.net/users/foldertypes.html",
      },
      ".",
    ],
    [
      "See how Syncthing handles ",
      {
        text: "conflicting edits",
        href: "https://docs.syncthing.net/users/syncing.html",
      },
      " and ",
      {
        text: "older versions",
        href: "https://docs.syncthing.net/users/versioning.html",
      },
      ", and how Dropbox handles ",
      {
        text: "conflicted copies",
        href: "https://help.dropbox.com/organize/conflicted-copy",
      },
      " and ",
      {
        text: "deleted files",
        href: "https://help.dropbox.com/delete-restore/recover-deleted-files-folders",
      },
      ".",
    ],
    [
      "Pictures: These show two copies of Syncthing on one Mac, called Studio (listed as Studio Mac) and Laptop. We set ignore rules for one folder on Studio Mac; the Archive subfolder and a .tmp file stayed on that copy.\n\nThe three entries for Captions.txt cover the first sync and two later edits. We didn’t restore either file.\n\nWe added a draft to the receive-only folder on Laptop; eleven seconds after the draft was added, it was absent from Studio.",
    ],
  ],
  notes: {
    "earlier-versions-and-deleted-files":
      "Dropbox: 30 days on Basic. Syncthing: You turn it on, and it saves only changes that come from other devices.",
    "share-without-letting-others-make-changes":
      "Dropbox: a folder link can be read only, for viewing and downloading. Syncthing: Set your folder to Send Only to keep changes from paired devices out of your copy.",
    "choose-what-each-computer-keeps": "Syncthing: with a list of rules.",
    "iphone-and-ipad-app": "Syncthing: Made by other developers.",
    "android-app": "Syncthing: Made by other developers.",
    "straight-across-your-home-or-office-network":
      "Dropbox: Not in the Mac version Dropbox recommends. Syncthing: computers sync directly with each other.",
  },
  stories: [
    {
      kind: "story",
      id: "can-it-keep-up-when-my-laptop-is-asleep",
      heading: "Can it keep up when my laptop is asleep?",
      blocks: [
        {
          text: [
            "**For a direct transfer, both computers need to be online at the same time.** If you edit a photo on your desktop while your laptop is asleep, keep the desktop on until the laptop can get the photo.",
          ],
        },
        {
          images: [
            {
              label: "Syncthing",
              detail: "Two copies on one Mac",
              src: "/store-preview/guides/dropbox/syncthing-dec23-recent.png",
              alt: "Recent changes from Studio Mac, including three entries for Captions.txt and a deletion for Red Dunes.jpg",
              width: 1800,
              height: 816,
            },
          ],
        },
        {
          text: [
            "One Syncthing user on Hacker News describes keeping a home server online. If it keeps a copy and stays on, the desktop and laptop can each connect to it at different times.",
          ],
        },
        {
          text: [
            "Dropbox says an uploaded copy stays available online after you shut down. You don’t need to keep a server running at home.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "can-two-people-edit-the-same-file",
      heading: "Can two people edit the same file?",
      blocks: [
        {
          text: [
            "**Syncthing is a poor choice for working on one document together.** You can both edit a file, but you may have to put the changes together yourself.",
          ],
        },
        {
          text: [
            "**Both copies are kept if they change before they sync.** Look for “sync-conflict” in one of the filenames and compare it with the other copy.",
          ],
        },
        {
          text: [
            "One Obsidian user describes sorting out conflicting notes by hand. Dropbox describes the same problem when two people edit offline: a conflicted copy to sort out.",
          ],
        },
        {
          images: [
            {
              label: "Syncthing",
              detail: "Recent Changes",
              src: "/store-preview/guides/dropbox/syncthing-sync-conflict.webp?v=e37c871de0",
              alt: "Syncthing Recent Changes in the Workshop Notes folder listing both meeting-notes.md from Desk Mac and the conflicting copy meeting-notes.sync-conflict-20261227-212341-LFOHIJ3.md from Studio Laptop.",
              width: 1450,
              height: 435,
            },
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "can-i-get-back-a-file-i-deleted",
      heading: "Can I get back a file I deleted?",
      blocks: [
        {
          text: [
            "**Only if you turned on versioning beforehand.** A device can then save an older copy when it receives a change. It’s off by default, for each folder on each device.",
          ],
        },
        {
          images: [
            {
              label: "Syncthing",
              detail: "Versioning setting",
              src: "/store-preview/guides/dropbox/syncthing-dec23-versioning.png",
              alt: "Staggered File Versioning with a maximum age of 365 days and a cleanup interval of 3,600 seconds",
              width: 1800,
              height: 1490,
            },
            {
              label: "Syncthing",
              detail: "Restore Versions",
              src: "/store-preview/guides/dropbox/syncthing-dec23-versions.png",
              alt: "Restore Versions lists Captions.txt and Red Dunes.jpg with neither selected",
              width: 1800,
              height: 820,
            },
          ],
        },
        {
          text: [
            "If you delete a photo on your desktop, look for it on the laptop. The laptop can keep the photo if it had versioning on when the deletion arrived.",
          ],
        },
        {
          text: ["The desktop won’t save a copy of its own deletion."],
        },
        {
          text: [
            "Dropbox says its free Basic plan keeps deleted files for 30 days automatically.",
          ],
        },
      ],
      clip: syncthingFileVersioning,
    },
    {
      kind: "story",
      id: "can-i-stop-one-copy-from-sending-changes-back",
      heading: "Can I stop one copy from sending changes back?",
      blocks: [
        {
          text: [
            "A receive-only folder accepts updates from your other computers but keeps your edits local. We added a draft to one of two copies running on the same Mac. Eleven seconds later, the other copy still didn’t have it.",
          ],
        },
        {
          images: [
            {
              label: "Syncthing",
              src: "/store-preview/guides/dropbox/syncthing-dec23-receive-only.png",
              alt: "Earth from Above in Receive Only mode with one local addition and Studio Mac listed as the other device",
              width: 1110,
              height: 946,
            },
          ],
        },
        {
          text: ["Syncthing marked the draft as a local addition."],
        },
        {
          text: [
            "**A receive-only folder still gets deletions.** Delete a file on the sending device and it disappears from the receive-only copy too. Keep a separate backup.",
          ],
        },
      ],
    },
  ],
  questions: [
    [
      "Is Syncthing safe?",
      "**Syncthing says it encrypts transfers between paired devices.** The files are still on each computer, so anyone who can open the folder there can read them.",
      "Syncthing",
      "https://syncthing.net/",
    ],
    [
      "Does it work on a phone?",
      "**Syncthing lists community apps for Android and iPhone, untested here.** Phone syncing wasn’t tried, so those apps may not behave like the desktop ones.",
      "Syncthing’s list of community apps",
      "https://docs.syncthing.net/users/contrib.html",
    ],
    [
      "Can I keep some folders off my laptop?",
      "**Yes. Don’t share those folders with it.** Or add rules for the files it should skip.",
      "Rules for ignoring files",
      "https://docs.syncthing.net/users/ignoring.html",
    ],
    [
      "Does it work away from home?",
      "**Yes, through a relay.** Syncthing says that when devices can’t connect directly, a relay can pass along the encrypted files. Both devices still need to be online.",
      "Syncthing’s FAQ",
      "https://docs.syncthing.net/users/faq.html",
    ],
    [
      "Can Syncthing replace my backup?",
      "**No.** Deleting a file can remove it from the other devices too. Keep a separate backup even if you turn on file versioning.",
      "Syncthing’s advice on backups",
      "https://docs.syncthing.net/users/faq.html",
    ],
  ],
  reports: [
    {
      name: "Syncthing",
      love: "**One person reports years of trouble-free use.** Another found syncing easy.",
      miss: "**A device that’s always on**, and less to sort out when edits to the same note conflict.",
      quotes: [
        {
          text: "I have never had any issues, and I have been running this setup for many years",
          emphasis: "I have never had any issues",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=48186974",
        },
        {
          text: "pretty much frictionless",
          emphasis: "pretty much frictionless",
          source: "Hacker News, 2022",
          href: "https://news.ycombinator.com/item?id=30498781",
        },
        {
          text: "It requires that at least two machines be up for syncing to happen, but if you have a home server that isn’t a problem",
          emphasis: "at least two machines be up for syncing to happen",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=38051636",
        },
        {
          text: "i have regular conflicts which i just deal with manually",
          emphasis: "regular conflicts which i just deal with manually",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=37253055",
        },
      ],
    },
  ],
  verdict: {
    intro:
      "**Can you leave Dropbox and still get at your files when your computers are off?** Keep Dropbox if clients need to open a link in a browser.",
    good: [
      "**Your files stay local.** Each device keeps its own copy. You can edit files offline and sync later.",
      "**You supply the storage.** Syncthing is free and needs no account. Your drives set the limit, and Syncthing says the files are encrypted in transit.",
      "**A home server can keep the latest copy.** One user described syncing through a central computer that also backs up the files.",
      "**You decide which edits travel.** You can set a folder to receive changes without sending any back.",
    ],
    bad: [
      "**With two computers, timing matters.** If you close your laptop before the desktop gets your changes, they have to wait until both computers are online again.",
      "**Clients need a paired device.** Syncthing shares folders with devices you approve. Dropbox says a client can open a view-only link without signing up.",
      "**A deletion can spread.** Turn on file versioning in advance for each folder you want to protect. The device that receives the deletion can then keep a recovery copy.",
      "**Conflicting edits take work.** Change the same note on two devices before they sync and you may have two copies to reconcile by hand.",
    ],
  },
};
