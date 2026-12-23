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
    "What if your files could follow you everywhere without a subscription, an account or a stranger’s server? Syncthing does that well, as long as one of your devices stays awake. It asks more of you on the first day, and it won’t give you a link to send a client.",
  edition: "Tested December 2026 · Syncthing 2.2 · Mac",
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
        "Syncthing, three shared folders on a studio Mac, with a laptop and an office server up to date",
    },
    {
      src: "/store-preview/guides/dropbox/syncthing-pairing.webp",
      alt: "Syncthing, adding a device with its ID",
      caption: "Syncthing, adding a device with its ID",
    },
    {
      src: "/store-preview/guides/dropbox/syncthing-sharing.webp",
      alt: "Syncthing, choosing which devices get a folder",
      caption: "Syncthing, choosing which devices get a folder",
    },
    {
      src: "/store-preview/guides/dropbox/syncthing-folder.webp",
      alt: "Syncthing, the details of one folder",
      caption: "Syncthing, the details of one folder",
    },
    {
      src: "/store-preview/guides/dropbox/syncthing-ignore.webp",
      alt: "Syncthing, keeping files out of a folder",
      caption: "Syncthing, keeping files out of a folder",
    },
    {
      src: "/store-preview/guides/dropbox/syncthing-recent.webp",
      alt: "Syncthing, every recent change and the device it came from",
      caption: "Syncthing, every recent change and the device it came from",
    },
    {
      src: "/store-preview/guides/dropbox/syncthing-laptop-away.webp",
      alt: "Syncthing, the laptop away while the office server stays up to date",
      caption:
        "Syncthing, the laptop away while the office server stays up to date",
    },
    {
      src: "/store-preview/guides/dropbox/syncthing-restore-deleted.webp",
      alt: "Syncthing, the deleted photograph waiting on the laptop",
      caption: "Syncthing, the deleted photograph waiting on the laptop",
    },
    {
      src: "/store-preview/guides/dropbox/syncthing-versions.webp",
      alt: "Syncthing, an earlier caption file ready to restore",
      caption: "Syncthing, an earlier caption file ready to restore",
    },
    {
      src: "/store-preview/guides/dropbox/syncthing-versioning.webp",
      alt: "Syncthing, choosing how long earlier versions are kept",
      caption: "Syncthing, choosing how long earlier versions are kept",
    },
    {
      src: "/store-preview/guides/dropbox/syncthing-receive-only.webp",
      alt: "Syncthing, a receive-only copy on the office server, with a stray file and a button to undo it",
      caption:
        "Syncthing, a receive-only copy on the office server, with a stray file and a button to undo it",
    },
  ],
  headline: "Is it easy to live with?",
  body: "**Setting it up takes patience. Living with it takes almost none.** Syncthing opens as a page in your browser. Folders are on the left, devices are on the right, and green means everything matches. The first hour is the hard part. Each device has a long ID, and both sides have to accept each other before anything moves. Then you choose a folder, tick the devices that should have it, and stop thinking about it. From there you work in Finder or File Explorer as you always did. On a Mac it can sit in the menu bar and start when you log in. Windows has no official installer, so you’ll choose one made by the community.",
  result:
    "What feels familiar: a normal folder that’s the same everywhere, like the Dropbox folder.",
  snag: "There’s no website with your files on it, and no share button.",
  comparison: "Features",
  tradeoff:
    "Syncthing keeps your devices in step without a company in the middle. It has no online copy, no links to send and no official phone app.",
  compatibility: {
    heading: "Moving a folder from Dropbox",
    body: "Your files stay ordinary files, so there’s nothing to convert. In Dropbox, choose “Make it available offline” first, so the files are really on your computer. Then copy one folder out, share it between two computers and use it for a week before you cancel anything.",
    evidence: {
      label: "Syncthing’s documentation",
      href: "https://docs.syncthing.net/",
    },
  },
  takeaway:
    "Switch if you have two or more computers of your own, one can stay on, and you’d rather not pay to store files you already own. **For that job it’s excellent.**\n\nStay with Dropbox if you send links to clients, open files on borrowed computers, or want rescue from mistakes without setting anything up.\n\nBefore you rely on it, turn on file versioning for every folder and set up a separate backup. Syncthing’s own makers say it isn’t a backup.",
  feedback:
    "Syncthing’s grades cover features, user reports and development. We couldn’t compare its speed with Dropbox, so there’s no overall grade.",
  original: "dropbox",
  studies: {},
  method: [
    [
      "Last updated December 2026. We used Syncthing 2.2 as three separate devices on one Mac, and stopped one of them to stand in for a sleeping laptop. We haven’t used Dropbox, and we didn’t try phones or relays. Those answers come from each maker’s documentation.",
    ],
    [
      "Compatibility. Doesn’t apply. Both apps keep ordinary files in sync, so there’s nothing to convert.",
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
            "It catches up. Change a file while your laptop is closed and the change waits for it. Any device that’s awake gets the new version right away, and the laptop follows when you open it.",
          ],
        },
        {
          text: [
            "What works well: **One device that stays on fixes most of the waiting.** Your laptop and desktop never need to be awake together if both can reach a third.",
          ],
        },
        {
          text: [
            "What doesn’t: Without that third device, a change stays put until both computers are on. Dropbox has no such gap, because its servers are always on.",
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
            "Not at the same moment. If the same file changes in two places before the devices can talk, Syncthing keeps both versions on every device. The older one gets “sync-conflict” in its name.",
          ],
        },
        {
          text: ["What works well: **You don’t lose either version.**"],
        },
        {
          text: [
            "What doesn’t: No message appears. You find the extra file yourself and combine the two by hand. If you keep notes open on several devices all day, expect to do this now and then. Dropbox also leaves a conflicted copy for you to sort out.",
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
            "Yes, if you’ve turned on file versioning. Delete a photograph on one computer and it soon vanishes from the others. The computer you deleted it on has nothing to restore. **The others do, and restoring it on one that can send changes brings the photograph back everywhere.**",
          ],
        },
        {
          text: [
            "What works well: You decide how long old versions are kept, up to forever, and there’s no plan to pay for.",
          ],
        },
        {
          text: [
            "What doesn’t: Versioning is off until you turn it on, for each folder and on each device. Dropbox protects you from the first day.",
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
            "What works well: A slip on the office computer can’t spread to everyone else’s.",
          ],
        },
        {
          text: [
            "What doesn’t: **It still accepts edits and deletions from the others, so it isn’t an archive.** Turn on file versioning there too. It also works only between devices you’ve paired. For a client who needs one file, you still need a link from somewhere else.",
          ],
        },
      ],
    },
  ],
  questions: [
    [
      "Is Syncthing safe?",
      "Files are encrypted between your devices, and each device has to approve the other. The makers don’t hold your files. Someone with access to one of your devices can still open what’s on it.",
      "Syncthing",
      "https://syncthing.net/",
    ],
    [
      "Does it work on a phone?",
      "On Android, through community apps such as Syncthing-Fork. On iPhone, through Synctrain, with limits on what it can do in the background.",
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
      "Yes. If your devices can’t connect directly, volunteer relays pass the encrypted data along, usually more slowly.",
      "Syncthing’s FAQ",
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
      "Syncthing keeps the same folder on all the computers you choose, with no subscription and no account. The first hour takes patience. After that you’ll rarely think about it, as long as one of your devices stays on.",
    good: [
      "**You carry on working as you do now.** It’s a normal folder in Finder or File Explorer, and your files stay ordinary files. If you’re leaving Dropbox, there’s nothing to convert. On a Mac, Syncthing can sit in the menu bar and start when you log in.",
      "**No company stores your files.** They’re encrypted on the way from one device to another, and each device has to approve the other first. It’s free, with no storage limit beyond the size of your own drives.",
      "**A closed laptop catches up.** The changes you missed arrive when you open it, as long as another device that has them is on. If the same file changed in two places in the meantime, Syncthing keeps both versions. It doesn’t tell you, though, so you have to spot the extra file and combine them yourself.",
      "**You can protect the other copies from a slip.** Set a folder to receive only on your office computer, and nothing changed in that copy reaches anyone else. It still takes edits and deletions from the others, so don’t treat it as an archive.",
    ],
    bad: [
      "**A change waits if no other device is awake.** With two computers that both sleep, it moves only when they’re on at the same time. Leave one on, or add a third that never sleeps, and most of the waiting goes away. If you’d have to buy one, count that cost. Dropbox’s servers do this job for you.",
      "**You can’t send anyone a link.** A folder only goes to devices you’ve paired. There’s no website with your files on it either, so you can’t reach them from a borrowed computer.",
      "**It won’t save you from mistakes until you ask it to.** Delete a file on one computer and it soon goes from the others. Turn on file versioning for each folder, on every device, and the other devices keep a copy you can restore. You still need a separate backup, and Syncthing’s makers say so too.",
      "**Setup leans on you, and phones lean on other people.** Every device has a long ID, and both sides must accept each other. Windows has no official installer. The Android and iPhone apps come from other developers, and iPhones limit what they do in the background. We didn’t try the phone apps.",
    ],
  },
};
