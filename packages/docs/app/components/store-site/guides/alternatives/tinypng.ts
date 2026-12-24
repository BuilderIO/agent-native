import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const tinypngAlternatives: AlternativesGuide = {
  slug: "tinypng",
  lead: "TinyPNG shrinks a whole batch of pictures in one go. **Squoosh lets you see what you’re giving up for a smaller file**, one picture at a time, without uploading it.",
  overview:
    "TinyPNG chooses the settings for you. **Squoosh lets you adjust the quality** and compare your original with the smaller copy.",
  original: {
    intro:
      "A website that shrinks a batch of pictures for you, with nothing to set.",
    review: {
      intro:
        "TinyPNG compresses a batch of pictures for you. **There’s no quality setting to adjust.**",
      good: [
        "**A whole batch takes one drag.** TinyPNG’s free website takes up to 20 pictures at once. Download them together when they’re done.",
        "**Keep a logo’s background transparent.** TinyPNG reduces the number of colors in a PNG. Check the edges of your logo before you publish.",
        "**Shrink pictures as you publish.** TinyPNG’s WordPress plug-in can compress each new picture as you add it to your site.",
      ],
      bad: [
        "**The free website stops at 5 MB per picture.** A larger photo needs another tool or a paid plan.",
        "**There’s no quality slider.** If a color or an edge looks wrong, you can’t ask TinyPNG to compress the picture a little less.",
        "**Your pictures leave your computer.** TinyPNG says it can keep uploads for up to 48 hours. Check with your client before uploading an unreleased design.",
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
    squoosh: {
      intro:
        "A free web app that shrinks one picture on your own computer while you compare before and after.",
      review: {
        intro:
          "Squoosh lets you **compare two versions of a picture** before you save. Try a lower quality setting and look closely at fine details.",
        good: [
          "**You see the damage before you save.** Zoom in on hair, leaves or a face and lower the quality until it shows. Then go back up a little.",
          "**Resize a photo for the page.** If the original is wider than you need, enter the width in pixels and check the new file size before you download.",
          "**Your picture stays with you.** Squoosh works in your browser, even offline once it’s loaded. Its privacy notes say it reports file sizes to Google Analytics.",
        ],
        bad: [
          "**Twenty pictures means twenty rounds.** The free Compress multiple images mod adds batch processing to Squoosh in Agent-Native, but it saves only JPEGs.",
          "**Check the file size before you save.** A high quality setting can leave you with a bigger file than the original.",
          "**Logos need an extra step.** JPEG can’t keep a transparent background. Choose WebP or OxiPNG instead.",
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
  compatibility: {
    heading: "Can Squoosh open iPhone photos and other formats?",
    body: "Squoosh relies on your browser to read HEIC photos. **If a photo won’t open, export a JPEG copy first.** For an SVG logo, keep the original drawing. Squoosh saves a picture made of pixels, so you can’t enlarge it indefinitely without losing sharpness.",
    evidence: {
      label: "Why HEIC depends on your browser",
      href: "https://github.com/GoogleChromeLabs/squoosh/issues/1466",
    },
  },
};
