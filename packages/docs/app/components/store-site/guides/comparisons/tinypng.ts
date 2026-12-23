import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const tinypng: GuideData = {
  slug: "tinypng",
  grid: {
    apps: ["TinyPNG", "Squoosh"],
    rows: [
      {
        id: "several-pictures-at-once",
        name: "Several pictures at once",
        values: ["verified", "mod"],
        note: "TinyPNG takes 20 pictures a session on the free plan. Squoosh opens one. The free Compress multiple images mod adds it to the copy of Squoosh you run in Agent-Native, and saves JPEGs only.",
        sources: [
          "https://tinypng.com/pricing/web",
          "https://www.agent-native.com/apps/?tab=mods&mod=squoosh-batch-compression",
        ],
        mod: "Compress multiple images",
      },
      {
        id: "pictures-stay-on-your-computer",
        name: "Pictures stay on your computer",
        values: ["missing", "verified"],
        note: "TinyPNG keeps uploads for up to 48 hours. Squoosh works inside your browser. It does tell Google Analytics the file size before and after.",
        sources: [
          "https://tinypng.com/privacy",
          "https://github.com/GoogleChromeLabs/squoosh#privacy",
        ],
        tested: [1],
      },
      {
        id: "choose-the-quality-and-watch-it-change",
        name: "Choose the quality and watch it change",
        values: ["missing", "verified"],
        note: "Squoosh updates the picture as you move the slider. TinyPNG decides for you and has no quality setting.",
        sources: [
          "https://tinypng.com/compress/png",
          "https://github.com/GoogleChromeLabs/squoosh/blob/dev/src/features/encoders/mozJPEG/client/index.tsx",
        ],
        tested: [1],
      },
      {
        id: "shrink-jpeg-photos",
        name: "Shrink JPEG photos",
        values: ["verified", "verified"],
        note: "Both do this with nothing to set.",
        sources: [
          "https://tinypng.com/developers/reference",
          "https://github.com/GoogleChromeLabs/squoosh/blob/dev/src/features/encoders/mozJPEG/client/index.tsx",
        ],
        tested: [0, 1],
      },
      {
        id: "shrink-pngs-and-keep-the-transparent-background",
        name: "Shrink PNGs and keep the transparent background",
        values: ["verified", "verified"],
        note: "TinyPNG reduces the number of colors for you. In Squoosh, turn on Reduce palette to do the same, or leave it off to keep every color.",
        sources: [
          "https://tinypng.com/compress/png",
          "https://github.com/GoogleChromeLabs/squoosh/blob/dev/src/features/encoders/oxiPNG/shared/meta.ts",
        ],
        tested: [0, 1],
      },
      {
        id: "convert-to-webp",
        name: "Convert to WebP",
        values: ["verified", "verified"],
        note: "The free TinyPNG plan includes three conversions a session.",
        sources: [
          "https://tinypng.com/pricing/web",
          "https://github.com/GoogleChromeLabs/squoosh/blob/dev/src/features/encoders/webP/shared/meta.ts",
        ],
        tested: [1],
      },
      {
        id: "convert-to-avif",
        name: "Convert to AVIF",
        values: ["verified", "verified"],
        note: "TinyPNG's free plan shares three conversions a session across all formats.",
        sources: [
          "https://tinypng.com/",
          "https://github.com/GoogleChromeLabs/squoosh/blob/dev/src/features/encoders/avif/shared/meta.ts",
        ],
        tested: [1],
      },
      {
        id: "convert-to-jpeg-xl",
        name: "Convert to JPEG XL",
        values: ["verified", "verified"],
        note: "Squoosh still labels JPEG XL as a beta. Keep a JPEG copy for older browsers.",
        sources: [
          "https://tinypng.com/",
          "https://github.com/GoogleChromeLabs/squoosh/blob/dev/src/features/encoders/jxl/shared/meta.ts",
        ],
      },
      {
        id: "open-iphone-heic-photos",
        name: "Open iPhone HEIC photos",
        values: ["verified", "partial"],
        note: "Squoosh can open HEIC in Safari but not in Chrome, because it relies on the browser. TinyPNG accepts it anywhere and gives you a JPEG.",
        sources: [
          "https://tinypng.com/",
          "https://github.com/GoogleChromeLabs/squoosh/issues/1466",
        ],
      },
      {
        id: "shrink-svg-files",
        name: "Shrink SVG files",
        values: ["verified", "missing"],
        note: "Squoosh turns an SVG into an ordinary picture instead of a smaller SVG.",
        sources: [
          "https://tinypng.com/",
          "https://github.com/GoogleChromeLabs/squoosh/blob/dev/src/client/lazy-app/Compress/index.tsx",
        ],
      },
      {
        id: "make-the-picture-smaller-in-pixels",
        name: "Make the picture smaller in pixels",
        values: ["partial", "verified"],
        note: "Squoosh has a Resize switch beside the picture. TinyPNG offers this through its developer tools.",
        sources: [
          "https://tinypng.com/developers/reference",
          "https://github.com/GoogleChromeLabs/squoosh/blob/dev/src/features/processors/resize/shared/meta.ts",
        ],
        tested: [1],
      },
      {
        id: "remove-a-background",
        name: "Remove a background",
        values: ["verified", "missing"],
        note: "TinyPNG's free plan removes five backgrounds a day.",
        sources: [
          "https://tinypng.com/pricing/web",
          "https://github.com/GoogleChromeLabs/squoosh",
        ],
      },
      {
        id: "pictures-over-5-mb-for-free",
        name: "Pictures over 5 MB for free",
        values: ["partial", "verified"],
        note: "TinyPNG's free website stops at 5 MB. Its developer tools take pictures up to 500 MB, with 500 free pictures a month. Squoosh sets no limit, but two people reported memory errors saving AVIF.",
        sources: [
          "https://tinypng.com/developers/reference",
          "https://github.com/GoogleChromeLabs/squoosh/issues/996",
        ],
        tested: [1],
      },
      {
        id: "works-without-internet",
        name: "Works without internet",
        values: ["missing", "verified"],
        note: "Use Squoosh once while you're connected and it keeps working later.",
        sources: [
          "https://tinypng.com/",
          "https://github.com/GoogleChromeLabs/squoosh/blob/dev/src/sw/index.ts",
        ],
        tested: [1],
      },
      {
        id: "connect-it-to-your-website-or-design-app",
        name: "Connect it to your website or design app",
        values: ["verified", "missing"],
        note: "TinyPNG has a WordPress plug-in, a Figma plug-in and developer tools. Squoosh's makers removed its developer version in 2023.",
        sources: [
          "https://tinypng.com/developers",
          "https://github.com/GoogleChromeLabs/squoosh/commit/13a185def2",
        ],
      },
    ],
  },
  gridIntro:
    "Squoosh covers JPEG, PNG, WebP, AVIF and JPEG XL, plus resizing. **It has no folder mode, no background removal and no plug-in for your website.** TinyPNG has all three, though whole folders need its top plan, at $12.42 a month paid yearly.",
  feedback: [
    {
      name: "TinyPNG",
      love: "People love **big savings with no effort**, and pictures that still look good.",
      miss: "Complaints are about **cookies**, text that turned see-through and the artwork on TinyPNG's homepage.",
      quotes: [
        {
          text: "Thank the great developer in the SaaS cloud for TinyPNG. Art assets for homepage are 1.25MB after compression, and there are a LOT of transparent PNGs of detailed objects.",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/painpropaganda.com/post/3md7gd7foz22h",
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
      love: "People love **comparing one format with another**, and a layout made for shrinking large pictures.",
      miss: "They miss **doing many pictures at once**, and all the settings can be too much.",
      quotes: [
        {
          text: "https://squoosh.app/ has long been my go-to. UI is fantastic for letting me do the thing I most often am looking for, shrinking down large image files.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=45696722",
        },
        {
          text: "https://squoosh.app/editor is a great app to compare how well an image compresses with newer formats like AVIF and WebP, compared to JPG/PNG.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50048229",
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
  questions: [
    [
      "Is Squoosh really free?",
      "Yes. There are no paid plans or accounts, and the code is open source.",
      "Squoosh's license",
      "https://github.com/GoogleChromeLabs/squoosh/blob/dev/LICENSE",
    ],
    [
      "Can Squoosh shrink many pictures at once?",
      "Not by itself. The free Compress multiple images mod in our Store adds it, but only to the copy of Squoosh you run in Agent-Native. It saves JPEGs, so it isn't for logos with a see-through background.",
      "Compress multiple images",
      "https://www.agent-native.com/apps/?tab=mods&mod=squoosh-batch-compression",
    ],
    [
      "Is it safe to upload pictures to TinyPNG?",
      "TinyPNG says it deletes them within 48 hours. **For anything confidential, use a tool that keeps the picture on your computer**, such as Squoosh.",
      "TinyPNG's privacy policy",
      "https://tinypng.com/privacy",
    ],
    [
      "Should I use WebP or AVIF?",
      "WebP is the easy choice because every major browser opens it. AVIF is often smaller, so try it on your largest photos.",
      "TinyPNG's notes on formats",
      "https://tinypng.com/",
    ],
    [
      "Will smaller pictures help me on Google?",
      "They help a page load sooner, and Google says it looks to reward pages that give a good experience. It weighs many things, so don't count on smaller pictures alone to move you up.",
      "Google's guide to page experience",
      "https://developers.google.com/search/docs/appearance/page-experience",
    ],
  ],
  takeaway:
    "**Use Squoosh for the big photo at the top of a page, for pictures you'd rather not upload and for photos over the 5 MB limit on TinyPNG's free website.** Use TinyPNG for the pile of everyday ones, or when a website should shrink its own uploads. Squoosh works well today, but don't count on fixes: its main code last changed in August 2024.",
  method:
    "We tried nine see-through graphics in TinyPNG.\n\nA Gemini model helped sort the user reviews on this page. Its maker, Google, also makes Squoosh.\n\nGoogle is a trademark of Google LLC. This guide isn’t endorsed by or affiliated with Google in any way.",
};
