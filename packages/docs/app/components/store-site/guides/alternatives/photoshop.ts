import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const photoshopAlternatives: AlternativesGuide = {
  slug: "photoshop",
  credits: [{ text: "PhotoCraft picture: the web edition." }],
  heroNote:
    "The poster, brush, cutout and mask examples use PhotoCraft for Mac. The version available here runs in a browser.",
  lead: "**A Photoshop file can look just right until you try to edit it.** Which free alternatives keep your work editable?",
  quickTake:
    "Try **PhotoCraft** for a text change, **Compositor** for a quick Mac touch-up or **GIMP** for batch work. Keep **Photoshop** when the next editor needs live Smart Objects.",
  overview:
    "Photoshop still has an edge for plug-ins, actions and fine hair selections. Before switching, try replacing a logo or editing a headline in a PSD you’ve sent back.",
  original: {
    intro:
      "Photoshop is worth keeping if **clients expect layered files back with Smart Objects they can still edit**.",
    review: {
      intro:
        "If a client sends you a layered design and wants it back ready to edit, **Photoshop keeps the most options open**. The question is whether you use enough of them to keep paying each month.",
      good: [
        "**Photoshop pulled ahead on difficult cutouts and repairs.** One click kept the owl’s wispy feathers, and Content-Aware Fill replaced a bus with mostly convincing desert.",
        "**Your PSDs keep everything you can edit.** Text, adjustment layers and Smart Objects (artwork you can swap in one place) all stay that way, so a new logo across a set of mockups can be one change.",
        "**It runs your plug-ins and actions.** Photoshop’s panels won’t load in PhotoCraft, and an action can stop there at a step it doesn’t support.",
        "**A small brush follows a fast stroke.** Tight loops came out smooth in Photoshop and angular in PhotoCraft for Mac.",
      ],
      bad: [
        "**An annual US plan costs $22.99 a month for Photoshop alone or $19.99 with Lightroom.** Cancel early and you may still owe a fee.",
        "**A crash can cost you work.** Photoshop tries to recover your file, but you can lose the changes since the last recovery copy.",
        "**A simple edit can mean a lot of menus.** If you mostly add captions and adjust colors, Compositor leaves more room for your picture.",
      ],
      quotes: [
        {
          kind: "bad",
          text: "I'm really tired of shelling out $90/month for Photoshop, Illustrator and Acrobat...",
          emphasis: "really tired of shelling out $90/month",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=43396187",
        },
      ],
      link: [
        "Visit Adobe Photoshop",
        "https://www.adobe.com/products/photoshop.html",
      ],
      questions: [
        {
          q: "Is there a fee to cancel Photoshop early?",
          a: "On a US annual plan paid monthly, Adobe says cancelling after 14 days may cost half the remaining balance. With three months left at $22.99, that’s about $34.\n\nTerms vary in California and outside the US.",
          sources: [
            [
              "Adobe’s Acrobat FAQ on cancellation fees",
              "https://community.adobe.com/announcements-8/adobe-acrobat-billing-and-subscription-faqs-plans-pricing-cancellation-and-refunds-1659766",
            ],
            [
              "Adobe’s subscription terms",
              "https://www.adobe.com/legal/subscription-terms.html",
            ],
            [
              "Photoshop plans and prices",
              "https://www.adobe.com/products/photoshop/plans.html",
            ],
          ],
        },
        {
          q: "Can you still buy Photoshop once?",
          a: "Photoshop requires a subscription. The simpler Photoshop Elements costs one payment, but the editor stops opening when the three-year license expires.",
          sources: [
            [
              "Adobe’s Photoshop Elements questions",
              "https://www.adobe.com/products/photoshop-elements/faq.html",
            ],
          ],
        },
        {
          q: "Can you turn off the AI features in Photoshop?",
          a: "From version 28.1, uncheck Enable Generative AI features under Generative AI in Settings on Mac or Preferences on Windows. Adobe’s tools such as Generative Fill stay visible but disabled, and installed AI plug-ins still work.",
          sources: [
            [
              "Adobe’s steps",
              "https://community.adobe.com/announcements-710/photoshop-28-1-you-can-now-turn-generative-ai-features-on-or-off-1660537",
            ],
            [
              "Adobe on what it turns off",
              "https://blog.adobe.com/en/publish/2026/12/16/expanding-choice-control-transparency-over-generative-ai-across-creative-cloud",
            ],
          ],
        },
        {
          q: "Can you get your work back after Photoshop crashes?",
          a: "Photoshop normally saves a recovery copy every ten minutes and tries to open it on restart, so later edits can still disappear. To shorten that gap, set the interval to five minutes under File Handling in Settings on Mac or Preferences on Windows.",
          sources: [
            [
              "Adobe on preventing lost work",
              "https://helpx.adobe.com/photoshop/desktop/troubleshoot/file-format-issues/prevent-file-loss-in-photoshop.html",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    photocraft: {
      keepsWindow: true,
      intro:
        "**PhotoCraft feels closest to Photoshop** and works offline without an account, but this early release can’t run Photoshop plug-ins. Developers can inspect files and export layers over MCP using PhotoCraft’s separate command-line app.",
      review: {
        intro:
          "**Photoshop users will recognize the panels and shortcuts.** PhotoCraft works offline on Mac, Windows and Linux without an account or subscription.",
        good: [
          "**A teammate can carry on in Photoshop.** The new city name on the poster stayed editable in the PSD and kept its font, size and spacing.",
          "**Blend two photos without cutting either one out.** The Screen blend mode lets the lighthouse and coast show through the mountain photo until you switch back to Normal.",
          "**You can keep editing masks and Curves.** In the version you install here, we could still paint on the mask and move the point on the curve after reopening the PSD.",
        ],
        bad: [
          "**Large PSDs can exceed the web app’s memory limit.** PhotoCraft 0.24.6 opened our 604 MB file but refused a 708 MB file because its pixels needed more memory than the app allowed.",
          "**Users report crashes and slow menus.** One person waited seconds for menus to open.",
          "**Fast curves can look angular in the Mac app.** A small hard brush left corners in tight loops. A quick mouse stroke in the web edition looked smooth.",
          "**Expect to finish fine edges by hand.** PhotoCraft left much of the background around our owl’s feathers, where Photoshop made a clean cutout.",
        ],
        clip: {
          src: "/store-preview/guides/photocraft/photocraft-blend-clip.mp4?v=9bcfecc682",
          poster:
            "/store-preview/guides/photocraft/photocraft-blend-clip.webp?v=74cbb22b28",
          width: 1280,
          height: 800,
          alt: "Matterhorn photo layered over the Heceta Head coast in PhotoCraft. Choosing Screen in the blend mode menu lets the coast and lighthouse show through, then the layer goes back to Normal.",
        },
        quotes: [
          {
            kind: "good",
            text: "…I downloaded PhotoCraft… and haven’t looked back.",
            emphasis: "downloaded PhotoCraft… and haven’t looked back",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50709710",
          },
          {
            kind: "bad",
            text: "I opened up the program, and it is very much like the program I know and love. However, the bugs make it unusable.",
            emphasis: "the bugs make it unusable",
            source: "GitHub, 2026",
            url: "https://github.com/storytold/photocraft/issues/24052",
          },
          {
            kind: "bad",
            text: "PhotoCraft is very unstable and closes unexpectedly while I work. It happens most often when I select two layers and merge them.",
            emphasis: "closes unexpectedly while I work",
            source: "GitHub, 2026",
            url: "https://github.com/storytold/photocraft/issues/24150",
          },
          {
            kind: "bad",
            text: "The way the brushes behave makes them impossible to work with. This is critical for my workflow.",
            emphasis: "makes them impossible to work with",
            source: "GitHub, 2026",
            url: "https://github.com/storytold/photocraft/issues/22784",
          },
        ],
        questions: [
          {
            q: "Can I bring my Photoshop brushes to PhotoCraft?",
            a: "You can load an ABR file with Import Brushes in the Brushes panel. We haven’t compared imported brushes with their Photoshop originals.",
            sources: [
              [
                "PhotoCraft’s file format notes",
                "https://github.com/storytold/photocraft/blob/v0.24.6/docs/file-format-parity.md",
              ],
              [
                "Its feature checklist",
                "https://github.com/storytold/photocraft/blob/v0.24.6/docs/scorecard.md",
              ],
            ],
          },
          {
            q: "Does PhotoCraft work with a drawing tablet?",
            a: "We haven’t tried a tablet, but PhotoCraft lists pressure support on Mac, Windows and Linux. On Windows, tilt requires a compatible tablet and enabling WinTab.\n\nOne Windows user reported sudden jumps in pressure, and another report describes tablet buttons failing in 0.24.6.",
            sources: [
              [
                "PhotoCraft’s tablet support",
                "https://github.com/storytold/photocraft/blob/v0.24.6/docs/hardware-parity.md#pen-tablets",
              ],
              [
                "The report about pressure on Windows",
                "https://github.com/storytold/photocraft/issues/2046",
              ],
              [
                "The report about buttons",
                "https://github.com/storytold/photocraft/issues/24309",
              ],
            ],
          },
          {
            q: "Is there a Generative Fill for PhotoCraft?",
            a: "PhotoCraft has no built-in Generative Fill. The free OpenFill beta says it can fill a selection from a prompt on a recent graphics card or an Apple silicon Mac.\n\nIts paid cloud option sends a copy of your picture to the service. We haven’t tried it, and its notes cover PhotoCraft only through 0.23.",
            sources: [
              [
                "OpenFill on GitHub",
                "https://github.com/beckettharriman/openfill",
              ],
            ],
          },
          {
            q: "Will PhotoCraft run on an older Mac or on Linux?",
            a: "PhotoCraft offers Flatpak and AppImage for Linux and supports Apple silicon and Intel Macs. Several people with older Intel Macs patched to run macOS 15 couldn’t start the Mac app, including version 0.24.6.",
            sources: [
              [
                "PhotoCraft’s downloads",
                "https://github.com/storytold/photocraft/blob/v0.24.6/README.md",
              ],
              [
                "The reports from older Macs",
                "https://github.com/storytold/photocraft/issues/4011",
              ],
            ],
          },
        ],
      },
    },
    compositor: {
      keepsWindow: true,
      intro:
        "**Compositor leaves more room for the canvas** on Apple silicon Macs running macOS 26 or later. Its optional MCP connection lets an AI assistant edit the open project.",
      review: {
        intro: "Compositor is free, and one person maintains it.",
        good: [
          "**Fewer panels leave room for the picture.** Many Photoshop shortcuts carry over and ⌘F finds tools and commands by name.",
          "**Compositor left less background around the owl’s feathers than PhotoCraft.** The edges still needed a little cleanup.",
          "**Requests do get built.** Trim and layered PSD export were both asked for on GitHub, and both are now in the app.",
        ],
        bad: [
          "**Colors can shift and letters can disappear.** Green shadows turned yellow in the Hubble photo, and a city name lost its last letter both on screen and in the exported picture.",
          "**A PSD export can leave you retyping a headline.** Compositor can drop adjustments and turn shapes or text into pixels.",
          "**It won’t open on every Mac.** You need Apple silicon and macOS 26 or later, and people on macOS 15 have been caught out by that.",
        ],
        quotes: [
          {
            kind: "good",
            text: "I especially like the native Apple Silicon experience, non-destructive workflow, layer-based editing, and the overall Photoshop-like approach.",
            emphasis: "I especially like the native Apple Silicon experience",
            source: "GitHub, 2026",
            url: "https://github.com/robbietilton/Compositor/issues/225",
          },
          {
            kind: "bad",
            text: "It appears that the developer has specifically decided not to support Sequoia OS 15.x, so Compositor will not run on my M1 iMac right now, in spite of it’s being Universal binary.",
            emphasis: "Compositor will not run on my M1 iMac",
            source: "OSXDaily, 2026",
            url: "https://osxdaily.com/2026/09/21/check-out-compositor-for-mac-a-free-lightweight-photoshop-alternative/#comment-12833666",
          },
          {
            kind: "bad",
            text: "I keep trying it out (because it starts fast and looks clean) yet always stumble upon workflow issues.",
            emphasis: "always stumble upon workflow issues",
            source: "GitHub, 2026",
            url: "https://github.com/robbietilton/Compositor/issues/362",
          },
        ],
        questions: [
          {
            q: "Is there a Compositor for Windows?",
            a: "**Only unofficial versions exist for Windows and Linux.** Compositor’s author hasn’t reviewed or supported them, so PhotoCraft is an easier choice outside the Mac.",
            sources: [
              [
                "Compositor on other platforms",
                "https://github.com/robbietilton/Compositor/blob/v2.1.1/README.md#other-platforms",
              ],
            ],
          },
          {
            q: "Will Compositor open all my PSDs?",
            a: "Compositor 2.1.1 rejected our 32-bit PSDs and flattened Smart Objects in both small samples that used them. Read the import warnings before working on a copy.\n\nThe code accepts 8-bit and 16-bit RGB or CMYK files but rejects grayscale. The README still lists only 8-bit RGB.",
            sources: [
              [
                "What Compositor imports",
                "https://github.com/robbietilton/Compositor/blob/v2.1.1/README.md#canvas-and-files",
              ],
              [
                "The code that reads PSDs",
                "https://github.com/robbietilton/Compositor/blob/v2.1.1/Compositor/IO/PSD/PSDReader.swift",
              ],
              [
                "Our PSD tests",
                "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/psd-import/mac-apps/README.md",
              ],
            ],
          },
          {
            q: "Can Compositor edit RAW photos?",
            a: "Compositor documents RAW development, but we haven’t opened a RAW file. In Compositor 1.9.5 for Mac, we used the Camera Raw filter on a synthetic image. Setting Exposure to +1 brightened the exported pixels and −1 darkened them. At zero and after Undo, the pixels matched the original.",
            sources: [
              [
                "Opening RAW photos",
                "https://github.com/robbietilton/Compositor/blob/v2.1.1/README.md#canvas-and-files",
              ],
              [
                "The Camera Raw filter",
                "https://github.com/robbietilton/Compositor/blob/v2.1.1/README.md#adjustments-and-filters",
              ],
            ],
          },
        ],
      },
    },
    gimp: {
      intro:
        "GIMP is a free photo editor for people who want to **customize filters or automate a batch of pictures**. Our speed results cover GIMP 3.2.8 on Mac and 3.2.2 on Linux.",
      slides: [
        {
          src: "/store-preview/guides/photoshop/gimp-saturn.webp",
          alt: "GIMP with a synthetic Saturn poster on the canvas, Saturn and its rings over purple mountains, and ten named layers including Saturn, Ice rings and Twilight sky in the Layers panel on the right",
          width: 1900,
          height: 962,
        },
        {
          src: "/store-preview/guides/photoshop/gimp-saturn-detail.webp",
          alt: "GIMP with the Hue-Saturation dialog open in split preview over the Saturn poster, showing a purple hue shift on the left against the original colors on the right, with the Saturn layer selected in the Layers panel",
          width: 1900,
          height: 960,
        },
      ],
      review: {
        intro:
          "**Give yourself time to learn GIMP** if you’re used to Photoshop.",
        good: [
          "**No subscription is required.** This community project is free under the GPL and offers Linux, Windows and Mac versions.",
          "**Save in GIMP’s own format to keep editing masks and filters.** After reopening the file, you can still paint on the mask or hide, reorder and adjust the filters.",
          "**Convert several pictures at once with a script.** GIMP also supports plug-ins.",
        ],
        bad: [
          "**Expect to relearn some familiar edits.** One Photoshop user still found basic tasks difficult in GIMP after years of use.",
          "**Photoshop automation is an open question.** We couldn’t test Photoshop actions or panels in GIMP.",
          "**Text became pixels and the Curves layer came back empty.** The other layers and the mask survived both import and export in this PSD.",
        ],
        quotes: [
          {
            kind: "bad",
            text: "Years pass and some simple things that are a no-brainer in Photoshop are still a nightmare to do in GIMP.",
            emphasis: "still a nightmare to do in GIMP",
            source: "Hacker News, 2025",
            url: "https://news.ycombinator.com/item?id=45566668",
          },
        ],
        questions: [
          {
            q: "Can I script GIMP for batch jobs instead of doing each file by hand?",
            a: "**Yes, with a script.** On Linux, a short Python script converted three large PNGs into smaller JPEGs in one run. We found no built-in batch conversion menu item, so expect to write or find a script.",
            sources: [
              [
                "GIMP’s project metadata",
                "https://github.com/GNOME/gimp/blob/master/desktop/org.gimp.GIMP.appdata.xml.in.in.in",
              ],
            ],
          },
          {
            q: "Is GIMP still being released, or is it old software?",
            a: "**GIMP still gets updates.** The 3.2 series in 2026 included fixes for Mac and Windows.",
            sources: [
              [
                "GIMP’s release list",
                "https://github.com/GNOME/gimp/blob/master/desktop/org.gimp.GIMP.appdata.xml.in.in.in",
              ],
            ],
          },
        ],
      },
    },
  },
  outside: [
    {
      id: "gimp",
      name: "GIMP",
      icon: "image-editor.svg",
      href: "https://www.gimp.org/",
      action: "Visit GIMP",
    },
  ],
};
