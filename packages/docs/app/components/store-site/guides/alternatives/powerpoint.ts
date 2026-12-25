import { clipSlide, openslideDeck, openslideNotes } from "../clips";
import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const powerpointAlternatives: AlternativesGuide = {
  slug: "powerpoint",
  credits: [
    {
      text: "Open Slide picture: This is Open Slide’s Agent-Native version, in our own screenshot.",
    },
  ],
  lead: "Is your next presentation a new talk or an update to last year’s slides? **DeckCraft** opens and saves PowerPoint files. **Open Slide** suits a new talk, but we found no way to open your old ones in it.",
  overview:
    "**DeckCraft opens and saves PPTX files.** Its Mac app puts the tabs, thumbnails and speaker notes where PowerPoint users expect them. Open Slide suits a new talk, especially if you already use Claude Code or Codex.",
  original: {
    intro:
      "PowerPoint is Microsoft’s presentation app for writing, arranging and presenting slides.",
    slides: [
      {
        src: "/store-preview/guides/powerpoint/galaxy-powerpoint.webp",
        alt: "A galaxy slide from a NASA talk in PowerPoint for Mac, with the ribbon on top, thumbnails on the left and notes below.",
        caption: "Our own screenshot.",
      },
      {
        src: "/store-preview/guides/powerpoint/cover-powerpoint.webp",
        alt: "The cover of the NASA talk in PowerPoint for Mac.",
        caption: "Our own screenshot.",
      },
      {
        src: "/store-preview/guides/powerpoint/edit-powerpoint.webp",
        alt: "The title of the galaxy slide selected in PowerPoint for Mac, with its font shown in the ribbon.",
        caption: "Our own screenshot.",
      },
      {
        src: "/store-preview/guides/powerpoint/sorter-powerpoint.webp",
        alt: "All 31 slides of the NASA deck as a grid in PowerPoint for Mac.",
        caption: "Our own screenshot.",
      },
      {
        src: "/store-preview/guides/powerpoint/transitions-powerpoint.webp",
        alt: "The Transitions tab in PowerPoint for Mac with Fade chosen for the galaxy slide.",
        caption: "Our own screenshot.",
      },
    ],
    review: {
      intro:
        "You’ve probably used PowerPoint already: slides down the left, a ribbon of buttons on top and your notes underneath. Almost anything you want to do to a slide is in there somewhere. Finding it can mean checking the ribbon, a side panel and the right-click menu.",
      good: [
        "**You can sketch a diagram right on the slide.** One PowerPoint user says they use it to draw business and technical diagrams quickly.",
        "**You can see the whole talk at once.** Slide Sorter puts the slides in a grid, so it’s easy to spot a section that runs long.",
      ],
      bad: [
        "**Some settings take hunting.** One user describes looking in three or four places for options like the space around text in a table.",
        "**Check slides made by Copilot.** One user found misaligned bullets and parts of the slide running off the screen.",
      ],
      quotes: [
        {
          kind: "good",
          text: "MS PowerPoint is the best for making slides for talks/classes. Used Keynote and Impress seriously, too.",
          source: "Hacker News, 2023",
          url: "https://news.ycombinator.com/item?id=36966870",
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
          q: "How can I see all my slides at once in PowerPoint for Mac?",
          a: "**Use Slide Sorter.** It puts the whole deck in a grid so you can check the order without paging through the talk.",
          sources: [
            [
              "Our screenshot of Slide Sorter in PowerPoint for Mac",
              "/store-preview/guides/powerpoint/sorter-powerpoint.webp",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    deckcraft: {
      keepsWindow: true,
      intro:
        "DeckCraft is a free slide editor that opens PowerPoint files, looks like PowerPoint and saves back to the same format.",
      slides: [
        {
          src: "/store-preview/apps/deckcraft-clip.webp",
          alt: "DeckCraft open on a travel slideshow, with thumbnails on the left and the title slide in the middle.",
        },
        {
          src: "/store-preview/guides/powerpoint/cover-deckcraft.webp",
          alt: "The NASA cover slide in DeckCraft.",
        },
        {
          src: "/store-preview/guides/powerpoint/edit-deckcraft.webp",
          alt: "A text box selected on a NASA slide in DeckCraft.",
        },
        {
          src: "/store-preview/guides/powerpoint/sorter-deckcraft.webp",
          alt: "The NASA deck as a grid of thumbnails in DeckCraft.",
        },
        {
          src: "/store-preview/guides/powerpoint/transitions-deckcraft.webp",
          alt: "The Transitions tab in DeckCraft above a NASA slide.",
        },
      ],
      review: {
        intro:
          "The pictures here show DeckCraft for Mac. Get installs the web edition, which can’t use the fonts installed on your computer. That matters if you have to match a company template.",
        good: [
          "**The controls feel familiar.** In DeckCraft for Mac, click a heading to edit it right on the slide. Your notes sit underneath.",
          "**It’s easy to rethink the order.** On the Mac, open the slide sorter and drag a slide to its new spot.",
        ],
        bad: [
          "**The show itself is the risky part.** People have reported video that won’t start, a space bar that stops moving the slides on, and private notes visible in a shared screen. Practice on the computer you’ll use.",
          "**Check your company template.** If it needs a particular font, install it and use the desktop app.",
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
            a: "**Check the fonts first.** The web edition can’t use your computer’s fonts. If a heading no longer fits, try the desktop app with the original font installed.",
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
            a: "**It depends on the effect.** DeckCraft’s documentation lists 64 animation effects. Click through any slide that builds up in steps before the day.",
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
        "Open Slide is a free browser editor. Its terminal version works with an AI agent that writes slides as code. We found no way to open PowerPoint files in it.",
      slides: [
        clipSlide(openslideDeck),
        clipSlide(openslideNotes),
        {
          src: "/store-preview/guides/openslide-review/coast-walk-comment.png",
          alt: "A comment saying Add the meeting point pinned to the title of our Coast walk slide in Open Slide",
          caption:
            "This is Open Slide’s Agent-Native version. Our own screenshot.",
          credit: {
            text: "Photo: Carol M. Highsmith Archive, Library of Congress. Cropped and tinted blue.",
            href: "https://www.loc.gov/item/2013632217/",
          },
        },
      ],
      review: {
        intro:
          "The Agent-Native version opens with a sample deck. For the AI agent, install Open Slide from a terminal.",
        good: [
          "**You can ask for several edits at once.** Open Slide’s documentation says that in the terminal version you can pin notes to slides and have your agent work through them together.",
          "**Keep your notes in view.** Open Slide’s presenter window shows your speaker notes while you present.",
          "**A finished deck can be a web page.** Put it on any web host and send a link, so nobody needs PowerPoint to see it.",
        ],
        bad: [
          "**Keep your old decks handy.** We found no PowerPoint importer in Open Slide. When we dropped in one PowerPoint file, no slides were added.",
          "**Leave time for edits after export.** Two users report lost animations, and another says tables are hard to edit.",
          "**Check every page yourself.** In the terminal version, your agent needs a browser tool to check its slides. Without one, text can run past the edge and nobody notices until you present.",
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
            a: "**It depends on your agent.** Open Slide itself is free. The terminal version uses your Claude Code or Codex login, so there’s no separate key to set up. Without an agent you can still edit a deck by hand.",
            sources: [
              [
                "Open Slide’s documentation",
                "https://github.com/open-slide/open-slide#readme",
              ],
            ],
          },
          {
            q: "Can Open Slide make portrait or 4:3 slides?",
            a: "**No.** Every slide is widescreen, 1920 by 1080. There have been requests for other slide shapes.",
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
            a: "**Yes, but rehearse the call.** One presenter reports that if the shared tab drops out of full screen, the show ends and your presenter window stops controlling the slides.",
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
  compatibility: {
    heading: "Will your PowerPoint decks open?",
    table: {
      takeaway:
        "Keep your PowerPoint originals until DeckCraft’s copy has been opened and checked.",
      columns: ["PowerPoint file (.pptx)", "Old .ppt file", "What to expect"],
      rows: [
        {
          app: "DeckCraft",
          cells: [
            { status: "partial", text: "12 of 19 passed" },
            { status: "partial", text: "Opens, with losses" },
            "The count is from the web edition (version 0.20.0): 12 of 19 files came through right, all 19 opened in PowerPoint with our edit, and 18 of the 19 copies looked right there. Old .ppt files lose animations, sound and video in DeckCraft.",
          ],
        },
        {
          app: "Open Slide",
          cells: [
            { status: "missing", text: "No way found" },
            { status: "unknown", text: "Not tested" },
            "Start those talks again, or keep them in PowerPoint or DeckCraft.",
          ],
        },
      ],
      caption:
        "DeckCraft’s web edition cannot use your computer’s fonts. In a separate check with its command-line tool, words matched in 25 of 26 decks and notes in all 26. All 1,108 animations were still there, though some had changed inside in five decks.",
    },
    body: "**Use the desktop app when a company font matters.** If a heading no longer fits in the web edition, try the desktop app with the original font installed. Save old .ppt files as PPTX in PowerPoint first if you can.",
    evidence: {
      label: "DeckCraft’s documentation",
      href: "https://github.com/storytold/deckcraft#readme",
    },
  },
};
