import {
  clipSlide,
  squooshColors,
  squooshQuality,
  squooshResize,
} from "../clips";
import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const tinypngAlternatives: AlternativesGuide = {
  slug: "tinypng",
  credits: [
    {
      text: "Squoosh butterfly clip: We cut the right side to eight colors on purpose. This isn’t Squoosh’s usual quality. In the lighthouse clip, we only changed the Quality setting.",
    },
  ],
  lead: "**If you want free batch compression without uploading files or hitting a 5 MB cap, MAZANOKE replaces TinyPNG’s website on your own device.** **Squoosh** is better when you want to inspect quality on one hero image before saving, while **TinyPNG** still wins for automated WordPress uploads.",
  overview:
    "**TinyPNG** picks the compression settings for you and adds a WordPress plug-in. **MAZANOKE** shrinks whole batches locally in your browser with a target size or quality slider. **Squoosh** gives you a side-by-side preview and newer formats like AVIF and JPEG XL.",
  original: {
    intro:
      "A website that shrinks a batch of pictures for you, with nothing to set.",
    review: {
      intro:
        "TinyPNG is the zero-fiddling choice when you trust its automatic compression or want a website to shrink uploads on its own.",
      good: [
        "**One drag handles a batch with no settings to pick.** TinyPNG’s free site takes up to 20 pictures at once, and one user prefers its JPEG and PNG results over Photoshop’s export at the same size.",
        "**Logos keep their transparent backgrounds.** TinyPNG shrinks PNGs by trimming their color palette while keeping transparency.",
        "**WordPress sites can shrink uploads automatically.** Its plug-in compresses each new image as you publish, which neither browser tool here does.",
      ],
      bad: [
        "**The free site caps files at 5 MB each** and limits format conversions to three per session, so big photos push you to another tool or a paid plan.",
        "**You can’t tune the compression.** There’s no quality slider if an edge or gradient looks rough.",
        "**Your images leave your computer.** TinyPNG says it can keep uploads for up to 48 hours; for confidential or unreleased work, check with your client or use a local tool.",
      ],
      quotes: [
        {
          kind: "good",
          text: "Tinypng consistently creates better looking jpg and ping files than the Photoshop’s exporting algorithm- at the same filesize.",
          source: "Hacker News, 2023",
          url: "https://news.ycombinator.com/item?id=36964597",
        },
      ],
      link: ["Visit TinyPNG", "https://tinypng.com/"],
      questions: [
        {
          q: "Can I convert a whole batch to WebP for free?",
          a: "TinyPNG’s free website lets you compress up to 20 images per session, but only three conversions are included. That limit is shared across formats.",
          sources: [["TinyPNG’s web plans", "https://tinypng.com/pricing/web"]],
        },
        {
          q: "Will TinyPNG make my pictures look worse?",
          a: "It depends on the picture. TinyPNG calls the change nearly invisible. Zoom in on sharp edges and strong contrast. Keep your original, because the lost detail doesn’t come back.",
          sources: [["TinyPNG", "https://tinypng.com/"]],
        },
        {
          q: "Will TinyPNG’s free WordPress plug-in cover my whole site?",
          a: "It depends how many pictures you add. You get 500 free credits a month, but WordPress makes several sizes of each picture and each one uses a credit. TinyPNG says that’s roughly 100 pictures, or about 50 if you convert them too. You can switch off sizes you don’t need.",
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
        "A free web app that shrinks a batch of pictures in your browser, on your own device, with no account and nothing to upload.",
      slides: [
        {
          src: "/store-preview/guides/tinypng/batch-mazanoke.webp",
          width: 1440,
          height: 1006,
          alt: "Five finished photos in MAZANOKE, each with its new file size, the percentage saved and a Download button, and Download all above them",
          credit: {
            text: "Eagle owl: indygnome, CC BY 2.0. Both heath photos: Kees, CC0. Fox: Jonatan Pie, CC0. Bus: Pablo Garcia Saldaña, CC0",
            href: "https://commons.wikimedia.org/wiki/File:Bubo_bubo_portrait.jpg",
            license: "https://creativecommons.org/licenses/by/2.0/",
          },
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
          "MAZANOKE is the closest direct replacement for TinyPNG’s batch drop-zone, without the 5 MB file limit or cloud uploads.",
        good: [
          "**Whole batches finish in one run.** Choose or drop several pictures at once, apply one quality number, max file size or pixel limit for the longer side, and download them individually or as a single zip.",
          "**Photos never leave your device.** Everything runs locally in the browser with no account, works offline once loaded, and opens iPhone HEIC files directly.",
          "**Default settings shrank our test photos, though small icons grew.** Our five photos came out smaller at 80% quality, while small PNG symbols got bigger, so check the saving in the list before downloading.",
        ],
        bad: [
          "**There’s no live preview as you adjust quality.** You see the new file sizes only after the batch runs, so dialing in a tricky photo takes repeat runs.",
          "**Output formats stop at JPG, PNG, WebP and ICO.** It can open AVIF and JPEG XL, but can’t save back to either format.",
          "**Very large photos take long to save as PNG.** A 51-megapixel photo took about 1 minute 45 seconds, against about 2 seconds in Squoosh, whose file kept every color but was three times as big. As WebP, MAZANOKE needed under 3 seconds.",
          "**SVG logos turn into flat PNGs.** Exporting an SVG rasterizes it into pixels, so keep the original SVG whenever a logo needs to scale.",
        ],
        questions: [
          {
            q: "How much smaller do pictures get in MAZANOKE?",
            a: "It depends on the picture. At the standard settings, five photos came out 8% to 62% smaller. Four small symbols, saved as PNGs with at most 256 colors, came out 9% to 20% bigger. Check the saving in the list before you download.",
            sources: [
              [
                "The MAZANOKE version we tried",
                "https://github.com/civilblur/mazanoke/blob/v1.1.7/README.md",
              ],
            ],
          },
          {
            q: "Do my pictures leave my device in MAZANOKE?",
            a: "No. MAZANOKE’s makers say the processing happens on your device and the pictures never leave it. There is no account in the app.",
            sources: [
              [
                "MAZANOKE on device processing",
                "https://github.com/civilblur/mazanoke/blob/v1.1.7/README.md",
              ],
            ],
          },
          {
            q: "Can MAZANOKE save AVIF or JPEG XL, or shrink an SVG logo?",
            a: "No to all three. MAZANOKE saves JPG, PNG, WebP or ICO. Adding JPEG XL is still an open request, and an SVG logo comes out as a PNG picture instead of a smaller SVG.",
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
        "A free web app that shrinks one picture on your own computer while you compare before and after.",
      slides: [
        clipSlide(squooshColors),
        clipSlide(squooshQuality),
        clipSlide(squooshResize),
      ],
      review: {
        intro:
          "Squoosh is the tool to reach for on a single important photo where file size and visual detail both matter.",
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
            text: "I love squoosh! It’s been one of the few PWAs I have installed and actually use regularly.",
            source: "Hacker News, 2025",
            url: "https://news.ycombinator.com/item?id=46279333",
          },
          {
            kind: "good",
            text: "https://squoosh.app/ has long been my go-to. UI is fantastic for letting me do the thing I most often am looking for, shrinking down large image files.",
            source: "Hacker News, 2025",
            url: "https://news.ycombinator.com/item?id=45696722",
          },
          {
            kind: "bad",
            text: "Squoosh is great but for average user dealing with so many peremeters feels overwhelming and provides odd results.",
            source: "Hacker News, 2025",
            url: "https://news.ycombinator.com/item?id=43600446",
          },
          {
            kind: "bad",
            text: "Since their departure from Google, the CLI project was abandoned and it feels like the web app is as well.",
            source: "Hacker News, 2025",
            url: "https://news.ycombinator.com/item?id=46279343",
          },
        ],
        questions: [
          {
            q: "Does Squoosh upload my pictures anywhere?",
            a: "No. The work happens in your browser. It does use Google Analytics, which records things like the size before and after, but not the picture.",
            sources: [
              [
                "Squoosh on privacy",
                "https://github.com/GoogleChromeLabs/squoosh#privacy",
              ],
            ],
          },
          {
            q: "Do I have to understand all those settings?",
            a: "No. For a photo, start with MozJPEG. If the picture is wider than your page needs, try Resize before lowering the quality.",
            sources: [
              [
                "Squoosh’s JPEG settings",
                "https://github.com/GoogleChromeLabs/squoosh/blob/dev/src/features/encoders/mozJPEG/shared/meta.ts",
              ],
            ],
          },
          {
            q: "Will my logo keep its see-through background in Squoosh?",
            a: "It depends on the format you save. JPEG can’t keep a transparent background. Choose WebP or PNG instead.",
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
    heading: "Can Squoosh open iPhone photos and other formats?",
    table: {
      takeaway: "Keep the original SVG for logos either way.",
      columns: ["HEIC photo", "SVG logo", "What to expect"],
      rows: [
        {
          app: "MAZANOKE",
          cells: [
            { status: "verified", text: "Opens HEIC itself" },
            { status: "partial", text: "Saved back as PNG" },
            "Saves JPG, PNG, WebP or ICO. An SVG comes out as a PNG picture, so it cannot be enlarged indefinitely.",
          ],
        },
        {
          app: "Squoosh",
          cells: [
            { status: "partial", text: "Browser dependent" },
            { status: "partial", text: "Saved back as pixels" },
            "You compare the original with the smaller copy in your browser before you download.",
          ],
        },
      ],
      caption: "HEIC opening in Squoosh depends on your browser.",
    },
    body: "**If a photo will not open in Squoosh, export a JPEG copy first.** Neither app saves an SVG logo back as a drawing.",
    evidence: {
      label: "Why HEIC depends on your browser",
      href: "https://github.com/GoogleChromeLabs/squoosh/issues/1466",
    },
  },
};
