import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const img = "/store-preview/guides/figma-alternatives/";
const wallet = "https://github.com/italia/design-it-wallet-ux-resources";
const flick = "https://github.com/olivierluethy/FlickClean-Docu";
const food = "https://github.com/tutsplus/free-ui-kit-social-food-app";
const figcraftReadme =
  "https://github.com/storytold/figcraft/blob/f533b99c4247a59361053dc99c989ff48f6e2281/README.md";
const designDocs = "https://www.agent-native.com/docs/template-design-features";

export const figmaAlternatives: AlternativesGuide = {
  slug: "figma",
  lead: "Years of work can sit in one Figma account: the button library, the checkout flow, the screens a client signed off last spring. FigCraft and OpenPencil open Figma files for free, and Agent-Native Design turns them into web pages. Could you move that work across and carry on, and would the people you share it with notice?",
  overview:
    "Figma, FigCraft and OpenPencil put layers on the left and settings on the right. FigCraft keeps files on your computer, and OpenPencil can save a design in Figma’s own format. **In Agent-Native Design, which we make, our documentation shows how to describe a screen and have an AI agent build it as a web page.**",
  original: {
    intro:
      "Figma is the design app most teams already use, built around **one live file that everyone can open at once**.",
    slides: [
      {
        src: img + "it-wallet-figma.webp",
        width: 2880,
        height: 1800,
        alt: "A digital wallet web page open in Figma, with pages and layers on the left and page settings on the right",
        caption:
          "Figma keeps pages and layers on the left and settings on the right.",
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
        caption:
          "Select a copy of a button in Figma and its options appear in the panel.",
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
        caption:
          "Text styles in Figma keep headings the same across a whole product.",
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
        "**Change a button once and it changes everywhere.** Every copy in the file follows the original, and paid plans can share them across files. That’s what keeps a big product looking like one product.",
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
        {
          kind: "bad",
          text: "Nearly everything Figma announces is AI-powered now. It was bad enough when companies like Adobe moved to subscription billing, but now we're stacking per-prompt token costs on top of subscriptions.",
          source: "Bluesky, 2026",
          url: "https://bsky.app/profile/aaron.mn/post/3mp2gjaurrs27",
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
          a: "Yes, for learning and small jobs. You get as many drafts as you like. A shared team folder stops at three design files, and that’s usually when people start paying.",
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
        {
          src: img + "social-food-app-figcraft.webp",
          width: 1920,
          height: 1200,
          alt: "Three food app screens open in FigCraft, with layers on the left and styles on the right",
          caption:
            "A food app in FigCraft’s web version, with layers on the left and styles on the right.",
          credit: {
            text: "Social Food App by Daniyal Ahmadi for Tuts+",
            href: food,
            license: "https://spdx.org/licenses/BSD-2-Clause.html",
          },
        },
        {
          src: img + "prototype-link-figcraft.webp",
          width: 1920,
          height: 1200,
          alt: "An arrow joining a recipe screen to a comments screen in FigCraft, with the interaction settings open",
          caption:
            "In FigCraft’s web version, drag from one screen to the next and choose what a click does.",
          credit: {
            text: "Social Food App by Daniyal Ahmadi for Tuts+",
            href: food,
            license: "https://spdx.org/licenses/BSD-2-Clause.html",
          },
        },
        {
          src: img + "prototype-play-figcraft.webp",
          width: 1920,
          height: 1200,
          alt: "A recipe screen playing as a prototype in FigCraft",
          caption:
            "Press play and FigCraft’s web version shows the screens the way a client would see them.",
          credit: {
            text: "Social Food App by Daniyal Ahmadi for Tuts+",
            href: food,
            license: "https://spdx.org/licenses/BSD-2-Clause.html",
          },
        },
        {
          src: img + "developer-view-figcraft.webp",
          width: 1920,
          height: 1200,
          alt: "A heading selected in FigCraft’s developer view, with its size, font, color and CSS",
          caption:
            "The developer view in FigCraft’s web version gives measurements, fonts, colors and code. The pink bands are the design’s own column guides.",
          credit: {
            text: "IT-Wallet by Designers Italia",
            href: wallet,
            license: "https://creativecommons.org/licenses/by/4.0/",
          },
        },
        {
          src: img + "flickclean-figcraft.webp",
          width: 1920,
          height: 1200,
          alt: "Ten app store panels for a photo cleaner open in FigCraft",
          caption:
            "FigCraft’s web version with a set of app store graphics full of photos.",
          credit: {
            text: "FlickClean by Olivier Lüthy",
            href: flick,
            license: "https://spdx.org/licenses/MIT.html",
          },
        },
      ],
      review: {
        intro:
          "FigCraft puts everything where Figma does, so your hands work before you’ve read a thing. The big difference is that it’s an app with files on your own computer. **There’s no account, no cloud and nobody else’s cursor, unless you invite them.**",
        good: [
          "**You can go from sketch to handoff in one free app.** Draw the screens, link them into a prototype and show a developer the sizes, colors and code.",
          "**Old Figma files come in well.** A food app from 2022 opened in FigCraft’s web version with every photo and color in place. OpenPencil’s web version showed blanks where the photos should be.",
          "**It tells you what it couldn’t bring in.** You get a list after an import. It may not catch everything, so compare a page or two with the original.",
        ],
        bad: [
          "**Saving back to Figma’s format can wreck a design.** A copy we saved from FigCraft arrived in Figma without its header, its text and most of its buttons. Save in FigCraft’s own format and keep the original.",
          "**It’s about halfway there.** That’s the makers’ own estimate. An 86 MB kit wouldn’t open for us, and one Mac user called the lag in an October version a major problem. The makers have released a speed-up since.",
          "**Your Figma plugins won’t run.** If your week depends on two or three of them, check what you’d do without them before you move.",
        ],
        quotes: [
          {
            kind: "good",
            text: "Most of my time so far spent in this tool was reaching for my regular tools and finding them where Figma keeps them.",
            source: "XDA Developers, 2026",
            url: "https://www.xda-developers.com/ditched-figma-for-free-open-source-clone/",
          },
          {
            kind: "good",
            text: "Ive been using Figcraft for a couple months now and its largely replaced Figma.",
            source: "Bluesky, 2026",
            url: "https://bsky.app/profile/realtechtalk.bsky.social/post/3n54pjqdaz22w",
          },
          {
            kind: "bad",
            text: "…it says it doesn't support patterns, which I am making HEAVY use of in my design…",
            source: "Bluesky, 2026",
            url: "https://bsky.app/profile/procodesoftware.bsky.social/post/3n2zle5e6ec23",
          },
        ],
        questions: [
          {
            q: "Is it safe to share a private design from FigCraft?",
            a: "No, not online. Sharing puts the file on the project’s public server. It isn’t end-to-end encrypted, and it can stay there after you stop. Remove it when you’re done. For private work, share over your own network or run your own server. You can work offline without sharing anything. If you connect an online AI service, the assistant sends it details of your design.",
            sources: [["FigCraft’s project page", figcraftReadme]],
          },
          {
            q: "Does FigCraft support pattern fills?",
            a: "Partly. You can make them in FigCraft, but one designer’s Figma file came in with a message that patterns weren’t supported. FigCraft’s own notes say a pattern is left out when you save a Figma file.",
            sources: [
              [
                "What FigCraft keeps in a Figma file",
                "https://github.com/storytold/figcraft/blob/f533b99c4247a59361053dc99c989ff48f6e2281/docs/file-format-parity.md",
              ],
              [
                "The designer’s post",
                "https://bsky.app/profile/procodesoftware.bsky.social/post/3n2zle5e6ec23",
              ],
            ],
          },
          {
            q: "Does the FigCraft in your Store do everything the full app does?",
            a: "No. The Store edition leaves out live sessions and shared libraries. Get the full app if you need to work with other people.",
            sources: [
              [
                "What the Store editions leave out",
                "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/figcraft/editing/README.md#store-editions",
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
          src: img + "flickclean-openpencil.webp",
          width: 2880,
          height: 1800,
          alt: "Ten app store panels for a photo cleaner open in OpenPencil, with pages and layers on the left",
          caption:
            "App store panels for a photo cleaner in OpenPencil’s Mac app, with pages and layers on the left.",
          credit: {
            text: "FlickClean by Olivier Lüthy",
            href: flick,
            license: "https://spdx.org/licenses/MIT.html",
          },
        },
        {
          src: img + "component-openpencil.webp",
          width: 2880,
          height: 1800,
          alt: "A digital wallet web page open in OpenPencil, with its header selected and the header’s options on the right",
          caption:
            "The wallet design in OpenPencil’s Mac app, with its header selected. The pink bands are the design’s own column guides.",
          credit: {
            text: "IT-Wallet by Designers Italia",
            href: wallet,
            license: "https://creativecommons.org/licenses/by/4.0/",
          },
        },
      ],
      review: {
        intro:
          "OpenPencil is a lighter, quieter take on Figma, with layers on one side, settings on the other and an AI chat beside the canvas. You open a Figma file, change it and save it, and it’s still a Figma file. **It suits fixing and reviewing better than starting something big.**",
        good: [
          "**Your file can go home to Figma.** A copy we saved from OpenPencil looked right in Figma on the two screens we compared, with its text and components in place. Complex files can still change, so check first.",
          "**You choose the AI.** Its makers say you can ask it to rename layers or check contrast. The desktop app can use your ChatGPT plan, and most other services need a key that you pay for as you go. Figma’s built-in AI only offers its own list.",
          "**Someone can join without signing up.** Send a link and you both edit the file, according to its makers. Anyone with the link can edit, and it only opens while someone who has the file is online. The edition in our Store leaves this out.",
        ],
        bad: [
          "**You can’t show a client how it works.** Screens can’t be linked into a prototype yet. If you present flows, that decides it.",
          "**Figma files from 2022 or earlier can show blank photos.** Some older files also had missing icons or the wrong button colors. In the web version, a food app showed blank spaces, though its photos were still in the file. Two big kits gave us trouble. A government design system wouldn’t open, and an 86 MB kit opened only after we gave it more memory. Try a few of your oldest files before you commit.",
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
            kind: "good",
            text: "Here, I brought over an old practice design from Figma, and it kept everything intact down to the pixel.",
            source: "XDA Developers, 2026",
            url: "https://www.xda-developers.com/ditched-figma-for-open-source-tool-ai-does-what-figma-cant/",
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
            q: "Can I get rid of the stripes in my OpenPencil export?",
            a: "Yes. They’re the layout columns, which Figma leaves out of a saved picture. Switch off the layout guide on each frame, then export again. We tested 0.18.0. OpenPencil’s makers say the 0.19.0 beta fixes this, which we haven’t checked.",
            sources: [
              [
                "The report about stripes",
                "https://github.com/open-pencil/open-pencil/issues/2855",
              ],
              [
                "What’s new in the OpenPencil 0.19.0 beta",
                "https://github.com/open-pencil/open-pencil/releases/tag/v0.19.0-beta.1",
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
          caption:
            "Agent-Native Design in our own product picture, with layers on the left and settings on the right.",
        },
        {
          src: "/store-preview/apps/design-2.webp",
          width: 1200,
          height: 750,
          alt: "The same fitness website in Agent-Native Design’s dark theme",
          caption:
            "The same page in Agent-Native Design’s dark theme, also our own product picture.",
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
          "**There’s no shared library of buttons and styles.** You can reuse parts inside one design. Its documentation is out of date on whether changing the main one updates every copy, so don’t count on it.",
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
    body: "**From OpenPencil, probably. From FigCraft, not reliably.** If someone needs a Figma file back, use OpenPencil and check the copy before you send it. If you work in FigCraft, save in its own format and keep the original.\n\nWe put 21 public Figma files through both apps’ command-line tools. In each one that opened, we tried to change a line of text, then saved a new Figma file. OpenPencil refused one of those changes because the font was missing. Every copy OpenPencil saved kept its layers, text and components when we opened it there again. Most of FigCraft’s lost some.\n\nOut of 21 files, FigCraft opened **20**, showed **15** properly and still had the same number of layers, text layers and component copies after saving in **6**. OpenPencil opened **19**, showed **8** properly and kept those counts in **19**. Matching counts don’t prove a design looks the same. Neither has a grade yet, because the saved copies still have to be opened in Figma. We’ve done that with one from each app. OpenPencil’s looked like the original on the two screens we compared, and FigCraft’s was nearly empty.\n\nOpening is the other way round. **FigCraft shows older files properly**, while OpenPencil often shows blank photos, missing icons or the wrong colors. Newer files can have small flaws too: in one, OpenPencil’s Mac app kept the photos but showed the word “March” as a white smudge. In another, it warned that some fonts were missing or had been replaced. OpenPencil can also show layout columns as stripes in the pictures you export. We tested 0.18.0, and its makers say the 0.19.0 beta fixes that. We haven’t checked the beta. We haven’t tested files in Agent-Native Design, which can’t save Figma files.",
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
      text: "Social Food App by Daniyal Ahmadi for Tuts+, with photos from Unsplash",
      href: food,
      license: "https://spdx.org/licenses/BSD-2-Clause.html",
    },
    {
      text: "FlickClean by Olivier Lüthy",
      href: flick,
      license: "https://spdx.org/licenses/MIT.html",
    },
  ],
};
