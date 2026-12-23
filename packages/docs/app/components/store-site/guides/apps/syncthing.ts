import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const syncthing: AppGuide = {
  id: "syncthing",
  name: "Syncthing",
  path: "/apps/reviews/syncthing/",
  title: "Syncthing review 2027: Can it replace Dropbox?",
  description:
    "Syncthing suits people who want their own devices kept in step, with no account and no storage bill. Keep Dropbox if you send clients links.",
  intro:
    "If you only use Dropbox to keep two computers in sync, Syncthing can do that for free. What happens if you close your laptop before the other computer gets the file?",
  edition: "Syncthing · Documentation and user reports",
  choice: "A free, open-source way to keep your own devices in step",
  reason:
    "Syncthing keeps folders the same across your own computers, with no account and no storage bill.",
  slides: [],
  headline: "How do I share a folder?",
  body: "**Start with the two computers you want to connect.** Syncthing’s setup guide says to add the laptop’s device ID on the desktop and the desktop’s ID on the laptop. Share a folder from one computer, then accept it on the other and choose where to save it.\n\nDropbox’s pictures show a shortcut for sending one file to a client. On a Mac, you can copy a Dropbox link from Finder. The client can open it in a browser.",
  result:
    "Syncthing keeps a copy on each device you choose, so you can open your files offline.",
  snag: "For someone who just wants to read a PDF, pairing devices is a lot to ask.",
  comparison: "Features",
  tradeoff:
    "Dropbox says it keeps an online copy you can reach from another computer. Syncthing lets you decide which devices store each folder and which can send changes back.",
  compatibility: {
    heading: "Moving a folder from Dropbox",
    body: "Dropbox recommends making files available offline before you need them without an internet connection. On a Mac, choose “Make available offline” and wait for the download to finish. Copy one folder outside Dropbox and share that copy between two computers with Syncthing. Try it for a week before you cancel anything.",
    evidence: {
      label: "Dropbox on offline access",
      href: "https://help.dropbox.com/sync/access-files-offline",
    },
  },
  takeaway:
    "**Switch to Syncthing** if you mostly move files between your own computers and they’re often online together. If they rarely overlap, a home server can hold the latest copy for you. Factor in the cost if you’d need to buy one.\n\n**Keep Dropbox** if you send clients links, open files on borrowed computers or need online-only folders to save disk space.\n\nBefore you switch, try one folder you’ve made available offline. Keep a separate backup and turn on versioning on the devices that receive changes.",
  original: "dropbox",
  studies: {},
  method: [
    [
      "We removed Dropbox’s Development grade because we couldn’t confirm whether its file sync app changed in July, August or September.",
    ],
    [
      "Last updated December 2026. We used Syncthing’s documentation and Dropbox’s help and pricing pages for the feature table. Users described how they keep devices in sync and deal with conflicting edits.",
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
  ],
  stories: [
    {
      kind: "story",
      id: "can-it-keep-up-when-my-laptop-is-asleep",
      heading: "Can it keep up when my laptop is asleep?",
      blocks: [
        {
          text: [
            "With two computers, **both need to be online at the same time**. If you edit a photo on your desktop while your laptop is asleep, keep the desktop on until the laptop can get the photo.",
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
            "You can both edit a file, but you may have to put the changes together yourself.",
          ],
        },
        {
          text: [
            "Syncthing’s documentation says it keeps both copies if they change before they sync. **Look for “sync-conflict” in one of the filenames** and compare it with the other copy.",
          ],
        },
        {
          text: [
            "One Obsidian user describes sorting out conflicting notes by hand. Dropbox’s help pages also describe how two people editing offline can end up with a conflicted copy.",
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
            "Syncthing’s versioning guide says a device can save an older copy when it receives a change from another device. **Turn on versioning before you need it.** It’s off by default, and you choose it separately for each folder on each device.",
          ],
        },
        {
          text: [
            "If you delete a photo on your desktop, look for it on the laptop. The laptop can keep the photo if it had versioning on when the deletion arrived. The desktop won’t save a copy of its own deletion.",
          ],
        },
        {
          text: [
            "Dropbox says its free Basic plan keeps deleted files for 30 days automatically.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "can-i-stop-one-copy-from-sending-changes-back",
      heading: "Can I stop one copy from sending changes back?",
      blocks: [
        {
          text: [
            "Yes. Syncthing’s guide to folder types describes a **receive-only folder**. It gets changes from other devices without sending its own edits back.",
          ],
        },
        {
          text: [
            "Say you keep a copy of your photo library on a family computer. If someone crops a photo in that receive-only folder, the original on your laptop stays intact.",
          ],
        },
        {
          text: [
            "If you delete the original on your laptop, though, the deletion can reach the family computer. Keep a separate backup.",
          ],
        },
      ],
    },
  ],
  questions: [
    [
      "Is Syncthing safe?",
      "Syncthing says it encrypts transfers between paired devices. The files are still on each computer, so anyone who can open the folder there can read them.",
      "Syncthing",
      "https://syncthing.net/",
    ],
    [
      "Does it work on a phone?",
      "Syncthing lists community apps for Android and iPhone. We haven’t tested them, so try syncing a folder on your phone before you switch.",
      "Syncthing’s list of community apps",
      "https://docs.syncthing.net/users/contrib.html",
    ],
    [
      "Can I keep some folders off my laptop?",
      "Yes. Don’t share them with it, or add rules for the files it should skip.",
      "Rules for ignoring files",
      "https://docs.syncthing.net/users/ignoring.html",
    ],
    [
      "Does it work away from home?",
      "Syncthing says that when your devices can’t connect directly, a relay can pass along the encrypted files. Both devices still need to be online.",
      "Syncthing’s FAQ",
      "https://docs.syncthing.net/users/faq.html",
    ],
    [
      "Can Syncthing replace my backup?",
      "No. Deleting a file can remove it from the other devices too. Keep a separate backup even if you turn on file versioning.",
      "Syncthing’s advice on backups",
      "https://docs.syncthing.net/users/faq.html",
    ],
  ],
  reports: [
    {
      name: "Syncthing",
      love: "**It keeps going for years** with hardly any attention.",
      miss: "**A device that’s always on**, and less to sort out when edits to the same note conflict.",
      quotes: [
        {
          text: "I have never had any issues, and I have been running this setup for many years",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=48186974",
        },
        {
          text: "pretty much frictionless",
          source: "Hacker News, 2022",
          href: "https://news.ycombinator.com/item?id=30498781",
        },
        {
          text: "It requires that at least two machines be up for syncing to happen, but if you have a home server that isn’t a problem",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=38051636",
        },
        {
          text: "i have regular conflicts which i just deal with manually",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=37253055",
        },
      ],
    },
  ],
  verdict: {
    intro:
      "**Syncthing suits people who want their files on their own computers.** Its setup guide explains how to pair devices and choose the folders they share. Dropbox is the simpler choice if your clients just need a link.",
    good: [
      "**Your files stay local.** Syncthing’s FAQ explains how each device keeps its own copy. You can edit files offline and sync later.",
      "**You supply the storage.** Syncthing is free and needs no account. Your drives set the limit, and Syncthing says the files are encrypted in transit.",
      "**A home server can keep the latest copy.** One user described syncing through a central computer that also backs up the files.",
      "**You decide which edits travel.** Syncthing says you can set a folder to receive changes without sending any back.",
    ],
    bad: [
      "**With two computers, timing matters.** If you close your laptop before the desktop gets your changes, they have to wait until both computers are online again.",
      "**Clients need a paired device.** Syncthing shares folders with devices you approve. Dropbox says a client can open a view-only link without signing up.",
      "**A deletion can spread.** Turn on file versioning in advance for each folder you want to protect. The device that receives the deletion can then keep a recovery copy.",
      "**Conflicting edits take work.** Change the same note on two devices before they sync and you may have two copies to reconcile by hand.",
    ],
  },
};
