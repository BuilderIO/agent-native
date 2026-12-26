import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const illustratorAlternatives: AlternativesGuide = {
  slug: "illustrator",
  credits: [
    {
      text: "VectorCraft Pathfinder picture: VectorCraft 0.25.3, our own logo with Pathfinder open.",
    },
    {
      text: "SVG-Edit picture: Shapes are recolored from the palette along the bottom of SVG-Edit 7.5.0.",
    },
  ],
  lead: "VectorCraft and SVG-Edit can each fix a simple logo. But what happens when a client sends you an Illustrator file, or a printer asks for one? **VectorCraft** has the tools for everyday drawing, and its makers say it opens .ai files. **SVG-Edit** is a small editor for changing an existing SVG. **Inkscape** is a free vector editor built around SVG.",
  overview:
    "Illustrator and VectorCraft’s web version share the same layout, and both let you hide or lock individual layers. **SVG-Edit opens in your browser. It needs an SVG copy of an Illustrator drawing.**",
  original: {
    intro:
      "The standard for professional logos, packaging and print, with native support for .ai files.",
    slides: [],
    review: {
      intro: "",
      good: [
        "**Familiar tools are hard to give up.** One person says the shortcuts are burned into their brain, and that they truly enjoy using it.",
        "**You can hand over the original.** If a printer or agency asks for an .ai file, Illustrator saves one directly.",
        "**It gets on with the rest of Adobe.** Draw a shape here and animate it in After Effects, or drop it into an InDesign page. If you use two or three of those apps, that’s hard to give up.",
      ],
      bad: [
        "**It’s easy to forget between projects.** If you open it twice a year, expect to look things up again. The screen may have changed since last time too.",
        "**There’s no version you simply own.** You keep paying for as long as you want to edit in it. One occasional user pays the same as someone who’s in it all day.",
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
          a: "It depends how it was saved. Adobe recommends keeping a PDF copy inside the .ai file, and even then another app may not be able to edit all of it. If you’re about to leave Illustrator, save SVG and PDF copies of your work first.",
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
          src: "/store-preview/guides/illustrator/vectorcraft-logo.webp",
          width: 1440,
          height: 900,
          alt: "VectorCraft 0.25.3 with a geometric mountain-and-sun logo selected and the Pathfinder panel open beside the artboard",
        },
      ],
      review: {
        intro:
          "**Your habits come with you**, down to many of the shortcuts. VectorCraft is only months old, so save as you go.",
        good: [
          "**VectorCraft’s makers list .ai support.** You can try opening the original before asking for an SVG copy.",
          "**It has the tools you’d miss first.** Its makers list Pathfinder, gradient mesh, image tracing and several artboards in one file. The browser version means you can look around before you install anything.",
        ],
        bad: [
          "**Going back to Illustrator is the weak spot.** VectorCraft can save .ai, but its makers don’t call that reliable yet.",
          "**It isn’t finished, and its makers say so.** They call it an alpha, about 70% ready for real work. People have reported crashes on its public bug list.",
          "**Drawing tablets are hit and miss.** Its public bug list has reports of pens that don’t click or don’t change the width of a line.",
        ],
        clip: {
          src: "/store-preview/guides/illustrator/vectorcraft-sail-clip.mp4?v=a49047375f",
          poster:
            "/store-preview/guides/illustrator/vectorcraft-sail-clip.webp?v=21e6a5cb61",
          width: 1280,
          height: 800,
          alt: "VectorCraft with a flat, colorful poster of a sailboat in front of a pale sun. The pointer drags one point of the green sail to the right, the sail fills out over the sun, and then it goes back to its first shape.",
        },
        quotes: [
          {
            kind: "good",
            text: "I spent over a decade looking for an Illustrator alternative. Muscle memory and specific workflows won out. VectorCraft is extremely close.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50570957",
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
            a: "Try Image Trace on a sharp, simple picture at the makers’ recommended 1,500 pixels wide or less. The butterfly example below shows what a larger photo can look like.",
            sources: [
              [
                "VectorCraft compared with Illustrator",
                "https://github.com/storytold/vectorcraft/blob/main/docs/target-app-parity.md",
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
            a: "Yes. It has a browser version. For everyday work there are apps for Mac, Windows and Linux.",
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
          src: "/store-preview/apps/svgedit.webp",
          alt: "A poster of a sailboat at sunset in SVG-Edit",
          width: 2560,
          height: 1600,
          credit: {
            text: "Our Tidal poster in SVG-Edit. Screenshot and artwork by Agent-Native.",
          },
        },
        {
          src: "/store-preview/guides/illustrator/campground-selection-svgedit.webp?v=1f28f24529",
          alt: "The green front tent of a campground icon selected in SVG-Edit 7.5.0, with the color palette along the bottom",
          caption:
            "Shapes are recolored from the palette along the bottom of SVG-Edit 7.5.0.",
          width: 2048,
          height: 1280,
          credit: {
            text: "Icon: U.S. National Park Service, public domain",
            href: "https://github.com/nationalparkservice/symbol-library",
          },
        },
      ],
      review: {
        intro: "",
        good: [
          "**You can be done in a couple of minutes.** There’s nothing to install and no account. Open the file, change a color, save, and close the tab.",
          "**You can type the exact answer.** Open the code behind the drawing and change a width or a color by hand. That’s handy when a website needs one precise shade.",
          "**Illustrator can open SVG files.** Both apps support the format, so you can take a simple edit back to Illustrator.",
          "**The free Select matching paint mod adds a menu command** that selects visible, unlocked shapes with the same fill or outline color.",
        ],
        bad: [
          "**It won’t open an .ai file.** Somebody has to save the drawing as SVG first, so it can’t rescue old Illustrator work alone.",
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
            a: "It depends on the font. If it isn’t there, you’ll see another one. For a logo, turn the letters into outlines in Illustrator before you save the SVG. You won’t be able to retype them, so keep a copy with live text.",
            sources: [
              [
                "Adobe on outlining text",
                "https://helpx.adobe.com/illustrator/desktop/design-with-text/edit-format-text/convert-type-to-outlines-and-set-anti-aliasing.html",
              ],
            ],
          },
          {
            q: "Can SVG-Edit make a PDF for a printer?",
            a: "SVG-Edit puts a flat picture of your drawing inside the PDF, so edges can go soft when it’s enlarged. Ask your printer whether that works, or make the PDF in VectorCraft or Illustrator.",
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
    inkscape: {
      intro:
        "Inkscape is a free vector drawing program for Windows, Mac and Linux that uses SVG as its native format.",
      review: {
        intro:
          "**Inkscape is the long-established free choice for drawing logos, icons and diagrams as vectors.** We tried Inkscape 1.4.3 on Linux. The Mac and Windows versions weren’t tried.",
        good: [
          "**Shapes can be combined and cut.** In our test, union and difference each gave one editable path, and dragging a curve point reshaped both sides of the curve.",
          "**Several pages live in one file.** Inkscape calls them pages, and both test pages survived saving and reopening, with one page exported on its own.",
          "**A picture can be traced into shapes.** In our test, tracing a flat picture gave separate shapes that could be recolored one at a time.",
        ],
        bad: [
          "**It doesn’t save .ai files.** Its Open window lists Adobe Illustrator files, but we had no real .ai file to try, so keep your original and exchange SVG or PDF.",
          "**There is no share link for comments.** We found no share or comment command in the menus, so send a PDF for review.",
          "**Shared text styles take some CSS.** We gave two headings the same CSS class and changed both sizes at once. We found no named styles in the text panel.",
        ],
        quotes: [
          {
            kind: "bad",
            text: "It's very hard to imagine using Inkscape ever again since I tried VectorCraft.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50571295",
          },
        ],
        questions: [
          {
            q: "What should I hand over from Inkscape?",
            a: "**An SVG, or a PDF if the receiver needs one.** SVG is Inkscape’s native format, so shapes and text stay editable there. In our test, the PDF kept live shapes and text instead of flattening to a picture. Keep your .ai original beside any copy you move.",
            sources: [
              [
                "Inkscape’s project README",
                "https://github.com/inkscape/inkscape/blob/master/README.md",
              ],
            ],
          },
        ],
      },
    },
  },
  outside: [
    {
      id: "inkscape",
      name: "Inkscape",
      icon: "vector-editor.svg",
      href: "https://inkscape.org/",
      action: "Visit Inkscape",
      ungraded: true,
    },
  ],
  compatibility: {
    heading: "Will your Illustrator files open?",
    table: {
      takeaway: "Keep the .ai original beside any copy you move.",
      columns: [
        ".ai files in",
        "Editable .ai back out",
        "SVG there and back",
        "What to expect",
      ],
      rows: [
        {
          app: "VectorCraft",
          cells: [
            { status: "partial", text: "Opens .ai (makers)" },
            { status: "partial", text: "Saves .ai, but not reliably" },
            { status: "partial", text: "11 of 20 drawings passed" },
            "Some brushes and effects become plain shapes. In the SVG test, eight drawings failed and one was inconclusive.",
          ],
        },
        {
          app: "SVG-Edit",
          cells: [
            { status: "missing", text: "Cannot open .ai" },
            { status: "missing", text: "No .ai export" },
            { status: "partial", text: "13 of 20 drawings passed" },
            "Needs an SVG copy first. Its PDF holds a flat picture, so edges can go soft when enlarged.",
          ],
        },
        {
          app: "Inkscape",
          cells: [
            { status: "unknown", text: "Listed for opening, not tried" },
            { status: "missing", text: "No .ai in Save As list" },
            {
              status: "partial",
              text: "SVG reopened edited; Illustrator return not tested",
            },
            "Keep the .ai original beside any copy you move. Exchange SVG or PDF.",
          ],
        },
      ],
      caption:
        "For the SVG counts, we edited 20 published drawings exported from Illustrator and reopened them there. What we say about .ai files in VectorCraft comes from its makers’ documentation.",
    },
    body: "If effects turn into plain shapes, only the original still lets you adjust them. In exported SVGs we tested, most of VectorCraft’s failures were pink boxes behind text or thin lines inside solid map areas. \n\n**Turn logo text into outlines before you save an SVG for SVG-Edit.** Keep a copy with live text.",
    evidence: {
      label: "What VectorCraft reads and writes",
      href: "https://github.com/storytold/vectorcraft/blob/main/docs/file-format-parity.md",
    },
  },
};
