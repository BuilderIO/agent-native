import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const acrobat: OriginalGuide = {
  slug: "acrobat",
  name: "Adobe Acrobat",
  icon: "/store-preview/brands/acrobat.png",
  window: {
    src: "/store-preview/guides/acrobat/document-acrobat.webp",
    width: 2000,
    height: 1202,
    alt: "Two pages of NASA’s Earth at Night open in Acrobat Pro for Mac, with bookmarks on the right",
  },
  slides: [
    {
      src: "/store-preview/guides/acrobat/document-acrobat.webp",
      alt: "Two pages about Naples at night from NASA’s Earth at Night in Acrobat Pro for Mac, with bookmarks on the right.",
      caption:
        "Acrobat Pro for Mac shows Naples across two pages of NASA’s Earth at Night. The bookmarks on the right take you to another chapter.",
    },
    {
      src: "/store-preview/guides/acrobat/cover-acrobat.webp",
      alt: "The cover of Earth at Night in Acrobat Pro for Mac.",
      caption:
        "Acrobat Pro keeps the cover in view while you browse the book’s chapters.",
    },
    {
      src: "/store-preview/guides/acrobat/edit-acrobat.webp",
      alt: "Acrobat Pro in editing mode with boxes around the text and labels on a page about Mount Etna.",
      caption:
        "In Edit mode, Acrobat Pro draws boxes around the text, even on top of the Mount Etna photo.",
    },
    {
      src: "/store-preview/guides/acrobat/organize-acrobat.webp",
      alt: "Page thumbnails of Earth at Night in Acrobat Pro’s Organize pages view.",
      caption:
        "Acrobat Pro’s Organize pages lets you insert, replace, split, turn or delete pages.",
    },
  ],
  plans: "Acrobat Pro costs $19.99 a month on a yearly plan billed monthly.",
  choices: [
    [
      "Preview",
      "https://support.apple.com/guide/preview/welcome/mac",
      "for signing, marking up and combining PDFs on a Mac you already own",
    ],
    [
      "Stirling PDF",
      "https://github.com/Stirling-Tools/Stirling-PDF",
      "for running PDF tools on your own server",
    ],
  ],
  guideLink: "Compare Acrobat alternatives",
  studies: [
    {
      kind: "images",
      id: "redacting-a-page-with-a-photo",
      heading: "What disappears when you redact a page?",
      body: "**Check what’s left after you black out a name.** When we removed “Etna” in PdfCraft’s Mac app, the whole photo behind the label disappeared. Acrobat Pro kept the photo but removed some neighboring words elsewhere in the book.\n\n**The word survived in hidden picture descriptions** in a copy made with PdfCraft’s command-line tool, even after cleanup. Acrobat Pro left it there with cleanup off. With the default cleanup on, Acrobat removed the word everywhere we checked, but 155 of the book’s 200 pages lost selectable text.",
      images: [
        {
          label: "Original page",
          src: "/store-preview/guides/acrobat/redaction-original.webp",
          alt: "A page about Mount Etna with a night photo of lava and city lights",
        },
        {
          label: "PdfCraft",
          src: "/store-preview/guides/acrobat/redaction-pdfcraft.webp",
          alt: "The same page after redaction in PdfCraft for Mac. The name is blacked out and the photo is missing",
        },
        {
          label: "Adobe Acrobat",
          src: "/store-preview/guides/acrobat/redaction-acrobat.webp",
          alt: "The same page after redaction in Acrobat Pro. The name is blacked out and the photo is still there",
        },
      ],
      credit: [
        {
          text: "“Earth at Night”, NASA",
          href: "https://www.nasa.gov/ebooks/earth-at-night/",
        },
        " · ",
        {
          text: "PdfCraft’s open issue about pictures",
          href: "https://github.com/storytold/pdfcraft/issues/283",
        },
      ],
    },
  ],
};
