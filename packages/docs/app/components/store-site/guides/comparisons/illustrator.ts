import { illustratorTrial, inkscapeTrial } from "../illustrator-performance";
import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const illustrator: GuideData = {
  slug: "illustrator",
  trial: illustratorTrial,
  additionalTrials: [inkscapeTrial],
  grid: {
    apps: ["Adobe Illustrator", "VectorCraft", "SVG-Edit", "Inkscape"],
    rows: [
      {
        id: "open-ai-files",
        name: "Open .ai files",
        values: ["verified", "partial", "missing", "unknown"],
        note: "VectorCraft opens many .ai files. Objects with effects, several fills or some brushes come in as plain shapes. SVG-Edit needs an SVG. Inkscape 1.4.3 listed Illustrator files in its Open window, but we checked actual files in an older version only.",
        sources: [
          "https://helpx.adobe.com/illustrator/desktop/get-started/learn-the-basics/supported-file-formats.html",
          "https://github.com/storytold/vectorcraft/blob/main/docs/file-format-parity.md",
          "https://github.com/SVG-Edit/svgedit/blob/v7.5.0/src/editor/extensions/ext-opensave/ext-opensave.js",
          "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/inkscape-linux.md",
        ],
      },
      {
        id: "draw-and-reshape-curves",
        name: "Draw and reshape curves",
        values: ["verified", "verified", "verified", "verified"],
        note: "Moving one point in VectorCraft with Direct Selection moves the neighboring curve too. In SVG-Edit the pen is called the Path tool. In Inkscape, dragging a node reshaped the curve on both sides.",
        sources: [
          "https://helpx.adobe.com/illustrator/using/tool-techniques/pen-tool.html",
          "https://github.com/storytold/vectorcraft#readme",
          "https://github.com/SVG-Edit/svgedit/blob/v7.5.0/src/editor/locale/lang.en.js",
          "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/inkscape-linux.md",
        ],
        tested: [1, 3],
      },
      {
        id: "combine-and-cut-shapes",
        name: "Combine and cut shapes",
        values: ["verified", "verified", "missing", "verified"],
        note: "Illustrator and VectorCraft call this Pathfinder. SVG-Edit has no matching tool. Inkscape’s Union and Difference each gave us one editable path.",
        sources: [
          "https://helpx.adobe.com/illustrator/desktop/manage-objects/reshape-transform-objects/combine-objects-using-pathfinder-effects.html",
          "https://github.com/storytold/vectorcraft#readme",
          "https://github.com/SVG-Edit/svgedit/blob/v7.5.0/src/editor/locale/lang.en.js",
          "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/inkscape-linux.md",
        ],
        tested: [3],
      },
      {
        id: "gradients",
        name: "Gradients",
        values: ["verified", "verified", "verified", "verified"],
        note: "Illustrator, VectorCraft and SVG-Edit make linear and radial gradients. Inkscape kept both color stops when we moved one end of a linear gradient.",
        sources: [
          "https://helpx.adobe.com/illustrator/desktop/paint-and-fill/create-and-edit-gradients/gradients-overview.html",
          "https://github.com/storytold/vectorcraft#readme",
          "https://github.com/SVG-Edit/svgedit/blob/v7.5.0/src/editor/locale/lang.en.js",
          "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/inkscape-linux.md",
        ],
        tested: [3],
      },
      {
        id: "several-artboards-in-one-file",
        name: "Several artboards in one file",
        values: ["verified", "verified", "missing", "verified"],
        note: "SVG-Edit works on one canvas at a time. Inkscape calls artboards pages. Both of our pages survived reopening, and we exported the second page on its own.",
        sources: [
          "https://helpx.adobe.com/illustrator/using/using-multiple-artboards.html",
          "https://github.com/storytold/vectorcraft#readme",
          "https://github.com/SVG-Edit/svgedit/blob/v7.5.0/src/editor/locale/lang.en.js",
          "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/inkscape-linux.md",
        ],
        tested: [3],
      },
      {
        id: "text-styles-you-can-reuse",
        name: "Text styles you can reuse",
        values: ["verified", "verified", "missing", "partial"],
        note: "Change the style once and every heading that uses it follows. SVG-Edit formats each piece of text by itself. In Inkscape we changed two headings together by giving them a shared CSS class.",
        sources: [
          "https://helpx.adobe.com/illustrator/using/character-paragraph-styles.html",
          "https://github.com/storytold/vectorcraft#readme",
          "https://github.com/SVG-Edit/svgedit/blob/v7.5.0/src/editor/locale/lang.en.js",
          "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/inkscape-linux.md",
        ],
        tested: [3],
      },
      {
        id: "export-artwork",
        name: "Export for web and print",
        values: ["unknown", "verified", "verified", "verified"],
        note: "VectorCraft and SVG-Edit save artwork as SVG, PNG and PDF. SVG-Edit’s PDF is a flat picture. We haven’t confirmed PNG export in Adobe Illustrator. Inkscape lists all three formats. Its PDF kept editable shapes and text.",
        sources: [
          "",
          "https://github.com/storytold/vectorcraft/blob/v0.25.3/README.md?plain=1#L163-L164",
          "https://github.com/SVG-Edit/svgedit/blob/v7.5.0/packages/svgcanvas/core/svg-exec.js#L63-L64",
          "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/inkscape-linux.md",
        ],
        tested: [3],
      },
      {
        id: "turn-a-picture-into-vector-shapes",
        name: "Turn a picture into vector shapes",
        values: ["verified", "verified", "missing", "verified"],
        note: "Illustrator and VectorCraft both call this Image Trace. Inkscape’s Trace Bitmap gave us three gray shapes. We recolored one separately.",
        sources: [
          "https://helpx.adobe.com/illustrator/desktop/manage-objects/traces-mockups-symbols/image-trace-panel-options.html",
          "https://github.com/storytold/vectorcraft/blob/main/docs/target-app-parity.md",
          "https://github.com/SVG-Edit/svgedit/blob/v7.5.0/src/editor/locale/lang.en.js",
          "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/inkscape-linux.md",
        ],
        tested: [1, 3],
      },
      {
        id: "save-an-ai-file-someone-else-can-edit",
        name: "Save an .ai file someone else can edit",
        values: ["verified", "partial", "missing", "missing"],
        note: "VectorCraft can save .ai, but its makers list layers and live effects in real files as unreliable. SVG-Edit exports SVG, PNG and a flat PDF, but not .ai. Inkscape’s Save As menu offers SVG and PDF, but no .ai option.",
        sources: [
          "https://helpx.adobe.com/illustrator/desktop/save-and-export/export-files-to-different-formats/save-artwork-in-illustrator-ai-format.html",
          "https://github.com/storytold/vectorcraft#readme",
          "https://github.com/SVG-Edit/svgedit/blob/v7.5.0/packages/svgcanvas/core/svg-exec.js",
          "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/inkscape-linux.md",
        ],
        tested: [3],
      },
      {
        id: "edit-svg-files",
        name: "Edit SVG files",
        values: ["verified", "verified", "verified", "verified"],
        note: "Hiding a group in VectorCraft hides just that group and leaves the rest of the scene visible. In SVG-Edit you can ungroup a diagram to change a label. In Inkscape we changed a label and saved the SVG.",
        sources: [
          "https://helpx.adobe.com/illustrator/desktop/get-started/learn-the-basics/supported-file-formats.html",
          "https://github.com/storytold/vectorcraft#readme",
          "https://github.com/SVG-Edit/svgedit#readme",
          "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/inkscape-linux.md",
        ],
        tested: [1, 2, 3],
      },
      {
        id: "share-a-link-for-comments",
        name: "Share a link for comments",
        values: ["verified", "missing", "missing", "missing"],
        note: "Illustrator can collect comments on a web link, and reviewers don’t need an Adobe account for a public one. With the others, send a PDF. We found no link for comments in Inkscape.",
        sources: [
          "https://helpx.adobe.com/illustrator/desktop/save-and-export/export-to-other-apps/share-documents-for-review.html",
          "https://github.com/storytold/vectorcraft/blob/main/docs/gaps.md",
          "https://github.com/SVG-Edit/svgedit/blob/v7.5.0/src/editor/locale/lang.en.js",
          "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/inkscape-linux.md",
        ],
        tested: [3],
      },
      {
        id: "see-each-ink-before-printing",
        name: "See each ink before printing",
        values: ["verified", "verified", "missing", "missing"],
        note: "VectorCraft’s Separations Preview can hide individual inks; cyan appears in shades of gray. We didn’t print the drawing. Inkscape offers printing marks, but we found no preview for individual inks.",
        sources: [
          "https://helpx.adobe.com/illustrator/desktop/manage-colors/learn-color-basics/preview-color-separations.html",
          "https://github.com/storytold/vectorcraft/blob/main/docs/target-app-parity.md",
          "https://github.com/SVG-Edit/svgedit/blob/v7.5.0/src/editor/locale/lang.en.js",
          "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/inkscape-linux.md",
        ],
        tested: [1, 3],
      },
      {
        id: "pdf-x-files-for-printers",
        name: "PDF/X files for printers",
        values: ["verified", "verified", "missing", "partial"],
        note: "Ask the printer which PDF/X version to use. SVG-Edit puts a flat picture inside its PDF. Inkscape’s PDF/X option needs Scribus. We didn’t have it installed to try the export.",
        sources: [
          "https://helpx.adobe.com/illustrator/desktop/save-and-export/export-files-to-different-formats/pdf-x-standards-compatibility-general-options.html",
          "https://github.com/storytold/vectorcraft/blob/c390b247d77ec5ee50ac5e2bde6acb41c7fa8b9d/crates/pdf/src/pdfx.rs#L155-L188",
          "https://github.com/SVG-Edit/svgedit/blob/v7.5.0/packages/svgcanvas/core/svg-exec.js",
          "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/inkscape-linux.md",
        ],
      },
      {
        id: "gradient-mesh",
        name: "Gradient mesh",
        values: ["verified", "verified", "missing", "verified"],
        note: "A mesh blends colors across a surface, for soft shading in realistic drawings. Inkscape saved the mesh we drew on a circle. We didn’t check it in other apps.",
        sources: [
          "https://helpx.adobe.com/illustrator/desktop/paint-and-fill/create-and-edit-meshes/create-mesh-objects.html",
          "https://github.com/storytold/vectorcraft#readme",
          "https://github.com/SVG-Edit/svgedit/blob/v7.5.0/src/editor/locale/lang.en.js",
          "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/inkscape-linux.md",
        ],
        tested: [3],
      },
      {
        id: "draw-from-a-written-description",
        name: "Draw from a written description",
        values: ["verified", "missing", "missing", "missing"],
        note: "Illustrator can make shapes and scenes from text prompts. VectorCraft and SVG-Edit have no built-in way to do it. We found no prompt tool in Inkscape.",
        sources: [
          "https://helpx.adobe.com/illustrator/using/generative-shape-fill.html",
          "https://github.com/storytold/vectorcraft/blob/main/docs/gaps.md#g18-generative-ai-features",
          "https://github.com/SVG-Edit/svgedit/blob/v7.5.0/src/editor/locale/lang.en.js",
          "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/inkscape-linux.md",
        ],
        tested: [3],
      },
      {
        id: "3d-shapes",
        name: "3D shapes",
        values: ["verified", "partial", "missing", "partial"],
        note: "VectorCraft makes shaded 3D shapes, but without realistic lighting or Adobe's 3D surface textures. Inkscape offers a 3D Box tool. We found no way to light a finished drawing as a 3D object.",
        sources: [
          "https://helpx.adobe.com/illustrator/desktop/special-effects-styles/create-3d-graphics/render-3d-vector-artwork.html",
          "https://github.com/storytold/vectorcraft#readme",
          "https://github.com/SVG-Edit/svgedit/blob/v7.5.0/src/editor/locale/lang.en.js",
          "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/inkscape-linux.md",
        ],
      },
    ],
  },
  gridIntro:
    "**VectorCraft covers logos, icons, posters and maps**, with gradient mesh, image tracing and several artboards in one file. It has no review links for clients and can’t draw from a written description.\n\nSVG-Edit covers shapes, curves, text, layers and gradients. It can’t cut one shape out of another, trace a picture or work on several artboards.\n\nInkscape suits editable SVGs and multipage drawings. We checked it on Linux.",
  feedback: [
    {
      name: "Adobe Illustrator",
      love: "**Other apps struggle to match it.** Some people stay because they know it by heart.",
      miss: "**Crashes and the cost** are common complaints. Beginners also find it hard to learn.",
      quotes: [
        {
          text: "the shortcuts, the workflows are all burned into my brain. I truly enjoy it.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50011300",
        },
      ],
    },
    {
      name: "VectorCraft",
      love: "**It feels close to Illustrator**, so old habits carry over.",
      miss: "**Drawing tablets and stability.** On its public bug list, people report crashes and pen strokes that don’t register.",
      quotes: [
        {
          text: "I spent over a decade looking for an Illustrator alternative. Muscle memory and specific workflows won out. VectorCraft is extremely close.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50570957",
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
      "VectorCraft’s makers list .ai support. Some brushes and effects turn into plain shapes, so keep your originals.",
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
      "It’s a good fit for editable SVGs, but we couldn’t save an Illustrator .ai file from Inkscape.",
      "Inkscape",
      "https://inkscape.org/",
    ],
  ],
  takeaway:
    "**Choose VectorCraft for logos, icons, posters and maps** if you deliver PDFs or SVGs. It can open many older .ai files, but keep Illustrator if clients expect an editable .ai file back or you draw all day with a tablet.\n\nChoose Inkscape for editable SVGs and multipage drawings. Use SVG-Edit for the occasional repair to a color, curve or word in an icon.\n\nSVG-Edit’s maintainer is looking for a successor, so avoid relying on it for long-term work.",
  method:
    "Illustrator is the reference for its own format, so we didn’t test it separately. It counts as full marks in Overall.\n\nWe opened each published drawing in Illustrator and exported it as an SVG for the other apps. Fourteen of the 20 were already SVGs. Seven of the 20 exported drawings already looked different when we reopened them in Illustrator. We didn’t count differences that Illustrator’s own version of the SVG shows too. That decided two drawings in each app. Without that rule, SVG-Edit would keep its C and VectorCraft would have 9 of 20 passes instead of 11. Two different AI models compared the pictures. Where they disagreed, another reader decided, using the same model as one of the first two. In SVG-Edit, 15 of the 20 drawings looked right, 14 of those kept our edit, and 13 also looked right back in Illustrator. In VectorCraft, 12 looked right, all 12 kept our edit, and 11 also looked right back in Illustrator. We couldn’t tell for the twelfth, which looked right in VectorCraft but split our readers on the copy back in Illustrator, so VectorCraft has 19 clear results. The two apps ran in desktop browsers on separate Macs, so their installed fonts differed; Illustrator reopened the saved copies on one Mac. A drawing passed only if it looked right in the app, reopened in Illustrator without a repair prompt with our edit in place, and still looked right there. One drawing was left out because it is also part of another drawing in the set, leaving 20.\n\nOn Linux, we tried to open 12 Illustrator files in Inkscape 1.2.2. In 1.4.3 we checked only whether the Open menu listed .ai files.\n\nWhat we say about VectorCraft’s .ai support comes from its makers’ documentation.",
};
