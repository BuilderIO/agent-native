import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const pdfcraft: AppGuide = {
  id: "pdfcraft",
  name: "PdfCraft",
  path: "/apps/reviews/pdfcraft/",
  title: "PdfCraft review: can you cancel Acrobat in 2027?",
  description:
    "PdfCraft suits people who read, combine, rearrange and fill in PDFs. Keep Acrobat if you redact, rewrite PDFs or turn them into Word files.",
  edition: "Tested December 2026 · PdfCraft 0.23.2 · Apple silicon Mac",
  choice: "A free PDF editor that feels like Acrobat",
  reason:
    "PdfCraft suits people who read, combine, rearrange and fill in PDFs. **It’s free, needs no account and keeps files on your computer**, but it’s very new.",
  window: {
    src: "/store-preview/guides/pdfcraft-review/document-pdfcraft.webp",
    width: 2000,
    height: 1250,
    alt: "NASA’s Earth at Night open in PdfCraft, with a list of tools on the left, two-page spreads in the middle and bookmarks on the right",
  },
  slides: [
    {
      src: "/store-preview/guides/pdfcraft-review/document-pdfcraft.webp",
      alt: "NASA’s Earth at Night open in PdfCraft, with a list of tools on the left, two-page spreads in the middle and bookmarks on the right",
      caption: "PdfCraft with tools on the left and bookmarks on the right.",
      source: "https://www.nasa.gov/ebooks/earth-at-night/",
    },
    {
      src: "/store-preview/guides/pdfcraft-review/document-acrobat.webp",
      alt: "The same NASA pages in Acrobat Pro, with a narrow tool strip on the left and bookmarks on the right",
      caption: "Acrobat Pro with the same book and its bookmarks open.",
      source: "https://www.nasa.gov/ebooks/earth-at-night/",
    },
  ],
  verdict: {
    intro:
      "PdfCraft handles the PDF jobs that fill an ordinary week, such as sorting pages, filling in a form or leaving a comment, and Acrobat users won’t have to learn a new layout. It’s free, but it only came out in October 2026, so you’ll want another app for jobs where a mistake would hurt.",
    good: [
      "**It’s at its best with long documents.** See every page at once, move the ones that are out of place and split a big book into parts. When you combine PDFs, each file gets its own bookmark and keeps the ones it already had, so you can still find your way around.",
      "**It covers ordinary forms.** Type your answers, sign, add the date and send it. You can also sign with a digital certificate or add a blank field for the next person. Your answers show up in another PDF reader, though we haven’t checked them in Acrobat.",
      "**It works without the internet.** There’s no account to make, and its makers say it doesn’t collect data about how you use it. It runs on Windows and Linux too, but we’ve only used it on a Mac.",
      "**It leaves you alone.** The loudest complaints about Acrobat are its pop-ups, its offers and its AI assistant. PdfCraft has no built-in AI and doesn’t put upgrade offers around your document.",
    ],
    bad: [
      "**Don’t trust it to black out private details.** The words you mark do come off the page, but blacking out a small label on a photo can delete the whole photo. A copy of the word can also stay in a hidden picture description, which a screen reader will read aloud.",
      "**It’s for small text fixes, not rewriting.** Correcting a date or a typo usually works. Even then, bullets and indents can move, and the new text may not match if the document uses a commercial font. PDFs you turn into Word files lose their layout as well.",
      "**Printing isn’t dependable yet.** People report color pages when they asked for grayscale, and A4 pages that came out on A3. We haven’t tried printing, so run off a few of your own pages before you give up Acrobat. Separately, some people say text looks soft on screen since version 0.23.",
      "**It doesn’t keep your original for you.** When you save, your changes go into the file you opened. Duplicate the PDF first if you might want the old version back.",
    ],
  },
  headline: "How does PdfCraft feel next to Acrobat?",
  body: "Like a close relative. All tools, Edit, Convert and E-Sign sit across the top in both, and bookmarks and comments open from the right. **If you can find something in Acrobat, you’ll probably find it in PdfCraft.**",
  result:
    "PdfCraft has no built-in AI assistant and no upgrade offers around your document.",
  snag: "A few details give away its age. Tools wear a green “Ready” label, and some are still grayed out.",
  comparison: "Features: can PdfCraft replace Acrobat?",
  tradeoff:
    "For everyday PDF work, mostly. **Acrobat is ahead where a mistake costs you**: rewriting text, Word files, redaction and proof of when you signed. PdfCraft also can’t scan straight from a scanner.",
  compatibility: {
    heading: "Will your PDFs open in Acrobat?",
    body: "**All 35 of ours did, with both changes in place.** We turned the first page and deleted the second in 35 public PDFs, from a NASA picture book to a US tax form and 26 presentations. Acrobat didn’t ask to repair any of them, and the pages we checked looked right in both Acrobat and PdfCraft.\n\n**Keep the original of any signed PDF.** Changing pages can invalidate a digital signature, which is there to show that nobody has changed the file. Acrobat said the US Constitution’s certification was valid on the original and invalid on our copy because the file had changed, even though the copy opened and looked right. If you need to change pages, do it before anyone signs.\n\n**PdfCraft’s A covers only those two changes.** It tells you nothing about text you’ve edited, forms you’ve filled in or pages you’ve redacted. Open those in Acrobat, or the free Acrobat Reader, before you send them. We made the copies with PdfCraft’s command-line tool, where you type instructions instead of clicking in a window, and looked at 139 of their 1,760 pages. Acrobat’s A is for setting the PDF standard, because Adobe created PDF. We didn’t measure it.",
    evidence: {
      label: "How the Government Publishing Office signs its PDFs",
      href: "https://www.govinfo.gov/about/authentication",
    },
  },
  takeaway:
    "**Switch if your PDF work is reading, commenting, combining, rearranging and filling in ordinary forms.** Print something before you cancel, because printing draws a lot of the complaints. Check your renewal date too, because leaving a yearly plan early can cost you. **Stay with Acrobat if you redact, rewrite PDFs, turn them into Word files or need trusted timestamps.**",
  feedback:
    "PdfCraft’s grades cover features, compatibility and development. Compatibility is the share of 35 public PDFs whose copies passed every check. We turned the first page and deleted the second with PdfCraft’s command-line tool. Each copy had to open in Acrobat 26.003.22210 with no new error, repair message or question about saving, keep both changes, and look right in both Acrobat and PdfCraft. In Acrobat, we compared 139 of the 1,760 pages with the originals. A program compared the same pages as drawn by PdfCraft’s command-line tool, and we looked at the 24 biggest differences ourselves. Before the test, we decided that a message saying only that a signed file had changed wouldn’t count as a failure. Acrobat said the certification on the original PDF of the US Constitution was valid. On our copy it said the certification was invalid, because the document “has been altered or corrupted since the Certification was applied”. Our two edits did change it, so the copy passed under that rule. All 35 passed, so PdfCraft gets an A. The test says nothing about edited text, forms or redaction. Acrobat’s A is for setting the PDF standard, because Adobe created PDF. We didn’t measure it. Acrobat’s development isn’t graded because Adobe’s release notes couldn’t be read. The features grade counts how many of 14 common PDF jobs each app can do, with half a point for a job that works with a limit. We tried editing, forms, signing, comments, combining, splitting and rearranging pages, redaction and reading scans in PdfCraft 0.23.2 on a Mac. We did the redaction in its window and again with its command-line tool, and everything else with the command-line tool. We ran the redaction in Acrobat Pro twice, with its cleanup of hidden information off and then on. With it on, the word was gone everywhere we looked. Everything else, including dragging pages into order in the window, comes from each maker’s documentation. For the scan test, we turned ten English pages into scan-like pictures. Development is the share of full months since the first release that brought a new version. PdfCraft has had only one full month so far. Complaints quoted here come from PdfCraft’s public issue list, where people go when something breaks, and don’t affect a grade.",
  activity:
    "**PdfCraft is changing quickly.** Its first version came out in October 2026, and nearly all of this work landed in October and November. The count includes automated changes. A busy chart doesn’t mean a finished app: its makers rate it about 55% ready for everyday work.",
  original: "acrobat",
  stories: [
    {
      kind: "images",
      id: "edit-text",
      heading: "Can PdfCraft edit the text in a PDF?",
      body: "Yes, for small fixes. Turn on editing and each block of text gets a box you can click, much like Acrobat. **For more than a sentence or two, go back to the document the PDF was made from.** **Works well:** A date, a price, a typo. When we swapped a word throughout a page with its command-line tool, it kept its font on all five pages we tried. **Falls short:** Bullets and indents shifted on one of those pages. PdfCraft only uses installed fonts that are openly licensed, so new text may not match a document set in a commercial font. Its makers list reliable text editing as unfinished.",
      images: [
        {
          label: "PdfCraft",
          src: "/store-preview/guides/pdfcraft-review/edit-pdfcraft.webp",
          alt: "PdfCraft’s Edit a PDF panel beside a page about Mount Etna, with one paragraph selected and boxes around the other text",
        },
        {
          label: "Adobe Acrobat",
          src: "/store-preview/guides/pdfcraft-review/edit-acrobat.webp",
          alt: "Acrobat Pro’s Edit panel beside the same page about Mount Etna, with dashed boxes around each block of text",
        },
      ],
      credit: [
        {
          text: "PdfCraft on what’s ready and what isn’t",
          href: "https://github.com/storytold/pdfcraft/blob/v0.23.2/README.md",
        },
        " · ",
        {
          text: "PdfCraft on editing text and fonts",
          href: "https://github.com/storytold/pdfcraft/blob/v0.23.2/docs/editing-existing-text.md",
        },
        " · ",
        {
          text: "“Earth at Night”, NASA",
          href: "https://www.nasa.gov/ebooks/earth-at-night/",
        },
      ],
    },
    {
      kind: "images",
      id: "forms",
      heading: "Can PdfCraft fill in and sign a form?",
      body: "Yes. Click a box and type, then use Fill & Sign to add your signature and the date. Separately, we filled in three US government forms with PdfCraft’s command-line tool, and **the answers were still there in another PDF reader**. **Works well:** With the same tool, we also signed a PDF with a digital certificate we made ourselves, and added a box for someone else to fill in. Both held up outside PdfCraft. **Falls short:** It can’t add a trusted timestamp, which proves when you signed. Some older official forms need Adobe’s own software, so keep the free Acrobat Reader for those.",
      images: [
        {
          label: "PdfCraft",
          src: "/store-preview/guides/pdfcraft-review/form-pdfcraft.webp",
          alt: "A US tax form in PdfCraft filled in with a made-up name and address, beside the Fill & Sign panel",
        },
        {
          label: "PdfCraft",
          src: "/store-preview/guides/pdfcraft-review/signed-pdfcraft.webp",
          alt: "The same tax form in PdfCraft with a made-up signature and date near the bottom",
        },
      ],
      credit: [
        {
          text: "PdfCraft’s list of form and signature gaps",
          href: "https://github.com/storytold/pdfcraft/blob/v0.23.2/docs/gaps.md",
        },
        " · ",
        {
          text: "Form W-9, Internal Revenue Service",
          href: "https://www.irs.gov/pub/irs-pdf/fw9.pdf",
        },
      ],
    },
    {
      kind: "images",
      id: "pages",
      heading: "Can PdfCraft combine, split and rearrange pages?",
      body: "This is where PdfCraft shines. Organize pages lays the whole document out like prints on a table, and you drag, turn or delete pages. A reviewer at XDA says it’s “probably one of the tools I rely on most”. **Works well:** Combined files each get a bookmark, and keep the bookmarks they had. When we split a 200-page book into ten files with its command-line tool, every page looked the same. **Falls short:** **Saving changes the file you opened**, so make a copy first if you want to keep the original. After our split, the text behind some pages, used for searching and copying, had changed slightly.",
      images: [
        {
          label: "PdfCraft",
          src: "/store-preview/guides/pdfcraft-review/organize-pdfcraft.webp",
          alt: "PdfCraft’s Organize pages view with page thumbnails, one page selected, and buttons to insert, replace and split",
        },
        {
          label: "Adobe Acrobat",
          src: "/store-preview/guides/pdfcraft-review/organize-acrobat.webp",
          alt: "Acrobat Pro’s Organize pages view with thumbnails of the same book and one page selected",
        },
      ],
      credit: [
        {
          text: "XDA’s review of PdfCraft",
          href: "https://www.xda-developers.com/tried-dozens-free-adobe-acrobat-alternatives-only-one-does-everything-i-paid-for",
        },
        " · ",
        {
          text: "PdfCraft on organizing pages",
          href: "https://github.com/storytold/pdfcraft/blob/v0.23.2/README.md",
        },
        " · ",
        {
          text: "“Earth at Night”, NASA",
          href: "https://www.nasa.gov/ebooks/earth-at-night/",
        },
      ],
    },
    {
      kind: "images",
      id: "redaction",
      heading: "Can PdfCraft black out private information?",
      body: "Not safely enough. We redacted the word “Etna” throughout a NASA book in both apps. Each one took the word off every page, rather than just covering it. But where a small label sat on this photo, **PdfCraft deleted the whole photo and Acrobat kept it**. A color scan is one big picture, so a single mark in PdfCraft can blank the page. Acrobat wasn’t perfect either: it took a few neighboring words where the PDF had no space between them. With its cleanup of hidden information on, as it normally is, Acrobat also turned 155 of the book’s 200 pages into pictures, and we saw no warning first. You can’t select or search the text on those pages. **Works well:** PdfCraft warns you when a bookmark still contains the word you removed. **Falls short:** Its message says images under your marks will go, but not that a whole photo can go with one small label. The word also stayed in hidden picture descriptions, which screen readers read aloud, and PdfCraft’s own cleanup of hidden information didn’t remove it. Acrobat left it there too with its cleanup off, and cleared it with the cleanup on. People have also reported an old page thumbnail left in the file, and text on hidden layers that stayed. A fix for many scans is written but wasn’t in the version we tested. **For anything sensitive, use another tool.**",
      images: [
        {
          label: "PdfCraft",
          src: "/store-preview/guides/pdfcraft-review/redact-pdfcraft.webp",
          alt: "The Mount Etna page in PdfCraft after redaction. The name is blacked out and the whole photo is gone, leaving a few place names on white",
        },
        {
          label: "Adobe Acrobat",
          src: "/store-preview/guides/pdfcraft-review/redact-acrobat.webp",
          alt: "The Mount Etna page in Acrobat Pro after the same redaction. The name is covered and the night photo is still there",
        },
      ],
      credit: [
        {
          text: "The open problem with photos and scans",
          href: "https://github.com/storytold/pdfcraft/issues/283",
        },
        " · ",
        {
          text: "A thumbnail left behind",
          href: "https://github.com/storytold/pdfcraft/issues/6749",
        },
        " · ",
        {
          text: "Text left on a hidden layer",
          href: "https://github.com/storytold/pdfcraft/issues/3646",
        },
        " · ",
        {
          text: "The fix for many scans",
          href: "https://github.com/storytold/pdfcraft/pull/2287",
        },
        " · ",
        {
          text: "“Earth at Night”, NASA",
          href: "https://www.nasa.gov/ebooks/earth-at-night/",
        },
      ],
    },
  ],
  studies: {},
  questions: [
    [
      "Is PdfCraft really free?",
      "**Yes.** There’s no trial, no account and no paid version of the editor.",
      "PdfCraft’s project page",
      "https://github.com/storytold/pdfcraft#readme",
    ],
    [
      "Is PdfCraft safe for private documents?",
      "**Your files stay on your computer, and its makers say it collects no usage data.** Just don’t rely on it to redact them.",
      "PdfCraft on privacy",
      "https://github.com/storytold/pdfcraft/blob/v0.23.2/README.md",
    ],
    [
      "Is the free Acrobat Reader enough?",
      "**It may be, if you only read, comment, fill in and sign.** PdfCraft adds combining, rearranging and small text edits.",
      "Get Acrobat Reader",
      "https://www.adobe.com/acrobat/pdf-reader.html",
    ],
    [
      "Can PdfCraft read a scanned document?",
      "**Yes, if it’s clean and in English.** Its built-in reader got about 95 of every 100 words right on our test pages, which is fine for searching but not for copying figures. Accented letters can come out as question marks. Installing Tesseract, a free text reader, adds more languages.",
      "PdfCraft on reading scans",
      "https://github.com/storytold/pdfcraft/blob/v0.23.2/crates/ocr/README.md",
    ],
    [
      "Can PdfCraft turn a PDF into a Word document?",
      "**Yes, but the layout is lost**, so expect to tidy the result.",
      "PdfCraft’s known gaps",
      "https://github.com/storytold/pdfcraft/blob/v0.23.2/docs/gaps.md",
    ],
    [
      "Does PdfCraft work on Windows and Linux?",
      "**Yes, as well as Mac.** We tested it on a Mac. Several of the printing complaints come from Windows.",
      "PdfCraft downloads",
      "https://github.com/storytold/pdfcraft/releases/latest",
    ],
  ],
  notes: {
    "sign-documents":
      "We tried typed and certificate signatures in PdfCraft. Its documentation lists drawn ones too.",
  },
  reports: [
    {
      name: "PdfCraft",
      love: "Fans like **getting away from the subscription**. One has already cancelled Acrobat.",
      miss: "People miss **printing they can count on and sharp text**. These complaints come from PdfCraft’s public issue list, where people go when something breaks.",
      quotes: [
        {
          text: "PdfCraft works well enough for me that I cancelled my subscription",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50065902",
        },
        {
          text: "And the pdfCraft is so much better than every pdf site on the internet.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50052553",
        },
        {
          text: "it prints in color",
          source: "GitHub, 2026, on ticking the grayscale box",
          href: "https://github.com/storytold/pdfcraft/issues/9275",
        },
        {
          text: "Since 0.23.0 page content renders soft.",
          source: "GitHub, 2026",
          href: "https://github.com/storytold/pdfcraft/issues/8820",
        },
        {
          text: "recognising a scanned German page turns every accented letter into „?“",
          source: "GitHub, 2026",
          href: "https://github.com/storytold/pdfcraft/issues/524",
        },
      ],
    },
  ],
};
