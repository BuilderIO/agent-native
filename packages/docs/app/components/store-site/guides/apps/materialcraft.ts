import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const materialcraft: AppGuide = {
  id: "materialcraft",
  name: "MaterialCraft",
  path: "/apps/reviews/materialcraft/",
  title:
    "MaterialCraft review: A free app for making 3D materials, compared with Substance 3D Designer",
  description:
    "MaterialCraft suits people who make their own materials and only need the finished images. Keep Substance 3D Designer if others adjust your materials.",
  edition:
    "Tested December 2026 · MaterialCraft 0.5.0 on Mac and with its command-line tool",
  choice: "A free, open-source Substance 3D Designer alternative",
  reason:
    "**Build a surface once and change it with sliders.** Get installs the web edition of MaterialCraft. Keep Designer if your team needs adjustable SBSAR materials.",
  verdict: {
    intro:
      "**Try MaterialCraft for a wall, a floor or a repeating fabric.** You can change the pattern and see it wrap around a model. Check the detail at the size you plan to use before you build a whole scene around it.",
    good: [
      "**You’ll know where everything is.** The blocks sit in the middle, the 3D and flat previews below them and the settings on the right, just as they do in Designer.",
      "**A slider can change a whole wall.** Make the stones smaller and the pattern updates on the model.",
      "**You can share a material without paying for the app.** Anyone can open your project on Windows, Mac, Linux or in a browser, with no account.",
    ],
    bad: [
      "**Detailed materials can stop with an error.** Some blocks give up when a pattern gets too fine, and one person who went through the code found no setting to raise the limit.",
      "**It can’t make an SBSAR.** If your team opens those in Painter or a game engine’s Substance plug-in, MaterialCraft can’t replace Designer.",
    ],
  },
  window: {
    src: "/store-preview/guides/substance-3d-designer/tile-graph-materialcraft.webp",
    width: 2400,
    height: 1500,
    alt: "Connected blocks and a glazed green tile on a rounded cube in MaterialCraft on Mac",
  },
  slides: [
    {
      src: "/store-preview/guides/substance-3d-designer/tile-graph-materialcraft.webp",
      alt: "A green glazed tile and the blocks that build it in MaterialCraft on Mac",
      caption:
        "Our glazed tile in MaterialCraft 0.5.0 on Mac. The blocks above the model control its pattern and finish.",
    },
    {
      src: "/store-preview/guides/substance-3d-designer/tile-render-materialcraft.webp",
      alt: "A green glazed tile on a rounded surface",
      caption:
        "The same tile rendered with MaterialCraft’s command-line tool on a Mac.",
    },
  ],
  headline: "How does it feel next to Designer?",
  body: "**Build the surface one block at a time.** Connect a pattern to a color, then adjust the edges and watch the result on a model. You can group blocks in frames and expose a setting as a slider.",
  result:
    "For a simple wall or painted surface, MaterialCraft covers the whole job. You can build the pattern, see it on a model, adjust it with sliders and save the images a game or 3D app needs.",
  snag: "Check the pattern at the size you need. With MaterialCraft’s command-line tool on Mac, Dirt 4 gave us an error at 1024 pixels. Try a smaller size or another pattern before building the rest of the material.",
  comparison: "Features",
  tradeoff:
    "**MaterialCraft has the basic tools and a big library of ready-made parts.** Designer still wins on what happens afterward. Its SBSAR files carry your sliders into other apps. It also gives you more freedom with fonts.",
  compatibility: {
    heading: "Can it open my Designer projects?",
    body: "**Keep the original SBS project and its resources folder together.** MaterialCraft lists SBS import, but its makers don’t promise you can take every change back to Designer. If you only have a published SBSAR, ask for the SBS project so you can edit the blocks.",
    evidence: {
      label: "MaterialCraft’s file formats",
      href: "https://github.com/storytold/materialcraft/blob/v0.5.0/README.md",
    },
  },
  stories: [
    {
      kind: "images",
      id: "ready-made-parts",
      heading: "Can I start from something ready-made?",
      body: "**Yes.** Start with a pattern or combine blocks to make your own. With the Mac command-line tool, 163 of 180 library items worked at 1024 pixels. The rest gave an error or were still running after a minute.\n\nFor this tile we used two FX-Maps to repeat shapes. We then added color and softened the edges with a blur.",
      images: [
        {
          label: "MaterialCraft, Mac command-line render",
          src: "/store-preview/guides/substance-3d-designer/tile-render-materialcraft.webp",
          alt: "Green tiles with a glazed finish on a rounded surface",
        },
      ],
      credit: [],
    },
  ],
  takeaway:
    "**Switch if you make your own materials and only need the finished images.** MaterialCraft suits game projects, 3D scenes and anyone learning how materials are built. If you already have Designer projects, open copies of the ones you care about most before you cancel anything.\n\n**Stay with Designer if other people adjust your materials.** The same goes if you sell them, or if a deadline depends on a detailed one. When MaterialCraft stops on a block, you’ll have to simplify it or make the material smaller, and even that doesn’t always help.",
  feedback:
    "The features grade checks Designer and MaterialCraft against the same 18 tools. We used MaterialCraft on Mac and its command-line tool. We also used its makers’ documentation and source code. Every Designer row comes from Adobe’s documentation. We didn’t run Designer. Bug reports illustrate specific problems and don’t count toward user feedback grades.",
  original: "substance-3d-designer",
  studies: {},
  notes: {
    "publish-sbsar":
      "MaterialCraft saves its own MCMAT file instead. Its makers list TextureCraft as the app that reads it.",
    "outside-fonts":
      "MaterialCraft uses a font saved with the project, but has no command to add one. If the font is missing, it normally substitutes Liberation Mono without warning.",
    "sbs-projects":
      "MaterialCraft lists SBS import. Keep the original project and work on a copy.",
    "adjust-in-painter":
      "Designer’s sliders work in Substance 3D Painter. MaterialCraft’s sliders work in TextureCraft’s desktop app. Its web edition only displays them.",
    "ready-made-blocks":
      "With MaterialCraft’s command-line tool on a Mac, 163 of 180 library items worked at 1024 pixels. The others gave an error or were still running after a minute.",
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
      "**Yes, with mods, small add-ons from the Store.** “Find dead ends” points out blocks that don’t lead anywhere, and “Trace impact” shows what a change will affect. Neither one edits your material.",
      "Browse the mods",
      "/apps/mods",
    ],
  ],
  reports: [
    {
      name: "MaterialCraft",
      miss: "**Room for detail.** People report noises and patterns that stop with an error once they get fine or large. One also got base colors that were too bright.",
      quotes: [
        {
          text: "some library noises fail at higher scales",
          source: "GitHub, 2026",
          href: "https://github.com/storytold/materialcraft/issues/548",
        },
        {
          text: "Base color comes out too bright.",
          source: "GitHub, 2026",
          href: "https://github.com/storytold/materialcraft/issues/376#issuecomment-7606990116",
        },
      ],
    },
    {
      name: "Substance 3D Designer",
    },
  ],
};
