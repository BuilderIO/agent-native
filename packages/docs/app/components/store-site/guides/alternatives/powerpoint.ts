import {
  clipSlide,
  deckcraftEditClip,
  deckcraftTransitions,
  openslideDeck,
  openslideNotes,
} from "../clips";
import type { AlternativesGuide } from "../types";
import { libraryOfCongress } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const powerpointAlternatives: AlternativesGuide = {
  slug: "powerpoint",
  credits: [
    {
      text: "Galaxy pictures: NASA and STScI",
      href: "https://svs.gsfc.nasa.gov/14175",
    },
  ],
  lead: "Will your team write the slides together, or do you need an existing presentation to **play exactly as rehearsed**?",
  quickTake:
    "Use **PowerPoint on the web** for free basic edits.\nChoose **Google Slides** for collaboration.\nTry **DeckCraft** for offline work.\nKeep desktop **PowerPoint** for video and complex animations.",
  overview:
    "DeckCraft opens and saves PowerPoint files, with the tabs, thumbnails and speaker notes where PowerPoint users expect them. Open Slide suits a new talk, especially if you already use Claude Code or Codex. **Google Slides lets a team edit together in a browser and return a PowerPoint file.**",
  original: {
    intro:
      "PowerPoint is Microsoft’s presentation app for writing, arranging and presenting slides. **Keep it for decks with video or complex animations.**",
    slides: [
      {
        src: "/store-preview/guides/powerpoint/galaxy-powerpoint.webp",
        alt: "A galaxy slide from a NASA talk in PowerPoint for Mac, with the ribbon on top, thumbnails on the left and notes below.",
      },
      {
        src: "/store-preview/guides/powerpoint/cover-powerpoint.webp",
        alt: "The cover of the NASA talk in PowerPoint for Mac.",
      },
      {
        src: "/store-preview/guides/powerpoint/edit-powerpoint.webp",
        alt: "The title of the galaxy slide selected in PowerPoint for Mac, with its font shown in the ribbon.",
      },
      {
        src: "/store-preview/guides/powerpoint/sorter-powerpoint.webp",
        alt: "All 31 slides of the NASA deck as a grid in PowerPoint for Mac.",
      },
      {
        src: "/store-preview/guides/powerpoint/transitions-powerpoint.webp",
        alt: "The Transitions tab in PowerPoint for Mac with Fade chosen for the galaxy slide.",
      },
    ],
    review: {
      intro:
        "PowerPoint is the safest choice when a client needs to keep editing a deck with video, charts or complex animations.",
      good: [
        "**It doubles as a quick diagram tool.** One user draws business and technical diagrams right on the slide, without opening another app.",
        "**Research talks are its home ground.** One person who has worked in computer vision labs for years calls it the best tool for research presentations.",
      ],
      bad: [
        "**Some settings take hunting.** One user describes checking three or four places for options like the space around text in a table.",
        "**Copilot’s slides need fixing by hand.** One user found misaligned bullets and parts of the slide running off the screen.",
      ],
      quotes: [
        {
          kind: "good",
          text: "MS PowerPoint is the best for making slides for talks/classes. Used Keynote and Impress seriously, too.",
          source: "Hacker News, 2023",
          url: "https://news.ycombinator.com/item?id=36966870",
          emphasis: "the best for making slides for talks/classes",
        },
        {
          kind: "bad",
          text: "Sometimes I find myself hunting through 3 or 4 of these places for some obscure (e.g. table padding) option.",
          source: "Hacker News, 2020",
          url: "https://news.ycombinator.com/item?id=22356026",
          emphasis: "hunting through 3 or 4 of these places",
        },
        {
          kind: "bad",
          text: "Bullet points were out of alignment, and several things just went off-screen.",
          source: "Hacker News, 2025, on slides made by Copilot",
          url: "https://news.ycombinator.com/item?id=46220400",
          emphasis: "Bullet points were out of alignment",
        },
      ],
      link: [
        "Visit Microsoft PowerPoint",
        "https://www.microsoft.com/en-us/microsoft-365/powerpoint",
      ],
      questions: [
        {
          q: "How can I see all my slides at once?",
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
        "**DeckCraft opens and saves PowerPoint files**, with the tabs, thumbnails and speaker notes where PowerPoint users expect them.",
      slides: [
        {
          src: "/store-preview/guides/powerpoint/edit-deckcraft.webp",
          alt: "A text box selected on a NASA slide in DeckCraft.",
        },
        {
          src: "/store-preview/apps/deckcraft-clip.webp",
          alt: "DeckCraft open on a travel slideshow, with thumbnails on the left and the title slide in the middle.",
        },
        {
          src: "/store-preview/guides/powerpoint/cover-deckcraft.webp",
          alt: "The NASA cover slide in DeckCraft.",
        },
        {
          src: "/store-preview/guides/powerpoint/sorter-deckcraft.webp",
          alt: "The NASA deck as a grid of thumbnails in DeckCraft.",
        },
        {
          src: "/store-preview/guides/powerpoint/transitions-deckcraft.webp",
          alt: "The Transitions tab in DeckCraft above a NASA slide.",
        },
        clipSlide(deckcraftEditClip),
        clipSlide(deckcraftTransitions),
      ],
      review: {
        intro:
          "DeckCraft is the closest free match for PowerPoint’s window, though the version you install here can’t use your computer’s fonts, and the pictures here show the Mac app.",
        good: [
          "**PowerPoint users can start right away.** Click a heading to edit it on the slide, with your notes underneath.",
          "**Reordering a talk is quick.** Open the slide sorter and drag a slide to its new spot.",
        ],
        bad: [
          "**The show itself is the weak spot.** People have reported video that won’t start, a space bar that stops moving the slides on, and private notes visible in a shared screen. Rehearse on the computer you’ll present from.",
          "**Text and symbols can shift in the web editor.** In the slides we opened, some text wrapped onto an extra line and some symbols appeared as empty boxes.",
        ],
        quotes: [
          {
            kind: "good",
            text: "And it's much better at opening pptx files…",
            source:
              "Hacker News, 2026, comparing DeckCraft with LibreOffice and OnlyOffice",
            url: "https://news.ycombinator.com/item?id=50820435",
            emphasis: "much better at opening pptx files",
          },
          {
            kind: "bad",
            text: "Transitions appear stuttery, laggy, and less fluid than expected.",
            source: "GitHub, 2026",
            url: "https://github.com/storytold/deckcraft/issues/1624",
            emphasis: "Transitions appear stuttery, laggy",
          },
          {
            kind: "bad",
            text: "I wanted to display a presentation from my university lecturer but it does not display correctly in DeckCraft, whereas in MS Powerpoint it is perfect.",
            source: "GitHub, 2026",
            url: "https://github.com/storytold/deckcraft/issues/2274",
            emphasis: "does not display correctly in DeckCraft",
          },
        ],
        questions: [
          {
            q: "Will my PowerPoint decks look the same in DeckCraft?",
            a: "**The web edition can’t use your computer’s fonts.** If a heading no longer fits, try the desktop app with the original font installed.",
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
        "Open Slide is free and suits new decks. Edit by hand in Agent-Native or **use the terminal edition for an AI draft**.",
      slides: [
        clipSlide(openslideDeck),
        clipSlide(openslideNotes),
        {
          src: "/store-preview/guides/openslide-review/coast-walk-comment.png",
          alt: "A comment saying Add the meeting point pinned to the title of our Coast walk slide in Open Slide",
          credit: libraryOfCongress("https://www.loc.gov/item/2013632217/"),
        },
      ],
      review: {
        intro:
          "Open Slide makes most sense if you already work with Claude Code or Codex, and its AI side needs the terminal version, not the version you install here.",
        good: [
          "**You can hand over a list of edits at once.** In the terminal version, pin notes to the slides you want changed and your agent can work through them together.",
          "**Your notes stay in view.** The presenter window shows your speaker notes while you present.",
          "**A finished deck can be a web page.** Put it on any web host and send a link, so nobody needs PowerPoint to see it.",
        ],
        bad: [
          "**Your old decks stay behind.** We found no PowerPoint importer in Open Slide, so an existing talk has to be rebuilt or kept in PowerPoint.",
          "**You lose some editing tools in PowerPoint.** Text and shapes stayed editable on a Mac, but the table split into boxes and the chart became a picture. Two users also reported losing animations.",
          "**Nothing checks the layout for you.** In the terminal version, your agent needs a browser tool to see its slides. Without one, text can run past the edge and nobody notices until you present.",
        ],
        quotes: [
          {
            kind: "bad",
            text: "Current export is fine visually, it just makes tables hard to edit after .pptx generation…",
            source: "GitHub, 2026",
            url: "https://github.com/open-slide/open-slide/issues/731",
            emphasis: "makes tables hard to edit",
          },
          {
            kind: "bad",
            text: "When several people review a deck on the same self-hosted Open Slide instance, it’s hard to tell who left each comment.",
            source: "GitHub, 2026",
            url: "https://github.com/open-slide/open-slide/issues/643",
            emphasis: "hard to tell who left each comment",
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
            a: "**A dropped tab can end the show.** One presenter reports that if the shared tab drops out of full screen, the show ends and your presenter window stops controlling the slides.",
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
    "google-slides": {
      intro:
        "**Google Slides lets a team edit one presentation in a browser.** Check diagrams and line breaks before presenting a PowerPoint file.",
      review: {
        intro:
          "Choose Slides if you want to review a deck together instead of passing copies around.",
        good: [
          "**You can keep the PowerPoint file format.** Google says edits in Slides save back to the original .pptx in Drive.",
          "**You can recover an earlier draft.** Version history shows each person’s edits in color, and collaborators can leave comments and assign tasks.",
          "**You can present with live captions** in Chrome, Edge or Safari and dictate speaker notes. Set up offline access before you travel to create and edit without a connection.",
        ],
        bad: [
          "**Embedded charts and videos become pictures even without converting the file.** SmartArt becomes a Google Drawing, and macros don’t work.",
          "**Presenting extras sit behind paid plans.** Recording a presentation inside Slides, presenting from Meet with Slides controls in one place, and speaker spotlight are premium features on some Workspace Business and Enterprise plans.",
        ],
        questions: [
          {
            q: "Can I keep working in PowerPoint format?",
            a: "**Yes, without converting.** Double-click the .pptx in Drive, choose Open with Google Slides, and edits save back to the original Office file. Editing it in Slides turns embedded charts and videos into pictures and SmartArt into a Drawing, and macros do not work there. Convert it to a Slides copy only when you need add-ons or Apps Script.",
            sources: [
              [
                "Google on working with Office files",
                "https://support.google.com/docs/answer/6055139?hl=en",
              ],
              [
                "Google on switching from PowerPoint to Slides",
                "https://support.google.com/docs/answer/9310378?hl=en",
              ],
            ],
          },
          {
            q: "What happens when my Google storage fills up?",
            a: "**You can’t create new presentations or edit affected files until you free up space or buy more storage.** The free 15 GB is shared across Gmail, Drive and Photos.",
            sources: [
              [
                "Google on how your storage works",
                "https://support.google.com/docs/answer/9312312?hl=en",
              ],
            ],
          },
        ],
      },
    },
  },
  outside: [
    {
      id: "google-slides",
      name: "Google Slides",
      icon: "slides.svg",
      href: "https://workspace.google.com/products/slides/",
      action: "Visit Google Slides",
    },
  ],
  compatibility: {
    heading: "Will your PowerPoint decks open?",
    table: {
      takeaway:
        "**Keep your PowerPoint originals** until DeckCraft’s copy has been opened and checked.",
      columns: ["PowerPoint file (.pptx)", "Old .ppt file", "What to expect"],
      rows: [
        {
          app: "DeckCraft",
          cells: [
            { status: "partial", text: "More than half passed" },
            { status: "partial", text: "Opens, with losses" },
            "More than a third of the decks looked different in DeckCraft’s web editor, though almost every edited copy still looked right back in PowerPoint. Old .ppt files **lose animations, sound and video** in DeckCraft.",
          ],
        },
        {
          app: "Open Slide",
          cells: [
            { status: "missing", text: "No way found" },
            {
              status: "missing",
              text: "No PowerPoint import",
              source: "https://github.com/1weiho/open-slide",
            },
            "Start those talks again, or keep them in PowerPoint or DeckCraft.",
          ],
        },
        {
          app: "Google Slides",
          cells: [
            { status: "partial", text: "More than half passed" },
            {
              status: "verified",
              text: "Google lists .ppt",
              source: "https://support.google.com/docs/answer/6055139",
            },
            "Google says edits save back to the original Office file, **embedded charts and videos become pictures**, SmartArt becomes a Drawing, and macros do not work.",
          ],
        },
      ],
      caption:
        "DeckCraft’s web editor couldn’t use the installed fonts we tried. Its command-line tool kept speaker notes in every deck we checked and text in almost all of them.",
    },
    body: "**Google Slides and DeckCraft did equally well on the decks we tried.** More than half looked right in each, though they broke on different slides.\n\nIn Google Slides, one hand-drawn diagram disappeared and oversized arrowheads covered text in another deck. In DeckCraft, some symbols turned into empty boxes. Open Slide can’t import a PowerPoint deck.",
    evidence: {
      label: "DeckCraft’s documentation",
      href: "https://github.com/storytold/deckcraft#readme",
    },
  },
};
