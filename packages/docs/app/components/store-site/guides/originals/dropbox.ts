import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const dropbox: OriginalGuide = {
  slug: "dropbox",
  name: "Dropbox",
  icon: "/store-preview/brands/dropbox.png",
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
  plans:
    "Dropbox lists 2 GB free with Basic. For one person, Plus includes 2 TB at the regular US price of $11.99 a month or $9.99 a month billed yearly. Checked in December 2026.",
  choices: [],
  guideLink: "Best Dropbox alternatives",
  studies: [
    {
      kind: "images",
      id: "syncthing-receive",
      heading: "Will a local draft go back to the other computer?",
      body: "**A receive-only folder keeps local changes from travelling back.** We added a draft on Laptop. Syncthing showed a local addition there, and the draft was still absent from Studio eleven seconds later.",
      images: [
        {
          label: "Syncthing",
          src: "/store-preview/guides/dropbox/syncthing-dec23-receive-only.png",
          width: 1110,
          height: 946,
          alt: "Earth from Above in Receive Only mode with one local addition and Studio Mac listed as the other device",
        },
      ],
      credit: ["Our two test computers, Studio and Laptop."],
    },
  ],
};
