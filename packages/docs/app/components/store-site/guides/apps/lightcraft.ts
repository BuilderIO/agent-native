import { clipSlide, lightcraftExposure, lightcraftNightfall } from "../clips";
import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const lightcraft: AppGuide = {
  id: "lightcraft",
  name: "LightCraft",
  path: "/apps/reviews/lightcraft/",
  title: "LightCraft review: Can it replace Lightroom in 2027?",
  description:
    "LightCraft has a familiar Lightroom layout. Large RAW exports crashed in the web edition we tested, so we’ve paused Get for now.",
  intro:
    "LightCraft puts the photos, ratings and sliders where a Lightroom user would look for them. But will your favorite RAW files still look the same?",
  edition:
    "December 2026 · We tried versions 0.22.0 and 0.23.0 of the web edition and the Mac app.",
  choice:
    "A free, open-source Lightroom alternative for Mac, Windows and Linux",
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
      "LightCraft keeps your original photos on your computer and has no subscription fee. RAW colors can differ from Lightroom’s. **We’ve paused Get because the web edition crashed during large RAW exports.** Our edits were still there when we reopened it.",
    good: [
      "**You can check focus on two shots at once.** In LightCraft for Mac, zoom in on one photo and the other follows. You can rate your pick without leaving the comparison.",
      "**The desktop app can read Lightroom presets.** Its makers say it accepts both .xmp and .lrtemplate files. Check the color afterwards, especially if the preset needs a separate profile.",
      "**Your originals stay put.** LightCraft’s makers say the desktop app saves your edits separately on your computer.",
    ],
    bad: [
      "**Exporting RAW photos crashed the web edition.** It crashed in 6 of 8 batches with a 42-megapixel photo and on every single export from 45 megapixels up. In a separate test, five tries at exporting 20 large RAW photos together left us no files. A batch of 14 smaller photos worked both times.",
      "**Check the colors in RAW photos.** LightCraft’s makers say it estimates color for many cameras from the JPEG inside the RAW file. Matching Lightroom’s slider settings can give you a different picture.",
      "**Check what the automatic masks select.** On a lake photo in the web edition, Sky included part of the mountains and Subject selected a soft patch in the middle.",
      "**You need your own backup.** LightCraft has no cloud library or shared web albums. Keep Lightroom if you want to start an edit on your phone and finish it on a laptop.",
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
      caption: "This is LightCraft’s web edition.",
    }),
    {
      src: "/store-preview/guides/lightroom/compare-lightcraft.webp",
      alt: "Two sunrise photos of a heath side by side in LightCraft with stars under each",
      caption: "LightCraft for Mac.",
      credit: {
        text: "Photo: Kees, CC0",
        href: "https://discuss.pixls.us/t/13804",
      },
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
    caption: "This is LightCraft’s web edition.",
  },
  headline: "How does LightCraft feel next to Lightroom?",
  body: "**You won’t have to relearn the basics.** In LightCraft for Mac, light, color, effects and detail follow much the same order as in Lightroom. Its makers still call it alpha software, so keep a second copy of anything you can’t reshoot.",
  result:
    "Star ratings stay put after you restart LightCraft for Mac, and they go into the exported JPEG too.",
  snag: "Pick flags may not leave the Mac app’s library. We couldn’t find ours in the exported JPEG, so use stars if you want the rating in the file.",
  comparison: "Features",
  tradeoff:
    "LightCraft for Mac covers comparing, rating and developing photos on one computer. **Lightroom adds phone editing, cloud sync and shared web albums.** If you use those every day, switching means changing how you organize and share your work. The features grade is for LightCraft’s desktop app. Get installs the web edition, and we’ve only checked part of it there.",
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
            "In version 0.23.0, all five photos up to 42 megapixels exported at full size. All four from 45 to 60 megapixels crashed it without a message. They came from a Nikon D850, a Canon EOS R5, a Fujifilm GFX 50R and a Sony a7R IV.",
          ],
        },
        {
          app: "RAW batches (web edition)",
          cells: [
            {
              status: "partial",
              text: "Batches with a 42 MP photo crashed in 6 of 8 tries",
            },
            "Batches of 12 and 20 photos up to 30 megapixels exported. Leave larger photos out of a batch.",
          ],
        },
        {
          app: "Lightroom presets (.xmp / .lrtemplate)",
          cells: [
            {
              status: "unknown",
              text: "Read by the desktop app, per its makers",
            },
            "LightCraft’s makers say it accepts both kinds of file. In the web edition, no file picker appeared when we chose Import Profiles & Presets. Check the color afterwards, especially presets that need a separate profile.",
          ],
        },
      ],
    },
    body: "**Expect to redo some of your color.** Lightroom’s slider settings gave us a different picture from the same Canon RAW files in LightCraft. If clients expect every shoot to match, or your style depends on one finished look, that’s a reason to stay with Lightroom.\n\nCheck your camera too. LightCraft’s makers verified files from 557 of the 1,446 camera models on Adobe’s list for version 0.23.0. They say some Nikon, Olympus and OM System files open only as previews, so you can’t edit the full RAW.",
    evidence: {
      label: "What LightCraft's makers say about RAW files",
      href: "https://github.com/storytold/lightcraft/blob/v0.23.0/docs/raw-parity.md",
    },
  },
  takeaway:
    "**Try LightCraft if you sort and edit on one computer.** Start with a copy of a finished shoot. Keep Lightroom if you edit on your phone, share web albums or need years of finished edits to look the same.",
  feedback:
    "One person found LightCraft’s layout very close to Lightroom’s. Another couldn’t get their photos to look good, and a third was let down by the masking.",
  method: [
    [
      "In LightCraft 0.23.0 for Mac, our Canon RAW photos opened. We compared photos and darkened a sky in Lightroom 10.1 and LightCraft 0.23.0 for Mac. We placed the gradient separately in each app, so the two pictures cover slightly different areas. We checked ratings and flags in Lightroom and LightCraft 0.22.0 for Mac. In LightCraft’s web edition, we drew a gradient over the sky on a lake photo and set Exposure to +2.34. On a JPEG of the northern lights, we set Noise Reduction to 58.",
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
  credits: [
    {
      text: "Pictures: LightCraft for Mac in the comparison picture; the light, grid, nightfall and exposure-slider clips are LightCraft’s web edition.",
    },
  ],
  stories: [
    {
      kind: "story",
      id: "compare-shots",
      heading: "Is LightCraft good for picking the best shots?",
      blocks: [
        {
          text: [
            "**Yes, if you like to choose by eye.** Put two similar shots side by side in LightCraft for Mac and zoom in. Both move together, so the softer one gives itself away, just as in Lightroom. LightCraft’s makers say it can also group similar shots and spot blurry ones, but it can’t tell when someone’s eyes are closed. For weddings and group portraits, you’d still check every face.\n\n**Mark your picks with stars.** They go into the exported JPEG, while our Pick flag didn’t turn up there. Before you export, click just the one you want, because flagging a favorite can leave both photos selected. In the Agent-Native version, the optional Blink Compare mod switches between two shots at the same zoom.",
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
        "Photos: ",
        {
          text: "Kees, CC0",
          href: "https://discuss.pixls.us/t/13804",
        },
        " (left). The flower is LightCraft's own sample picture. Mod: ",
        {
          text: "Blink Compare",
          href: "https://www.agent-native.com/apps/mods/lightcraft-blink-compare/",
        },
      ],
    },
    {
      kind: "images",
      id: "darken-the-sky",
      heading: "Can you fix one part of a photo in LightCraft?",
      body: "**Yes for skies, but it’s slower for people.** Drag a gradient down from the top of the photo, as in Lightroom, and the effect fades out before it reaches whatever is below. A red overlay shows what will change.\n\n**Don’t count on one-click selections.** On a lake photo in the web edition, Sky took in part of the mountains. Lightroom can pick out each person, then just their hair or skin, while in LightCraft you’d brush over those by hand. That’s fine for a landscape and tiring across a set of portraits.",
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
      credit: [
        "Photo: ",
        {
          text: "Kees, CC0",
          href: "https://discuss.pixls.us/t/13804",
        },
        ". Small photos: ",
        {
          text: "eagle owl by indygnome",
          href: "https://commons.wikimedia.org/wiki/File:Bubo_bubo_portrait.jpg",
        },
        " (",
        {
          text: "CC BY 2.0",
          href: "https://creativecommons.org/licenses/by/2.0/",
        },
        "), ",
        {
          text: "Omega Nebula by ESA, NASA, J. Hester (Arizona State University)",
          href: "https://esahubble.org/images/heic0305a/",
        },
        " and ",
        {
          text: "Bug Nebula by ESA/NASA & Albert Zijlstra",
          href: "https://esahubble.org/images/heic0407a/",
        },
        " (both ",
        {
          text: "CC BY 4.0",
          href: "https://creativecommons.org/licenses/by/4.0/",
        },
        "), ",
        {
          text: "desert bus by Pablo Garcia Saldaña",
          href: "https://commons.wikimedia.org/wiki/File:Abandoned_bus_in_San_Pedro_de_Atacama_(Unsplash).jpg",
        },
        " and ",
        {
          text: "arctic fox by Jonatan Pie",
          href: "https://commons.wikimedia.org/wiki/File:Vulpes_lagopus_in_Iceland.jpg",
        },
        " (both CC0).",
      ],
    },
  ],
  questions: [
    [
      "Is LightCraft really free?",
      "Yes. It's open source and you don't need a subscription. Its makers also sell optional plans for making AI pictures and video, and you can edit photos without one.",
      "What the makers charge for",
      "https://getartcraft.com/pricing",
    ],
    [
      "Can I move my Lightroom Classic library to LightCraft?",
      "LightCraft’s desktop guide says the app reads your catalog without changing it and brings over ratings, flags, keywords, collections and supported edits. **Edits can look different**, and Smart Collections become ordinary albums. The web edition has no command for this.",
      "What LightCraft brings over from Lightroom",
      "https://github.com/storytold/lightcraft/blob/v0.23.0/docs/lightroom-catalog-import.md",
    ],
    [
      "Will my Lightroom presets work in LightCraft?",
      "LightCraft’s makers say the desktop app reads Lightroom presets and substitutes its own version of Adobe Color. **A preset that needs a separate profile may have no visible effect in version 0.23.0.** In the web edition, no file picker appeared when we chose Import Profiles & Presets.",
      "The report about presets",
      "https://github.com/storytold/lightcraft/issues/1001",
    ],
    [
      "Can LightCraft replace Pixelmator Pro?",
      "Only for sorting and developing photos. LightCraft has no layers and no text you can edit later, and its documentation says it opens a Photoshop file as one flat picture. **For posters, collages or cutouts, stay with Pixelmator Pro.**",
      "LightCraft next to Pixelmator Pro",
      "https://www.agent-native.com/apps/alternatives/pixelmator/",
    ],
    [
      "How does LightCraft’s web edition differ from the Mac app?",
      "LightCraft’s web edition, version 0.23.0, can’t import a Lightroom catalog, and no file picker appeared when we chose Import Profiles & Presets. The web edition crashed in 6 of 8 batch exports that included a 42-megapixel RAW photo and every time we exported a single RAW photo of 45 megapixels or more. The separate test with 20 large RAW photos also used web version 0.23.0. One of its five tries ran in a visible window on an M4 Mac mini with macOS 27.2, and four ran hidden. For the Mac app, download LightCraft from its makers. Our LightCraft pictures of the heath show the Mac app.",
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
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=42558834",
        },
        {
          text: "I used RawTherapee a ton, but changed to Lightroom because the denoising is so much better.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=44514206",
        },
        {
          text: "My use case is: do some photos once every two months and make them better using lightroom. Paying monthly for it makes really no sense for me.",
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
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50004576",
        },
        {
          text: "I couldn't get any of my photos to look nice, using the workflows I was used to from Lightroom. It felt cheap, unfinished, and barely usable",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50056533",
        },
        {
          text: "I thought LightCraft was cool until I tried masking. It was really bad.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50802368",
        },
      ],
    },
  ],
};
