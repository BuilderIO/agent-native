import { lightcraftBlinkCompare, workflowImage } from "../../workflow-clips";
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
    "LightCraft has a familiar Lightroom layout. Colors can differ even with the same Lightroom settings.",
  intro:
    "LightCraft looks a lot like Lightroom, and it’s free. Can you switch halfway through a shoot and still give your client **the same look** in a full-size JPEG?",
  edition: "Reviewed December 2026 · Alpha",
  choice: "A free, open-source alternative to Adobe Lightroom",
  reason:
    "LightCraft works much like Lightroom, keeps your photos on your own computer and costs nothing. LightCraft estimates RAW color for many cameras, so your photos may not match Lightroom’s.",
  window: {
    src: "/store-preview/guides/lightroom/edit-lightcraft.webp",
    width: 2160,
    height: 1350,
    alt: "A misty purple heath at sunrise in LightCraft for Mac, with thumbnails below and light and color sliders on the right",
  },
  verdict: {
    intro:
      "Try **LightCraft** on a new shoot first. If a client has already approved the colors in Lightroom, you may have to redo the edit to match them.",
    good: [
      "**Compare focus without losing your place.** On the Mac, zooming one shot zooms the other too, and you can rate your pick in the same view.",
      "**The desktop app supports Lightroom presets.** Presets that need a separate Adobe color profile can look different or have no visible effect.",
      "**Your originals stay put.** The desktop app saves your edits separately on your computer.",
    ],
    bad: [
      "**Catalog import requires the standalone app.** LightCraft’s guide says the Mac app turns Smart Collections into ordinary albums. The version you install here can’t import a Lightroom Classic catalog.",
      "**RAW colors may not match Lightroom.** LightCraft estimates color for many cameras from an embedded JPEG, so matching the sliders can give you a different picture.",
      "**Check automatic masks** before changing the light. In the web app, Sky selected part of the mountains and Subject missed the subject. Both buttons used simple rules without an AI model.",
      "**There is no cloud library or phone app.** Photos stay on one computer with no online backup or shared web albums.",
    ],
  },
  slides: [
    {
      src: "/store-preview/guides/lightroom/edit-lightcraft.webp",
      alt: "A misty purple heath at sunrise in LightCraft for Mac, with thumbnails below and light and color sliders on the right",
      credit: [works.owl, works.omegaNebula, works.bugNebula],
    },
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
  body: "In both apps, **the filmstrip sits below the photo and the sliders sit on the right**. The Mac app is still in alpha and keeps no cloud backup.",
  result:
    "Use stars to mark a shortlist you’ll send as JPEGs. With Metadata set to All, our Mac export kept its star rating after a restart.",
  snag: "Don’t count on the Pick flag. We couldn’t find it in the exported JPEG.",
  comparison: "Features",
  tradeoff:
    "**Choose Lightroom for phone editing, cloud sync or shared web albums.** LightCraft keeps a shoot on one computer, so you’ll need your own way to share it.",
  compatibility: {
    heading: "Will your RAW photos look right in LightCraft?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "**A full-size export can still look different.** Our largest Sony RAW photo came out at full size, but the colors may not match what Lightroom gives you, so check both.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "One RAW photo at a time",
          cells: [
            { status: "partial", text: "61 MP · Full size" },
            "The JPEG kept the full resolution of our Sony RAW photo.",
          ],
        },
        {
          app: "Batches of RAW photos",
          cells: [
            {
              status: "partial",
              text: "7/7 · Full size",
            },
            "Every photo in our mixed batch opened at full size from the ZIP.",
          ],
        },
        {
          app: "Lightroom presets (.xmp / .lrtemplate)",
          cells: [
            {
              status: "partial",
              text: "Applied both formats on Mac",
              source:
                "https://github.com/storytold/lightcraft/blob/main/docs/xmp-interop.md",
            },
            "Both presets changed exposure and contrast on the Mac. The web app’s preset picker didn’t open. LightCraft can’t read separate Adobe color profiles, so a preset that needs one can look different or do nothing.",
          ],
        },
      ],
    },
    body: "**The same slider settings gave our Canon RAW photos a different look from Lightroom.** Consistent client color can require re-editing.\n\nSome Nikon, Olympus and OM System files open only as embedded JPEG previews, so you can’t edit the full RAW.",
    evidence: {
      label: "Supported cameras and RAW limitations",
      href: "https://github.com/storytold/lightcraft/blob/v0.23.0/docs/raw-parity.md",
    },
  },
  takeaway:
    "Try **LightCraft** if you edit on one computer and have your own backup. It’s still in alpha, so start with a new shoot and check the RAW colors before you commit.\n\nKeep Lightroom if you edit on your phone, share web albums or need years of finished edits to look the same.",
  feedback:
    "One person found LightCraft’s layout very close to Lightroom’s. Another couldn’t get their photos to look good, and a third was let down by the masking.",
  method: [
    [
      "We used the web and Mac apps, versions 0.22.0 and 0.23.0. The version you install here earned no points for importing a Lightroom Classic catalog. Desktop catalog support comes from the documentation. On a Mac, LightCraft 0.23.0 applied one synthetic XMP preset to a PNG. Exposure rose to +0.50 and contrast to +25. Reset restored the original settings. In a separate test, we used File > Import Profiles & Presets to open one .lrtemplate file we wrote by hand. At Amount 100, the preset set Exposure to −0.75 and Contrast to −20. The preset profile limitation applies to 0.23.0.",
    ],
    [
      "For LightCraft 0.23.0, its makers verified files from 557 of the 1,446 camera models on Adobe’s list.",
    ],
    [
      "Agent-Native 0.2.2490 · On one 16 GB Mac, LightCraft exported a 61 MP Sony RAW photo at full size. We reopened the JPEG at 9504 × 6336 pixels. All seven photos in a mixed batch opened at full size from the ZIP.\n\nEarlier web tests · We checked catalog import and RAW exports in the 0.23.0 web edition. All five individual RAW photos up to 42 megapixels exported at full size, while all four from 45 to 60 megapixels (from a Nikon D850, Canon EOS R5, Fujifilm GFX 50R and Sony a7R IV) crashed without a message. Batches of 12 and 20 photos up to 30 megapixels exported, and a batch of 14 smaller photos worked both times. Batches with a 42-megapixel photo crashed in 6 of 8 tries. In a separate batch test of 20 large RAW photos, five attempts produced no files (one ran in a visible window on an M4 Mac mini with macOS 27.2 and four ran hidden).\n\n**The edit survived even when the JPEG didn’t appear.** In a separate check with one Canon RAW file in LightCraft web 0.23.0, the Export window stayed open without an error message. When we quit and reopened Chrome, Exposure was still at +1.",
    ],
    [
      "In LightCraft 0.23.0 for Mac, our Canon RAW photos opened. We compared photos and darkened a sky in Lightroom 10.1 and LightCraft 0.23.0 for Mac. We placed the gradient separately in each app, so the two pictures cover slightly different areas. We checked ratings and flags in Lightroom and LightCraft 0.22.0 for Mac. We tried Sky and Subject in LightCraft’s web edition. There we drew a gradient over the sky on a lake photo and set Exposure to +2.34. On a JPEG of the northern lights, we set Noise Reduction to 58.",
    ],
    [
      "On a Mac, we installed LightCraft 0.23.0 through Get in Agent-Native Desktop 0.2.2508. We checked the message after adding a location from a GPX file, without checking the coordinates in an exported photo.\n\nFor the star rating, we exported a JPEG from LightCraft 0.22.0 for Mac with Metadata set to All. The five stars were in its EXIF and XMP. We couldn’t find the Pick flag in either, and we haven’t opened that JPEG in Lightroom. ",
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
      id: "develop-and-export",
      taskGuide: {
        path: "/apps/guides/raw-to-jpeg/",
        task: "exporting full-size JPEGs",
      },
      heading: "Will my RAW photos look the same as in Lightroom?",
      blocks: [
        {
          text: [
            "**LightCraft for Mac gave the sunrise cooler colors and less contrast than Lightroom.** Both apps started with the same Canon RAW photo and the same settings for Exposure, Highlights, Shadows and Vibrance.",
          ],
        },
        {
          images: [
            {
              label: "LightCraft for Mac",
              detail: "Canon RAW, same sliders",
              src: "/store-preview/guides/lightroom/edit-lightcraft.webp",
              alt: "A misty purple heath at sunrise in LightCraft for Mac with Exposure at 0.5, Highlights at -60, Shadows at 40 and Vibrance at 20",
              width: 2160,
              height: 1350,
            },
            {
              label: "Adobe Lightroom",
              detail: "Canon RAW, same sliders",
              src: "/store-preview/guides/lightroom/edit-lightroom.webp",
              alt: "The same misty purple heath in Adobe Lightroom with Exposure at +0.50, Highlights at -60, Shadows at +40 and Vibrance at +20",
              width: 2160,
              height: 1350,
            },
          ],
        },
        {
          text: [
            "In the web editor, watch the histogram above the sliders. As Exposure goes up, the peaks move right and the pale sky loses detail. Double-clicking the slider resets it.",
          ],
        },
        {
          images: [
            {
              label: "LightCraft web",
              detail: "Exposure on a sample landscape",
              ...clipSlide(lightcraftExposure),
              width: lightcraftExposure.width,
              height: lightcraftExposure.height,
            },
          ],
        },
        {
          text: [
            "**Try your largest RAW file before a deadline.** LightCraft’s own web app crashed on every photo of 45 megapixels or more that we tried. The version you install here has a fix.",
          ],
        },
        {
          text: [
            "There, a 61 MP Sony photo and a mixed batch both exported at full size.",
          ],
        },
        {
          text: [
            "Open an exported JPEG to check its size and colors before you share it.",
          ],
        },
        {
          text: [
            "**Back up your web library** before clearing browser storage. Choose File → Back Up Library and save the ZIP outside the browser. Ours included the original photo and its exposure setting.",
          ],
        },
        {
          images: [
            {
              label: "LightCraft on the web",
              detail: "Library backup",
              src: "/store-preview/guides/lightcraft/web-library-backup.webp",
              alt: "LightCraft confirms it backed up one original photo (27.7 MB) and asks us to keep the file somewhere safe",
              width: 578,
              height: 176,
            },
          ],
        },
      ],
      credit: [...creditParts([works.owl, works.omegaNebula, works.bugNebula])],
    },
    {
      kind: "story",
      id: "compare-shots",
      heading: "Can I compare focus across similar shots?",
      blocks: [
        {
          text: [
            "**Two photos zoom together in LightCraft for Mac**, just as they do in Lightroom. You can compare the same detail side by side to see which frame is sharper.",
          ],
        },
        {
          text: [
            "LightCraft groups similar shots and spots blur, but it can’t detect closed eyes in group portraits.",
          ],
        },
        {
          text: [
            "**Use stars for a shortlist.** With Metadata set to All, our JPEG from the Mac app kept its star rating, but we couldn’t find the Pick flag in it.",
          ],
        },
        {
          text: [
            "Flagging one photo can leave both selected, so select just your favorite before exporting. The optional ",
            {
              text: "Blink Compare",
              href: "https://www.agent-native.com/apps/mods/lightcraft-blink-compare/",
            },
            " mod in Agent-Native switches between two shots at the same zoom.",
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
          ],
        },
      ],
      clip: workflowImage(lightcraftBlinkCompare).clip,
      credit: [...creditParts([works.owl, works.omegaNebula, works.bugNebula])],
    },
    {
      kind: "images",
      id: "darken-the-sky",
      heading: "Can you fix one part of a photo in LightCraft?",
      body: "**You can darken the sky without darkening the ground.** The red overlay shows where the gradient fades, and the clip shows a linear gradient darkening a coastal sky.\n\nSky and Subject follow simple rules without an AI model, so a sky mask can spill into nearby hills or buildings (ours took in part of the mountains).\n\nLightroom can select one person’s hair or skin. In LightCraft you’d brush over those areas by hand, which takes time across a whole shoot.",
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
      clip: lightcraftNightfall,
    },
  ],
  notes: {
    "open-raw-photos":
      "LightCraft supports most Canon, Nikon, Sony, Fujifilm and Panasonic files. Compressed Olympus and OM System files, Nikon High Efficiency files and some uncompressed Nikon files open only as the embedded JPEG preview.",
    "import-photos":
      "Lightroom can import a folder or a card. In LightCraft from Agent-Native, choose Import Photos and select the files. Import from Folder was unavailable in the Mac setup we tried. We didn’t try a memory card.",
    "light-and-color":
      "Both apps let you adjust exposure, contrast, highlights, shadows and saturation for the whole photo.",
    "white-balance":
      "In Lightroom and LightCraft, you can change the temperature and tint, or pick a neutral point with the eyedropper.",
    "hand-drawn-masks":
      "Adobe Lightroom and LightCraft both have a brush, a straight gradient for skies and a round one for faces or light.",
    straighten:
      "Adobe Lightroom and LightCraft both have cropping and sliders for tilted walls. LightCraft’s automatic straightening can miss on real buildings, so you may need the sliders.",
    "bring-lightroom-presets":
      "On a Mac, LightCraft applied the exposure and contrast settings from both presets we made, one XMP and one .lrtemplate. Presets that need a separate Adobe color profile can look different or have no visible effect.",
    "export-photo":
      "Both apps can resize JPEGs and adjust their quality. The LightCraft you install here exported our largest Sony RAW photo and a mixed batch at full size. LightCraft’s own web app crashed on the largest files we tried.",
    "ratings-and-flags":
      "Both apps let you rate favorites and reject unwanted shots. Some keyboard shortcuts differ on the Mac.",
    "compare-two-photos":
      "Lightroom and LightCraft for Mac can zoom two photos together to compare focus.",
    "copy-edits": "Fix one photo, then paste its settings onto the rest.",
    albums:
      "Adobe Lightroom and LightCraft can both fill an album for you from rules such as a rating or camera.",
    "find-by-date-or-keyword":
      "LightCraft groups photos by date, and you can filter by any keyword you’ve added. Lightroom also filters by camera model.",
    "clean-up-noise":
      "Use the Noise Reduction slider in LightCraft. It reduced grain in our export. AI Denoise was grayed out for a JPEG. On a RAW photo, setting it to 100 gave us exactly the same file as leaving it off.",
    "remove-objects":
      "LightCraft fills the spot from nearby parts of the photo, which suits dust and small marks. Lightroom can also create new detail to fill a bigger gap.",
    "select-sky-or-subject":
      "For most photos, LightCraft's Sky and Subject buttons follow simple rules instead of using an AI model, so a sky mask can spill into nearby hills or buildings (ours took in part of the mountains). Its desktop app can also select what you click or describe, but you have to get and set up a large AI model yourself first.",
    "select-parts-of-a-person":
      "Lightroom finds each person and lets you pick what to adjust. In LightCraft, you'd brush over that part by hand.",
    "merge-photos":
      "LightCraft can make panoramas and merge exposures for HDR, but its one-switch noise cleanup won’t run on the merged photo. Use the noise sliders instead. If JPEGs lack exposure times, the merge keeps the brightness changes your camera made.",
    "help-picking-the-best":
      "Adobe Lightroom and LightCraft can both group similar shots and spot blurry ones. LightCraft can't tell when someone's eyes are closed.",
    "find-people":
      "In LightCraft from Agent-Native, Detect Faces found no one in our portraits. The separate desktop app needs extra downloads to suggest names.",
    "move-a-classic-catalog":
      "Lightroom leaves behind smart collections, folder structure and edit history. LightCraft’s desktop app turns smart collections into ordinary albums and can change the look of edited photos. The version available here can’t import a Lightroom catalog.",
    "print-photos":
      "Lightroom Classic prints directly. We opened LightCraft’s print preview on a Mac but didn’t print a page or make a contact sheet.",
    "enlarge-with-ai":
      "Lightroom's Super Resolution doubles a photo's width and height. LightCraft has no match for it.",
    "shoot-while-connected":
      "Lightroom can save each shot straight to your computer as you take it. With LightCraft, you import the card afterward.",
    "edit-video": "LightCraft can list your clips but can't play or edit them.",
    "use-without-an-account":
      "Lightroom needs an Adobe plan after the free week. LightCraft never asks you to sign in.",
    linux:
      "Adobe Lightroom and LightCraft both run on Mac and Windows. LightCraft has a Linux version.",
    "share-web-galleries":
      "Lightroom can give friends or clients a link to an album. With LightCraft, you export the photos and share them another way.",
    "cloud-sync":
      "Lightroom stores originals online and shows them on every device. LightCraft keeps its library on one computer, so you need your own backup.",
    "edit-on-a-phone":
      "Lightroom has apps for iPhone, iPad and Android. LightCraft is for computers.",
  },
  questions: [
    [
      "Can a developer automate photo exports?",
      "**An AI assistant can develop and export photos** through the MCP server in LightCraft’s separate command-line app. We checked the code without running the server.",
      "MCP server code",
      "https://github.com/storytold/lightcraft/blob/4ddea79fae78d10b3d2b86ac108a26fa9ed01581/crates/mcp/src/lib.rs",
    ],
    [
      "Is LightCraft really free?",
      "LightCraft is open source and **doesn’t require a subscription**. Its makers sell optional plans for making AI pictures and video.",
      "What the makers charge for",
      "https://getartcraft.com/pricing",
    ],
    [
      "Can I move my Lightroom Classic library to LightCraft?",
      "**Edits can look different**, and Smart Collections become ordinary albums. The desktop app reads your catalog without changing it and brings over ratings, flags, keywords, collections and supported edits.\n\nThe web app has no command for importing a catalog.",
      "What LightCraft brings over from Lightroom",
      "https://github.com/storytold/lightcraft/blob/v0.23.0/docs/lightroom-catalog-import.md",
    ],
    [
      "Will my Lightroom presets work in LightCraft?",
      "**A preset that needs a separate profile may have no visible effect.** The Mac app applied our XMP and .lrtemplate presets. LightCraft substitutes its own version of Adobe Color.\n\nIn the web app, Import Profiles & Presets didn’t open a file picker.",
      "The report about presets",
      "https://github.com/storytold/lightcraft/issues/1001",
    ],
    [
      "Can LightCraft replace Pixelmator Pro?",
      "Only for sorting and developing photos. **Keep Pixelmator Pro for posters, collages or cutouts** because LightCraft lacks layers and editable text, and it opens Photoshop files as flat pictures.",
      "LightCraft next to Pixelmator Pro",
      "https://www.agent-native.com/apps/alternatives/pixelmator/",
    ],
    [
      "When do I need LightCraft for Mac?",
      "**Use the Mac app to import a Lightroom Classic catalog.**\n\nThe side-by-side sunrise comparison shows the Mac app. The library backup message comes from the web app.",
      "Download LightCraft’s desktop app",
      "https://github.com/storytold/lightcraft/releases/latest",
    ],
    [
      "Can LightCraft add a location from a GPS track?",
      "In LightCraft, choose Photo → Metadata → Auto-Tag from Tracklog and open a GPX file. Set the time zone to match your camera and choose Add Locations. With UTC selected, LightCraft said it had added the location. We haven’t checked the coordinates in an exported photo.",
      "How we checked location tagging",
      "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/visual/README.md#adding-a-location-in-lightcraft",
    ],
  ],
  reports: [
    {
      name: "Adobe Lightroom",
      love: "**Noise reduction for high-ISO photos** and a short learning curve.",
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
      love: "**Familiar color controls** for people coming from Lightroom.",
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
          text: "Masking still needs some work - the auto generated mask for background is no where near as mature as Lightroom and some of the options require an AI to be connected up which I did not do.",
          emphasis: "Masking still needs some work",
          source: "Cameraderie, 2026",
          href: "https://cameraderie.org/threads/lightcraft-an-adobe-lightroom-alternative-first-impression.61665/",
        },
      ],
    },
  ],
};
