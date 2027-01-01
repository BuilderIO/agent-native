import { clipSlide, lightcraftExposure, lightcraftNightfall } from "../clips";
import type { AlternativesGuide } from "../types";
import { works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const lightroomAlternatives: AlternativesGuide = {
  slug: "lightroom",
  lead: "You can keep your RAW files when you leave Lightroom. But can you keep **years of edits** without redoing them?",
  quickTake:
    "Pick **darktable** to organize a shoot and edit it in batches without a subscription.\nTry **RawTherapee** if you already organize photos in folders.\nTry **LightCraft** for familiar controls, but check your colors and keep a backup while it’s in alpha.\nKeep **Lightroom Classic** if you rely on your catalog or clients are waiting for JPEGs.",
  overview:
    "All three let you work on your computer. Stay with Lightroom if you edit on your phone or share online albums. If your ratings, albums and RAW colors need to match exactly, keep Lightroom until you’ve checked them in the new app.",
  original: {
    intro:
      "Adobe Lightroom is where many photographers **sort, edit and store their pictures**, from a quick phone fix to a whole wedding.",
    slides: [
      {
        src: "/store-preview/guides/lightroom/edit-lightroom.webp",
        alt: "A misty purple heath at sunrise in Lightroom with light and color sliders on the right",
        credit: [works.owl, works.omegaNebula, works.bugNebula],
      },
      {
        src: "/store-preview/guides/lightroom/compare-lightroom.webp",
        alt: "Two sunrise photos of a heath side by side in Lightroom",
      },
      {
        src: "/store-preview/guides/lightroom/mask-lightroom.webp",
        alt: "The heath photo in Lightroom with a red overlay across the sky and a list of masks",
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
        "**Your photos follow you across devices.** Star the best shots on your phone on the way home and edit them on your laptop.",
        "**Selections do the hard part.** Lightroom can find the sky, a person or just their hair, so you can brighten a face without lighting up the wall behind it.",
        "**Denoise can rescue older low-light shots.** One photographer uses it to clean up grain in RAW photos taken years ago.",
      ],
      bad: [
        "**You keep paying between shoots.** Adobe’s US annual plan costs $11.99 a month, even if you only edit a few times a year.",
        "**Crashes can cost you edits.** Some Mac users report losing changes when Lightroom crashed.",
        "**Some work stays in Lightroom Classic.** Lightroom leaves behind your folder structure, edit history and Smart Collections.",
      ],
      quotes: [
        {
          kind: "good",
          emphasis: "apply today’s lightroom NR to raws I shot years ago",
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
          a: "**Lightroom stores photos online so you can edit across devices, while Classic keeps its catalog on your computer.** Adobe’s Lightroom plan covers both.",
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
          a: "**Yes, Local view on a computer lets you edit a folder without uploading it.** You still need a plan after the free week.",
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
        "darktable is a free, open-source organizer and RAW editor for photographers who want **detailed control over a whole shoot**. Its modules and layout take longer to learn than Lightroom’s.",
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
        },
        {
          src: "/store-preview/guides/lightroom/mask-darktable.webp",
          alt: "The heath photo in darktable with a yellow overlay across the sky and a mask panel on the right",
          credit: [works.owl, works.omegaNebula, works.bugNebula],
        },
        {
          src: "/store-preview/guides/lightroom/grid-darktable.webp",
          alt: "Seven photos in darktable’s grid with star ratings under each one",
          credit: [works.owl, works.omegaNebula, works.bugNebula],
        },
      ],
      review: {
        intro:
          "On Mac, Windows and Linux, darktable keeps a local library and saves edits alongside each original. Back up those small XMP files with your photos.",
        good: [
          "**It handled every camera file we tried.** All our RAW photos opened and exported at full size, and the project still releases updates several times a year.",
          "**Your originals stay untouched.** The XMP files store ratings and tags as well as edits.",
          "**It covers the everyday jobs.** You get star ratings, albums that fill themselves, comparing shots side by side, copying edits across a shoot, HDR and printing.",
        ],
        bad: [
          "**The Mac download we checked had no developer signature.** macOS blocks it on first launch until you allow it in Privacy and Security.",
          "**Its many tools and unfamiliar names have a steep learning curve.** Finding everyday adjustments can slow you down in the first week.",
          "**AI tools need setup.** Each job needs a model download, from selecting a subject to reducing noise or enlarging a photo, and there’s no dedicated Sky or Subject button.",
          "**There’s no phone app or online storage.** You’ll need to sync folders yourself to use a second computer.",
        ],
        questions: [
          {
            q: "Will my Lightroom edits open in darktable?",
            a: "**Partly, if Lightroom saved an XMP file beside the photo.** darktable can read ratings, labels, tags and edits such as exposure and crop, but the result may look different.",
            sources: [
              [
                "darktable’s manual on importing sidecar files from other apps",
                "https://docs.darktable.org/usermanual/5.8/en/overview/sidecar-files/sidecar-import/",
              ],
            ],
          },
          {
            q: "Will my RAW photos look the same in darktable?",
            a: "**Check the brightness first.** Most of our darktable exports came out darker than the camera previews, partly because we’d set exposure below darktable’s own starting point. You may need to raise it to match a Lightroom export.",
            sources: [
              ["Where our RAW photos came from", "https://raw.pixls.us/"],
            ],
          },
          {
            q: "Can darktable select the sky or a person for me?",
            a: "**Yes, once you enable AI and download the model, click the sky or a person to outline it.** You can’t select just hair, skin or teeth that way.",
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
            a: "Its makers say to **open System Settings, go to Privacy and Security, scroll down to Security and allow darktable.** Its Mac download had no developer signature when we checked, so get it only from the makers’ own site.",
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
        "LightCraft puts the filmstrip and editing sliders where Lightroom users expect them. Colors can differ even with the same Lightroom settings.",
      slides: [
        {
          src: "/store-preview/guides/lightroom/edit-lightcraft.webp",
          alt: "The same misty heath in LightCraft with light and color sliders on the right",
          credit: [works.owl, works.omegaNebula, works.bugNebula],
        },
        {
          src: "/store-preview/guides/lightroom/compare-lightcraft.webp",
          alt: "Two sunrise photos of a heath side by side in LightCraft with stars under each",
        },
        clipSlide(lightcraftNightfall),
        clipSlide(lightcraftExposure),
      ],
      review: {
        intro:
          "On the Mac, you can rate two shots side by side and start editing your favorite right away. To bring over a Classic catalog, you’ll need the Mac app from LightCraft’s makers.",
        good: [
          "**Import a Classic catalog with the desktop app.** LightCraft says ratings, flags, collections and many edits come over, but Smart Collections stop updating. We haven’t tried a catalog import ourselves.",
          "**You keep the originals.** The desktop app saves changes separately on your computer.",
          "**Compare photos side by side.** In LightCraft for Mac, we could rate the two shots and flag a favorite.",
        ],
        bad: [
          "**The web app can’t import a Classic catalog.** Its preset picker didn’t open for us either. Use the standalone desktop app for both imports.",
          "**RAW color can look flatter than Lightroom’s.** PHLEARN and Manuel Rossi both found older releases produced a flatter result from the same files.",
          "**Automatic masks can spill into the background.** Sky included part of the mountains in our lake photo, so a hand-drawn gradient gives tighter control.",
          "**It’s still alpha software with no cloud backup.** Everything stays on one computer, with no online copy to fall back on.",
          "**Use the regular Noise Reduction slider.** AI Denoise made no difference to our RAW export in LightCraft from Agent-Native.",
        ],
        clip: {
          src: "/store-preview/guides/lightroom/lightcraft-temp-clip.mp4?v=22227f614c",
          poster:
            "/store-preview/guides/lightroom/lightcraft-temp-clip.webp?v=d4fbe877a8",
          width: 1280,
          height: 800,
          alt: "LightCraft photo editor showing four horses in a Texas field. The Temp slider moves from cool blue to warm and back.",
        },
        quotes: [
          {
            kind: "bad",
            text: "The result isn’t the same, though: same preset, same photo, and in most cases you can see the difference",
            emphasis: "The result isn’t the same",
            source: "manuelrossi.com, 2026",
            url: "https://www.manuelrossi.com/en/blog/lightroom-presets-lightcraft/",
          },
        ],
        questions: [
          {
            q: "Does LightCraft work with my camera?",
            a: "**Most Canon, Nikon, Sony, Fujifilm and Panasonic RAW files are supported.**\n\nLightCraft lists only preview support for Nikon High Efficiency files, uncompressed files from some Nikon models and compressed Olympus and OM System files.",
            sources: [
              [
                "LightCraft’s camera notes",
                "https://github.com/storytold/lightcraft/blob/4ddea79fae78d10b3d2b86ac108a26fa9ed01581/docs/raw-parity.md",
              ],
            ],
          },
          {
            q: "Will importing my catalog change anything in Lightroom?",
            a: "LightCraft’s desktop app reads a Classic catalog without changing it and leaves your photos where they are. **Smart Collections become ordinary albums** and stop updating automatically.",
            sources: [
              [
                "What LightCraft imports from Lightroom Classic",
                "https://github.com/storytold/lightcraft/blob/4ddea79fae78d10b3d2b86ac108a26fa9ed01581/docs/lightroom-catalog-import.md",
              ],
            ],
          },
          {
            q: "Will my Lightroom presets look right in LightCraft?",
            a: "**Colors can differ even with matching slider values.** LightCraft’s desktop app imports preset files, but photographer Manuel Rossi found matching settings gave a dark photo a gray, hazy look.",
            sources: [
              [
                "A photographer’s side-by-side test",
                "https://www.manuelrossi.com/en/blog/lightcraft-free-lightroom-clone/",
              ],
            ],
          },
          {
            q: "Can I print from LightCraft?",
            a: "In the desktop app you can **save a print layout as a PDF**. Open the PDF in another app to print it.",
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
        "RawTherapee is a free RAW editor for photographers who **prefer folders to a catalog**. You can apply the same exposure change to a whole shoot.",
      slides: [],
      review: {
        intro:
          "RawTherapee runs on Mac, Windows and Linux. Its makers focus on developing photos and leave organizing, printing and uploading to other apps.",
        good: [
          "**Go straight to a folder.** There’s no catalog to rebuild, and the software is open source under the GNU General Public License version 3.",
          "**Developing RAW is its whole job.** You get fine control over how a RAW file becomes a photo, with added support for some camera models that would otherwise not open.",
          "**Apply one correction to a shoot.** You can paste an exposure change across a folder of RAW files and export them as full-size JPEGs.",
        ],
        bad: [
          "**RawTherapee doesn’t manage a catalog like Lightroom’s.** You can give photos star ratings, but darktable also keeps a library database with collections on your computer.",
          "**Printing and uploading are not part of it.** You export a finished photo and print or share it from another app.",
          "**It has a steeper learning curve than Lightroom.** Its makers aim it at photographers willing to learn its controls and read the documentation.",
        ],
        quotes: [
          {
            kind: "bad",
            emphasis: "the denoising is so much better",
            text: "I used RawTherapee a ton, but changed to Lightroom because the denoising is so much better.",
            source: "Hacker News, 2025",
            url: "https://news.ycombinator.com/item?id=44514206",
          },
        ],
        questions: [
          {
            q: "How is RawTherapee different from darktable?",
            a: "**darktable keeps a library, while RawTherapee opens a folder.** darktable also saves ratings, tags and edits beside the photos in XMP files.",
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
            a: "**We haven’t confirmed a way to import either.** The project describes RAW development but lists no Lightroom catalog or XMP import, so keep your library until an export matches your finished photo.",
            sources: [
              [
                "RawTherapee’s GitHub page",
                "https://raw.githubusercontent.com/rawtherapee/RawTherapee/dev/README.md",
              ],
            ],
          },
          {
            q: "Does RawTherapee work with my camera?",
            a: "**Try a RAW file from your camera.** RawTherapee supports many cameras, but some files take extra steps to open. Our Canon, Nikon, Sony and Fujifilm samples all opened and exported.",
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
    },
  ],
  compatibility: {
    heading: "Will your Lightroom library open?",
    table: {
      takeaway:
        "**Keep your Classic catalog.** None of these apps brings everything over. Even if your photos open, Smart Collections can stop updating and the colors can change.",
      columns: ["Lightroom catalog / XMP in", "RAW files", "What to expect"],
      rows: [
        {
          app: "darktable",
          cells: [
            { status: "partial", text: "Reads XMP sidecars" },
            { status: "verified", text: "20 of 20 opened" },
            "**A Classic catalog won’t open.** XMP files can carry ratings, labels, tags, exposure and crop. Our RAW files exported at full size, but most came out darker than the camera previews, so expect to adjust brightness.",
          ],
        },
        {
          app: "LightCraft",
          cells: [
            { status: "partial", text: "Desktop imports Classic catalogs" },
            {
              status: "partial",
              text: "61 MP · Full size",
            },
            "**Smart Collections stop updating.** They become ordinary albums in the standalone desktop app. The version you install here can’t import the catalog.",
          ],
        },
        {
          app: "RawTherapee",
          cells: [
            {
              status: "missing",
              text: "No catalog import listed",
              source:
                "https://rawpedia.rawtherapee.com/Sidecar_Files_-_Processing_Profiles",
            },
            { status: "verified", text: "20 of 20 opened" },
            "**Start with your photo folders.** We could adjust exposure across a folder and export full-size JPEGs. We haven’t tried transferring a catalog or edits.",
          ],
        },
      ],
      caption:
        "On a Mac, LightCraft applied both presets we made, one XMP and one .lrtemplate. We didn’t try importing a catalog or reading edits from an XMP file beside a RAW photo. LightCraft opens some Nikon, Olympus and OM System files only as previews.",
    },
    body: "Colors can differ even with the same Lightroom settings.",
    evidence: {
      label: "darktable's manual on importing sidecar files from other apps",
      href: "https://docs.darktable.org/usermanual/5.8/en/overview/sidecar-files/sidecar-import/",
    },
  },
  credits: [
    works.owl,
    works.omegaNebula,
    works.bugNebula,
    { text: "The comparison picture shows LightCraft’s Mac app." },
  ],
};
