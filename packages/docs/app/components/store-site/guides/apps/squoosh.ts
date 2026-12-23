import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const squoosh: AppGuide = {
  id: "squoosh",
  name: "Squoosh",
  path: "/apps/reviews/squoosh/",
  title: "Squoosh review: Can it replace TinyPNG in 2027?",
  description:
    "Squoosh suits anyone who wants one picture small and still sharp, without uploading it. Keep TinyPNG if you have a whole folder of pictures to shrink.",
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
      "**You have to pick the format.** Leave Squoosh on JPEG and a logo loses its see-through background, so switch to OxiPNG or WebP first. TinyPNG keeps a PNG as a PNG.",
      "**A large photo can strain your browser.** Squoosh users have reported running out of memory when saving as AVIF. Keep the original and try a smaller width if that happens.",
    ],
  },
  edition: "Tested December 2026 · Squoosh web app",
  choice: "A free, open-source picture shrinker that works in your browser",
  reason:
    "Squoosh shows you what you lose before you save, and your picture stays on your computer. That makes it the better choice for the pictures you care about most.",
  window: {
    src: "/store-preview/guides/squoosh/butterfly-squoosh.webp",
    width: 2200,
    height: 1375,
    alt: "A butterfly photo in Squoosh, split between the original on the left and the smaller copy on the right",
  },
  slides: [
    {
      src: "/store-preview/guides/squoosh/butterfly-squoosh.webp",
      alt: "A butterfly photo split between the original and the smaller copy in Squoosh",
      caption:
        "Drag the line in Squoosh to compare. The original is on the left, the smaller copy on the right. Photo: Wilfredo Rodríguez, public domain.",
    },
    {
      src: "/store-preview/guides/squoosh/resize-squoosh.webp",
      alt: "Squoosh's Resize settings open beside the butterfly photo, with the width set to 1200",
      caption:
        "In the Squoosh web app, resizing the butterfly to 1,200 pixels wide took the JPEG from 122 KB to about 52 KB. Photo: Wilfredo Rodríguez, public domain.",
    },
  ],
  headline: "How does Squoosh feel next to TinyPNG?",
  body: "TinyPNG gives you a list of downloads. Squoosh fills the window with your photo. **Drag the line across an edge** and you can see exactly where the smaller copy starts to blur. The format names take more getting used to. MozJPEG saves a JPEG and OxiPNG saves a PNG.",
  result:
    "Which app saves more space depends on the picture. In Safari, Squoosh cut a landscape JPEG by 92% and TinyPNG by 86%. On a transparent PNG, TinyPNG saved 72% and Squoosh saved 67%. The settings weren’t matched for quality, so check the details as well as the file size.",
  snag: "Squoosh opens one picture at a time, so a folder of fifty means fifty rounds of the same clicks.",
  comparison: "Features",
  tradeoff:
    "Squoosh gives you control over quality, dimensions and format. **TinyPNG can also remove backgrounds and compress pictures as you add them to WordPress.**",
  compatibility: {
    heading: "Can Squoosh open iPhone photos and other formats?",
    body: "Squoosh relies on your browser to open HEIC photos. **If a photo won’t open, export a JPEG copy first.** Keep the original if you open an SVG logo, too. Squoosh saves a picture made of pixels instead of an editable drawing.",
    evidence: {
      label: "Why HEIC depends on your browser",
      href: "https://github.com/GoogleChromeLabs/squoosh/issues/1466",
    },
  },
  takeaway:
    "**Use Squoosh for a photo you want to inspect closely or keep on your computer.** Keep TinyPNG for batches of product pictures or if you want WordPress to compress new uploads automatically.",
  feedback: "Squoosh’s user feedback comes from Hacker News.",
  method: [
    [
      "We compared a JPEG landscape and a transparent PNG in both websites using Safari. We used the Squoosh web app in Chromium for the butterfly pictures. The batch example shows the Compress multiple images mod in Agent-Native. The TinyPNG limits are for its free website.",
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
      id: "visible-damage",
      heading: "Can Squoosh make a photo smaller without visible damage?",
      blocks: [
        {
          text: [
            "Yes. Check the result before you save. Zoom in and lower the quality until you see trouble, then go back up. **Look at the green behind the butterfly.** In the Squoosh web app it looks smooth at quality 75. At 15 it breaks into squares.",
          ],
        },
        {
          images: [
            {
              label: "Squoosh",
              detail: "quality 75",
              src: "/store-preview/guides/squoosh/quality-75-squoosh.webp",
              alt: "Close-up of the butterfly in Squoosh at quality 75, with a smooth green background on both sides of the line",
              width: 2200,
              height: 1375,
            },
            {
              label: "Squoosh",
              detail: "quality 15",
              src: "/store-preview/guides/squoosh/quality-15-squoosh.webp",
              alt: "The same close-up in Squoosh at quality 15, with square blocks across the green background and a smeared eye",
              width: 2200,
              height: 1375,
            },
          ],
        },
      ],
      credit: [
        "Photo: ",
        {
          text: "Wilfredo Rodríguez, public domain",
          href: "https://commons.wikimedia.org/wiki/File:Chlosyne_lacinia.jpg",
        },
      ],
    },
    {
      kind: "story",
      id: "webp-avif",
      heading: "Can you compare WebP and AVIF in Squoosh?",
      blocks: [
        {
          text: [
            "Yes, and it's the thing we'd miss most in TinyPNG. Both sides of the line can be a new version, so you can judge two formats on your own photo. In the web app, the butterfly came to 107 KB with WebP and 61.6 KB with AVIF at their starting settings. **Those settings don’t give you the same quality.** Slide the divider across the wings before you pick the smaller file.",
          ],
        },
        {
          images: [
            {
              label: "Squoosh",
              src: "/store-preview/guides/squoosh/webp-avif-squoosh.webp",
              alt: "The butterfly in Squoosh with WebP on the left at 107 KB and AVIF on the right at 61.6 KB",
              width: 2200,
              height: 1375,
            },
          ],
        },
      ],
      credit: [
        "Photo: ",
        {
          text: "Wilfredo Rodríguez, public domain",
          href: "https://commons.wikimedia.org/wiki/File:Chlosyne_lacinia.jpg",
        },
      ],
    },
    {
      kind: "story",
      id: "transparent",
      heading: "Can Squoosh shrink a picture with a transparent background?",
      blocks: [
        {
          text: [
            "Yes. **Choose OxiPNG to keep the background transparent.** JPEG can’t store transparency. If you turn on Reduce palette, check the edges and colors before you save.",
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
            "Not on its own. This is the best reason to keep TinyPNG, which takes 20 pictures a session for free. **The free Compress multiple images mod works in Agent-Native.** Open several photos, check each one and save them together. It saves JPEGs only, so do everything else one by one.",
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
            {
              label: "TinyPNG",
              src: "/store-preview/interfaces/web-tinypng.png",
              alt: "TinyPNG's upload box with AVIF and WebP selected among five formats",
              width: 1280,
              height: 522,
            },
          ],
        },
      ],
      credit: [
        "Mod: ",
        {
          text: "Compress multiple images",
          href: "https://www.agent-native.com/apps/?tab=mods&mod=squoosh-batch-compression",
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
      "The last change we found on Squoosh’s default branch was in August 2024. If you need a particular format, check that it works in your browser before you switch.",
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
      miss: "One user found **the number of settings overwhelming**.",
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
