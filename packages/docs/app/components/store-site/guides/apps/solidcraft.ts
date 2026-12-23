import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const solidcraft: AppGuide = {
  id: "solidcraft",
  name: "SolidCraft",
  path: "/apps/reviews/solidcraft/",
  title: "SolidCraft review: A free 3D design app compared with SOLIDWORKS",
  description:
    "SolidCraft suits new parts for 3D printing. Keep SOLIDWORKS if you need to edit existing sketches and assemblies or plan machining.",
  edition:
    "Tested December 2026 · SolidCraft 0.69.1 in a browser · First released October 2026",
  choice: "A free, open-source SOLIDWORKS alternative for new parts",
  reason:
    "SolidCraft is free, and its documentation lists the tools to take a new part from sketch to drawing or print file. **Parts you already have in SOLIDWORKS only come across as finished shapes**, so it suits new work best.",
  verdict: {
    intro:
      "SolidCraft works the way SOLIDWORKS users expect: build a part in steps, then go back and change any of them. It’s strongest on parts that start in SolidCraft. Parts that started somewhere else need a careful look before you rely on them.",
    good: [
      "**Change one size and the part follows.** In SolidCraft’s web version, we rounded three corners of a sample enclosure, then made it half as long again. The rounded corners, the lip and the snap clip all came along.",
      "**You get the drawing as well as the model.** SolidCraft’s web version laid out four views of a robotic hand on one sheet and listed every part with its quantity. A supplier can read that without opening the 3D file.",
      "**You can bring your own AI assistant.** SolidCraft’s documentation says its desktop chat works with tools such as Claude Code or Codex. Users report making parts with AI in SolidCraft. We haven’t tried it.",
      "**It’s free, with no paid plan above it.** SolidCraft runs on Mac, Windows, Linux and in a browser, and the web version opens without an account. SOLIDWORKS is made for Windows, and its Standard plan is $2,820 a year.",
    ],
    bad: [
      "**It can’t open SOLIDWORKS files.** You’ll need a STEP copy of each part. That gives SolidCraft the finished shape, without the sketches, features or mates you’d want to edit.",
      "**Imports can arrive damaged.** When we opened a STEP file of that hand in the web version, a finger part came in as open surfaces, five faces were missing and another part needed repair. SolidCraft does warn you, but only with a small yellow triangle.",
      "**The web version leaves things out.** SolidCraft’s AI chat and its one-click handoff to the slicer on your computer both need the desktop app. The web version also doesn’t keep unsaved work unless you turn that on.",
      "**It’s only a few months old.** SolidCraft first came out in October 2026. Machining is still planned, and some users report bugs and slow rebuilds. Keep copies of anything that matters.",
    ],
  },
  window: {
    src: "/store-preview/guides/solidworks/hand-solidcraft.webp",
    width: 1600,
    height: 1000,
    alt: "A white and black robotic hand open in SolidCraft, with its named parts listed on the left and the assembly tools along the top",
  },
  slides: [
    {
      src: "/store-preview/guides/solidworks/hand-solidcraft.webp",
      alt: "A robotic hand made of many parts, open in SolidCraft’s web version",
      caption:
        "A robotic hand in SolidCraft’s web version, with its named parts listed on the left.",
      credit: {
        text: "Robotic hand SW-RH5 by Schutawill – schutawill.com, CC BY 4.0",
        href: "https://www.schutawill.com/en/library/",
        license: "https://creativecommons.org/licenses/by/4.0/",
      },
    },
    {
      src: "/store-preview/guides/solidcraft-review/drawing-solidcraft.webp",
      alt: "A drawing sheet in SolidCraft with four views of a robotic hand, a parts list and a title block",
      caption:
        "SolidCraft’s web version laid out four views with a parts list and title block. You still add the dimensions a shop needs.",
      credit: {
        text: "Robotic hand SW-RH5 by Schutawill – schutawill.com, CC BY 4.0",
        href: "https://www.schutawill.com/en/library/",
        license: "https://creativecommons.org/licenses/by/4.0/",
      },
    },
    {
      src: "/store-preview/guides/solidcraft-review/mouse-settings-solidcraft.webp",
      alt: "SolidCraft’s navigation settings with the SolidWorks mouse mapping chosen",
      caption:
        "Pick SolidWorks in SolidCraft’s mouse settings and dragging with the middle button turns the model.",
    },
    {
      src: "/store-preview/guides/solidworks/control-panel-solidworks.webp",
      alt: "A machine control panel in SOLIDWORKS with its small fasteners selected in blue",
      caption:
        "SOLIDWORKS 2026 picking out every small part in a control panel at once. SOLIDWORKS’ own picture.",
      source:
        "https://blogs.solidworks.com/products/solidworks/whats-new-in-solidworks-2026-design",
      width: 800,
      height: 450,
    },
    {
      src: "/store-preview/guides/solidworks/wiring-solidworks.webp",
      alt: "Cables routed through a see-through electronics enclosure in SOLIDWORKS",
      caption:
        "Routing cables through an enclosure in SOLIDWORKS 2026. This needs the Premium plan, $4,716 a year. SOLIDWORKS’ own picture.",
      source:
        "https://blogs.solidworks.com/products/solidworks/whats-new-in-solidworks-2026-design",
      width: 800,
      height: 450,
    },
  ],
  originalLead:
    "/store-preview/guides/solidworks/control-panel-solidworks.webp",
  headline: "How familiar will it feel after SOLIDWORKS?",
  body: "Your mouse hand will settle in first. **Choose the SolidWorks setting and the middle button turns the model**, with Shift to zoom and Ctrl to pan. SolidCraft also has a tab for each kind of work along the top and a list of parts on the left. The steps that made a part sit in a row along the bottom, where SOLIDWORKS stacks them in its feature tree.\n\nThe keyboard takes longer. SolidCraft’s SolidWorks keyboard profile changes a single key: F fits the model on screen instead of rounding an edge. SolidCraft’s documentation says the view shortcuts, Ctrl+1 to Ctrl+8, already match. Expect to relearn most others or set your own.",
  result:
    "Once you have a part, SolidCraft’s web version covers what comes next. You can resize it, round its edges, put it on a drawing and save it for a supplier or a printer. We started from a SolidCraft sample, so sketch one of your own parts before you decide.",
  snag: "Read the numbers on a SolidCraft drawing before you send it. On a box with rounded corners, SolidCraft’s web version measured only the straight stretch between them when we clicked the long edge. Tick “Overall size of the part” to get the full length.",
  comparison: "Features",
  tradeoff:
    "**SolidCraft lists most of what a new part needs**: sheet metal, threads, lofts, assemblies with joints, drawings and product renders. SOLIDWORKS keeps renders for its more expensive plans. In return, SOLIDWORKS opens its own files and includes basic milling with a subscription. SolidCraft does neither.",
  compatibility: {
    heading: "Can I bring my SOLIDWORKS parts with me?",
    body: "Their shapes, yes. Their history, no. SolidCraft can’t open SLDPRT or SLDASM files, so export a STEP copy from SOLIDWORKS first. **SolidCraft’s documentation says you can add new features to an imported part**, but the original sketches, features and mates stay behind in SOLIDWORKS.\n\nIn SolidCraft’s web version, an assembly we opened kept its part names, colors and structure. It moved as one piece. SolidCraft’s documentation says you can right-click it, choose Unlock Contents under Placement, then add the joints again. The documentation also says SolidCraft offers to turn SOLIDWORKS parts upright if they open on their side.\n\n**Look for a yellow triangle after every import.** Point at it and SolidCraft lists any faces it lost and any parts that need repair. The robotic hand we opened in the web version had both problems, even though it looked fine on screen. That file didn’t come from SOLIDWORKS, so yours may do better or worse. Keep your SOLIDWORKS originals either way.",
    evidence: {
      label: "See which files SolidCraft opens and saves",
      href: "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/book/src/guide/files.md",
    },
  },
  stories: [
    {
      kind: "images",
      id: "change-a-size-later",
      heading: "Can I change a size without starting over?",
      body: "Yes. SolidCraft keeps every step, so you can open the list of dimensions, type a new length and watch the part rebuild. **In the web version, this enclosure kept its rounded corners, lip and snap clip when we made it longer**, and it took a beveled bottom edge afterward.\n\nThat was a simple box. People making harder shapes have had more trouble. In October, one said beveled edges made SolidCraft unusable for them. In December, another waited 8 to 10 minutes for some rounded and beveled edges to finish. If your parts have a lot of those, try your hardest one before you commit.",
      images: [
        {
          label: "SolidCraft, rounding the corners",
          src: "/store-preview/guides/solidcraft-review/rounded-corner-solidcraft.webp",
          alt: "A small gray enclosure in SolidCraft with its corner edges selected in blue and a 4 mm radius typed in",
        },
        {
          label: "SolidCraft, made longer",
          src: "/store-preview/guides/solidworks/resized-solidcraft.webp",
          alt: "The same enclosure in SolidCraft, now longer, with its corners still rounded",
        },
      ],
      credit: [
        "The enclosure is one of SolidCraft’s own sample designs, changed by us.",
      ],
    },
    {
      kind: "images",
      id: "check-parts-for-overlaps",
      heading: "Will it tell me if two parts collide?",
      body: "Yes, as long as the parts are solid. SolidCraft’s Interference tool lists overlaps and the gap from each part to its nearest neighbor. You can also slice through an assembly and look inside.\n\n**Scroll to the end of the list before you call it clear.** On the robotic hand, SolidCraft’s web version found no overlaps among the pairs it could check. Below that sat 33 pairs it couldn’t. Most involved a finger part that SolidCraft’s web version couldn’t turn into a solid. The rest involved the forearm, which was already open in the file. SOLIDWORKS has a collision check too, which we haven’t run.",
      images: [
        {
          label: "SolidCraft, cut open",
          src: "/store-preview/guides/solidworks/section-solidcraft.webp",
          alt: "A robotic hand sliced lengthwise in SolidCraft, showing the hollow forearm and the parts inside the fingers",
        },
        {
          label: "SolidCraft, checking the gaps",
          src: "/store-preview/guides/solidworks/clearance-solidcraft.webp",
          alt: "SolidCraft’s Interference panel beside the robotic hand, with a group of pairs marked as could not be checked",
        },
        {
          label: "SolidCraft, import warning",
          src: "/store-preview/guides/solidworks/import-warning-solidcraft.webp",
          alt: "SolidCraft’s import warning, saying 24 of 26 parts came in as solids and five faces are missing",
        },
      ],
      credit: [
        {
          text: "Robotic hand SW-RH5 by Schutawill – schutawill.com",
          href: "https://www.schutawill.com/en/library/",
        },
        {
          text: "CC BY 4.0",
          href: "https://creativecommons.org/licenses/by/4.0/",
        },
      ],
    },
    {
      kind: "images",
      id: "build-with-ai",
      heading: "Can AI build a part for me?",
      body: "In the desktop app, yes, according to SolidCraft’s documentation. You connect an assistant you already use, such as Claude Code or Codex, or a model running on your own computer. SolidCraft doesn’t include one or sell you one. **The assistant uses the same tools you do**, so you can change its work by hand afterward, and each request can be undone in one step.\n\nSOLIDWORKS has an assistant too, and says it turns prompts and images into geometry. We haven’t tried either one. People who’ve used AI with SolidCraft are full of praise: one gave it a photo of a pencil sketch, and another got a snack dispenser that fit their shelves. SolidCraft’s web version has the settings page, but the chat itself won’t run there.",
      images: [
        {
          label: "SolidCraft, assistant settings in a browser",
          src: "/store-preview/guides/solidcraft-review/assistant-solidcraft.webp",
          alt: "SolidCraft’s assistant settings in a browser, with a note that the agent chat needs the desktop app",
        },
      ],
      credit: [
        {
          text: "Robotic hand SW-RH5 by Schutawill – schutawill.com",
          href: "https://www.schutawill.com/en/library/",
        },
        {
          text: "CC BY 4.0",
          href: "https://creativecommons.org/licenses/by/4.0/",
        },
      ],
    },
    {
      kind: "images",
      id: "3d-printing",
      heading: "Can I design parts for 3D printing?",
      body: "Yes. SolidCraft’s web version saves 3MF and STL files that you open in your slicer. **The STL it saved for this enclosure had no gaps in its surface and was the right size.**\n\nSolidCraft’s documentation says the desktop app can also send a part straight to a slicer on your computer. The web version can only send it to EasyPrint, an online slicer from Printables. That uploads your part and needs a Printables sign-in.",
      images: [
        {
          label: "SolidCraft, saving for a printer",
          src: "/store-preview/guides/solidcraft-review/print-file-solidcraft.webp",
          alt: "An enclosure selected in blue in SolidCraft, with the Save As Mesh panel set to 3MF",
        },
      ],
      credit: [
        "The enclosure is one of SolidCraft’s own sample designs, changed by us.",
      ],
    },
  ],
  takeaway:
    "**Switch if most of your work starts from an empty screen.** SolidCraft suits enclosures, brackets, printed parts and small assemblies, especially on a Mac or Linux. If you only want SOLIDWORKS for a hobby, compare it with the Makers edition first. It costs $48 a year. The desktop edition requires Windows, and a browser option is available. Commercial SOLIDWORKS can’t open native Makers files, but you can share a STEP export.\n\n**Stay with SOLIDWORKS if other people send you its files**, if you look after assemblies that already live there, or if you need machining today. You can still keep SolidCraft beside it for new parts. It costs nothing to find out which side of that line your work falls on.",
  feedback:
    "The features grade checks SOLIDWORKS and SolidCraft against the same list. In SolidCraft’s web version, we opened and saved STEP files, moved a hinge, checked an assembly for overlaps, made drawings and saved a 3MF. We didn’t draw a part from scratch. The other SolidCraft rows, and every SOLIDWORKS row, come from the makers’ documentation. User feedback comes from posts on Hacker News and Bluesky, plus Capterra and TrustRadius for SOLIDWORKS. SolidCraft’s bug tracker doesn’t count. SOLIDWORKS sets the standard for its own formats. Its Compatibility A is an unmeasured reference grade. Compatibility isn’t graded for SolidCraft, because we couldn’t open its files in SOLIDWORKS. It needs a Windows computer that we don’t have. Speed hasn’t been measured for either. SolidCraft is new, so its development grade rests on very little history. We couldn’t confirm enough SOLIDWORKS release dates to grade its development.",
  original: "solidworks",
  studies: {},
  notes: {
    "solidworks-files":
      "SolidCraft can’t open SLDPRT or SLDASM files. Export a STEP copy from SOLIDWORKS first.",
    "ai-assistant":
      "SolidCraft documents a desktop chat panel that uses your own assistant. Users report modeling with AI in SolidCraft. We haven’t tried it. SOLIDWORKS says its assistant turns prompts and images into geometry. Its examples include adding holes from a description and turning STEP and IGES files into editable parts, but we couldn’t confirm that it builds a whole part from a description.",
    machining:
      "SOLIDWORKS includes basic milling with a subscription and sells more advanced machining separately. SolidCraft lists machining as planned.",
    "product-renders":
      "SOLIDWORKS includes Visualize with Professional and Premium, not with the Standard plan. SolidCraft includes rendering.",
    interference:
      "SolidCraft can’t check a part that came in as open surfaces. It lists those pairs separately, under the rest.",
    "glb-export":
      "SolidCraft exports color, metal and roughness. See-through parts and image textures can stop the export.",
    "flat-pattern": "Both fold sheet metal and save the flat shape as DXF.",
    "constrained-sketches": "Change a dimension and the part rebuilds.",
    "assembly-motion":
      "SOLIDWORKS calls the connections mates. SolidCraft calls them joints.",
    "dimensioned-drawings":
      "Both make drawing sheets with several views, dimensions and a parts list.",
    "step-files":
      "STEP carries the finished shape, not the steps behind it. SolidCraft warns you when part of an import is damaged.",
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
      "**Yes, if you ignore the warning when you close the tab.** SolidCraft can keep a copy of your unsaved work, but that starts switched off. Turn on “Keep unsaved work in this browser” under Preferences, General. In Firefox and Safari, saved designs also live inside the browser, so clearing your site data can delete them. Use File, Download design to keep your own copy.",
      "How SolidCraft saves in a browser",
      "https://github.com/tangency-labs/solidcraft/blob/v0.69.1/docs/book/src/guide/files.md",
    ],
    [
      "Does SolidCraft upload my designs?",
      "**Not unless you use something online.** SolidCraft’s documentation says your designs stay on your computer. An online AI model or the EasyPrint slicer will receive what you send it. SolidCraft also collects anonymous usage statistics once you press OK on its first notice, and you can turn them off under Preferences, Privacy.",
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
      "**The Windows app isn’t signed yet**, so Windows may say it protected your PC. SolidCraft’s download page explains how to continue. If your company blocks unsigned apps, the web version needs no installation.",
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
      love: "**Change one dimension and the whole part follows.** People also praise how much SOLIDWORKS can do, and how quickly a part comes together once you know it.",
      miss: "**Fewer crashes.** Users also describe losing work and struggling with file versions.",
      quotes: [
        {
          text: "Then you just change a value (sketch dimension or global constant), hit rebuild, and everything regenerates fairly reliably.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=46792229",
        },
        {
          text: "Solidworks (3D CAD) will crash on you in a heartbeat.",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/jleep86.blacksky.app/post/3mit5fzuc522d",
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
      love: "**Describing a part to an AI assistant and getting a model back.** People also call SolidCraft light and easy to pick up, especially if they know Fusion.",
      miss: "**Rounded and beveled edges they can count on.** Some people also run into bugs, or wait a long time for heavy features to rebuild.",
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
};
