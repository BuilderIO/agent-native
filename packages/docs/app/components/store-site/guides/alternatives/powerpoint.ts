import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const powerpointAlternatives: AlternativesGuide = {
  slug: "powerpoint",
  lead: "Most of us learned to present in PowerPoint, and most of the decks we get sent were made there. So the real question isn’t whether another app can make slides. It’s whether DeckCraft or Open Slide can take over the decks you already have, and whether your colleagues would notice.",
  overview:
    "PowerPoint for Mac and DeckCraft put the slide list on the left, the tools across the top and your notes below. DeckCraft opens and saves PowerPoint’s PPTX files. **Open Slide puts the formatting controls beside the slide in your browser, but you can’t bring an existing PPTX file into it.**",
  original: {
    intro:
      "PowerPoint is the presentation app whose file format everyone else has to read, with the deepest set of slide tools of the three.",
    slides: [
      {
        src: "/store-preview/guides/powerpoint/galaxy-powerpoint.webp",
        alt: "A galaxy slide from a NASA talk in PowerPoint for Mac, with the ribbon on top, thumbnails on the left and notes below.",
        caption:
          "PowerPoint keeps the ribbon on top, slide thumbnails on the left and your notes under the slide. Used with permission from Microsoft.",
      },
      {
        src: "/store-preview/guides/powerpoint/cover-powerpoint.webp",
        alt: "The cover of the NASA talk in PowerPoint for Mac.",
        caption:
          "PowerPoint shows the deck’s cover with its picture and speaker notes in place. Used with permission from Microsoft.",
      },
      {
        src: "/store-preview/guides/powerpoint/edit-powerpoint.webp",
        alt: "The title of the galaxy slide selected in PowerPoint for Mac, with its font shown in the ribbon.",
        caption:
          "Click any text and PowerPoint shows its font and size in the ribbon above. Used with permission from Microsoft.",
      },
      {
        src: "/store-preview/guides/powerpoint/sorter-powerpoint.webp",
        alt: "All 31 slides of the NASA deck as a grid in PowerPoint for Mac.",
        caption:
          "PowerPoint’s slide sorter puts the whole deck in one grid. Used with permission from Microsoft.",
      },
      {
        src: "/store-preview/guides/powerpoint/transitions-powerpoint.webp",
        alt: "The Transitions tab in PowerPoint for Mac with Fade chosen for the galaxy slide.",
        caption:
          "PowerPoint’s Transitions tab shows each effect as a small picture. Used with permission from Microsoft.",
      },
    ],
    review: {
      intro:
        "You’ve probably used PowerPoint already: slides down the left, a ribbon of buttons on top and your notes underneath. Almost anything you want to do to a slide is in there somewhere. Finding it can mean checking the ribbon, a side panel and the right-click menu.",
      good: [
        "**It’s a drawing tool as well as a slide tool.** People use PowerPoint for technical diagrams, lab figures and even floor plans, because shapes and arrows are easy to lay out.",
        "**It can record the talk for you.** You can narrate over your slides, pause between steps and save a video. It can also show live subtitles while you speak.",
        "**It can do more than show slides.** With macros, one person built a working simulation of a device, buttons and all, that dealers could run without installing anything extra.",
      ],
      bad: [
        "**It interrupts you.** Design suggestions pop up while you work, in the free web version and in the desktop app if you subscribe to Microsoft 365. You can switch them off, though one person found they came back after a restart.",
        "**Copilot’s slides are hit and miss.** One person prefers them to slides made with Claude. Another got bullets out of line and content running off the slide, and a third gave up and made the deck by hand.",
        "**The free web version runs out at awkward moments.** One person couldn’t crop a video or change a title on the master slide, and had to ask a colleague with the desktop app.",
      ],
      quotes: [
        {
          kind: "good",
          text: "MS PowerPoint is the best for making slides for talks/classes. Used Keynote and Impress seriously, too.",
          source: "Hacker News, 2023",
          url: "https://news.ycombinator.com/item?id=36966870",
        },
        {
          kind: "good",
          text: "It's great for pausing with each step of a project to discuss/build or loading on YouTube",
          source: "Bluesky, 2024, on recording in PowerPoint",
          url: "https://bsky.app/profile/marciklein.bsky.social/post/3lcektcn36c2w",
        },
        {
          kind: "bad",
          text: "Sometimes I find myself hunting through 3 or 4 of these places for some obscure (e.g. table padding) option.",
          source: "Hacker News, 2020",
          url: "https://news.ycombinator.com/item?id=22356026",
        },
        {
          kind: "bad",
          text: "Bullet points were out of alignment, and several things just went off-screen.",
          source: "Hacker News, 2025, on slides made by Copilot",
          url: "https://news.ycombinator.com/item?id=46220400",
        },
      ],
      link: [
        "Visit Microsoft PowerPoint",
        "https://www.microsoft.com/en-us/microsoft-365/powerpoint",
      ],
      questions: [
        {
          q: "Can I use PowerPoint without paying?",
          a: "**Yes, in a browser with a free Microsoft account.** It’s fine for writing and giving a simple talk. Check it before you rely on it for video or master slides.",
          sources: [
            [
              "Microsoft’s plans and prices",
              "https://www.microsoft.com/en-US/microsoft-365/buy/compare-all-microsoft-365-products",
            ],
            [
              "A user on PowerPoint",
              "https://news.ycombinator.com/item?id=42713908",
            ],
          ],
        },
        {
          q: "Can I buy PowerPoint once instead of subscribing?",
          a: "**Yes.** Office Home 2024 includes PowerPoint for one computer and costs $179.99 in the US. That’s less than two years of Microsoft 365 Personal at the yearly price.",
          sources: [
            [
              "Microsoft’s plans and prices",
              "https://www.microsoft.com/en-US/microsoft-365/buy/compare-all-microsoft-365-products",
            ],
          ],
        },
        {
          q: "Can I turn off the design suggestions in PowerPoint?",
          a: "**Yes, in PowerPoint’s settings.** Look for the option to show design ideas automatically and clear it. If you bought Office once instead of subscribing, the desktop app doesn’t show them at all.",
          sources: [
            [
              "Microsoft on Designer",
              "https://support.microsoft.com/en-us/powerpoint/create-professional-slide-layouts-with-designer",
            ],
            [
              "A user on PowerPoint, on Bluesky",
              "https://bsky.app/profile/ajsteinmetz.com/post/3lbcvdtqf722c",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    deckcraft: {
      intro:
        "DeckCraft is a free slide editor that opens PowerPoint files, looks like PowerPoint and saves back to the same format.",
      slides: [
        {
          src: "/store-preview/guides/powerpoint/galaxy-deckcraft.webp",
          alt: "The same galaxy slide open in DeckCraft, with tabs across the top and thumbnails on the left.",
          caption:
            "DeckCraft opens the same PowerPoint file, with its slides and speaker notes in place.",
        },
        {
          src: "/store-preview/guides/powerpoint/cover-deckcraft.webp",
          alt: "The NASA cover slide in DeckCraft.",
          caption:
            "DeckCraft keeps the tabs, thumbnails and notes where PowerPoint users expect them.",
        },
        {
          src: "/store-preview/guides/powerpoint/edit-deckcraft.webp",
          alt: "A text box selected on a NASA slide in DeckCraft.",
          caption:
            "DeckCraft lets you click into a heading and change it in place.",
        },
        {
          src: "/store-preview/guides/powerpoint/sorter-deckcraft.webp",
          alt: "The NASA deck as a grid of thumbnails in DeckCraft.",
          caption:
            "DeckCraft’s slide sorter shows the whole deck, so you can drag slides into a new order.",
        },
        {
          src: "/store-preview/guides/powerpoint/transitions-deckcraft.webp",
          alt: "The Transitions tab in DeckCraft above a NASA slide.",
          caption:
            "DeckCraft keeps the transitions already in the file and lets you change them.",
        },
      ],
      review: {
        intro:
          "Open a deck in DeckCraft and you could take it for PowerPoint. The tabs have the same names, thumbnails run down the left and notes sit under the slide. The differences show up in styled charts, missing fonts, printing and the live show.",
        good: [
          "**Your old decks come across in good shape.** Pictures, tables and speaker notes arrive in the right order. A deck built on photos and plain text is the easy case.",
          "**You can restyle a long deck without visiting every slide.** Replace Fonts swaps a font everywhere, master slides included, and the slide sorter lets you check the result at a glance.",
          "**It can work without you.** DeckCraft comes with a command-line tool and a connection for AI agents, so a script can turn a folder of decks into PDFs.",
        ],
        bad: [
          "**The show itself is the risky part.** People have reported video that won’t start, a space bar that stops moving the slides on, and private notes visible in a shared screen. Practice on the computer you’ll use.",
          "**Charts can lose their polish.** The numbers stay right, but custom fills and label styles may not. If you edit a chart, the Excel sheet behind it can be missing from the saved file.",
          "**It’s an early version, and it says so.** Its makers put it at about 55% ready for real work. Keep your original file until someone has opened your copy in PowerPoint.",
        ],
        quotes: [
          {
            kind: "good",
            text: "And it's much better at opening pptx files…",
            source:
              "Hacker News, 2026, comparing DeckCraft with LibreOffice and OnlyOffice",
            url: "https://news.ycombinator.com/item?id=50820435",
          },
          {
            kind: "good",
            text: "Just get a nice document going -> print -> pdf. Very easy. Works very well for wordcraft and deckcraft.",
            source: "Hacker News, 2026, on making PDFs",
            url: "https://news.ycombinator.com/item?id=50052553",
          },
          {
            kind: "bad",
            text: "Transitions appear stuttery, laggy, and less fluid than expected.",
            source: "GitHub, 2026",
            url: "https://github.com/storytold/deckcraft/issues/1624",
          },
          {
            kind: "bad",
            text: "I wanted to display a presentation from my university lecturer but it does not display correctly in DeckCraft, whereas in MS Powerpoint it is perfect.",
            source: "GitHub, 2026",
            url: "https://github.com/storytold/deckcraft/issues/2274",
          },
        ],
        questions: [
          {
            q: "Will my PowerPoint decks look the same in DeckCraft?",
            a: "**Yes, mostly, if you have the fonts they use.** Without them, DeckCraft picks a stand-in and text can spill out of its box. Look closely at styled charts and math equations.",
            sources: [
              [
                "A bug report about a lecturer’s slides",
                "https://github.com/storytold/deckcraft/issues/2274",
              ],
              [
                "DeckCraft’s documentation",
                "https://github.com/storytold/deckcraft#readme",
              ],
            ],
          },
          {
            q: "Will my PowerPoint animations play in DeckCraft?",
            a: "**It depends on the effect.** The common ones will. DeckCraft plays 64 of PowerPoint’s roughly 190 effects. Click through any slide that builds up in steps before the day.",
            sources: [
              [
                "DeckCraft on what’s missing",
                "https://github.com/storytold/deckcraft/blob/main/docs/gaps.md",
              ],
            ],
          },
          {
            q: "Can DeckCraft open old .ppt files?",
            a: "**Yes, but they lose a lot.** Animations, sound and video are dropped, and tables and charts can’t be edited normally. If you can, save them as PPTX in PowerPoint first.",
            sources: [
              [
                "DeckCraft on what’s missing",
                "https://github.com/storytold/deckcraft/blob/main/docs/gaps.md",
              ],
            ],
          },
          {
            q: "Can I turn a DeckCraft deck into a video?",
            a: "**No, not as a normal video file.** It saves an animated GIF with one picture per slide, without transitions. For a real video, record your screen while you present.",
            sources: [
              [
                "DeckCraft on what’s missing",
                "https://github.com/storytold/deckcraft/blob/main/docs/gaps.md",
              ],
            ],
          },
        ],
      },
    },
    openslide: {
      intro:
        "Open Slide is a free slide maker where an AI agent writes each slide as code and you refine it in the browser.",
      slides: [
        {
          src: "/store-preview/guides/powerpoint/cover-openslide.webp",
          alt: "The NASA cover slide open in Open Slide, with page thumbnails on the left and the Format panel on the right.",
          caption:
            "Open Slide keeps the pages, the slide and one formatting panel in view.",
        },
        {
          src: "/store-preview/guides/powerpoint/galaxy-openslide.webp",
          alt: "A galaxy slide with a white title in the Open Slide editor.",
          caption:
            "Open Slide shows each slide at full size while you retype or move things on it.",
        },
        {
          src: "/store-preview/guides/powerpoint/edit-openslide.webp",
          alt: "The galaxy slide in Open Slide with one word of the title selected and its font settings open.",
          caption:
            "Open Slide lets you click a word and retype or resize it. Installed from a terminal, it also takes comments for your agent.",
        },
        {
          src: "/store-preview/guides/powerpoint/overview-openslide.webp",
          alt: "All the slides of the NASA deck in a grid in Open Slide.",
          caption: "Open Slide’s overview shows the whole deck at once.",
        },
        {
          src: "/store-preview/guides/powerpoint/presenter-openslide.webp",
          alt: "Open Slide presenter view with the current slide, the next slide, notes and a timer.",
          caption:
            "Open Slide’s presenter view puts the next slide, your notes and a timer in front of you.",
        },
        {
          src: "/store-preview/guides/powerpoint/export-openslide.webp",
          alt: "The download menu in Open Slide with web page, PDF and PowerPoint choices.",
          caption: "Open Slide exports a web page, a PDF or a PowerPoint file.",
        },
      ],
      review: {
        intro:
          "Using Open Slide is closer to briefing a designer than drawing slides. You tell your AI agent what the talk is about, watch the pages appear in your browser, then point at whatever isn’t right. Small fixes you can make by hand.",
        good: [
          "**You point at the problem and say what’s wrong.** Click a heading or drag across an area and leave a note. Your agent works through all the notes in one go.",
          "**Presenting feels calm.** You see the current slide, the next one, your notes and a running clock.",
          "**A finished deck can be a web page.** Put it on any web host and send a link, so nobody needs PowerPoint to see it.",
        ],
        bad: [
          "**It starts from nothing.** You can’t bring in a deck you already have, so it suits your next talk and not your archive.",
          "**Colleagues get a stiff PowerPoint file.** They can fix a typo, but line breaks are fixed, tables aren’t real tables and animations are gone. Text can also overlap in Google Slides.",
          "**Check every page yourself.** Your agent can only look at its own slides if it has a browser tool. Without one, text can run past the edge and nobody notices until you present.",
        ],
        quotes: [
          {
            kind: "bad",
            text: "Current export is fine visually, it just makes tables hard to edit after .pptx generation…",
            source: "GitHub, 2026",
            url: "https://github.com/open-slide/open-slide/issues/731",
          },
          {
            kind: "bad",
            text: "When several people review a deck on the same self-hosted Open Slide instance, it’s hard to tell who left each comment.",
            source: "GitHub, 2026",
            url: "https://github.com/open-slide/open-slide/issues/643",
          },
        ],
        questions: [
          {
            q: "Do I have to pay for AI to use Open Slide?",
            a: "**It depends on your agent.** Open Slide itself is free. It uses the Claude Code or Codex login you already have, so there’s no separate key to set up. Without an agent you can still edit a deck by hand.",
            sources: [
              [
                "Open Slide’s documentation",
                "https://github.com/open-slide/open-slide#readme",
              ],
            ],
          },
          {
            q: "Can Open Slide make portrait or 4:3 slides?",
            a: "**No.** Every slide is widescreen, 1920 by 1080. People have asked for other shapes, and the request is still open.",
            sources: [
              [
                "Open Slide issue 404",
                "https://github.com/open-slide/open-slide/issues/404",
              ],
              [
                "Open Slide’s documentation",
                "https://github.com/open-slide/open-slide#readme",
              ],
            ],
          },
          {
            q: "Can I present from Open Slide on a video call?",
            a: "**Yes, but rehearse the call.** If the shared tab drops out of full screen, the show ends and your presenter window stops controlling the slides.",
            sources: [
              [
                "Open Slide issue 661",
                "https://github.com/open-slide/open-slide/issues/661",
              ],
            ],
          },
          {
            q: "Is Open Slide good for slides with code or math?",
            a: "**It depends. Code works, but formulas are a weak spot.** Your agent has to color code by hand, and a teacher who needs real fractions and sums found them close to impossible.",
            sources: [
              [
                "Open Slide issue 467",
                "https://github.com/open-slide/open-slide/issues/467",
              ],
            ],
          },
        ],
      },
    },
  },
};
