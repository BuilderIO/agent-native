// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { data, useLoaderData } from "react-router";

import { openCodeVsClaudeCode } from "../components/store-site/guides/versus/opencode-vs-claude-code";
import { storeRequestEnabled } from "../components/store-site/store-site-flag";
import { StoreVersus } from "../components/store-site/store-versus";
import { openCodeClaudeGuide } from "../components/store-site/task-pages";
import { versusReport } from "../lib/store-versus.server";

export const meta = () => [
  { title: openCodeClaudeGuide.title + " | Agent-Native" },
  { name: "description", content: openCodeClaudeGuide.description },
];

export const loader = ({ request }: { request: Request }) =>
  storeRequestEnabled(request)
    ? versusReport(openCodeVsClaudeCode)
    : data(null, { status: 404 });

export default function Page() {
  const report = useLoaderData<typeof loader>();
  return report ? (
    <StoreVersus {...report} afterFeatures={<SameModelBenchmark />} />
  ) : (
    <h1>404</h1>
  );
}

function SameModelBenchmark() {
  return (
    <section className="grid gap-8 border-t border-[var(--b-border-subtle)] pt-10 lg:grid-cols-2">
      <div className="grid content-start gap-4">
        <h2 className="m-0 text-2xl font-medium tracking-tight">
          Does the same Claude model score differently?
        </h2>
        <p className="m-0 leading-relaxed">
          Not conclusively. In the{" "}
          <a
            href="https://www.vals.ai/benchmarks/harness-benchmark"
            target="_blank"
            rel="noreferrer"
            className="underline! underline-offset-4"
          >
            Vals AI harness benchmark
          </a>
          , Claude Opus 5.5 at medium effort scored 60.75% (±3.26%) in OpenCode
          and 58.63% (±3.37%) in Claude Code across 155 coding tasks. Because
          the standard errors overlap by more than four percentage points, the
          2.1-point gap does not establish an accuracy winner.
        </p>
        <p className="m-0 leading-relaxed text-[var(--b-text-secondary)]">
          Average API cost per test was also close on the same model ($24.48 per
          test in OpenCode vs $26.29 per test in Claude Code). On Claude Opus,
          workflow fit, hooks and provider flexibility matter more than raw
          harness score.
        </p>
      </div>
      <table className="w-full self-start text-left tabular-nums">
        <caption className="caption-bottom pt-3 text-left text-sm leading-relaxed text-[var(--b-text-secondary)]">
          Claude Opus 5.5 (Medium) across 155 coding tasks in stock harnesses
          without extensions. Vals AI tested OpenCode 1.18.29 and Claude Code
          2.1.332 (December 2026). Standard error (± SE) overlaps across both
          rows; cost is average API spend per test in USD.
        </caption>
        <thead>
          <tr>
            <th className="py-3">Harness</th>
            <th className="text-right">Score (± SE)</th>
            <th className="text-right">Cost / test (USD)</th>
          </tr>
        </thead>
        <tbody>
          {[
            ["OpenCode (1.18.29)", "60.75% ± 3.26%", "$24.48"],
            ["Claude Code (2.1.332)", "58.63% ± 3.37%", "$26.29"],
          ].map(([harness, score, cost]) => (
            <tr
              key={harness}
              className="border-t border-[var(--b-border-subtle)]"
            >
              <th scope="row" className="py-3 font-normal">
                {harness}
              </th>
              <td className="text-right">{score}</td>
              <td className="text-right">{cost}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
