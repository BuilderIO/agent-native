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
const method =
  "We built the same original seven-second silent product card in HyperFrames 0.10.81 and Remotion 4.0.552 and rendered three real jobs (16:9 card, 8-second timing edit and 9:16 vertical reformat) three times each in interleaved order on Ubuntu 24.04 x86_64 with Node 24.14.0, FFmpeg 6.1.1, system Chromium, local Inter fonts, 30 fps, CRF 18 and concurrency 2.";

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
  lead: "HyperFrames and Remotion both turn web code into finished video using a real browser and FFmpeg. HyperFrames builds scenes as plain HTML, CSS and GSAP timelines under an Apache 2.0 license, with a local visual canvas for direct tweaks. Remotion builds scenes as typed React components with a mature server and AWS Lambda ecosystem, free for teams up to three people and commercially licensed at four or more.",
  quickTake:
    "**Choose HyperFrames** if you want Apache 2.0 commercial freedom at any team size, fast HTML and CSS authoring with AI agents, and a local visual timeline for quick text or layout tweaks.\n**Choose Remotion** if your team already ships React and TypeScript and needs typed multi-composition templates, an embeddable React player, or AWS Lambda fanout rendering at scale.",
  interfaceIntro:
    "Both tools render the same release card through headless Chromium and FFmpeg into clean silent MP4s. The real difference shows up in how you author the scene, what your team pays past three people, and how cleanly each project handles new copy, timing shifts and vertical exports.",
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
        "hf-card",
        "Beacon Deploy 4.2 release card rendered in HyperFrames from plain HTML, CSS and GSAP.",
        720,
      ),
      text: {
        intro:
          "HyperFrames keeps an entire animated clip inside plain HTML, CSS and GSAP, paired with a local browser editor for visual text and timeline tweaks.",
        good: [
          "**Apache 2.0 at any company size.** Local CLI rendering stays free with no seat caps, headcount limits or per-render license fees.",
          "**Low friction for web developers and coding agents.** One HTML file holds the layout, CSS breakpoints, variable defaults and relative GSAP labels, without a React build step.",
          "**Direct canvas and timeline edits.** Open the composition in Studio to click and rewrite titles or nudge timing without opening source code.",
        ],
        bad: [
          "**Younger cloud rendering ecosystem.** It lacks Remotion’s mature AWS Lambda fanout library and embeddable React Player for custom web video editors.",
          "**One root composition per project.** Reformatting 16:9 to 9:16 means updating dimensions or keeping a separate vertical project folder rather than registering multiple aspect ratios in one entry file.",
          "**Desktop packaging rough edges.** Command-line renders work reliably once Chromium and FFmpeg are installed, while the Mac Store download hit Chrome lookup errors during export.",
        ],
        clip: clip(
          "hf-timing-8s",
          "Extended 8-second Beacon Deploy release card rendered in HyperFrames after shifting its GSAP label.",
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
          note: "Free for individuals, non-profits and teams up to 3 people. At 4+ people, Company License is $25/mo per Creator seat or $0.01/render ($100/mo min) for Automators; Enterprise starts at $500/mo.",
          url: remotionPricing,
        },
      },
      opening: clip(
        "remotion-card",
        "Beacon Deploy 4.2 release card rendered in Remotion with React, Zod props and frame-driven interpolation.",
        720,
      ),
      interfaceClip: clip(
        "remotion-card",
        "Beacon Deploy 4.2 release card rendered in Remotion from typed React components.",
        720,
      ),
      text: {
        intro:
          "Remotion turns React components into deterministic frame-by-frame video, backed by a deep TypeScript ecosystem for server, cloud and in-app playback.",
        good: [
          "**Typed multi-composition architecture.** Register 16:9, 9:16 and square compositions against one React component with Zod prop schemas so CI catches broken inputs early.",
          "**Mature cloud and app ecosystem.** First-party packages cover AWS Lambda fanout, Cloud Run, an embeddable React Player, captions, transitions and media parsing.",
          "**Predictable frame determinism.** Pure functions of useCurrentFrame() seek cleanly to any frame across local machines and parallel cloud workers.",
        ],
        bad: [
          "**Commercial license starts at four people.** For-profit teams of four or more need a paid Company License ($25/mo per Creator seat or $0.01/render with a $100/mo minimum for Automators), and Remotion 5.0 counts contractors and founders.",
          "**Code-first editing.** Remotion Studio previews props and timelines, but changing typography or nudging layout still happens in React code rather than on a visual canvas.",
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
    "Both render web graphics through headless Chromium and FFmpeg. The differences that matter are authoring stack, multi-aspect structure, cloud rendering infrastructure and commercial licensing past three people.",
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
        name: "Visual canvas text editing and timeline editor",
        values: ["verified", "partial"],
        note: "Remotion Studio previews the timeline and edits typed props in a sidebar rather than directly on the canvas.",
        sources: [hfDocs + "studio/canvas", remotionDocs + "studio"],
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
        note: "HyperFrames --resolution scales only within the same aspect ratio; switching 16:9 to 9:16 needs updated dimensions or a separate project folder.",
        sources: [hfDocs + "guides/rendering", remotionDocs + "composition"],
      },
      {
        id: "embed-player",
        name: "Embeddable React video player for web apps",
        values: ["missing", "verified"],
        sources: [hfRepo, remotionDocs + "player"],
      },
      {
        id: "lambda-fanout",
        name: "First-party AWS Lambda distributed rendering",
        values: ["missing", "verified"],
        sources: [hfDocs + "guides/rendering", remotionDocs + "lambda"],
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
        name: "Free commercial use for teams of 4 or more",
        values: ["verified", "missing"],
        note: "HyperFrames’ local engine is Apache 2.0 at any company size. Remotion requires a paid Company License at 4+ people.",
        sources: [hfRepo + "/blob/main/LICENSE", remotionPricing],
      },
    ],
  },
  performance: {
    summary:
      "HyperFrames finished every local CLI render more than twice as fast as Remotion because it skips Webpack bundling and reuses static hold frames automatically. Remotion trades cold local startup speed for strict frame-by-frame determinism and scales long videos horizontally via AWS Lambda fanout.",
    text: {
      scope: "HyperFrames 0.10.81 and Remotion 4.0.552 CLI renders on Linux.",
      method,
      limits:
        "These timings cover short 7 to 8 second local CLI renders at concurrency 2, not multi-minute AWS Lambda fanout jobs where Remotion parallelizes across dozens of workers.",
      evidence,
    },
    trial: {
      summary: "Wall-clock seconds from CLI start to finished silent MP4.",
      method,
      source: evidence,
      images: [],
      runs: [
        {
          app: "HyperFrames",
          tasks: [
            time("Render 16:9 product card (7 s)", [7282, 7220, 7295]),
            time("Render timing edit (8 s)", [8172, 7989, 7905]),
            time("Render 9:16 vertical reformat (7 s)", [7121, 7265, 7402]),
          ],
        },
        {
          app: "Remotion",
          tasks: [
            time("Render 16:9 product card (7 s)", [17042, 16542, 16448]),
            time("Render timing edit (8 s)", [18556, 18479, 18531]),
            time("Render 9:16 vertical reformat (7 s)", [16432, 16415, 16467]),
          ],
        },
      ],
    },
  },
  prices:
    "Both tools cost nothing locally for solo builders and teams of up to three people. At four or more people, HyperFrames’ Apache 2.0 CLI stays free while Remotion requires a Company License ($25/mo per Creator seat or $0.01/render with a $100/mo minimum for Automators; Enterprise starts at $500/mo). HyperFrames charges only if you add optional Studio cloud credits ($25/mo Pro or $59/mo Max).",
  method: [
    [method],
    [
      "HyperFrames’ local speed edge came from skipping per-run React bundling and reusing static hold frames (about 25% to 37% of frames across these clips). Both tools produced identical 30 fps H.264 outputs; we re-encoded the web preview clips with faststart for smooth browser playback.",
    ],
    [
      "Remotion’s user feedback comes from 23 firsthand comments out of 89 Hacker News mentions between January 1 and December 29, 2026. Remotion’s active development score counts 2,528 qualifying code changes across 26 weeks in remotion-dev/remotion. ",
      {
        text: "See the run CSV, license sources and feedback counts.",
        href: evidence,
      },
    ],
    [
      "Licensing terms were verified directly from primary documentation on December 29, 2026: ",
      { text: "HyperFrames Studio pricing", href: hfPricing },
      " and ",
      { text: "Remotion License & Pricing", href: remotionPricing },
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
