// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { useState } from "react";

import { ClipFigure } from "./guides/studies";
import { BesideTable } from "./store-beside-table";
import { ImageRow } from "./store-image-row";

const media = "/store-preview/guides/hyperframes-vs-remotion";
const projectsUrl =
  "https://github.com/BuilderIO/agent-native/tree/main/packages/docs/scripts/store-evidence/fieldwork/hyperframes-remotion/projects";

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

const hyperframesSnippet = `<!-- projects/hyperframes/card/index.html (1 file, 220 lines) -->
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
    {"id":"subtitle","type":"string","label":"Subtitle","default":"Edge traffic shifts automatically as health checks pass."},
    {"id":"latency","type":"string","label":"p95 Latency","default":"38 ms"},
    {"id":"latencySub","type":"string","label":"Latency Sublabel","default":"Down from 64 ms in v4.1"}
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

const remotionSnippet = `// projects/remotion/src/ReleaseCard.tsx + Root.tsx (3 files, 405 lines)
export const ReleaseCardSchema = z.object({
  version: z.string(),
  headline: z.string(),
  subtitle: z.string(),
  latency: z.string(),
  latencySub: z.string(),
  metricStartSec: z.number(),
  metricStaggerSec: z.number(),
  rolloutOffsetSec: z.number(),
});

export const ReleaseCard: React.FC<ReleaseCardProps> = ({
  version, headline, subtitle, latency, latencySub,
  metricStartSec, metricStaggerSec, rolloutOffsetSec,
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
    tier: "Solo or company up to 3 people",
    hf: "$0 locally (unlimited)",
    remotion: "$0 Free License (unlimited commercial)",
  },
  {
    tier: "Company of 4+ making videos",
    hf: "$0 locally (Studio Pro $25/mo optional)",
    remotion: "$25/mo per Creator seat (headcount triggers license)",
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
    tier: "Tested 4.0 vs upcoming 5.0 terms",
    hf: "No headcount cap or usage reporting locally",
    remotion:
      "Tested 4.0.552 counts company employees (4+); upcoming 5.0 explicitly counts contractors, freelancers and founders and adds Automators usage reporting",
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
                  Company headcount is often the fastest way to decide between
                  them.
                </strong>{" "}
                Both tools cost nothing locally for solo builders, non-profits
                and for-profit companies of up to three people. At four people
                across the company, the economics split sharply.
              </p>
              <p className={body}>
                HyperFrames’ engine and CLI are Apache 2.0, so a company of any
                size can run local or self-hosted renders without license fees.
                HeyGen charges only if you add optional Studio cloud exports or
                AI generation credits ($25/mo Pro or $59/mo Max).
              </p>
              <p className={body}>
                In tested Remotion 4.0.552, company headcount (not how many
                engineers touch video) determines when a Company License is
                required. Once a for-profit organization reaches four people,
                Creator seats are $25/mo each and automated pipelines cost $0.01
                per render ($100/mo minimum) on top of AWS or cloud compute.
                When teams upgrade to upcoming Remotion 5.0, contractors,
                freelancers and founders explicitly count toward the four-person
                threshold and Automators must report render usage.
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
            <p className={body}>
              Both complete runnable projects are committed in our fieldwork
              folder so you can inspect every line and re-render locally:{" "}
              <a href={projectsUrl} target="_blank" rel="noopener noreferrer">
                HyperFrames and Remotion source projects
              </a>
              .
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
                : "Complete composition splits across src/index.ts, src/Root.tsx and src/ReleaseCard.tsx (405 lines total) with Zod prop validation and three registered compositions."}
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
            catch typos), or edit DOM text directly in Studio’s canvas.
          </p>
          <p className={body}>
            In Remotion 4.0.552, you pass JSON through <code>--props</code>{" "}
            against a Zod schema. Remotion Studio supports direct canvas editing
            (drag, resize, rotate and inline text) on supported interactive
            components that write back to source, while prop-driven templates
            like this release card edit their structured fields in the
            right-hand Schema panel so CI contracts stay intact.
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
    "subtitle":"Traffic shifts back automatically when error rates spike.",
    "latency":"24 ms",
    "latencySub":"Down from 38 ms in v4.2"}' \\
  --strict-variables -o v43.mp4`}</code>
            </pre>
            <pre className={diffBox}>
              <code>{`# Remotion CLI (Zod-validated --props)
remotion render src/index.ts ReleaseCard \\
  --props '{"version":"v4.3",
    "headline":"Instant global rollbacks",
    "subtitle":"Traffic shifts back automatically when error rates spike.",
    "latency":"24 ms",
    "latencySub":"Down from 38 ms in v4.2"}' \\
  v43.mp4`}</code>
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
            Moving the <code>metrics</code> label from <code>1.6</code> to{" "}
            <code>2.6</code>, widening card offsets to{" "}
            <code>metrics+=0.50</code> and <code>metrics+=1.00</code>, and
            shifting the rollout anchor from <code>metrics+=1.0</code> to{" "}
            <code>metrics+=1.5</code> keeps the downstream progress bar aligned
            without recalculating absolute timestamps.
          </p>
          <p className={body}>
            In Remotion, everything derives from the frame counter. If you wrote
            hardcoded frame numbers, holding an opening beat forces manual
            arithmetic across later tweens. Grouping scenes in{" "}
            <code>&lt;Series&gt;</code> or passing shared timing props (
            <code>metricStartSec</code>, <code>metricStaggerSec</code>,{" "}
            <code>rolloutOffsetSec</code>) avoids that drift when designed
            upfront.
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
              <code>{`# HyperFrames (timing-8s/index.html)
- data-duration="7"
+ data-duration="8"
- .addLabel("metrics", 1.6)
+ .addLabel("metrics", 2.6)
- "metrics+=0.25" / "metrics+=0.50"
+ "metrics+=0.50" / "metrics+=1.00"
- .addLabel("rollout", "metrics+=1.0")
+ .addLabel("rollout", "metrics+=1.5")`}</code>
            </pre>
            <pre className={diffBox}>
              <code>{`# Remotion (src/Root.tsx)
- durationInFrames={210}
+ durationInFrames={240}
  defaultProps={{
-   metricStartSec: 1.6,
-   metricStaggerSec: 0.25,
-   rolloutOffsetSec: 1.0,
+   metricStartSec: 2.6,
+   metricStaggerSec: 0.5,
+   rolloutOffsetSec: 1.5,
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
            with zero JavaScript branching. CLI <code>--resolution</code> only
            scales within the same aspect ratio. You can render a second HTML
            file in the same folder with <code>-c vertical.html</code> without{" "}
            <code>--strict</code>, though <code>hyperframes lint</code> flags{" "}
            <code>multiple_root_compositions</code> when two root HTML files
            declare <code>data-composition-id</code>, so clean lint setups place
            the vertical file in a subfolder or separate project directory.
          </p>
        </div>
        <div className="grid min-w-0 gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid min-w-0 gap-2">
              <p className="m-0 text-xs font-medium text-[var(--b-text-secondary)]">
                HyperFrames · 9:16 vertical (720×1280)
              </p>
              <ClipFigure
                clip={{
                  src: `${media}/hf-vertical.mp4`,
                  poster: `${media}/hf-vertical.webp`,
                  width: 720,
                  height: 1280,
                  alt: "Vertical 9:16 Beacon Deploy release card rendered in HyperFrames with stacked metric cards",
                }}
              />
            </div>
            <div className="grid min-w-0 gap-2">
              <p className="m-0 text-xs font-medium text-[var(--b-text-secondary)]">
                Remotion · 9:16 vertical (720×1280)
              </p>
              <ClipFigure
                clip={{
                  src: `${media}/remotion-vertical.mp4`,
                  poster: `${media}/remotion-vertical.webp`,
                  width: 720,
                  height: 1280,
                  alt: "Vertical 9:16 Beacon Deploy release card rendered in Remotion from the shared React component",
                }}
              />
            </div>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <pre className={diffBox}>
              <code>{`# HyperFrames (vertical/index.html)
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
