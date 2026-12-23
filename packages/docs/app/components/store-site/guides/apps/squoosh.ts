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
      "Squoosh is for the moment when one picture matters: the photo at the top of your page, or a portfolio shot that has to stay sharp. You decide how small it gets while you watch what that does to it. It's free and needs no account. What it won't do is clear a folder for you.",
    good: [
      "**You see the damage before you save.** Change the quality, the format or the size and the picture changes with it. You can stop just before it starts to look bad, instead of finding out on your website.",
      "**Your pictures stay on your computer.** Squoosh does the work in your browser, which suits client work and family photos. TinyPNG keeps uploads for up to 48 hours. Squoosh does report file sizes to Google Analytics.",
      "**Large photos are free.** Squoosh took an 8.45 MB photo down to 2.19 MB. TinyPNG's free website stops at 5 MB.",
    ],
    bad: [
      "**You do one picture at a time.** TinyPNG's free website takes 20 a session, and Squoosh opens one. Our free mod opens several at once, but only in the copy you run in Agent-Native, and it saves only JPEGs.",
      "**You have to pick the format.** Leave Squoosh on JPEG and a logo loses its see-through background, so switch to OxiPNG or WebP first. TinyPNG keeps a PNG as a PNG.",
      "**Don't expect many fixes.** Squoosh's main code hasn't changed in over two years, and its makers dropped the version for developers in 2023. It works today, but don't count on new features or bug fixes.",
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
        "A camera photo is often far wider than the page it's for. Type the width you need in Squoosh and the file shrinks again. Photo: Wilfredo Rodríguez, public domain.",
    },
  ],
  headline: "How does Squoosh feel next to TinyPNG?",
  body: "TinyPNG is a drop box. Squoosh is a magnifying glass. Your picture fills the window, a line down the middle separates old from new, and the settings sit in one corner. **You don't have to know what the numbers mean, because you can see what they do.** Names like MozJPEG and OxiPNG are the only unfriendly part.",
  result:
    "For a photo, you can leave the settings alone. Squoosh starts at a sensible JPEG quality, and that took this butterfly from 1.36 MB to 122 KB. In our other tests, Squoosh made a computer-drawn landscape 92% smaller and TinyPNG 86%. TinyPNG shrank a transparent graphic more, 72% to 67%. That's one picture each, not matched for quality, so compare the look as well as the size.",
  snag: "Squoosh opens one picture at a time, so a folder of fifty means fifty rounds of the same clicks.",
  comparison: "Features",
  tradeoff:
    "Squoosh covers JPEG, PNG, WebP, AVIF and JPEG XL, plus resizing. **It has no folder mode, no background removal and no plug-in for your website.** TinyPNG has all three, though whole folders need its top plan, at $12.42 a month paid yearly.",
  compatibility: {
    heading: "Can Squoosh open iPhone photos and other formats?",
    body: "It depends on your browser. **Safari can open an iPhone's HEIC photos in Squoosh. Chrome can't**, so export a JPEG first or switch browser. JPEG, PNG, WebP and AVIF aren't a problem. An SVG drawing comes out as an ordinary picture, so keep the original.",
    evidence: {
      label: "Why HEIC depends on your browser",
      href: "https://github.com/GoogleChromeLabs/squoosh/issues/1466",
    },
  },
  takeaway:
    "**Use Squoosh for the big photo at the top of a page, for pictures you'd rather not upload and for photos over the 5 MB limit on TinyPNG's free website.** Use TinyPNG for the pile of everyday ones, or when a website should shrink its own uploads. Squoosh works well today, but don't count on fixes: its main code last changed in August 2024.",
  feedback:
    "Squoosh’s user feedback comes from Bluesky, Hacker News, DEV Community, FC2 Blog, Daifuku Diary and note.com.",
  method: [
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
            "Yes, and you can check before you commit. Zoom in and lower the quality until you see trouble, then go back up. **Look at the plain background first**, because blocks show up there before you notice them in fine detail. At Squoosh's normal setting this photo still looks clean. Push it too far and the green breaks into squares.",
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
            "Yes, and it's the thing we'd miss most in TinyPNG. Both sides of the line can be a new version, so you can judge two formats on your own photo. With each format's normal settings, WebP came to 107 KB here and AVIF to 61.6 KB. Those settings don't match for quality, so compare the picture as well as the size. **WebP opens in every major browser, so it's the easy choice for a website.** Try AVIF when a large photo is still too heavy.",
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
            "Yes, but change the format first. Squoosh starts on JPEG, which can't keep a transparent background. Choose OxiPNG and every color stays, but that saved only 6% on this drawing. **Turn on Reduce palette as well and it drops to less than half its size.** The background stays see-through with both, so try each one and keep the smaller file that still looks right. TinyPNG reduces the colors for you, so it's easier when you have a lot of them.",
          ],
        },
        {
          images: [
            {
              label: "Squoosh",
              detail: "every color kept",
              src: "/store-preview/guides/squoosh/transparent-full-squoosh.webp",
              alt: "A circuit board drawing saved as a PNG in Squoosh, 6% smaller",
              width: 2200,
              height: 1375,
            },
            {
              label: "Squoosh",
              detail: "256 colors",
              src: "/store-preview/guides/squoosh/transparent-256-squoosh.webp",
              alt: "The same drawing in Squoosh with Reduce palette on, 54% smaller",
              width: 2200,
              height: 1375,
            },
          ],
        },
      ],
      credit: [
        "Drawing: ",
        {
          text: "Connected Interaction Kit, TU Delft",
          href: "https://github.com/id-studiolab/Connected-Interaction-Kit/blob/main/docs/components/bitsy-expander/assets/Bitsy-Expander-RP2040.png",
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
            "Not on its own. This is the best reason to keep TinyPNG, which takes 20 pictures a session for free. **A free mod adds it to the copy of Squoosh you run in Agent-Native**: open several photos, check each one and save them together. It saves JPEGs only, so do everything else one by one.",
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
              src: "/store-preview/guides/squoosh/start-tinypng.webp",
              alt: "TinyPNG's start page, which accepts up to 20 images of 5 MB each",
              width: 2200,
              height: 843,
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
      "Yes. There are no plans, limits or accounts, and the code is open source.",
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
      "Hardly. It works, but its main code last changed in August 2024. **That matters most if you need a new format or a bug fixed.**",
      "Squoosh's recent changes",
      "https://github.com/GoogleChromeLabs/squoosh/commits/dev/",
    ],
    [
      "Should I save my picture as WebP or AVIF?",
      "WebP is the easy choice because every major browser opens it. AVIF is often smaller, so try it on your largest photos and compare the two in Squoosh.",
      "TinyPNG's notes on formats",
      "https://tinypng.com/",
    ],
  ],
  reports: [
    {
      name: "TinyPNG",
      love: "People love **big savings with no effort**, and results that still look good.",
      miss: "Complaints are about **cookies**, text that turned see-through and the artwork on TinyPNG's homepage.",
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
        {
          text: "I'm doing my own Web image optimization since TinyPNG has become laden w/ cookies.",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/sogerald.bsky.social/post/3mbgnuiftlc27",
        },
        {
          text: "Tinypng lost its soul with this AI abomination :(",
          source: "Bluesky, 2026, about TinyPNG's homepage",
          href: "https://bsky.app/profile/sahildave.com/post/3mqreaifxts2u",
        },
      ],
    },
    {
      name: "Squoosh",
      love: "People love **seeing the quality change before they save**, and how small the files come out.",
      miss: "They miss **doing many pictures at once**, and all the settings can be too much.",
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
