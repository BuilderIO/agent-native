import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const photoshopAlternatives: AlternativesGuide = {
  slug: "photoshop",
  credits: [
    {
      text: "PhotoCraft picture: This is PhotoCraft’s web edition.",
    },
    {
      text: "Photoshop picture: The title is an image in this file, so changing the wording means replacing the lettering.",
    },
  ],
  heroNote:
    "Get installs PhotoCraft’s web edition, while most of our editing examples come from the Mac app.",
  lead: "A Photoshop file can open looking right and still leave you with a headline you can’t edit. **PhotoCraft** and **Compositor** both open layered PSDs for free. What you can still change afterwards, and what a teammate gets back in Photoshop, is where they part company.",
  overview:
    "**PhotoCraft follows Photoshop’s layout and file habits.** In its Mac app we changed a city name and could still edit the text back in Photoshop. **Compositor gives the picture more room** and suits your own posters on a recent Mac. Plug-ins, actions and clean cutouts of hair and feathers are where Photoshop still leads.",
  original: {
    intro:
      "Photoshop is Adobe’s subscription photo editor, built around layered PSDs, plug-ins and actions.",
    review: {
      intro:
        "If a client sends you a layered design and wants it back ready to edit, **Photoshop keeps the most options open**. The question is whether you use enough of them to keep paying each month.",
      good: [
        "**Cutouts and removing large objects are where it pulls ahead of PhotoCraft.** One click separated an owl from its background, wispy feathers and all. Content-Aware Fill replaced a whole bus with mostly believable desert.",
        "**Your PSDs keep everything you can edit.** Text, adjustment layers and Smart Objects (artwork you can swap in one place) all stay that way, so a new logo across a set of mockups can be one change.",
        "**A small brush follows a fast stroke.** The same mouse movement drew smooth loops in Photoshop and short straight lines in PhotoCraft’s Mac app.",
      ],
      bad: [
        "**You never finish paying for it.** Photoshop alone is $22.99 a month in the US with a year’s commitment, or $19.99 in a plan with Lightroom. Cancel an annual plan early and you may still owe a fee.",
        "**A crash can cost you work.** Photoshop tries to recover your file, but you can lose the changes since the last recovery copy.",
        "**A simple edit can mean a lot of menus.** If you mostly add captions and adjust colors, Compositor leaves more room for your picture.",
      ],
      quotes: [
        {
          kind: "good",
          text: "Years pass and some simple things that are a no-brainer in Photoshop are still a nightmare to do in GIMP.",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=45566668",
        },
        {
          kind: "bad",
          text: "I'm really tired of shelling out $90/month for Photoshop, Illustrator and Acrobat...",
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
          a: "Usually, yes. The common plan is a year’s commitment that you pay for monthly. If you end it after the first 14 days, Adobe says the US fee may be half of what’s left on that year. With three months to go on the $22.99 plan, that would be about $34. Terms can vary in California and outside the US, so check the fee Adobe shows you before you confirm.",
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
          a: "No, only by subscription. Adobe does sell Photoshop Elements for one payment, but it’s a simpler photo editor, not the full Photoshop. The license also runs out after three years, and then the editor stops opening.",
          sources: [
            [
              "Adobe’s Photoshop Elements questions",
              "https://www.adobe.com/products/photoshop-elements/faq.html",
            ],
          ],
        },
        {
          q: "Can you turn off the AI features in Photoshop?",
          a: "Yes, from version 28.1. On a Mac, open Settings, then Generative AI, and uncheck Enable Generative AI features. On Windows it’s under Preferences. Tools like Generative Fill stay in the menus, but they’re grayed out. It only covers Adobe’s own features, so any AI plug-ins you’ve installed keep working.",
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
          a: "Often, yes. Photoshop saves a recovery copy every ten minutes unless you change that, and tries to open it the next time you start. You can still lose whatever you did since the last copy. You can set it to save every five minutes under File Handling, in Settings on a Mac or Preferences on Windows.",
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
        "PhotoCraft will feel familiar if you spend your day in Photoshop. Its tools, shortcuts and layer controls cover much of the same ground.",
      review: {
        intro:
          "Open PhotoCraft and **you’ll find most things where Photoshop puts them**, from the brush shortcut to the Layers panel. Try one of your own layered projects first and keep the original: Get installs the web edition, most of our examples come from the Mac app, and PhotoCraft is still in early alpha.",
        good: [
          "**A teammate can carry on in Photoshop.** We changed the city name on a poster in PhotoCraft’s Mac app and saved a PSD. Photoshop could still edit the text, with its font, size and spacing intact.",
          "**There’s no bill and no account.** It runs on Mac, Windows and Linux, and its documentation says it works offline.",
          "**You can go back to a cutout.** In PhotoCraft’s Mac app, we reopened a saved project and painted on the same mask again.",
        ],
        bad: [
          "**Bugs can cost you time or work.** People report crashes. One found version 0.24.6 painfully slow, with menus taking seconds to open. Save often and keep the original.",
          "**Quick strokes with a small, hard brush can have corners.** In the Mac app, a fast mouse stroke came out as short straight lines. Try your favorite brushes before you switch.",
          "**Cutouts need cleaning up.** In its Mac app, one click left much of the background around an owl. Photoshop’s came out clean. For hair, fur or feathers, you’d be finishing the mask by hand.",
        ],
        clip: {
          src: "/store-preview/guides/photocraft/photocraft-blend-clip.mp4?v=9bcfecc682",
          poster:
            "/store-preview/guides/photocraft/photocraft-blend-clip.webp?v=74cbb22b28",
          width: 1280,
          height: 800,
          alt: "Matterhorn photo layered over the Heceta Head coast in PhotoCraft. Choosing Screen in the blend mode menu lets the coast and lighthouse show through, then the layer goes back to Normal.",
          caption: "This is PhotoCraft’s web edition.",
        },
        quotes: [
          {
            kind: "good",
            text: "…I downloaded PhotoCraft… and haven’t looked back.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50709710",
          },
          {
            kind: "bad",
            text: "I opened up the program, and it is very much like the program I know and love. However, the bugs make it unusable.",
            source: "GitHub, 2026",
            url: "https://github.com/storytold/photocraft/issues/24052",
          },
          {
            kind: "bad",
            text: "PhotoCraft is very unstable and closes unexpectedly while I work. It happens most often when I select two layers and merge them.",
            source: "GitHub, 2026",
            url: "https://github.com/storytold/photocraft/issues/24150",
          },
          {
            kind: "bad",
            text: "The way the brushes behave makes them impossible to work with. This is critical for my workflow.",
            source: "GitHub, 2026",
            url: "https://github.com/storytold/photocraft/issues/22784",
          },
        ],
        questions: [
          {
            q: "Can I bring my Photoshop brushes to PhotoCraft?",
            a: "Yes, according to its documentation. Choose Import Brushes in the Brushes panel and pick your ABR file. We haven’t compared how imported brushes paint, so try your favorites before you rely on them.",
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
            a: "It depends on your tablet and your system, and we haven’t tried one. Its documentation lists pen pressure on Mac, Windows and Linux. One Windows user reported sudden jumps in pressure. Tilt on Windows needs a mode called WinTab, which you turn on yourself, and a tablet that supports it. One person says their tablet’s buttons stopped working in version 0.24.6. Try yours before you switch.",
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
            a: "Not in the app itself. According to its guide, a free add-on called OpenFill lets you select an area and type what you want there. It’s still in beta. It runs on a recent graphics card or an Apple silicon Mac. Without one, you can connect a paid cloud service, which gets a copy of your picture. We haven’t tried it, and its notes only list PhotoCraft versions up to 0.23.",
            sources: [
              [
                "OpenFill on GitHub",
                "https://github.com/beckettharriman/openfill",
              ],
            ],
          },
          {
            q: "Will PhotoCraft run on an older Mac or on Linux?",
            a: "Usually. The Mac app covers both Apple silicon and Intel, and there are several Linux downloads, including Flatpak and AppImage. Several people with older Intel Macs patched to run macOS 15 couldn’t start the separate Mac app, including version 0.24.6.",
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
        "Compositor takes a more Mac-like approach, with less to learn around the canvas. You'll need Apple silicon and macOS 26 or later.",
      review: {
        intro:
          "Compositor feels like a Mac app that happens to do Photoshop’s job. **The photo fills most of the window**, and the row above it changes with the tool you pick. It’s free, and one person maintains it.",
        good: [
          "**There’s less to learn.** Far fewer panels compete for space. Its documentation says many shortcuts match Photoshop’s, and that ⌘F finds any tool or command by name.",
          "**It cut out an owl better than PhotoCraft did.** In version 2.1.1, Remove Background took away nearly all of the background, while PhotoCraft’s Mac app left much of it attached. You’d still want to clean up the edges.",
          "**Requests do get built.** Trim and layered PSD export were both asked for on GitHub, and both are now in the app.",
        ],
        bad: [
          "**A PSD can come in looking wrong.** In version 2.1.1, a Hubble photo turned yellow and a poster’s city name lost its last letter. Check every import against the original.",
          "**Keep the Compositor project for revisions.** Even a PSD that looks right in Photoshop can lose an adjustment or turn a shape into pixels. When we exported a poster from Compositor 1.9.5, the headline became a picture, so fixing the spelling meant typing it again.",
          "**It won’t open on every Mac.** You need Apple silicon and macOS 26 or later, and people on macOS 15 have been caught out by that.",
        ],
        quotes: [
          {
            kind: "good",
            text: "I especially like the native Apple Silicon experience, non-destructive workflow, layer-based editing, and the overall Photoshop-like approach.",
            source: "GitHub, 2026",
            url: "https://github.com/robbietilton/Compositor/issues/225",
          },
          {
            kind: "bad",
            text: "I keep trying it out (because it starts fast and looks clean) yet always stumble upon workflow issues.",
            source: "GitHub, 2026",
            url: "https://github.com/robbietilton/Compositor/issues/362",
          },
          {
            kind: "bad",
            text: "I'm currently running the updated Mac OS of Sequoia 15.8.1, and Compositor will not open at all.",
            source: "GitHub, 2026",
            url: "https://github.com/robbietilton/Compositor/issues/221",
          },
        ],
        questions: [
          {
            q: "Is there a Compositor for Windows?",
            a: "Not an official one. Other people have made versions for Windows and Linux, but Compositor’s author hasn’t reviewed them and doesn’t support them. PhotoCraft is the easier choice if you aren’t on a Mac.",
            sources: [
              [
                "Compositor on other platforms",
                "https://github.com/robbietilton/Compositor/blob/v2.1.1/README.md#other-platforms",
              ],
            ],
          },
          {
            q: "Will Compositor open all my PSDs?",
            a: "Some PSDs won’t open, and others may look different. Version 2.1.1 turned down our 32-bit files. Its code accepts 8-bit and 16-bit files in RGB or CMYK, but not grayscale, though its README still says 8-bit RGB only. Before importing most of our files, it listed what it would change or leave out, so read that list. In our template, Smart Objects became ordinary pictures.",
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
            a: "Yes, according to its documentation. A RAW photo opens in a develop step first, and a Camera Raw filter covers light, color, detail and lens corrections. We haven’t tried it.",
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
  },
};
