import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const compositor: AppGuide = {
  id: "compositor",
  name: "Compositor",
  path: "/apps/reviews/compositor/",
  title: "Compositor review: A free Mac photo editor compared with Photoshop",
  description:
    "Compositor suits people with a newer Mac who want a simple photo editor and mostly share finished images. Keep Photoshop if you trade layered PSDs.",
  verdict: {
    intro:
      "Compositor is a free photo editor for people who like how Photoshop works but not how crowded it gets. It suits posters, podcast covers and other graphics you make yourself on a recent Mac. **Keep the whole project in Compositor and it’s a pleasant place to work.** Trading layered files with Photoshop is where it lets you down.",
    good: [
      "**A design is easy to rework.** We brought in a layered travel poster and slid the sun behind the hills, and the lettering and coastline stayed put. You could keep one project for a series of shows and export a new picture for each.",
      "**The controls you need are close by.** Pick a headline and its size and alignment appear in the bar above the canvas. There are far fewer panels than in Photoshop, so the photo gets most of the window.",
      "**A big file won’t keep you waiting long.** A 340 MB PSD with eight layers showed up in about 1.2 seconds on an M4 Max. Photoshop needed about a third of that. The PNG that Compositor saved from it matched Photoshop’s exactly.",
    ],
    bad: [
      "**Colors and letters can go wrong on the way in.** All 12 layers of a space photo arrived, but its green shadows turned mustard yellow. On a poster we changed the city to LYON, and both the screen and the exported picture showed LYO.",
      "**Sending a PSD back loses the parts people edit.** Photoshop opened our returned poster, but the city name was now a picture, so fixing it meant setting the type again. Smart Objects don’t survive the trip in either. Swapping a logo across a set of mockups becomes a job you do by hand.",
      "**Your Mac may be too old for it.** Compositor needs Apple silicon and macOS 26 or later, and there’s no official version for Windows or Linux. If that rules you out, PhotoCraft is free and has a web version.",
    ],
  },
  edition:
    "Tested December 2026 · Compositor 1.9.5 · Apple silicon, macOS 26 or later",
  launch:
    "Compositor reached the Open dialog in 1.2 seconds. Photoshop took about four seconds, including a low scratch space warning on each launch. We’d retest with more free space before calling that gap typical.",
  speed:
    "Compositor took about 1.2 seconds to show the PSD, roughly three times as long as Photoshop. It kept all eight layers and exported a pixel-perfect PNG of that file. More complex artwork gave us a different result.",
  choice: "A free, open-source Photoshop alternative for Mac",
  reason:
    "Compositor takes a more Mac-like approach. There’s less to learn around the canvas, and its own projects keep text and images easy to revise. You’ll need Apple silicon and macOS 26 or later.",
  window: {
    src: "/store-preview/samples/lake-compositor.webp",
    width: 1300,
    height: 816,
    alt: "The alpine lake photograph open in Compositor with the toolbar and Layers panel visible",
  },
  slides: [
    {
      src: "/store-preview/samples/riviera-compositor.webp",
      alt: "Riviera travel poster imported with five separate layers in Compositor",
      caption:
        "All five layers remain separate. The sun can slide behind the hills without moving the lettering or the coast.",
    },
    {
      src: "/store-preview/samples/riviera-compositor-sun.webp",
      alt: "Compositor with the sun moved to the left behind the Riviera coastline",
      caption: "With the sun selected, the handles outline just that layer.",
    },
    {
      src: "/store-preview/samples/compositor-portrait.webp",
      alt: "A portrait in Compositor with Levels and Curves above the photo",
      caption:
        "Compositor keeps the tools and layer stack in view and gives the rest of the window to the photo.",
      source:
        "https://github.com/robbietilton/Compositor/blob/v1.9.5/README.md",
    },
  ],
  originalLead: "/store-preview/samples/riviera-photoshop.webp",
  compatibility: {
    heading: "Sharing files with Photoshop",
    body: "A PSD can keep the pieces of a design separate and still lose the work behind them. Photoshop saw six layers in the returned poster, but the city name was now a picture. A colleague could move it, yet fixing the missing letter meant setting the type again. Keep a Compositor project for revisions and send a PNG when the client only needs the finished design.",
    evidence: {
      label: "See how Compositor handles PSD files",
      href: "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/psd-import/compositor/README.md",
    },
  },
  headline: "How does Compositor feel next to Photoshop?",
  body: "Compositor gives **the photo more room**. There’s a familiar strip of tools on the left and a layer stack on the right, but far fewer panels competing for space. The **options above the canvas change with the tool**, so type size and alignment are right above a selected headline.",
  result:
    "Moving artwork around a poster feels much like working in Photoshop. It’s easy to pick out the sun in the Layers panel. Just remember to use Import for a PSD. The regular Open dialog wouldn’t let us choose one.",
  snag: "The difference shows up with more complicated designs. Compositor imported a template with all 12 Smart Objects flattened into ordinary image layers. You can reposition the artwork, but replacing a logo across a set of mockups becomes a manual job.",
  proof: "changing-a-word-in-a-saved-compositor-project",
  comparison: "Features",
  tradeoff:
    "Compositor covers type, layers, masks and color adjustments. **The file format matters when you share the design.** A Photoshop copy turns text into pixels and leaves out adjustment layers, including Curves.",
  takeaway:
    "**Compositor makes sense for Mac users who design their own graphics.** For a podcast cover or tour poster, you can keep one editable project and export a fresh image for each release. We’d steer clear of Compositor for client PSDs. Even when every layer was present, the color or lettering could change enough to spoil the design.",
  feedback:
    "Compositor has no overall grade yet. We timed opening a PSD and writing a PNG, but not saving or blur, so we can’t grade its performance. We ran Compositor 2.1.1’s own PSD reader outside the app, and it handled 23 of 26 files. We haven’t compared all those images with Photoshop’s output. That leaves compatibility ungraded too.",
  original: "photoshop",
  performanceText: {
    scope:
      "Opening a 340 MB PSD and writing a full-size PNG on one M4 Max. Performance grades also need saving and blur, which we haven’t timed in Compositor.",
  },
  performance:
    "Compositor took 1.2 seconds to import the layered file, about three times as long as Photoshop. Both wrote identical PNG pixels in under half a second.",
  stories: [
    {
      kind: "story",
      id: "connecting-chatgpt-or-claude",
      heading: "Connecting ChatGPT or Claude",
      blocks: [
        {
          text: [
            "Compositor can connect to ChatGPT and Claude, so it has ",
            {
              text: "permission to change ChatGPT’s settings folder and read some of Claude’s settings",
              href: "https://github.com/robbietilton/Compositor/blob/v2.1.1/Config/Compositor.entitlements",
            },
            ". That’s for the ",
            {
              text: "Connect buttons in Settings",
              href: "https://github.com/robbietilton/Compositor/blob/v2.1.1/docs/mcp.md",
            },
            ".",
          ],
        },
      ],
    },
  ],
  studies: {
    "color-adjustments": {
      heading: "Color adjustments",
      body: "See the green shadows around the bright clouds? They turned mustard yellow in Compositor. All 12 layers were there, and we could still switch the color adjustment on and off. But the exported image had no blue at all. For color work, compare the image with the original before you start editing.",
    },
    "template-test": {
      heading: "Text and fonts",
      result:
        "We changed NICE to LYON on this travel poster. Compositor stored the full name, but the canvas and export both read LYO. Even the original NICE came through as NIC.",
      advice:
        "Arial Bold was installed, and Photoshop showed all four letters on the same Mac. The discrepancy affected less than half a percent of the poster’s pixels, yet you couldn’t send this version to print.",
      evidence: {
        label: "Compare the type layers and exports",
        href: "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/visual/template-edits.md#type-on-the-riviera-poster",
      },
    },
  },
};
