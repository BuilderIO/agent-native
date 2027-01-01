// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { data, useLoaderData } from "react-router";

import { openCodeVsCodex } from "../components/store-site/guides/versus/opencode-vs-codex";
import {
  timeWidth,
  timingColor,
} from "../components/store-site/store-editor-timing";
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

const sameModel = [
  {
    label: "Time per task",
    runs: [
      { app: "Codex", value: 1071, shown: "17m 51s" },
      { app: "OpenCode", value: 1549, shown: "25m 49s" },
    ],
  },
  {
    label: "API cost per task",
    runs: [
      { app: "Codex", value: 1.61, shown: "$1.61" },
      { app: "OpenCode", value: 3.18, shown: "$3.18" },
    ],
  },
];
const benchmarkRows = [
  ["Codex", "GPT-6.2 Sol", "59.28%", "$1.61", "17m 51s"],
  ["OpenCode", "GPT-6.2 Sol", "60.62%", "$3.18", "25m 49s"],
  ["OpenCode", "Claude Opus 5.5", "60.75%", "$24.48", "56m 27s"],
  ["OpenCode", "Gemini 4 Neon", "53.64%", "$4.73", "22m 06s"],
] as const;

export function HarnessBenchmark() {
  return (
    <section className="grid gap-8 border-t border-[var(--b-border-subtle)] pt-10 lg:grid-cols-2">
      <div className="space-y-4">
        <h2 className="m-0 text-2xl font-medium tracking-tight">
          Same model. Does the app still matter?
        </h2>
        <p className="m-0 leading-relaxed text-[var(--b-text-secondary)]">
          <strong className="font-normal text-[var(--b-text-primary)]">
            Yes. Codex got there sooner.
          </strong>{" "}
          With GPT-6.2 Sol in both, the scores on{" "}
          <a
            href="https://www.vals.ai/benchmarks/harness-benchmark"
            target="_blank"
            rel="noreferrer"
            className="underline! underline-offset-4"
          >
            Vals AI’s coding benchmark
          </a>{" "}
          were close. Codex took{" "}
          <strong className="font-normal text-[var(--b-text-primary)]">
            about 30% less time
          </strong>
          , and at API rates the work cost about half as much. That doesn’t tell
          you how far your ChatGPT plan will stretch.
        </p>
        <p className="m-0 leading-relaxed text-[var(--b-text-secondary)]">
          <strong className="font-normal text-[var(--b-text-primary)]">
            Paying more for a model may not help.
          </strong>{" "}
          In OpenCode, Claude Opus 5.5 scored about the same as GPT-6.2 Sol and
          cost more than seven times as much.
        </p>
        <details className="rounded-lg border border-[var(--b-border-subtle)] bg-[var(--b-bg-secondary)] px-4 py-3 text-sm text-[var(--b-text-secondary)]">
          <summary className="cursor-pointer font-medium text-[var(--b-text-primary)]">
            How Vals AI tested this
          </summary>
          <p className="mt-2.5 mb-0 leading-relaxed">
            Vals AI ran 155 coding tasks at medium reasoning effort. It used
            OpenCode 1.18.29 and Codex 0.163.0, which are older than today’s
            versions.
          </p>
        </details>
      </div>
      <div className="grid content-start gap-8">
        <div className="grid gap-5">
          {sameModel.map(({ label, runs }) => (
            <div key={label} className="grid gap-2">
              <h3 className="m-0 text-sm font-medium">{label}</h3>
              {runs.map(({ app, value, shown }) => (
                <div
                  key={app}
                  className="grid grid-cols-[5rem_minmax(0,1fr)_4rem] items-center gap-3 text-sm tabular-nums"
                >
                  <span>{app}</span>
                  <span className="block h-2 rounded-sm bg-[var(--b-border-subtle)]">
                    <span
                      className={
                        "block h-full rounded-sm " +
                        timingColor(["OpenCode", "Codex"], app)
                      }
                      style={{
                        width: timeWidth(
                          runs.map((run) => run.value),
                          value,
                        ),
                      }}
                    />
                  </span>
                  <span className="text-right">{shown}</span>
                </div>
              ))}
            </div>
          ))}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm tabular-nums">
            <thead>
              <tr className="border-b border-[var(--b-border-subtle)] text-xs text-[var(--b-text-secondary)]">
                <th className="py-2.5 pr-3 font-medium">App</th>
                <th className="py-2.5 pr-3 font-medium">Model</th>
                <th className="py-2.5 pr-3 text-right font-medium">Score</th>
                <th className="py-2.5 pr-3 text-right font-medium">
                  Cost per task
                </th>
                <th className="py-2.5 text-right font-medium">Time per task</th>
              </tr>
            </thead>
            <tbody>
              {benchmarkRows.map(([app, model, score, cost, time]) => (
                <tr
                  key={app + model}
                  className="border-b border-[var(--b-border-subtle)]"
                >
                  <td className="py-2.5 pr-3 font-medium">{app}</td>
                  <td className="py-2.5 pr-3">{model}</td>
                  <td className="py-2.5 pr-3 text-right font-medium">
                    {score}
                  </td>
                  <td className="py-2.5 pr-3 text-right text-[var(--b-text-secondary)]">
                    {cost}
                  </td>
                  <td className="py-2.5 text-right text-[var(--b-text-secondary)]">
                    {time}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
