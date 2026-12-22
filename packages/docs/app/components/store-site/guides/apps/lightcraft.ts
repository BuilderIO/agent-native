import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const lightcraft: AppGuide = {
  id: "lightcraft",
  name: "LightCraft",
  path: "/apps/reviews/lightcraft/",
  title: "LightCraft review: Can it replace Lightroom in 2027?",
  description:
    "LightCraft suits people who edit now and then on one computer. Keep Lightroom for paid work, phone editing or edits that must keep the same colors.",
  edition: "Checked December 2026 · LightCraft 0.22.0 and 0.23.0 for Mac",
  choice:
    "A free, open-source Lightroom alternative for Mac, Windows and Linux",
  reason:
    "LightCraft works much like Lightroom, keeps your photos on your own computer and costs nothing. It suits people who edit now and then and don't need Lightroom's exact colors.",
  window: {
    src: "/store-preview/guides/lightroom/edit-lightcraft.webp",
    width: 2160,
    height: 1350,
    alt: "A misty purple heath at sunrise in LightCraft, with thumbnails below and light and color sliders on the right",
  },
  verdict: {
    intro:
      "LightCraft sets out to be a free Lightroom, and it looks the part. It suits someone with a folder of photos on one computer who doesn't want to pay $11.99 a month to edit a few of them. It suits you less if you shoot RAW and love how Lightroom makes those files look, because that's where its users complain most.",
    good: [
      "**You'll know where things are.** Stars, flags, side-by-side comparison and the light and color sliders are where a Lightroom user would look for them. One person who tried it for color correction found it very similar.",
      "**Your presets can come with you.** LightCraft's makers say their desktop app reads current and older Lightroom preset files, though not Adobe's own color profiles. One user says every preset they had in Lightroom Classic came across.",
      "**Your originals stay put.** LightCraft saves your edits separately from the photo, on your own computer. If you stop using it, the files you shot are exactly as you left them.",
    ],
    bad: [
      "**RAW photos may not look the way you expect.** For many cameras, LightCraft estimates the colors, so the same slider values give you a different picture. Several photographers found their RAW files flat, washed out or simply worse than in Lightroom.",
      "**Masks let people down.** Darkening a sky by hand worked for us. For most photos, the one-click Sky and Subject buttons follow simple rules instead of using an AI model, according to LightCraft's documentation, and masking is one of the most common complaints.",
      "**It stays on one computer.** There's no phone app, no cloud library and no way to share an album as a web page. With Lightroom, you can start an edit on your phone and finish it on a laptop.",
    ],
  },
  slides: [
    {
      src: "/store-preview/guides/lightroom/edit-lightcraft.webp",
      alt: "A misty purple heath at sunrise in LightCraft, with light and color sliders on the right",
      caption:
        "LightCraft puts thumbnails below the photo and sliders on the right. Small photos: indygnome (CC BY 2.0), ESA/Hubble (CC BY 4.0), Pablo Garcia Saldaña and Jonatan Pie.",
      width: 2160,
      height: 1350,
      credit: {
        text: "Photo: Kees, CC0",
        href: "https://discuss.pixls.us/t/13804",
      },
    },
    {
      src: "/store-preview/guides/lightroom/compare-lightcraft.webp",
      alt: "Two sunrise photos of a heath side by side in LightCraft with stars under each",
      caption:
        "The same pair in LightCraft. **Zoom into one and the other follows,** so you can check focus on both.",
      credit: {
        text: "Photo: Kees, CC0",
        href: "https://discuss.pixls.us/t/13804",
      },
    },
    {
      src: "/store-preview/guides/lightroom/mask-lightcraft.webp",
      alt: "The heath photo in LightCraft with a red overlay across the sky and a panel of mask tools",
      caption:
        "Darkening the sky in LightCraft. **Two lines on the photo show where the change starts and ends.**",
      credit: {
        text: "Photo: Kees, CC0",
        href: "https://discuss.pixls.us/t/13804",
      },
    },
  ],
  headline: "How does LightCraft feel next to Lightroom?",
  body: "Very familiar. The photo sits in the middle, thumbnails run along the bottom, and the editing panels come in much the same order: light, color, effects, detail. **If you've used Lightroom, you can start straight away.** It's also young. The first version came out in October 2026, its makers still call it alpha software, and people run into tools that are missing or don't work well yet.",
  result:
    "In our test, LightCraft for Mac kept a five-star rating and a Pick flag after a restart. The stars also went into the exported JPEG.",
  snag: "The Pick flag didn't. It stayed in LightCraft's own library, so use stars for anything another app needs to see.",
  comparison: "Features",
  tradeoff:
    "LightCraft covers the everyday work: ratings, albums, comparing shots, brightening one area by hand and copying edits across a shoot. **Lightroom adds phone editing, cloud sync, web albums and AI enlarging.** Several other tools exist in LightCraft but do less, such as sky and subject selection, object removal and noise cleanup. LightCraft needs no account, and it also runs on Linux.",
  compatibility: {
    heading: "Will your RAW photos look right in LightCraft?",
    body: "They'll probably open, but don't count on Lightroom's look. LightCraft's makers have checked 557 of the 1,446 cameras on Adobe's list with real files, and estimate that those cover most photographers. **Color is the weaker part.** For many cameras LightCraft works it out from the small JPEG inside the RAW file, and its makers say it's close to Lightroom's but not the same. Some files open only as a preview, so you can't edit the full RAW. They include Nikon High Efficiency files, compressed Olympus and OM System files, uncompressed files from a few Nikons, and files from some older or medium-format cameras. Try ten of your own photos before you move a whole shoot.",
    evidence: {
      label: "What LightCraft's makers say about RAW files",
      href: "https://github.com/storytold/lightcraft/blob/v0.23.0/docs/raw-parity.md",
    },
  },
  takeaway:
    "**Choose LightCraft if you edit on one computer, now and then, and like what it does with your own photos.** Keep Lightroom for paid work, for editing on your phone, or if you have years of finished edits that must look the same. If you want layers and text as well, Pixelmator Pro costs $49.99 once on a Mac.",
  feedback:
    "LightCraft has grades for features and development. Speed, compatibility and user feedback aren't graded yet, so there's no overall grade. Most of the feature list comes from what each maker publishes. We tried three of the features ourselves in both apps: ratings and flags, comparing two photos, and adjusting one area by hand.",
  original: "lightroom",
  studies: {},
  stories: [
    {
      kind: "story",
      id: "compare-shots",
      heading: "Can you compare two similar shots in LightCraft?",
      blocks: [
        {
          text: [
            "Yes. Pick two photos, open Compare and zoom in. **Both move together, so you see the same detail in each.** You can star or flag the better one without leaving. In the LightCraft from our Store, the free Blink Compare mod flips between the two in the same spot, which makes a small change in focus easier to see. Both photos stay selected after you flag one, so click your favorite before you export.",
          ],
        },
        {
          images: [
            {
              label: "LightCraft",
              src: "/store-preview/guides/lightroom/compare-lightcraft.webp",
              alt: "Two sunrise photos of a heath side by side in LightCraft, with stars under each",
              width: 2160,
              height: 1350,
            },
            {
              label: "LightCraft",
              src: "/store-preview/guides/lightroom/blink-compare-lightcraft.webp",
              alt: "A flower picture filling LightCraft's window while the Blink Compare mod shows the second of two versions",
              detail: "with the mod",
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
          href: "https://www.agent-native.com/apps/?tab=mods&mod=lightcraft-blink-compare",
        },
      ],
    },
    {
      kind: "images",
      id: "darken-the-sky",
      heading: "Can you darken just the sky in LightCraft?",
      body: "Yes. Drag a gradient down from the top and only that part of the photo changes. **The red shows what LightCraft will darken**, and it fades out as it reaches the flowers. Lightroom does it the same way. For a skyline or a person, Lightroom's one-click selections are probably the safer bet, though we haven't compared them. LightCraft has Sky and Subject buttons too, but its documentation says that for most photos they follow simple rules instead of using an AI model, and users complain about the results.",
      images: [
        {
          label: "LightCraft",
          src: "/store-preview/guides/lightroom/mask-lightcraft.webp",
          alt: "The heath photo in LightCraft with a red overlay across the sky and a panel of mask tools",
          width: 2160,
          height: 1350,
        },
        {
          label: "Lightroom",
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
    {
      kind: "images",
      id: "ratings-travel",
      heading: "Do LightCraft's star ratings show up in other apps?",
      body: "They should. With Metadata set to All, LightCraft wrote our five stars into the JPEG in both of the usual places, EXIF and XMP. **We haven't opened that file in Lightroom, so try one before you rely on it.** The same window makes a smaller copy for email or a website, and can leave out where the photo was taken.",
      images: [
        {
          label: "LightCraft",
          src: "/store-preview/guides/lightroom/export-lightcraft.webp",
          alt: "LightCraft's Export window with the size set to 2048 pixels, Metadata set to All and a box for removing location info",
          width: 1440,
          height: 960,
        },
      ],
      credit: [
        "Photo: ",
        {
          text: "NASA, Apollo 11",
          href: "https://www.lpi.usra.edu/resources/apollo/images/print/AS11/40/5878.jpg",
        },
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
      "Yes, according to LightCraft's documentation for its desktop app. It says LightCraft reads your catalog without changing it and brings over ratings, flags, keywords, collections and the edits it supports. **Edits won't look exactly the same**, and Smart Collections turn into ordinary albums. Keep Lightroom until you've checked the photos you care about.",
      "What LightCraft brings over from Lightroom",
      "https://github.com/storytold/lightcraft/blob/v0.23.0/docs/lightroom-catalog-import.md",
    ],
    [
      "Will my Lightroom presets work in LightCraft?",
      "Many should, though they may look a little different. LightCraft's documentation says presets built on Lightroom's basic profiles, such as Adobe Color, use its own versions. **A preset that gets its whole look from a separate profile file may change nothing in version 0.23.0.** The report about that is still open.",
      "The report about presets",
      "https://github.com/storytold/lightcraft/issues/1001",
    ],
    [
      "Can LightCraft replace Pixelmator Pro?",
      "Only for sorting and developing photos. LightCraft has no layers and no text you can edit later, and it opens a Photoshop file as one flat picture. **For posters, collages or cutouts, stay with Pixelmator Pro.**",
      "LightCraft next to Pixelmator Pro",
      "https://www.agent-native.com/apps/alternatives/pixelmator/",
    ],
    [
      "Is the LightCraft in the Agent-Native Store the full version?",
      "Not quite. It imports, sorts, edits and exports photos, but it can't open a Lightroom Classic catalog or import Lightroom presets. **For those, use the desktop app from LightCraft's makers.**",
      "How the Store version differs",
      "https://www.agent-native.com/apps/alternatives/lightroom/",
    ],
  ],
  reports: [
    {
      name: "Adobe Lightroom",
      love: "**Good results without much learning**, and noise reduction that rescues dark photos.",
      miss: "**Paying once.** People who edit a few times a year resent the monthly bill most.",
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
      love: "**A familiar layout and Lightroom presets that carry over**, for free.",
      miss: "**Better color from RAW files, and masks they can trust.**",
      quotes: [
        {
          text: "I tried Lightcraft (Lightroom alternative) for some color correction. It worked fine and the UI is very similar to Lightroom.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50004576",
        },
        {
          text: "seems to be good enough for me! no problem getting sony ARW files off the card, or working with them, and all the adjustments I usually use seem to behave as expected",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/benadamx.bsky.social/post/3mxu764hss22z",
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
