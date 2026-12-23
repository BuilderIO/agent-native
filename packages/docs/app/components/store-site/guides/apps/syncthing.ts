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
  edition: "Tested December 2026 · Syncthing 2.2.0 on Mac",
  choice: "A free, open-source way to keep your own devices in step",
  reason:
    "Syncthing keeps folders the same across your own computers, with no account and no storage bill.",
  window: {
    src: "/store-preview/guides/dropbox/syncthing-overview.webp",
    width: 2400,
    height: 1500,
    alt: "Syncthing, three shared folders on a studio Mac, with a laptop and an office server up to date",
  },
  slides: [
    {
      src: "/store-preview/guides/dropbox/syncthing-overview.webp",
      alt: "Syncthing, three shared folders on a studio Mac, with a laptop and an office server up to date",
      caption:
        "Syncthing shows three folders on the studio Mac. The laptop and office server are both up to date.",
    },
    {
      src: "/store-preview/guides/dropbox/syncthing-pairing.webp",
      alt: "Syncthing, adding a device with its ID",
      caption:
        "Syncthing asks for the other computer’s ID. You’ll also need to add this computer on the other end.",
    },
    {
      src: "/store-preview/guides/dropbox/syncthing-sharing.webp",
      alt: "Syncthing, choosing which devices get a folder",
      caption:
        "Both the laptop and the office server get this Syncthing folder. Clear a box to stop sharing it with that device.",
    },
    {
      src: "/store-preview/guides/dropbox/syncthing-folder.webp",
      alt: "Syncthing shows the folder type, version history settings and devices sharing Earth from Above",
      caption:
        "Expand Earth from Above in Syncthing to see which devices share it and how long older versions are kept.",
    },
    {
      src: "/store-preview/guides/dropbox/syncthing-ignore.webp",
      alt: "Syncthing’s Ignore Patterns for a folder named Earth from Above",
      caption:
        "On this Mac, Syncthing skips the Archive folder and temporary files that match these rules.",
    },
    {
      src: "/store-preview/guides/dropbox/syncthing-recent.webp",
      alt: "Syncthing’s list of recent changes shows the device, action and file path for each entry",
      caption:
        "Syncthing’s Recent Changes shows which device edited the captions or deleted a photo.",
    },
    {
      src: "/store-preview/guides/dropbox/syncthing-laptop-away.webp",
      alt: "Syncthing, the laptop away while the office server stays up to date",
      caption:
        "Syncthing shows the laptop disconnected while the office server is up to date.",
    },
    {
      src: "/store-preview/guides/dropbox/syncthing-restore-deleted.webp",
      alt: "Syncthing, the deleted photograph waiting on the laptop",
      caption:
        "Red Dunes.jpg is still available in Syncthing’s Restore Versions window on the laptop.",
    },
    {
      src: "/store-preview/guides/dropbox/syncthing-versions.webp",
      alt: "Syncthing, an earlier caption file ready to restore",
      caption:
        "Syncthing offers earlier copies of the caption file and a photo.",
    },
    {
      src: "/store-preview/guides/dropbox/syncthing-versioning.webp",
      alt: "Syncthing, choosing how long earlier versions are kept",
      caption:
        "This Syncthing folder keeps older versions for up to 365 days. Set the maximum age to zero to remove the age limit.",
    },
    {
      src: "/store-preview/guides/dropbox/syncthing-receive-only.webp",
      alt: "Syncthing, a receive-only copy on the office server, with a stray file and a button to undo it",
      caption:
        "The office server has one local change. Syncthing offers to undo it with Revert Local Changes.",
    },
  ],
  headline: "Is it easy to live with?",
  body: "**Pairing is the part that takes some care.** On the Mac, Syncthing opens a control panel in your browser. Add the other computer by its device ID, then add this Mac on the other computer. Choose a folder and tick the devices that should get it. After that you can work in Finder. If a file hasn’t arrived, check the device list on the right for a disconnected computer.\n\nDropbox’s own pictures show a different use for the browser. You can open your files there, and on a Mac you can copy a Dropbox link straight from Finder.",
  result:
    "Your photos and documents stay in ordinary folders that you can open offline.",
  snag: "The browser page manages your devices. It doesn’t give you a link you can send to a client.",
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
      "Last updated December 2026. We ran three copies of Syncthing 2.2.0 on one Mac and stopped one to stand in for a sleeping laptop. The pictures show those copies as the studio Mac, laptop and office server. We used Dropbox’s help and pricing pages for its features and plans. We didn’t test Dropbox, phone apps or relays.",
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
          images: [
            {
              label: "Syncthing",
              detail:
                "the laptop away while the office server stays up to date",
              src: "/store-preview/guides/dropbox/syncthing-laptop-away.webp",
              alt: "Syncthing, the laptop away while the office server stays up to date",
              width: 2400,
              height: 1500,
            },
          ],
        },
        {
          text: [
            "Your laptop can catch up when it wakes, as long as it can reach a device with the latest copy. If you edit a photo on your desktop, leave the desktop online until another device has it.",
          ],
        },
        {
          text: [
            "What works well: **A third device can bridge the gap.** Share the folder with an office server that stays on and your laptop and desktop can sync with it at different times.",
          ],
        },
        {
          text: [
            "What doesn’t: With just two computers, the change waits until they’re both online. Dropbox’s help pages describe how an uploaded copy stays available even after you shut down.",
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
          images: [
            {
              label: "Syncthing",
              detail: "the deleted photograph waiting on the laptop",
              src: "/store-preview/guides/dropbox/syncthing-restore-deleted.webp",
              alt: "Syncthing, the deleted photograph waiting on the laptop",
              width: 2400,
              height: 1500,
            },
            {
              label: "Syncthing",
              detail: "an earlier caption file ready to restore",
              src: "/store-preview/guides/dropbox/syncthing-versions.webp",
              alt: "Syncthing, an earlier caption file ready to restore",
              width: 2400,
              height: 1500,
            },
            {
              label: "Syncthing",
              detail: "choosing how long earlier versions are kept",
              src: "/store-preview/guides/dropbox/syncthing-versioning.webp",
              alt: "Syncthing, choosing how long earlier versions are kept",
              width: 2400,
              height: 1500,
            },
          ],
        },
        {
          text: [
            "Yes, if versioning was on for that folder on another device when it received the deletion. **Look on that other device.** If you deleted a photo on your desktop, open the folder in Syncthing on your laptop and choose Versions.",
          ],
        },
        {
          text: [
            "What works well: Restore Versions lets you pick out a single photo. Restore it on a device that sends changes and the other connected devices can get it back too.",
          ],
        },
        {
          text: [
            "What doesn’t: Versioning is off by default. Turn it on for each folder on each device where you want a recovery copy. Dropbox says Basic keeps deleted files for 30 days automatically.",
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
          images: [
            {
              label: "Syncthing",
              detail:
                "a receive-only copy on the office server, with a stray file and a button to undo it",
              src: "/store-preview/guides/dropbox/syncthing-receive-only.webp",
              alt: "Syncthing, a receive-only copy on the office server, with a stray file and a button to undo it",
              width: 2400,
              height: 1500,
            },
          ],
        },
        {
          text: [
            "Yes. Set a folder to receive only on one device, and nothing changed there reaches the others. If someone drops a stray file into that copy, Syncthing points it out and offers a button to put things back.",
          ],
        },
        {
          text: [
            "What works well: A stray file on the office computer stays there. You can use Revert Local Changes to discard it.",
          ],
        },
        {
          text: [
            "What doesn’t: **It still accepts edits and deletions from other devices.** Keep a separate backup.",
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
      miss: "**Something that’s always on**, and less tidying up after two people change the same note.",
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
      "On a Mac, you save a photo to a Syncthing folder right in Finder. **What happens if you close the lid too soon?** If no other device has picked up the photo, it stays on your laptop until you’re back online.",
    good: [
      "**You keep working in Finder.** Choose a folder on your Mac and share it with your other computers. You can open the files offline, and there’s nothing to convert if you’re leaving Dropbox.",
      "**You supply the storage.** Syncthing is free and needs no account. Your drives set the limit, and Syncthing says the files are encrypted in transit.",
      "**A closed laptop can catch up later.** If your office server has the latest copy, your desktop can shut down before you open the laptop.",
      "**You can protect the other copies from a slip.** Set a folder to receive only on your office computer, and nothing changed in that copy reaches anyone else. It still takes edits and deletions from the others, so don’t treat it as an archive.",
    ],
    bad: [
      "**With two computers, timing matters.** Both have to be online together for changes to travel. Check that the other computer is up to date before you close the lid.",
      "**There’s no link to send a client.** Syncthing shares folders with paired devices. Dropbox says a client can open a view-only link without signing up.",
      "**A deletion can spread.** Turn on file versioning in advance for each folder you want to protect. The device that receives the deletion can then keep a recovery copy.",
      "**Conflicting edits take work.** Change the same note on two devices before they sync and you may have two copies to reconcile by hand.",
    ],
  },
};
