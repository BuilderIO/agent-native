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
  lead: "The video is ready. Now it needs **one last change** in both widescreen and vertical. How much work does that take?",
  quickTake:
    "**HyperFrames** for editing a single-file web scene right on the canvas and timeline.\n**Remotion** for reusing React components across video formats.",
  interfaceIntro:
    "Both open a local browser Studio beside your code. HyperFrames puts the canvas and timeline front and center for one scene, while Remotion centers on a sidebar of reusable compositions and typed properties.",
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
          "HyperFrames keeps an entire scene in plain HTML, CSS and GSAP, with a visual Studio for tweaking layout and timing directly.",
        good: [
          "**No team-size license cap.** The engine and renderer stay Apache 2.0 at any company headcount, with no seat fees or per-render charges for local or self-hosted exports.",
          "**Fast to edit by hand or with coding agents.** Layout, styles, variables and relative animation labels live in one HTML file with no React build step.",
          "**Direct canvas and timeline controls.** Click elements on stage, change text or adjust tracks visually in Studio.",
        ],
        bad: [
          "**Newer player and cloud ecosystem.** Official web player, AWS Lambda and Cloud Run packages exist, though Remotion’s ecosystem has far more mileage.",
          "**Extra aspect ratios take a workaround.** Multiple formats can render from one folder, but keeping HyperFrames’ built-in checks happy puts vertical cuts in a subfolder or separate directory.",
          "**Rougher Mac desktop packaging.** Terminal rendering works reliably once Chromium and FFmpeg are installed, while the packaged Mac app has hit Chrome lookup errors.",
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
            text: "It needed a lot of polishing after that, but the start was the 80% I needed to make this feel possible.",
            emphasis: "the start was the 80% I needed",
            source: "Hacker News, 2026, on a video for their own app",
            url: "https://news.ycombinator.com/item?id=50121790",
          },
          {
            kind: "bad",
            text: "…editing in timeline is painfully slow - and it is still useful for small edits as you know.",
            emphasis: "editing in timeline is painfully slow",
            source: "GitHub, 2026, on Linux",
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
        "Changing the noise floor from -68 dB to -74 dB in Remotion Studio’s properties panel.",
        800,
      ),
      text: {
        intro:
          "Remotion treats video as a React app, so one component library can render every size, language and data-driven cut reliably.",
        good: [
          "**One component, many formats.** Register widescreen, vertical and alternate timing cuts in one entry file so Studio previews and automated exports stay in sync.",
          "**Mature cloud and React ecosystem.** First-party packages cover AWS Lambda fanout, Cloud Run, a native React Player, captions and media parsing.",
          "**The same frame every time.** Jump to any point or split a render across machines and the result matches.",
        ],
        bad: [
          "**Paid license starts at four people.** Total company headcount triggers a commercial license ($25/mo per Creator seat or $0.01/render with a $100/mo minimum for automated renders).",
          "**Visual editing depends on how you build.** Drag, resize, rotate and inline text work on supported interactive components, while custom prop-driven templates edit through the sidebar or React code.",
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
            emphasis: "Lambda fanout is amazing for speed up",
            source: "moinism on Hacker News",
            url: "https://news.ycombinator.com/item?id=50369261",
          },
          {
            kind: "bad",
            text: "I have used Remotion for years because the DX is great, but the performance and overhead is significant. Even something like attaching subtitles to a video can take around 10x more time and resources than bare FFmpeg because of the chromium layer.",
            emphasis: "performance and overhead is significant",
            source: "mohebifar on Hacker News",
            url: "https://news.ycombinator.com/item?id=47473885",
          },
        ],
      },
    },
  ],
  stories: [],
  gridIntro:
    "Both turn web code into video through Chromium and FFmpeg and ship player and cloud packages.",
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
        note: "HyperFrames validates --variables with --strict-variables, and Remotion validates --props with Zod.",
        sources: [hfRepo, remotionDocs + "schemas"],
      },
      {
        id: "multi-aspect",
        name: "Multiple aspect ratios from one project entry",
        values: ["partial", "verified"],
        note: "Remotion registers multiple aspect ratios in one Root.tsx. HyperFrames --resolution keeps the same aspect ratio. Using -c vertical.html renders in the same folder without --strict, while hyperframes lint expects extra compositions in a subfolder or separate directory.",
        sources: [hfDocs + "guides/rendering", remotionDocs + "composition"],
      },
      {
        id: "embed-player",
        name: "First-party embeddable web video player",
        values: ["verified", "verified"],
        note: "HyperFrames ships @hyperframes/player as an embeddable web component, and Remotion ships @remotion/player as a React component.",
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
      "**HyperFrames finished short single-scene exports faster from a fresh start.** Those runs include startup and bundling each time, so a warmed server or parallel cloud render will look different.",
    text: {
      scope:
        "Cold local CLI exports of the committed 7 to 8 second benchmark card in HyperFrames 0.10.81 and Remotion 4.0.552.",
      method,
      limits:
        "Wall clock includes CLI startup and per-run compilation rather than prebundled server renders or distributed cloud fanout. Runs executed in fixed order at concurrency 2. The 7-second tasks ran on a 16-vCPU VM and the remeasured 8-second task ran on an 8-vCPU VM.",
      evidence,
    },
    trial: {
      summary:
        "Wall-clock seconds from export start to finished silent MP4 (ungraded).",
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
    "Both tools are free locally for solo builders, non-profits and companies up to three people. At four or more total company headcount, HyperFrames stays free locally while Remotion requires a paid Company License.",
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
      "Licensing version notes: HyperFrames’ engine and CLI are Apache 2.0 at any company size, with optional Studio cloud plans ($25/mo Pro or $59/mo Max). Tested Remotion 4.0.552 counts company employees toward the four-person Company License threshold; upgrading to upcoming Remotion 5.0 also counts contractors, freelancers and founders and requires usage reporting for Automators.",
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
  recommendation:
    "Already have React templates that work? **Rebuilding them is the real cost**, so we’d stay with Remotion unless its commercial license is a problem for your company.\n\nStarting fresh, we’d pick HyperFrames when a designer needs to tweak scenes directly on a canvas and timeline without writing React.",
};
