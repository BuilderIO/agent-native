import {
  clipSlide,
  squooshColors,
  squooshQuality,
  squooshResize,
} from "../clips";
import type { AlternativesGuide } from "../types";
import { works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const tinypngAlternatives: AlternativesGuide = {
  slug: "tinypng",
  credits: [
    {
      text: "Squoosh butterfly clip: we set the right side to eight colors on purpose.",
    },
    {
      text: "Squoosh native transparency pictures: stock Squoosh on Linux, December 27, 2026, with our made-up transparent logo. We decoded the exported OxiPNG and WebP files and found the same transparency at every pixel as the original.",
    },
  ],
  lead: "**The fastest compressor gave us the largest JPEGs.** MAZANOKE finished first, but TinyPNG saved the most space at our settings.",
  quickTake:
    "Pick **MAZANOKE** for a folder of private photos.\nUse **Squoosh** to see how much detail one image can lose.\nChoose **TinyPNG** to compress WordPress uploads automatically.",
  overview:
    "Keep TinyPNG for automatic WordPress uploads. It made the smallest JPEGs in our test. MAZANOKE was fastest but made the largest at the settings we used. If you choose your own formats, Squoosh previews AVIF and JPEG XL before you save.",
  original: {
    intro:
      "A website that **shrinks a batch of pictures for you**, with nothing to set.",
    review: {
      intro:
        "**TinyPNG is the zero-fiddling choice** when you trust its automatic compression or want a website to shrink uploads on its own.",
      good: [
        "**One drag handles a batch with no settings to pick.** TinyPNG’s free site takes up to 20 pictures at once, and one user prefers its JPEG and PNG results over Photoshop’s export at the same size.",
        "**Logos keep their transparent backgrounds.** TinyPNG shrinks PNGs by trimming their color palette while keeping transparency.",
        "**WordPress sites can shrink uploads automatically.** Its plug-in compresses each new image as you publish, which neither browser tool here does.",
      ],
      bad: [
        "**The free site caps files at 5 MB each** and limits format conversions to three per session, so big photos push you to another tool or a paid plan.",
        "**You can’t tune the compression.** There’s no quality slider if an edge or gradient looks rough.",
        "**TinyPNG says it can keep uploads for up to 48 hours.** Ask your client before uploading private images or use a local tool.",
      ],
      quotes: [
        {
          kind: "good",
          text: "Tinypng consistently creates better looking jpg and ping files than the Photoshop’s exporting algorithm- at the same filesize.",
          emphasis: "consistently creates better looking jpg and ping files",
          source: "Hacker News, 2023",
          url: "https://news.ycombinator.com/item?id=36964597",
        },
      ],
      link: ["Visit TinyPNG", "https://tinypng.com/"],
      questions: [
        {
          q: "Can I convert a whole batch to WebP for free?",
          a: "**Only three files per session on TinyPNG’s free site.** The site compresses up to 20 images at once, but that three-conversion cap is shared across formats.",
          sources: [["TinyPNG’s web plans", "https://tinypng.com/pricing/web"]],
        },
        {
          q: "Will TinyPNG make my pictures look worse?",
          a: "**Compression is lossy, so lost detail doesn’t come back.** TinyPNG calls the change nearly invisible, though sharp edges and strong contrast can soften.",
          sources: [["TinyPNG", "https://tinypng.com/"]],
        },
        {
          q: "Will TinyPNG’s free WordPress plug-in cover my whole site?",
          a: "**500 free credits a month cover about 100 pictures**, or 50 with conversion. Every size WordPress creates uses a credit, so disable sizes you don’t need.",
          sources: [
            [
              "TinyPNG’s WordPress plug-in",
              "https://wordpress.org/plugins/tiny-compress-images/",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    mazanoke: {
      intro:
        "MAZANOKE **shrinks a batch of pictures in your browser**. There’s no sign-up and nothing to upload.",
      slides: [
        {
          src: "/store-preview/guides/tinypng/batch-mazanoke.webp",
          width: 1440,
          height: 1006,
          alt: "Five finished photos in MAZANOKE, each with its new file size, the percentage saved and a Download button, and Download all above them",
          credit: works.owl,
        },
        {
          src: "/store-preview/guides/tinypng/settings-mazanoke.webp",
          width: 1600,
          height: 933,
          alt: "MAZANOKE’s settings, with a quality slider at 80%, a choice to keep or limit the dimensions, and JPG, PNG, WebP and ICO to convert to",
        },
      ],
      review: {
        intro:
          "**MAZANOKE is the closest direct replacement for TinyPNG’s batch drop-zone**, without the 5 MB file limit or cloud uploads.",
        good: [
          "**Whole batches finish in one run.** Choose or drop several pictures at once, apply one quality number, max file size or pixel limit for the longer side, and download them individually or as a single zip.",
          "**Photos never leave your device.** Everything runs locally in the browser with no account, works offline once loaded, and opens iPhone HEIC files directly.",
          "**Photos got smaller, though small indexed PNG icons grew.** MAZANOKE shows the old and new size beside every file in the list.",
        ],
        bad: [
          "**There’s no live preview as you adjust quality.** You see the new file sizes only after the batch runs, so dialing in a tricky photo takes repeat runs.",
          "**Output formats stop at JPG, PNG, WebP and ICO.** It can open AVIF and JPEG XL, but can’t save back to either format.",
          "**Large PNG exports can take a long time.** Exporting a very large photo as PNG can take over a minute, while WebP finishes in seconds.",
          "**SVG logos turn into flat PNGs.** Exporting an SVG rasterizes it into pixels, so keep the original SVG whenever a logo needs to scale.",
        ],
        questions: [
          {
            q: "How much smaller do pictures get in MAZANOKE?",
            a: "**Our photos shrank at 80% quality, while small indexed PNG icons came out larger than the originals.** MAZANOKE displays each file’s new size and percentage change next to its download button.",
            sources: [
              [
                "The MAZANOKE version we tried",
                "https://github.com/civilblur/mazanoke/blob/v1.1.7/README.md",
              ],
            ],
          },
          {
            q: "Do my pictures leave my device in MAZANOKE?",
            a: "**No, MAZANOKE says pictures stay on your device**, with no account required.",
            sources: [
              [
                "MAZANOKE on device processing",
                "https://github.com/civilblur/mazanoke/blob/v1.1.7/README.md",
              ],
            ],
          },
          {
            q: "Can MAZANOKE save AVIF or JPEG XL, or shrink an SVG logo?",
            a: "**No, it only saves JPG, PNG, WebP or ICO.** It opens AVIF and JPEG XL, and turns SVG logos into flat PNG pictures.",
            sources: [
              [
                "MAZANOKE’s save formats",
                "https://github.com/civilblur/mazanoke/blob/v1.1.7/index.html",
              ],
              [
                "JPEG XL request",
                "https://github.com/civilblur/mazanoke/issues/36",
              ],
              [
                "MAZANOKE’s default conversion for SVG",
                "https://github.com/civilblur/mazanoke/blob/v1.1.7/assets/js/utilities.js",
              ],
            ],
          },
        ],
      },
    },
    squoosh: {
      intro:
        "Squoosh lets you **compare before and after** as you compress one picture at a time on your computer.",
      slides: [
        clipSlide(squooshColors),
        clipSlide(squooshQuality),
        clipSlide(squooshResize),
        {
          src: "/store-preview/guides/squoosh/squoosh-transparent-oxipng.png",
          width: 2560,
          height: 1600,
          alt: "A made-up transparent sunset logo in Squoosh on the checkerboard: OxiPNG on the right is 21.3 kB instead of the original 46.8 kB, transparency kept",
        },
        {
          src: "/store-preview/guides/squoosh/squoosh-transparent-webp.png",
          width: 2560,
          height: 1600,
          alt: "The same made-up transparent sunset logo in Squoosh on the checkerboard: lossless WebP on the right is 18.1 kB instead of the original 46.8 kB, transparency kept",
        },
      ],
      review: {
        intro:
          "**Squoosh is the tool to reach for on a single important photo** where file size and visual detail both matter.",
        good: [
          "**The split preview catches damage before you save.** Zoom in on hair, leaves or type and drag the divider while you lower quality or compare WebP against AVIF.",
          "**Resizing and modern formats are built in.** You can enter a target pixel width and export WebP, AVIF or JPEG XL while watching the file size drop.",
          "**Pictures stay in your browser.** It runs offline once loaded, though its privacy notes say it sends file-size metrics to Google Analytics.",
        ],
        bad: [
          "**It’s built for one image at a time.** The free Compress multiple images mod adds batch runs in Agent-Native, but saves only JPEGs, not transparent PNGs.",
          "**The controls can overwhelm casual users.** One user noted that its many encoder sliders can produce odd results, and a high quality setting can make a file larger than the original.",
          "**Development looks stalled.** Squoosh’s main code hasn’t changed since August 2024, and one user notes it feels abandoned.",
        ],
        quotes: [
          {
            kind: "good",
            text: "squoosh is quite good if you want to squeeze out the last bit or compare different formats",
            emphasis: "squoosh is quite good",
            source: "Blocs Forum, 2025",
            url: "https://forum.blocsapp.com/t/reducing-file-size-for-pictures/25695/2",
          },
          {
            kind: "good",
            text: "https://squoosh.app/ has long been my go-to. UI is fantastic for letting me do the thing I most often am looking for, shrinking down large image files.",
            emphasis: "UI is fantastic",
            source: "Hacker News, 2025",
            url: "https://news.ycombinator.com/item?id=45696722",
          },
          {
            kind: "bad",
            text: "Squoosh is great but for average user dealing with so many peremeters feels overwhelming and provides odd results.",
            emphasis: "dealing with so many peremeters feels overwhelming",
            source: "Hacker News, 2025",
            url: "https://news.ycombinator.com/item?id=43600446",
          },
          {
            kind: "bad",
            text: "Since their departure from Google, the CLI project was abandoned and it feels like the web app is as well.",
            emphasis: "the CLI project was abandoned",
            source: "Hacker News, 2025",
            url: "https://news.ycombinator.com/item?id=46279343",
          },
        ],
        questions: [
          {
            q: "Does Squoosh upload my pictures anywhere?",
            a: "**No, the picture stays in your browser.** Squoosh sends Google Analytics only the original and compressed file sizes.",
            sources: [
              [
                "Squoosh on privacy",
                "https://github.com/GoogleChromeLabs/squoosh#privacy",
              ],
            ],
          },
          {
            q: "Do I have to understand all those settings?",
            a: "**Start with MozJPEG for photos.** If the image is wider than your page, turn on Resize before lowering the quality.",
            sources: [
              [
                "Squoosh’s JPEG settings",
                "https://github.com/GoogleChromeLabs/squoosh/blob/dev/src/features/encoders/mozJPEG/shared/meta.ts",
              ],
            ],
          },
          {
            q: "Will my logo keep its see-through background in Squoosh?",
            a: "**Choose WebP or PNG to keep transparency.** JPEG can’t store a transparent background.",
            sources: [
              [
                "Mozilla on image formats",
                "https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Formats/Image_types",
              ],
            ],
          },
        ],
      },
    },
  },
  outside: [
    {
      id: "mazanoke",
      name: "MAZANOKE",
      icon: "mazanoke.png",
      href: "https://github.com/civilblur/mazanoke",
      action: "Visit MAZANOKE",
    },
  ],
  compatibility: {
    heading: "What happens to iPhone photos and logos?",
    table: {
      takeaway:
        "**Neither app saves an SVG back as a scalable vector.** Both turn SVG logos into pixel images.",
      columns: ["HEIC photo", "SVG logo", "What to expect"],
      rows: [
        {
          app: "MAZANOKE",
          cells: [
            { status: "verified", text: "Opens HEIC itself" },
            { status: "partial", text: "Saved back as PNG" },
            "Saves JPG, PNG, WebP or ICO. **An SVG comes out as a PNG** picture, so it cannot be enlarged indefinitely.",
          ],
        },
        {
          app: "Squoosh",
          cells: [
            { status: "partial", text: "Browser dependent" },
            { status: "partial", text: "Saved back as pixels" },
            "The split preview shows the original beside the smaller copy before you download. **HEIC opens in Safari, not Chrome.**",
          ],
        },
      ],
      caption:
        "HEIC support in Squoosh depends on your browser. At MAZANOKE’s default settings, our photos shrank while small indexed PNG icons came out larger than the originals.",
    },
    body: "**Export a JPEG copy first if an iPhone photo won’t open in Squoosh.** Neither app saves an SVG logo back as a drawing.",
    evidence: {
      label: "Why HEIC depends on your browser",
      href: "https://github.com/GoogleChromeLabs/squoosh/issues/1466",
    },
  },
};
