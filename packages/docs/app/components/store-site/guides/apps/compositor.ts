import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const compositor: AppGuide = {
  id: "compositor",
  name: "Compositor",
  path: "/apps/reviews/compositor/",
  title: "Compositor review: A free Mac photo editor compared with Photoshop",
  description:
    "Compositor puts a familiar set of photo editing tools in a much simpler Mac workspace. How much can you strip away from Photoshop before you miss it? We tried both with photos, graphics and complex Photoshop files.",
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
    "Compositor has no overall grade yet. We timed opening a PSD and writing a PNG, but not saving or blur, so we can’t grade its performance. Its PSD reader decoded 23 of 26 files, but we haven’t compared all those images with Photoshop’s output. We left compatibility and user sentiment ungraded because the image comparisons and independent reports are too limited.",
  original: "photoshop",
  performanceText: {
    scope:
      "Opening a 340 MB PSD and writing a full-size PNG on one M4 Max. Performance grades also need saving and blur, which we haven’t timed in Compositor.",
  },
  performance:
    "Compositor took 1.2 seconds to import the layered file, about three times as long as Photoshop. Both wrote identical PNG pixels in under half a second.",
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
