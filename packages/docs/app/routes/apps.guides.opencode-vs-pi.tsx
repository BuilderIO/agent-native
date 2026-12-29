// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { data, useLoaderData } from "react-router";

import { openCodeVsPi } from "../components/store-site/guides/versus/opencode-vs-pi";
import { OpenCodePiTokens } from "../components/store-site/opencode-pi-tokens";
import { storeRequestEnabled } from "../components/store-site/store-site-flag";
import { StoreVersus } from "../components/store-site/store-versus";
import { piGuide } from "../components/store-site/task-pages";
import { versusReport } from "../lib/store-versus.server";
export const meta = () => [
  { title: piGuide.title + " | Agent-Native" },
  { name: "description", content: piGuide.description },
];
export const loader = ({ request }: { request: Request }) =>
  storeRequestEnabled(request)
    ? versusReport(openCodeVsPi)
    : data(null, { status: 404 });
export default function Page() {
  const report = useLoaderData<typeof loader>();
  return report ? (
    <StoreVersus
      {...report}
      afterFeatures={<OpenCodePiTokens />}
      afterPerformance={<HarnessComparison />}
    />
  ) : (
    <h1>404</h1>
  );
}

function HarnessComparison() {
  return (
    <section className="grid gap-8 lg:grid-cols-2">
      <div className="space-y-4">
        <h2 className="text-2xl font-medium tracking-tight">
          Does the same model code better in one agent?
        </h2>
        <p className="leading-relaxed">
          It depends on the model. In the{" "}
          <a
            href="https://www.vals.ai/benchmarks/harness-benchmark"
            target="_blank"
            rel="noreferrer"
            className="underline! underline-offset-4"
          >
            Vals AI harness benchmark
          </a>
          , Claude Opus scored higher in Pi. GPT and Gemini scored higher in
          OpenCode. The biggest gap was under three percentage points.
        </p>
        <p className="leading-relaxed text-[var(--b-text-secondary)]">
          If you already have a favorite model, the way you plan and review
          changes may matter more than that small difference.
        </p>
      </div>
      <table className="w-full self-start text-left tabular-nums">
        <caption className="caption-bottom pt-3 text-left text-sm leading-relaxed text-[var(--b-text-secondary)]">
          Overall scores across 155 coding tasks at medium reasoning effort.
          Vals AI used OpenCode 1.18.29 and Pi 1.5.0.
        </caption>
        <thead>
          <tr>
            <th className="py-3">Model</th>
            <th className="text-right">OpenCode</th>
            <th className="text-right">Pi</th>
          </tr>
        </thead>
        <tbody>
          {[
            ["Claude Opus 5.5", 60.75, 63.6],
            ["GPT-6.2 Sol", 60.62, 58.29],
            ["Gemini 4 Neon", 53.64, 53.01],
          ].map(([name, openCode, pi]) => (
            <tr key={name} className="border-t border-[var(--b-border-subtle)]">
              <th scope="row" className="py-3 font-normal">
                {name}
              </th>
              <td className="text-right">{openCode}%</td>
              <td className="text-right">{pi}%</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
