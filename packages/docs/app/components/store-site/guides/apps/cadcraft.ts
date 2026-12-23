import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const cadcraft: AppGuide = {
  id: "cadcraft",
  name: "CADCraft",
  path: "/apps/reviews/cadcraft/",
  title: "CADCraft review: A free 2D drafting app compared with AutoCAD",
  description:
    "CADCraft suits personal 2D plans and PDFs. Keep AutoCAD if clients need editable DWGs, 3D models or a set of linked sheets.",
  edition: "Tested December 2026 · CADCraft 0.22.1 in a browser · Pre-alpha",
  choice: "A free, open-source AutoCAD alternative for 2D drafting",
  reason:
    "CADCraft’s browser edition can turn a DXF into a dimensioned plan and a PDF. **Keep AutoCAD if clients need editable DWGs.**",
  verdict: {
    intro:
      "CADCraft is a free 2D drafting app with a command line below the drawing. If someone sends you a DWG, the edition you choose matters.",
    good: [
      "**You can revise the drawing later.** In CADCraft’s browser edition, a saved DXF reopened with the dimensions and hatch still separate drawing objects.",
      "**You can send a black-and-white plan.** In the browser, we plotted a sheet in black without changing the colors we used to tell layers apart.",
      "**Simple scripts can save repeated typing.** A short AutoLISP routine in the browser numbered each room as we clicked it.",
    ],
    bad: [
      "**The Store edition needs DXF.** It runs in a browser. CADCraft’s documentation says it can’t open DWG or save your work automatically there.",
      "**Saving a DWG on desktop can lose objects.** CADCraft’s makers still call it pre-alpha. Ask your colleague to check a copy in AutoCAD before you switch.",
      "**Check your office tools first.** CADCraft’s notes list gaps in Visual LISP and say it can’t import AutoCAD’s binary plot styles.",
    ],
  },
  window: {
    src: "/store-preview/guides/cadcraft-review/church-plan-cadcraft.webp",
    width: 1600,
    height: 1000,
    alt: "The plan of a Roman church open in CADCraft, with tool sets on the left, layers and properties on the right and the command line at the bottom",
  },
  slides: [
    {
      src: "/store-preview/guides/cadcraft-review/church-plan-cadcraft.webp",
      alt: "A church plan in CADCraft with colored layers and the layer list open",
      caption:
        "CADCraft’s browser edition shows the DXF with the layer list on the right. The colors distinguish parts of the plan.",
      credit: {
        text: "Survey plan by Carlo Bianchini, Marika Griffo, Francesca Porfiri and Gabriele Giuliani, CC BY 4.0",
        href: "https://doi.org/10.5281/zenodo.17508809",
        license: "https://creativecommons.org/licenses/by/4.0/",
      },
    },
    {
      src: "/store-preview/guides/cadcraft-review/hatch-cadcraft.webp",
      alt: "The Hatch and Gradient dialog open over a church plan in CADCraft",
      caption:
        "In CADCraft’s browser edition, H opens the hatch dialog. Its pattern list has no preview button.",
      credit: {
        text: "Survey plan by Carlo Bianchini, Marika Griffo, Francesca Porfiri and Gabriele Giuliani, CC BY 4.0",
        href: "https://doi.org/10.5281/zenodo.17508809",
        license: "https://creativecommons.org/licenses/by/4.0/",
      },
    },
    {
      src: "/store-preview/guides/cadcraft-review/sheet-cadcraft.webp",
      alt: "The church plan placed on a sheet layout in CADCraft",
      caption:
        "A view of the church plan on a sheet in CADCraft’s browser edition. The dimensions and hatching appear on the sheet.",
      credit: {
        text: "Survey plan by Carlo Bianchini, Marika Griffo, Francesca Porfiri and Gabriele Giuliani, CC BY 4.0",
        href: "https://doi.org/10.5281/zenodo.17508809",
        license: "https://creativecommons.org/licenses/by/4.0/",
      },
    },
    {
      src: "/store-preview/guides/autocad/office-plan-autocad.webp",
      alt: "An office floor plan in AutoCAD for Mac with rows of desks, green chairs selected, and a palette of repeated shapes on the right",
      caption:
        "Autodesk’s picture of AutoCAD for Mac 2027 shows a different drawing. Repeated chairs are selected in an office plan beside the Detect palette.",
      source:
        "https://help.autodesk.com/cloudhelp/2027/ENU/AutoCAD-MAC-WhatsNew/files/GUID-81FF4C76-6077-4D2B-9081-250BDBEA645D.htm",
      width: 1186,
      height: 668,
    },
  ],
  headline: "Which AutoCAD commands carry over to CADCraft?",
  body: "In CADCraft’s browser edition, **DLI added a dimension, H opened the hatch dialog and Z followed by E fit the drawing on screen**. Drafting tools sit on the left. If you usually work from the AutoCAD ribbon, look in CADCraft’s menus or type the command instead.",
  result:
    "After we saved a DXF in CADCraft’s browser edition and reopened it there, the new dimensions and hatch were still drawing objects. You can pick up the plan without redrawing those marks.",
  snag: "A familiar command can still behave differently. Typing CLAYER in CADCraft’s browser edition returned an error asking for a name. If you rely on typed settings, try your usual shortcuts before switching.",
  comparison: "Features",
  tradeoff:
    "**A sheet and a sheet set are different jobs.** We put a plan on one sheet in CADCraft’s browser edition. CADCraft’s notes say it lacks AutoCAD’s Sheet Set Manager for organizing sheets across drawings and eTransmit for collecting the linked files. You’ll need to gather those files yourself.",
  compatibility: {
    heading: "Can a colleague carry on in AutoCAD?",
    body: "Keep the original DWG. **Ask your colleague to open a copy in AutoCAD, switch between layouts and check that your edits are still there.** In one report, AutoCAD opened a DWG saved by CADCraft but couldn’t switch layouts. If you agree to exchange DXF instead, run the same checks.\n\nCADCraft’s desktop app opened the church DWG for our comparison. Its makers warn that large or 3D drawings can fail to open and saving can drop objects. They say a desktop quick save prompts before overwriting a DWG and keeps a backup. We haven’t checked a return file in AutoCAD. The browser edition we used for this review can’t open or save DWG.",
    evidence: {
      label: "Read the report about switching layouts in AutoCAD",
      href: "https://github.com/storytold/cadcraft/issues/3451",
    },
  },
  stories: [
    {
      kind: "images",
      id: "dimensions-and-hatches",
      heading: "Can CADCraft keep dimensions and hatches in a DXF?",
      body: "Yes, when we reopened the file in CADCraft’s browser edition. **The hatch filled the area and left both openings clear.** It and the dimensions remained separate objects in the saved DXF.\n\nCADCraft’s notes list fewer patterns than AutoCAD and no preview in the hatch dialog. Check the fill on the plan before you use it across a sheet.",
      images: [
        {
          label: "CADCraft in a browser",
          src: "/store-preview/guides/cadcraft-review/hatch-cadcraft.webp",
          alt: "CADCraft’s hatch dialog beside the hatched area in the church plan",
        },
      ],
      credit: [
        {
          text: "Plan of Sant'Andrea della Valle by Carlo Bianchini, Marika Griffo, Francesca Porfiri and Gabriele Giuliani",
          href: "https://doi.org/10.5281/zenodo.17508809",
        },
        ", ",
        {
          text: "CC BY 4.0",
          href: "https://creativecommons.org/licenses/by/4.0/",
        },
        ". We cropped the plan and added the annotations shown.",
      ],
    },
    {
      kind: "images",
      id: "print-ready-pdf",
      heading: "Can CADCraft make a print-ready PDF?",
      body: "Yes. In CADCraft’s browser edition, we put the plan on a sheet and selected monochrome.ctb. **The PDF came out in black even though the drawing used colored layers.**\n\nCADCraft’s documentation says it can’t print directly or import your office’s binary CTB or STB files. Check line weights in the PDF, print at actual size and measure a known distance on paper.",
      images: [
        {
          label: "CADCraft in a browser, sheet",
          src: "/store-preview/guides/cadcraft-review/sheet-cadcraft.webp",
          alt: "A colored church plan on a sheet in CADCraft",
        },
        {
          label: "CADCraft in a browser, PDF",
          src: "/store-preview/guides/cadcraft-review/pdf-cadcraft.webp",
          alt: "The same church plan as a black and white PDF made by CADCraft",
          width: 1600,
          height: 1000,
        },
      ],
      credit: [
        {
          text: "Plan of Sant'Andrea della Valle by Carlo Bianchini, Marika Griffo, Francesca Porfiri and Gabriele Giuliani",
          href: "https://doi.org/10.5281/zenodo.17508809",
        },
        ", ",
        {
          text: "CC BY 4.0",
          href: "https://creativecommons.org/licenses/by/4.0/",
        },
        ". We cropped the plan and added the annotations shown.",
      ],
    },
    {
      kind: "images",
      id: "autolisp",
      heading: "Can CADCraft run AutoLISP routines?",
      body: "Some do. We dropped a LISP file into CADCraft’s browser window and **numbered eight rooms by clicking them in order**. That saves typing a label for every room.\n\nA routine that called vlax-get-acad-object stopped on an unknown function. CADCraft’s notes list Visual LISP, custom dialogs written in DCL and reactors as unsupported, so try your office’s routines before switching.",
      images: [
        {
          label: "CADCraft in a browser",
          src: "/store-preview/guides/cadcraft-review/room-tags-cadcraft.webp",
          alt: "Eight side rooms of a church numbered by an AutoLISP routine in CADCraft",
        },
      ],
      credit: [
        {
          text: "Plan of Sant'Andrea della Valle by Carlo Bianchini, Marika Griffo, Francesca Porfiri and Gabriele Giuliani",
          href: "https://doi.org/10.5281/zenodo.17508809",
        },
        ", ",
        {
          text: "CC BY 4.0",
          href: "https://creativecommons.org/licenses/by/4.0/",
        },
        ". We cropped the plan and added the annotations shown.",
      ],
    },
  ],
  takeaway:
    "**Try CADCraft for personal 2D plans you share as PDFs.** Ask for a DXF if you use the Store edition, and save often. If a colleague needs an editable copy, agree on the format and have them check a sample first.\n\n**Keep AutoCAD for client DWGs, 3D modeling or multi-drawing sheet sets.** Keep it too if a routine you depend on needs Visual LISP.",
  feedback:
    "We opened a DWG in CADCraft 0.22.1 on desktop and used its command-line tool to make a DXF and a sheet layout. The feature marks combine the desktop app and the browser edition. In the browser edition we used a cropped copy of that DXF, which CADCraft had converted itself, to check hatches, sheet layouts, plot styles, 3D tools and saving and reopening DXF. In the browser we also numbered rooms with AutoLISP and tried a Visual LISP call that failed. Other feature rows and the limits on saving DWG come from documentation and public source code. We used Autodesk’s documentation for AutoCAD. Each feature counts equally, with half credit for partial support. AutoCAD sets the DWG standard by definition. We didn’t measure return compatibility or speed, so CADCraft has no compatibility grade and neither app has a speed grade. Development measures the share of full months with a public release since launch, up to twelve months. Bug reports don’t count toward user feedback.",
  original: "autocad",
  studies: {},
  notes: {
    "dwg-files":
      "We opened a DWG in CADCraft for desktop. Its makers warn that large or 3D drawings may fail to open and that saving can drop objects. The Store edition runs in a browser and uses DXF instead.",
    hatches:
      "In CADCraft’s browser edition we filled a room and left two openings clear. Its makers list fewer patterns than AutoCAD and no preview in the hatch dialog.",
    "reusable-blocks":
      "Edit a block in CADCraft and its copies update. You can adjust an existing dynamic block, such as a door that flips direction, but you can’t create one.",
    "object-snaps":
      "CADCraft’s documentation lists endpoint, midpoint, center and intersection snaps. It has no 3D snaps.",
    "3d-modeling":
      "CADCraft’s browser edition showed disabled solid tools and didn’t recognize BOX. Its documentation rules out 3D modeling.",
    "layer-controls":
      "AutoCAD and CADCraft let you hide, isolate or lock a layer.",
    "dimension-styles":
      "AutoCAD and CADCraft both save named dimension styles.",
    "sheet-layouts":
      "AutoCAD and CADCraft support scaled views. We put the plan on a sheet in CADCraft’s browser edition and made a separate layout with its command-line tool.",
    "linked-drawings":
      "CADCraft’s desktop app can attach, reload and unload a drawing. It forgets which ones you unloaded when you close the drawing. The browser edition can’t load linked drawings.",
    "dxf-files":
      "CADCraft’s browser edition reopened our saved DXF with its dimensions and hatch intact. Its documentation says that when several arrows lead to one note, their separate connecting lines become one. It can save DXF 2000 through 2018, but not the old R12 version.",
    "grid-and-circle-copies":
      "AutoCAD and CADCraft let you change the number and spacing of copies in a grid or circle.",
  },
  questions: [
    [
      "Does CADCraft save my work automatically?",
      "**Only on desktop, according to CADCraft’s notes.** Desktop autosave files use DXF. In the browser, save a DXF often so a closed tab doesn’t cost you the afternoon.",
      "CADCraft's known gaps",
      "https://github.com/storytold/cadcraft/blob/v0.22.1/docs/gaps.md",
    ],
    [
      "Does CADCraft run on Linux?",
      "**Yes.** CADCraft lists Linux as a desktop option. If you work in a browser instead, ask for a DXF copy of any DWG you receive.",
      "CADCraft’s desktop downloads",
      "https://github.com/storytold/cadcraft/releases/tag/v0.22.1",
    ],
    [
      "Can I use my AutoCAD fonts in CADCraft?",
      "**Check the font files.** CADCraft’s format notes say its desktop app can find SHX files beside the drawing. In the browser, open the SHX files in CADCraft and check that the notes fit before plotting.",
      "CADCraft’s font support",
      "https://github.com/storytold/cadcraft/blob/v0.22.1/docs/file-format-parity.md",
    ],
    [
      "What does pre-alpha mean for CADCraft?",
      "**Its makers don't think it's ready for real work yet.** They keep a public list of what has to be fixed first. Opening and saving DWG safely is on it.",
      "What CADCraft still has to fix",
      "https://github.com/storytold/cadcraft/blob/v0.22.1/docs/roadmap.md",
    ],
    [
      "Can I add a missing tool to CADCraft?",
      "**A mod adds a tool to the app.** Group circles sorts holes by size and layer. Total paths adds up line lengths for an estimate.",
      "What mods are",
      "/apps/mods",
    ],
  ],
  reports: [
    {
      name: "AutoCAD",
      love: "AutoCAD users describe drawing from the keyboard and automating repeated work with AutoLISP.",
      miss: "Learning the commands can take time. Users disagree on how often AutoCAD crashes.",
      quotes: [
        {
          text: "I personally love the keyboard/commandline integration of AutoCAD, makes for an efficient and 'tactile' workflow",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=38884667",
        },
        {
          text: "I use it everyday and almost zero issues.",
          source: "Bluesky, 2024",
          href: "https://bsky.app/profile/f700es.bsky.social/post/3lbibcyxaqs23",
        },
        {
          text: "I tried learning the basics of AutoCAD but after 2 days of tutorials I still felt overwhelmed.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=46338806",
        },
        {
          text: "I wish they would make an AutoCAD that doesn't crash five times a day, and by they I mean Autodesk!",
          source: "Bluesky, 2025",
          href: "https://bsky.app/profile/tigerinpearls.bsky.social/post/3lf6ik5gijk2r",
        },
      ],
    },
    {
      name: "CADCraft",
      love: "A CADCraft user chose it for personal projects. Another describes drawing through an AI agent.",
      miss: "One user could open a DWG saved by CADCraft in AutoCAD but couldn’t switch layouts. Another reported trouble reading labels when zoomed out in CADCraft.",
      quotes: [
        {
          text: "It's now my daily driver for my own projects",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50802425",
        },
        {
          text: "I drive it through the MCP bridge, and the agent-first approach is exactly what our profession is missing.",
          source: "GitHub, 2026, on using an AI agent",
          href: "https://github.com/storytold/cadcraft/issues/748",
        },
        {
          text: "Drawings with several layouts saved by CADCraft as DWG open in AutoCAD 2026, but switching between layouts stops working. In CADCraft the same file works.",
          source: "GitHub, 2026",
          href: "https://github.com/storytold/cadcraft/issues/3451",
        },
        {
          text: "A lack of anti-aliasing makes the text labels quite illegible quite quickly.",
          source: "GitHub, 2026, on zooming out",
          href: "https://github.com/storytold/cadcraft/issues/3098",
        },
      ],
    },
  ],
};
