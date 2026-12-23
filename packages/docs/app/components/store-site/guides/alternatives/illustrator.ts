import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const illustratorAlternatives: AlternativesGuide = {
  slug: "illustrator",
  lead: "All three of these apps can fix a simple logo. The trouble starts when a client sends an Illustrator file, or a printer asks for one. VectorCraft gets surprisingly close to Illustrator for everyday drawing. SVG-Edit is all you need to fix a small icon. **Choose by the files you have to hand over, and the rest is easy.**",
  overview:
    "Illustrator and VectorCraft’s web version put the drawing tools on the left and the settings on the right. Both let you hide or lock individual layers. **SVG-Edit opens in your browser with a white canvas and a small strip of tools. It needs an SVG copy of an Illustrator drawing.**",
  original: {
    intro:
      "The standard for professional logos, packaging and print, and the file format everyone else asks for.",
    slides: [
      {
        src: "/store-preview/guides/illustrator/denali-map-window-illustrator.webp",
        alt: "National Park Service map of the Denali visitor area open in Adobe Illustrator",
        caption:
          "This is the original park map in Illustrator. **Tools sit on the left and properties on the right.**",
        width: 2200,
        height: 1375,
        credit: {
          text: "Map: U.S. National Park Service",
          href: "https://www.nps.gov/subjects/hfc/npmaps.htm",
        },
      },
      {
        src: "/store-preview/guides/illustrator/layers-illustrator.webp",
        alt: "The Denali map in Illustrator with its list of 24 layers open",
        caption:
          "Illustrator lists the map's 24 layers by name, **so you can hide the trails or lock the rivers**.",
        width: 2200,
        height: 1375,
        credit: {
          text: "Map: U.S. National Park Service",
          href: "https://www.nps.gov/subjects/hfc/npmaps.htm",
        },
      },
      {
        src: "/store-preview/guides/illustrator/curves-illustrator.webp",
        alt: "A river selected in Illustrator with hundreds of points along its banks",
        caption:
          "Click the river in Illustrator and **every point along its banks is there to move**.",
        width: 2200,
        height: 1375,
        credit: {
          text: "Map: U.S. National Park Service",
          href: "https://www.nps.gov/subjects/hfc/npmaps.htm",
        },
      },
      {
        src: "/store-preview/guides/illustrator/inks-illustrator.webp",
        alt: "Illustrator's Separations Preview beside the Denali map",
        caption:
          "Illustrator's Separations Preview lists each ink. **Turn one off to check what the others will print.**",
        width: 2200,
        height: 1375,
        credit: {
          text: "Map: U.S. National Park Service",
          href: "https://www.nps.gov/subjects/hfc/npmaps.htm",
        },
      },
    ],
    review: {
      intro:
        "Illustrator is a drawing table with a drawer for everything. You place points, bend the lines between them and stack the shapes into a logo, a label or a map. **There’s a tool for almost any job, and most people learn only the ones they need.**",
      good: [
        "**It’s the one people measure the others against.** One game maker tried other drawing apps and calls it hard to beat. Someone who has used it since the 1990s says they truly enjoy it.",
        "**Nobody will question your file.** Printers and agencies expect .ai, so you can hand over the original and let them get on with it.",
        "**It gets on with the rest of Adobe.** Draw a shape here and animate it in After Effects, or drop it into an InDesign page. If you use two or three of those apps, that’s hard to give up.",
      ],
      bad: [
        "**Don’t count on it to save for you.** One person lost 52 minutes of work, though the app was supposed to save every five minutes. Save often, and keep more than one copy.",
        "**It’s easy to forget between projects.** If you open it twice a year, expect to look things up again. The screen may have changed since last time too.",
        "**There’s no version you simply own.** You keep paying for as long as you want to edit in it. One occasional user pays the same as someone who’s in it all day.",
      ],
      quotes: [
        {
          kind: "good",
          text: "I tried other vector software but this one is hard to beat.",
          source: "Bluesky, 2025",
          url: "https://bsky.app/profile/smallisbeautiful.bsky.social/post/3lyj2c3le5c2i",
        },
        {
          kind: "good",
          text: "the shortcuts, the workflows are all burned into my brain. I truly enjoy it.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=50011300",
        },
        {
          kind: "bad",
          text: "Just lost 52 minutes of work in Adobe Illustrator.",
          source: "Bluesky, 2025",
          url: "https://bsky.app/profile/razlo.bsky.social/post/3lyyrgf5az224",
        },
        {
          kind: "bad",
          text: "As a casual user, I used to be able to use their tools fairly proficiently, but now I find them virtually unusable.",
          source: "Hacker News, 2025, about Photoshop and Illustrator",
          url: "https://news.ycombinator.com/item?id=43928237",
        },
      ],
      link: [
        "Visit Adobe Illustrator",
        "https://www.adobe.com/products/illustrator.html",
      ],
      questions: [
        {
          q: "Is there a free version of Illustrator?",
          a: "No. There’s a seven-day free trial of the full app. Put the end date in your calendar before you start it.",
          sources: [
            [
              "Illustrator’s plans",
              "https://www.adobe.com/products/illustrator/plans.html",
            ],
          ],
        },
        {
          q: "Does it cost anything to cancel Illustrator early?",
          a: "It depends which plan you picked. A yearly plan that you pay monthly has a fee after the first 14 days: half of what’s left on the year. Check which plan you’re on before you cancel.",
          sources: [
            [
              "Adobe on cancelling",
              "https://helpx.adobe.com/account/individual/terms-policies-and-regulations/adobe-subscription-terms.html",
            ],
          ],
        },
        {
          q: "Will an .ai file open in other apps?",
          a: "It depends how it was saved. Adobe says the file needs its PDF-compatible option switched on, and even then another app may not be able to edit all of it. VectorCraft did open two of our maps that were saved without it. If you’re about to leave Illustrator, save SVG and PDF copies of your work first.",
          sources: [
            [
              "Adobe on .ai files",
              "https://www.adobe.com/creativecloud/file-types/image/vector/ai-file.html",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    vectorcraft: {
      intro:
        "A free drawing app for Mac, Windows, Linux and the browser that puts Illustrator's tools where you expect them.",
      slides: [
        {
          src: "/store-preview/guides/illustrator/denali-map-window-vectorcraft.webp",
          alt: "National Park Service map of the Denali visitor area open in VectorCraft",
          caption:
            "VectorCraft opened this park map straight from its .ai file. **Tools sit on the left and properties on the right**, as they do in Illustrator.",
          width: 2200,
          height: 1375,
          credit: {
            text: "Map: U.S. National Park Service",
            href: "https://www.nps.gov/subjects/hfc/npmaps.htm",
          },
        },
        {
          src: "/store-preview/guides/illustrator/layers-vectorcraft.webp",
          alt: "The Denali map in VectorCraft with its list of layers open",
          caption:
            "All 24 of the map's named layers arrived in VectorCraft, **so you can hide the trails or lock the rivers**.",
          width: 2200,
          height: 1375,
          credit: {
            text: "Map: U.S. National Park Service",
            href: "https://www.nps.gov/subjects/hfc/npmaps.htm",
          },
        },
        {
          src: "/store-preview/guides/illustrator/curves-vectorcraft.webp",
          alt: "A river selected in VectorCraft, with the points along its curve showing",
          caption:
            "Click a river in VectorCraft and **every point on its curve is there to move**.",
          width: 2200,
          height: 1375,
          credit: {
            text: "Map: U.S. National Park Service",
            href: "https://www.nps.gov/subjects/hfc/npmaps.htm",
          },
        },
        {
          src: "/store-preview/guides/illustrator/trace-vectorcraft.webp",
          alt: "A photo of a snowy egret redrawn in VectorCraft as flat shapes in 16 colors",
          caption:
            "VectorCraft's Image Trace turned a photo of an egret into **flat shapes you can recolor or cut out**.",
          width: 2200,
          height: 1375,
          credit: {
            text: "Photo: NASA/Kennedy Space Center",
          },
        },
        {
          src: "/store-preview/guides/illustrator/inks-vectorcraft.webp",
          alt: "VectorCraft showing only the cyan ink of the Denali map, in shades of gray",
          caption:
            "Before you print, VectorCraft can **show one ink at a time**. This is only the map's cyan.",
          width: 2200,
          height: 1375,
          credit: {
            text: "Map: U.S. National Park Service",
            href: "https://www.nps.gov/subjects/hfc/npmaps.htm",
          },
        },
        {
          src: "/store-preview/guides/illustrator/zion-map-vectorcraft.webp",
          alt: "Shaded relief map of Zion National Park open in VectorCraft",
          caption:
            "VectorCraft kept the shaded mountains in this Zion map along with its roads and labels.",
          width: 2200,
          height: 1375,
          credit: {
            text: "Map: U.S. National Park Service",
            href: "https://www.nps.gov/subjects/hfc/npmaps.htm",
          },
        },
      ],
      review: {
        intro:
          "Open VectorCraft and you could mistake it for Illustrator, with the same column of tools on the left and settings on the right. **Your habits come with you**, down to many of the shortcuts. It’s also only months old, so save as you go.",
        good: [
          "**It opens real Illustrator files.** We gave its command-line tool nine park maps saved as .ai, and all nine opened. On one, about 1% of the picture looked different.",
          "**What comes in can still be changed.** That map kept its 24 named layers, and its labels were still text. Install the original font before you retype one.",
          "**It has the tools you’d miss first.** Its makers list Pathfinder, gradient mesh, image tracing and several artboards in one file. The browser version means you can look around before you install anything.",
        ],
        bad: [
          "**Going back to Illustrator is the weak spot.** VectorCraft can save .ai, but its makers don’t call that reliable yet. Files change a little on the way in too. On our map, one label ran into a road sign.",
          "**It isn’t finished, and its makers say so.** They call it an alpha, about two-thirds ready for real work. People have reported crashes on its public bug list.",
          "**Drawing tablets are hit and miss.** Its public bug list has reports of pens that don’t click or don’t change the width of a line. On October 26, one person said VectorCraft finally recognized pen pressure with their Wacom stylus.",
        ],
        quotes: [
          {
            kind: "good",
            text: "I spent over a decade looking for an Illustrator alternative. Muscle memory and specific workflows won out. VectorCraft is extremely close.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50570957",
          },
          {
            kind: "good",
            text: "managed to make my game's multiplayer badges. No crashes, no jankiness.",
            source: "Bluesky, 2026",
            url: "https://bsky.app/profile/warpcoregames.bsky.social/post/3n2uxhmuewk2a",
          },
          {
            kind: "good",
            text: "It's very hard to imagine using Inkscape ever again since I tried VectorCraft.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50571295",
          },
          {
            kind: "bad",
            text: "Even tried that VectorCraft thing (not great).",
            source: "Bluesky, 2026",
            url: "https://bsky.app/profile/brainclouds.net/post/3n2cb3lguss2e",
          },
        ],
        questions: [
          {
            q: "Can VectorCraft turn a picture of my logo into a clean drawing?",
            a: "Yes, if the picture is sharp and simple. We ran Image Trace on a photo of a bird and it came back as flat shapes in 16 colors, though it lost fine detail such as the dark beak. The makers say there are a few gaps left in how it traces lines. One person reported a freeze in December, and the makers say they’ve fixed it, so save your work first.",
            sources: [
              [
                "VectorCraft compared with Illustrator",
                "https://github.com/storytold/vectorcraft/blob/main/docs/target-app-parity.md",
              ],
              [
                "The Image Trace report",
                "https://github.com/storytold/vectorcraft/issues/11147",
              ],
            ],
          },
          {
            q: "Can VectorCraft open Affinity files?",
            a: "Yes, according to its makers. It reads Affinity Designer and Publisher files with their layers and text. It can’t save them, so the trip is one way.",
            sources: [
              [
                "VectorCraft’s current status",
                "https://github.com/storytold/vectorcraft#status",
              ],
            ],
          },
          {
            q: "Can I use VectorCraft without installing it?",
            a: "Yes. It has a browser version, and that’s where we took our pictures. For everyday work there are apps for Mac, Windows and Linux.",
            sources: [
              [
                "VectorCraft’s project page",
                "https://github.com/storytold/vectorcraft#readme",
              ],
            ],
          },
        ],
      },
    },
    svgedit: {
      intro:
        "A small, free drawing editor that opens in your browser and does one thing: change SVG files.",
      slides: [
        {
          src: "/store-preview/guides/illustrator/icon-svgedit.webp",
          alt: "A campground icon in SVG-Edit with its three tents in different greens",
          caption:
            "Recoloring an icon in SVG-Edit takes two clicks: **the part, then a color along the bottom**.",
          width: 2200,
          height: 1375,
          credit: {
            text: "Icon: U.S. National Park Service",
            href: "https://github.com/nationalparkservice/symbol-library",
          },
        },
        {
          src: "/store-preview/guides/illustrator/code-svgedit.webp",
          alt: "The code of the campground icon open in SVG-Edit",
          caption:
            "SVG-Edit shows the code behind the icon too, **so you can type an exact color**.",
          width: 2200,
          height: 1375,
          credit: {
            text: "Icon: U.S. National Park Service",
            href: "https://github.com/nationalparkservice/symbol-library",
          },
        },
        {
          src: "/store-preview/guides/illustrator/denali-map-window-svgedit.webp",
          alt: "The Denali map open in SVG-Edit in a browser",
          caption:
            "SVG-Edit can't open the .ai file, so this is **an SVG copy that VectorCraft made**. One label already ran into its road sign there.",
          width: 2200,
          height: 1375,
          credit: {
            text: "Map: U.S. National Park Service",
            href: "https://www.nps.gov/subjects/hfc/npmaps.htm",
          },
        },
        {
          src: "/store-preview/guides/illustrator/text-svgedit.webp",
          alt: "The Denali Visitor Center label selected in SVG-Edit",
          caption:
            "Ungroup the labels in SVG-Edit and you can click one. **Its size is along the top** and its color along the bottom.",
          width: 2200,
          height: 1375,
          credit: {
            text: "Map: U.S. National Park Service",
            href: "https://www.nps.gov/subjects/hfc/npmaps.htm",
          },
        },
        {
          src: "/store-preview/guides/illustrator/layers-svgedit.webp",
          alt: "The Denali map in SVG-Edit with the Layers panel open",
          caption:
            "SVG-Edit's Layers panel opens on the right. **The map's 24 layers show up as one**, because SVG-Edit only recognizes its own kind of layer.",
          width: 2200,
          height: 1375,
          credit: {
            text: "Map: U.S. National Park Service",
            href: "https://www.nps.gov/subjects/hfc/npmaps.htm",
          },
        },
      ],
      review: {
        intro:
          "SVG-Edit is a small drawing page in your browser, with a strip of tools down the side and a white canvas in the middle. It looks a bit like software from fifteen years ago. **You open it, fix one thing and close the tab.**",
        good: [
          "**You can be done in a couple of minutes.** There’s nothing to install and no account. Open the file, click the shape, pick a new color and save.",
          "**You can type the exact answer.** Open the code behind the drawing and change a width or a color by hand. That’s handy when a website needs one precise shade.",
          "**Illustrator can open what you save.** SVG is a format both understand, so a quick fix here doesn’t cut you off from anyone.",
        ],
        bad: [
          "**It won’t open an .ai file.** Somebody has to save the drawing as SVG first, so it can’t rescue old Illustrator work alone.",
          "**A detailed drawing can lose its order.** We saved our park map from VectorCraft as SVG, and its 24 layers arrived here as one. The lettering changed to another font too.",
          "**It may not be looked after for long.** The current maintainer plans to stop and is asking for someone to take over. It still works, but don’t expect much new.",
        ],
        quotes: [
          {
            kind: "good",
            text: "It is an older project but it works quite well for me when I need to draw some SVG (not very often).",
            source: "Hacker News, 2015",
            url: "https://news.ycombinator.com/item?id=10456913",
          },
          {
            kind: "good",
            text: "Very handy online tool for vector drawing.",
            source: "Hacker News, 2013",
            url: "https://news.ycombinator.com/item?id=5177659",
          },
          {
            kind: "bad",
            text: "it's missing important features to subtract, add, intersect, etc. shapes",
            source: "Hacker News, 2010",
            url: "https://news.ycombinator.com/item?id=1635710",
          },
          {
            kind: "bad",
            text: "the SVG Edit interface isn’t real user friendly.",
            source: "LightBurn Software Forum, 2023",
            url: "https://forum.lightburnsoftware.com/t/universal-laser-systems-support/112229/16",
          },
        ],
        questions: [
          {
            q: "Will my text look the same in SVG-Edit?",
            a: "It depends on the font. If it isn’t there, you’ll see another one, which is what happened to our map. For a logo, turn the letters into outlines in Illustrator before you save the SVG. You won’t be able to retype them, so keep a copy with live text.",
            sources: [
              [
                "Adobe on outlining text",
                "https://helpx.adobe.com/illustrator/desktop/design-with-text/edit-format-text/convert-type-to-outlines-and-set-anti-aliasing.html",
              ],
            ],
          },
          {
            q: "Can SVG-Edit make a PDF for a printer?",
            a: "No, not one a printer will want. Its PDF holds a flat picture of your drawing, so edges can go soft when it’s enlarged. Send the SVG, or make the PDF in VectorCraft or Illustrator.",
            sources: [
              [
                "SVG-Edit’s PDF code",
                "https://github.com/SVG-Edit/svgedit/blob/v7.5.0/packages/svgcanvas/core/svg-exec.js",
              ],
            ],
          },
          {
            q: "Is SVG-Edit good enough to design a logo?",
            a: "No, not from scratch. You can’t cut one shape out of another, and most logos need that sooner or later. It’s better for fixing a logo you already have. VectorCraft is free too and has the tools.",
            sources: [
              [
                "SVG-Edit’s list of tools",
                "https://github.com/SVG-Edit/svgedit/blob/v7.5.0/src/editor/locale/lang.en.js",
              ],
              [
                "VectorCraft’s project page",
                "https://github.com/storytold/vectorcraft#readme",
              ],
            ],
          },
        ],
      },
    },
  },
  compatibility: {
    heading: "Will your Illustrator files open in VectorCraft?",
    body: "Usually. On this Denali map, **about 1% of the picture differed from the Park Service's own PDF**, mostly lettering that moved slightly. On other maps, some pale-edged labels faded and one lost its mountain shading. Install the original fonts first, then compare the result with a PDF.",
    evidence: {
      label: "What VectorCraft reads and writes",
      href: "https://github.com/storytold/vectorcraft/blob/main/docs/file-format-parity.md",
    },
  },
};
