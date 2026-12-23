import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const illustrator: GuideData = {
  slug: "illustrator",
  grid: {
    apps: ["Adobe Illustrator", "VectorCraft", "SVG-Edit"],
    rows: [
      {
        id: "open-ai-files",
        name: "Open .ai files",
        values: ["verified", "partial", "missing"],
        note: "VectorCraft opens many .ai files, including some saved without a PDF copy inside. Objects with effects, several fills or some brushes come in as plain shapes. SVG-Edit needs an SVG.",
        sources: [
          "https://helpx.adobe.com/illustrator/desktop/get-started/learn-the-basics/supported-file-formats.html",
          "https://github.com/storytold/vectorcraft/blob/main/docs/file-format-parity.md",
          "https://github.com/SVG-Edit/svgedit/blob/v7.5.0/src/editor/extensions/ext-opensave/ext-opensave.js",
        ],
        tested: [1],
      },
      {
        id: "save-an-ai-file-someone-else-can-edit",
        name: "Save an .ai file someone else can edit",
        values: ["verified", "partial", "missing"],
        note: "VectorCraft can save .ai, but its makers list layers and live effects in real files as unreliable. SVG-Edit exports SVG, PNG and a flat PDF, but not .ai.",
        sources: [
          "https://helpx.adobe.com/illustrator/desktop/save-and-export/export-files-to-different-formats/save-artwork-in-illustrator-ai-format.html",
          "https://github.com/storytold/vectorcraft#readme",
          "https://github.com/SVG-Edit/svgedit/blob/v7.5.0/packages/svgcanvas/core/svg-exec.js",
        ],
      },
      {
        id: "combine-and-cut-shapes",
        name: "Combine and cut shapes",
        values: ["verified", "verified", "missing"],
        note: "Illustrator and VectorCraft call this Pathfinder. SVG-Edit has no matching tool.",
        sources: [
          "https://helpx.adobe.com/illustrator/desktop/manage-objects/reshape-transform-objects/combine-objects-using-pathfinder-effects.html",
          "https://github.com/storytold/vectorcraft#readme",
          "https://github.com/SVG-Edit/svgedit/blob/v7.5.0/src/editor/locale/lang.en.js",
        ],
      },
      {
        id: "gradient-mesh",
        name: "Gradient mesh",
        values: ["verified", "verified", "missing"],
        note: "A mesh blends colors across a surface, for soft shading in realistic drawings.",
        sources: [
          "https://helpx.adobe.com/illustrator/desktop/paint-and-fill/create-and-edit-meshes/create-mesh-objects.html",
          "https://github.com/storytold/vectorcraft#readme",
          "https://github.com/SVG-Edit/svgedit/blob/v7.5.0/src/editor/locale/lang.en.js",
        ],
      },
      {
        id: "several-artboards-in-one-file",
        name: "Several artboards in one file",
        values: ["verified", "verified", "missing"],
        note: "SVG-Edit works on one canvas at a time.",
        sources: [
          "https://helpx.adobe.com/illustrator/using/using-multiple-artboards.html",
          "https://github.com/storytold/vectorcraft#readme",
          "https://github.com/SVG-Edit/svgedit/blob/v7.5.0/src/editor/locale/lang.en.js",
        ],
      },
      {
        id: "turn-a-picture-into-vector-shapes",
        name: "Turn a picture into vector shapes",
        values: ["verified", "verified", "missing"],
        note: "Illustrator and VectorCraft both call this Image Trace.",
        sources: [
          "https://helpx.adobe.com/illustrator/desktop/manage-objects/traces-mockups-symbols/image-trace-panel-options.html",
          "https://github.com/storytold/vectorcraft/blob/main/docs/target-app-parity.md",
          "https://github.com/SVG-Edit/svgedit/blob/v7.5.0/src/editor/locale/lang.en.js",
        ],
        tested: [1],
      },
      {
        id: "text-styles-you-can-reuse",
        name: "Text styles you can reuse",
        values: ["verified", "verified", "missing"],
        note: "Change the style once and every heading that uses it follows. SVG-Edit formats each piece of text by itself.",
        sources: [
          "https://helpx.adobe.com/illustrator/using/character-paragraph-styles.html",
          "https://github.com/storytold/vectorcraft#readme",
          "https://github.com/SVG-Edit/svgedit/blob/v7.5.0/src/editor/locale/lang.en.js",
        ],
      },
      {
        id: "see-each-ink-before-printing",
        name: "See each ink before printing",
        values: ["verified", "verified", "missing"],
        note: "Useful for premixed inks, called spot colors, and for catching text that would print in the wrong ink.",
        sources: [
          "https://helpx.adobe.com/illustrator/desktop/manage-colors/learn-color-basics/preview-color-separations.html",
          "https://github.com/storytold/vectorcraft/blob/main/docs/target-app-parity.md",
          "https://github.com/SVG-Edit/svgedit/blob/v7.5.0/src/editor/locale/lang.en.js",
        ],
        tested: [1],
      },
      {
        id: "pdf-x-files-for-printers",
        name: "PDF/X files for printers",
        values: ["verified", "verified", "missing"],
        note: "Ask the printer which PDF/X version to use. SVG-Edit puts a flat picture inside its PDF.",
        sources: [
          "https://helpx.adobe.com/illustrator/desktop/save-and-export/export-files-to-different-formats/pdf-x-standards-compatibility-general-options.html",
          "https://github.com/storytold/vectorcraft/blob/c390b247d77ec5ee50ac5e2bde6acb41c7fa8b9d/crates/pdf/src/pdfx.rs#L155-L188",
          "https://github.com/SVG-Edit/svgedit/blob/v7.5.0/packages/svgcanvas/core/svg-exec.js",
        ],
      },
      {
        id: "3d-shapes",
        name: "3D shapes",
        values: ["verified", "partial", "missing"],
        note: "VectorCraft makes shaded 3D shapes, but without realistic lighting or Adobe's 3D surface textures.",
        sources: [
          "https://helpx.adobe.com/illustrator/desktop/special-effects-styles/create-3d-graphics/render-3d-vector-artwork.html",
          "https://github.com/storytold/vectorcraft#readme",
          "https://github.com/SVG-Edit/svgedit/blob/v7.5.0/src/editor/locale/lang.en.js",
        ],
      },
      {
        id: "draw-from-a-written-description",
        name: "Draw from a written description",
        values: ["verified", "missing", "missing"],
        note: "Illustrator can make shapes and scenes from text prompts. The other two have no built-in way to do it.",
        sources: [
          "https://helpx.adobe.com/illustrator/using/generative-shape-fill.html",
          "https://github.com/storytold/vectorcraft/blob/main/docs/gaps.md#g18-generative-ai-features",
          "https://github.com/SVG-Edit/svgedit/blob/v7.5.0/src/editor/locale/lang.en.js",
        ],
      },
      {
        id: "share-a-link-for-comments",
        name: "Share a link for comments",
        values: ["verified", "missing", "missing"],
        note: "Illustrator can collect comments on a web link, and reviewers don’t need an Adobe account for a public one. With the others, send a PDF.",
        sources: [
          "https://helpx.adobe.com/illustrator/desktop/save-and-export/export-to-other-apps/share-documents-for-review.html",
          "https://github.com/storytold/vectorcraft/blob/main/docs/gaps.md",
          "https://github.com/SVG-Edit/svgedit/blob/v7.5.0/src/editor/locale/lang.en.js",
        ],
      },
      {
        id: "edit-svg-files",
        name: "Edit SVG files",
        values: ["verified", "verified", "verified"],
        note: "SVG is the safest format for moving a logo between all three.",
        sources: [
          "https://helpx.adobe.com/illustrator/desktop/get-started/learn-the-basics/supported-file-formats.html",
          "https://github.com/storytold/vectorcraft#readme",
          "https://github.com/SVG-Edit/svgedit#readme",
        ],
        tested: [1, 2],
      },
      {
        id: "draw-and-reshape-curves",
        name: "Draw and reshape curves",
        values: ["verified", "verified", "verified"],
        note: "In SVG-Edit the pen is called the Path tool.",
        sources: [
          "https://helpx.adobe.com/illustrator/using/tool-techniques/pen-tool.html",
          "https://github.com/storytold/vectorcraft#readme",
          "https://github.com/SVG-Edit/svgedit/blob/v7.5.0/src/editor/locale/lang.en.js",
        ],
      },
      {
        id: "gradients",
        name: "Gradients",
        values: ["verified", "verified", "verified"],
        note: "All three make linear and radial gradients.",
        sources: [
          "https://helpx.adobe.com/illustrator/desktop/paint-and-fill/create-and-edit-gradients/gradients-overview.html",
          "https://github.com/storytold/vectorcraft#readme",
          "https://github.com/SVG-Edit/svgedit/blob/v7.5.0/src/editor/locale/lang.en.js",
        ],
      },
    ],
  },
  gridIntro:
    "VectorCraft covers logos, icons, posters and maps, with gradient mesh, image tracing and several artboards in one file. It has no review links for clients and can't draw from a written description. SVG-Edit covers shapes, curves, text, layers and gradients. It can't cut one shape out of another, trace a picture or work on several artboards. For a new logo, use VectorCraft or Illustrator.",
  feedback: [
    {
      name: "Adobe Illustrator",
      love: "**Other apps struggle to match it.** Some people stay because they know it by heart.",
      miss: "**Crashes and the cost** are common complaints. Beginners also find it hard to learn.",
      quotes: [
        {
          text: "I tried other vector software but this one is hard to beat.",
          source: "Bluesky, 2025",
          href: "https://bsky.app/profile/smallisbeautiful.bsky.social/post/3lyj2c3le5c2i",
        },
        {
          text: "the shortcuts, the workflows are all burned into my brain. I truly enjoy it.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50011300",
        },
        {
          text: "Just lost 52 minutes of work in Adobe Illustrator.",
          source: "Bluesky, 2025",
          href: "https://bsky.app/profile/razlo.bsky.social/post/3lyyrgf5az224",
        },
      ],
    },
    {
      name: "VectorCraft",
      love: "**Illustrator skills carry over.** One beginner could follow an Illustrator tutorial in VectorCraft. Another user made a set of badges for a game.",
      miss: "**One user found VectorCraft just as hard to understand as Illustrator.**",
      quotes: [
        {
          text: "I spent over a decade looking for an Illustrator alternative. Muscle memory and specific workflows won out. VectorCraft is extremely close.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50570957",
        },
        {
          text: "I managed to make my game's multiplayer badges. No crashes, no jankiness.",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/warpcoregames.bsky.social/post/3n2uxhmuewk2a",
        },
        {
          text: "I tried out VectorCraft, and it is as inscrutable as Illustrator.",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/padcrafting.com/post/3mycsoxq2nu2x",
        },
      ],
    },
    {
      name: "SVG-Edit",
      love: "**It handles the occasional drawing** without fuss.",
      miss: "**Controls that are easier to use.** One person also missed tools for combining and cutting shapes. Most of these comments are about older versions.",
      quotes: [
        {
          text: "It is an older project but it works quite well for me when I need to draw some SVG (not very often).",
          source: "Hacker News, 2015",
          href: "https://news.ycombinator.com/item?id=10456913",
        },
        {
          text: "Very handy online tool for vector drawing.",
          source: "Hacker News, 2013",
          href: "https://news.ycombinator.com/item?id=5177659",
        },
        {
          text: "it's missing important features to subtract, add, intersect, etc. shapes",
          source: "Hacker News, 2010",
          href: "https://news.ycombinator.com/item?id=1635710",
        },
        {
          text: "the SVG Edit interface isn’t real user friendly.",
          source: "LightBurn Software Forum, 2023",
          href: "https://forum.lightburnsoftware.com/t/universal-laser-systems-support/112229/16",
        },
      ],
    },
  ],
  questions: [
    [
      "Can VectorCraft open my .ai files?",
      "Usually, yes. The artwork tends to look right, but effects and some brushes can't be adjusted afterwards. Keep your originals.",
      "VectorCraft's supported formats",
      "https://github.com/storytold/vectorcraft#readme",
    ],
    [
      "Can I send a VectorCraft file to someone with Illustrator?",
      "Send an SVG or a PDF. It can also save .ai, but layers and effects may not come through.",
      "What VectorCraft still lacks",
      "https://github.com/storytold/vectorcraft/blob/main/docs/gaps.md",
    ],
    [
      "Is VectorCraft ready for paid work?",
      "For simple jobs where you deliver an SVG, PNG or PDF, it can be. Its makers still call it an early version, so keep backups and check the final file.",
      "VectorCraft's current status",
      "https://github.com/storytold/vectorcraft#status",
    ],
    [
      "Does it work on an iPad?",
      "Illustrator has an iPad app. VectorCraft doesn't. It runs on Mac, Windows, Linux and in a desktop browser.",
      "Where VectorCraft runs",
      "https://github.com/storytold/vectorcraft#readme",
    ],
    [
      "What about Inkscape?",
      "It's a well-known free choice with a long history and its own way of doing things. This guide covers apps you can get and change through our Store.",
      "Inkscape",
      "https://inkscape.org/",
    ],
  ],
  takeaway:
    "**Switch to VectorCraft if you make your own logos, icons, posters or maps and hand over a PDF or an SVG.** It's also a good way to open old .ai files after you stop paying Adobe. Stay with Illustrator if clients expect an editable .ai file back, or if you draw all day with a tablet.\n\n**Use SVG-Edit for the odd repair: a color, a curve, a word in an icon.** Its maintainer is stepping down and looking for someone to take over, so don't build a business on it.",
  method:
    "We gave VectorCraft’s command-line tool nine National Park Service maps saved as .ai, and all nine opened.",
};
