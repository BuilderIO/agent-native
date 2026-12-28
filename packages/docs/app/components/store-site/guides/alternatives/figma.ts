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
  keepAppOrder: true,
  lead: "**A design can look wrong in another app and still come back intact in Figma.** What will your teammates see?",
  quickTake:
    "**OpenPencil** for a quick text edit you’ll send back to Figma. **FigCraft** makes more sense for a solo prototype. Keep **Figma** for a team that edits the same file together.",
  overview:
    "FigCraft and OpenPencil let you start with a Figma file. Agent-Native Design starts with a description of the page you want to build.",
  original: {
    intro:
      "You can share a link to the design so **everyone works in the same file**.",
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
          emphasis: "collaborative features have been invaluable",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=44742325",
        },
        {
          kind: "bad",
          text: "Simple tasks now require navigating through multiple menus, and the learning curve for new users is steep…",
          emphasis: "learning curve for new users is steep",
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
        "FigCraft lets you design offline and **link screens into a clickable prototype** without an account.",
      slides: [
        {
          lead: true,
          src: "/store-preview/guides/figcraft/figcraft-developer.webp",
          width: 2880,
          height: 1800,
          alt: "A coffee app screen in FigCraft’s developer view, with the selected button’s size, position, corner radius, color and CSS in the right panel",
        },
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
        clipSlide(figcraftMountainWeather),
      ],
      review: {
        intro:
          "**A solo project can stay on your computer.** For shared components, FigCraft needs a server that the version Get installs can’t reach.",
        good: [
          "**Developers can inspect a button’s size, color and CSS in FigCraft.** You can also link screens into a clickable prototype.",
          "To let an AI assistant **inspect layers locally**, use the MCP server in FigCraft’s separate command-line app.",
          "**Try a new layout without losing the old one.** You can name and keep earlier versions in the same file.",
          "**Change a button’s color in one place.** All four linked copies picked up the new color.",
        ],
        bad: [
          "**A client sees a simpler prototype.** FigCraft 0.21.0’s web export lets you scroll a tall screen, but leaves out overlays and scrolling within part of a screen.",
          "**The version you install here has no AI assistant.** You need FigCraft’s own desktop app for that.",
          "**Your Figma plugins won’t run.** FigCraft has only a small plugin system of its own, so Figma plugins can’t come with you.",
        ],
        quotes: [
          {
            kind: "good",
            text: "Ive been using Figcraft for a couple months now and its largely replaced Figma.",
            emphasis: "largely replaced Figma",
            source: "Bluesky, 2026",
            url: "https://bsky.app/profile/realtechtalk.bsky.social/post/3n54pjqdaz22w",
          },
          {
            kind: "bad",
            text: "…the paste arrives as flattened vector shapes with clip paths. Text, frames, auto layout, styles and components are lost.",
            emphasis: "styles and components are lost",
            source: "GitHub, 2026",
            url: "https://github.com/storytold/figcraft/issues/1917",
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
            a: "You can make patterns, but FigCraft leaves them out of Figma exports.",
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
        "**OpenPencil suits quick changes** to a heading or a button in a local .fig file.",
      slides: [
        {
          lead: true,
          src: "/store-preview/apps/openpencil.webp",
          width: 1600,
          height: 1039,
          alt: "OpenPencil with the album cover selected beside the library and settings screens of the Lumen music player",
        },
        clipSlide(openpencilBadge),
        clipSlide(openpencilCard),
        {
          src: img + "text-openpencil.webp",
          width: 2880,
          height: 1800,
          alt: "Text selected below the heading in the IT-Wallet design in OpenPencil, which warns five font faces are unavailable or substituted",
          caption:
            "Select text to edit it. OpenPencil warns five fonts are missing or replaced here.",
          credit: works.wallet,
        },
        {
          src: img + "component-openpencil.webp",
          width: 2880,
          height: 1800,
          alt: "The IT-Wallet header selected in OpenPencil with Color, Navigation and User Status options and a warning about five missing or substituted fonts",
          caption: "A header component selected, with the same fonts warning.",
          credit: works.wallet,
        },
      ],
      review: {
        intro:
          "**OpenPencil lets you change a heading and save a separate .fig copy.** If a client needs to click through a whole checkout flow, you’ll need another tool.",
        good: [
          "**There’s no conversion step.** Use Save As to make a separate Figma file and leave the original alone.",
          "Use OpenPencil’s desktop app to **share a design with an AI coding assistant** through its local MCP server.",
          "**You choose the AI for jobs like renaming layers or checking contrast.** The desktop app accepts a ChatGPT plan, while most other services need a paid key.",
        ],
        bad: [
          "**Clients can’t click through a flow.** OpenPencil doesn’t link screens into prototypes yet.",
          "**Its preview can be misleading.** A logo disappeared in one design, yet almost every copy looked right when reopened in Figma.",
          "**Pictures and logos can go missing on import.** Imported images can show up as gray boxes, and embedded logos can disappear.",
          "**You can’t create text or color styles or use find and replace.** You can reuse existing styles and create variables for colors and sizes.",
        ],
        quotes: [
          {
            kind: "good",
            text: "I've been using OpenPencil as a drop-in replacement for Figma and it works fine for my needs.",
            emphasis: "it works fine for my needs",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=49926018",
          },
          {
            kind: "bad",
            text: "I tried openpencil, it feels very laggy and overall distracting for the purpose I have in mind.",
            emphasis: "very laggy and overall distracting",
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
        "Agent-Native Design is our open-source app for **turning an idea into an interactive web page**.",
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
          "**Start here if you need a new page more than you need to reuse old Figma files.** You can compare several versions of a page side by side, then adjust the layers in the one you like.",
        good: [
          "**Screens are interactive web pages.** You can try a menu or follow a link to another screen in the prototype.",
          "**You can point at a problem and ask the agent to fix it.** Pin a comment to a button and ask the agent to suggest a change or apply it.",
          "**Developers can start from the page’s HTML.** They can download it or copy a prompt for their coding agent.",
        ],
        bad: [
          "**It can’t save a .fig file.** Use Download for Figma (SVG) to bring individual shapes into Figma as editable layers.",
          "**There’s no shared library of buttons and styles.** Copies follow edits to a button inside the app, but that link breaks when you connect your own code.",
          "**Imported designs become web pages.** When you import a frame by link, the report lists effects that changed and shapes that became pictures.",
        ],
        questions: [
          {
            q: "Do I have to use AI in Agent-Native Design?",
            a: "You can draw frames, add shapes and type text without a prompt. If you won’t use the agent, FigCraft feels closer to Figma.",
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
            a: "Paste a Figma link, copy and paste a frame, or import the file. The guide recommends using a link if the file is too large to import.",
            sources: [["Agent-Native Design’s features", designDocs]],
          },
        ],
      },
    },
  },
  compatibility: {
    heading: "Can you send an editable file back to Figma?",
    table: {
      takeaway:
        "**Pick OpenPencil if a teammate will keep editing in Figma.** The design looked right on return far more often than it did with FigCraft.",
      columns: ["Saved back to Figma", "Clickable prototype", "What to expect"],
      rows: [
        {
          app: "FigCraft",
          cells: [
            { status: "partial", text: "5 of 19 looked right after editing" },
            { status: "partial", text: "Playable, simpler" },
            "The .fig file also **loses comments, measurements and developer notes**. In the separate web export, navigation and Back worked, but overlays and scrolling inside a screen didn’t. A whole tall screen scrolled in 0.21.0 but not in 0.20.0.",
          ],
        },
        {
          app: "OpenPencil",
          cells: [
            { status: "partial", text: "19 of 20 looked right after editing" },
            { status: "missing", text: "Screens can’t be linked yet" },
            "**Colors, text and parts of components** can change in complex designs even when Figma reopens the file.",
          ],
        },
        {
          app: "Agent-Native Design",
          cells: [
            { status: "missing", text: "No Figma file save" },
            {
              status: "missing",
              text: "Links from Figma files don’t play",
              source:
                "https://github.com/BuilderIO/agent-native/blob/main/packages/core/src/ingestion/figma-node-to-html.ts",
            },
            "When you bring the SVG into Figma, **text can change width** because letter spacing is lost. When importing from Figma, Agent-Native Design approximates some effects.",
          ],
        },
      ],
      caption:
        "We didn’t check how imported layouts looked in Agent-Native Design.",
    },
    body: "",
    evidence: {
      label: "OpenPencil’s note on Figma files",
      href: "https://openpencil.dev/reference/file-format",
    },
  },
  credits: [works.wallet],
};
