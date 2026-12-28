import { solidcraftCheckBedFit, workflowImage } from "../../workflow-clips";
import { solidcraftInspectSection, solidcraftRevisePart } from "../clips";
import { solidworksPerformance } from "../solidworks-performance";
import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const solidcraft: AppGuide = {
  id: "solidcraft",
  name: "SolidCraft",
  path: "/apps/reviews/solidcraft/",
  title: "SolidCraft review: A free 3D design app compared with SOLIDWORKS",
  description:
    "SolidCraft is a free, open-source 3D design app for making parts to print. Choose SOLIDWORKS if you need to edit native assemblies or plan machining.",
  edition: "Reviewed December 2026",
  choice: "A free, open-source alternative to SOLIDWORKS",
  reason:
    "Use SolidCraft to design parts for 3D printing. Its own sketches can be revised, while a STEP copy from SOLIDWORKS leaves sketches and mates behind.",
  verdict: {
    intro:
      "A STEP file brings a SOLIDWORKS part’s shape into **SolidCraft** but leaves the original sketches behind.",
    good: [
      "**Use your own slicer.** Export your part as an STL or 3MF file.",
      "**Show a part from several angles.** We placed front and projected views on one sheet. Check the dimension lines before sending it. Some overlapped.",
      "**Users report making parts with AI in SolidCraft’s own desktop app.** Its chat supports Claude Code and Codex.",
    ],
    bad: [
      "**You’ll need a STEP copy.** SolidCraft couldn’t open native SOLIDWORKS parts, and has no documented support for native assemblies either.",
      "**You’ll need the desktop app for AI chat or a direct connection to your slicer.** In a browser, export a file for your slicer instead.",
      "**You’ll need another tool for milling.** SOLIDWORKS includes basic milling with a subscription, while SolidCraft lists machining on its roadmap.",
    ],
  },
  opensWithClip: true,
  slides: [],
  headline: "Will SolidCraft feel familiar after SOLIDWORKS?",
  body: "**Looking around a part will feel familiar.** You can drag to turn the model, as we did with this plate, but you’ll need to learn a different way to connect parts in an assembly.",
  result:
    "Ctrl+1 through Ctrl+8 switch views as they do in SOLIDWORKS. Choose the SolidWorks keyboard profile if you want F to fit the model on screen instead of rounding an edge.",
  snag: "SolidCraft uses joints where SOLIDWORKS uses mates. A STEP copy leaves the original mates behind, so you’ll need to set up the movement again.",
  comparison: "Features",
  tradeoff:
    "**Native SOLIDWORKS parts didn’t open.** A STEP copy lets you edit the shape in SolidCraft, but it leaves the original sketches and mates behind.",
  performance: solidworksPerformance.summary,
  compatibility: {
    heading: "Can I bring my SOLIDWORKS parts with me?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Keep the SOLIDWORKS original and work from a STEP copy in SolidCraft.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Native SOLIDWORKS part or assembly in",
          cells: [
            { status: "missing", text: "0 of 10 parts opened" },
            "Native parts (.sldprt) didn’t open (0 of 10), and SolidCraft has no documented support for native assemblies (.sldasm). **You need a STEP copy** from SOLIDWORKS instead.",
          ],
        },
        {
          app: "STEP copy in, then edit",
          cells: [
            { status: "partial", text: "Shape editable, history left behind" },
            "You can add features to the imported shape, but **the original sketches and mates don’t come across**. Parts of an assembly start out locked together, so unlock them and add joints where you need movement.",
          ],
        },
        {
          app: "Part out for printing (STL/3MF)",
          cells: [
            { status: "verified", text: "STL and 3MF checked" },
            "PrusaSlicer read the correct dimensions from both STL files and a separate 3MF file. All holes stayed open on every layer. We didn’t print either part.",
          ],
        },
        {
          app: ".sc file from the browser",
          cells: [
            { status: "verified", text: "Reopens as solid body" },
            "In Agent-Native, ⌘S saves inside SolidCraft, so use Download design to keep a local .sc copy. Reopening ours kept the solid body intact.",
          ],
        },
      ],
    },
    body: "**Interference checks skip open surfaces.** SolidCraft’s STEP guide says only closed solids are checked for overlaps.",
    evidence: {
      label: "See which files SolidCraft can import and export",
      href: "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/book/src/guide/files.md",
    },
  },
  stories: [
    {
      kind: "story",
      id: "revise-a-part",
      heading: "Can I revise a part without redrawing it?",
      blocks: [
        {
          text: [
            "**Double-click a dimension in the sketch and enter the new size.** Check it again after reopening. We changed a sketch to 80 mm, but in a separate test a later change to 60 mm after extrusion didn’t stick.",
          ],
        },
        {
          text: [
            "You can ",
            {
              text: "model the spiral of a thread",
              href: "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/book/src/guide/features.md",
            },
            " or give a surface thickness to make a solid. If you sell a bracket in several sizes, you can keep different sets of dimensions in one design.",
          ],
        },
        {
          text: [
            "**Imported STEP assemblies start locked together.** They arrive without sketches or mates, so use Unlock Contents and add joints wherever parts should slide or turn.",
          ],
        },
      ],
      clip: solidcraftRevisePart,
    },
    {
      kind: "story",
      id: "inspect-a-section",
      heading: "How can I tell whether a hole goes all the way through?",
      blocks: [
        {
          text: [
            "**A section view slices through the part.** On this bearing plate, the stripes mark solid material. A hole that stops short leaves a strip of material at the bottom.",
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
            "Depth is only half the question for a bolt. Its diameter has to fit the hole, too.",
          ],
        },
      ],
      clip: solidcraftInspectSection,
    },
    {
      kind: "story",
      id: "build-with-ai",
      heading: "Can AI draft a part for me?",
      blocks: [
        {
          text: [
            "**Agent-Native’s chat couldn’t build a part for us.** It could see the design but had no tools to change it. SolidCraft’s built-in assistant was disabled.",
          ],
        },
        {
          text: [
            "In SolidCraft’s own desktop app, ",
            {
              text: "chat with Claude Code, Codex or a local model",
              href: "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/agent-chat.md",
            },
            ". You can undo all the changes from one request.",
          ],
        },
        {
          text: [
            "One user reported turning a pencil sketch and a paragraph into a 3D model with Codex. We haven’t checked the dimensions of that part.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "3d-printing",
      heading: "How do I get a part ready to print?",
      blocks: [
        {
          text: [
            "**Export includes only selected bodies.** SolidCraft saves STL or 3MF files for your slicer.",
          ],
        },
        {
          text: [
            "You need the desktop app to ",
            {
              text: "send a part straight to a slicer on your computer",
              href: "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/book/src/guide/files.md",
            },
            ". EasyPrint uploads the part to an online slicer and needs a Printables sign-in.",
          ],
        },
        {
          text: [
            "Both the standard and finest STL files from SolidCraft’s Mac command-line tool measured 60 × 40 × 8 mm in PrusaSlicer. Both holes stayed open through all 40 layers in each file. For a separate 3MF export from the web app, PrusaSlicer showed the same 50 × 30 × 4 mm plate we made. Its 8 mm hole stayed open through all 20 layers. We didn’t print either part.",
          ],
        },
        {
          images: [
            {
              label: "SolidCraft",
              src: "/store-preview/guides/solidcraft-review/print-file-solidcraft.webp",
              alt: "SolidCraft’s Save As Mesh panel shows one body selected, 3MF format and Standard quality beside the blue enclosure",
              width: 1600,
              height: 1000,
            },
          ],
        },
        {
          text: [
            "Before you print, the optional Check bed fit mod shows which way the part will fit on your printer bed. You can set how much space to leave around it.",
          ],
        },
        {
          images: [
            {
              label: "SolidCraft with the Check bed fit mod",
              ...workflowImage(solidcraftCheckBedFit),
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
    "**SolidCraft fits new parts you plan to print.** Sketches stay editable and it exports STL, 3MF and multi-view drawings.\n\nFor hobby projects, SOLIDWORKS also offers a $48 yearly Makers edition. Commercial SOLIDWORKS can’t open native Makers files.\n\n**Keep SOLIDWORKS if customers need to revise your sketches or assemblies.** A STEP copy leaves the design history behind.\n\nIf you need to plan cuts for a mill, SOLIDWORKS includes basic milling with a subscription. FreeCAD is a free option for that job.",
  feedback:
    "We compared SolidCraft with SOLIDWORKS Design Standard. On a Mac, we tried building a part with Codex in Agent-Native 0.2.2439 and SolidCraft 0.62.0. The chat could see the design but had no tools to change it. For shortcuts and desktop chat, we used SolidCraft’s 0.69.1 documentation.",
  method: [
    [
      "On a Mac in SolidCraft 0.62.0, the web edition installed by Agent-Native, we double-clicked a sketch dimension and changed it to 80 mm. We placed front and projected views with the pointer. In a separate check, a change from 80 to 60 mm after extrusion didn’t persist when we reopened the part. We used SolidCraft’s commands for the assembly joints, overlap check, part sizes, patterns, mirror, loft, sweep, flat pattern, surface thickening and OBJ, 3MF and IGES exports. We opened the results in the app.",
    ],
    ["We reopened a .sc design from the web version on a Mac."],
    [
      "Without plugins, SolidCraft 0.73.0 on Linux opened our STEP control file but none of the 10 verified .sldprt parts. We checked opening only.",
    ],
    [
      "We saved the section view in SolidCraft 0.62.0. The mesh export picture shows the choices in 0.69.1. Both pictures come from the web app. We exported the plate separately with SolidCraft 0.75.0’s Mac command-line tool. Both STL meshes were closed, with less than 0.01% error in volume. We opened each file in PrusaSlicer 2.7.2 and sliced it at 0.2 mm per layer. We checked the toolpaths for all 40 layers and the previews for layers 1, 20 and 40. In SolidCraft 0.75.0 in Chromium on Linux, we exported a different plate as 3MF using Save As Mesh at Standard quality. PrusaSlicer 2.7.2 sliced it at 0.2 mm per layer. We checked the toolpaths for all 20 layers. We didn’t test the desktop export window or the direct connection to a slicer.",
    ],
    [
      "SLDPRT is SOLIDWORKS’s own format, so its Compatibility says Native. Overall leaves it out.",
    ],
    [
      "Each app’s user feedback sources are listed with its reports. SolidCraft’s bug tracker doesn’t count.",
    ],
  ],
  original: "solidworks",
  studies: {},
  notes: {
    "solidworks-files":
      "Ask for a STEP copy of an SLDPRT part or SLDASM assembly.",
    "ai-assistant":
      "Agent-Native’s chat could see our design but couldn’t build a part. SolidCraft’s own assistant requires its separate desktop app. SOLIDWORKS shows its assistant adding holes from a prompt and making STEP and IGES parts editable, but we couldn’t confirm it builds a whole part from a description.",
    machining:
      "SOLIDWORKS includes basic milling with a subscription and sells more advanced machining separately. SolidCraft lists machining as planned.",
    "product-renders":
      "SOLIDWORKS includes Visualize with Professional and Premium, not with the Standard plan. SolidCraft describes a built-in Render workspace.",
    interference:
      "SolidCraft found the overlap between two solids. Its STEP guide says the check skips open surfaces.",
    "glb-export":
      "SolidCraft exports color, metal and roughness. See-through parts and image textures can stop the export.",
    "flat-pattern": "Both fold sheet metal and save the flat shape as DXF.",
    "constrained-sketches":
      "We changed a sketch dimension in SolidCraft. Check the size after reopening if you edit it after extrusion.",
    "assembly-motion":
      "SOLIDWORKS calls the connections mates. SolidCraft calls them joints.",
    "dimensioned-drawings":
      "SolidCraft brought model dimensions into the drawing, but lines overlapped and automatic suggestions were unavailable.",
    "step-files":
      "SolidCraft says it can read and write STEP files. You can add features to an imported shape, but it lacks the original sketches and mates.",
    configurations: "One part can hold several sets of dimensions.",
    thickening: "Give a surface thickness so it can be made.",
    threads: "In SolidCraft we placed an M5 tapped hole. We didn’t check the spiral geometry.",
    "exploded-views": "Pull an assembly apart to show how it fits together.",
    "iges-files": "SolidCraft reopened the IGES file it exported.",
    "mesh-import": "Both bring in mesh models as a starting point.",
    "3mf-printing":
      "PrusaSlicer kept the dimensions of the 3MF plate from SolidCraft’s web app. Its hole stayed open on all 20 layers.",
  },
  questions: [
    [
      "Can I lose work in SolidCraft’s web version?",
      "**Clearing site data can delete designs saved in Firefox and Safari.** SolidCraft says a setting can keep unsaved work in the browser. Use Download design for a separate copy.",
      "How SolidCraft saves in a browser",
      "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/book/src/guide/files.md",
    ],
    [
      "Does SolidCraft upload my designs?",
      "**SolidCraft says designs stay on your computer by default**, but an online AI model or the EasyPrint slicer will receive what you send it. SolidCraft collects anonymous usage statistics once you press OK on its first notice, and you can turn them off in Privacy settings.",
      "What SolidCraft sends and when",
      "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/privacy.md",
    ],
    [
      "Why won’t the parts of my imported assembly move in SolidCraft?",
      "**SolidCraft locks an imported assembly together, and the SOLIDWORKS mates don’t carry over.** Choose Unlock Contents under Placement, then add joints between the parts that should move.",
      "How SolidCraft handles imported assemblies",
      "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/book/src/guide/files.md",
    ],
    [
      "Why does Windows warn me when I install SolidCraft?",
      "**The Windows build of SolidCraft 0.69.1 is unsigned.** If your company blocks unsigned apps, the web version needs no installation.",
      "SolidCraft’s downloads and install notes",
      "https://github.com/tangency-labs/solidcraft/releases/tag/v0.69.1",
    ],
    [
      "Can I add a missing tool to SolidCraft?",
      "**Check bed fit and Compare blanks are ready to use as mods.** You can describe a new mod or change SolidCraft’s open-source code yourself.",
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
          emphasis: "everything regenerates fairly reliably",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=46792229",
        },
        {
          text: "SolidWorks can be very handy if you need to flatten shapes for cutting with a CNC.",
          emphasis: "flatten shapes for cutting with a CNC",
          source: "Graphic Design Forum, March 14, 2026",
          href: "https://www.graphicdesignforum.com/t/bim-vs-traditional-cad-which-is-better/34261/4",
        },
        {
          text: "Solidworks is an extremely difficult CAD system to learn.",
          emphasis: "extremely difficult CAD system to learn",
          source: "Family Woodworking, March 13, 2026",
          href: "https://familywoodworking.org/forums/index.php?threads/f-360-paid-version.47182/post-568761",
        },
      ],
    },
    {
      name: "SolidCraft",
      love: "One user got a **3D model from a pencil sketch** and a short description. Another used SolidCraft to make parts to print at home.",
      miss: "One user preferred FreeCAD after running into **bugs and slowdowns** in SolidCraft, though it was the fastest of the three with one large file.",
      quotes: [
        {
          text: "I gave it a photo of a pencil sketch and a paragraph; a few minutes later I had a 3D model.",
          emphasis: "a few minutes later I had a 3D model",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50420951",
        },
        {
          text: "I've also tried out Solidcraft recently, it is impressive software but very slow and I keep running into bugs, so FreeCAD still wins for now.",
          emphasis: "very slow and I keep running into bugs",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50571969",
        },
        {
          text: "Editing stl files isn’t easy from most cad programs, but the convert options in solidcraft are the first that have made it somewhat easy.",
          emphasis: "the first that have made it somewhat easy",
          source: "Family Woodworking, November 29, 2026",
          href: "https://familywoodworking.org/forums/index.php?threads/solidcraft.47694/post-573939",
        },
        {
          text: "I've been trying it on every release, and it's making RAPID progress towards replacing Solidworks for my CAD workflows.",
          emphasis: "making RAPID progress",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50499306",
        },
      ],
    },
  ],
  credits: [{ text: "SOLIDWORKS picture: needs the Premium plan." }],
};
