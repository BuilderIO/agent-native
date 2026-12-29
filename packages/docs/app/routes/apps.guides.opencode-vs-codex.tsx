// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { data, useLoaderData } from "react-router";

import { openCodeVsCodex } from "../components/store-site/guides/versus/opencode-vs-codex";
import { OpenCodeCodexPlans } from "../components/store-site/opencode-codex-plans";
import { storeRequestEnabled } from "../components/store-site/store-site-flag";
import { StoreVersus } from "../components/store-site/store-versus";
import { codexGuide } from "../components/store-site/task-pages";
import { versusReport } from "../lib/store-versus.server";

export const meta = () => [
  { title: codexGuide.title + " | Agent-Native" },
  { name: "description", content: codexGuide.description },
];

export const loader = ({ request }: { request: Request }) =>
  storeRequestEnabled(request)
    ? versusReport(openCodeVsCodex)
    : data(null, { status: 404 });

export default function Page() {
  const report = useLoaderData<typeof loader>();
  return report ? (
    <StoreVersus
      {...report}
      afterFeatures={<OpenCodeCodexPlans />}
      afterPerformance={<HarnessBenchmark />}
    />
  ) : (
    <h1>404</h1>
  );
}

function HarnessBenchmark() {
  return (
    <section className="grid gap-8 lg:grid-cols-2">
      <div className="space-y-4">
        <h2 className="text-2xl font-medium tracking-tight">
          Matched model vs model choice on real coding tasks
        </h2>
        <p className="leading-relaxed">
          On the{" "}
          <a
            href="https://www.vals.ai/benchmarks/harness-benchmark"
            target="_blank"
            rel="noreferrer"
            className="underline! underline-offset-4"
          >
            Vals AI harness benchmark
          </a>{" "}
          (155 coding tasks at medium reasoning effort),{" "}
          <strong>
            OpenCode and Codex scored within 1.4 percentage points when locked
            to the same model (GPT-6.2 Sol)
          </strong>
          , a statistical tie within ±3.03% standard error. On that matched run,
          Codex cost about half as much per task and finished roughly a third
          faster. Note that Vals AI tested older harness releases (OpenCode
          1.18.29 and Codex 0.163.0), not current builds.
        </p>
        <p className="leading-relaxed text-[var(--b-text-secondary)]">
          Where OpenCode changes the equation is switching models outside
          OpenAI’s lineup, such as Claude Opus or Gemini, without leaving your
          terminal or desktop workflow.
        </p>
      </div>
      <div className="overflow-x-auto self-start">
        <table className="w-full text-left text-sm tabular-nums">
          <caption className="caption-bottom pt-3 text-left text-xs leading-relaxed text-[var(--b-text-secondary)]">
            Vals AI Harness Benchmark (155 tasks, medium reasoning effort),
            testing older OpenCode 1.18.29 and Codex 0.163.0 builds.
            Matched-model rows use GPT-6.2 Sol in both harnesses; non-OpenAI
            rows show models OpenCode can run that Codex’s OpenAI plans do not
            cover.
          </caption>
          <thead>
            <tr className="border-b border-[var(--b-border-subtle)] text-xs text-[var(--b-text-secondary)]">
              <th className="py-2.5 pr-3 font-medium">
                Comparison &amp; model
              </th>
              <th className="py-2.5 pr-3 font-medium">Agent</th>
              <th className="py-2.5 pr-3 text-right font-medium">Score</th>
              <th className="py-2.5 pr-3 text-right font-medium">Cost/task</th>
              <th className="py-2.5 text-right font-medium">Avg time</th>
            </tr>
          </thead>
          <tbody>
            {(
              [
                [
                  "Matched model · GPT-6.2 Sol",
                  "OpenCode",
                  "60.62%",
                  "$3.18",
                  "25m 49s",
                ],
                [
                  "Matched model · GPT-6.2 Sol",
                  "Codex",
                  "59.28%",
                  "$1.61",
                  "17m 51s",
                ],
                [
                  "Other model · Claude Opus 5.5",
                  "OpenCode",
                  "60.75%",
                  "$24.48",
                  "56m 27s",
                ],
                [
                  "Other model · Gemini 4 Neon",
                  "OpenCode",
                  "53.64%",
                  "$4.73",
                  "22m 06s",
                ],
              ] as const
            ).map(([label, agent, score, cost, dur]) => (
              <tr
                key={label + agent}
                className="border-t border-[var(--b-border-subtle)]"
              >
                <th scope="row" className="py-2.5 pr-3 font-normal">
                  {label}
                </th>
                <td className="py-2.5 pr-3 font-medium">{agent}</td>
                <td className="py-2.5 pr-3 text-right">{score}</td>
                <td className="py-2.5 pr-3 text-right text-[var(--b-text-secondary)]">
                  {cost}
                </td>
                <td className="py-2.5 text-right text-[var(--b-text-secondary)]">
                  {dur}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
