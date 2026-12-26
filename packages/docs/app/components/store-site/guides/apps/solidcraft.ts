import { solidworksPerformance } from "../solidworks-performance";
import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const solidcraft: AppGuide = {
  id: "solidcraft",
  name: "SolidCraft",
  path: "/apps/reviews/solidcraft/",
  title: "SolidCraft review: A free 3D design app compared with SOLIDWORKS",
  description:
    "SolidCraft is a free, open-source CAD app for designing new parts to print. Editing existing SOLIDWORKS sketches and assemblies, and planning machining, are where it stops.",
  edition:
    "Reviewed December 2026 · SolidCraft 0.69.1 documentation and user reports",
  choice: "A free, open-source SOLIDWORKS alternative for new parts",
  reason:
    "SolidCraft documents tools for designing parts to print. Its own sketches can be revised, while a STEP copy from SOLIDWORKS leaves sketches and mates behind.",
  verdict: {
    intro:
      "**SolidCraft is easiest to justify for a part you design yourself.** Its guide describes editable sketches and printable exports. If a supplier sends you a SOLIDWORKS assembly, first check whether you can finish the job without its original constraints.",
    good: [
      "**Prepare a part for a slicer.** SolidCraft’s file guide lists STL and 3MF export. Check the dimensions in your slicer before you print.",
      "**Give the shop a drawing.** SolidCraft documents drawing sheets with several views and dimensions.",
      "**You can bring your own AI assistant.** SolidCraft’s documentation says its desktop chat works with tools such as Claude Code or Codex. Users report making parts with AI in SolidCraft.",
    ],
    bad: [
      "**You’ll need a STEP copy.** SolidCraft’s file guide lists no way to open native SOLIDWORKS parts or assemblies. A STEP export leaves the original sketches and mates behind.",
      "**Check which edition you need.** SolidCraft’s documentation reserves AI chat and sending parts straight to a slicer on your computer for the desktop app.",
      "**You’ll need another tool for milling.** SolidCraft lists machining on its roadmap. SOLIDWORKS includes basic milling with a subscription.",
    ],
  },
  opensWithClip: true,
  slides: [],
  headline: "Which SOLIDWORKS shortcuts carry over?",
  body: "SolidCraft’s shortcut guide says the SolidWorks keyboard profile changes just one key. **F fits the model on screen** instead of rounding an edge. The view shortcuts from Ctrl+1 to Ctrl+8 already match.",
  result:
    "For a first project, sketch a bracket and move a mounting hole by changing its dimension. Check that the drawing still gives the shop the measurements it needs.",
  snag: "If you start with a STEP copy instead, expect to add new features to the shape. The sketch that placed the hole stays in the SOLIDWORKS file.",
  comparison: "Features",
  tradeoff:
    "**What happens after you model the part?** SolidCraft’s documentation lists a built-in workspace for rendering. SOLIDWORKS lists photorealistic rendering on Professional and Premium. For machining, SOLIDWORKS includes basic milling with a subscription, while SolidCraft lists it on its roadmap.",
  performance: solidworksPerformance.summary,
  compatibility: {
    heading: "Can I bring my SOLIDWORKS parts with me?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Keep the SOLIDWORKS original; work from a STEP copy in SolidCraft.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Native SOLIDWORKS part or assembly in",
          cells: [
            { status: "missing", text: "Refused all 10 tried, opening only" },
            "In a rerun on Linux, SolidCraft 0.73.0 opened none of 10 verified .sldprt parts without plugins. It opened our STEP control file. Its guide lists no support for .sldasm assemblies. Save a STEP copy while you still have SOLIDWORKS.",
          ],
        },
        {
          app: "STEP copy in, then edit",
          cells: [
            { status: "partial", text: "Shape editable, history left behind" },
            "Features can be added to the imported shape. The original sketches and mates don’t come across. Parts of an assembly start out locked together, so unlock them and add joints where you need movement.",
          ],
        },
        {
          app: "Part out for printing (STL/3MF)",
          cells: [
            { status: "verified", text: "Documented export" },
            "SolidCraft’s file guide lists STL and 3MF export. Check dimensions in your slicer before printing.",
          ],
        },
        {
          app: ".sc file from the web version (Mac)",
          cells: [
            { status: "verified", text: "Reopens as solid body" },
            "In Agent-Native, ⌘S saves inside SolidCraft. For a .sc file on your Mac, choose File > Download design. The solid body was still there when we reopened our file.",
          ],
        },
      ],
    },
    body: "**Check imported parts for open surfaces.** SolidCraft says its interference checks skip them.",
    evidence: {
      label: "See which files SolidCraft can import and export",
      href: "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/book/src/guide/files.md",
    },
  },
  stories: [
    {
      kind: "story",
      id: "build-with-ai",
      heading: "How much modeling can you hand to an AI assistant?",
      blocks: [
        {
          text: [
            "**You can ask for a first draft in the desktop app.** One user gave Codex a photo of a pencil sketch and a paragraph and got a 3D model back. SolidCraft’s ",
            {
              text: "desktop guide",
              href: "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/agent-chat.md",
            },
            " lists Claude Code, Codex and local models. You can undo a whole request. We haven’t tried the assistant ourselves, so check the dimensions before you make the part.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "inspect-a-section",
      heading: "Can I spot a blocked hole before I print a part?",
      blocks: [
        {
          text: [
            "**Yes. A cutaway shows whether a hole goes all the way through.** In this section of our bearing plate, the stripes show solid material. We saved the section in SolidCraft’s web edition (0.62.0).",
          ],
        },
        {
          images: [
            {
              label: "SolidCraft",
              src: "/store-preview/guides/solidworks/cutaway-solidcraft.webp",
              alt: "A section through a bearing plate in SolidCraft, with diagonal lines across the cut faces",
              width: 1559,
              height: 899,
            },
          ],
        },
        {
          text: [
            "A clear passage can still be too narrow for a bolt. Check the diameter before printing.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "3d-printing",
      heading: "Can you keep a print job on your own computer?",
      blocks: [
        {
          text: [
            "**Yes. Export an STL or 3MF file and open it in your own slicer.** Check the dimensions there before printing. SolidCraft’s ",
            {
              text: "file guide",
              href: "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/book/src/guide/files.md",
            },
            " says sending the part straight to a slicer on your computer requires the desktop app. EasyPrint uploads the part to an online slicer and needs a Printables sign-in.",
          ],
        },
        {
          text: [
            "For a model with several parts, check which ones you’re sending to the slicer. Here, only one body is selected for the 3MF file.",
          ],
        },
        {
          images: [
            {
              label: "SolidCraft web 0.69.1",
              src: "/store-preview/guides/solidcraft-review/print-file-solidcraft.webp",
              alt: "SolidCraft’s Save As Mesh panel shows one body selected, 3MF format and Standard quality beside the blue enclosure",
              width: 1600,
              height: 1000,
            },
          ],
        },
      ],
      credit: [
        "SolidCraft (MIT or Apache-2.0). We modified SolidCraft’s built-in “Plastic Enclosure” sample.",
      ],
    },
  ],
  takeaway:
    "**Try SolidCraft for new parts you plan to print.** Start with an enclosure or bracket, change a dimension and check the drawing before sending it out. For hobby projects, SOLIDWORKS also offers a $48 yearly Makers edition. Commercial SOLIDWORKS can’t open native Makers files.\n\n**Keep SOLIDWORKS if customers need to revise your sketches or assemblies.** A STEP copy leaves the design history behind. If you need to plan cuts for a mill, SOLIDWORKS includes basic milling with a subscription. FreeCAD is a free option for that job.",
  feedback:
    "We compared the makers’ documentation for SolidCraft 0.69.1 and SOLIDWORKS Design Standard. We relied on those guides for features and file support, with one exception: we reopened a .sc design saved from the web version on a Mac. SOLIDWORKS is the reference for its own format, so we didn’t test it separately. It counts as full marks in Overall. Each app’s user feedback sources are listed with its reports. SolidCraft’s bug tracker doesn’t count. Last updated December 2026.",
  original: "solidworks",
  studies: {},
  notes: {
    "solidworks-files":
      "SolidCraft’s file guide lists no native SLDPRT or SLDASM reader. Ask for a STEP copy.",
    "ai-assistant":
      "SolidCraft documents a desktop chat panel that uses your own assistant. Modeling with AI is reported by users. It is untested here. SOLIDWORKS says its assistant turns prompts and images into geometry. Its examples include adding holes from a description and turning STEP and IGES files into editable parts, but we couldn’t confirm that it builds a whole part from a description.",
    machining:
      "SOLIDWORKS includes basic milling with a subscription and sells more advanced machining separately. SolidCraft lists machining as planned.",
    "product-renders":
      "SOLIDWORKS includes Visualize with Professional and Premium, not with the Standard plan. SolidCraft documents a built-in Render workspace.",
    interference:
      "SolidCraft’s STEP guide says interference checks skip open surfaces. Check imported parts for gaps first.",
    "glb-export":
      "SolidCraft exports color, metal and roughness. See-through parts and image textures can stop the export.",
    "flat-pattern": "Both fold sheet metal and save the flat shape as DXF.",
    "constrained-sketches": "Change a dimension and the part rebuilds.",
    "assembly-motion":
      "SOLIDWORKS calls the connections mates. SolidCraft calls them joints.",
    "dimensioned-drawings":
      "Both make drawing sheets with several views and dimensions.",
    "step-files":
      "SolidCraft’s file guide lists STEP import and export. You can add features to an imported shape, but it lacks the original sketches and mates.",
    configurations: "One part can hold several sets of dimensions.",
    thickening: "Give a surface thickness so it can be made.",
    threads: "Both can model real threads.",
    "exploded-views": "Pull an assembly apart to show how it fits together.",
    "iges-files": "An older exchange format some suppliers still ask for.",
    "mesh-import": "Both bring in mesh models as a starting point.",
    "3mf-printing": "Check the arrangement in your slicer before printing.",
  },
  questions: [
    [
      "Can I lose work in SolidCraft’s web version?",
      "**Yes.** SolidCraft’s file guide describes how to keep unsaved work in your browser. Turn on “Keep unsaved work in this browser” under Preferences, General. In Firefox and Safari, saved designs also live inside the browser, so clearing your site data can delete them. Use File, Download design to keep your own copy.",
      "How SolidCraft saves in a browser",
      "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/book/src/guide/files.md",
    ],
    [
      "Does SolidCraft upload my designs?",
      "**SolidCraft says designs stay on your computer by default.** An online AI model or the EasyPrint slicer will receive what you send it. SolidCraft also collects anonymous usage statistics once you press OK on its first notice, and you can turn them off under Preferences, Privacy.",
      "What SolidCraft sends and when",
      "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/privacy.md",
    ],
    [
      "Why won’t the parts of my imported assembly move in SolidCraft?",
      "**SolidCraft locks an imported assembly together.** Right-click it, open Placement and choose Unlock Contents. Then add joints between the parts that should move. The mates you set up in SOLIDWORKS don’t come across.",
      "How SolidCraft handles imported assemblies",
      "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/book/src/guide/files.md",
    ],
    [
      "Why does Windows warn me when I install SolidCraft?",
      "**The Windows build is unsigned** in version 0.69.1. If your company blocks unsigned apps, the web version needs no installation.",
      "SolidCraft’s downloads and install notes",
      "https://github.com/tangency-labs/solidcraft/releases/tag/v0.69.1",
    ],
    [
      "Can I add a missing tool to SolidCraft?",
      "**Often, with a mod.** Check bed fit and Compare blanks are ready to use, and you can describe a new one. SolidCraft is open source, so you can also change the code.",
      "What mods are",
      "/apps/mods",
    ],
  ],
  reports: [
    {
      name: "SOLIDWORKS",
      love: "One user described how a **single dimension** can drive the whole model. Another found it faster to make parts in SOLIDWORKS than in FreeCAD.",
      miss: "One user reports **crashes, lost work** and trouble keeping file versions straight.",
      quotes: [
        {
          text: "Then you just change a value (sketch dimension or global constant), hit rebuild, and everything regenerates fairly reliably.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=46792229",
        },
        {
          text: "I've used both FreeCad and solidworks for hobby stuff. Solidworks will take you perhaps only one quarter of the time to produce parts of similar complexity.",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=40433035",
        },
        {
          text: "Solidworks crashing and losing my work or fiddling with file versioning with coworkers is super annoying.",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=40436417",
        },
      ],
    },
    {
      name: "SolidCraft",
      love: "One user got a **3D model from a pencil sketch** and a short description. Another used SolidCraft to make parts to print at home.",
      miss: "One user preferred FreeCAD after running into **bugs and slowdowns** in SolidCraft.",
      quotes: [
        {
          text: "I gave it a photo of a pencil sketch and a paragraph; a few minutes later I had a 3D model.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50420951",
        },
        {
          text: "I've also tried out Solidcraft recently, it is impressive software but very slow and I keep running into bugs, so FreeCAD still wins for now.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50571969",
        },
        {
          text: "SolidCraft was a godsend for my use case - mostly 3D printed solutions for problems around the house.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50793363",
        },
        {
          text: "I've been trying it on every release, and it's making RAPID progress towards replacing Solidworks for my CAD workflows.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50499306",
        },
      ],
    },
  ],
  credits: [{ text: "SOLIDWORKS picture: needs the Premium plan." }],
};
