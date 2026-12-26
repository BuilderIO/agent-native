import { clipSlide, vectorcraftLogoClip } from "../clips";
import { illustratorPerformance } from "../illustrator-performance";
import type { AppGuide } from "../types";
import { works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const vectorcraft: AppGuide = {
  id: "vectorcraft",
  name: "VectorCraft",
  path: "/apps/reviews/vectorcraft/",
  title: "VectorCraft review: Can it replace Illustrator in 2027?",
  intro:
    "Illustrator users will recognize the tools, panels and Pathfinder controls. The harder part is sending someone a drawing they can still edit in Illustrator.",
  description:
    "VectorCraft is a free, open-source drawing app with Illustrator’s layout, tools and shortcuts for logos, icons, posters and maps. Its makers say it opens many .ai files, but layers and live effects may not survive saving back to .ai.",
  edition:
    "Tested December 2026 · VectorCraft 0.25.3, the web edition Get installs",
  choice: "A free, open-source alternative to Illustrator",
  reason:
    "VectorCraft puts the tools, panels and shortcuts where an Illustrator user expects them, and its makers say it opens many .ai files.",
  window: {
    src: "/store-preview/guides/illustrator/vectorcraft-sail-clip.webp",
    alt: "A sailboat drawing in VectorCraft, with anchor points on the green sail and panels on the right",
    width: 1280,
    height: 800,
  },
  slides: [
    clipSlide(vectorcraftLogoClip),
    {
      src: "/store-preview/apps/vectorcraft.webp",
      alt: "The Neon Drive poster in VectorCraft with the title selected",
      width: 2240,
      height: 1400,
      credit: works.neonDrive,
    },
  ],
  verdict: {
    intro:
      "VectorCraft is a free drawing app for people making logos, icons, posters and maps. **Choose it when you can deliver a PDF or SVG** and keep Illustrator if a client expects editable .ai files.",
    good: [
      "**Try a copy of your .ai file first.** VectorCraft says it opens many Illustrator files, though we haven’t tested that.",
      "**You can trace a photo into editable shapes.** Its makers also list gradient mesh and multiple artboards.",
      "**You can clear a busy drawing out of your way.** Switch off a layer to hide a whole scene, or a group to hide a single object.",
    ],
    bad: [
      "**Keep the original Illustrator file.** The makers warn that brushes and effects can turn into plain shapes on import and that a saved .ai can lose layers and effects.",
      "**Back up your work and test your tablet first.** People report crashes, missed clicks and strokes that ignore pen pressure.",
    ],
  },
  headline: "How does VectorCraft feel next to Illustrator?",
  body: "**You can start drawing without relearning where everything is.** Illustrator users will recognize many of the tools and panels in VectorCraft.",
  result:
    "You can drag a single point to reshape a curve, and preview one ink at a time before a print job. We haven’t printed from VectorCraft.",
  snag: "VectorCraft’s makers call it an alpha and estimate it’s about 70% ready for professional work. The first release was in October 2026.",
  comparison: "Features",
  notes: {
    "open-ai-files":
      "VectorCraft’s makers say it opens many .ai files. Some brushes and effects become plain shapes.",
    "save-an-ai-file-someone-else-can-edit":
      "VectorCraft’s makers warn that layers and live effects can change when you save as .ai.",
    "combine-and-cut-shapes":
      "Use Pathfinder to join shapes or cut one out of another.",
    "several-artboards-in-one-file":
      "VectorCraft’s makers list support for several artboards in one document.",
    "turn-a-picture-into-vector-shapes":
      "Use Image Trace, then choose Expand to edit individual shapes.",
    "text-styles-you-can-reuse":
      "Change a text style once to update every heading that uses it.",
    "pdf-x-files-for-printers":
      "VectorCraft supports PDF/X. Ask your printer which version to use.",
    "3d-shapes":
      "VectorCraft can shade 3D shapes, but its lighting and surface textures are limited.",
    "draw-from-a-written-description":
      "VectorCraft has no built-in tool for drawing from a text prompt.",
    "share-a-link-for-comments":
      "Send a PDF for comments. VectorCraft has no built-in review links.",
    "edit-svg-files":
      "VectorCraft can hide one group in an SVG and leave the rest of the drawing visible.",
    "draw-and-reshape-curves":
      "Move one point with Direct Selection and the curve next to it follows.",
    gradients: "VectorCraft offers linear and radial gradients.",
  },
  tradeoff:
    "VectorCraft covers logos, icons, posters and maps, with gradient mesh, image tracing and several artboards in one file. It has **no review links for clients** and can't draw from a written description.",
  performance: illustratorPerformance.summary,
  compatibility: {
    heading: "Will your Illustrator files open in VectorCraft?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Keep the original if you need to adjust brushes or effects later.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Illustrator file (.ai)",
          cells: [
            { status: "partial", text: "Opens many, say its makers" },
            "VectorCraft’s makers say it opens .ai files, but some brushes and effects turn into plain shapes.",
          ],
        },
        {
          app: "VectorCraft file saved back as .ai",
          cells: [
            { status: "partial", text: "Layers/effects may change" },
            "VectorCraft’s makers warn that layers and live effects can change when you save as .ai.",
          ],
        },
        {
          app: "Exported SVG edited in VectorCraft, reopened in Illustrator",
          cells: [
            { status: "partial", text: "11 of 20 passed in our test" },
            "Check for pink boxes behind text and fine lines across solid areas on maps. Those were the most common problems in the eight drawings that failed. We couldn’t judge one of the 20.",
          ],
        },
      ],
    },
    body: "**Check the saved file in Illustrator before you promise it to anyone.**",
    evidence: {
      label: "What VectorCraft reads and writes",
      href: "https://github.com/storytold/vectorcraft/blob/main/docs/file-format-parity.md",
    },
  },
  takeaway:
    "**Pick VectorCraft for your own artwork if you can deliver a PDF or SVG.** Keep Illustrator for editable .ai files or daily tablet work.",
  feedback:
    "Early users like how close VectorCraft feels to Illustrator. On its public bug list, people report crashes and pen strokes that don’t register.",
  method: [
    [
      "Illustrator is the reference for its own format, so we didn’t test it separately. It counts as full marks in Overall.",
    ],
    [
      "We tried Image Trace with 16 colors and Expand on a 2,000-pixel-wide butterfly image in VectorCraft 0.25.3 for the web. In an SVG, we moved one point with Direct Selection and the adjoining curve moved with it. In Separations Preview, we could view just the cyan ink in shades of gray. We didn’t print the drawing. Our information about .ai support comes from the makers’ documentation. We haven’t tested gradient mesh or several artboards in one file.",
    ],
    [
      "VectorCraft’s user feedback grade comes from 46 reports. Of those, 37 are YouTube comments, and 20 of the comments are under a single video.",
    ],
    [
      "For the file test, Illustrator exported 21 published drawings as SVG. We opened each SVG in VectorCraft, checked that it looked right, changed one part, saved it, and checked whether it reopened in Illustrator without a repair prompt, with the edit in place, and looking right. One drawing had already failed, so we didn’t open it in Illustrator. We didn’t count differences that Illustrator’s own version of the SVG shows too. That decided two drawings. Without that rule, 9 of the 20 would have passed instead of 11. We couldn’t tell for one drawing, so 19 have a clear result. Two different AI models compared the pictures. Where they disagreed, another reader decided, using the same model as one of the first two. We left one drawing out because it is also part of another drawing in the set, leaving 20.",
    ],
  ],
  original: "illustrator",
  studies: {},
  stories: [
    {
      kind: "story",
      id: "logo",
      heading: "Can you build a logo out of simple shapes?",
      blocks: [
        {
          text: [
            "**VectorCraft is the better choice for building a new logo from shapes.** The pieces stay separate until you use Pathfinder to join them or cut one from another, a step SVG-Edit can’t do.",
          ],
        },
        {
          images: [
            {
              label: "VectorCraft",
              src: "/store-preview/guides/illustrator/vectorcraft-logo.webp",
              alt: "VectorCraft 0.25.3 with a geometric mountain-and-sun logo selected and the Pathfinder panel open beside the artboard",
              width: 1440,
              height: 900,
            },
          ],
        },
        {
          text: [
            "Send a PDF if the client only needs to view or print the logo. If they expect an editable .ai file, do the job in Illustrator.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "pen-tablet",
      heading: "Will your pen tablet work?",
      blocks: [
        {
          text: [
            "**Try your tablet before moving a lettering or illustration job.** People on VectorCraft’s bug tracker report missed clicks and lines that ignore pressure, though one Linux user says an update fixed theirs.",
          ],
        },
        {
          text: [
            "We haven’t tested a tablet ourselves. For logos built with a mouse, this matters much less.",
          ],
        },
      ],
    },
    {
      kind: "images",
      id: "trace-a-photo",
      heading: "Is image tracing good enough to use?",
      body: "**Tracing works better for stylized artwork than a faithful copy.** The orange on our butterfly turned brown and fine details looked speckled.\n\nExpand lets you recolor individual shapes, but that’s slow on a busy photo. VectorCraft recommends starting with an image no wider than 1,500 pixels.",
      images: [
        {
          label: "After Image Trace",
          src: "/store-preview/guides/illustrator/butterfly-trace-vectorcraft.webp",
          alt: "VectorCraft 0.25.3 showing the traced butterfly with a brown patch on its upper wing",
          width: 1760,
          height: 1100,
        },
      ],
    },
  ],
  questions: [
    [
      "Can a developer automate a drawing?",
      "VectorCraft’s separate command-line app includes an MCP server so an AI assistant can draw and inspect artwork. We checked the code without running the server.",
      "MCP server code",
      "https://github.com/storytold/vectorcraft/blob/c390b247d77ec5ee50ac5e2bde6acb41c7fa8b9d/crates/mcp/src/lib.rs",
    ],
    [
      "Can VectorCraft open my .ai files?",
      "VectorCraft’s makers list .ai support. Some brushes and effects turn into plain shapes, so keep your originals.",
      "VectorCraft's supported formats",
      "https://github.com/storytold/vectorcraft#readme",
    ],
    [
      "Can I send a VectorCraft file to someone with Illustrator?",
      "Send a PDF for viewing or printing, or check an SVG in Illustrator before sending it for edits. VectorCraft also saves .ai files, but layers and effects can go missing.",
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
      "Unlike Illustrator, VectorCraft has no iPad app. It runs on desktop computers and in a desktop browser.",
      "Where VectorCraft runs",
      "https://github.com/storytold/vectorcraft#readme",
    ],
    [
      "What about Inkscape?",
      "It's a well-known free choice with a long history and its own way of doing things. This guide covers apps you can get and change in Apps & Mods.",
      "Inkscape",
      "https://inkscape.org/",
    ],
  ],
};
