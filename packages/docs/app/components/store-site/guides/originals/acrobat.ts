import { acrobatPerformance } from "../acrobat-performance";
import type { OriginalGuide } from "../types";
import { creditParts, works } from "../works";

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
    },
    {
      src: "/store-preview/guides/acrobat/cover-acrobat.webp",
      alt: "The cover of Earth at Night in Acrobat Pro for Mac.",
    },
    {
      src: "/store-preview/guides/acrobat/edit-acrobat.webp",
      alt: "Acrobat Pro in editing mode with boxes around the text and labels on a page about Mount Etna.",
    },
    {
      src: "/store-preview/guides/acrobat/organize-acrobat.webp",
      alt: "Page thumbnails of Earth at Night in Acrobat Pro’s Organize pages view.",
    },
  ],
  plans:
    "Acrobat Pro costs **$19.99 a month on a yearly plan billed monthly**.",
  choices: [
    {
      name: "Preview",
      href: "https://support.apple.com/guide/preview/welcome/mac",
      fit: "for signing, marking up and combining PDFs on a Mac you already own",
    },
    {
      name: "Stirling PDF",
      href: "https://github.com/Stirling-Tools/Stirling-PDF",
      fit: "for running PDF tools on your own server",
    },
    {
      name: "PDF24 Creator",
      href: "https://tools.pdf24.org/en/creator",
      fit: "for a free set of PDF tools on Windows; it isn’t open source",
    },
  ],
  guideLink: "Compare Acrobat alternatives",
  performance: acrobatPerformance,
  studies: [
    {
      kind: "images",
      id: "redacting-a-page-with-a-photo",
      heading: "What disappears when you redact a page?",
      body: "**Marking a word doesn’t remove it.** In PdfCraft, click … and then Apply before you save, and search the saved copy for the word. Don’t use it on pages with photos. It can delete the whole picture.\n\n**Check what’s left after you black out a name.** When we removed “Etna” in PdfCraft’s Mac app, the whole photo behind the label disappeared. Acrobat Pro kept the photo but removed some neighboring words elsewhere in the book.\n\n**The word survived in hidden picture descriptions** in a copy made with PdfCraft’s command-line tool, even after cleanup. Acrobat Pro left it there with cleanup off. With the default cleanup on, Acrobat removed the word everywhere we checked, but 155 of the book’s 200 pages lost selectable text.",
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
        ...creditParts([works.earthAtNight]),
        " · ",
        {
          text: "PdfCraft’s open issue about pictures",
          href: "https://github.com/storytold/pdfcraft/issues/283",
        },
      ],
    },
  ],
};
