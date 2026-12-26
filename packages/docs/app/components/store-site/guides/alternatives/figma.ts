import {
  clipSlide,
  figcraftRadius,
  openpencilBadge,
  openpencilCard,
  figcraftAutoLayout,
  figcraftMountainWeather,
} from "../clips";
import type { AlternativesGuide } from "../types";
import { works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const img = "/store-preview/guides/figma-alternatives/";
const figcraftReadme =
  "https://github.com/storytold/figcraft/blob/f533b99c4247a59361053dc99c989ff48f6e2281/README.md";
const designDocs = "https://www.agent-native.com/docs/template-design-features";

export const figmaAlternatives: AlternativesGuide = {
  slug: "figma",
  lead: "**Choose FigCraft to prototype offline or OpenPencil to edit a local Figma file.** Stay with Figma if your team edits together or shares a component library.",
  overview:
    "If you need a working web page, Agent-Native Design can turn a description into one, according to its documentation. We haven’t tested it for this guide.",
  original: {
    intro:
      "You can share a link to the design so everyone works in the same file.",
    slides: [
      {
        src: img + "it-wallet-figma.webp",
        width: 2880,
        height: 1800,
        alt: "A digital wallet web page open in Figma, with pages and layers on the left and page settings on the right",
        credit: works.wallet,
      },
      {
        src: img + "component-figma.webp",
        width: 2880,
        height: 1800,
        alt: "A Download PDF button selected in Figma, with its component settings on the right",
        credit: works.wallet,
      },
      {
        src: img + "text-figma.webp",
        width: 2880,
        height: 1800,
        alt: "A page heading selected in Figma, with its text style on the right",
        credit: works.wallet,
      },
    ],
    review: {
      intro:
        "Figma puts a whole team’s screens in one shared file. **Sending someone your work means sending a link.**",
      good: [
        "**Everyone looks at the same design.** People comment on the exact button they mean, and nobody asks which version is the latest.",
        "**Publish a button to a team library.** Paid Figma plans let designers reuse the component and take updates across files.",
        "**Give your coding assistant the design through Figma’s MCP server.** Code Connect can link a component to the code your team already uses.",
        "**Send your client a prototype link.** They can tap through the screens on their phone without installing anything.",
      ],
      bad: [
        "**The bill grows with the team.** A Professional Full seat is $16 a month billed yearly or $20 monthly, while Organization costs $55 a month billed yearly.",
        "**Menus can slow down a quick sketch.** One regular user says simple tasks now sit behind several menus.",
        "**Saving a local copy leaves comments and older versions behind.** You can save one design at a time if its owner allows copying.",
      ],
      quotes: [
        {
          kind: "good",
          text: "…Figma's collaborative features have been invaluable and so we use it for everything.",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=44742325",
        },
        {
          kind: "bad",
          text: "Simple tasks now require navigating through multiple menus, and the learning curve for new users is steep…",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=46918579",
        },
      ],
      link: ["Visit Figma", "https://www.figma.com/"],
      questions: [
        {
          q: "Do my clients have to pay to see my Figma designs?",
          a: "Viewing and commenting are free. You pay for designers and developers who need the full handoff tools.",
          sources: [["Figma’s prices", "https://www.figma.com/pricing/"]],
        },
        {
          q: "Can I use Figma without the internet?",
          a: "Only if the file is already open, and it catches up when you reconnect. Figma says it has no plans for a full offline mode.",
          sources: [
            [
              "Figma on working offline",
              "https://help.figma.com/hc/en-us/articles/360040328553-What-can-I-do-offline-in-Figma",
            ],
          ],
        },
        {
          q: "Is Figma’s free plan enough for one person?",
          a: "Yes for learning and small jobs, with unlimited drafts. A shared team folder stops at three design files.",
          sources: [["Figma’s prices", "https://www.figma.com/pricing/"]],
        },
      ],
    },
  },
  apps: {
    figcraft: {
      intro:
        "FigCraft lets you design offline and link screens into a clickable prototype without an account.",
      slides: [
        clipSlide({
          src: img + "figcraft-sun-clip.mp4?v=ff2540fac7",
          poster: img + "figcraft-sun-clip.webp?v=1c34cedf1e",
          width: 1280,
          height: 800,
          alt: "FigCraft with a flat poster called First light, a yellow sun behind purple hills. The pointer drags the sun up into the sky and then back down behind the hills.",
        }),
        clipSlide(figcraftRadius),
        clipSlide(figcraftAutoLayout),
        {
          src: img + "mountain-weather-figcraft.webp?v=1dd550fc2a",
          width: 2880,
          height: 1800,
          alt: "FigCraft with a poster, a programme cover and a ticket side by side, all showing Hokusai’s print of Mount Fuji. The poster is selected, with pages and layers on the left and its size and colors on the right.",
        },
        {
          src: "/store-preview/guides/figcraft/figcraft-developer.webp",
          width: 2880,
          height: 1800,
          alt: "A coffee app screen in FigCraft’s developer view, with the selected button’s size, position, corner radius, color and CSS in the right panel",
        },
        clipSlide(figcraftMountainWeather),
      ],
      review: {
        intro:
          "**A solo project can stay on your computer.** For shared components, FigCraft needs a server that the version Get installs can’t reach.",
        good: [
          "**Hand a developer the design and its CSS.** We linked screens into a prototype and could read a button’s size, color and CSS in FigCraft.",
          "**FigCraft’s command-line app includes an MCP server.** An AI assistant can inspect layers locally, but you need that separate app even if you design in the web edition.",
          "**Try a new layout without losing the old one.** FigCraft’s documentation says you can name and keep earlier versions in the same file.",
          "**Reuse the same button across screens.** When we changed the main button’s color, all four linked copies changed with it.",
        ],
        bad: [
          "**A client sees a simpler prototype.** FigCraft’s documentation says the exported web page leaves out scrolling and overlays.",
          "**Get installs the web edition.** If you want the Agent tab for editing with AI, you’ll need FigCraft’s desktop app.",
          "**Your Figma plugins won’t run.** If your week depends on two or three of them, check what you’d do without them before you move.",
        ],
        quotes: [
          {
            kind: "good",
            text: "Most of my time so far spent in this tool was reaching for my regular tools and finding them where Figma keeps them.",
            source: "XDA Developers, 2026",
            url: "https://www.xda-developers.com/ditched-figma-for-free-open-source-clone/",
          },
        ],
        questions: [
          {
            q: "Is it safe to share a private design from FigCraft?",
            a: "Keep private work offline because FigCraft says files may stay on the suggested public server after sharing stops. The Agent-Native edition blocks that connection.",
            sources: [["FigCraft’s project page", figcraftReadme]],
          },
          {
            q: "Does FigCraft support pattern fills?",
            a: "You can make patterns, but FigCraft says they’re left out of Figma exports.",
            sources: [
              [
                "What FigCraft keeps in a Figma file",
                "https://github.com/storytold/figcraft/blob/f533b99c4247a59361053dc99c989ff48f6e2281/docs/file-format-parity.md",
              ],
            ],
          },
          {
            q: "What’s different in the version Get installs?",
            a: "Get installs the web edition, where Agent-Native blocks outside servers even though sharing and library controls are visible. Only the desktop app has the Agent tab.",
            sources: [
              [
                "What the Agent-Native versions can connect to",
                "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/figcraft/editing/README.md#store-editions",
              ],
              [
                "FigCraft’s notes on the Agent tab",
                "https://github.com/storytold/figcraft/blob/f533b99c4247a59361053dc99c989ff48f6e2281/docs/harness.md",
              ],
            ],
          },
        ],
      },
    },
    openpencil: {
      intro:
        "OpenPencil suits quick changes to a heading or a button in a local .fig file. Our file checks used the desktop app, while Get installs the web app.",
      slides: [
        {
          src: img + "mountain-weather-openpencil.webp?v=695a910b36",
          width: 2880,
          height: 1800,
          alt: "OpenPencil with three designs side by side on the canvas: an exhibition programme, a poster and a ticket, all showing Hokusai's print of Mount Fuji. The optional Export sets mod adds the PNG 1×, 2×, 3× and SVG button on the right.",
        },
        clipSlide(openpencilCard),
        clipSlide(openpencilBadge),
      ],
      review: {
        intro:
          "**OpenPencil lets you change a heading and save a separate .fig copy.** If a client needs to click through a whole checkout flow, you’ll need another tool.",
        good: [
          "**There’s no conversion step.** Use Save As to make a separate Figma file and leave the original alone.",
          "**For local MCP access, use OpenPencil’s desktop app.** Its code also allows a development setup, but the local server doesn’t run in the web edition Get installs.",
          "**You choose the AI for jobs like renaming layers or checking contrast.** Its makers say the desktop app accepts a ChatGPT plan, while most other services need a paid key.",
          "**OpenPencil’s own version lets guests edit without an account.** Anyone with the link can edit while someone with the file is online, but the Agent-Native edition leaves this out.",
        ],
        bad: [
          "**Clients can’t click through a flow.** OpenPencil doesn’t link screens into prototypes yet.",
          "**Check complex designs before handing them back.** OpenPencil’s guide says colors, text and parts of components can change.",
          "**Check every picture after import.** In one design we opened, OpenPencil showed gray boxes in place of two pictures and left out the Figma logo.",
          "**You can’t create text or color styles or use find and replace.** You can reuse existing styles and create variables for colors and sizes.",
        ],
        quotes: [
          {
            kind: "good",
            text: "I've been using OpenPencil as a drop-in replacement for Figma and it works fine for my needs.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=49926018",
          },
          {
            kind: "bad",
            text: "I tried openpencil, it feels very laggy and overall distracting for the purpose I have in mind.",
            source: "Open Source Design forum, 2026",
            url: "https://discourse.opensourcedesign.net/t/a-small-tool-for-sketching-uis-wip-concept/3916/27",
          },
        ],
        questions: [
          {
            q: "Are there two apps called OpenPencil?",
            a: "Yes, and they’re unrelated. The editor at openpencil.dev works with Figma files, while the other uses its own format.",
            sources: [
              [
                "A developer on the two OpenPencils",
                "https://samwize.com/2026/12/19/trying-openpencil-as-a-free-design-mcp-tool/",
              ],
            ],
          },
          {
            q: "Do I have to pay for the AI in OpenPencil?",
            a: "Designing is free, and AI can use your service key, a local model or OpenPencil cloud credits. The desktop app can also use a ChatGPT plan or coding assistant.",
            sources: [
              [
                "OpenPencil on AI services",
                "https://openpencil.dev/user-guide/models-and-providers",
              ],
              [
                "OpenPencil compared with Figma",
                "https://openpencil.dev/overview/comparison/figma",
              ],
            ],
          },
        ],
      },
    },
    design: {
      intro:
        "Agent-Native Design is our open-source app for turning an idea into an interactive web page. We’re relying on its documentation here.",
      slides: [
        {
          src: "/store-preview/apps/design.webp",
          width: 1200,
          height: 750,
          alt: "A fitness website in Agent-Native Design, with layers on the left and a button’s settings on the right",
        },
        {
          src: "/store-preview/apps/design-2.webp",
          width: 1200,
          height: 750,
          alt: "The same fitness website in Agent-Native Design’s dark theme",
        },
      ],
      review: {
        intro:
          "**Start here if you need a new page more than you need to reuse old Figma files.** The documentation describes generating several versions from a prompt, then adjusting the layers and settings in the one you like.",
        good: [
          "**Screens are real web pages, according to its documentation**, so buttons and menus can respond and links between screens work when you present.",
          "**You can point at a problem and ask the agent to fix it.** You pin a comment to a button and send it to the agent, which changes that part and replies.",
          "**Developers can start from the page’s HTML.** They can copy it, download it or hand it to their own coding agent with a ready-made prompt.",
        ],
        bad: [
          "**It can’t save a Figma file.** You can export a picture format that Figma opens as editable layers, but there’s no going back and forth with a team on Figma.",
          "**There’s no shared library of buttons and styles.** Copies follow edits to a button inside the app, but that link breaks when you connect your own code.",
          "**Imported designs become web pages.** The guide says some effects change and some shapes become flat pictures, with a report of what changed.",
        ],
        questions: [
          {
            q: "Do I have to use AI in Agent-Native Design?",
            a: "The guide says you can draw frames, shapes and text without a prompt. If you won’t use the agent, FigCraft feels closer to Figma.",
            sources: [["Agent-Native Design’s features", designDocs]],
          },
          {
            q: "Is Agent-Native Design free?",
            a: "Yes, the hosted version of the open-source app includes free AI credits up to a daily limit. You can also use your own AI key instead.",
            sources: [
              [
                "Agent-Native Design’s release notes",
                "https://github.com/BuilderIO/agent-native/blob/main/templates/design/CHANGELOG.md",
              ],
            ],
          },
          {
            q: "Can I bring a Figma design into Agent-Native Design?",
            a: "The guide lists three ways: paste a Figma link, copy and paste a frame, or import the file. It says a very large file won’t import from your computer, so use its link instead.",
            sources: [["Agent-Native Design’s features", designDocs]],
          },
        ],
      },
    },
  },
  compatibility: {
    heading: "Can you send an editable file back to Figma?",
    table: {
      takeaway: "Keep the original file and check the returned copy in Figma.",
      columns: ["Saved back to Figma", "Clickable prototype", "What to expect"],
      rows: [
        {
          app: "FigCraft",
          cells: [
            { status: "partial", text: "Export leaves out patterns" },
            { status: "partial", text: "Playable, simpler" },
            "Its Figma export leaves out pattern fills, comments and developer notes. The exported web page leaves out scrolling and overlays.",
          ],
        },
        {
          app: "OpenPencil",
          cells: [
            { status: "partial", text: "Complex designs can change" },
            { status: "missing", text: "Screens can’t be linked yet" },
            "Save As makes a separate Figma file with no conversion. Colors, text and parts of components can change in complex designs.",
          ],
        },
        {
          app: "Agent-Native Design",
          cells: [
            { status: "missing", text: "No Figma file save" },
            { status: "unknown", text: "Documented, untested" },
            "It exports pictures Figma can open as editable layers, not a Figma file you can send back and forth. Effects are approximated on import.",
          ],
        },
      ],
      caption:
        "These format limits come from each maker’s documentation. Our separate file checks used OpenPencil 0.18.0 on desktop and FigCraft 0.20.0 in a browser, and we haven’t tested imports in Agent-Native Design.",
    },
    body: "",
    evidence: {
      label: "OpenPencil’s note on Figma files",
      href: "https://openpencil.dev/reference/file-format",
    },
  },
  credits: [works.wallet],
};
