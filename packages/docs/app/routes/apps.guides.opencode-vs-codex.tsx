// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { data, useLoaderData } from "react-router";

import { openCodeVsCodex } from "../components/store-site/guides/versus/opencode-vs-codex";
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
    <StoreVersus {...report} afterPerformance={<HarnessBenchmark />} />
  ) : (
    <h1>404</h1>
  );
}

const benchmarkRows = [
  ["Matched model · GPT-6.2 Sol", "OpenCode", "60.62%", "$3.18", "25m 49s"],
  ["Matched model · GPT-6.2 Sol", "Codex", "59.28%", "$1.61", "17m 51s"],
  ["Other model · Claude Opus 5.5", "OpenCode", "60.75%", "$24.48", "56m 27s"],
  ["Other model · Gemini 4 Neon", "OpenCode", "53.64%", "$4.73", "22m 06s"],
] as const;

export function HarnessBenchmark() {
  return (
    <section className="grid gap-8 border-t border-[var(--b-border-subtle)] pt-10 lg:grid-cols-2">
      <div className="space-y-4">
        <h2 className="m-0 text-2xl font-medium tracking-tight">
          Matched model vs model choice on real coding tasks
        </h2>
        <p className="m-0 leading-relaxed">
          On the{" "}
          <a
            href="https://www.vals.ai/benchmarks/harness-benchmark"
            target="_blank"
            rel="noreferrer"
            className="underline! underline-offset-4"
          >
            Vals AI harness benchmark
          </a>
          ,{" "}
          <strong>
            OpenCode and Codex finished within 1.4 percentage points when locked
            to the same model (GPT-6.2 Sol)
          </strong>
          . On that matched run, Codex cost about half as much per task and
          finished roughly a third faster.
        </p>
        <p className="m-0 leading-relaxed text-[var(--b-text-secondary)]">
          OpenCode’s advantage is switching to non-OpenAI models such as Claude
          Opus or Gemini in the same workspace without changing tools.
        </p>
        <details className="rounded-lg border border-[var(--b-border-subtle)] bg-[var(--b-bg-secondary)] px-4 py-3 text-sm text-[var(--b-text-secondary)]">
          <summary className="cursor-pointer font-medium text-[var(--b-text-primary)]">
            Methodology and benchmark details
          </summary>
          <p className="mt-2.5 mb-0 leading-relaxed">
            Vals AI evaluated 155 coding tasks at medium reasoning effort on
            older harness releases (OpenCode 1.18.29 and Codex 0.163.0), not
            current builds. Matched-model rows run GPT-6.2 Sol in both
            harnesses; non-OpenAI rows show models OpenCode can run that Codex’s
            OpenAI plans do not cover.
          </p>
        </details>
      </div>
      <div className="overflow-x-auto self-start">
        <table className="w-full text-left text-sm tabular-nums">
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
            {benchmarkRows.map(([label, agent, score, cost, dur]) => (
              <tr
                key={label + agent}
                className="border-b border-[var(--b-border-subtle)]"
              >
                <td className="py-2.5 pr-3">{label}</td>
                <td className="py-2.5 pr-3 font-medium">{agent}</td>
                <td className="py-2.5 pr-3 text-right font-medium">{score}</td>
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
