import { clipSlide, lightcraftExposure, lightcraftNightfall } from "../clips";
import { lightroomPerformance } from "../lightroom-performance";
import type { AppGuide } from "../types";
import { creditParts, works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const lightcraft: AppGuide = {
  id: "lightcraft",
  name: "LightCraft",
  path: "/apps/reviews/lightcraft/",
  performance: lightroomPerformance.summary,
  title: "LightCraft review: Can it replace Lightroom in 2027?",
  description:
    "LightCraft has a familiar Lightroom layout. Large RAW exports crashed in the web edition we tested, so we’ve paused Get for now.",
  intro:
    "LightCraft is a free editor for sorting and developing a shoot on one computer. Moving from Lightroom puts **color consistency and full-size exports** to the test.",
  edition:
    "December 2026 · We tried versions 0.22.0 and 0.23.0 of the web edition and the Mac app.",
  choice: "A free, open-source alternative to Lightroom",
  reason:
    "LightCraft works much like Lightroom, keeps your photos on your own computer and costs nothing. Its makers say it estimates RAW color for many cameras, so your photos may not match Lightroom’s.",
  window: {
    src: "/store-preview/guides/lightroom/edit-lightcraft.webp",
    width: 2160,
    height: 1350,
    alt: "A misty purple heath at sunrise in LightCraft for Mac, with thumbnails below and light and color sliders on the right",
  },
  verdict: {
    intro:
      "LightCraft is a free editor for sorting and developing a shoot on one computer. Moving from Lightroom puts **color consistency and full-size exports** to the test.",
    good: [
      "**Compare focus without losing your place.** On the Mac, zooming one shot zooms the other too, and you can rate your pick in the same view.",
      "**The desktop app reads Lightroom presets, according to its makers.** Check the colors afterwards, especially if a preset needs a separate profile.",
      "**Your originals stay put.** LightCraft’s makers say the desktop app saves your edits separately on your computer.",
    ],
    bad: [
      "We’ve paused Get because **large RAW exports crashed the app** without warning. Our edits survived, and smaller batches worked.",
      "**Check RAW colors against Lightroom.** LightCraft’s makers say it estimates color for many cameras from an embedded JPEG, so matching the sliders may give you a different picture.",
      "**Check what automatic masks select.** Sky included part of a mountain and Subject picked a soft patch in the middle of the photo.",
      "**Plan your own backup.** With no cloud library or shared web albums, you can’t start an edit on your phone and finish it on your laptop.",
    ],
  },
  slides: [
    clipSlide({
      src: "/store-preview/guides/lightroom/lightcraft-light-clip.mp4?v=ca333d0ad0",
      poster:
        "/store-preview/guides/lightroom/lightcraft-light-clip.webp?v=8b84bc2a43",
      width: 1280,
      height: 800,
      alt: "A dark still life of fruit and wine in LightCraft. A bright oval moves from the glass and cut apple across to the grapes, then back.",
    }),
    {
      src: "/store-preview/guides/lightroom/compare-lightcraft.webp",
      alt: "Two sunrise photos of a heath side by side in LightCraft with stars under each",
    },
    clipSlide(lightcraftNightfall),
    clipSlide(lightcraftExposure),
  ],
  clip: {
    src: "/store-preview/guides/lightroom/lightcraft-grid-clip.mp4?v=483c3f6cc9",
    poster:
      "/store-preview/guides/lightroom/lightcraft-grid-clip.webp?v=22061caa89",
    width: 1280,
    height: 800,
    alt: "LightCraft's photo grid shows snapdragons, the Matterhorn and a lighthouse on the coast. The Matterhorn opens large above a strip of small pictures, then the grid returns.",
  },
  headline: "How does LightCraft feel next to Lightroom?",
  body: "**Lightroom users will recognize the order of the controls for light, color, effects and detail.** The Mac app is still in alpha, so keep a second copy of anything you can’t reshoot.",
  result:
    "On the Mac, star ratings survived a restart and travelled with the exported JPEG.",
  snag: "We couldn’t find the Pick flag in that JPEG, so use stars if you’re sending a shortlist.",
  comparison: "Features",
  tradeoff:
    "**Choose Lightroom for phone editing, cloud sync or shared web albums.** Our Features grade covers LightCraft’s desktop app, since we checked only some features in the web app.",
  compatibility: {
    heading: "Will your RAW photos look right in LightCraft?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Try exporting your own RAW photos one at a time first, and keep your Lightroom edits until you’re happy with the color.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "RAW photos exported singly (web edition)",
          cells: [
            { status: "partial", text: "Full size up to 42 MP" },
            "In LightCraft’s web edition 0.23.0, all five photos up to 42 megapixels exported individually at full size. **All four from 45 to 60 megapixels crashed** the app without warning. They came from a Nikon D850, Canon EOS R5, Fujifilm GFX 50R and Sony a7R IV.",
          ],
        },
        {
          app: "RAW batches (web edition)",
          cells: [
            {
              status: "partial",
              text: "6 of 8 batches with a 42 MP photo crashed",
            },
            "Batches of 12 and 20 worked when no photo exceeded 30 megapixels. A batch of 14 smaller photos worked twice, but a separate batch of 20 large RAW photos **produced no files in five attempts**.",
          ],
        },
        {
          app: "Lightroom presets (.xmp / .lrtemplate)",
          cells: [
            {
              status: "unknown",
              text: "Read by the desktop app, per its makers",
            },
            "The makers list both formats for the desktop app. In the web edition, Import Profiles & Presets never opened a file picker. Check colors after import, especially if the preset needs a separate profile.",
          ],
        },
      ],
    },
    body: "**Allow time to redo the color if clients expect a consistent look.** The same slider settings gave our Canon RAW photos a different look in LightCraft and Lightroom.\n\nCheck whether LightCraft supports your camera before switching. Its makers say some Nikon, Olympus and OM System files open only as previews, so you can’t edit the full RAW.",
    evidence: {
      label: "What LightCraft's makers say about RAW files",
      href: "https://github.com/storytold/lightcraft/blob/v0.23.0/docs/raw-parity.md",
    },
  },
  takeaway:
    "**Try the standalone app on a copy of a finished shoot** if you edit on one computer. Compare the colors with Lightroom and export at full size before moving your library.\n\nWe’ve paused Get because large RAW exports crashed the version offered here. Keep Lightroom if you edit on your phone, share web albums or need years of finished edits to look the same.",
  feedback:
    "One person found LightCraft’s layout very close to Lightroom’s. Another couldn’t get their photos to look good, and a third was let down by the masking.",
  method: [
    [
      "For LightCraft 0.23.0, its makers verified files from 557 of the 1,446 camera models on Adobe’s list.",
    ],
    [
      "We checked catalog import and RAW exports in the 0.23.0 web edition. Of five attempts with the separate batch of 20 large photos, one ran in a visible window on an M4 Mac mini with macOS 27.2 and four ran hidden.",
    ],
    [
      "In LightCraft 0.23.0 for Mac, our Canon RAW photos opened. We compared photos and darkened a sky in Lightroom 10.1 and LightCraft 0.23.0 for Mac. We placed the gradient separately in each app, so the two pictures cover slightly different areas. We checked ratings and flags in Lightroom and LightCraft 0.22.0 for Mac. We tried Sky and Subject in LightCraft’s web edition. There we drew a gradient over the sky on a lake photo and set Exposure to +2.34. On a JPEG of the northern lights, we set Noise Reduction to 58.",
    ],
    [
      "For the star rating, we exported a JPEG from LightCraft 0.22.0 for Mac with Metadata set to All. The five stars were in its EXIF and XMP. We couldn’t find the Pick flag in either, and we haven’t opened that JPEG in Lightroom. ",
      {
        text: "How we checked the JPEG",
        href: "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/visual/README.md#keeping-a-rating-in-a-resized-jpeg",
      },
    ],
  ],
  original: "lightroom",
  studies: {},
  credits: [{ text: "The comparison picture shows LightCraft’s Mac app." }],
  stories: [
    {
      kind: "story",
      id: "compare-shots",
      heading: "Is LightCraft good for picking the best shots?",
      blocks: [
        {
          text: [
            "**Yes, especially for comparing focus.** In LightCraft for Mac, two photos zoom together just as they do in Lightroom, making a soft shot easier to spot.",
          ],
        },
        {
          text: [
            "LightCraft’s makers say it groups similar shots and spots blur, but it can’t detect closed eyes. Check every face in group portraits.",
          ],
        },
        {
          text: [
            "Use stars if you want the rating to travel with a JPEG. Our stars survived export, but the Pick flag didn’t.",
          ],
        },
        {
          text: [
            "Flagging one photo can leave both selected, so select just your favorite before exporting. The optional Blink Compare mod in Agent-Native switches between two shots at the same zoom.",
          ],
        },
        {
          images: [
            {
              label: "LightCraft for Mac",
              src: "/store-preview/guides/lightroom/compare-lightcraft.webp",
              alt: "Two sunrise photos of a heath side by side in LightCraft, with stars under each",
              width: 2160,
              height: 1350,
            },
            {
              label: "LightCraft",
              src: "/store-preview/guides/lightroom/blink-compare-lightcraft.webp",
              alt: "A flower picture filling LightCraft's window while the Blink Compare mod shows the second of two versions",
              detail: "Blink Compare mod",
              width: 1280,
              height: 800,
            },
          ],
        },
      ],
      credit: [
        "Shown with our ",
        {
          text: "Blink Compare",
          href: "https://www.agent-native.com/apps/mods/lightcraft-blink-compare/",
        },
        " mod.",
      ],
    },
    {
      kind: "images",
      id: "darken-the-sky",
      heading: "Can you fix one part of a photo in LightCraft?",
      body: "**A gradient works well for a sky.** The red overlay shows where the effect fades before it reaches the ground.\n\n**Check automatic masks before applying them.** LightCraft’s web app included part of the mountains when we selected the sky over a lake.\n\nLightroom can select one person’s hair or skin. In LightCraft you’d brush over those areas by hand, which takes time across a whole shoot.",
      images: [
        {
          label: "LightCraft for Mac",
          src: "/store-preview/guides/lightroom/mask-lightcraft.webp",
          alt: "The heath photo in LightCraft with a red overlay across the sky and a panel of mask tools",
          width: 2160,
          height: 1350,
        },
        {
          label: "Adobe Lightroom",
          src: "/store-preview/guides/lightroom/mask-lightroom.webp",
          alt: "The heath photo in Lightroom with a red overlay across the sky and a list of masks",
          width: 2160,
          height: 1350,
        },
      ],
      credit: [...creditParts([works.owl, works.omegaNebula, works.bugNebula])],
    },
  ],
  questions: [
    [
      "Can a developer automate photo exports?",
      "LightCraft’s separate command-line app can run an MCP server so an AI assistant can develop and export photos without opening a window. We checked the code without running the server.",
      "MCP server code",
      "https://github.com/storytold/lightcraft/blob/4ddea79fae78d10b3d2b86ac108a26fa9ed01581/crates/mcp/src/lib.rs",
    ],
    [
      "Is LightCraft really free?",
      "Yes, LightCraft is open source and doesn’t require a subscription. Its makers sell optional plans for making AI pictures and video.",
      "What the makers charge for",
      "https://getartcraft.com/pricing",
    ],
    [
      "Can I move my Lightroom Classic library to LightCraft?",
      "LightCraft’s desktop guide says it reads your catalog without changing it and brings over ratings, flags, keywords, collections and supported edits. **Edits can look different**, and Smart Collections become ordinary albums.\n\nThe web app has no command for importing a catalog.",
      "What LightCraft brings over from Lightroom",
      "https://github.com/storytold/lightcraft/blob/v0.23.0/docs/lightroom-catalog-import.md",
    ],
    [
      "Will my Lightroom presets work in LightCraft?",
      "The makers say the desktop app reads Lightroom presets and substitutes its own version of Adobe Color. **A preset that needs a separate profile may have no visible effect in 0.23.0.**\n\nIn the web app, Import Profiles & Presets didn’t open a file picker.",
      "The report about presets",
      "https://github.com/storytold/lightcraft/issues/1001",
    ],
    [
      "Can LightCraft replace Pixelmator Pro?",
      "Only for sorting and developing photos. **Keep Pixelmator Pro for posters, collages or cutouts** because LightCraft lacks layers and editable text, and its documentation says it opens Photoshop files as flat pictures.",
      "LightCraft next to Pixelmator Pro",
      "https://www.agent-native.com/apps/alternatives/pixelmator/",
    ],
    [
      "How does LightCraft’s web edition differ from the Mac app?",
      "Download the Mac app from LightCraft’s makers if you need to bring over a Lightroom catalog. The web app couldn’t import a catalog or select a preset file, and large RAW exports repeatedly crashed.\n\nOur photos of the heath show the Mac app.",
      "How the Agent-Native version differs",
      "https://www.agent-native.com/apps/alternatives/lightroom/",
    ],
  ],
  reports: [
    {
      name: "Adobe Lightroom",
      love: "One person got **good results without much learning**. Two people praised Lightroom’s noise reduction on high-ISO shots.",
      miss: "**Paying once.** People who edit a few times a year resent the monthly bill.",
      quotes: [
        {
          text: "Lightroom has taken my time to edit a batch of photos from many hours to under an hour with better results and virtually no learning curve.",
          emphasis: "better results and virtually no learning curve",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=42558834",
        },
        {
          text: "I used RawTherapee a ton, but changed to Lightroom because the denoising is so much better.",
          emphasis: "the denoising is so much better",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=44514206",
        },
        {
          text: "My use case is: do some photos once every two months and make them better using lightroom. Paying monthly for it makes really no sense for me.",
          emphasis: "Paying monthly for it makes really no sense",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=43282962",
        },
      ],
    },
    {
      name: "LightCraft",
      love: "**Familiar controls for editing color.** One person who tried color correction found the layout very similar to Lightroom.",
      miss: "**Better color from RAW files, and masks they can trust.**",
      quotes: [
        {
          text: "I tried Lightcraft (Lightroom alternative) for some color correction. It worked fine and the UI is very similar to Lightroom.",
          emphasis: "It worked fine",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50004576",
        },
        {
          text: "I couldn't get any of my photos to look nice, using the workflows I was used to from Lightroom. It felt cheap, unfinished, and barely usable",
          emphasis: "cheap, unfinished, and barely usable",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50056533",
        },
        {
          text: "I thought LightCraft was cool until I tried masking. It was really bad.",
          emphasis: "masking. It was really bad",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50802368",
        },
      ],
    },
  ],
};
