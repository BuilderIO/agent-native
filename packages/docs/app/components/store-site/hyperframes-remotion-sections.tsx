// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { useState } from "react";

import { ClipFigure } from "./guides/studies";
import { BesideTable } from "./store-beside-table";
import { ImageRow } from "./store-image-row";

const media = "/store-preview/guides/hyperframes-vs-remotion";

const sectionDivider =
  "grid min-w-0 scroll-mt-32 gap-8 border-t border-[var(--b-border-subtle)] pt-10 md:gap-10 md:pt-12";
const heading = "m-0 text-2xl font-medium tracking-tight";
const subheading = "m-0 text-xl font-medium tracking-tight leading-snug";
const body =
  "m-0 max-w-[68ch] leading-relaxed text-[var(--b-text-secondary)] [&_a]:underline! [&_a]:underline-offset-4";
const beside =
  "grid min-w-0 scroll-mt-32 gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start lg:gap-x-12";
const column = "grid min-w-0 content-start gap-3.5";
const codeBox =
  "m-0 max-h-[420px] overflow-auto rounded-lg border border-[var(--b-border-subtle)] bg-[var(--b-bg-raised)] p-4 font-mono text-xs leading-relaxed text-[var(--b-text-primary)]";
const diffBox =
  "m-0 overflow-x-auto rounded-lg border border-[var(--b-border-subtle)] bg-[var(--b-bg-raised)] p-3.5 font-mono text-xs leading-relaxed text-[var(--b-text-primary)]";

const hyperframesSnippet = `<!-- index.html (1 file, 220 lines, zero project node_modules) -->
<div
  id="root"
  data-composition-id="main"
  data-start="0"
  data-duration="7"
  data-width="1280"
  data-height="720"
  data-fps="30"
  data-composition-variables='[
    {"id":"version","type":"string","label":"Version","default":"v4.2"},
    {"id":"headline","type":"string","label":"Headline","default":"Zero-downtime rollouts"},
    {"id":"latency","type":"string","label":"p95 Latency","default":"38 ms"}
  ]'
>
  <h1 id="headline">Zero-downtime rollouts</h1>
  <div class="metrics">
    <div class="card" id="card-1"><span class="metric-value">99.98%</span></div>
    <div class="card" id="card-2">
      <span class="metric-value" id="latency-value">38 ms</span>
    </div>
    <div class="card" id="card-3"><span class="metric-value">0</span></div>
  </div>
</div>

<script>
  const vars = window.__hyperframes?.getVariables?.() ?? {};
  if (vars.headline) document.getElementById("headline").textContent = vars.headline;

  const tl = gsap.timeline({ paused: true });
  tl.fromTo("#headline", { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.65 }, 0.5)
    .addLabel("metrics", 1.6)
    .fromTo("#card-1", { opacity: 0, y: 22 }, { opacity: 1, y: 0 }, "metrics")
    .fromTo("#card-2", { opacity: 0, y: 22 }, { opacity: 1, y: 0 }, "metrics+=0.25")
    .fromTo("#card-3", { opacity: 0, y: 22 }, { opacity: 1, y: 0 }, "metrics+=0.50")
    .addLabel("rollout", "metrics+=1.0")
    .to("#bar", { scaleX: 1, duration: 2.4 }, "rollout+=0.2");

  window.__timelines["main"] = tl;
</script>`;

const remotionSnippet = `// src/ReleaseCard.tsx + src/Root.tsx (3 files, 358 lines, typed React + Zod)
export const ReleaseCardSchema = z.object({
  version: z.string(),
  headline: z.string(),
  latency: z.string(),
  metricStartSec: z.number(),
  metricStaggerSec: z.number(),
  rolloutOffsetSec: z.number(),
});

export const ReleaseCard: React.FC<ReleaseCardProps> = ({
  version, headline, latency, metricStartSec, metricStaggerSec, rolloutOffsetSec,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const isVertical = height > width;

  const rolloutStart = metricStartSec + rolloutOffsetSec;
  const barProgress = interpolate(
    frame,
    [Math.round((rolloutStart + 0.2) * fps), Math.round((rolloutStart + 2.6) * fps)],
    [0, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  return (
    <AbsoluteFill style={{ padding: isVertical ? "64px 48px" : "56px 64px" }}>
      <h1>{headline}</h1>
      <div style={{ display: "grid", gridTemplateColumns: isVertical ? "1fr" : "repeat(3, 1fr)" }}>
        {metrics.map((m, i) => (
          <MetricCard key={m.label} metric={m} frame={frame} startSec={metricStartSec + i * metricStaggerSec} />
        ))}
      </div>
      <RolloutBar progress={barProgress} />
    </AbsoluteFill>
  );
};`;

const licenseRows = [
  {
    tier: "Source license",
    hf: "Apache 2.0",
    remotion: "Remotion License (source-available)",
  },
  {
    tier: "Solo or team of up to 3",
    hf: "$0 locally (unlimited)",
    remotion: "$0 Free License (unlimited commercial)",
  },
  {
    tier: "Team of 4+ making videos",
    hf: "$0 locally (Studio Pro $25/mo optional)",
    remotion: "$25/mo per Creator seat",
  },
  {
    tier: "Automated or batch rendering (4+)",
    hf: "$0 locally (cloud compute separate)",
    remotion: "$0.01/render ($100/mo min) + cloud compute",
  },
  {
    tier: "Enterprise & custom terms",
    hf: "Apache 2.0 self-hosted",
    remotion: "Starting at $500/mo",
  },
  {
    tier: "Headcount & reporting rules",
    hf: "No seat tracking locally",
    remotion:
      "Remotion 5.0 counts contractors and founders; Automators must report usage",
  },
];

export function HyperFramesRemotionLicensingAndCode() {
  const [tab, setTab] = useState<"hyperframes" | "remotion">("hyperframes");
  return (
    <>
      <section id="licensing" className={sectionDivider}>
        <BesideTable
          fits
          lead={
            <div className={column}>
              <h2 className={heading}>
                What does each tool cost at team scale?
              </h2>
              <p className={body}>
                <strong>
                  Licensing is often the fastest way to decide between them.
                </strong>{" "}
                Both tools are free for solo builders and teams of three or
                fewer. At four people, the economics split sharply.
              </p>
              <p className={body}>
                HyperFrames’ engine and CLI are Apache 2.0, so a company of any
                size can run local renders without seat fees. HeyGen charges
                only if you add Studio cloud exports or AI generation credits
                ($25/mo Pro or $59/mo Max).
              </p>
              <p className={body}>
                Remotion requires a Company License at four or more people:
                $25/mo per Creator seat (including team members prompting AI
                agents locally) or $0.01 per render with a $100/mo minimum for
                automated pipelines, plus AWS or cloud compute. Remotion 5.0
                makes contractors and founders count toward headcount and adds
                usage reporting for Automators.
              </p>
            </div>
          }
        >
          <div className="overflow-x-auto rounded-xl border border-[var(--b-border-subtle)]">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--b-border-subtle)] bg-[var(--b-bg-raised)]">
                  <th className="px-4 py-3 font-medium">Scenario</th>
                  <th className="px-4 py-3 font-medium">HyperFrames</th>
                  <th className="px-4 py-3 font-medium">Remotion</th>
                </tr>
              </thead>
              <tbody>
                {licenseRows.map((row) => (
                  <tr
                    key={row.tier}
                    className="border-t border-[var(--b-border-subtle)] align-top"
                  >
                    <th scope="row" className="px-4 py-3 font-medium">
                      {row.tier}
                    </th>
                    <td className="px-4 py-3 text-[var(--b-text-secondary)]">
                      {row.hf}
                    </td>
                    <td className="px-4 py-3 text-[var(--b-text-secondary)]">
                      {row.remotion}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 mb-0 text-xs leading-relaxed text-[var(--b-text-secondary)] [&_a]:underline! [&_a]:underline-offset-4">
            Primary sources checked December 29, 2026:{" "}
            <a
              href="https://github.com/heygen-com/hyperframes/blob/main/LICENSE"
              target="_blank"
              rel="noopener noreferrer"
            >
              HyperFrames Apache-2.0
            </a>
            ,{" "}
            <a
              href="https://hyperframes.studio/pricing"
              target="_blank"
              rel="noopener noreferrer"
            >
              HyperFrames Studio plans
            </a>
            ,{" "}
            <a
              href="https://www.remotion.dev/docs/license/pricing"
              target="_blank"
              rel="noopener noreferrer"
            >
              Remotion License &amp; Pricing
            </a>{" "}
            and{" "}
            <a
              href="https://www.remotion.dev/docs/license/5-0-changes"
              target="_blank"
              rel="noopener noreferrer"
            >
              Remotion 5.0 changes
            </a>
            .
          </p>
        </BesideTable>
      </section>

      <section id="source-code" className={sectionDivider}>
        <div className={beside}>
          <div className={column}>
            <h2 className={heading}>Same animation, written both ways</h2>
            <p className={body}>
              <strong>
                HyperFrames treats a video as a web page on a timeline.
              </strong>{" "}
              One HTML file holds the layout, CSS rules, typed variable
              declarations and GSAP choreography. There is no bundler or React
              tree inside the project folder, which makes one-off launch cards
              fast for both web developers and coding agents.
            </p>
            <p className={body}>
              <strong>
                Remotion treats every frame as a pure React render.
              </strong>{" "}
              You declare compositions in TypeScript, validate inputs with Zod
              and derive opacity, position and progress from{" "}
              <code>useCurrentFrame()</code>. Setup takes a standard React
              project, and in return you can reuse components from your product
              codebase and catch bad props before a render starts.
            </p>
          </div>
          <div className="grid min-w-0 gap-3">
            <div
              role="tablist"
              aria-label="Animation source code"
              className="inline-flex w-fit gap-1 rounded-lg border border-[var(--b-border-subtle)] bg-[var(--b-bg-raised)] p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={tab === "hyperframes"}
                onClick={() => setTab("hyperframes")}
                className={
                  "cursor-pointer rounded-md px-3 py-1.5 text-sm font-medium transition-colors " +
                  (tab === "hyperframes"
                    ? "bg-[var(--b-bg-page)] text-[var(--b-text-primary)] shadow-xs"
                    : "text-[var(--b-text-secondary)] hover:text-[var(--b-text-primary)]")
                }
              >
                HyperFrames (HTML + GSAP)
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === "remotion"}
                onClick={() => setTab("remotion")}
                className={
                  "cursor-pointer rounded-md px-3 py-1.5 text-sm font-medium transition-colors " +
                  (tab === "remotion"
                    ? "bg-[var(--b-bg-page)] text-[var(--b-text-primary)] shadow-xs"
                    : "text-[var(--b-text-secondary)] hover:text-[var(--b-text-primary)]")
                }
              >
                Remotion (React + TSX)
              </button>
            </div>
            <pre className={codeBox}>
              <code>
                {tab === "hyperframes" ? hyperframesSnippet : remotionSnippet}
              </code>
            </pre>
            <p className="m-0 text-xs leading-relaxed text-[var(--b-text-secondary)]">
              {tab === "hyperframes"
                ? "Complete composition lives in one index.html file (220 lines including responsive 9:16 CSS and GSAP timeline) with no project bundler."
                : "Complete composition splits across src/index.ts, src/Root.tsx and src/ReleaseCard.tsx (358 lines total) with Zod prop validation and three registered compositions."}
            </p>
          </div>
        </div>
      </section>
    </>
  );
}

export function HyperFramesRemotionMaintenance() {
  return (
    <section id="maintenance" className={sectionDivider}>
      <div className="grid max-w-[68ch] gap-3">
        <h2 className={heading}>What changes when you maintain the video?</h2>
        <p className={body}>
          Building a scene once is the easy part. Everyday work is swapping
          numbers for the next release, slowing down a beat after review, and
          exporting a vertical cut for mobile feeds.
        </p>
      </div>

      <div
        className={beside + " border-t border-[var(--b-border-subtle)] pt-8"}
      >
        <div className={column}>
          <h3 className={subheading}>
            1. Updating copy and metrics for the next release
          </h3>
          <p className={body}>
            <strong>Both tools support parameterized CLI renders.</strong> In
            HyperFrames, you declare typed defaults in{" "}
            <code>data-composition-variables</code> and pass JSON through{" "}
            <code>--variables</code> (with <code>--strict-variables</code> to
            catch typos), or a non-engineer can click the title right in
            Studio’s canvas and type new text without opening code.
          </p>
          <p className={body}>
            In Remotion, you pass JSON through <code>--props</code> against a
            Zod schema. Remotion Studio exposes those typed fields in a right
            sidebar instead of direct canvas text editing, which keeps strict
            contracts intact for automated CI jobs.
          </p>
        </div>
        <div className="grid min-w-0 gap-4">
          <ImageRow
            beside
            images={[
              {
                label: "HyperFrames · v4.3 update",
                src: `${media}/hf-copy-update.webp`,
                alt: "Beacon Deploy release card updated in HyperFrames to v4.3 Instant global rollbacks with 24 ms edge latency",
                width: 1280,
                height: 720,
              },
              {
                label: "Remotion · v4.3 update",
                src: `${media}/remotion-copy-update.webp`,
                alt: "The same Beacon Deploy v4.3 release card rendered in Remotion with Zod-validated input props",
                width: 1280,
                height: 720,
              },
            ]}
          />
          <div className="grid gap-3 md:grid-cols-2">
            <pre className={diffBox}>
              <code>{`# HyperFrames CLI (--variables)
hyperframes render \\
  --variables '{"version":"v4.3",
    "headline":"Instant global rollbacks",
    "latency":"24 ms"}' \\
  --strict-variables -o v43.mp4`}</code>
            </pre>
            <pre className={diffBox}>
              <code>{`# Remotion CLI (Zod-validated --props)
remotion render src/index.ts ReleaseCard \\
  --props '{"version":"v4.3",
    "headline":"Instant global rollbacks",
    "latency":"24 ms"}' v43.mp4`}</code>
            </pre>
          </div>
        </div>
      </div>

      <div
        className={beside + " border-t border-[var(--b-border-subtle)] pt-8"}
      >
        <div className={column}>
          <h3 className={subheading}>
            2. Shifting timing without breaking downstream beats
          </h3>
          <p className={body}>
            <strong>
              Relative timeline labels make late pacing tweaks calmer in
              HyperFrames.
            </strong>{" "}
            Moving the <code>metrics</code> label back one second and widening
            the stagger automatically pushes the rollout bar downstream, because
            GSAP anchors it to <code>metrics+=1.5</code>. Studio also lets you
            adjust clips visually on a timeline.
          </p>
          <p className={body}>
            In Remotion, everything derives from the frame counter. If you wrote
            hardcoded frame numbers, holding an opening beat forces a ripple of
            manual arithmetic. Grouping scenes in <code>&lt;Series&gt;</code> or
            passing shared timing props avoids that drift, at the cost of
            designing for it upfront.
          </p>
        </div>
        <div className="grid min-w-0 gap-4">
          <ImageRow
            beside
            images={[
              {
                label: "Original 7 s timing (at 2.6 s)",
                src: `${media}/hf-card-frame-26.webp`,
                alt: "Original 7-second release card at 2.6 seconds showing all three metric cards already on screen",
                width: 1280,
                height: 720,
              },
              {
                label: "Extended 8 s timing (at 2.6 s)",
                src: `${media}/hf-timing-8s-frame-26.webp`,
                alt: "Extended 8-second release card at 2.6 seconds holding the headline longer before the metric cards appear",
                width: 1280,
                height: 720,
              },
            ]}
          />
          <div className="grid gap-3 md:grid-cols-2">
            <pre className={diffBox}>
              <code>{`# HyperFrames (index.html)
- data-duration="7"
+ data-duration="8"
- .addLabel("metrics", 1.6)
+ .addLabel("metrics", 2.6)
- "metrics+=0.25" / "metrics+=0.50"
+ "metrics+=0.50" / "metrics+=1.00"`}</code>
            </pre>
            <pre className={diffBox}>
              <code>{`# Remotion (src/Root.tsx)
- durationInFrames={210}
+ durationInFrames={240}
  defaultProps={{
-   metricStartSec: 1.6,
-   metricStaggerSec: 0.25,
+   metricStartSec: 2.6,
+   metricStaggerSec: 0.5,
  }}`}</code>
            </pre>
          </div>
        </div>
      </div>

      <div
        className={beside + " border-t border-[var(--b-border-subtle)] pt-8"}
      >
        <div className={column}>
          <h3 className={subheading}>
            3. Reformatting from 16:9 desktop to 9:16 vertical
          </h3>
          <p className={body}>
            <strong>
              Remotion handles multi-aspect deliverables more cleanly from one
              entry point.
            </strong>{" "}
            Adding a second <code>&lt;Composition&gt;</code> in{" "}
            <code>Root.tsx</code> lets the same React component read{" "}
            <code>useVideoConfig()</code> and stack the cards vertically, so
            widescreen and mobile cuts stay in sync in Studio and CI.
          </p>
          <p className={body}>
            HyperFrames shines on the CSS side: one{" "}
            <code>@media (max-aspect-ratio: 1/1)</code> block stacks the grid
            with zero JavaScript branching. However, its linter enforces one
            root <code>index.html</code> per project and CLI{" "}
            <code>--resolution</code> only scales within the same aspect ratio,
            so switching from 16:9 to 9:16 means updating viewport, body and{" "}
            <code>data-width</code>/<code>data-height</code> or keeping a
            separate project folder.
          </p>
        </div>
        <div className="grid min-w-0 gap-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="mx-auto w-full max-w-[260px]">
              <ClipFigure
                clip={{
                  src: `${media}/hf-vertical.mp4`,
                  poster: `${media}/hf-vertical.webp`,
                  width: 720,
                  height: 1280,
                  alt: "Beacon Deploy release card reformatted to 9:16 vertical in HyperFrames with stacked metric cards",
                  caption: "HyperFrames · 9:16 vertical",
                }}
              />
            </div>
            <div className="mx-auto w-full max-w-[260px]">
              <ClipFigure
                clip={{
                  src: `${media}/remotion-vertical.mp4`,
                  poster: `${media}/remotion-vertical.webp`,
                  width: 720,
                  height: 1280,
                  alt: "Beacon Deploy release card reformatted to 9:16 vertical in Remotion from the shared ReleaseCard component",
                  caption: "Remotion · 9:16 vertical",
                }}
              />
            </div>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <pre className={diffBox}>
              <code>{`# HyperFrames (vertical index.html)
- html, body { width: 1280px; height: 720px; }
+ html, body { width: 720px; height: 1280px; }
- data-width="1280" data-height="720"
+ data-width="720" data-height="1280"
/* @media (max-aspect-ratio: 1/1) stacks */`}</code>
            </pre>
            <pre className={diffBox}>
              <code>{`# Remotion (src/Root.tsx)
+ <Composition
+   id="ReleaseCardVertical"
+   component={ReleaseCard}
+   width={720} height={1280}
+   durationInFrames={210} fps={30}
+ />`}</code>
            </pre>
          </div>
        </div>
      </div>
    </section>
  );
}
