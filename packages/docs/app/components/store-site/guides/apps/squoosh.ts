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
    "Squoosh compresses pictures in your browser and shows the original beside the result. **How small can you make a photo** before fine detail starts to disappear?",
  description:
    "Squoosh lets you shrink a photo in your browser and see how much detail you lose before you save it. TinyPNG handles up to 20 pictures per free session.",
  verdict: {
    intro:
      "Squoosh compresses pictures in your browser and shows the original beside the result. **How small can you make a photo** before fine detail starts to disappear?",
    good: [
      "**See what you lose before saving.** Adjust quality, format or dimensions and watch for blocky edges in the preview.",
      "**Your pictures stay on your computer.** Squoosh reports file sizes to Google Analytics, while TinyPNG can keep uploaded pictures for up to 48 hours.",
      "**Resize in the same view.** Set the width your page needs and compare the smaller picture with the original.",
    ],
    bad: [
      "**Squoosh takes one picture at a time.** The free Agent-Native batch mod saves only JPEGs.",
      "**Choose OxiPNG or WebP for transparency.** TinyPNG keeps a PNG in its original format, but saving as JPEG in Squoosh loses the transparent background.",
      "**AVIF can fail on some phones.** One Android user reported a memory error, so keep the original and try another format if that happens.",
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
    "If a photo is wider than your page needs, try resizing it before lowering the quality. Check fine details at the size people will see.",
  snag: "Squoosh opens one picture at a time, so a folder of fifty means fifty rounds of the same clicks.",
  comparison: "Features",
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
  feedback:
    "Most of Squoosh’s user feedback comes from Hacker News, Lemmy and YouTube.",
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
            "TinyPNG chooses the settings for you. Squoosh shows the picture changing as you move the slider, so you can decide whether the smaller file is worth the loss of detail.",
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
            "**Use OxiPNG or WebP to keep a transparent background.** JPEG can’t store transparency, and reducing a PNG’s palette can change soft shadows, so check the edges before saving.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "many-images",
      heading: "Can you shrink a whole folder?",
      blocks: [
        {
          text: [
            "**TinyPNG is easier for a batch.** Its free website takes 20 pictures per session, while Squoosh takes one at a time.",
          ],
        },
        {
          text: [
            "The optional Compress multiple images mod in Agent-Native saves several pictures together, but only as JPEGs. Export transparent logos one at a time.",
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
      "**Compare WebP and AVIF side by side.** Check fine detail before choosing the smaller file.",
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
