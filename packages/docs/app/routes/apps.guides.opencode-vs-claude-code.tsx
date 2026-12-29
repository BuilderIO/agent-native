// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { IconChevronDown } from "@tabler/icons-react";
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

export function SameModelBenchmark() {
  return (
    <section
      id="same-model-benchmark"
      className="grid gap-8 border-t border-[var(--b-border-subtle)] pt-10 lg:grid-cols-2"
    >
      <div className="grid content-start gap-4">
        <h2 className="m-0 text-2xl font-medium tracking-tight">
          Does the same Claude model score differently?
        </h2>
        <p className="m-0 leading-relaxed">
          Not conclusively. On Claude Opus 5.5 at medium effort, OpenCode
          (60.75%) and Claude Code (58.63%) finished within margin of error, so
          neither harness wins on accuracy.
        </p>
        <p className="m-0 leading-relaxed text-[var(--b-text-secondary)]">
          Average API cost per task was close too ($24.48 vs $26.29). On the
          same Claude model, workflow fit, hooks and provider choice matter more
          than harness score.
        </p>
      </div>
      <div className="grid content-start gap-4">
        <table className="w-full self-start text-left tabular-nums">
          <thead>
            <tr>
              <th className="py-3">Harness</th>
              <th className="text-right">Score</th>
              <th className="text-right">Cost / test (USD)</th>
            </tr>
          </thead>
          <tbody>
            {[
              ["OpenCode", "60.75%", "$24.48"],
              ["Claude Code", "58.63%", "$26.29"],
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
        <details className="group border-t border-[var(--b-border-subtle)] pt-3 text-sm text-[var(--b-text-secondary)]">
          <summary className="flex cursor-pointer list-none items-center gap-1.5 font-medium text-[var(--b-text-primary)] [&::-webkit-details-marker]:hidden">
            Benchmark method and margin of error
            <IconChevronDown
              size={16}
              aria-hidden
              className="shrink-0 transition-transform group-open:rotate-180"
            />
          </summary>
          <p className="m-0 mt-2 leading-relaxed">
            Source:{" "}
            <a
              href="https://www.vals.ai/benchmarks/harness-benchmark"
              target="_blank"
              rel="noreferrer"
              className="underline! underline-offset-4"
            >
              Vals AI harness benchmark
            </a>{" "}
            (December 2026, 155 coding tasks, Claude Opus 5.5 at medium effort
            in stock harnesses without extensions: OpenCode 1.18.29 at 60.75% ±
            3.26% and Claude Code 2.1.332 at 58.63% ± 3.37%). Standard errors
            overlap by over four percentage points. Cost is average API spend
            per test in USD.
          </p>
        </details>
      </div>
    </section>
  );
}
