import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const illustratorAlternatives: AlternativesGuide = {
  slug: "illustrator",
  lead: "A logo for a website and a logo a client wants to edit in Illustrator can look identical. Can VectorCraft or SVG-Edit give you the file you need to hand over?",
  overview:
    "Illustrator and VectorCraft’s web version put the drawing tools on the left and the settings on the right. Both let you hide or lock individual layers. **SVG-Edit opens in your browser with a white canvas and a small strip of tools. It needs an SVG copy of an Illustrator drawing.**",
  original: {
    intro:
      "Adobe’s drawing app for logos, packaging and print, with its own editable .ai format.",
    slides: [
      {
        src: "/store-preview/guides/illustrator/denali-map-window-illustrator.webp",
        alt: "National Park Service map of the Denali visitor area open in Adobe Illustrator",
        caption:
          "This is the original park map in Illustrator. **Tools sit on the left and properties on the right.**",
        width: 2200,
        height: 1375,
        credit: {
          text: "Map: U.S. National Park Service (public domain)",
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
          text: "Map: U.S. National Park Service (public domain)",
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
          text: "Map: U.S. National Park Service (public domain)",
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
          text: "Map: U.S. National Park Service (public domain)",
          href: "https://www.nps.gov/subjects/hfc/npmaps.htm",
        },
      },
    ],
    review: {
      intro:
        "In Illustrator you place points, bend the lines between them and stack the shapes into a logo, a label or a map. **You can keep the lettering on one layer while you redraw the shapes underneath.**",
      good: [
        "**Familiar tools are hard to give up.** One person says the shortcuts are burned into their brain, and that they truly enjoy using it.",
        "**You can hand over the original.** If an agency asks for an editable .ai file, you can keep the layers and effects in Illustrator.",
        "**You can check each ink before printing.** Turn off one color in Separations Preview to see which parts of a label use it.",
      ],
      bad: [
        "**It’s easy to forget between projects.** If you open it twice a year, expect to look things up again. The screen may have changed since last time too.",
        "**There’s no version you simply own.** You keep paying for as long as you want to edit in it. If you only need it for an occasional edit, check the plan length before you subscribe.",
      ],
      quotes: [
        {
          kind: "good",
          text: "the shortcuts, the workflows are all burned into my brain. I truly enjoy it.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=50011300",
        },
        {
          kind: "bad",
          text: "The movement to expensive subscription plans sucks for artists.",
          source:
            "Hacker News, 2024, about Illustrator, Photoshop and After Effects",
          url: "https://news.ycombinator.com/item?id=42157859",
        },
      ],
      link: [
        "Visit Adobe Illustrator",
        "https://www.adobe.com/products/illustrator.html",
      ],
      questions: [
        {
          q: "What should I give someone who needs to edit a logo in SVG-Edit?",
          a: "Save an SVG copy and keep your Illustrator original. If the other person needs to correct a name, leave the lettering as editable text.",
          sources: [
            [
              "SVG-Edit’s file tools",
              "https://github.com/SVG-Edit/svgedit/blob/v7.5.0/src/editor/extensions/ext-opensave/ext-opensave.js",
            ],
          ],
        },
        {
          q: "Will an .ai file open in other apps?",
          a: "VectorCraft supports .ai, but some effects and brushes become plain shapes. For SVG-Edit, ask for an SVG copy. Keep the original if you’ll need to change the effects later.",
          sources: [
            [
              "VectorCraft’s format guide",
              "https://github.com/storytold/vectorcraft/blob/main/docs/file-format-parity.md",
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
            "A park map in VectorCraft. **Tools sit on the left and properties on the right**, as they do in Illustrator.",
          width: 2200,
          height: 1375,
          credit: {
            text: "Map: U.S. National Park Service (public domain)",
            href: "https://www.nps.gov/subjects/hfc/npmaps.htm",
          },
        },
        {
          src: "/store-preview/guides/illustrator/layers-vectorcraft.webp",
          alt: "The Denali map in VectorCraft with its list of layers open",
          caption:
            "VectorCraft lists the map's layers by name, **so you can hide the trails or lock the rivers**.",
          width: 2200,
          height: 1375,
          credit: {
            text: "Map: U.S. National Park Service (public domain)",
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
            text: "Map: U.S. National Park Service (public domain)",
            href: "https://www.nps.gov/subjects/hfc/npmaps.htm",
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
            text: "Map: U.S. National Park Service (public domain)",
            href: "https://www.nps.gov/subjects/hfc/npmaps.htm",
          },
        },
        {
          src: "/store-preview/guides/illustrator/text-vectorcraft.webp",
          alt: "A map label selected in VectorCraft with type controls on the right",
          caption:
            "Select a label in VectorCraft to see its font and size on the right.",
          width: 2200,
          height: 1375,
          credit: {
            text: "Map: U.S. National Park Service (public domain)",
            href: "https://www.nps.gov/subjects/hfc/npmaps.htm",
          },
        },
      ],
      review: {
        intro:
          "The drawing tools sit on the left and settings on the right, **just as in Illustrator**. Get installs the web edition 0.25.3. We used the web edition and command-line tool in 0.27.0.",
        good: [
          "**You can work on one part at a time.** Lock the rivers on a map while you redraw a road, or hide the trails to check a label.",
          "**You can check the inks separately.** Show only cyan, for example, to see where it will print.",
          "**It has the tools you’d miss first.** Its makers list Pathfinder, gradient mesh, image tracing and several artboards in one file. The browser version means you can look around before you install anything.",
        ],
        bad: [
          "**Going back to Illustrator is the weak spot.** VectorCraft can save .ai, but its makers don’t call that reliable yet. Keep Illustrator if your client needs to adjust layers and effects.",
          "**It isn’t finished, and its makers say so.** They call it an alpha, about two-thirds ready for real work. People have reported crashes on its public bug list.",
          "**Drawing tablets are hit and miss.** Its public bug list has reports of pens that don’t click or don’t change the width of a line.",
        ],
        quotes: [
          {
            kind: "good",
            text: "I spent over a decade looking for an Illustrator alternative. Muscle memory and specific workflows won out. VectorCraft is extremely close.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50570957",
          },
          {
            kind: "bad",
            text: "Handling of variable fonts just sucks. There are currently no slider controls.",
            source: "Signs101, 2026",
            url: "https://www.signs101.com/threads/vectorcraft-is-anyone-using-it.184260/#post-1702201",
          },
          {
            kind: "good",
            text: "It's very hard to imagine using Inkscape ever again since I tried VectorCraft.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50571295",
          },
        ],
        questions: [
          {
            q: "Can VectorCraft turn a picture of my logo into a clean drawing?",
            a: "Yes, if the picture is sharp and simple. The tool is called Image Trace, as in Illustrator. The makers say there are a few gaps left in how it traces lines. One person reported a freeze in December, and the makers say they’ve fixed it, so save your work first.",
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
            text: "Icon: U.S. National Park Service (public domain)",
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
            text: "Icon: U.S. National Park Service (public domain)",
            href: "https://github.com/nationalparkservice/symbol-library",
          },
        },
        {
          src: "/store-preview/guides/illustrator/denali-map-window-svgedit.webp",
          alt: "The Denali map open in SVG-Edit in a browser",
          caption:
            "A park map in SVG-Edit. **The tools are down the left and the colors run along the bottom.**",
          width: 2200,
          height: 1375,
          credit: {
            text: "Map: U.S. National Park Service (public domain)",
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
            text: "Map: U.S. National Park Service (public domain)",
            href: "https://www.nps.gov/subjects/hfc/npmaps.htm",
          },
        },
        {
          src: "/store-preview/guides/illustrator/layers-svgedit.webp",
          alt: "The Denali map in SVG-Edit with the Layers panel open",
          caption:
            "SVG-Edit's Layers panel **opens on the right, beside your drawing**.",
          width: 2200,
          height: 1375,
          credit: {
            text: "Map: U.S. National Park Service (public domain)",
            href: "https://www.nps.gov/subjects/hfc/npmaps.htm",
          },
        },
      ],
      review: {
        intro:
          "SVG-Edit is a small drawing page in your browser, with a strip of tools down the side and a white canvas in the middle. **You open it, fix one thing and close the tab.**",
        good: [
          "**No account or installation needed.** Open the file, click the shape, pick a new color and save.",
          "**You can type the exact answer.** Open the code behind the drawing and change a width or a color by hand. That’s handy when a website needs one precise shade.",
          "**You can fix a typo in place.** Double-click a text label to edit it. If a whole group is selected, choose Ungroup first.",
        ],
        bad: [
          "**It won’t open an .ai file.** Somebody has to save the drawing as SVG first, so it can’t rescue old Illustrator work alone.",
          "**You have to build complex shapes by hand.** There’s no tool to cut one shape out of another or trace a picture.",
          "**It may not be looked after for long.** The current maintainer plans to stop and is asking for someone to take over. Check who maintains it before you build it into a website.",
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
            q: "Where do I change the size and color of a label in SVG-Edit?",
            a: "Select the text and use the size control at the top. Pick a color along the bottom. If you select several labels together, choose Ungroup first.",
            sources: [
              [
                "SVG-Edit’s text tools",
                "https://github.com/SVG-Edit/svgedit/blob/v7.5.0/src/editor/locale/lang.en.js",
              ],
            ],
          },
          {
            q: "Can SVG-Edit make a PDF for a printer?",
            a: "Ask what the printer needs. SVG-Edit’s PDF holds a flat picture of your drawing, so edges can go soft when it’s enlarged. Send the SVG, or make the PDF in VectorCraft or Illustrator.",
            sources: [
              [
                "SVG-Edit’s PDF code",
                "https://github.com/SVG-Edit/svgedit/blob/v7.5.0/packages/svgcanvas/core/svg-exec.js",
              ],
            ],
          },
          {
            q: "Is SVG-Edit good enough to design a logo?",
            a: "For simple shapes, yes. If you need to cut one shape out of another, SVG-Edit lacks that tool. It’s better for fixing a logo you already have. VectorCraft is free too and has the tools.",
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
    heading: "What if your client needs an editable .ai file?",
    body: "VectorCraft supports .ai files, but its makers warn that layers and live effects can change when you save in that format. **If a client needs to edit the original in Illustrator, keep working in Illustrator.** Agree on a PDF or SVG first if you’re switching.",
    evidence: {
      label: "What VectorCraft reads and writes",
      href: "https://github.com/storytold/vectorcraft/blob/main/docs/file-format-parity.md",
    },
  },
};
