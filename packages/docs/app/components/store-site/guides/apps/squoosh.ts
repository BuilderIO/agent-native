import { clipSlide, squooshQuality, squooshResize } from "../clips";
import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const squoosh: AppGuide = {
  id: "squoosh",
  name: "Squoosh",
  path: "/apps/reviews/squoosh/",
  title: "Squoosh review: Can it replace TinyPNG in 2027?",
  description:
    "Squoosh is a free picture shrinker that works in your browser, with the before-and-after side by side. Shrinking a whole folder is where TinyPNG differs.",
  verdict: {
    intro:
      "How small can you make the photo at the top of your page before its edges start to blur? **Squoosh lets you check before you save.** TinyPNG chooses the settings for you and can shrink a whole batch at once.",
    good: [
      "**You see the damage before you save.** In the web app, change the quality, format or size to see the effect on your photo. You can stop just before it starts to look bad, instead of finding out on your website.",
      "**Your pictures stay on your computer.** Squoosh does the work in your browser, which suits client work and family photos. TinyPNG keeps uploads for up to 48 hours. Squoosh does report file sizes to Google Analytics.",
      "**Resize without leaving the picture.** In Squoosh’s web app you can set the width your page needs, then compare the original with the smaller copy.",
    ],
    bad: [
      "**You do one picture at a time.** TinyPNG's free website takes 20 a session, and Squoosh opens one. Our free mod opens several at once, but only in the copy you run in Agent-Native, and it saves only JPEGs.",
      "**You have to pick the format.** JPEG can’t keep a logo’s background transparent. Choose OxiPNG or WebP instead. TinyPNG keeps a PNG as a PNG.",
      "**AVIF can fail on some phones.** One person saw a memory error on an Android phone after switching to AVIF. Keep the original and try another format if that happens.",
    ],
  },
  edition: "December 2026 · Squoosh web app",
  choice: "A free, open-source TinyPNG alternative that works in your browser",
  reason:
    "Squoosh shows what you lose before you save, and your picture stays on your computer. One picture at a time is the price of that control.",
  slides: [clipSlide(squooshQuality), clipSlide(squooshResize)],
  headline: "How much control do you want over file size?",
  body: "TinyPNG picks the settings for you. In Squoosh, **adjust the quality and compare the two versions** before you save. MozJPEG saves a JPEG and OxiPNG saves a PNG.",
  result:
    "If a photo is wider than your page needs, try resizing it before lowering the quality. Check fine details at the size people will see.",
  snag: "Squoosh opens one picture at a time, so a folder of fifty means fifty rounds of the same clicks.",
  comparison: "Features",
  tradeoff:
    "Squoosh gives you control over quality, dimensions and format. **TinyPNG can also remove backgrounds and compress pictures as you add them to WordPress.**",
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
            "Squoosh relies on your browser to open HEIC photos.",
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
            "JPEG cannot keep a transparent background. If Reduce palette is on, check edges and colors before saving.",
          ],
        },
      ],
    },
    body: "",
    evidence: {
      label: "Why HEIC depends on your browser",
      href: "https://github.com/GoogleChromeLabs/squoosh/issues/1466",
    },
  },
  takeaway:
    "**Use Squoosh for a photo you want to inspect closely or keep on your computer.** Keep TinyPNG for batches of product pictures or if you want WordPress to compress new uploads automatically.",
  feedback: "Most of Squoosh’s user feedback comes from Hacker News.",
  method: [
    [
      "The comparison draws on the makers’ documentation and public code. The batch example shows the Compress multiple images mod in Agent-Native. The TinyPNG limits are for its free website.",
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
      id: "transparent",
      heading: "Can Squoosh shrink a picture with a transparent background?",
      blocks: [
        {
          text: [
            "**Yes, as long as you save it as a PNG.** Choose OxiPNG, because JPEG can’t store transparency. If you turn on Reduce palette to save more space, check the edges and colors first, especially around a logo or soft shadow.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "many-images",
      heading: "Can Squoosh compress many images at once?",
      blocks: [
        {
          text: [
            "**Not on its own, so use TinyPNG for a folder of pictures.** TinyPNG takes 20 a session for free. The free Compress multiple images mod narrows the gap in Agent-Native: open several photos, check each one and save them together. It saves JPEGs only, so do everything else one by one.",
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
        "Mod: ",
        {
          text: "Compress multiple images",
          href: "https://www.agent-native.com/apps/mods/squoosh-batch-compression/",
        },
        ". Photos: ",
        {
          text: "James Wheeler",
          href: "https://www.pexels.com/photo/lake-and-mountain-417074/",
        },
        " and ",
        {
          text: "Eberhard Grossgasteiger",
          href: "https://www.pexels.com/photo/landscape-photography-of-snowy-mountain-1366919/",
        },
        ", via Pexels.",
      ],
    },
  ],
  questions: [
    [
      "Is Squoosh really free?",
      "Yes. The web app is free, the code is open source and you don’t need an account.",
      "Squoosh's license",
      "https://github.com/GoogleChromeLabs/squoosh/blob/dev/LICENSE",
    ],
    [
      "Does Squoosh upload my pictures?",
      "No. The work happens in your browser and **the picture stays on your computer**. Squoosh does send Google Analytics the file size before and after, along with ordinary visitor data.",
      "Squoosh's privacy notes",
      "https://github.com/GoogleChromeLabs/squoosh#privacy",
    ],
    [
      "Can I use Squoosh without internet?",
      "Yes, once you've used it online in that browser. You can also install it from your browser so it opens in its own window.",
      "How Squoosh saves itself for later",
      "https://github.com/GoogleChromeLabs/squoosh/blob/dev/src/sw/index.ts",
    ],
    [
      "Is Squoosh still being updated?",
      "The last change on Squoosh’s default branch was in August 2024. If you need a particular format, check that it works in your browser before you switch.",
      "Squoosh’s last change in our check",
      "https://github.com/GoogleChromeLabs/squoosh/commit/e8d35e0fb66eb16eff6fe8fc773eabcbb7128de3",
    ],
    [
      "Should I save my picture as WebP or AVIF?",
      "Try both in the web app. Pick WebP on one side and AVIF on the other, then compare the detail and the file sizes. Look for changes in fine edges and smooth backgrounds before choosing the smaller file.",
      "Squoosh’s web editor",
      "https://squoosh.app/editor",
    ],
  ],
  reports: [
    {
      name: "TinyPNG",
      love: "One user prefers **TinyPNG’s image quality** to Photoshop’s at the same file size.",
      quotes: [
        {
          text: "Tinypng consistently creates better looking jpg and ping files than the Photoshop’s exporting algorithm- at the same filesize.",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=36964597",
        },
        {
          text: "You also have things like https://tinypng.com which do (basically) lossy PNG for you. Works pretty well.",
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
          text: "I love squoosh! It’s been one of the few PWAs I have installed and actually use regularly.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=46279333",
        },
        {
          text: "https://squoosh.app/ has long been my go-to. UI is fantastic for letting me do the thing I most often am looking for, shrinking down large image files.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=45696722",
        },
        {
          text: "Squoosh is great but for average user dealing with so many peremeters feels overwhelming and provides odd results.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=43600446",
        },
        {
          text: "Since their departure from Google, the CLI project was abandoned and it feels like the web app is as well.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=46279343",
        },
      ],
    },
  ],
};
