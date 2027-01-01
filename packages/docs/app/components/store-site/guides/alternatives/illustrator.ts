import { clipSlide, svgeditCampground } from "../clips";
import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const illustratorAlternatives: AlternativesGuide = {
  slug: "illustrator",
  lead: "An Illustrator file can look just right in another app until you spot a typo. Can you still **edit the text**?",
  quickTake:
    "Try **VectorCraft** for a simple logo you’ll deliver as a PDF. Save often in the web app.\nChoose **Inkscape** for a multipage SVG. It can’t save .ai files.\nUse **SVG-Edit** for a quick icon repair if you have an SVG copy.\nKeep **Illustrator** if a client needs an editable .ai file back or you rely on a drawing tablet every day.",
  overview:
    "Ask what the recipient needs before switching. A developer can use SVG code, while a printer may want a PDF with the original fonts and colors.",
  original: {
    intro:
      "The standard for professional logos, packaging and print, with **native support for .ai files**.",
    slides: [],
    review: {
      intro: "",
      good: [
        "**Familiar tools are hard to give up.** One person says the shortcuts are burned into their brain, and that they truly enjoy using it.",
        "**You can hand over the original.** If a printer or agency asks for an .ai file, Illustrator saves one directly.",
        "**Artwork moves between Adobe apps.** Animate a shape in After Effects or place it in an InDesign layout.",
      ],
      bad: [
        "**Occasional users may need a refresher.** Menus can change between projects, so allow time to find the tools again.",
        "**You keep paying between projects.** Occasional users pay the same subscription as someone who draws every day.",
      ],
      quotes: [
        {
          kind: "good",
          text: "the shortcuts, the workflows are all burned into my brain. I truly enjoy it.",
          emphasis: "I truly enjoy it",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=50011300",
        },
        {
          kind: "bad",
          text: "As a casual user, I used to be able to use their tools fairly proficiently, but now I find them virtually unusable.",
          emphasis: "now I find them virtually unusable",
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
          a: "The full app has a seven-day free trial that turns into a paid plan if you don’t cancel.",
          sources: [
            [
              "Illustrator’s plans",
              "https://www.adobe.com/products/illustrator/plans.html",
            ],
          ],
        },
        {
          q: "Does it cost anything to cancel Illustrator early?",
          a: "On a yearly plan paid monthly, cancelling after 14 days costs half the remaining balance.",
          sources: [
            [
              "Adobe on cancelling",
              "https://helpx.adobe.com/account/individual/terms-policies-and-regulations/adobe-subscription-terms.html",
            ],
          ],
        },
        {
          q: "Will an .ai file open in other apps?",
          a: "Adobe recommends keeping a PDF copy inside the .ai file, but another app may still lose editable parts. Save SVG and PDF copies before leaving Illustrator.",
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
        "Many of Illustrator’s **keyboard shortcuts** carry over to VectorCraft, and the drawing tools feel familiar. VectorCraft’s separate command-line app lets an AI assistant draw and inspect artwork through MCP.",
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
          "**Save before you reload** VectorCraft in Chrome. Our drawing disappeared without warning. Recover Unsaved Work brought it back several minutes later, but another drawing we’d just started left no recovery copy.",
        good: [
          "**No need to convert the artwork to SVG first.** In our .ai file, we could reposition a group of shapes without moving the rest of the drawing.",
          "The photo tracing tool turns pictures into **shapes you can edit**. You can keep two designs in one file and export each separately as PNG or SVG.",
        ],
        bad: [
          "**Keep the original .ai file.** VectorCraft can save .ai, but its makers warn that layers and live effects may not survive. We didn’t test saving back to .ai.",
          "**Crashes are still reported.** VectorCraft is an alpha that its makers rate about 70% ready for professional work.",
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
            emphasis: "VectorCraft is extremely close",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50570957",
          },
          {
            kind: "good",
            text: "It's very hard to imagine using Inkscape ever again since I tried VectorCraft.",
            emphasis: "hard to imagine using Inkscape ever again",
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
            a: "Yes, it reads Affinity Designer and Publisher files with their layers and text. It can’t save them, so the trip is one way.",
            sources: [
              [
                "VectorCraft’s current status",
                "https://github.com/storytold/vectorcraft#status",
              ],
            ],
          },
          {
            q: "Can I use VectorCraft without installing it?",
            a: "Yes, you can use VectorCraft in a browser. Its makers also offer desktop apps for Mac, Windows and Linux.",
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
        "SVG-Edit lets you change an icon and **edit the underlying SVG code** in the browser. Ask for an SVG copy first if someone sends you an Illustrator file.",
      slides: [
        {
          src: "/store-preview/apps/svgedit.webp",
          alt: "A poster of a sailboat at sunset in SVG-Edit",
          width: 2560,
          height: 1600,
        },
        {
          src: "/store-preview/guides/illustrator/campground-selection-svgedit.webp?v=1f28f24529",
          alt: "The green front tent of a campground icon selected in SVG-Edit 7.5.0, with the color palette along the bottom",
          width: 2048,
          height: 1280,
        },
        clipSlide(svgeditCampground),
      ],
      review: {
        intro: "",
        good: [
          "**Start without installing anything or creating an account.** Open an icon, change a color and save the SVG.",
          "**Match a website’s exact shade.** You can edit a color or width directly in the SVG code.",
          "**Check the SVG in Illustrator** before sending it. Some drawings looked right in SVG-Edit but changed when we opened the saved copy in Illustrator.",
          "**The free Select matching paint mod adds a menu command** that selects visible, unlocked shapes with the same fill or outline color.",
        ],
        bad: [
          "**It won’t open an .ai file.** Somebody has to save the drawing as SVG first, so it can’t rescue old Illustrator work alone.",
          "**Future updates are uncertain.** SVG-Edit still works, but its maintainer plans to step down and is looking for someone to take over.",
        ],
        quotes: [
          {
            kind: "good",
            text: "It is an older project but it works quite well for me when I need to draw some SVG (not very often).",
            emphasis: "it works quite well for me",
            source: "Hacker News, 2015",
            url: "https://news.ycombinator.com/item?id=10456913",
          },
          {
            kind: "good",
            text: "Very handy online tool for vector drawing.",
            emphasis: "Very handy online tool",
            source: "Hacker News, 2013",
            url: "https://news.ycombinator.com/item?id=5177659",
          },
          {
            kind: "bad",
            text: "it's missing important features to subtract, add, intersect, etc. shapes",
            emphasis: "missing important features to subtract, add, intersect",
            source: "Hacker News, 2010",
            url: "https://news.ycombinator.com/item?id=1635710",
          },
          {
            kind: "bad",
            text: "the SVG Edit interface isn’t real user friendly.",
            emphasis: "isn’t real user friendly",
            source: "LightBurn Software Forum, 2023",
            url: "https://forum.lightburnsoftware.com/t/universal-laser-systems-support/112229/16",
          },
        ],
        questions: [
          {
            q: "Will my text look the same in SVG-Edit?",
            a: "Missing fonts change how text looks. Outline logo lettering in Illustrator before exporting, but keep an editable copy because you can’t retype outlines.",
            sources: [
              [
                "Adobe on outlining text",
                "https://helpx.adobe.com/illustrator/desktop/design-with-text/edit-format-text/convert-type-to-outlines-and-set-anti-aliasing.html",
              ],
            ],
          },
          {
            q: "Can SVG-Edit make a PDF for a printer?",
            a: "SVG-Edit puts a flat picture of your drawing inside the PDF, so edges can go soft when enlarged. VectorCraft and Illustrator export vector PDFs instead.",
            sources: [
              [
                "SVG-Edit’s PDF code",
                "https://github.com/SVG-Edit/svgedit/blob/v7.5.0/packages/svgcanvas/core/svg-exec.js",
              ],
            ],
          },
          {
            q: "Is SVG-Edit good enough to design a logo?",
            a: "Start with VectorCraft if you need to cut one shape out of another. SVG-Edit can group shapes but lacks that tool.",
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
        "Inkscape is a free drawing app that **saves SVG files directly**. Use it for logos, diagrams or a set of related illustrations.",
      review: {
        intro:
          "Keep several logo variations in one SVG while you refine the shapes and colors. We checked these features on Linux.",
        good: [
          "**Join shapes or cut one out of another.** Union and Difference leave a single editable path whose curves still reshape on both sides when you drag a node.",
          "**Send a single page as a PDF.** Our PDF contained only the artwork from the page we chose.",
          "**Recolor part of a picture.** Inkscape’s grayscale trace gave us separate shapes we could recolor individually. We didn’t test color tracing.",
        ],
        bad: [
          "**Inkscape can’t save .ai files.** It opens some Illustrator files, so moving work back to Illustrator means exporting SVG or PDF.",
          "**Send a PDF for comments.** We couldn’t find a command in Inkscape’s menus to share a review link.",
          "**Shared text styles take some CSS.** Updating several headings together means giving them the same CSS class, since we found no named styles in the text panel.",
        ],
        questions: [
          {
            q: "What should I hand over from Inkscape?",
            a: "**Send SVG for editing or PDF for viewing.** The PDF we exported kept live shapes and text, though Inkscape cannot save .ai.",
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
    },
  ],
  compatibility: {
    heading: "Will your Illustrator files open?",
    table: {
      takeaway:
        "**Keep Illustrator if a client needs an editable .ai file back.** Even an SVG copy can change effects or fonts.",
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
            { status: "partial", text: "One group stayed editable" },
            {
              status: "partial",
              text: "Can save .ai, but layers and effects are at risk",
            },
            { status: "partial", text: "About half looked right" },
            "Some **brushes and effects turn into plain shapes**. Exported SVGs can pick up pink boxes behind text and fine lines across solid areas of a map.",
          ],
        },
        {
          app: "SVG-Edit",
          cells: [
            { status: "missing", text: "Cannot open .ai" },
            { status: "missing", text: "No .ai export" },
            { status: "partial", text: "About two-thirds looked right" },
            "Needs an SVG copy first. **Its PDF holds a flat picture**, so edges can go soft when enlarged.",
          ],
        },
        {
          app: "Inkscape",
          cells: [
            { status: "partial", text: "Nearly all opened" },
            { status: "missing", text: "No .ai in Save As list" },
            {
              status: "partial",
              text: "The SVG kept our edit in Inkscape",
            },
            "**Needs a PDF copy inside the .ai file**, so older PostScript-only files won’t open. We didn’t check an edited SVG back in Illustrator.",
          ],
        },
      ],
      caption:
        "We checked whether SVGs looked right in VectorCraft and SVG-Edit and still looked right with our edit back in Illustrator. We opened an .ai file in VectorCraft but didn’t try saving it back to .ai.",
    },
    body: "**Try editing a label** before you switch. In Inkscape, our Denali map looked right and kept its layers. But with a font missing and the default import settings, the labels became shapes. We couldn’t retype them.\n\nIn SVG-Edit, missing fonts can change the lettering. To preserve a logo’s appearance, outline the letters in Illustrator before exporting. Keep a copy with editable text for corrections.\n\nIn VectorCraft, the most common SVG problems we saw were pink boxes behind text and fine lines across solid areas of maps. Keep the original file, too. If an effect becomes a plain shape on import, you can’t change its original settings in that copy.",
    evidence: {
      label: "What VectorCraft reads and writes",
      href: "https://github.com/storytold/vectorcraft/blob/main/docs/file-format-parity.md",
    },
  },
};
