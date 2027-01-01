import { compressionTrial } from "../tinypng-compression";
import { tinypngTrial } from "../tinypng-performance";
import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const tinypng: GuideData = {
  slug: "tinypng",
  trial: compressionTrial,
  additionalTrials: [tinypngTrial],
  grid: {
    apps: ["TinyPNG", "Squoosh", "MAZANOKE"],
    rows: [
      {
        id: "shrink-jpeg-photos",
        name: "Shrink JPEG photos",
        values: ["verified", "verified", "verified"],
        note: "TinyPNG and Squoosh do this with nothing to set. MAZANOKE makes JPGs smaller too, and can turn other pictures into JPGs.",
        sources: [
          "https://tinypng.com/developers/reference",
          "https://github.com/GoogleChromeLabs/squoosh/blob/dev/src/features/encoders/mozJPEG/client/index.tsx",
          "https://github.com/civilblur/mazanoke/blob/v1.1.7/README.md",
        ],
      },
      {
        id: "shrink-pngs-and-keep-the-transparent-background",
        name: "Shrink PNGs and keep the transparent background",
        values: ["verified", "verified", "verified"],
        note: "TinyPNG reduces the number of colors for you. In Squoosh, turn on Reduce palette to do the same, or leave it off to keep every color. MAZANOKE’s PNG choice keeps transparency while reducing the number of colors, which can affect soft edges.",
        sources: [
          "https://tinypng.com/compress/png",
          "https://github.com/GoogleChromeLabs/squoosh/blob/dev/src/client/lazy-app/Compress/Options/index.tsx",
          "https://github.com/civilblur/mazanoke/blob/v1.1.7/assets/vendor/browser-image-compression.js",
        ],
      },
      {
        id: "choose-the-quality-and-watch-it-change",
        name: "Choose the quality and watch it change",
        values: ["missing", "verified", "partial"],
        note: "Squoosh updates the picture as you move the slider. TinyPNG decides for you and has no quality setting. MAZANOKE lets you set a quality or a target file size and shows each finished copy with its old and new sizes, but it does not update the picture as you move the slider.",
        sources: [
          "https://tinypng.com/compress/png",
          "https://github.com/GoogleChromeLabs/squoosh/blob/dev/src/features/encoders/mozJPEG/client/index.tsx",
          "https://github.com/civilblur/mazanoke/issues/30",
        ],
      },
      {
        id: "make-the-picture-smaller-in-pixels",
        name: "Make the picture smaller in pixels",
        values: ["partial", "verified", "verified"],
        note: "Squoosh has a Resize switch beside the picture. TinyPNG offers this through its developer tools. MAZANOKE can limit the longer side in pixels while it shrinks the batch.",
        sources: [
          "https://tinypng.com/developers/reference",
          "https://github.com/GoogleChromeLabs/squoosh/blob/dev/src/features/processors/resize/shared/meta.ts",
          "https://github.com/civilblur/mazanoke/blob/v1.1.7/assets/js/compression.js",
        ],
      },
      {
        id: "several-pictures-at-once",
        name: "Several pictures at once",
        values: ["verified", "mod", "verified"],
        note: "TinyPNG takes 20 pictures a session on the free plan. Squoosh opens one. The free Compress multiple images mod adds it to the copy of Squoosh you run in Agent-Native, and saves JPEGs only. MAZANOKE takes several pictures at once and works through the list with one set of settings.",
        sources: [
          "https://tinypng.com/pricing/web",
          "https://www.agent-native.com/apps/mods/squoosh-batch-compression/",
          "https://github.com/civilblur/mazanoke/blob/v1.1.7/assets/js/compression.js",
        ],
        mod: "Compress multiple images",
      },
      {
        id: "convert-to-webp",
        name: "Convert to WebP",
        values: ["verified", "verified", "verified"],
        note: "TinyPNG includes three free conversions per session. MAZANOKE converts a whole batch, but choose WebP before adding large photos. Switching immediately afterward sometimes produced a JPEG named .webp. In Squoosh, wait for the photo to load or the export can fail silently. Both problems appeared with unusually fast automated clicks.",
        sources: [
          "https://tinypng.com/pricing/web",
          "https://github.com/GoogleChromeLabs/squoosh/blob/dev/src/features/encoders/webP/shared/meta.ts",
          "https://github.com/civilblur/mazanoke/blob/v1.1.7/index.html",
        ],
      },
      {
        id: "open-iphone-heic-photos",
        name: "Open iPhone HEIC photos",
        values: ["verified", "partial", "verified"],
        note: "Squoosh can open HEIC in Safari but not in Chrome, because it relies on the browser. TinyPNG accepts it anywhere and gives you a JPEG. MAZANOKE opens HEIC photos itself and can save them as JPG, PNG or WebP.",
        sources: [
          "https://tinypng.com/",
          "https://github.com/GoogleChromeLabs/squoosh/issues/1466",
          "https://github.com/civilblur/mazanoke/blob/v1.1.7/assets/js/compression.js",
        ],
      },
      {
        id: "convert-to-avif",
        name: "Convert to AVIF",
        values: ["verified", "verified", "missing"],
        note: "TinyPNG’s free plan shares three conversions a session across all formats. Squoosh can save AVIF for one picture. MAZANOKE has no AVIF save choice. Its save choices are JPG, PNG, WebP or ICO.",
        sources: [
          "https://tinypng.com/",
          "https://github.com/GoogleChromeLabs/squoosh/blob/dev/src/features/encoders/avif/shared/meta.ts",
          "https://github.com/civilblur/mazanoke/blob/v1.1.7/index.html",
        ],
      },
      {
        id: "shrink-svg-files",
        name: "Shrink SVG files",
        values: ["verified", "missing", "missing"],
        note: "Squoosh turns an SVG into an ordinary picture instead of a smaller SVG. MAZANOKE does the same and turns an SVG into a PNG picture, so keep the original SVG for logos.",
        sources: [
          "https://tinypng.com/",
          "https://github.com/GoogleChromeLabs/squoosh/blob/dev/src/client/lazy-app/Compress/index.tsx",
          "https://github.com/civilblur/mazanoke/blob/v1.1.7/assets/js/utilities.js",
        ],
      },
      {
        id: "remove-a-background",
        name: "Remove a background",
        values: ["verified", "missing", "missing"],
        note: "TinyPNG’s free plan removes five backgrounds a day. We found no background removal tool in MAZANOKE’s feature list.",
        sources: [
          "https://tinypng.com/pricing/web",
          "https://github.com/GoogleChromeLabs/squoosh",
          "https://github.com/civilblur/mazanoke/blob/v1.1.7/README.md",
        ],
      },
      {
        id: "connect-it-to-your-website-or-design-app",
        name: "Connect it to your website or design app",
        values: ["verified", "missing", "missing"],
        note: "TinyPNG has a WordPress plug-in, a Figma plug-in and developer tools. Squoosh’s makers removed its developer version in 2023. MAZANOKE has no website or design app plug-in. Its makers offer a hosted web page, a copy you can run yourself, and an optional install on your device.",
        sources: [
          "https://tinypng.com/developers",
          "https://github.com/GoogleChromeLabs/squoosh/commit/13a185def2",
          "https://github.com/civilblur/mazanoke/blob/v1.1.7/README.md",
        ],
      },
      {
        id: "pictures-stay-on-your-computer",
        name: "Pictures stay on your computer",
        values: ["missing", "verified", "verified"],
        note: "TinyPNG keeps uploads for up to 48 hours. Squoosh works inside your browser. It does tell Google Analytics the file size before and after. MAZANOKE works on your device in the browser, with no account and nothing to upload.",
        sources: [
          "https://tinypng.com/privacy",
          "https://github.com/GoogleChromeLabs/squoosh#privacy",
          "https://github.com/civilblur/mazanoke/blob/v1.1.7/README.md",
        ],
      },
      {
        id: "works-without-internet",
        name: "Works without internet",
        values: ["missing", "verified", "verified"],
        note: "Use Squoosh once while you’re connected and it keeps working later. MAZANOKE keeps working offline once its app files are loaded on your device.",
        sources: [
          "https://tinypng.com/",
          "https://github.com/GoogleChromeLabs/squoosh/blob/dev/src/sw/index.ts",
          "https://github.com/civilblur/mazanoke/blob/v1.1.7/service-worker.js",
        ],
      },
      {
        id: "pictures-over-5-mb-for-free",
        name: "Pictures over 5 MB for free",
        values: ["partial", "verified", "verified"],
        note: "TinyPNG’s free website stops at 5 MB. Its developer tools take pictures up to 500 MB, with 500 free pictures a month. Squoosh sets no limit, but one person reported a memory error when switching to AVIF. MAZANOKE is free and sets no size limit on the pictures it takes in.",
        sources: [
          "https://tinypng.com/developers/reference",
          "https://github.com/GoogleChromeLabs/squoosh/issues/996",
          "https://github.com/civilblur/mazanoke/blob/v1.1.7/assets/js/compression.js",
        ],
      },
      {
        id: "convert-to-jpeg-xl",
        name: "Convert to JPEG XL",
        values: ["verified", "verified", "missing"],
        note: "Squoosh still labels JPEG XL as a beta. Keep a JPEG copy for older browsers. MAZANOKE cannot save JPEG XL. Adding it is still an open request in MAZANOKE’s issue list.",
        sources: [
          "https://tinypng.com/",
          "https://github.com/GoogleChromeLabs/squoosh/blob/dev/src/features/encoders/jxl/shared/meta.ts",
          "https://github.com/civilblur/mazanoke/issues/36",
        ],
      },
    ],
  },
  gridIntro:
    "**TinyPNG adds background removal and a WordPress plug-in.** MAZANOKE handles batches of JPG, PNG, WebP and ICO files and also opens HEIC, AVIF and TIFF pictures.\n\nSquoosh resizes and compresses one picture at a time in formats including JPEG, PNG, WebP, AVIF and JPEG XL.",
  feedback: [
    {
      name: "TinyPNG",
      love: "**Smaller PNGs** with good image quality.",
      quotes: [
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
      love: "**Comparing formats side by side** while shrinking large images.",
      miss: "**Simpler controls.** The number of settings can be overwhelming.",
      quotes: [
        {
          text: "https://squoosh.app/ has long been my go-to. UI is fantastic for letting me do the thing I most often am looking for, shrinking down large image files.",
          emphasis: "UI is fantastic",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=45696722",
        },
        {
          text: "squoosh is quite good if you want to squeeze out the last bit or compare different formats",
          emphasis: "squoosh is quite good",
          source: "Blocs Forum, 2025",
          href: "https://forum.blocsapp.com/t/reducing-file-size-for-pictures/25695/2",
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
  questions: [
    [
      "Is Squoosh really free?",
      "**Yes, with no paid plans or accounts**, and the code is open source.",
      "Squoosh's license",
      "https://github.com/GoogleChromeLabs/squoosh/blob/dev/LICENSE",
    ],
    [
      "Can Squoosh shrink many pictures at once?",
      "**Not by itself.** The free Compress multiple images mod adds batch runs in Agent-Native, though it saves JPEGs only, so it isn't for transparent logos.",
      "Compress multiple images",
      "https://www.agent-native.com/apps/mods/squoosh-batch-compression/",
    ],
    [
      "Is it safe to upload pictures to TinyPNG?",
      "TinyPNG says it deletes them within 48 hours. **For anything confidential, use a local tool** such as Squoosh or MAZANOKE.",
      "TinyPNG's privacy policy",
      "https://tinypng.com/privacy",
    ],
    [
      "Can MAZANOKE shrink a whole batch for free?",
      "**Yes, with no account or 5 MB cap.** Add several pictures on mazanoke.com and download them one by one or in a single zip file.",
      "MAZANOKE’s download all as zip",
      "https://github.com/civilblur/mazanoke/blob/v1.1.7/assets/js/download.js",
    ],
    [
      "Do I need to install MAZANOKE or set up a server?",
      "**No, use the hosted page in your browser**, or install it on your device for offline use. Running your own server is optional.",
      "MAZANOKE’s install options",
      "https://github.com/civilblur/mazanoke/blob/v1.1.7/README.md",
    ],
    [
      "Should I use WebP or AVIF?",
      "**WebP is the easy choice** because every major browser opens it. AVIF is often smaller, so try it on your largest photos.",
      "TinyPNG's notes on formats",
      "https://tinypng.com/",
    ],
    [
      "Will smaller pictures help me on Google?",
      "**They help a page load sooner**, and Google weighs page experience alongside many other signals. Don't count on image size alone to change rankings.",
      "Google's guide to page experience",
      "https://developers.google.com/search/docs/appearance/page-experience",
    ],
  ],
  takeaway:
    "**Use MAZANOKE to shrink a folder on your computer** without TinyPNG’s 5 MB limit. **Choose Squoosh to inspect fine detail** in a single photo before saving.\n\n**Keep TinyPNG if your website compresses new uploads automatically** or you need background removal. Both free tools work locally without uploading originals.\n\nSquoosh’s main code last changed in August 2024, and MAZANOKE’s last stable release is from September 2026.",
  method:
    "We compared TinyPNG’s free website, the standard Squoosh web app and the MAZANOKE web app using the makers’ documentation and public code. The batch option in Squoosh requires the Compress multiple images mod in Agent-Native. MAZANOKE shrinks files in your browser on your device, at its hosted page or in a copy you run yourself. We ran our own copy of version 1.1.7 in Chrome on a Mac and left its settings alone, with the quality at 80%. We tried five photos and four small PNG symbols (saved with up to 256 colors). At the default 80% quality, the five photos shrank by 8% to 62% (using the savings the app showed), while the four small symbols grew by 9% to 20% when we compared the file sizes ourselves.\n\nFor the transparency screenshots, we used standard Squoosh on Linux on December 27, 2026. We decoded the OxiPNG and lossless WebP exports of our sample logo. In both files, every pixel matched the original’s transparency.\n\nA script selected WebP faster than most people would while a 51-megapixel photo was loading. Squoosh produced no file or warning in all three early attempts and worked every time after the photo loaded. In MAZANOKE, switching just after adding the photo produced a JPEG with a .webp name in 2 of 8 attempts.\n\nA Gemini model helped sort the user reviews on this page. Its maker, Google, also makes Squoosh.\n\nGoogle is a trademark of Google LLC. This guide isn’t endorsed by or affiliated with Google in any way.",
};
