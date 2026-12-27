import { clipSlide, squooshQuality, squooshResize } from "../clips";
import { tinypngPerformance } from "../tinypng-performance";
import type { AppGuide } from "../types";
import { creditParts, works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const squoosh: AppGuide = {
  id: "squoosh",
  name: "Squoosh",
  path: "/apps/reviews/squoosh/",
  title: "Squoosh review: Can it replace TinyPNG in 2027?",
  intro:
    "**How small can you shrink a photo** before fine detail breaks up, without uploading it to someone else’s server? And is tuning each image by hand worth giving up TinyPNG’s batch queue?",
  description:
    "Squoosh lets you shrink a photo in your browser and see how much detail you lose before you save it. TinyPNG handles up to 20 pictures per free session.",
  verdict: {
    intro:
      "**How small can you shrink a photo** before fine detail breaks up, without uploading it to someone else’s server? And is tuning each image by hand worth giving up TinyPNG’s batch queue?",
    good: [
      "**See what you lose before saving.** Adjust quality, format or dimensions and watch for blocky edges in the preview.",
      "**Your pictures stay on your computer.** Squoosh reports file sizes to Google Analytics, while TinyPNG can keep uploaded pictures for up to 48 hours.",
      "**Resize and compare modern formats in one view.** Switch between MozJPEG, OxiPNG, WebP, AVIF and beta JPEG XL without TinyPNG’s 5 MB free file limit.",
    ],
    bad: [
      "**Squoosh takes one picture at a time and forgets your settings on the next file.** The free Agent-Native batch mod saves only JPEGs.",
      "**Choose OxiPNG or WebP for transparency.** TinyPNG keeps a PNG in its original format, while saving as JPEG in Squoosh loses the transparent background.",
      "**Large files need patience in some encoders.** OxiPNG stalled on a very large photo in our test, and one Android user reported a memory error switching to AVIF.",
    ],
  },
  edition: "Reviewed December 2026",
  choice: "A free, open-source alternative to TinyPNG",
  reason:
    "Squoosh shows what you lose before you save, and your picture stays on your computer. One picture at a time is the price of that control.",
  slides: [clipSlide(squooshResize)],
  headline: "How much control do you want over file size?",
  body: "**You can drop a photo into either app, but TinyPNG chooses the settings.** Squoosh lets you compare the compressed picture with the original as you adjust the quality.",
  result:
    "If a photo is wider than your page needs, resize it before lowering the quality. Check fine details at the size people will see, and watch the output size because pushing quality to 100% can make a file larger than the original.",
  snag: "Squoosh opens one picture at a time and resets its settings for each new file, so a folder of fifty means repeating the same choices fifty times.",
  comparison: "Features",
  notes: {
    "shrink-jpeg-photos":
      "Both compress JPEGs with nothing to set. Squoosh uses MozJPEG by default so you can adjust quality yourself.",
    "shrink-pngs-and-keep-the-transparent-background":
      "TinyPNG reduces the color palette for you. In Squoosh, turn on Reduce palette for the same trade-off, or leave it off to keep every color and check soft edges at full size.",
    "choose-the-quality-and-watch-it-change":
      "Squoosh updates the split preview as you move the slider. TinyPNG chooses compression automatically with no quality slider.",
    "make-the-picture-smaller-in-pixels":
      "Squoosh has a Resize switch beside the preview. TinyPNG offers resizing only through its developer tools.",
    "several-pictures-at-once":
      "TinyPNG’s free website takes 20 pictures a session. Squoosh opens one at a time, and the optional Compress multiple images mod in Agent-Native saves JPEGs only.",
    "convert-to-webp":
      "TinyPNG’s free plan includes three format conversions a session. Squoosh converts freely, though on a very large photo you should wait until it finishes loading before choosing WebP.",
    "open-iphone-heic-photos":
      "Squoosh relies on your browser to decode HEIC, so it works in Safari but not Chrome. TinyPNG accepts HEIC in any browser and returns a JPEG.",
    "convert-to-avif":
      "TinyPNG’s free plan shares three conversions a session across all formats. Squoosh converts one picture at a time, though one Android user reported a memory error with AVIF.",
    "shrink-svg-files":
      "TinyPNG shrinks SVG files. Squoosh turns an SVG into a pixel image, so keep the original SVG for logos.",
    "remove-a-background":
      "TinyPNG’s free plan removes five backgrounds a day. Squoosh has no background removal tool.",
    "connect-it-to-your-website-or-design-app":
      "TinyPNG has a WordPress plug-in, a Figma plug-in and developer tools. Squoosh’s makers removed its developer version in 2023.",
    "pictures-stay-on-your-computer":
      "TinyPNG keeps uploads for up to 48 hours. Squoosh runs locally in your browser, though it sends Google Analytics the file size before and after compression.",
    "works-without-internet":
      "TinyPNG requires an internet connection. Open Squoosh online once and it keeps working offline in that browser.",
    "pictures-over-5-mb-for-free":
      "TinyPNG’s free website stops at 5 MB, while its developer tools take up to 500 MB (500 free pictures a month). Squoosh sets no cap, though large AVIF exports can hit memory limits on phones.",
    "convert-to-jpeg-xl":
      "Both convert to JPEG XL. Squoosh still labels JPEG XL as beta, so keep a JPEG copy for older browsers.",
  },
  tradeoff:
    "**Squoosh lets you choose the trade-off between size and detail.** You can change the quality, dimensions and format while you compare both pictures.\n\nTinyPNG can also remove backgrounds and compress pictures as you add them to WordPress.",
  performance: tinypngPerformance.summary,
  compatibility: {
    heading: "Can Squoosh open iPhone photos and other formats?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Keep the original, and export a JPEG copy first when a photo won’t open.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "iPhone HEIC photo in",
          cells: [
            { status: "partial", text: "Browser-dependent" },
            "Squoosh relies on your browser to open HEIC photos. If a photo won’t open in Chrome, **try Safari before converting it to JPEG**.",
          ],
        },
        {
          app: "SVG logo in, saved out",
          cells: [
            { status: "partial", text: "Saved as pixels" },
            "Squoosh saves a picture made of pixels instead of an editable drawing.",
          ],
        },
        {
          app: "Transparent picture out",
          cells: [
            { status: "verified", text: "OxiPNG/WebP keep transparency" },
            "**JPEG cannot keep a transparent background**. If Reduce palette is on, check edges and colors before saving.",
          ],
        },
        {
          app: "Large photo over 5 MB",
          cells: [
            { status: "verified", text: "No file-size cap" },
            "TinyPNG’s free website stops at 5 MB. Squoosh sets no cap, but **wait until a very large photo finishes loading** before choosing WebP, and use Browser PNG if OxiPNG stalls.",
          ],
        },
      ],
    },
    body: "**Keep a copy before converting to AVIF or JPEG XL.** Squoosh still labels JPEG XL as beta, and one Android user reported a memory error switching to AVIF.",
    evidence: {
      label: "Why HEIC depends on your browser",
      href: "https://github.com/GoogleChromeLabs/squoosh/issues/1466",
    },
  },
  takeaway:
    "**Use Squoosh for key photos you want to inspect closely or keep on your computer**, especially files over TinyPNG’s 5 MB free limit.\n\n**Keep TinyPNG for batches of product pictures**, automatic WordPress uploads, background removal or shrinking SVGs without turning them into pixels.\n\nSquoosh’s main code last changed in August 2024. If you want free local batch compression for WebP or PNG too, try MAZANOKE.",
  feedback:
    "Most of Squoosh’s user feedback comes from Hacker News, Lemmy and YouTube.",
  method: [
    [
      "The comparison draws on the makers’ documentation and public code. The batch example shows the Compress multiple images mod in Agent-Native. The TinyPNG limits are for its free website.",
    ],
    [
      "On a 51-megapixel photo in Chrome on a Mac, OxiPNG produced no file within three minutes in two of two tries, while Browser PNG finished in about two seconds. Choosing WebP before that photo finished loading gave no file and no message in three of three tries; it worked every time once loaded.",
    ],
    [
      "A Gemini model helped sort the user reviews on this page. Its maker, Google, also makes Squoosh.",
    ],
    [
      "Google is a trademark of Google LLC. This review isn’t endorsed by or affiliated with Google in any way.",
    ],
  ],
  original: "tinypng",
  studies: {},
  stories: [
    {
      kind: "story",
      id: "quality",
      heading: "How much detail can you keep?",
      clip: squooshQuality,
      blocks: [
        {
          text: [
            "**Stop when fine edges start to break up.** On the lighthouse photo, lowering JPEG quality from 75 to 11 cut the file from 374 kB to 48.8 kB, but the image turned blocky.",
          ],
        },
        {
          text: [
            "TinyPNG chooses the settings for you. Squoosh updates the split preview as you move the slider, so you can decide whether the smaller file is worth the loss of detail.",
          ],
        },
        {
          text: [
            "Watch the output size readout too. Users report that pushing quality to 100% or using high-quality WebP can produce a file larger than the original, while resizing a wide photo first often cuts more bytes with less blur.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "transparent",
      heading: "Will a logo stay transparent?",
      blocks: [
        {
          text: [
            "**Use OxiPNG or WebP to keep a transparent background.** JPEG can’t store transparency, and turning on Reduce palette can band soft shadows or gradients, so check the edges at full size before saving. Our made-up transparent logo went from 46.8 kB to 21.3 kB as OxiPNG and 18.1 kB as lossless WebP, with the same transparency at every pixel.",
          ],
        },
        {
          images: [
            {
              label: "Squoosh",
              detail: "OxiPNG, native",
              src: "/store-preview/guides/squoosh/squoosh-transparent-oxipng.png",
              alt: "A made-up transparent sunset logo in Squoosh on the checkerboard: OxiPNG on the right is 21.3 kB instead of the original 46.8 kB, transparency kept",
              width: 2560,
              height: 1600,
            },
            {
              label: "Squoosh",
              detail: "WebP lossless, native",
              src: "/store-preview/guides/squoosh/squoosh-transparent-webp.png",
              alt: "The same made-up transparent sunset logo in Squoosh on the checkerboard: lossless WebP on the right is 18.1 kB instead of the original 46.8 kB, transparency kept",
              width: 2560,
              height: 1600,
            },
          ],
        },
        {
          text: [
            "On a very large photo, OxiPNG can stall. Switching to Browser PNG finished in about two seconds in our test, though it keeps every color and saves a much larger file.",
          ],
        },
        {
          text: [
            "If a site requires JPEG for a transparent logo, the optional Choose background mod in Agent-Native composites the logo onto an exact hex color before export. Keep the original SVG if you brought one in, because Squoosh saves pixels rather than editable vectors.",
          ],
        },
        {
          images: [
            {
              label: "Squoosh",
              detail: "with the Choose background mod",
              src: "/store-preview/mods/squoosh-choose-background-result.webp",
              alt: "A made-up harbor logo in Squoosh with the Choose background mod: the right side of the preview shows the logo over a blue matte, #88C8F9, before a JPEG save",
              width: 1280,
              height: 800,
            },
          ],
        },
      ],
      credit: [
        "Native pictures: stock Squoosh on Linux, December 27, 2026, with our made-up transparent logo. We decoded the exported OxiPNG and WebP files and found the same transparency at every pixel as the original. Bottom picture shown with our ",
        {
          text: "Choose background",
          href: "https://www.agent-native.com/apps/mods/squoosh-choose-background/",
        },
        " mod. The blue matte is a preview composite from the mod, not a native Squoosh transparency export.",
      ],
    },
    {
      kind: "story",
      id: "many-images",
      heading: "Can you shrink a whole folder?",
      blocks: [
        {
          text: [
            "**TinyPNG is easier for a batch.** Its free website takes 20 pictures per session, while Squoosh opens one at a time and resets its settings for each new file.",
          ],
        },
        {
          text: [
            "The optional Compress multiple images mod in Agent-Native saves a set of JPEGs together in one ZIP or individually without touching the originals. Export transparent logos one at a time, or try MAZANOKE for free local batches of WebP and PNG files.",
          ],
        },
        {
          images: [
            {
              label: "Squoosh",
              detail: "with the mod",
              src: "/store-preview/mods/squoosh-batch-compression-wide.webp",
              alt: "Two mountain photos in Squoosh with the Compress multiple images mod, each with its new size, and a button that saves all the JPEGs",
              width: 2484,
              height: 1035,
            },
          ],
        },
      ],
      credit: [
        "Shown with our ",
        {
          text: "Compress multiple images",
          href: "https://www.agent-native.com/apps/mods/squoosh-batch-compression/",
        },
        " mod. ",
        ...creditParts([works.mountainLake, works.snowyMountain]),
      ],
    },
    {
      kind: "story",
      id: "formats-and-limits",
      heading: "Can you compare formats or hit an exact file size?",
      blocks: [
        {
          text: [
            "**Load the same photo on both sides to compare MozJPEG, WebP, AVIF or beta JPEG XL.** You see the byte savings and fine detail side by side before downloading.",
          ],
        },
        {
          text: [
            "On a very large photo, wait until Squoosh finishes loading before switching to WebP, or you can get no file and no warning. Keep a JPEG copy if you use JPEG XL, and keep originals if a phone hits a memory error on AVIF.",
          ],
        },
        {
          text: [
            "Because Squoosh resets its settings on every file, Agent-Native offers optional mods for repeatable exports: Limit size fits MozJPEG, lossy WebP or AVIF under a KB ceiling, Compression recipes starts from presets like Web hero or Social JPG, and Crop freely lets you crop before comparing encoders.",
          ],
        },
      ],
    },
  ],
  questions: [
    [
      "Is Squoosh really free?",
      "**Squoosh is free without an account.** Its code is open source.",
      "Squoosh's license",
      "https://github.com/GoogleChromeLabs/squoosh/blob/dev/LICENSE",
    ],
    [
      "Does Squoosh upload my pictures?",
      "**The picture stays on your computer.** Squoosh sends Google Analytics its size before and after compression along with ordinary visitor data.",
      "Squoosh's privacy notes",
      "https://github.com/GoogleChromeLabs/squoosh#privacy",
    ],
    [
      "Can I use Squoosh without internet?",
      "**Open Squoosh online once** in the browser you’ll use offline. You can also install it from your browser so it opens in its own window.",
      "How Squoosh saves itself for later",
      "https://github.com/GoogleChromeLabs/squoosh/blob/dev/src/sw/index.ts",
    ],
    [
      "Is Squoosh still being updated?",
      "Squoosh’s main code **last changed in August 2024**. If you need a particular format, check that it works in your browser before you switch.",
      "Squoosh’s last change in our check",
      "https://github.com/GoogleChromeLabs/squoosh/commit/e8d35e0fb66eb16eff6fe8fc773eabcbb7128de3",
    ],
    [
      "Should I save my picture as WebP or AVIF?",
      "**Start with WebP for broad browser support, and compare AVIF on your largest photos.** AVIF often produces a smaller file, though one Android user reported a memory error so keep the original.",
      "Squoosh’s web editor",
      "https://squoosh.app/editor",
    ],
    [
      "Can I add batch compression, cropping or size limits to Squoosh?",
      "**Five mods are ready to use in Agent-Native:** Compress multiple images, Crop freely, Limit size, Choose background and Compression recipes. You can also describe a new mod or edit Squoosh’s open-source code yourself.",
      "What mods are",
      "/apps/mods",
    ],
  ],
  reports: [
    {
      name: "TinyPNG",
      love: "One user prefers **TinyPNG’s image quality** to Photoshop’s at the same file size.",
      quotes: [
        {
          text: "Tinypng consistently creates better looking jpg and ping files than the Photoshop’s exporting algorithm- at the same filesize.",
          emphasis: "consistently creates better looking jpg and ping files",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=36964597",
        },
        {
          text: "You also have things like https://tinypng.com which do (basically) lossy PNG for you. Works pretty well.",
          emphasis: "Works pretty well",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=39563382",
        },
      ],
    },
    {
      name: "Squoosh",
      love: "One user likes **the layout for shrinking large pictures**.",
      miss: "One user says **the number of settings can feel overwhelming**.",
      quotes: [
        {
          text: "squoosh is quite good if you want to squeeze out the last bit or compare different formats",
          emphasis: "squoosh is quite good",
          source: "Blocs Forum, 2025",
          href: "https://forum.blocsapp.com/t/reducing-file-size-for-pictures/25695/2",
        },
        {
          text: "https://squoosh.app/ has long been my go-to. UI is fantastic for letting me do the thing I most often am looking for, shrinking down large image files.",
          emphasis: "UI is fantastic",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=45696722",
        },
        {
          text: "Squoosh is great but for average user dealing with so many peremeters feels overwhelming and provides odd results.",
          emphasis: "dealing with so many peremeters feels overwhelming",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=43600446",
        },
        {
          text: "Since their departure from Google, the CLI project was abandoned and it feels like the web app is as well.",
          emphasis: "the CLI project was abandoned",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=46279343",
        },
      ],
    },
  ],
};
