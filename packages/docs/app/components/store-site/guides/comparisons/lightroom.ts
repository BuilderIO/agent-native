import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const lightroom: GuideData = {
  slug: "lightroom",
  grid: {
    apps: ["Adobe Lightroom", "LightCraft", "darktable"],
    rows: [
      {
        id: "open-raw-photos",
        name: "Open RAW photos from your camera",
        values: ["verified", "partial", "verified"],
        note: "In LightCraft's web edition, version 0.23.0, all five individual photos up to 42 megapixels exported at full size. Batch exports with a 42-megapixel RAW photo crashed in 6 of 8 tries, and every export of a single RAW photo of 45 megapixels or more crashed. Edits were still there on reopening. LightCraft's Mac app, version 0.23.0, opened our Canon RAW photos. Its makers say LightCraft handles most Canon, Nikon, Sony, Fujifilm and Panasonic files; compressed Olympus and OM System files, Nikon's High Efficiency files and uncompressed files from a few Nikons open only as the JPEG preview saved inside, so you can't edit the full RAW. darktable's makers say it supports most modern cameras, and all 20 RAW photos tried in it opened, from Canon, Nikon, Sony and Fujifilm cameras. Check yours on the makers' list before you move a shoot.",
        sources: [
          "https://helpx.adobe.com/camera-raw/desktop/dng-and-file-formats/camera-raw-plug-supported-cameras.html",
          "https://github.com/storytold/lightcraft/blob/4ddea79fae78d10b3d2b86ac108a26fa9ed01581/docs/raw-parity.md",
          "https://docs.darktable.org/usermanual/5.8/en/overview/supported-file-formats/",
        ],
      },
      {
        id: "import-photos",
        name: "Import photos from a folder or memory card",
        values: ["verified", "verified", "verified"],
        note: "All three desktop apps can bring in a shoot from a folder or card. LightCraft and darktable can also catalog files where they are on disk. We haven’t checked this in LightCraft’s web edition, the one Get installs.",
        sources: [
          "https://helpx.adobe.com/lightroom/desktop/add-import-and-capture-photos/add-photos.html",
          "https://github.com/storytold/lightcraft/blob/cc863a3bbc2bb9f8e79f25f10393299d09614f2d/docs/user/guides/import-photos.md",
          "https://docs.darktable.org/usermanual/5.8/en/module-reference/utility-modules/lighttable/import/",
        ],
      },
      {
        id: "light-and-color",
        name: "Adjust light and color",
        values: ["verified", "verified", "verified"],
        note: "In Lightroom and LightCraft, you can change exposure, contrast, highlights, shadows and saturation for the whole photo. We set exposure, highlights, shadows and vibrance in both of their Mac apps. In LightCraft’s web edition, version 0.23.0, we raised the exposure of nine RAW photos, one at a time. In darktable, exposure, contrast and saturation sit in separate modules.",
        sources: [
          "https://www.agent-native.com/store-preview/guides/lightroom/edit-lightroom.webp",
          "https://github.com/storytold/lightcraft/blob/v0.23.0/docs/parity-checklist.md?plain=1#L188-L204",
          "https://docs.darktable.org/usermanual/development/en/module-reference/processing-modules/filmic-rgb/",
        ],
        tested: [0, 1],
      },
      {
        id: "white-balance",
        name: "Fix white balance",
        values: ["verified", "verified", "verified"],
        note: "In Lightroom and LightCraft, you can change the temperature and tint, or pick a neutral point with the eyedropper. The Temp slider was tried in the 0.22.0 web edition, not 0.23.0. darktable has sliders for both, plus presets.",
        sources: [
          "https://www.agent-native.com/store-preview/guides/lightroom/edit-lightroom.webp",
          "https://github.com/storytold/lightcraft/blob/v0.23.0/docs/parity-checklist.md?plain=1#L199-L202",
          "https://docs.darktable.org/usermanual/development/en/module-reference/processing-modules/white-balance/",
        ],
      },
      {
        id: "hand-drawn-masks",
        name: "Brighten or darken one area by hand",
        values: ["verified", "verified", "verified"],
        note: "Adobe Lightroom and LightCraft both have a brush, a straight gradient for skies and a round one for faces or light. A straight gradient was tried in both Mac apps and LightCraft's web edition. darktable has a brush, circles, ellipses, free shapes and gradients.",
        sources: [
          "https://helpx.adobe.com/lightroom/desktop/edit-photos/masking.html",
          "https://github.com/storytold/lightcraft/tree/v0.23.0#readme",
          "https://docs.darktable.org/usermanual/5.8/en/darkroom/masking-and-blending/masks/drawn/",
        ],
        tested: [0, 1],
      },
      {
        id: "straighten",
        name: "Crop and straighten leaning buildings",
        values: ["verified", "partial", "verified"],
        note: "Adobe Lightroom and LightCraft both have cropping and sliders for tilted walls. LightCraft's makers say its automatic straightening can miss on real buildings, so you may need the sliders. darktable can find converging vertical and horizontal lines by itself and straighten them, or you draw the lines and set the sliders by hand.",
        sources: [
          "https://helpx.adobe.com/lightroom/desktop/edit-photos/crop-rotate-geometry.html",
          "https://github.com/storytold/lightcraft/blob/4ddea79fae78d10b3d2b86ac108a26fa9ed01581/docs/parity-checklist.md?plain=1#L227",
          "https://docs.darktable.org/usermanual/5.8/en/module-reference/processing-modules/rotate-perspective/",
        ],
      },
      {
        id: "bring-lightroom-presets",
        name: "Use your Lightroom presets",
        values: ["verified", "partial", "partial"],
        note: "LightCraft's makers say its desktop app imports them, but can't read Adobe's own color profile files. Check a few before you rely on them. darktable does not import Lightroom preset files as presets. It can read some edits, such as exposure and crop, from the small settings file (XMP) Lightroom saves beside a photo. Its makers warn that the result won't match exactly.",
        sources: [
          "https://helpx.adobe.com/lightroom/desktop/kb/faq-install-presets-profiles.html",
          "https://github.com/storytold/lightcraft/blob/4ddea79fae78d10b3d2b86ac108a26fa9ed01581/docs/parity-checklist.md?plain=1#L86",
          "https://docs.darktable.org/usermanual/5.8/en/overview/sidecar-files/sidecar-import/",
        ],
      },
      {
        id: "export-photo",
        name: "Export a finished photo",
        values: ["verified", "partial", "verified"],
        note: "In Lightroom and LightCraft, you can save an edited photo as a JPEG and choose its size and quality. LightCraft's web edition, version 0.23.0, exported five RAW photos of up to 42 megapixels at full size, one at a time; batch exports including a 42-megapixel RAW photo crashed in 6 of 8 tries, and every export of a single RAW photo of 45 megapixels or more crashed. darktable lets you choose the size and quality too.",
        sources: [
          "https://www.agent-native.com/store-preview/guides/lightroom/export-lightroom.webp",
          "https://github.com/storytold/lightcraft/blob/v0.22.0/docs/parity-checklist.md?plain=1#L402",
          "https://docs.darktable.org/usermanual/development/en/module-reference/utility-modules/shared/export/",
        ],
      },
      {
        id: "ratings-and-flags",
        name: "Star ratings and flags",
        values: ["verified", "verified", "verified"],
        note: "Rate your favorites and reject the misses in any of the three. Some shortcut keys differ between Lightroom and LightCraft for Mac. darktable gives each photo zero to five stars and a reject mark, and you can filter the library by rating.",
        sources: [
          "https://helpx.adobe.com/lightroom/desktop/organize-photos/organize-photos.html",
          "https://github.com/storytold/lightcraft/tree/v0.23.0#readme",
          "https://docs.darktable.org/usermanual/5.8/en/lighttable/digital-asset-management/star-color/",
        ],
        tested: [0, 1],
      },
      {
        id: "compare-two-photos",
        name: "Compare two photos side by side",
        values: ["verified", "verified", "verified"],
        note: "Adobe Lightroom and LightCraft can both zoom the two photos together, which helps when you're checking focus. We compared two photos in both of their Mac apps. darktable's manual describes the same: all the photos in view zoom and move together.",
        sources: [
          "https://helpx.adobe.com/lightroom/desktop/organize-photos/compare-photos.html",
          "https://github.com/storytold/lightcraft/tree/v0.23.0#readme",
          "https://docs.darktable.org/usermanual/5.8/en/lighttable/lighttable-modes/culling/",
        ],
        tested: [0, 1],
      },
      {
        id: "copy-edits",
        name: "Copy edits across a shoot",
        values: ["verified", "verified", "verified"],
        note: "Fix one photo, then paste its settings onto the rest. darktable copies the whole edit history from one photo and pastes it onto every photo you select, or only the steps you pick.",
        sources: [
          "https://helpx.adobe.com/lightroom/desktop/edit-photos/presets.html",
          "https://github.com/storytold/lightcraft/tree/v0.23.0#readme",
          "https://docs.darktable.org/usermanual/5.8/en/module-reference/utility-modules/shared/copy-paste/",
        ],
      },
      {
        id: "albums",
        name: "Albums and smart albums",
        values: ["verified", "verified", "verified"],
        note: "Adobe Lightroom and LightCraft can both fill an album for you from rules such as a rating or camera. darktable calls these collections: a set of filters over folder, rating, tags and camera that stays filled as those details change, and you can attach tags by hand too.",
        sources: [
          "https://apps.apple.com/us/app/adobe-lightroom/id1451544217?mt=12",
          "https://github.com/storytold/lightcraft/tree/v0.23.0#readme",
          "https://docs.darktable.org/usermanual/5.8/en/module-reference/utility-modules/shared/collections/",
        ],
      },
      {
        id: "find-by-date-or-keyword",
        name: "Find photos by date or keyword",
        values: ["verified", "verified", "verified"],
        note: "All three desktop apps can narrow the library to a date or a keyword. Lightroom and darktable also let you filter by camera model. LightCraft’s desktop library has Keywords and By Date views. We haven’t checked this in its web edition, the one Get installs.",
        sources: [
          "https://helpx.adobe.com/lightroom/desktop/organize-photos/organize-photos.html",
          "https://github.com/storytold/lightcraft/blob/cc863a3bbc2bb9f8e79f25f10393299d09614f2d/docs/library-shortcuts.md?plain=1#L114",
          "https://docs.darktable.org/usermanual/5.8/en/module-reference/utility-modules/shared/collections/",
        ],
      },
      {
        id: "clean-up-noise",
        name: "Rescue very grainy photos",
        values: ["verified", "partial", "verified"],
        note: "LightCraft's desktop app has a one-switch cleanup for RAW files from most cameras, but not Fujifilm X-Trans files or JPEGs. It doesn't use an AI model unless you add one. Lightroom and LightCraft also have noise sliders you set yourself. darktable cleans up noise automatically with settings made for more than 300 camera models, and you can adjust them. It also has an AI cleanup, which you turn on and download first.",
        sources: [
          "https://helpx.adobe.com/lightroom/desktop/edit-photos/enhance-details.html",
          "https://github.com/storytold/lightcraft/blob/4ddea79fae78d10b3d2b86ac108a26fa9ed01581/docs/denoise.md",
          "https://docs.darktable.org/usermanual/5.8/en/module-reference/processing-modules/denoise-profiled/",
        ],
      },
      {
        id: "remove-objects",
        name: "Remove distractions",
        values: ["verified", "partial", "partial"],
        note: "LightCraft fills the spot from nearby parts of the photo, which suits dust and small marks. Lightroom can also create new detail to fill a bigger gap. darktable's retouch module clones or heals over a spot from elsewhere in the photo, so a big removal still needs a clean area to copy from.",
        sources: [
          "https://apps.apple.com/us/app/adobe-lightroom/id1451544217?mt=12",
          "https://github.com/storytold/lightcraft/blob/4ddea79fae78d10b3d2b86ac108a26fa9ed01581/docs/parity-checklist.md?plain=1#L276",
          "https://docs.darktable.org/usermanual/5.8/en/module-reference/processing-modules/retouch/",
        ],
      },
      {
        id: "select-sky-or-subject",
        name: "Select the sky or subject in one click",
        values: ["verified", "partial", "partial"],
        note: "For most photos, LightCraft's Sky and Subject buttons follow simple rules instead of using an AI model. On a lake photo in the web edition, its sky selection took in the mountains too. Its desktop app can also select what you click or describe, but you have to get and set up a large AI model yourself first. darktable has a click-to-select AI object mask: click the sky or the subject and the model outlines it. There are no one-click Sky or Subject buttons, and the AI features are off until you turn them on and download a model.",
        sources: [
          "https://helpx.adobe.com/lightroom/desktop/edit-photos/masking.html",
          "https://github.com/storytold/lightcraft/blob/4ddea79fae78d10b3d2b86ac108a26fa9ed01581/docs/parity-checklist.md?plain=1#L302",
          "https://docs.darktable.org/usermanual/5.8/en/darkroom/masking-and-blending/masks/ai-masking/",
        ],
      },
      {
        id: "select-parts-of-a-person",
        name: "Select just hair, skin or teeth",
        values: ["verified", "missing", "partial"],
        note: "Lightroom finds each person and lets you pick what to adjust. In LightCraft, you'd brush over that part by hand. darktable does not pick out hair, skin or teeth for you. You click that part with its AI object tool, sometimes more than once, or brush it by hand. You turn the AI features on first.",
        sources: [
          "https://helpx.adobe.com/lightroom/desktop/edit-photos/masking.html",
          "https://github.com/storytold/lightcraft/blob/4ddea79fae78d10b3d2b86ac108a26fa9ed01581/docs/parity-checklist.md?plain=1#L306",
          "https://docs.darktable.org/usermanual/5.8/en/darkroom/masking-and-blending/masks/ai-masking/",
        ],
      },
      {
        id: "merge-photos",
        name: "Merge photos into an HDR or panorama",
        values: ["verified", "partial", "partial"],
        note: "LightCraft does both, but its makers list gaps in HDR merging. Its one-switch noise cleanup won't run on the merged photo, so clean up grain with the ordinary sliders. If your JPEGs don't record their exposure times, it merges them without undoing the brightness changes your camera made. darktable can merge bracketed RAW photos into one HDR photo. For panoramas, you need a separate app.",
        sources: [
          "https://helpx.adobe.com/lightroom-cc/using/hdr-panorama.html",
          "https://github.com/storytold/lightcraft/blob/4ddea79fae78d10b3d2b86ac108a26fa9ed01581/docs/parity-checklist.md?plain=1#L364",
          "https://docs.darktable.org/usermanual/5.8/en/module-reference/utility-modules/lighttable/selected-image/",
        ],
      },
      {
        id: "help-picking-the-best",
        name: "Help picking the best shots",
        values: ["verified", "partial", "partial"],
        note: "Adobe Lightroom and LightCraft can both group similar shots and spot blurry ones. LightCraft can't tell when someone's eyes are closed. darktable's culling mode shows shots side by side at full size so you can judge focus yourself. It has no automatic blur or closed-eye picking.",
        sources: [
          "https://apps.apple.com/us/app/adobe-lightroom/id1451544217?mt=12",
          "https://github.com/storytold/lightcraft/blob/4ddea79fae78d10b3d2b86ac108a26fa9ed01581/docs/parity-checklist.md?plain=1#L123",
          "https://docs.darktable.org/usermanual/5.8/en/lighttable/lighttable-modes/culling/",
        ],
      },
      {
        id: "find-people",
        name: "Find photos of one person",
        values: ["verified", "partial", "partial"],
        note: "LightCraft's desktop app needs extra downloads before it can find faces and suggest names. darktable does not find faces itself. A script its makers bundle can tag faces with people's names, but only after you install extra face-recognition software and set up example photos of each person.",
        sources: [
          "https://helpx.adobe.com/lightroom/desktop/organize-photos/organize-photos.html",
          "https://github.com/storytold/lightcraft/blob/4ddea79fae78d10b3d2b86ac108a26fa9ed01581/docs/parity-checklist.md?plain=1#L113",
          "https://github.com/darktable-org/lua-scripts/blob/0525bf8cad61b84a440122be329291f7215cdef5/contrib/face_recognition.lua",
        ],
      },
      {
        id: "move-a-classic-catalog",
        name: "Bring in a Lightroom Classic catalog",
        values: ["partial", "partial", "partial"],
        note: "None of the three brings everything. Lightroom leaves behind smart collections, folder structure and edit history. LightCraft's desktop app turns smart collections into ordinary albums, and edited photos can look different. darktable does not read a Classic catalog file. If Lightroom saved a small settings file (XMP) beside each photo, darktable reads the tags, ratings, color labels and some edits from it. Its makers warn that the look will differ.",
        sources: [
          "https://helpx.adobe.com/lightroom/desktop/migrate-photos/migrate-to-lightroom-cc.html",
          "https://github.com/storytold/lightcraft/blob/4ddea79fae78d10b3d2b86ac108a26fa9ed01581/docs/lightroom-catalog-import.md",
          "https://docs.darktable.org/usermanual/5.8/en/overview/sidecar-files/sidecar-import/",
        ],
      },
      {
        id: "print-photos",
        name: "Print photos and contact sheets",
        values: ["partial", "partial", "partial"],
        note: "Lightroom Classic, included when you buy from Adobe, prints directly. LightCraft's desktop app lays out the page and saves a PDF for you to print. darktable prints from its print view, with printer profiles where the system offers them. We found no contact sheet mode in its manual.",
        sources: [
          "https://helpx.adobe.com/lightroom-classic/desktop/help/printing-photos-basic-workflow.html",
          "https://github.com/storytold/lightcraft/tree/v0.23.0#readme",
          "https://docs.darktable.org/usermanual/5.8/en/print/overview/",
        ],
      },
      {
        id: "enlarge-with-ai",
        name: "Enlarge a photo with AI",
        values: ["verified", "missing", "partial"],
        note: "Lightroom's Super Resolution doubles a photo's width and height. LightCraft has no match for it. darktable can enlarge a photo two or four times with AI and saves it as a new TIFF file. You turn on its AI features and download a model first.",
        sources: [
          "https://helpx.adobe.com/lightroom/desktop/edit-photos/enhance-details.html",
          "https://github.com/storytold/lightcraft/blob/4ddea79fae78d10b3d2b86ac108a26fa9ed01581/docs/parity-checklist.md?plain=1#L219",
          "https://docs.darktable.org/usermanual/5.8/en/module-reference/utility-modules/shared/neural-restore/",
        ],
      },
      {
        id: "shoot-while-connected",
        name: "Shoot with your camera plugged in",
        values: ["verified", "missing", "verified"],
        note: "Lightroom can save each shot straight to your computer as you take it. With LightCraft, you import the card afterward. darktable can do the same over a USB cable: its tethering view captures images straight into darktable from a connected camera.",
        sources: [
          "https://apps.apple.com/us/app/adobe-lightroom/id1451544217?mt=12",
          "https://github.com/storytold/lightcraft/blob/4ddea79fae78d10b3d2b86ac108a26fa9ed01581/docs/parity-checklist.md?plain=1#L708",
          "https://docs.darktable.org/usermanual/5.8/en/tethering/overview/",
        ],
      },
      {
        id: "edit-video",
        name: "Trim and color video clips",
        values: ["verified", "missing", "missing"],
        note: "LightCraft can list your clips but can't play or edit them. darktable is for photos: its list of importable file types has no video formats, so trim and color video clips elsewhere.",
        sources: [
          "https://helpx.adobe.com/lightroom/desktop/edit-videos/edit-videos.html",
          "https://github.com/storytold/lightcraft/blob/4ddea79fae78d10b3d2b86ac108a26fa9ed01581/docs/parity-checklist.md?plain=1#L390",
          "https://docs.darktable.org/usermanual/5.8/en/overview/supported-file-formats/",
        ],
      },
      {
        id: "use-without-an-account",
        name: "Use it without an account",
        values: ["missing", "verified", "verified"],
        note: "Lightroom needs an Adobe plan after the free week. LightCraft never asks you to sign in. darktable never asks either: it keeps one library database on your own computer, and you download it free from its makers’ site.",
        sources: [
          "https://apps.apple.com/us/app/adobe-lightroom/id1451544217?mt=12",
          "https://github.com/storytold/lightcraft/tree/v0.23.0#readme",
          "https://docs.darktable.org/usermanual/5.8/en/special-topics/multiple-computers/",
        ],
      },
      {
        id: "linux",
        name: "Runs on Linux",
        values: ["missing", "verified", "verified"],
        note: "Adobe Lightroom and LightCraft both run on Mac and Windows. LightCraft has a Linux version. darktable also runs on Linux, as an AppImage or from your package manager, alongside its Mac and Windows downloads.",
        sources: [
          "https://www.adobe.com/products/photoshop-lightroom/plans.html",
          "https://github.com/storytold/lightcraft/tree/v0.23.0#readme",
          "https://www.darktable.org/install/",
        ],
      },
      {
        id: "share-web-galleries",
        name: "Share an album as a web page",
        values: ["verified", "missing", "partial"],
        note: "Lightroom can give friends or clients a link to an album. With LightCraft, you export the photos and share them another way. darktable can export finished photos to a web album of its own, so you put the album folder on your own web space and send people that address. It doesn't give you a ready-made link as Lightroom does.",
        sources: [
          "https://helpx.adobe.com/lightroom/web/share-your-work/share-and-invite/share-photos-and-albums-for-review.html",
          "https://github.com/storytold/lightcraft/blob/4ddea79fae78d10b3d2b86ac108a26fa9ed01581/docs/parity-checklist.md?plain=1#L427",
          "https://docs.darktable.org/usermanual/5.8/en/module-reference/utility-modules/shared/export/",
        ],
      },
      {
        id: "cloud-sync",
        name: "Keep photos in sync across devices",
        values: ["verified", "missing", "missing"],
        note: "Lightroom stores originals online and shows them on every device. LightCraft keeps its library on one computer, so you need your own backup. darktable is the same: its makers say it has no built-in way to share its library between computers, so you sync the photo and edit files with a service of your own, such as Syncthing or Dropbox.",
        sources: [
          "https://helpx.adobe.com/lightroom/mobile/get-started/manage-cloud-storage-and-sync.html",
          "https://github.com/storytold/lightcraft/tree/v0.23.0#readme",
          "https://docs.darktable.org/usermanual/5.8/en/special-topics/multiple-computers/",
        ],
      },
      {
        id: "edit-on-a-phone",
        name: "Edit on your phone",
        values: ["verified", "missing", "missing"],
        note: "Lightroom has apps for iPhone, iPad and Android. LightCraft is for computers. darktable is also for computers, with downloads for Mac, Windows and Linux and no phone app.",
        sources: [
          "https://www.adobe.com/products/photoshop-lightroom.html",
          "https://github.com/storytold/lightcraft/tree/v0.23.0#readme",
          "https://www.darktable.org/install/",
        ],
      },
    ],
  },
  gridIntro:
    "All three cover the everyday jobs on one computer: ratings, albums, comparing shots, hand-drawn masks and copying edits across a shoot. **Lightroom pulls ahead when you edit on a phone, share albums online or want it to pick out a person’s hair or skin.** LightCraft and darktable work without an account and both run on Linux. darktable is the steadier long-running app of the two free ones, and the steeper one to learn. LightCraft’s features grade is for its desktop app. Get installs the web edition, and we’ve only checked part of it there. RawTherapee isn’t in this table because we haven’t compared it feature by feature yet.",
  feedback: [
    {
      name: "Adobe Lightroom",
      love: "**Getting through a big shoot.** One person says the stars and reject flags make it easy to clear out blurry photos and mark the keepers.",
      miss: "**A way to buy it once.** One person moved to Capture One after Lightroom became subscription-only.",
      quotes: [
        {
          text: "The reject/star rating workflow makes it easy to get rid of out of focus/blurry/otherwise inadequate photos and flag keepers for developing.",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=35550380",
        },
        {
          text: "I switched to Capture One a few years ago after the Lightroom subscription-only rug pull",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=37922349",
        },
      ],
    },
    {
      name: "LightCraft",
      love: "**It feels familiar right away.** One person calls it “basically a Lightroom clone”.",
      miss: "**Better masking.** One person thought LightCraft was cool until they tried it. Another says a lot is still missing or buggy.",
      quotes: [
        {
          text: "LightCraft is basically a Lightroom clone, so everything feels familiar and standard. The problem is that a bunch of stuff is still missing and/or buggy.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50050879",
        },
        {
          text: "I thought LightCraft was cool until I tried masking. It was really bad.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50802368",
        },
      ],
    },
  ],
  questions: [
    [
      "Can I move my Lightroom library to LightCraft?",
      "**Yes, if it's a Lightroom Classic catalog.** Use LightCraft's desktop app from its makers, whose guide covers the move. The web edition has no catalog import. No file picker appeared when we chose its preset import. Your original files stay in place. LightCraft can't bring in a library from Adobe's cloud. You can download those photos, but plan to rebuild albums and check your edits.",
      "What LightCraft imports from Lightroom Classic",
      "https://github.com/storytold/lightcraft/blob/4ddea79fae78d10b3d2b86ac108a26fa9ed01581/docs/lightroom-catalog-import.md",
    ],
    [
      "What happens to my photos if I cancel Lightroom?",
      "**Adobe says it keeps your originals online for about a year.** You can still open Lightroom and download them during that time. Do it before you cancel, and check that the download is complete.",
      "Adobe on what you keep after canceling",
      "https://helpx.adobe.com/creative-cloud/faq/CCPp.html",
    ],
    [
      "Will my photos look the same in LightCraft?",
      "**Probably not at first.** The two apps read RAW files differently, so the same settings can give you different color and contrast. Export a finished photo from Lightroom and keep it beside LightCraft while you match it.",
      "A photographer's side-by-side test",
      "https://phlearn.com/magazine/lightcraft-vs-lightroom/",
    ],
    [
      "Can I use LightCraft for client work?",
      "**Its license allows it, but don't make it your only tool yet.** Its makers call it alpha software. Finish a past job in it first, and keep backups of your photos and library.",
      "LightCraft's current status",
      "https://github.com/storytold/lightcraft/tree/v0.23.0#feature-status",
    ],
    [
      "Is darktable a good replacement for Lightroom?",
      "**It covers most of the everyday jobs on this page, but takes longer to learn.** It reads some ratings, tags and edits from the settings files Lightroom can save beside your photos, and its makers warn that the look will differ. It has no phone app.",
      "darktable’s manual on importing sidecar files from other apps",
      "https://docs.darktable.org/usermanual/5.8/en/overview/sidecar-files/sidecar-import/",
    ],
    [
      "Is there a free Lightroom?",
      "**On your phone, partly.** The mobile app is free to download, and some tools need a paid plan. The full desktop app needs a plan after a free week.",
      "Lightroom in the App Store",
      "https://apps.apple.com/us/app/id878783582",
    ],
  ],
  takeaway:
    "**Yes, for sorting and editing on one computer.** darktable brings years of steady development and deep controls, and LightCraft feels familiar straight away. Both cost nothing and keep your photos with you. Start with a copy of a shoot you've already finished, keep a backup, and leave your old library where it is until you trust the results. Try a full-size export before switching to LightCraft. The web edition crashed in 6 of 8 batch exports that included a 42-megapixel RAW photo and every time we exported a single RAW photo of 45 megapixels or more.\n\n**Stay with Lightroom if your photos need to follow you.** Neither free app has a phone app or hosted shared albums. Stay too if you rely on one-click selections of people, or have years of edits that must keep looking the same.\n\n**Compare the color before you cancel.** The same settings can look different in each app, and LightCraft is still alpha software. Edit that shoot in the app you like better, then decide.",
  method:
    "Most of the feature list comes from what the makers publish: LightCraft's own documentation, and Adobe's help pages, product pages and Mac App Store listing for Lightroom. We haven't tested most of those rows. We tried four rows ourselves in Lightroom and LightCraft: adjusting light and color; adjusting one area with a gradient; star ratings and flags; and comparing two photos side by side. For white balance and export, Lightroom’s answers come from our own pictures of its settings, taken on December 22, 2026. The score is the share of the list an app covers, with partial support counting as half. A is 90 or more, B is 75 or more, C is 50 or more, and anything lower is D.\n\nWe used Lightroom 10.1 and LightCraft 0.23.0 for Mac in December 2026. In both, we opened the same Canon RAW photos, compared two side by side, set the same light and color sliders, and darkened a sky with a gradient. Those are our pictures on this page. The other two Lightroom pictures are Adobe's. We checked ratings and flags separately, using LightCraft 0.22.0 for Mac. The gradients cover slightly different areas, so don't use them to judge color. We also tried LightCraft for the web. We tried version 0.22.0 with two of its demo photos. On a lake photo, we brightened the sky with a straight gradient and used the Sky and Subject buttons. On a photo of the northern lights, we moved the noise slider. On December 24, 2026, we also ran it with RAW photos in Chrome nine times: five times with 20 photos, once with 12 and three times with a single one. A script loaded the files. The app crashed every time, during the import or by the time we changed the exposure. In one more run, we imported, brightened and exported five JPEGs. We also tried one RAW photo at a time inside Agent-Native Desktop 0.2.2068: a Nikon one twice, and a Sony and a Canon one once each. LightCraft crashed all four times, as soon as we moved the Exposure slider. Later that day, we tried the web edition of version 0.23.0 inside Agent-Native Desktop 0.2.2099, with one RAW photo at a time from nine cameras. We raised the exposure by one stop and exported at full size. The five photos from 24 to 42 megapixels exported. The four from 45 to 60 megapixels crashed LightCraft during the export. In our test, LightCraft 0.23.0 exported batches of 12 and 20 RAW photos of up to 30 megapixels. Batches with a 42-megapixel photo crashed in 6 of 8 tries, and a single photo of 45 megapixels or more crashed every time.\n\nThe color tests we mention are by two photographers, PHLEARN and Manuel Rossi. They used earlier versions of LightCraft, and we haven't repeated them.\n\nWe count months with a dated release over the last year. An app with fewer than six full months of release history also needs two public updates after its first release, at least two weeks apart.\n\nWhat we say about darktable's features comes from its makers' manual, read on December 24, 2026. We opened version 5.8.0 on Linux for our pictures of it, with the same photos. We also tested 20 RAW photos in that version, five each from Canon, Nikon, Sony and Fujifilm cameras. We set the exposure to +0.5, exported full-size JPEGs, and checked after a restart that the setting was still there. We did four by hand and used a script for the rest. All 20 opened, kept the setting and exported. We compared the JPEGs with the previews the cameras store in the files. All 20 were landscape shots, so we didn’t check portrait ones. We haven't tested its other features. We also checked its Mac download, version 5.8.0, and found no developer signature.\n\nEach app’s user feedback sources are listed with its reports. The grade is the share that are positive, with mixed reports counting as half, and an app needs at least 40 reports in total to get one. We leave out reviews of Lightroom's iPhone and iPad app, bug trackers, and the community run by LightCraft's own project.",
};
