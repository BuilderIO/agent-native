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
  "We built the same original seven-second silent product card in HyperFrames 0.10.81 and Remotion 4.0.552 and timed three cold CLI export jobs three times each in fixed interleaved order (HyperFrames then Remotion) on Ubuntu 24.04 x86_64 with Node 24.14.0, FFmpeg 6.1.1, system Chromium, local Inter fonts, 30 fps, CRF 18 and concurrency 2. The 7-second 16:9 and 9:16 rounds ran on a 16-vCPU VM; the corrected 8-second timing rounds (verified at matching card onsets on frames 79, 94 and 109) ran on an 8-vCPU VM.";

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
  lead: "**Choose HyperFrames for Apache 2.0 commercial freedom at any company size and plain HTML/GSAP scenes, or Remotion for typed multi-composition React templates and a battle-tested cloud pipeline.** Both tools render web code into finished video with headless Chromium and FFmpeg; the practical split comes down to authoring stack, everyday maintenance and company headcount licensing.",
  quickTake:
    "**Choose HyperFrames** if you want Apache 2.0 commercial freedom at any company size, single-file HTML, CSS and GSAP authoring that fits AI agents well, and direct DOM and timeline editing in Studio.\n**Choose Remotion** if your team already builds in React and TypeScript and wants typed multi-composition templates, a mature AWS Lambda and Cloud Run ecosystem, and a native React Player.",
  interfaceIntro:
    "Both tools open a local browser Studio alongside their CLI. HyperFrames Studio centers on one HTML composition with a DOM inspector, Variables panel and multi-track GSAP timeline. Remotion Studio lists every registered composition in a left sidebar beside a Zod-typed Props panel, frame timeline and interactive canvas controls for supported components.",
  apps: [
    {
      id: "hyperframes",
      name: "HyperFrames",
      opening: clip(
        "hf-card",
        "Beacon Deploy 4.2 release card rendered in HyperFrames with staggered metric tiles and an animated rollout bar.",
        720,
      ),
      interfaceClip: clip(
        "hf-studio",
        "HyperFrames 0.10.81 Studio showing the Beacon Deploy HTML composition, preview canvas, Design and Variables inspector, and GSAP timeline tracks.",
        800,
      ),
      text: {
        intro:
          "HyperFrames keeps an animated clip inside plain HTML, CSS and GSAP under Apache 2.0, paired with a local browser Studio and first-party player and cloud adapter packages.",
        good: [
          "**Apache 2.0 at any company size.** Local and self-hosted CLI rendering stay free with no company headcount threshold, seat caps or per-render license fees.",
          "**Low friction for web developers and coding agents.** One HTML file holds the layout, responsive CSS breakpoints, variable defaults and relative GSAP labels, without a React build step.",
          "**Direct DOM canvas and timeline Studio.** Open the project in HyperFrames Studio to inspect DOM elements, tweak copy or styles and adjust GSAP tracks visually.",
        ],
        bad: [
          "**Younger cloud and player ecosystem.** Version 0.10.81 already ships @hyperframes/player, @hyperframes/aws-lambda and @hyperframes/gcp-cloud-run, though the tooling is newer and less battle-tested in production than Remotion’s ecosystem.",
          "**Strict single-root lint rule for multi-aspect cuts.** CLI -c vertical.html renders 720x1280 from the same folder without --strict, but hyperframes lint flags multiple root-level HTML compositions unless the second file lives in a subfolder or separate directory.",
          "**Desktop packaging rough edges.** Command-line renders work reliably once Chromium and FFmpeg are installed, while the Mac Store download hit Chrome lookup errors during export.",
        ],
        clip: clip(
          "hf-timing-8s",
          "Extended 8-second Beacon Deploy release card rendered in HyperFrames after shifting its GSAP label and card staggers.",
          720,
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
          label: "Free tier",
          note: "Free for individuals, non-profits and for-profit companies up to 3 people. At 4+ company headcount, Company License is $25/mo per Creator seat or $0.01/render ($100/mo min) for Automators; Enterprise from $500/mo.",
          url: remotionPricing,
        },
      },
      opening: clip(
        "remotion-card",
        "Beacon Deploy 4.2 release card rendered in Remotion with React, Zod props and frame-driven interpolation.",
        720,
      ),
      interfaceClip: clip(
        "remotion-studio",
        "Remotion 4.0.552 Studio showing the three registered Beacon Deploy compositions on the left, the preview canvas, Zod Schema props on the right, and the frame timeline below.",
        800,
      ),
      text: {
        intro:
          "Remotion turns React components into deterministic frame-by-frame video, backed by a mature TypeScript ecosystem for AWS Lambda, Cloud Run and React playback.",
        good: [
          "**Typed multi-composition architecture.** Register 16:9, 9:16 and timing variants against one React component with Zod prop schemas so Studio and CI stay in sync.",
          "**Battle-tested cloud and React ecosystem.** First-party packages cover AWS Lambda fanout, Cloud Run, a native React Player, captions, transitions and media parsing.",
          "**Predictable frame determinism.** Pure functions of useCurrentFrame() seek cleanly to any frame across local machines and parallel cloud workers.",
        ],
        bad: [
          "**Company headcount triggers commercial licensing at four people.** In tested 4.0.552, for-profit organizations of four or more employees need a Company License ($25/mo per Creator seat or $0.01/render with a $100/mo minimum for Automators); upgrading to upcoming Remotion 5.0 explicitly counts contractors, freelancers and founders and requires Automators usage reporting.",
          "**Visual canvas editing depends on component structure.** Remotion 4.0.552 Studio supports visual drag, resize, rotation, keyframes and text edits on supported interactive components, while custom prop-driven templates like our Zod-wired card still edit via the right-hand Schema sidebar or React code.",
        ],
        clip: clip(
          "remotion-timing-8s",
          "Extended 8-second Beacon Deploy release card rendered in Remotion with updated timing props.",
          720,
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
    "Both render web graphics through headless Chromium and FFmpeg and ship player and cloud rendering packages. The differences that matter are authoring stack, multi-aspect project structure, ecosystem maturity and company-headcount licensing.",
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
        note: "HyperFrames Studio edits DOM text, styles and GSAP tracks directly on the canvas. Remotion 4.0.552 Studio supports visual drag, resize, rotation, keyframes and inline text on supported interactive components, while custom prop-driven templates edit via the Schema sidebar.",
        sources: [
          hfDocs + "studio/canvas",
          remotionDocs + "studio/interactivity",
        ],
      },
      {
        id: "typed-props",
        name: "Parameterized CLI renders with schema checks",
        values: ["verified", "verified"],
        note: "HyperFrames validates --variables against data-composition-variables with --strict-variables; Remotion validates --props with Zod.",
        sources: [hfRepo, remotionDocs + "schemas"],
      },
      {
        id: "multi-aspect",
        name: "Multiple aspect ratios from one project entry",
        values: ["partial", "verified"],
        note: "Remotion registers multiple aspect ratios in one Root.tsx. HyperFrames --resolution keeps the same aspect ratio; -c vertical.html renders 720x1280 in the same folder without --strict, while hyperframes lint flags multiple root HTML compositions unless moved to a subfolder or separate project.",
        sources: [hfDocs + "guides/rendering", remotionDocs + "composition"],
      },
      {
        id: "embed-player",
        name: "First-party embeddable web video player",
        values: ["verified", "verified"],
        note: "HyperFrames 0.10.81 ships @hyperframes/player as an embeddable web component; Remotion ships @remotion/player as a React component.",
        sources: [
          hfRepo + "/tree/main/packages/player",
          remotionDocs + "player",
        ],
      },
      {
        id: "lambda-fanout",
        name: "First-party AWS Lambda and Cloud Run adapters",
        values: ["verified", "verified"],
        note: "HyperFrames 0.10.81 ships @hyperframes/aws-lambda and @hyperframes/gcp-cloud-run alongside Remotion’s more established @remotion/lambda and @remotion/cloudrun packages.",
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
  performance: {
    ungraded: true,
    summary:
      "On our short 7-second 16:9 product card, cold end-to-end CLI renders finished in a median 7.28 s in HyperFrames versus 16.54 s in Remotion at concurrency 2. We leave these timings ungraded: they measure one short single-scene cold CLI export in fixed order (including startup and per-run bundling), not prebundled server pipelines or multi-minute cloud renders.",
    text: {
      scope:
        "Cold local CLI exports of one short 7 to 8 second product card in HyperFrames 0.10.81 and Remotion 4.0.552 on Linux.",
      method,
      limits:
        "Wall clock includes CLI startup and per-run compilation on each invocation, rather than prebundled server renders or distributed AWS Lambda / Cloud Run fanout. Runs executed in fixed order (HyperFrames then Remotion) at concurrency 2; 7-second 16:9 and 9:16 rounds ran on a 16-vCPU VM while the remeasured 8-second rounds ran on an 8-vCPU VM.",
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
    "See the licensing breakdown above for full team-headcount tiers and tested Remotion 4.0.552 versus upcoming 5.0 terms.",
  method: [
    [method],
    [
      "All timed runs report raw end-to-end wall clock from CLI invocation to finished silent MP4; we did not instrument internal bundler or frame-capture phases separately. Both engines produced matched 30 fps H.264 outputs with identical card-onset frames (verified at frames 79, 94 and 109 on the 8-second timing edit), though pixel bytes and file sizes differ slightly across render engines. Web preview MP4s were remuxed with faststart for smooth playback.",
    ],
    [
      "Why HyperFrames shows Compatibility F (0) while Remotion shows Not tested: in our shared scoring model, Compatibility carries over from an app’s standalone review. HyperFrames’ review tests importing 16 Adobe After Effects (.aep) files, which HyperFrames cannot open; Remotion is an outside app with no standalone After Effects review yet. Neither tool imports .aep files, and both exported every matched MP4 clip in this comparison cleanly.",
    ],
    [
      "Remotion’s user feedback comes from 23 firsthand comments out of 89 Hacker News mentions between January 1 and December 29, 2026. Remotion’s active development score counts 2,528 qualifying code changes across 26 weeks in remotion-dev/remotion. ",
      {
        text: "See the reproducible source projects, run CSV, license sources and feedback counts.",
        href: evidence,
      },
    ],
    [
      "Licensing terms were verified directly from primary documentation on December 29, 2026: ",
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
