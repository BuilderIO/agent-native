import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const img = "/store-preview/guides/figma-alternatives/";
const fc =
  "https://github.com/storytold/figcraft/blob/f533b99c4247a59361053dc99c989ff48f6e2281/";
const food = {
  text: "Social Food App by Daniyal Ahmadi for Tuts+",
  href: "https://github.com/tutsplus/free-ui-kit-social-food-app",
};
const wallet = {
  text: "IT-Wallet by Designers Italia",
  href: "https://github.com/italia/design-it-wallet-ux-resources",
};
const patterns =
  "https://bsky.app/profile/procodesoftware.bsky.social/post/3n2zle5e6ec23";

export const figcraft: AppGuide = {
  id: "figcraft",
  name: "FigCraft",
  path: "/apps/reviews/figcraft/",
  title: "FigCraft review 2027: Can it replace Figma?",
  description:
    "FigCraft suits someone designing a new project alone. Stay with Figma if your team shares a library or expects Figma files back.",
  intro:
    "Draw a screen, link it to the next one, hand it to a developer. In FigCraft your hands already know what to do, and there’s nothing to pay. So what happens when the rest of your team is still on Figma?",
  verdict: {
    intro:
      "FigCraft is a free design app for Mac, Windows and Linux. It feels a lot like Figma, but it runs on your own computer and works offline. **It’s a great fit for a new project that you’ll design by yourself.** Think harder if your team shares a library, or if someone expects a Figma file at the end.",
    good: [
      "**You can show how an app will work, not just how it looks.** In the web version, we linked two screens of a food app, pressed play and clicked from a recipe to its comments. Select a layer and a developer gets its size, font and color, with code to copy.",
      "**Most Figma files should open.** With FigCraft’s command-line tool, 20 of the 21 public designs we tried did, and 15 looked right. The others had small faults, such as a button label on two lines or a headline that came out too heavy. Install a design’s fonts first, or FigCraft swaps in others.",
      "**There’s very little to relearn.** The auto layout settings for direction, size, gap and padding sit where Figma puts them. You don’t have to make an account to start.",
    ],
    bad: [
      "**The trip back to Figma is rough.** We saved those 20 designs as Figma files with the command-line tool, and 14 of them lost layers. The one we opened in Figma had no header, no text and only one button on its first screen. FigCraft’s own format, .figcraft, holds on to far more, so work in that.",
      "**Sharing takes more care than in Figma.** There are no team accounts, and sharing online puts your file on the project’s public server unless you set up your own. A prototype you export for a client leaves out scrolling and overlays. The edition in our Store has no live sessions at all.",
      "**It’s an alpha, with the gaps you’d expect.** The makers say it’s about halfway to replacing paid tools for real work. The one design that wouldn’t open in the command-line tool was an 86 MB kit, and Figma’s plugins don’t run. Some people have reported lag or jumpy zooming, and the makers have released a speed-up since the lag report.",
    ],
  },
  edition:
    "Tested December 2026 · FigCraft 0.21.0, command-line tool and web version · Alpha",
  choice: "A free, open-source design app for Mac, Windows and Linux",
  reason:
    "FigCraft covers the whole job in one free app. You can draw a screen, turn it into a clickable prototype and give a developer the measurements and code, all offline.",
  window: {
    src: img + "social-food-app-figcraft.webp",
    width: 1920,
    height: 1200,
    alt: "Three food app screens open in FigCraft, with layers on the left and styles on the right",
  },
  slides: [
    {
      src: img + "developer-view-figcraft.webp",
      width: 1920,
      height: 1200,
      alt: "A heading selected in FigCraft’s developer view, with its size, font, color and CSS",
      caption:
        "The developer view in FigCraft’s web version lists a layer’s size, font and color, with code to copy. The pink bands are the design’s own column guides.",
      credit: {
        ...wallet,
        license: "https://creativecommons.org/licenses/by/4.0/",
      },
    },
    {
      src: img + "flickclean-figcraft.webp",
      width: 1920,
      height: 1200,
      alt: "Ten app store panels for a photo cleaner open in FigCraft",
      caption:
        "A set of photo-heavy app store graphics, side by side in FigCraft’s web version.",
      credit: {
        text: "FlickClean by Olivier Lüthy",
        href: "https://github.com/olivierluethy/FlickClean-Docu",
        license: "https://spdx.org/licenses/MIT.html",
      },
    },
  ],
  originalLead: img + "text-figma.webp",
  headline: "How does FigCraft feel next to Figma?",
  body: "Familiar, with less polish. Pages and layers are on the left, settings are on the right and the tools sit along the bottom, so **you won’t need to relearn how to design.** What you notice is what isn’t there: no team space to land in, no Figma plugins to reach for. It’s just your files on your computer.",
  result:
    "Most Figma files should open and look right. With FigCraft’s command-line tool, 20 of 21 public designs opened, and 15 of those looked as they should.",
  snag: "A Figma file saved from FigCraft can lose much of the design, and very large kits may not open.",
  comparison: "Features",
  tradeoff:
    "FigCraft covers drawing, components, prototypes and version history. Shared libraries and live sessions are still early, and **Figma’s plugins don’t run in it.** Our Store edition leaves out live sessions, shared libraries and the AI Agent tab, so get the desktop app if you need them.",
  notes: {
    prototypes:
      "We linked two screens and played them in FigCraft’s web version. A prototype exported as one file leaves out scrolling and overlays.",
    plugins:
      "Figma’s plugins don’t run in FigCraft, which has a small plugin system of its own.",
    libraries:
      "FigCraft shares a library through a server, without team accounts. The Store edition leaves this out.",
    "live-editing":
      "FigCraft calls its live sessions a preview. People join with a code and no account. We haven’t tried one, and the Store edition leaves them out.",
    "version-history": "FigCraft keeps named versions inside its own files.",
    handoff:
      "FigCraft has measurements, notes and code, but not every Dev Mode tool. Figma’s full Dev Mode needs a Dev or Full seat.",
    ai: "Figma’s AI has a credit limit. FigCraft’s desktop app has an Agent tab, where you connect your own AI account. The browser version and Store edition don’t have it, and we haven’t tried it.",
    "own-ai":
      "Figma lets you choose from its own list of models. FigCraft works with an AI account you already pay for.",
    "own-files":
      "Figma keeps your files on its servers, and you can save copies. FigCraft keeps ordinary files on your computer.",
    "open-figma":
      "Very large kits may not open in FigCraft, and it replaces a font you don’t have.",
    "save-figma":
      "In our command-line tests, Figma files saved by FigCraft often lost layers, including text and components. Comments and developer notes are left out too.",
    components:
      "Change the main button and every copy follows, in Figma and in FigCraft.",
    "auto-layout": "Both can resize and space a design as its contents change.",
    comments:
      "Both let you pin a comment to the spot you mean. We left one in FigCraft’s web version.",
    "shape-tools": "Both draw rectangles, ellipses, lines and custom shapes.",
  },
  compatibility: {
    heading: "Can you send your work back to Figma?",
    body: "Not reliably, so **keep your original file and work in FigCraft’s own format, .figcraft**, which holds on to far more. If you do send a Figma file, open it in Figma first and check the text and the buttons. In the copy we made with FigCraft’s command-line tool, most of both were gone.\n\nFigCraft’s own notes say some things never make the trip: comments, notes for developers, measurements and pattern fills. If a teammate needs those, give them the .figcraft file. It opens in the free app.",
    evidence: {
      label: "What FigCraft keeps in a Figma file",
      href: fc + "docs/file-format-parity.md",
    },
  },
  takeaway:
    "**Switch to FigCraft if you design on your own and you’re starting something new.** A portfolio, a side project or an app idea is a great place to begin.\n\n**Stay with Figma if you rely on plugins, your team shares a library, or a client expects a Figma file at the end.** You’d have to check every file before it goes out.",
  feedback:
    "People like that FigCraft feels familiar and costs nothing. The complaints are about missing pieces after an import, such as pattern fills, and lag.",
  method: [
    [
      "We tried FigCraft 0.21.0 in two ways. The windows, the prototype and the comment come from its web version. We tried opening 21 public Figma files with its command-line tool, saved copies of the 20 that opened and exported the pictures we compared. We haven’t repeated those checks in the desktop app.",
    ],
    [
      "In each of those 20 we changed one line of text, saved a new Figma file and opened that copy in FigCraft again. In 14 of the copies, layers were missing. The largest file, a health site, had close to 200,000 layers. We opened one copy in Figma itself and compared two screens.",
    ],
    [
      "The Agent tab, live sessions, shared libraries, plugins and version history come from ",
      { text: "FigCraft’s documentation", href: fc + "README.md" },
      ". We haven’t tried them.",
    ],
    [
      "Development is the share of full calendar months with a public release since the first one, counting at most the last 12. FigCraft first came out in October 2026, so its grade rests on one full month.",
    ],
  ],
  original: "figma",
  studies: {
    "back-to-figma": {
      heading: "What does a FigCraft file look like in Figma?",
      body: "This is the same page before and after, saved with FigCraft’s command-line tool. **The copy lost its header, its text and most of its buttons**, and its components became plain frames. Other files may do better or worse.",
      images: [
        {
          label: "Original in Figma",
          src: img + "it-wallet-figma.webp",
          width: 2880,
          height: 1800,
          alt: "The original wallet page in Figma, with a blue header, a heading and three buttons",
        },
        {
          label: "FigCraft’s copy in Figma",
          src: img + "returned-copy-figcraft.webp",
          width: 2880,
          height: 1800,
          alt: "FigCraft’s saved copy open in Figma, nearly empty except for one blue button without a label",
        },
      ],
    },
    "auto-layout": {
      heading: "Will you need to learn new controls?",
      body: "No. Direction, size, gap and padding sit where Figma puts them. **If you know Figma’s auto layout, you know FigCraft’s**, shown here in its web version.",
      images: [
        {
          label: "Figma",
          src: img + "closeup-auto-layout-figma.webp",
          width: 480,
          height: 604,
          alt: "Figma’s auto layout panel with flow, dimensions, alignment, gap and padding",
        },
        {
          label: "FigCraft",
          src: img + "closeup-auto-layout-figcraft.webp",
          width: 476,
          height: 572,
          alt: "FigCraft’s auto layout panel with direction, size, gap and padding",
        },
      ],
    },
  },
  stories: [
    {
      kind: "images",
      id: "older-files",
      heading: "Can you bring in your Figma files?",
      body: "Usually, including old ones. **This food app from 2022 opened with every photo and color in place**, both in FigCraft’s web version and in the command-line tool that exported this picture. If you use pattern fills, check those. One designer’s file came in with a message that patterns weren’t supported. You can now make patterns in FigCraft, but its notes say they’re left out when you save a Figma file.",
      images: [
        {
          label: "FigCraft",
          src: img + "food-app-figcraft.webp",
          width: 1652,
          height: 849,
          alt: "Four food app screens exported from FigCraft with photos of pancakes, salads and soups",
        },
      ],
      credit: [
        {
          ...food,
          text: "Social Food App by Daniyal Ahmadi for Tuts+, with photos from Unsplash",
        },
      ],
    },
    {
      kind: "images",
      id: "prototype",
      heading: "Can you make a clickable prototype?",
      body: "Yes. Drag from one screen to the next, choose what a click does and press play. We did it in FigCraft’s web version, and **it works well for showing a flow on your own computer.** To send it to a client, export it as one web page file. It opens offline, without FigCraft or an account. FigCraft’s documentation says screens change instantly there, and scrolling and overlays are left out. Figma gives you a link that stays up to date.",
      images: [
        {
          label: "Link the screens",
          src: img + "prototype-link-figcraft.webp",
          width: 1920,
          height: 1200,
          alt: "An arrow joining a recipe screen to a comments screen in FigCraft",
        },
        {
          label: "Press play",
          src: img + "prototype-play-figcraft.webp",
          width: 1920,
          height: 1200,
          alt: "The recipe screen playing in FigCraft",
        },
        {
          label: "Click through",
          src: img + "prototype-after-click-figcraft.webp",
          width: 1920,
          height: 1200,
          alt: "The comments screen after a click in FigCraft",
        },
      ],
      credit: [food],
    },
    {
      kind: "images",
      id: "handoff",
      heading: "Can a developer get what they need?",
      body: "Yes, for most questions. Select a layer in FigCraft and you see its size, font and color, with notes and code to copy, all for free. We used its web version. **Figma’s free viewers can also check sizes and copy code**, and its full Dev Mode needs a paid seat.",
      images: [
        {
          label: "Figma",
          src: img + "closeup-code-figma.webp",
          width: 640,
          height: 736,
          alt: "Figma’s Dev Mode panel with a heading’s style and CSS",
        },
        {
          label: "FigCraft",
          src: img + "closeup-code-figcraft.webp",
          width: 476,
          height: 506,
          alt: "FigCraft’s developer panel for the same heading, with its size, font and color",
        },
      ],
      credit: [wallet],
    },
    {
      kind: "images",
      id: "teamwork",
      heading: "Can a team work on the same file?",
      body: "Not as easily as in Figma. You can leave comments, as we did in FigCraft’s web version, and its documentation says people can join a live session with a code. We haven’t started one. There are no team accounts, and **online sharing puts your file on the project’s public server.** The people who run that server could read it, so don’t share confidential work that way. The file stays there after you stop sharing. To delete it, choose Share, Advanced, then Remove from server. Otherwise it goes once nobody has opened it for 14 days.",
      images: [
        {
          label: "Leave a comment",
          src: img + "comment-figcraft.webp",
          width: 1920,
          height: 1200,
          alt: "A comment pinned to a recipe screen in FigCraft",
        },
        {
          label: "Share a file",
          src: img + "share-figcraft.webp",
          width: 1920,
          height: 1200,
          alt: "FigCraft’s Share window, with a Start sharing button, an expiry for links and a box for entering someone else’s code",
        },
      ],
      credit: [food],
    },
  ],
  questions: [
    [
      "Is FigCraft really free?",
      "**Yes.** It’s open source, with no seats to pay for and no account.",
      "FigCraft’s project page",
      fc + "README.md",
    ],
    [
      "Does FigCraft work offline?",
      "**Yes.** It runs on your computer and keeps ordinary files there. You can design offline. Sharing online and using an online AI service send information to a server.",
      "FigCraft’s project page",
      fc + "README.md",
    ],
    [
      "Does FigCraft have AI built in?",
      "**Yes, in the desktop app.** Its Agent tab edits the open design, and you connect your own AI account or a model on your computer. The browser version and our Store edition don’t have it. We haven’t tried it.",
      "FigCraft’s notes on the Agent tab",
      fc + "docs/harness.md",
    ],
    [
      "What can I export from FigCraft?",
      "**PNG, JPG, WebP, SVG and PDF**, according to its documentation. Text stays selectable in a PDF. In an SVG you can keep text as text or turn it into shapes, which helps when the other person doesn’t have your font.",
      "FigCraft’s file formats",
      fc + "docs/file-format-parity.md",
    ],
    [
      "Can I use FigCraft for paid work?",
      "**Yes.** Its open-source license allows commercial use. It’s still an alpha, so keep backups of anything a client is waiting for.",
      "FigCraft’s license",
      fc + "README.md",
    ],
    [
      "Does FigCraft support pattern fills?",
      "**Partly.** You can make them, but they’re left out when you save a Figma file. One designer’s imported file also came in with a message that patterns weren’t supported.",
      "The designer’s post",
      patterns,
    ],
    [
      "Does the FigCraft in your Store do everything the full app does?",
      "**No.** The Store edition leaves out live sessions, shared libraries and the AI Agent tab. Get the desktop app if you want to work with other people or have AI built in.",
      "What the Store editions leave out",
      "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/figcraft/editing/README.md#store-editions",
    ],
  ],
};
