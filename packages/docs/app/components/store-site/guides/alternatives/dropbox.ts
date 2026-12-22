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
        src: "/store-preview/guides/dropbox/dropbox-folder.webp",
        alt: "Dropbox, its folder in a file window",
        caption:
          "Dropbox, its folder in a file window. Illustration by Dropbox",
        source: "https://www.dropbox.com/desktop",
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
    },
  },
};
