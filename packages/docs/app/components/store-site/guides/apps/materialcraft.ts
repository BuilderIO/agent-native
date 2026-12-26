import { materialcraftAtomic } from "../clips";
import { substance3dDesignerPerformance } from "../substance-3d-designer-performance";
import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const materialcraft: AppGuide = {
  id: "materialcraft",
  name: "MaterialCraft",
  path: "/apps/reviews/materialcraft/",
  title:
    "MaterialCraft review: A free app for making 3D materials, compared with Substance 3D Designer",
  description:
    "MaterialCraft builds repeating 3D materials from blocks you can adjust with sliders, and renders the finished images. See what it cannot hand to another app.",
  edition:
    "Tested December 2026 · MaterialCraft 0.5.0 on the web, on Mac and with its command-line tool",
  choice: "A free, open-source Substance 3D Designer alternative",
  reason:
    "**Build a surface once and change it with sliders.** Get installs the web edition of MaterialCraft, and anyone can open your project in a browser with no account.",
  verdict: {
    intro:
      "MaterialCraft builds a surface from blocks you connect and adjust with sliders, then renders the finished images. Detailed patterns can stop with an error, and there is no SBSAR output for other apps to adjust.",
    good: [
      "**You don’t have to build every part yourself.** MaterialCraft comes with a big library of ready-made parts to connect and adjust.",
      "**A slider can change a whole wall.** Make the stones smaller and the pattern updates on the model.",
      "**You can share a material without paying for the app.** Anyone can open your project on Windows, Mac, Linux or in a browser, with no account.",
    ],
    bad: [
      "**Detailed materials can stop with an error.** Some blocks give up when a pattern gets too fine, and one person who went through the code found no setting to raise the limit.",
      "**Working with Designer users is risky.** Of 12 Designer projects we changed and sent back, only four looked right with our change in place. MaterialCraft can’t make an SBSAR either, so it can’t replace Designer if your team opens those in Painter or a game engine’s Substance plug-in.",
    ],
  },
  window: {
    src: "/store-preview/guides/substance-3d-designer/tile-graph-materialcraft.webp?v=273cd3dbfc",
    width: 1628,
    height: 1350,
    alt: "Connected blocks and a glazed green tile on a rounded cube in MaterialCraft on Mac",
  },
  slides: [],
  headline: "How familiar is MaterialCraft after Substance 3D Designer?",
  body: "**You still connect blocks to build a material and see the result on a model.** You can turn a setting into a slider, but you can’t send those controls to Painter as an SBSAR file.",
  result:
    "For a simple wall or painted surface, MaterialCraft covers the whole job. You can build the pattern, see it on a model, adjust it with sliders and save the images a game or 3D app needs.",
  snag: "Dirt 4 gave an error at 1024 pixels with the Mac command-line tool. Check the size you need before building the rest of the material.",
  comparison: "Features",
  tradeoff:
    "**MaterialCraft has the basic tools and a big library of ready-made parts.** Designer still wins on what happens afterward. Its SBSAR files carry your sliders into other apps. It also gives you more freedom with fonts.",
  performance: substance3dDesignerPerformance.summary,
  compatibility: {
    heading: "Can it open my Designer projects?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Keep the original .sbs project and its resources folder together, and check a copy back in Designer.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Designer projects (.sbs)",
          cells: [
            {
              status: "partial",
              text: "7 of 12 kept our change, 4 looked right",
            },
            "All 12 projects opened in MaterialCraft’s web edition. Seven copies reopened in Designer without repair and kept our change. Both AI readers agreed that four of those seven looked right. The five that lost our change were metals built from the same blocks.",
          ],
        },
        {
          app: "Published SBSAR",
          cells: [
            { status: "missing", text: "Can’t open it" },
            "MaterialCraft can’t open an SBSAR, or make one for Painter or a game engine’s Substance plug-in. If you only have a published SBSAR, ask for the SBS project so you can edit the blocks.",
          ],
        },
      ],
    },
    body: "**Keep the original Designer project because MaterialCraft’s makers don’t promise every change will transfer back.** Check the size you need, since Dirt 4 gave an error at 1024 pixels with the Mac command-line tool.",
    evidence: {
      label: "MaterialCraft’s file formats",
      href: "https://github.com/storytold/materialcraft/blob/v0.5.0/README.md",
    },
  },
  stories: [
    {
      kind: "images",
      id: "ready-made-parts",
      heading: "Do I need to draw every tile by hand?",
      body: "**One block changes the color of every tile in this glazed pattern, while another softens the edges.** We built and rendered the pattern with MaterialCraft’s Mac command-line tool (0.5.0), then opened the project in the Mac app.\n\nFor a quicker start, try a library pattern at the size you need. The Mac command-line tool rendered 163 of 180 library items at 1024 pixels and failed on the other 17.",
      images: [
        {
          label: "MaterialCraft, Mac editor",
          src: "/store-preview/guides/substance-3d-designer/tile-graph-materialcraft.webp?v=273cd3dbfc",
          alt: "Connected blocks above a glazed green tile on a rounded cube in MaterialCraft on Mac",
          width: 1628,
          height: 1350,
        },
        {
          label: "MaterialCraft, Mac command-line render",
          src: "/store-preview/guides/substance-3d-designer/tile-render-materialcraft.webp",
          alt: "Green tiles with a glazed finish on a rounded surface",
        },
      ],
    },
    {
      kind: "story",
      id: "check-the-finish",
      heading: "How will the finish look around a corner?",
      blocks: [
        {
          text: [
            "**The 3D preview makes it easy to judge the shine along an edge.** MaterialCraft’s web edition shows the same material flat and wrapped around a rounded cube. As the cube turns, you can see how the light catches the corners.",
          ],
        },
        {
          text: [
            "The flat view is better for checking the pattern. For a final decision, try the finish on your own model under the lighting in your scene.",
          ],
        },
      ],
      clip: materialcraftAtomic,
    },
    {
      kind: "story",
      id: "share-a-material",
      heading: "Can someone else adjust your material later?",
      blocks: [
        {
          text: [
            "**Teammates can adjust your material in MaterialCraft or in TextureCraft’s desktop app.** Anyone can open your project in a browser without an account. To use the sliders in TextureCraft, they need both desktop apps installed.",
          ],
        },
        {
          text: [
            "This stone wall shows why you might want to share the project. Three of its sliders let a teammate adjust the number of stones across the wall, the surface grain and the gap between stones.",
          ],
        },
        {
          images: [
            {
              label: "MaterialCraft web 0.5.0",
              src: "/store-preview/guides/materialcraft/stone-wall-materialcraft.webp",
              alt: "Stone wall on a cylinder and in a flat preview beside the graph, with Stones across set to 11, Surface grain to 0.55 and Gap width to 2.50",
              width: 1600,
              height: 1000,
            },
          ],
        },
        {
          text: [
            "MaterialCraft can’t export an SBSAR file, so you can’t pass those sliders on to someone using Substance 3D Painter or a game engine plug-in. You can send finished texture images instead.",
          ],
        },
      ],
    },
  ],
  takeaway:
    "**Switch if you make your own materials and only need the finished images.** MaterialCraft suits game projects, 3D scenes and anyone learning how materials are built. If you already have Designer projects, open copies of the ones you care about most before you cancel anything.\n\n**Stay with Designer if other people adjust your materials.** The same goes if you sell them, or if a deadline depends on a detailed one. When MaterialCraft stops on a block, you’ll have to simplify it or make the material smaller, and even that doesn’t always help.",
  feedback:
    "The features grade checks Designer and MaterialCraft against the same 18 tools. Get installs MaterialCraft’s web edition.",
  method: [
    [
      "For the features we tried, we used the web edition for Designer projects, and the Mac app and its command-line tool for the rest. We also used its makers’ documentation and source code.",
    ],
    ["Every Designer row comes from Adobe’s documentation."],
    [
      "We tried 12 Designer projects in MaterialCraft’s web edition (0.5.0) and Designer 16.1.2, both on Mac.",
    ],
    [
      "Other people made and published all 12. Five are metals built from the same six blocks with different values.",
    ],
    [
      "We opened each one in MaterialCraft within 15 minutes, changed one value, saved it as SBS and opened the copy in Designer next to the original with the same change. Partway through, we set a 30-minute limit for recalculating after the change.",
    ],
    [
      "Two projects got a second try because the first ended without a result, and only the second counts. All 12 opened in MaterialCraft, 7 of the 12 saved copies opened in Designer with our change in place and no repair, and 4 of those 7 looked right to both of our AI readers.",
    ],
    [
      "Two of the 7, a stone and a rust, showed finer detail than the originals.",
    ],
    [
      "MaterialCraft saves a picture size of 1024 px into the copy. Those originals set none, so Designer draws them at 256 px.",
    ],
    ["The readers disagreed about the last one, a set of wood planks."],
    [
      "The other five copies are the metals. They opened in Designer without the connections between their blocks, and our change wasn’t in place there.",
    ],
    [
      "In MaterialCraft, their specular and gloss pictures were black, though the originals show colors in Designer.",
    ],
    [
      "We didn’t score how the other seven looked inside MaterialCraft, because we hadn’t set the two apps to the same picture size or the same 3D light. That was our mistake, and we decided to leave that comparison out after seeing the readers’ answers.",
    ],
    [
      "SBS is Designer’s own format, so we count its Compatibility as 100. We didn’t test compatibility separately.",
    ],
    [
      "Bug reports illustrate specific problems and don’t count toward user feedback grades.",
    ],
  ],
  original: "substance-3d-designer",
  studies: {},
  notes: {
    "publish-sbsar":
      "MaterialCraft saves its own MCMAT file instead. Its makers list TextureCraft as the app that reads it.",
    "outside-fonts":
      "MaterialCraft uses a font saved with the project, but has no command to add one. If the font is missing, it normally substitutes Liberation Mono without warning.",
    "sbs-projects":
      "We tried 12 Designer projects in MaterialCraft’s web edition. All 12 opened in MaterialCraft, 7 of the 12 saved copies opened in Designer with our change in place and no repair, and 4 of those 7 looked right to both of our AI readers. MaterialCraft’s makers don’t promise you can take every change back, so keep the original and work on a copy.",
    "adjust-in-painter":
      "Designer’s sliders work in Substance 3D Painter. MaterialCraft’s sliders work in TextureCraft’s desktop app if both apps are installed. Its web edition only displays them.",
    "ready-made-blocks":
      "With MaterialCraft’s command-line tool on a Mac, 163 of 180 library items worked at 1024 pixels. The other 17 didn't.",
    "svg-artwork":
      "Designer and MaterialCraft leave out an SVG’s text unless you turn it into shapes first. Designer also doesn’t support gradients, and MaterialCraft leaves out linked pictures.",
    "image-export":
      "Designer and MaterialCraft save PNG, TGA, EXR and more. In the Mac app, we exported a height map as a 16-bit PNG.",
    "connected-blocks": "In both apps you connect blocks to build a material.",
    "3d-preview": "Both apps show the material on a model as you work.",
    "value-functions": "Calculate a single value and use it anywhere.",
    "fx-maps": "Scatter and repeat shapes by rule.",
    "frames-and-comments":
      "Label parts of a large project. MaterialCraft’s guide describes frames and comments.",
    "navigation-pins": "Jump between marked spots.",
  },
  questions: [
    [
      "Is MaterialCraft really free?",
      "**Yes, and you don’t need an account.** It’s open source under the MIT or Apache 2.0 license. Designer comes in Adobe’s $59.99 a month Substance 3D Collection. Steam also sells it, for $24.99 a month in the Indie plan or $199.99 once for the 2026 version.",
      "Adobe’s Substance 3D prices",
      "https://www.adobe.com/products/substance3d/apps/designer.html",
    ],
    [
      "Can I use MaterialCraft materials in Blender or a game engine?",
      "**Yes, as images.** Export the base color, normal, roughness, metallic and height, then connect them in your 3D app. MaterialCraft can also export MaterialX, for apps that read it.",
      "What MaterialCraft exports",
      "https://github.com/storytold/materialcraft/blob/v0.5.0/README.md",
    ],
    [
      "Can MaterialCraft open an SBSAR?",
      "**No. Ask for the SBS project instead.** An SBSAR holds the finished material and the sliders its author chose, not the blocks behind it.",
      "Adobe on SBSAR files",
      "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/publishing-substance-3d-asset-files-sbsar",
    ],
    [
      "Which MaterialCraft file should I send to someone else?",
      "**Send an MCRAFT file if they use MaterialCraft.** It keeps the project and its images together. An SBS project stores its images in a separate folder, so zip the SBS file and that folder together.",
      "How MaterialCraft saves projects",
      "https://github.com/storytold/materialcraft/blob/v0.5.0/README.md",
    ],
    [
      "Can I add features to MaterialCraft?",
      "**Yes, with mods, small add-ons from Apps & Mods.** “Find dead ends” points out blocks that don’t lead anywhere, and “Trace impact” shows what a change will affect. Neither one edits your material.",
      "Browse the mods",
      "/apps/mods",
    ],
  ],
  reports: [
    {
      name: "MaterialCraft",
      miss: "One user reported that **some noise patterns fail at larger sizes**.",
      quotes: [
        {
          text: "some library noises fail at higher scales",
          source: "GitHub, 2026",
          href: "https://github.com/storytold/materialcraft/issues/548",
        },
      ],
    },
    {
      name: "Substance 3D Designer",
      quotes: [
        {
          text: "I've done a bit of texturing with Substance Designer and really liked the approach, just not been doing this kind of 3D work lately.",
          source: "Hacker News, July 4, 2021",
          href: "https://news.ycombinator.com/item?id=27733108",
        },
      ],
    },
  ],
};
