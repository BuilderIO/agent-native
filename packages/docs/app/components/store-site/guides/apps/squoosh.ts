import {
  squooshBatch,
  squooshLimit,
  workflowImage,
} from "../../workflow-clips";
import {
  clipSlide,
  squooshFormatsLimits,
  squooshQuality,
  squooshResize,
  squooshTransparent,
} from "../clips";
import { compressionPerformance } from "../tinypng-compression";
import type { AppGuide } from "../types";
import { creditParts, works, libraryOfCongress } from "../works";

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
      "How much detail will a smaller photo lose? **Squoosh** lets you check the edges against the original before saving.",
    good: [
      "**See what you lose before saving.** Adjust quality and watch for blocky edges. With the settings we chose, TinyPNG made the smallest JPEGs. MAZANOKE was fastest but made the largest.",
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
    "Resizing a wide photo before lowering quality often cuts more bytes with less blur. Pushing quality to 100% can make a file larger than the original.",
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
      "Both convert to JPEG XL. Squoosh still labels JPEG XL as beta, and older browsers may not open it.",
  },
  tradeoff:
    "**Squoosh lets you choose the trade-off between size and detail.** You can change the quality, dimensions and format while you compare both pictures.\n\nTinyPNG can also remove backgrounds and compress pictures as you add them to WordPress.",
  performance: compressionPerformance.summary,
  compatibility: {
    heading: "Can Squoosh open iPhone photos and other formats?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "**HEIC support depends on your browser, and SVGs save as flat pixels.** Exporting a JPEG copy first works around Chrome’s HEIC gap.",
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
            "**JPEG cannot keep a transparent background.** Turning on Reduce palette cuts colors and can band soft edges.",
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
    body: "**AVIF and JPEG XL have rough edges in Squoosh.** Squoosh still labels JPEG XL as beta, and one Android user reported a memory error switching to AVIF.",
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
    [
      "On December 28, 2026, we saved copies of a 3,223 × 2,420 lighthouse photo and checked their file sizes. We ran the Squoosh version used by Agent-Native in Chrome on a Mac. Photos with more detail may need different settings.",
    ],
  ],
  original: "tinypng",
  studies: {},
  stories: [
    {
      kind: "story",
      id: "quality",
      heading: "How small can a JPEG get before it looks blocky?",
      clip: squooshQuality,
      blocks: [
        {
          text: [
            "**Drag the divider across the lighthouse to see the blocky edges.** Lowering MozJPEG quality from 75 to 7 cut this crop from 37.7 kB to 3.4 kB.",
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
            "**OxiPNG and lossless WebP kept the same transparency at every pixel** (shrinking our 46.8 kB logo to 21.3 kB and 18.1 kB). JPEG drops transparency, and turning on Reduce palette can band soft shadows or gradients.",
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
            "If a site requires JPEG for a transparent logo, the optional Choose background mod in Agent-Native composites the logo onto an exact hex color before export. Squoosh saves imported SVGs as flat pixel images rather than editable vectors.",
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
      clip: squooshTransparent,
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
              src: squooshBatch.alone.poster,
              alt: "Squoosh compressed three photos from 2.06 MB to 558 kB.",
              width: squooshBatch.width,
              height: squooshBatch.height,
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
        ...creditParts([
          libraryOfCongress("https://www.loc.gov/item/2011634320/"),
          {
            text: "Tingwei Zhang",
            href: "https://unsplash.com/photos/majestic-snow-capped-matterhorn-peak-under-a-clear-blue-sky-3GQEHUHzghw",
          },
          {
            text: "Wilfredo Rodríguez",
            href: "https://commons.wikimedia.org/wiki/File:Chlosyne_lacinia.jpg",
          },
        ]),
      ],
    },
    {
      kind: "story",
      id: "formats-and-limits",
      heading: "Can I keep a photo under an upload limit?",
      blocks: [
        {
          text: [
            "**Resize the photo first, then lower the quality until it fits.** The lighthouse JPEG is 3.69 MB. In the videos, pasting the same photo into Squoosh turned it into a 15.5 MB PNG. The resized JPEG came to 194 kB. ",
            {
              text: "Try it with the same lighthouse photo",
              href: "/store-preview/guides/squoosh/lighthouse-original.jpg",
            },
            ".",
          ],
        },
        {
          text: [
            "**1. Resize the photo.** Drop your photo into Squoosh. On the right, turn on **Resize**, leave **Maintain aspect ratio** checked and enter **1600** for **Width**. With MozJPEG at quality 75, our photo came down to about 320 kB.",
          ],
        },
        {
          images: [
            {
              label: "Squoosh",
              detail: "1,600 pixels wide, about 320 kB",
              ...clipSlide({
                src: "/store-preview/guides/squoosh/resize-photo.mp4?v=9c42d58b0a",
                poster:
                  "/store-preview/guides/squoosh/resize-photo.webp?v=3ab8d40221",
                width: 1280,
                height: 800,
                alt: "Turning on Resize and setting the lighthouse photo’s width to 1,600 pixels in Squoosh.",
              }),
              width: 1280,
              height: 800,
            },
          ],
        },
        {
          text: [
            "**2. Lower the quality.** Under **Compress**, keep **MozJPEG** for a JPEG. Drag the **Quality** slider down or type a lower number until the size at the bottom right is under your limit. Typing **50** brought our photo down to 194 kB.",
          ],
        },
        {
          images: [
            {
              label: "Squoosh",
              detail: "Quality 50, 194 kB",
              ...clipSlide({
                src: "/store-preview/guides/squoosh/lower-quality.mp4?v=6ab9e029aa",
                poster:
                  "/store-preview/guides/squoosh/lower-quality.webp?v=6557750e2f",
                width: 1280,
                height: 800,
                alt: "Lowering MozJPEG quality to 50 brings the estimated file size to 194 kB.",
              }),
              width: 1280,
              height: 800,
            },
          ],
        },
        {
          text: [
            "**3. Check the picture and save a copy.** Drag the divider across the sky to check for blocky patches. Click the blue download button and **give the copy a new name**. Squoosh can suggest the original file name.",
          ],
        },
        {
          images: [
            {
              label: "Squoosh",
              detail: "Saving lighthouse-small.jpg",
              ...clipSlide({
                src: "/store-preview/guides/squoosh/save-photo.mp4?v=07043a745b",
                poster:
                  "/store-preview/guides/squoosh/save-photo.webp?v=3d39a1053e",
                width: 1280,
                height: 800,
                alt: "Saving the smaller JPEG as lighthouse-small.jpg and checking it in Finder.",
              }),
              width: 1280,
              height: 800,
            },
          ],
        },
        {
          text: [
            "**Why resize first?** At full size, we had to lower quality to 12 to reach 194 kB. Bands appeared just above the horizon. At 1,200 pixels wide, we got 181 kB at quality 75 and 90 kB at quality 40.",
          ],
        },
        {
          images: [
            {
              label: "Original",
              detail:
                "on the left, resized at quality 50 in the middle, full size at quality 12 on the right",
              src: "/store-preview/guides/squoosh/compare-original-resized-full-size.png?v=24c5e21b58",
              width: 1560,
              height: 600,
              alt: "The sky looks smooth in the original and the resized copy. The full-size JPEG at quality 12 shows bands.",
            },
          ],
        },
        {
          text: [
            "**The optional Limit size mod adjusts quality to fit a file under the limit you set.** With a 200 KB limit, the desert photo came out at 193 KB. The mod works with MozJPEG, lossy WebP and AVIF. Adding it requires a connected AI account.",
          ],
        },
        {
          images: [
            {
              label: "Squoosh",
              detail: "with the Limit size mod",
              ...workflowImage(squooshLimit),
            },
          ],
        },
        {
          text: [
            "Without the mod, put the same photo on both sides and adjust quality by hand. Compare the file sizes and zoom in to see which format keeps more detail. Squoosh also offers JPEG XL in beta.",
          ],
        },
        {
          text: [
            "On a large photo, switching to WebP before it finishes loading can leave you with no file and no warning. Some phones run out of memory when encoding AVIF.",
          ],
        },
      ],
      clip: squooshFormatsLimits,
      credit: [
        {
          text: "Heceta Head Lighthouse",
          href: "https://commons.wikimedia.org/wiki/File:Heceta_Head_Lighthouse_(9353012084).jpg",
        },
        " by Rennett Stowe, ",
        {
          text: "CC BY 2.0",
          href: "https://creativecommons.org/licenses/by/2.0/",
        },
        ". We resized and compressed the copies. ",
        ...creditParts([works.desertBus]),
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
      love: "**Image quality at small file sizes.**",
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
      love: "**An easy way to shrink large pictures** while comparing the results.",
      miss: "**Simpler controls.** The number of settings can be overwhelming.",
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
