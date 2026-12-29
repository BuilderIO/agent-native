// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { hyperframesRemotionGuide } from "../../task-pages";
import type { VersusGuide } from "./types";

const evidence =
  "https://github.com/BuilderIO/agent-native/tree/main/packages/docs/scripts/store-evidence/fieldwork/hyperframes-remotion";
const hfRepo = "https://github.com/heygen-com/hyperframes";
const hfDocs = "https://hyperframes.heygen.com/";
const hfPricing = "https://hyperframes.studio/pricing";
const remotionSite = "https://www.remotion.dev/";
const remotionDocs = "https://www.remotion.dev/docs/";
const remotionPricing = "https://www.remotion.dev/docs/license/pricing";
const remotionFive = "https://www.remotion.dev/docs/license/5-0-changes";
const method =
  "We timed three cold CLI export jobs (7-second 16:9 card, 8-second timing edit and 7-second 9:16 vertical cut) three times each in fixed interleaved order on Ubuntu 24.04 x86_64 with Node 24.14.0, FFmpeg 6.1.1, system Chromium, local Inter fonts, 30 fps, CRF 18 and concurrency 2. The 7-second 16:9 and 9:16 rounds ran on a 16-vCPU VM; the corrected 8-second rounds ran on an 8-vCPU VM. The Studio UI videos and Editing comparison clips on this page showcase a separate editorial Solstice Studio 2.0 scene and are not mixed into the CLI benchmark data.";

function clip(
  name: string,
  alt: string,
  height: number,
  width = 1280,
  caption?: string,
) {
  const path = "/store-preview/guides/hyperframes-vs-remotion/" + name;
  return {
    src: path + ".mp4",
    poster: path + ".webp",
    width,
    height,
    alt,
    ...(caption && { caption }),
  };
}

const time = (task: string, ms: number[]) => ({
  task,
  ms,
  attempts: 3,
  rounds: [1, 2, 3],
});

export const hyperframesVsRemotion: VersusGuide = {
  ...hyperframesRemotionGuide,
  slug: "hyperframes-vs-remotion",
  heading: "HyperFrames vs Remotion",
  lead: "**Choose HyperFrames for Apache 2.0 commercial freedom at any company size and plain HTML/GSAP scenes, or Remotion for typed multi-composition React templates and a battle-tested cloud pipeline.** Both render web code through headless Chromium and FFmpeg; the practical choice comes down to authoring stack, visual editing flow and company-headcount licensing.",
  quickTake:
    "**Choose HyperFrames** if you want Apache 2.0 commercial freedom at any company size, single-file HTML and GSAP scenes, and direct DOM and timeline editing in Studio.\n**Choose Remotion** if your team already builds in React and TypeScript and wants typed multi-composition templates, a mature AWS Lambda and Cloud Run ecosystem, and a native React Player.",
  interfaceIntro:
    "Both tools pair a rendering CLI with a local browser Studio. HyperFrames Studio centers on one HTML scene with direct canvas selection, a Variables panel and a multi-track GSAP timeline; Remotion Studio pairs a multi-composition sidebar with live Zod-typed props and frame-accurate scrubbing.",
  apps: [
    {
      id: "hyperframes",
      name: "HyperFrames",
      opening: clip(
        "hf-hero-ui",
        "Scrubbing the timeline and selecting the headline on the canvas inside HyperFrames Studio.",
        800,
      ),
      interfaceClip: clip(
        "hf-studio-edit",
        "Opening the Variables and Design panels and editing live scene copy inside HyperFrames Studio.",
        800,
      ),
      text: {
        intro:
          "HyperFrames keeps a scene inside plain HTML, CSS and GSAP under Apache 2.0, paired with a visual browser Studio and first-party player and cloud packages.",
        good: [
          "**Apache 2.0 at any company size.** Local and self-hosted CLI renders stay free with no headcount cap, seat fees or per-render licensing.",
          "**Low friction for web developers and coding agents.** One HTML file holds layout, responsive CSS, variable defaults and relative GSAP labels without a React build step.",
          "**Direct DOM canvas and timeline editing.** Select elements on the canvas, update variables or scrub GSAP tracks visually in Studio.",
        ],
        bad: [
          "**Younger cloud and player ecosystem.** First-party @hyperframes/player, @hyperframes/aws-lambda and @hyperframes/gcp-cloud-run packages exist, though the ecosystem is newer than Remotion’s.",
          "**Single-root project convention.** Multiple aspect ratios can render via -c vertical.html without --strict, while clean lint setups keep extra aspect files in a subfolder or separate directory.",
          "**Desktop packaging rough edges.** CLI rendering is reliable once Chromium and FFmpeg are present, while the packaged Mac download has hit Chrome lookup errors.",
        ],
        clip: clip(
          "hf-app-timeline",
          "Switching to the single-file Code view and dragging across the multi-track GSAP timeline inside HyperFrames Studio.",
          800,
        ),
        questions: [],
        quotes: [
          {
            kind: "good",
            text: "Got most of a product demo from one prompt, though it still needed substantial polishing.",
            source: "Hacker News commenter",
            url: "https://news.ycombinator.com/item?id=50121790",
          },
          {
            kind: "bad",
            text: "Completed a full Linux edit but found the Ubuntu timeline very slow.",
            source: "GitHub issue #6927",
            url: "https://github.com/heygen-com/hyperframes/issues/6927",
          },
        ],
      },
    },
    {
      id: "remotion",
      name: "Remotion",
      reports: {
        name: "Remotion",
        period: "January 1 to December 29, 2026",
        sources: [{ label: "Hacker News", counts: [15, 4, 4] }],
        href: evidence + "#remotion-user-feedback",
        love: "Developers praise Remotion’s deterministic React workflow, AWS Lambda fanout and agent-driven video pipelines.",
        miss: "Users cite Chromium rendering overhead, DOM text measurement friction and the commercial license for larger teams.",
      },
      outside: {
        icon: "remotion.svg",
        href: remotionSite,
        action: "Visit Remotion",
        price: {
          label: "Free up to 3 people",
          note: "Free for solo builders, non-profits and for-profit companies up to 3 people. At 4+ company headcount: $25/mo per Creator seat, $0.01/render ($100/mo min) for Automators, or Enterprise from $500/mo.",
          url: remotionPricing,
        },
      },
      opening: clip(
        "remotion-hero-ui",
        "Scrubbing the frame timeline and switching from 16:9 to 9:16 vertical compositions inside Remotion Studio.",
        800,
      ),
      interfaceClip: clip(
        "remotion-studio-edit",
        "Editing Zod-typed headline and badge props live in the right-hand Schema panel inside Remotion Studio.",
        800,
      ),
      text: {
        intro:
          "Remotion turns React components into deterministic frame-by-frame video, backed by a mature TypeScript ecosystem for AWS Lambda, Cloud Run and React playback.",
        good: [
          "**Typed multi-composition templates.** Register 16:9, 9:16 and timing variants against one React component with Zod schemas so Studio and CI stay in sync.",
          "**Battle-tested cloud and React ecosystem.** First-party packages cover AWS Lambda fanout, Cloud Run, a native React Player, captions and media parsing.",
          "**Predictable frame determinism.** Pure functions of useCurrentFrame() seek cleanly to any frame across local machines and parallel cloud workers.",
        ],
        bad: [
          "**Commercial license starts at four people.** Total company headcount triggers Remotion’s Company License ($25/mo per Creator seat or $0.01/render with a $100/mo min for Automators); upcoming Remotion 5.0 also counts contractors, freelancers and founders and adds Automators usage reporting.",
          "**Canvas interactivity depends on component structure.** Studio supports drag, resize, rotate, keyframes and inline text on supported interactive components, while custom prop-driven templates edit via the Schema sidebar or React code.",
        ],
        clip: clip(
          "remotion-app-compositions",
          "Switching between widescreen, 8-second and vertical compositions and opening the Render modal inside Remotion Studio.",
          800,
        ),
        questions: [],
        quotes: [
          {
            kind: "good",
            text: "Remotion is well-established as a video framework and also has a lot better support for infra/rendering. Rendering takes a lot of time and Remotion’s Lambda fanout is amazing for speed up.",
            source: "moinism on Hacker News",
            url: "https://news.ycombinator.com/item?id=50369261",
          },
          {
            kind: "bad",
            text: "I have used Remotion for years because the DX is great, but the performance and overhead is significant. Even something like attaching subtitles to a video can take around 10x more time and resources than bare FFmpeg because of the chromium layer.",
            source: "mohebifar on Hacker News",
            url: "https://news.ycombinator.com/item?id=47473885",
          },
        ],
      },
    },
  ],
  stories: [],
  gridIntro:
    "Both render web graphics through headless Chromium and FFmpeg and ship player and cloud adapters. The real differences are authoring stack, multi-aspect structure, ecosystem maturity and company-headcount licensing.",
  grid: {
    apps: ["HyperFrames", "Remotion"],
    rows: [
      {
        id: "html-gsap",
        name: "Author directly in plain HTML, CSS and GSAP",
        values: ["verified", "missing"],
        sources: [
          hfDocs + "guides/gsap-animation",
          remotionDocs + "the-fundamentals",
        ],
      },
      {
        id: "react-tsx",
        name: "Native React and TypeScript component model",
        values: ["partial", "verified"],
        note: "HyperFrames can mount bundled web apps, but its native format is a standalone HTML composition.",
        sources: [
          hfDocs + "concepts/compositions",
          remotionDocs + "the-fundamentals",
        ],
      },
      {
        id: "visual-canvas",
        name: "Visual canvas editing and timeline in Studio",
        values: ["verified", "verified"],
        note: "HyperFrames Studio edits DOM text, styles and GSAP tracks directly on the canvas. Remotion Studio supports visual drag, resize, rotation, keyframes and inline text on supported interactive components, while custom prop-driven templates edit via the Schema sidebar.",
        sources: [
          hfDocs + "studio/canvas",
          remotionDocs + "studio/interactivity",
        ],
      },
      {
        id: "typed-props",
        name: "Parameterized CLI renders with schema checks",
        values: ["verified", "verified"],
        note: "HyperFrames validates --variables with --strict-variables; Remotion validates --props with Zod.",
        sources: [hfRepo, remotionDocs + "schemas"],
      },
      {
        id: "multi-aspect",
        name: "Multiple aspect ratios from one project entry",
        values: ["partial", "verified"],
        note: "Remotion registers multiple aspect ratios in one Root.tsx. HyperFrames --resolution keeps the same aspect ratio; -c vertical.html renders in the same folder without --strict, while hyperframes lint expects extra compositions in a subfolder or separate directory.",
        sources: [hfDocs + "guides/rendering", remotionDocs + "composition"],
      },
      {
        id: "embed-player",
        name: "First-party embeddable web video player",
        values: ["verified", "verified"],
        note: "HyperFrames ships @hyperframes/player as an embeddable web component; Remotion ships @remotion/player as a React component.",
        sources: [
          hfRepo + "/tree/main/packages/player",
          remotionDocs + "player",
        ],
      },
      {
        id: "lambda-fanout",
        name: "First-party AWS Lambda and Cloud Run adapters",
        values: ["verified", "verified"],
        note: "HyperFrames ships @hyperframes/aws-lambda and @hyperframes/gcp-cloud-run alongside Remotion’s more established @remotion/lambda and @remotion/cloudrun packages.",
        sources: [
          hfRepo + "/tree/main/packages/aws-lambda",
          remotionDocs + "lambda",
        ],
      },
      {
        id: "alpha-export",
        name: "Transparent video export (ProRes MOV / WebM)",
        values: ["verified", "verified"],
        sources: [hfDocs + "guides/rendering", remotionDocs + "encoding"],
      },
      {
        id: "agent-skills",
        name: "Official AI coding agent skills",
        values: ["verified", "verified"],
        sources: [hfRepo, remotionDocs + "ai/claude-code"],
      },
      {
        id: "commercial-free",
        name: "Free commercial use for companies of 4 or more",
        values: ["verified", "missing"],
        note: "HyperFrames’ engine and CLI are Apache 2.0 at any company size. Remotion requires a paid Company License once company headcount reaches four.",
        sources: [hfRepo + "/blob/main/LICENSE", remotionPricing],
      },
    ],
  },
  compatibility: "none",
  performance: {
    ungraded: true,
    summary:
      "On our short 7-second 16:9 CLI benchmark card, cold end-to-end renders finished in a median 7.28 s in HyperFrames versus 16.54 s in Remotion at concurrency 2. Timings are ungraded: they measure cold single-scene CLI startup and bundling, not prebundled server or cloud pipelines.",
    text: {
      scope:
        "Cold local CLI exports of the committed 7 to 8 second benchmark card in HyperFrames 0.10.81 and Remotion 4.0.552.",
      method,
      limits:
        "Wall clock includes CLI startup and per-run compilation rather than prebundled server renders or distributed cloud fanout. Runs executed in fixed order at concurrency 2; 7-second tasks ran on a 16-vCPU VM and the remeasured 8-second task ran on an 8-vCPU VM.",
      evidence,
    },
    trial: {
      summary:
        "Ungraded cold wall-clock seconds from CLI start to finished silent MP4.",
      method,
      source: evidence,
      images: [],
      runs: [
        {
          app: "HyperFrames",
          tasks: [
            time("Render 16:9 product card (7 s)", [7282, 7220, 7295]),
            time("Render timing edit (8 s)", [10668, 11272, 10220]),
            time("Render 9:16 vertical reformat (7 s)", [7121, 7265, 7402]),
          ],
        },
        {
          app: "Remotion",
          tasks: [
            time("Render 16:9 product card (7 s)", [17042, 16542, 16448]),
            time("Render timing edit (8 s)", [22654, 20851, 20188]),
            time("Render 9:16 vertical reformat (7 s)", [16432, 16415, 16467]),
          ],
        },
      ],
    },
  },
  prices:
    "Both tools cost nothing locally for solo builders, non-profits and companies up to three people. At four or more total company headcount, HyperFrames stays $0 locally under Apache 2.0 (optional Studio cloud plans are $25/mo Pro or $59/mo Max), while Remotion requires a Company License: $25/mo per Creator seat, $0.01/render ($100/mo minimum) for automated rendering plus cloud compute, or Enterprise from $500/mo. Tested Remotion 4.0.552 counts company employees; upgrading to upcoming Remotion 5.0 also counts contractors, freelancers and founders and requires Automators usage reporting.",
  method: [
    [method],
    [
      "Both tools are shown as Not tested for Compatibility on this page. HyperFrames’ standalone review grades Adobe After Effects (.aep) import, which neither HyperFrames nor Remotion supports, so we leave .aep out for both here.",
    ],
    [
      "Remotion’s user feedback comes from 23 firsthand comments out of 89 Hacker News mentions between January 1 and December 29, 2026. Remotion’s active development score counts 2,528 qualifying code changes across 26 weeks in remotion-dev/remotion. ",
      {
        text: "See the reproducible CLI benchmark projects, run CSV and feedback counts.",
        href: evidence,
      },
    ],
    [
      "Primary licensing sources verified December 29, 2026: ",
      { text: "HyperFrames Apache-2.0", href: hfRepo + "/blob/main/LICENSE" },
      ", ",
      { text: "HyperFrames Studio pricing", href: hfPricing },
      ", ",
      { text: "Remotion License & Pricing (4.0)", href: remotionPricing },
      " and ",
      { text: "Remotion 5.0 license changes", href: remotionFive },
      ".",
    ],
  ],
  related: [
    {
      name: "HyperFrames review",
      path: "/apps/reviews/hyperframes/",
      icon: "/store-preview/icons/hyperframes.svg",
    },
  ],
};
