import { clipSlide, lightcraftExposure, lightcraftNightfall } from "../clips";
import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const lightroomAlternatives: AlternativesGuide = {
  slug: "lightroom",
  lead: "A Lightroom library holds years of ratings, albums and edits along with the photos. **How much of that work can you take with you if you switch to darktable or LightCraft for free?**",
  overview:
    "On one computer, darktable has had years of steady work and gives you more control, while LightCraft looks and works more like Lightroom. Neither follows you to a phone or shares albums online the way Lightroom does. RawTherapee sits apart: a free RAW developer that opens folders without a library. Try one on a shoot you’ve already finished, and compare skin tones and bright skies with your finished photos before you move the rest.",
  original: {
    intro:
      "Adobe Lightroom is where many photographers sort, edit and store their pictures, from a quick phone fix to a whole wedding.",
    slides: [
      {
        src: "/store-preview/guides/lightroom/edit-lightroom.webp",
        alt: "A misty purple heath at sunrise in Lightroom with light and color sliders on the right",
        credit: {
          text: "Photo: Kees, CC0. This heath began as a RAW file. Small photos: indygnome (CC BY 2.0), ESA/Hubble (CC BY 4.0), Pablo Garcia Saldaña and Jonatan Pie.",
          href: "https://discuss.pixls.us/t/13804",
        },
      },
      {
        src: "/store-preview/guides/lightroom/compare-lightroom.webp",
        alt: "Two sunrise photos of a heath side by side in Lightroom",
        credit: {
          text: "Photo: Kees, CC0",
          href: "https://discuss.pixls.us/t/13804",
        },
      },
      {
        src: "/store-preview/guides/lightroom/mask-lightroom.webp",
        alt: "The heath photo in Lightroom with a red overlay across the sky and a list of masks",
        credit: {
          text: "Photo: Kees, CC0",
          href: "https://discuss.pixls.us/t/13804",
        },
      },
      {
        src: "/store-preview/guides/lightroom/culling-lightroom.webp",
        alt: "A grid of studio portraits in Lightroom beside the Assisted Culling controls",
        source:
          "https://apps.apple.com/us/app/adobe-lightroom/id1451544217?mt=12",
      },
      {
        src: "/store-preview/guides/lightroom/anywhere-lightroom.webp",
        alt: "The same photo of a shell open in Lightroom on a desktop, a tablet and a phone",
        source:
          "https://apps.apple.com/us/app/adobe-lightroom/id1451544217?mt=12",
        width: 2000,
        height: 1083,
      },
    ],
    review: {
      intro:
        "Lightroom keeps sorting and editing in one place. You go through a shoot, star the good ones, fix the light on one photo and carry that look across the rest.",
      good: [
        "**Your photos are everywhere you are.** Start on one device and finish on another. You can star a few shots on the way home and edit them on your laptop.",
        "**Selections do the hard part.** Adobe says Lightroom can find the sky, a person or just their hair, so you can brighten a face without lighting up the wall behind it.",
        "**Dark photos can be saved.** Its Denoise tool cleans up grainy, low-light shots. One person can use it on RAW photos they shot years ago.",
      ],
      bad: [
        "**You keep paying between shoots.** Adobe’s US annual plan costs $11.99 a month, even if you only edit a few times a year.",
        "**Crashes can cost you edits.** Some Mac users report losing changes when Lightroom crashed.",
        "**Some work stays in Lightroom Classic.** Adobe’s migration guide says Lightroom leaves behind your folder structure, edit history and Smart Collections.",
      ],
      quotes: [
        {
          kind: "good",
          text: "I can apply today’s lightroom NR to raws I shot years ago.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=47503358",
        },
      ],
      link: [
        "Visit Adobe Lightroom",
        "https://www.adobe.com/products/photoshop-lightroom.html",
      ],
      questions: [
        {
          q: "What's the difference between Lightroom and Lightroom Classic?",
          a: "**Lightroom is built around online storage and works on your phone, computer and the web.** Lightroom Classic is a desktop app that keeps its catalog on your computer. Adobe's own plan covers both.",
          sources: [
            [
              "Adobe’s Lightroom page",
              "https://www.adobe.com/products/photoshop-lightroom.html",
            ],
            [
              "Lightroom plans and prices",
              "https://www.adobe.com/products/photoshop-lightroom/plans.html",
            ],
          ],
        },
        {
          q: "Can I use Lightroom without uploading my photos?",
          a: "**Yes, on a computer.** Lightroom's Local view lets you open and edit photos in a folder without adding them to the cloud. You still need a plan after the free week.",
          sources: [
            [
              "Adobe on opening photos from a folder",
              "https://helpx.adobe.com/lightroom/desktop/add-import-and-capture-photos/access-photos.html",
            ],
            [
              "Lightroom in the Mac App Store",
              "https://apps.apple.com/us/app/adobe-lightroom/id1451544217?mt=12",
            ],
          ],
        },
        {
          q: "Can I use Lightroom on my phone for free?",
          a: "**Yes, for basic edits.** The app is free to download, and some tools and extra storage need a paid plan.",
          sources: [
            [
              "Lightroom in the App Store",
              "https://apps.apple.com/us/app/id878783582",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    darktable: {
      intro:
        "darktable is a free, open-source photo organizer and RAW editor for Mac, Windows and Linux. **Expect deep controls and a slow first week.**",
      slides: [
        {
          ...clipSlide({
            src: "/store-preview/guides/lightroom/darktable-compare-clip.mp4?v=728fed7dbe",
            poster:
              "/store-preview/guides/lightroom/darktable-compare-clip.webp?v=8bbe2adadb",
            width: 1280,
            height: 800,
            alt: "A misty heath at sunrise in darktable. A dividing line glides across the photo and back, with a darker version on its left and a brighter one on its right.",
          }),
          credit: {
            text: "Photo: Kees, CC0",
            href: "https://discuss.pixls.us/t/13804",
          },
        },
        {
          src: "/store-preview/guides/lightroom/mask-darktable.webp",
          alt: "The heath photo in darktable with a yellow overlay across the sky and a mask panel on the right",
          credit: {
            text: "Photo: Kees, CC0. Small photos: indygnome (CC BY 2.0), ESA/Hubble (CC BY 4.0), Pablo Garcia Saldaña and Jonatan Pie.",
            href: "https://discuss.pixls.us/t/13804",
          },
        },
        {
          src: "/store-preview/guides/lightroom/grid-darktable.webp",
          alt: "Seven photos in darktable’s grid with star ratings under each one",
          credit: {
            text: "Photos: Kees, indygnome (CC BY 2.0), ESA/Hubble (CC BY 4.0), Pablo Garcia Saldaña and Jonatan Pie.",
            href: "https://discuss.pixls.us/t/13804",
          },
        },
      ],
      review: {
        intro:
          "darktable opens your own folders of photos, not a cloud library. Your originals stay untouched, and every edit is saved in a small file beside them.",
        good: [
          "**It has been maintained for years.** New versions still come out several times a year, and it reads RAW files from most modern cameras. All 20 RAW photos we tried opened and exported at full size.",
          "**Your edits stay with your photos.** darktable never changes the original file. Ratings, tags and edits sit in small XMP files you can copy and back up with your photos.",
          "**It covers the everyday jobs.** Its manual covers star ratings, albums that fill themselves, comparing shots side by side, copying edits across a shoot, HDR and printing.",
        ],
        bad: [
          "**macOS can block it at first.** The Mac download isn’t signed by a developer. Its makers say to open Privacy and Security in System Settings and allow darktable there.",
          "**Plan to learn its ways.** darktable has many tools with names of their own, so the first week is slow. Try it on a finished shoot first.",
          "**AI tools take some setup.** Selecting a subject, cleaning up noise and enlarging photos with AI means turning the features on and downloading a model for each job first. There’s no Sky or Subject button.",
          "**Your photos stay on one computer.** There’s no phone app and no online storage. To use a second computer, you sync the folders yourself.",
        ],
        questions: [
          {
            q: "Will my Lightroom edits open in darktable?",
            a: "**Partly, if Lightroom saved a settings file (XMP) beside the photo.** darktable reads ratings, color labels, tags and some edits, such as exposure and crop, from it. Its makers warn that the result won’t match Lightroom exactly, so check a few finished photos first.",
            sources: [
              [
                "darktable’s manual on importing sidecar files from other apps",
                "https://docs.darktable.org/usermanual/5.8/en/overview/sidecar-files/sidecar-import/",
              ],
            ],
          },
          {
            q: "Will my RAW photos look the same in darktable?",
            a: "**Expect to adjust brightness first.** In darktable, 19 of 20 photos looked darker than the preview saved in the file, one much darker. We set exposure to +0.5 instead of darktable’s starting +0.7, which accounts for some of the difference. Two photos also looked noticeably cooler. Adjust one photo before copying edits to the rest of the shoot.",
            sources: [
              ["Where our RAW photos came from", "https://raw.pixls.us/"],
            ],
          },
          {
            q: "Can darktable select the sky or a person for me?",
            a: "**Yes, after some setup.** Turn on its AI features, download a model, then click the sky or the person and darktable outlines it. It can’t find hair, skin or teeth for you.",
            sources: [
              [
                "darktable’s AI masking page",
                "https://docs.darktable.org/usermanual/5.8/en/darkroom/masking-and-blending/masks/ai-masking/",
              ],
              [
                "darktable’s AI features overview",
                "https://docs.darktable.org/usermanual/5.8/en/special-topics/ai/overview/",
              ],
            ],
          },
          {
            q: "How do I open darktable on a Mac if macOS blocks it?",
            a: "Its makers say to **open System Settings, go to Privacy and Security, scroll down to Security and allow darktable.** We checked the Mac download of version 5.8.0 on December 24, 2026, and it had no developer signature. Get it only from the makers’ own site.",
            sources: [
              [
                "darktable’s install page",
                "https://www.darktable.org/install/",
              ],
            ],
          },
          {
            q: "Does darktable cost anything, or need an account?",
            a: "**No.** You download it free for Mac, Windows or Linux from its makers’ site, and it keeps its library database on your own computer. ",
            sources: [
              [
                "darktable’s install page",
                "https://www.darktable.org/install/",
              ],
              [
                "darktable’s manual on using multiple computers",
                "https://docs.darktable.org/usermanual/5.8/en/special-topics/multiple-computers/",
              ],
            ],
          },
        ],
      },
    },
    lightcraft: {
      intro:
        "LightCraft is a free photo editor and organizer. We’ve paused Get because large RAW exports crash the web edition. In version 0.23.0, all five individual photos up to 42 megapixels exported at full size, but all four from 45 to 60 megapixels crashed on export. Our edits survived. The Mac app opened our Canon RAW files.",
      slides: [
        {
          src: "/store-preview/guides/lightroom/edit-lightcraft.webp",
          alt: "The same misty heath in LightCraft with light and color sliders on the right",
          credit: {
            text: "Photo: Kees, CC0. LightCraft for Mac. Small photos: indygnome (CC BY 2.0), ESA/Hubble (CC BY 4.0), Pablo Garcia Saldaña and Jonatan Pie.",
            href: "https://discuss.pixls.us/t/13804",
          },
        },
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
      review: {
        intro:
          "In LightCraft for Mac, you can go from comparing two shots to adjusting the light without leaving the app. Look closely at the colors before you move a whole library.",
        good: [
          "**The desktop app can import a Classic catalog.** LightCraft’s makers say it imports ratings, flags, collections and many edits. The web edition has no catalog import, and choosing its preset import shows no file picker.",
          "**You keep the originals.** LightCraft’s makers say the desktop app saves changes separately on your computer.",
          "**Compare photos side by side.** In LightCraft for Mac, we could rate the two shots and flag a favorite.",
        ],
        bad: [
          "**Exporting RAW photos can crash the web edition.** It happened in 6 of 8 batches with a 42-megapixel photo, and in all four single exports from 45 to 60 megapixels.",
          "**Check the color of your RAW files.** PHLEARN and Manuel Rossi both found that older versions of LightCraft gave their photos a flatter look than Lightroom. Compare a few of your own pictures before switching.",
          "**Check the edges of automatic masks.** On a lake photo in the web edition, Sky selected part of the mountains too. For more control, draw a gradient by hand.",
          "**Keep a backup.** LightCraft’s makers call it alpha software. It doesn’t keep a second copy of your library online.",
        ],
        clip: {
          src: "/store-preview/guides/lightroom/lightcraft-temp-clip.mp4?v=22227f614c",
          poster:
            "/store-preview/guides/lightroom/lightcraft-temp-clip.webp?v=d4fbe877a8",
          width: 1280,
          height: 800,
          alt: "LightCraft photo editor showing four horses in a Texas field. The Temp slider moves from cool blue to warm and back.",
          caption: "This is LightCraft’s web edition.",
        },
        quotes: [
          {
            kind: "bad",
            text: "I thought LightCraft was cool until I tried masking. It was really bad.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50802368",
          },
        ],
        questions: [
          {
            q: "Does LightCraft work with my camera?",
            a: "**Try your camera’s RAW files before moving a shoot.** LightCraft for Mac opened our Canon files. In the web edition (0.23.0), five photos up to 42 megapixels exported individually, but all four from 45 to 60 megapixels crashed the app. Even at 42 megapixels, six of eight batches containing that photo crashed. LightCraft lists only preview support for Nikon High Efficiency files, uncompressed files from some Nikon models and compressed Olympus and OM System files.",
            sources: [
              [
                "LightCraft’s camera notes",
                "https://github.com/storytold/lightcraft/blob/4ddea79fae78d10b3d2b86ac108a26fa9ed01581/docs/raw-parity.md",
              ],
            ],
          },
          {
            q: "Will importing my catalog change anything in Lightroom?",
            a: "LightCraft’s desktop guide says it reads a Classic catalog without changing it and leaves your photos where they are. **Smart Collections become ordinary albums** and stop updating automatically.",
            sources: [
              [
                "What LightCraft imports from Lightroom Classic",
                "https://github.com/storytold/lightcraft/blob/4ddea79fae78d10b3d2b86ac108a26fa9ed01581/docs/lightroom-catalog-import.md",
              ],
            ],
          },
          {
            q: "Will my Lightroom presets look right in LightCraft?",
            a: "**Check the result on a familiar photo.** LightCraft’s desktop app can import preset files, but photographer Manuel Rossi found that even matching slider values gave a dark photo a gray, hazy look.",
            sources: [
              [
                "A photographer’s side-by-side test",
                "https://www.manuelrossi.com/en/blog/lightcraft-free-lightroom-clone/",
              ],
            ],
          },
          {
            q: "Can I print from LightCraft?",
            a: "LightCraft’s makers say **the desktop app can save a print layout as a PDF.** Open the PDF in another app to print it.",
            sources: [
              [
                "LightCraft’s feature list",
                "https://github.com/storytold/lightcraft/tree/v0.23.0#readme",
              ],
            ],
          },
        ],
      },
    },
    rawtherapee: {
      intro:
        "RawTherapee is a free, open-source RAW developer for Mac, Windows and Linux. **It works folder by folder on single photos, where darktable keeps a library.** We haven’t tried RawTherapee with a Lightroom library yet.",
      slides: [],
      review: {
        intro:
          "RawTherapee is for developing photos from files on your own computer, one at a time. Its makers say it is not an all-in-one program, so organizing, printing and uploading happen in other software. We haven’t tried RawTherapee with a Lightroom library yet.",
        good: [
          "**Your folders stay folders.** In our test RawTherapee only opened the folder, where darktable adds photos to its library database. There is no library to rebuild before you can develop a photo, and it is free software under the GNU General Public License version 3.",
          "**Developing RAW is its whole job.** You get fine control over how a RAW file becomes a photo, with added support for some camera models that would otherwise not open.",
          "**Everyday adjustments paste across a shoot, and full-size JPEG export works.** In our test, pasting an exposure change onto 20 RAW photos worked, and 20 photos exported as full-size JPEGs.",
        ],
        bad: [
          "**You can give photos star ratings, but RawTherapee doesn’t organize them into a Lightroom-style library or albums.** Its makers say it lacks digital asset management, where darktable keeps a library database with ratings and collections on your computer.",
          "**Printing and uploading are not part of it.** You export a finished photo and print or share it from another app.",
          "**Plan to learn its ways.** Its makers aim it at people who are eager to learn and ready to read the documentation, so expect to spend time learning them before a shoot depends on it.",
        ],
        quotes: [
          {
            kind: "bad",
            text: "I used RawTherapee a ton, but changed to Lightroom because the denoising is so much better.",
            source: "Hacker News, 2025",
            url: "https://news.ycombinator.com/item?id=44514206",
          },
        ],
        questions: [
          {
            q: "How is RawTherapee different from darktable?",
            a: "**darktable keeps a library; RawTherapee opens a folder.** darktable stores ratings, tags and edits in its library database and small XMP files beside your photos. RawTherapee focuses on developing single RAW files, and its makers say digital asset management, printing and uploading belong in other software.",
            sources: [
              [
                "RawTherapee’s GitHub page",
                "https://raw.githubusercontent.com/rawtherapee/RawTherapee/dev/README.md",
              ],
              [
                "Our RAW photo test",
                "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/lightroom-classic-darktable-rawtherapee/README.md",
              ],
            ],
          },
          {
            q: "Will my Lightroom catalog and edits open in RawTherapee?",
            a: "**Not that we know of.** RawTherapee’s GitHub page describes developing RAW files and says organizing belongs in other software, and it does not mention reading a Lightroom catalog or Lightroom XMP edits. Keep your Lightroom library until an exported photo matches your finished version.",
            sources: [
              [
                "RawTherapee’s GitHub page",
                "https://raw.githubusercontent.com/rawtherapee/RawTherapee/dev/README.md",
              ],
            ],
          },
          {
            q: "Does RawTherapee work with my camera?",
            a: "**Check yours before you move a shoot.** Its makers say it develops RAW files from a broad range of cameras, with added support for some models that would otherwise not open. Try a few RAW files from your camera first.",
            sources: [
              [
                "RawTherapee’s GitHub page",
                "https://raw.githubusercontent.com/rawtherapee/RawTherapee/dev/README.md",
              ],
            ],
          },
        ],
      },
    },
  },
  outside: [
    {
      id: "darktable",
      name: "darktable",
      icon: "darktable.png",
      href: "https://www.darktable.org/",
      action: "Visit darktable",
    },
    {
      id: "rawtherapee",
      name: "RawTherapee",
      icon: "rawtherapee.png",
      href: "https://www.rawtherapee.com/",
      action: "Visit RawTherapee",
      ungraded: true,
    },
  ],
  compatibility: {
    heading: "Will your Lightroom library open?",
    table: {
      takeaway:
        "Move a finished shoot first, and keep the Lightroom library until the copies match.",
      columns: ["Lightroom catalog / XMP in", "RAW files", "What to expect"],
      rows: [
        {
          app: "darktable",
          cells: [
            { status: "partial", text: "Reads XMP sidecars" },
            { status: "verified", text: "20 of 20 opened" },
            "It can’t read a Classic catalog. Ratings, color labels, tags and some edits such as exposure and crop come from XMP. The look won’t match Lightroom exactly, and photos can come out darker than the camera preview.",
          ],
        },
        {
          app: "LightCraft",
          cells: [
            { status: "partial", text: "Desktop imports Classic catalogs" },
            { status: "partial", text: "Large files crash the web edition" },
            "Smart Collections become ordinary albums. In the 0.23.0 web edition, batches with a 42-megapixel photo crashed in 6 of 8 tries, and all four single photos from 45 to 60 megapixels crashed. The Mac app opened our Canon RAW photos.",
          ],
        },
        {
          app: "RawTherapee",
          cells: [
            { status: "unknown", text: "Catalog transfer unknown" },
            { status: "verified", text: "20 of 20 opened" },
            "RawTherapee opened all 20 RAW files from a folder. We haven’t checked whether it can import a Lightroom catalog or preserve Lightroom edits.",
          ],
        },
      ],
      caption:
        "Catalog and XMP reading come from the makers' documentation and weren't tested. The RAW results are hands-on. Some Nikon, Olympus and OM System files open only as previews in LightCraft.",
    },
    body: "**Export a full-size photo before you move the rest.** Compare its skin tones and bright skies with your finished version. Lightroom presets can look different in LightCraft, even at matching slider values, so check one on a familiar photo.",
    evidence: {
      label: "darktable's manual on importing sidecar files from other apps",
      href: "https://docs.darktable.org/usermanual/5.8/en/overview/sidecar-files/sidecar-import/",
    },
  },
  credits: [
    {
      text: "Heath at sunrise, two photos: Kees, CC0",
      href: "https://discuss.pixls.us/t/13804",
    },
    {
      text: "Bus in the desert: Pablo Garcia Saldaña, CC0",
      href: "https://commons.wikimedia.org/wiki/File:Abandoned_bus_in_San_Pedro_de_Atacama_(Unsplash).jpg",
    },
    {
      text: "Arctic fox: Jonatan Pie, CC0",
      href: "https://commons.wikimedia.org/wiki/File:Vulpes_lagopus_in_Iceland.jpg",
    },
    {
      text: "Bubo bubo portrait (eagle owl): indygnome, CC BY 2.0",
      href: "https://commons.wikimedia.org/wiki/File:Bubo_bubo_portrait.jpg",
      license: "https://creativecommons.org/licenses/by/2.0/",
    },
    {
      text: "Omega Nebula: ESA, NASA, J. Hester (Arizona State University), CC BY 4.0",
      href: "https://esahubble.org/images/heic0305a/",
      license: "https://creativecommons.org/licenses/by/4.0/",
    },
    {
      text: "Bug Nebula: ESA/NASA & Albert Zijlstra, CC BY 4.0",
      href: "https://esahubble.org/images/heic0407a/",
      license: "https://creativecommons.org/licenses/by/4.0/",
    },
    {
      text: "LightCraft pictures: LightCraft for Mac in the comparison picture; the temp, nightfall and exposure-slider clips are LightCraft’s web edition.",
    },
  ],
};
