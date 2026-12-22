import type { AlternativesGuide } from "../types";

// i18n-ignore: English comparison guide.
export const photoshopAlternatives: AlternativesGuide = {
  slug: "photoshop",
  original: {
    intro:
      "Photoshop is the one to keep if your work arrives as layered PSDs or runs on plug-ins and actions.",
    review: {
      intro:
        "You probably know Photoshop already. It has a tool for almost any job, and **your files, brushes and habits already fit it**. What wears on people is the monthly bill, the prompts to try AI and an interface that keeps changing.",
      good: [
        "**Cutouts and removing large objects are where it pulls ahead of PhotoCraft.** One click separated an owl from its background, wispy feathers and all. Content-Aware Fill replaced a whole bus with mostly believable desert.",
        "**Your PSDs keep everything you can edit.** Text, adjustment layers and Smart Objects (artwork you can swap in one place) all stay that way, so a new logo across a set of mockups can be one change.",
        "**Some people who left still miss it.** They name photo editing and the 2D animation tools.",
      ],
      bad: [
        "**You never finish paying for it.** Photoshop alone is $22.99 a month in the US with a year’s commitment, or $19.99 in a plan with Lightroom. People also complain about price rises and the fee for leaving early.",
        "**Crashes and slowdowns come up again and again.** Some people lost work, and one went back to the 2024 version because the 2026 one lagged. It was quick when we timed it on a new Mac.",
        "**It changes when you don’t ask it to.** People describe updates that moved things around, and AI features they never wanted.",
      ],
      quotes: [
        {
          kind: "good",
          text: "I switched off Adobe three years ago and I still miss PS every single time I have to do anything related to photo editing. Nothing else comes close to it.",
          source: "Bluesky, 2026",
          url: "https://bsky.app/profile/cwbuecheler.com/post/3mqj5lfc3jc2u",
        },
        {
          kind: "good",
          text: "the single thing I miss after cancelling my photoshop sub a few years ago is the 2d animation tools and workflow.",
          source: "Bluesky, 2026",
          url: "https://bsky.app/profile/aliceduke.bsky.social/post/3n2gqd6l7ok2z",
        },
        {
          kind: "good",
          text: "Years pass and some simple things that are a no-brainer in Photoshop are still a nightmare to do in GIMP.",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=45566668",
        },
        {
          kind: "bad",
          text: "Unfortunately my Photoshop subscription price jumped so high in a year (possibly because of all these AI features I don't use) that I cancelled it and moved to Krita.",
          source: "Bluesky, 2026",
          url: "https://bsky.app/profile/castle88.bsky.social/post/3n4tdrdcguk23",
        },
        {
          kind: "bad",
          text: "I've had the program crash 8 times this week, and there seems to be no option to download the previous version anymore.",
          source: "Bluesky, 2026",
          url: "https://bsky.app/profile/spacepupsilver.com/post/3mywft4og6s2e",
        },
        {
          kind: "bad",
          text: "Wasn't expecting to have to learn a new UI when I opened it.",
          source: "Bluesky, 2026",
          url: "https://bsky.app/profile/rebervision.bsky.social/post/3n4lgdju6cs2w",
        },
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
      intro:
        "PhotoCraft will feel familiar if you spend your day in Photoshop. Its tools, shortcuts and layer controls cover much of the same ground.",
      review: {
        intro:
          "Open PhotoCraft and **you’ll find most things where Photoshop puts them**, from the brush shortcut to Curves above the layers. It’s only months old and calls itself early alpha, so expect some rough edges between the familiar parts.",
        good: [
          "**A teammate can carry on in Photoshop.** We changed the city name on a poster and saved a PSD. Photoshop could still edit the text, with its font, size and spacing intact.",
          "**There’s no bill and no account.** It runs on Mac, Windows and Linux, and its documentation says it works offline.",
          "**It’s enough for a lot of everyday editing.** People use it for thumbnails, captions, simple layering and masks, and some have cancelled Adobe.",
        ],
        bad: [
          "**Bugs can cost you time or work.** People report crashes. One found version 0.24.6 painfully slow until they set it to use their graphics card and more memory. Save often and keep the original.",
          "**Quick strokes with a small, hard brush can have corners.** A fast mouse stroke came out as short straight lines in our test. Some artists say the brushes don’t work for them at all.",
          "**Cutouts need cleaning up.** In our test with its command-line tool, it left background around an owl’s feathers that Photoshop removed in one click, so you’d be finishing the mask by hand.",
        ],
        quotes: [
          {
            kind: "good",
            text: "…I downloaded PhotoCraft… and haven’t looked back.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50709710",
          },
          {
            kind: "good",
            text: "I have canceled my Adobe subscription as of last month and have fully moved over to Photocraft.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50570789",
          },
          {
            kind: "good",
            text: "I've swapped Affinity for the open-source PhotoCraft to add logos and captions to my astrophotos. No subscription, no account, runs across platforms.",
            source: "Bluesky, 2026",
            url: "https://bsky.app/profile/astrocamp.bsky.social/post/3n4ntshqcnn2p",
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
            a: "It depends on your tablet and your system, and we haven’t tried one. Its documentation lists pen pressure on Mac, Windows and Linux, though it can jump suddenly on Windows. Tilt on Windows needs a mode called WinTab, which you turn on yourself, and a tablet that supports it. One person says their tablet’s buttons stopped working in version 0.24.6. Try yours before you switch.",
            sources: [
              [
                "PhotoCraft’s tablet support",
                "https://github.com/storytold/photocraft/blob/v0.24.6/docs/hardware-parity.md#pen-tablets",
              ],
              [
                "The report about buttons",
                "https://github.com/storytold/photocraft/issues/24309",
              ],
            ],
          },
          {
            q: "Is there a Generative Fill for PhotoCraft?",
            a: "Not in the app itself. A free add-on in beta called OpenFill lets you select an area and type what you want there. It runs on a recent graphics card or an Apple silicon Mac. Without one, you can connect a paid cloud service, which gets a copy of your picture. We haven’t tried it, and its notes only list PhotoCraft versions up to 0.23.",
            sources: [
              [
                "OpenFill on GitHub",
                "https://github.com/beckettharriman/openfill",
              ],
            ],
          },
          {
            q: "Will PhotoCraft run on an older Mac or on Linux?",
            a: "Usually. The Mac app covers both Apple silicon and Intel, and there are several Linux downloads, including Flatpak and AppImage. The exception is an old Intel Mac patched to run macOS 15, which Apple doesn’t support on it. Several people with one couldn’t start PhotoCraft, including on version 0.24.6.",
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
      intro:
        "Compositor takes a more Mac-like approach, with less to learn around the canvas. You'll need Apple silicon and macOS 26 or later.",
      review: {
        intro:
          "Compositor feels like a Mac app that happens to do Photoshop’s job. **The photo fills most of the window**, and the row above it changes with the tool you pick. It’s free, and one person maintains it.",
        good: [
          "**There’s less to learn.** Far fewer panels compete for space. Its documentation says many shortcuts match Photoshop’s, and that ⌘F finds any tool or command by name.",
          "**Shrinking a picture shouldn’t ruin it.** The documentation says images keep their full resolution however small you make them, so you could scale one back up later. We haven’t tried that.",
          "**Requests do get built.** Trim and layered PSD export were both asked for on GitHub, and both are now in the app.",
        ],
        bad: [
          "**A PSD can come in looking wrong.** In version 1.9.5, a Hubble photo turned yellow and a poster’s city name lost its last letter. Check every import against the original.",
          "**A PSD you send back is harder to edit.** Text becomes a picture, and adjustment layers such as Curves are left out. Keep the Compositor project for changes.",
          "**It won’t open on every Mac.** You need Apple silicon and macOS 26 or later, and several people on macOS 15 have been caught out by that.",
        ],
        quotes: [
          {
            kind: "good",
            text: "I especially like the native Apple Silicon experience, non-destructive workflow, layer-based editing, and the overall Photoshop-like approach.",
            source: "GitHub, 2026",
            url: "https://github.com/robbietilton/Compositor/issues/225",
          },
          {
            kind: "good",
            text: "In an amazing example of the power of modern open source development, I requested the addition of Filter Layers, (like adjustment layers but for blurs and sharpening) and it was added to the app within a day.",
            source: "ProVideo Coalition, 2026",
            url: "https://www.provideocoalition.com/roundup-new-software-for-video-editors/",
          },
          {
            kind: "good",
            text: "First of all, thank you for building Compositor — it's an amazing lightweight Photoshop alternative,",
            source: "GitHub, 2026",
            url: "https://github.com/robbietilton/Compositor/issues/260",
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
            a: "Most, but not all. Its code accepts 8-bit and 16-bit files in RGB or CMYK, but not grayscale. Its README still says 8-bit RGB only. Its import code turned down the three 32-bit files in our set of 26. Its documentation says it lists what it will convert before it opens a file, so read that list. Smart Objects, for example, become ordinary pictures.",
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
                "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/psd-import/compositor/README.md",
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
