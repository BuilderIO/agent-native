import {
  clipSlide,
  figcraftRadius,
  openpencilBadge,
  openpencilCard,
} from "../clips";
import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const img = "/store-preview/guides/figma-alternatives/";
const wallet = "https://github.com/italia/design-it-wallet-ux-resources";
const figcraftReadme =
  "https://github.com/storytold/figcraft/blob/f533b99c4247a59361053dc99c989ff48f6e2281/README.md";
const designDocs = "https://www.agent-native.com/docs/template-design-features";

export const figmaAlternatives: AlternativesGuide = {
  slug: "figma",
  lead: "Your team has a button library, a checkout flow and a client who wants to click through it all. How much of that work can you do for free in **FigCraft**, **OpenPencil** or **Agent-Native Design**, the app we make?",
  overview:
    "**FigCraft lets you link screens into a prototype.** OpenPencil edits Figma files directly, but you can’t link screens together. Agent-Native Design builds web pages from a description. Figma has the advantage if your team shares a library across projects.",
  original: {
    intro:
      "Figma lets a team draw, comment and try out a prototype in **one shared file**.",
    slides: [
      {
        src: img + "it-wallet-figma.webp",
        width: 2880,
        height: 1800,
        alt: "A digital wallet web page open in Figma, with pages and layers on the left and page settings on the right",
        credit: {
          text: "IT-Wallet by Designers Italia",
          href: wallet,
          license: "https://creativecommons.org/licenses/by/4.0/",
        },
      },
      {
        src: img + "component-figma.webp",
        width: 2880,
        height: 1800,
        alt: "A Download PDF button selected in Figma, with its component settings on the right",
        credit: {
          text: "IT-Wallet by Designers Italia",
          href: wallet,
          license: "https://creativecommons.org/licenses/by/4.0/",
        },
      },
      {
        src: img + "text-figma.webp",
        width: 2880,
        height: 1800,
        alt: "A page heading selected in Figma, with its text style on the right",
        credit: {
          text: "IT-Wallet by Designers Italia",
          href: wallet,
          license: "https://creativecommons.org/licenses/by/4.0/",
        },
      },
    ],
    review: {
      intro:
        "Figma is one endless page where a whole team can draw at once. Every screen of your app sits side by side, with colored cursors moving between them. **Sending someone your work means sending a link.**",
      good: [
        "**Everyone looks at the same design.** People comment on the exact button they mean, and nobody asks which version is the latest.",
        "**Change a button once and it changes everywhere.** Every copy in the file follows the original, and paid plans can share them across files. That keeps a big product looking consistent.",
        "**Your client can try it on a phone.** Link the screens together and send the prototype. They tap through it with nothing to install.",
      ],
      bad: [
        "**The bill grows with the team.** A Full seat on the Professional plan is $16 a month billed yearly, or $20 monthly. On Organization it’s $55, billed yearly.",
        "**It’s harder to learn than it was.** One regular user says simple tasks now sit behind several menus. If you only need a quick sketch, it can feel like a lot.",
        "**Your files live with Figma.** You can save a copy, one file at a time, but comments and older versions stay behind. If it’s someone else’s file, they can block copying.",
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
          a: "No. People who only look and comment are free. You pay for the people who design, and for developers who need the full handoff tools.",
          sources: [["Figma’s prices", "https://www.figma.com/pricing/"]],
        },
        {
          q: "Can I use Figma without the internet?",
          a: "No, not for a whole day’s work. You can keep editing a file that’s already open, and it catches up when you reconnect. Figma says it has no plans for a full offline mode.",
          sources: [
            [
              "Figma on working offline",
              "https://help.figma.com/hc/en-us/articles/360040328553-What-can-I-do-offline-in-Figma",
            ],
          ],
        },
        {
          q: "Is Figma’s free plan enough for one person?",
          a: "Yes, for learning and small jobs. You get as many drafts as you like. A shared team folder stops at three design files.",
          sources: [["Figma’s prices", "https://www.figma.com/pricing/"]],
        },
      ],
    },
  },
  apps: {
    figcraft: {
      intro:
        "FigCraft is a free design app that covers **drawing, prototypes and developer handoff offline**, with no account.",
      slides: [
        clipSlide({
          src: img + "figcraft-sun-clip.mp4?v=ff2540fac7",
          poster: img + "figcraft-sun-clip.webp?v=1c34cedf1e",
          width: 1280,
          height: 800,
          alt: "FigCraft with a flat poster called First light, a yellow sun behind purple hills. The pointer drags the sun up into the sky and then back down behind the hills.",
          caption:
            "This is our own build with mods in it, not an untouched download.",
        }),
        clipSlide(figcraftRadius),
        {
          src: img + "mountain-weather-figcraft.webp?v=1dd550fc2a",
          width: 2880,
          height: 1800,
          alt: "FigCraft with a poster, a programme cover and a ticket side by side, all showing Hokusai’s print of Mount Fuji. The poster is selected, with pages and layers on the left and its size and colors on the right.",
          credit: {
            text: "Designs made by us for an invented museum. Art: Katsushika Hokusai, Rain Below the Mountain, early 1830s, The Cleveland Museum of Art, Bequest of James Parmelee, 1940.1002, CC0.",
            license: "https://creativecommons.org/publicdomain/zero/1.0/",
          },
        },
        {
          src: img + "figcraft-dev.webp",
          width: 1440,
          height: 900,
          alt: "FigCraft 0.20.0 in developer view with a Trail Pass Card component, a 28 px spacing guide on the canvas, and Layout sizes, Fills and CSS code in the right panel",
        },
      ],
      review: {
        intro:
          "One reviewer found familiar tools where Figma puts them. **You can start drawing without an account** and keep your designs on your computer.",
        good: [
          "**You can go from sketch to handoff in one free app.** FigCraft’s documentation describes linking screens into a prototype and giving developers the sizes, colors and code.",
          "**Try a new layout without losing the old one.** FigCraft’s documentation says you can name and keep earlier versions in the same file.",
          "**Reuse the same button across screens.** Change the main button and its copies follow.",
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
            a: "Keep private work offline. FigCraft’s Share panel suggests a public server, and its documentation says files can stay there after sharing stops. The Agent-Native version blocks connections to that server.",
            sources: [["FigCraft’s project page", figcraftReadme]],
          },
          {
            q: "Does FigCraft support pattern fills?",
            a: "Partly. You can make them in FigCraft. Its own notes say a pattern is left out when you save a Figma file.",
            sources: [
              [
                "What FigCraft keeps in a Figma file",
                "https://github.com/storytold/figcraft/blob/f533b99c4247a59361053dc99c989ff48f6e2281/docs/file-format-parity.md",
              ],
            ],
          },
          {
            q: "Does the Agent-Native version of FigCraft do everything the full app does?",
            a: "No. Get installs the web edition. It shows sharing and library controls, but the Agent-Native version blocks connections to outside servers. Only the desktop app has the Agent tab.",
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
        "OpenPencil is a free design app that **works in Figma’s own file format**, so there’s nothing to convert.",
      slides: [
        {
          src: img + "mountain-weather-openpencil.webp?v=695a910b36",
          width: 2880,
          height: 1800,
          alt: "OpenPencil with three designs side by side on the canvas: an exhibition programme, a poster and a ticket, all showing Hokusai's print of Mount Fuji. Pages and layers are on the left, design settings on the right.",
          caption:
            "This is our own build with our mods in it, not an untouched download. One mod shows: the “PNG 1x · 2x · 3x + SVG” export button.",
          credit: {
            text: "Designs made by us for an invented museum. Art: Katsushika Hokusai, Rain Below the Mountain, early 1830s, The Cleveland Museum of Art, Bequest of James Parmelee, 1940.1002, CC0.",
            license: "https://creativecommons.org/publicdomain/zero/1.0/",
          },
        },
        clipSlide(openpencilCard),
        clipSlide(openpencilBadge),
      ],
      review: {
        intro:
          "**OpenPencil suits small edits to a Figma design.** You can change a heading and save a separate copy in the same format. If a client needs to click through a whole checkout flow, you’ll need another tool.",
        good: [
          "**There’s no conversion step.** Use Save As to make a separate Figma file and leave the original alone.",
          "**You choose the AI.** Its makers say you can ask it to rename layers or check contrast. The desktop app can use your ChatGPT plan, and most other services need a key that you pay for as you go.",
          "**Someone can join without signing up.** Send a link and you both edit the file, according to its makers. Anyone with the link can edit, and it only opens while someone who has the file is online. The Agent-Native version leaves this out.",
        ],
        bad: [
          "**Clients can’t click through a flow.** Screens can’t be linked into a prototype yet. If you present flows, that decides it.",
          "**Check complex designs before handing them back.** OpenPencil’s guide says colors, text and parts of components can change.",
          "**You can’t make a new text or color style.** You can use the ones already in a file, and you can still make variables for colors and sizes. There’s no find and replace either. Building a design system here would be slow going.",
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
            a: "Yes, and they aren’t related. This one is at openpencil.dev and works with Figma files. The other uses its own file format, so check the address before you download.",
            sources: [
              [
                "A developer on the two OpenPencils",
                "https://samwize.com/2026/12/19/trying-openpencil-as-a-free-design-mcp-tool/",
              ],
            ],
          },
          {
            q: "Do I have to pay for the AI in OpenPencil?",
            a: "It depends what you already have. The app is free, and you can connect a key from an AI service or a model on your computer. The desktop app can also use your ChatGPT plan or a coding assistant. OpenPencil’s cloud plans include credits. You can ignore the chat and just design.",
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
        "Agent-Native Design is our own free, open-source design app. **Its documentation says you describe a screen and an AI agent builds it as a working web page.** We haven’t tested the app for this guide.",
      slides: [
        {
          src: "/store-preview/apps/design.webp",
          width: 1200,
          height: 750,
          alt: "A fitness website in Agent-Native Design, with layers on the left and a button’s settings on the right",
          caption: "This is our own product picture.",
        },
        {
          src: "/store-preview/apps/design-2.webp",
          width: 1200,
          height: 750,
          alt: "The same fitness website in Agent-Native Design’s dark theme",
          caption: "This is our own product picture.",
        },
      ],
      review: {
        intro:
          "Agent-Native Design, which we make, is for starting a web page or app from a description. Its documentation says an agent can turn your description into several designs, and you pick one and adjust its layers and settings. In our product pictures, those sit where Figma puts them. **It suits a new web page or app idea better than a drawer full of old Figma files.**",
        good: [
          "**What you design already works.** Each screen is a real web page, so buttons and menus can respond, and the links between screens work when you present.",
          "**You can point at a problem and have it fixed.** Pin a comment to a button and send it to the agent, which changes that part and replies.",
          "**Developers start from real code.** They can copy the page’s HTML, download it or hand it to their own coding agent with a ready-made prompt.",
        ],
        bad: [
          "**It can’t save a Figma file.** You can export a picture format that Figma opens as editable layers, but there’s no going back and forth with a team on Figma.",
          "**There’s no shared library of buttons and styles.** Change a button and its copies follow only when you keep the design inside the app. That link doesn’t work when the design connects to your own code.",
          "**Imported Figma designs are translated, not opened.** Figma files become web pages, so some effects are approximated and some shapes turn into flat pictures. You get a report of what changed.",
        ],
        questions: [
          {
            q: "Do I have to use AI in Agent-Native Design?",
            a: "No. You can skip the prompt, start with a blank page and draw frames, shapes and text yourself. The agent is what makes it different, though. If you’d never use it, FigCraft is closer to what you know.",
            sources: [["Agent-Native Design’s features", designDocs]],
          },
          {
            q: "Is Agent-Native Design free?",
            a: "Yes, to start. The app is open source, and our hosted version comes with free AI credits up to a daily limit. You can use your own AI key instead.",
            sources: [
              [
                "Agent-Native Design’s release notes",
                "https://github.com/BuilderIO/agent-native/blob/main/templates/design/CHANGELOG.md",
              ],
            ],
          },
          {
            q: "Can I bring a Figma design into Agent-Native Design?",
            a: "Yes, in three ways: paste a Figma link, copy and paste a frame, or import the file. A very large file won’t import from your computer, so use its link instead.",
            sources: [["Agent-Native Design’s features", designDocs]],
          },
        ],
      },
    },
  },
  compatibility: {
    heading: "Can you send the design back to someone on Figma?",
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
            { status: "verified", text: "Working web pages" },
            "It exports pictures Figma can open as editable layers, not a Figma file you can send back and forth. Effects are approximated on import.",
          ],
        },
      ],
      caption:
        "Outcomes follow each maker's documentation. We haven’t tested Figma imports in Agent-Native Design.",
    },
    body: "",
    evidence: {
      label: "OpenPencil’s note on Figma files",
      href: "https://openpencil.dev/reference/file-format",
    },
  },
  credits: [
    {
      text: "IT-Wallet by Designers Italia",
      href: wallet,
      license: "https://creativecommons.org/licenses/by/4.0/",
    },
    {
      text: "Design pictures: This is our own product picture.",
    },
    {
      text: "FigCraft sun clip: This is our own build with mods in it, not an untouched download. We drew the pointer in; it follows the real mouse.",
    },
    {
      text: "OpenPencil Mountain Weather picture: This is our own build with our mods in it, not an untouched download. One mod shows: the “PNG 1x · 2x · 3x + SVG” export button.",
    },
    {
      text: "FigCraft Mountain Weather picture: This is our own build with mods in it, not an untouched download.",
    },
    {
      text: "FigCraft developer-view picture: FigCraft 0.20.0, developer view with spacing guides and CSS code on our own card design.",
    },
  ],
};
