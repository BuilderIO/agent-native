import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const lightroomAlternatives: AlternativesGuide = {
  slug: "lightroom",
  lead: "Lightroom holds years of photos for a lot of people, along with every star, album and careful edit. That makes a monthly bill hard to walk away from. LightCraft does the same kind of work for free, and it looks familiar the moment you open it. **How much of your photo life could you really move?**",
  overview:
    "Stay with Lightroom if you edit on your phone, share galleries or need every photo to look right with little effort. LightCraft suits you if you sort and edit on one computer and don't mind early software. **Try it on one finished shoot first.** Edit the same few photos in both, look closely at skin and bright skies, and keep Lightroom until you're happy.",
  original: {
    intro:
      "Adobe Lightroom is where many photographers sort, edit and store their pictures, from a quick phone fix to a whole wedding.",
    slides: [
      {
        src: "/store-preview/guides/lightroom/edit-lightroom.webp",
        alt: "A misty purple heath at sunrise in Lightroom with light and color sliders on the right",
        caption:
          "Lightroom keeps the sliders on the right and the rest of the shoot below. **This heath began as a RAW file.** Small photos: indygnome (CC BY 2.0), ESA/Hubble (CC BY 4.0), Pablo Garcia Saldaña and Jonatan Pie.",
        credit: {
          text: "Photo: Kees, CC0",
          href: "https://discuss.pixls.us/t/13804",
        },
      },
      {
        src: "/store-preview/guides/lightroom/compare-lightroom.webp",
        alt: "Two sunrise photos of a heath side by side in Lightroom",
        caption:
          "Two shots from the same morning, side by side in Lightroom. **Rate each one without leaving the view.**",
        credit: {
          text: "Photo: Kees, CC0",
          href: "https://discuss.pixls.us/t/13804",
        },
      },
      {
        src: "/store-preview/guides/lightroom/mask-lightroom.webp",
        alt: "The heath photo in Lightroom with a red overlay across the sky and a list of masks",
        caption:
          "The red shows the part Lightroom will darken. **It fades out before the flowers,** so they keep their light.",
        credit: {
          text: "Photo: Kees, CC0",
          href: "https://discuss.pixls.us/t/13804",
        },
      },
      {
        src: "/store-preview/guides/lightroom/culling-lightroom.webp",
        alt: "A grid of studio portraits in Lightroom beside the Assisted Culling controls",
        caption:
          "Assisted Culling in Lightroom looks for blurry shots and closed eyes, **so you have fewer photos to go through**. Picture: Adobe.",
        source:
          "https://apps.apple.com/us/app/adobe-lightroom/id1451544217?mt=12",
      },
      {
        src: "/store-preview/guides/lightroom/anywhere-lightroom.webp",
        alt: "The same photo of a shell open in Lightroom on a desktop, a tablet and a phone",
        caption:
          "The same Lightroom photo on a computer, tablet and phone. **LightCraft has nothing like this.** Picture: Adobe.",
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
        "**Your photos are everywhere you are.** People start on one device and finish on another, so you can star a few shots on the way home and edit them on your laptop.",
        "**Selections do the hard part.** Adobe says Lightroom can find the sky, a person or just their hair, so you can brighten a face without lighting up the wall behind it.",
        "**Dark photos can be saved.** People praise its Denoise for making grainy, low-light shots usable again.",
      ],
      bad: [
        "**The bill never ends.** It's $11.99 a month on Adobe's one-year plan, and going month to month with Adobe costs more.",
        "**It can feel slow.** People report long waits even on capable computers.",
        "**Some people report crashes,** and a few, including phone users, say they lost edits.",
      ],
      quotes: [
        {
          kind: "good",
          text: "Being able to combine Macbook and iPad in one workflow make me a lot more productive.",
          source: "Mac App Store, 2024",
          url: "https://apps.apple.com/gb/app/id1451544217?see-all=reviews",
        },
        {
          kind: "bad",
          text: "I always used Lightroom with photoshop but moving it to a subscription stinks and I don’t use it enough to justify paying for that forever.",
          source: "Bluesky, 2026",
          url: "https://bsky.app/profile/chrishouston.bsky.social/post/3mvq5z5eftk2t",
        },
        {
          kind: "good",
          text: "I wish more AI tools were like the RAW denoise in Lightroom - a wild technological improvement that breathed new life into my old cameras…",
          source: "Bluesky, 2024",
          url: "https://bsky.app/profile/reckless.bsky.social/post/3ld2wyfutds2u",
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
    lightcraft: {
      intro:
        "LightCraft is a free photo library and RAW editor for Mac, Windows and Linux, laid out so a Lightroom user already knows where to look.",
      slides: [
        {
          src: "/store-preview/guides/lightroom/edit-lightcraft.webp",
          alt: "The same misty heath in LightCraft with light and color sliders on the right",
          caption:
            "The same photo in LightCraft. **The light and color sliders are on the right, with the rest of the shoot below the photo.** Small photos: indygnome (CC BY 2.0), ESA/Hubble (CC BY 4.0), Pablo Garcia Saldaña and Jonatan Pie.",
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
      review: {
        intro:
          "LightCraft looks so much like Lightroom that you can start sorting right away. The differences show up later, when you look closely at the color or ask it to select something for you.",
        good: [
          "**You don't start from zero.** Its makers say the desktop app brings over a Lightroom Classic catalog with its stars, flags, albums and many edits, and it reads your presets.",
          "**Your photos stay with you.** There's no account or upload, and its makers say your originals are never changed.",
          "**Sorting feels familiar.** You can compare two shots side by side, and rate or flag your picks. Its makers say you can also group bursts and filter down to your favorites.",
        ],
        bad: [
          "**Color takes more work.** Two photographers who opened the same RAW files in LightCraft and either Lightroom or Lightroom Classic in October 2026 got flatter or washed-out pictures from LightCraft. Newer versions may differ, so try your own.",
          "**Automatic selections are rough.** Its makers' notes say the Subject and Sky buttons work by simple rules, not AI, and people name masking as a letdown. The desktop app can also select what you click or describe, but you have to set up a large AI model yourself.",
          "**It's unfinished.** Its makers call it alpha, and people report bugs and crashes. There's no online copy of your library either, so back it up yourself.",
        ],
        quotes: [
          {
            kind: "good",
            text: "Lightcraft seems to work really well, finally having a Lightroom alternative after years.",
            source: "Bluesky, 2026",
            url: "https://bsky.app/profile/ssp.sh/post/3mxe4ip2zpc2a",
          },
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
            a: "**Probably, if you shoot Canon, Nikon, Sony, Fujifilm or Panasonic.** Its makers estimate that about 94% of photographers who shoot RAW have a camera whose files it can open and edit. The biggest gaps are compressed Olympus and OM System files and Nikon's High Efficiency files, which open only as a preview. Try a few of your own files before moving a whole shoot.",
            sources: [
              [
                "LightCraft’s camera notes",
                "https://github.com/storytold/lightcraft/blob/4ddea79fae78d10b3d2b86ac108a26fa9ed01581/docs/raw-parity.md",
              ],
            ],
          },
          {
            q: "Will importing my catalog change anything in Lightroom?",
            a: "**No.** LightCraft reads the Lightroom Classic catalog without changing it and leaves your photos where they are. Close Lightroom Classic first. Smart collections arrive as ordinary albums that no longer update themselves.",
            sources: [
              [
                "What LightCraft imports from Lightroom Classic",
                "https://github.com/storytold/lightcraft/blob/4ddea79fae78d10b3d2b86ac108a26fa9ed01581/docs/lightroom-catalog-import.md",
              ],
            ],
          },
          {
            q: "Will my Lightroom presets look right in LightCraft?",
            a: "**Expect to adjust them.** One photographer's sliders came across with the same values, but a dark photo turned gray and hazy. Test each favorite on a few different pictures.",
            sources: [
              [
                "A photographer’s side-by-side test",
                "https://www.manuelrossi.com/en/blog/lightcraft-free-lightroom-clone/",
              ],
            ],
          },
          {
            q: "Can I print from LightCraft?",
            a: "**Yes, through a PDF, in the desktop app.** You can lay out single photos, contact sheets and mixed print sizes, save the page, then print it from another app.",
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
  ],
};
