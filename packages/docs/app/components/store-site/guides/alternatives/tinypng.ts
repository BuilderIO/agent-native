import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const tinypngAlternatives: AlternativesGuide = {
  slug: "tinypng",
  lead: "A slow website often comes down to a few heavy pictures. TinyPNG shrinks them with one drag and nothing to set. Squoosh asks you to look, one picture at a time, and never sends that picture anywhere. **One decides how far to shrink each picture. The other gives you control and keeps your pictures private.**",
  overview:
    "TinyPNG takes up to 20 pictures in one drag, and there’s nothing to set. Squoosh opens one at a time and shows the original beside the smaller copy while you change the settings. **With Squoosh, your picture never leaves your computer. TinyPNG can keep it on its servers for up to 48 hours.**",
  original: {
    intro:
      "A website that shrinks a batch of pictures for you, with nothing to set.",
    slides: [
      {
        src: "/store-preview/guides/tinypng/batch-tinypng.webp",
        alt: "TinyPNG after shrinking 20 pictures by 69 percent, with a list of the results",
        caption:
          "We dropped 20 photos and graphics on TinyPNG together. **They came back 69% smaller**, with one button to download them all.",
        width: 2200,
        height: 1375,
        credit: {
          text: "Birds: NASA/Glenn Benson. Pattern: Connected Interaction Kit, TU Delft",
          href: "https://github.com/id-studiolab/Connected-Interaction-Kit",
          license: "CERN-OHL-S 2.0",
        },
      },
      {
        src: "/store-preview/guides/tinypng/butterfly-tinypng.webp",
        alt: "A butterfly photo in TinyPNG's results, 84 percent smaller at 220 KB",
        caption:
          "TinyPNG made this butterfly photo 84% smaller. **There was nothing to choose.**",
        width: 2200,
        height: 1375,
        credit: {
          text: "Photo: Wilfredo Rodríguez, public domain",
          href: "https://commons.wikimedia.org/wiki/File:Chlosyne_lacinia.jpg",
        },
      },
      {
        src: "/store-preview/guides/tinypng/formats-tinypng.webp",
        alt: "TinyPNG's format choices: AVIF, JXL, WebP, JPEG and PNG",
        caption:
          "Turn on conversion in TinyPNG and **pick one or more of five formats**. JXL is short for JPEG XL.",
        width: 2200,
        height: 1375,
      },
    ],
    review: {
      intro:
        "TinyPNG is a panda, a box and not much else. You drop your pictures on the box, watch the percentages appear and download smaller copies. **There’s no quality setting to puzzle over.**",
      good: [
        "**A whole batch takes one drag.** Drop in up to 20 pictures and download them together. For a page of product photos, that’s most of the job.",
        "**PNGs shrink a lot.** The nine see-through graphics we tried came out 50% to 61% smaller.",
        "**It can work while you don’t.** With the WordPress plug-in, each picture you add to your site is made smaller on its own.",
      ],
      bad: [
        "**Large photos get turned away.** The free page takes up to 5 MB a picture, and plenty of cameras go past that.",
        "**You can’t argue with the result.** It cuts the number of colors to save space. If you don’t like what comes back, there’s no slider to put it right.",
        "**Your pictures leave your computer.** They can stay on its servers for up to 48 hours. That’s fine for a blog photo, and less so for a client’s unreleased product.",
      ],
      quotes: [
        {
          kind: "good",
          text: "Tinypng consistently creates better looking jpg and ping files than the Photoshop’s exporting algorithm- at the same filesize.",
          source: "Hacker News, 2023",
          url: "https://news.ycombinator.com/item?id=36964597",
        },
        {
          kind: "good",
          text: "I usually use a shortcut on my mobile to scale pictures down to 1200x and run it through TinyPNG. This process brings down file sizes from 3-4 MB to 200 kb.",
          source: "Bluesky, 2025",
          url: "https://bsky.app/profile/fischr.org/post/3lsgrpozfm22q",
        },
        {
          kind: "bad",
          text: "ohhhhh, i just realize putting my Quest Dialogue images through TinyPNG hac actually been making the text transparent",
          source: "Bluesky, 2026",
          url: "https://bsky.app/profile/memor-x.bsky.social/post/3muchk27sbk2r",
        },
      ],
      link: ["Visit TinyPNG", "https://tinypng.com/"],
      questions: [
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
      slides: [
        {
          src: "/store-preview/guides/tinypng/butterfly-squoosh.webp",
          alt: "A butterfly photo in Squoosh, split between the original and the smaller copy",
          caption:
            "Squoosh puts the original on the left and the smaller copy on the right. **This butterfly went from 1.36 MB to 122 KB.**",
          width: 2200,
          height: 1375,
          credit: {
            text: "Photo: Wilfredo Rodríguez, public domain",
            href: "https://commons.wikimedia.org/wiki/File:Chlosyne_lacinia.jpg",
          },
        },
        {
          src: "/store-preview/guides/squoosh/resize-squoosh.webp",
          alt: "Squoosh's Resize settings open beside a butterfly photo, with the width set to 1200",
          caption:
            "Squoosh can also make the picture smaller in pixels. **At 1,200 pixels wide, this photo came down to 52 KB.**",
          width: 2200,
          height: 1375,
          credit: {
            text: "Photo: Wilfredo Rodríguez, public domain",
            href: "https://commons.wikimedia.org/wiki/File:Chlosyne_lacinia.jpg",
          },
        },
        {
          src: "/store-preview/guides/tinypng/formats-squoosh.webp",
          alt: "The butterfly photo saved as AVIF in Squoosh, at 61.6 KB",
          caption:
            "Switch to AVIF in Squoosh and **the new size appears in the corner**.",
          width: 2200,
          height: 1375,
          credit: {
            text: "Photo: Wilfredo Rodríguez, public domain",
            href: "https://commons.wikimedia.org/wiki/File:Chlosyne_lacinia.jpg",
          },
        },
      ],
      review: {
        intro:
          "Squoosh fills your browser window with one picture and draws a line down the middle. The original is on the left and the smaller copy is on the right. **Slide the line, change a setting and watch both the picture and the file size move.**",
        good: [
          "**You see the damage before you save.** Zoom in on hair, leaves or a face and lower the quality until it shows. Then go back up a little.",
          "**The savings can be huge.** Our 1.36 MB butterfly photo came down to 122 KB with the settings Squoosh starts on. Made 1,200 pixels wide, it was 52 KB.",
          "**Your picture stays with you.** Nothing is uploaded, and after the first visit it works with the internet off. That makes it safe for photos you can’t share yet.",
        ],
        bad: [
          "**Twenty pictures means twenty rounds.** Open, adjust, save, repeat. A free mod in our Store lets you add several at once, but plain Squoosh doesn’t.",
          "**It can make a file bigger.** Push the quality to 100%, or save a plain white PNG as a JPEG, and the new file can be the larger one. Check the size in the corner.",
          "**It isn’t getting new things.** The main app hasn’t changed in more than two years, though it still works well.",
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
            a: "No. For a photo, leave it on MozJPEG at quality 75, which is where it starts. For a website, make the picture narrower first, because that often saves more than anything else.",
            sources: [
              [
                "Squoosh’s JPEG settings",
                "https://github.com/GoogleChromeLabs/squoosh/blob/dev/src/features/encoders/mozJPEG/shared/meta.ts",
              ],
            ],
          },
          {
            q: "Will my logo keep its see-through background in Squoosh?",
            a: "It depends on the format you save. Squoosh starts on JPEG, which can’t be see-through, so switch to WebP or PNG before you download.",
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
    body: "It depends on your browser. **Safari can open an iPhone's HEIC photos in Squoosh. Chrome can't**, so export a JPEG first or switch browser. JPEG, PNG, WebP and AVIF aren't a problem. An SVG drawing comes out as an ordinary picture, so keep the original.",
    evidence: {
      label: "Why HEIC depends on your browser",
      href: "https://github.com/GoogleChromeLabs/squoosh/issues/1466",
    },
  },
};
