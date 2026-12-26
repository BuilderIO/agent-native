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
  choice: "A free, open-source SOLIDWORKS alternative for new parts",
  reason:
    "SolidCraft documents tools for designing parts to print. Its own sketches can be revised, while a STEP copy from SOLIDWORKS leaves sketches and mates behind.",
  verdict: {
    intro:
      "**SolidCraft is a free 3D design app for people who want to sketch a part, adjust its dimensions and print it.** Keep SOLIDWORKS if you need to change a supplier’s original sketches or the way parts move together.",
    good: [
      "**Use your own slicer.** SolidCraft can export STL and 3MF files.",
      "**Give the shop a drawing.** Put several views of a part and their dimensions on one sheet.",
      "**Users report making parts with AI.** The desktop chat works with Claude Code and Codex.",
    ],
    bad: [
      "**You’ll need a STEP copy.** None of our native SOLIDWORKS parts opened, and SolidCraft has no documented way to open assemblies either.",
      "**You’ll need the desktop app for AI chat or a direct connection to your slicer.** In a browser, export a file for your slicer instead.",
      "**You’ll need another tool for milling.** SOLIDWORKS includes basic milling with a subscription, while SolidCraft lists machining on its roadmap.",
    ],
  },
  opensWithClip: true,
  slides: [],
  headline: "How familiar will SolidCraft feel if I use SOLIDWORKS?",
  body: "**Looking around a part will feel familiar.** You can drag to turn the model, as we did with this plate, but you’ll need to learn a different way to connect parts in an assembly.",
  result:
    "SolidCraft’s shortcut guide lists the same Ctrl+1 through Ctrl+8 view shortcuts as SOLIDWORKS. Choose the SolidWorks keyboard profile if you want F to fit the model on screen instead of rounding an edge.",
  snag: "SolidCraft uses joints where SOLIDWORKS uses mates. A STEP copy leaves the original mates behind, so you’ll need to set up the movement again.",
  comparison: "Features",
  tradeoff:
    "**SolidCraft includes a workspace for rendering your model.** In SOLIDWORKS you need Professional or Premium for Visualize.",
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
            { status: "missing", text: "Refused all 10 tried, opening only" },
            "SolidCraft opened none of our 10 parts (.sldprt). For parts and assemblies (.sldasm), save a STEP copy while you still have SOLIDWORKS.",
          ],
        },
        {
          app: "STEP copy in, then edit",
          cells: [
            { status: "partial", text: "Shape editable, history left behind" },
            "You can add features to the imported shape, but the original sketches and mates don’t come across. Parts of an assembly start out locked together, so unlock them and add joints where you need movement.",
          ],
        },
        {
          app: "Part out for printing (STL/3MF)",
          cells: [
            { status: "verified", text: "Documented export" },
            "Check the size in your slicer before printing. We haven’t tested either export.",
          ],
        },
        {
          app: ".sc file from the web version (Mac)",
          cells: [
            { status: "verified", text: "Reopens as solid body" },
            "In Agent-Native, ⌘S saves inside SolidCraft, so use Download design to keep a .sc file on your Mac. The solid body was still there when we reopened our file.",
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
      id: "revise-a-part",
      heading: "How much can I change without redrawing a part?",
      blocks: [
        {
          text: [
            "**If you designed the part in SolidCraft, change a dimension in the sketch and the part rebuilds.** For a mounting plate, that might mean widening a bolt hole or moving it farther from the edge.",
          ],
        },
        {
          text: [
            "SolidCraft’s ",
            {
              text: "modeling guide",
              href: "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/book/src/guide/features.md",
            },
            " describes how to model the spiral of a thread and give a surface thickness to make a solid. If you sell a bracket in several sizes, you can keep different sets of dimensions in one design.",
          ],
        },
        {
          text: [
            "**With an assembly, check how the parts move together.** A STEP copy gives you the shapes without the sketches or mates, so unlock the parts and add joints wherever they should slide or turn.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "build-with-ai",
      heading: "How much modeling can you hand to an AI assistant?",
      blocks: [
        {
          text: [
            "**You can ask for a first draft in the desktop app.** One user gave Codex a photo of a pencil sketch and a paragraph and got a 3D model back.",
          ],
        },
        {
          text: [
            "SolidCraft’s ",
            {
              text: "desktop guide",
              href: "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/agent-chat.md",
            },
            " lists Claude Code, Codex and local models and says you can undo a whole request. We haven’t tried the assistant ourselves, so check the dimensions before you make the part.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "inspect-a-section",
      heading: "Can I see inside a part before I print it?",
      blocks: [
        {
          text: [
            "**Yes, a section view lets you inspect a slice through the part.** The stripes on this bearing plate show where the cut passes through solid material.",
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
            "Use the cut to check how far a hole extends. To tell whether a bolt will fit, check the diameter too.",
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
            "**Export an STL or 3MF file and check its dimensions in your slicer.** We checked the export options in SolidCraft’s documentation but haven’t tried either format ourselves.",
          ],
        },
        {
          text: [
            "SolidCraft’s ",
            {
              text: "file guide",
              href: "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/book/src/guide/files.md",
            },
            " says sending the part straight to a slicer on your computer requires the desktop app. EasyPrint uploads the part to an online slicer and needs a Printables sign-in.",
          ],
        },
        {
          text: [
            "**Choose the parts you want to print together.** Only the selected body goes into this 3MF file, so select the other pieces too if you want them on the same print bed.",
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
      ],
      credit: [
        "SolidCraft (MIT or Apache-2.0). We modified SolidCraft’s built-in “Plastic Enclosure” sample.",
      ],
    },
  ],
  takeaway:
    "**Try SolidCraft for new parts you plan to print.** Start with an enclosure or bracket, change a dimension and check the drawing before sending it out.\n\nFor hobby projects, SOLIDWORKS also offers a $48 yearly Makers edition. Commercial SOLIDWORKS can’t open native Makers files.\n\n**Keep SOLIDWORKS if customers need to revise your sketches or assemblies.** A STEP copy leaves the design history behind.\n\nIf you need to plan cuts for a mill, SOLIDWORKS includes basic milling with a subscription. FreeCAD is a free option for that job.",
  feedback:
    "We compared the makers’ documentation for SolidCraft 0.69.1 and SOLIDWORKS Design Standard. We also reopened a .sc design from the web version on a Mac.",
  method: [
    [
      "Without plugins, SolidCraft 0.73.0 on Linux opened our STEP control file but none of the 10 verified .sldprt parts. We checked opening only.",
    ],
    [
      "We saved the section view in SolidCraft 0.62.0. The mesh export picture shows the choices in 0.69.1. Both pictures come from the web app.",
    ],
    [
      "SOLIDWORKS gets full marks for its own format in the Overall grade. We didn’t test it separately.",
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
      "Users describe making parts with AI in SolidCraft, but we haven’t tried its desktop chat. SOLIDWORKS shows its assistant adding holes from a prompt and making STEP and IGES parts editable, but we couldn’t confirm it builds a whole part from a description.",
    machining:
      "SOLIDWORKS includes basic milling with a subscription and sells more advanced machining separately. SolidCraft lists machining as planned.",
    "product-renders":
      "SOLIDWORKS includes Visualize with Professional and Premium, not with the Standard plan. SolidCraft includes the Render workspace.",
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
      "SolidCraft can read and write STEP files. You can add features to an imported shape, but it lacks the original sketches and mates.",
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
      "**Clearing site data can delete designs saved in Firefox and Safari.** Even if you turn on the setting to keep unsaved work in the browser, use Download design to keep a separate copy.",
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
