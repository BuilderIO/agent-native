import { useT, useOptionalLocale } from "@agent-native/core/client/i18n";

import { BesideTable } from "./store-beside-table";
import { ChartMark } from "./store-chart-tooltip";

// Median totals and their actual cached inputs. Elapsed time has its own median.
// Source: scripts/store-evidence/fieldwork/opencode-pi/runs.csv
const tasks = [
  {
    messageKey: "store.howto.openCodePi.search",
    runs: [
      ["OpenCode", 25460, 17850, 24.5],
      ["Pi", 9867, 6183, 24.9],
    ],
  },
  {
    messageKey: "store.howto.openCodePi.bugs",
    runs: [
      ["OpenCode", 48338, 41237, 31.6],
      ["Pi", 18122, 13887, 32.9],
    ],
  },
  {
    messageKey: "store.howto.openCodePi.api",
    runs: [
      ["OpenCode", 46248, 36966, 56.3],
      ["Pi", 26347, 18730, 61.3],
    ],
  },
] as const;
const max = Math.max(
  ...tasks.flatMap((task) => task.runs.map((row) => row[1])),
);

export function OpenCodePiTokens() {
  const t = useT();
  const locale = useOptionalLocale()?.locale ?? "en-US";
  const count = (n: number) => n.toLocaleString(locale);
  return (
    <BesideTable
      fits
      lead={
        <div className="space-y-4">
          <h2 className="text-2xl font-semibold">
            {t("store.howto.openCodePi.tokenTitle")}
          </h2>
          <p>
            <strong>{t("store.howto.openCodePi.tokenWinner")}</strong>{" "}
            {t("store.howto.openCodePi.tokenTests")}
          </p>
          <p>{t("store.howto.openCodePi.tokenCost")}</p>
        </div>
      }
    >
      <div className="grid min-w-0 gap-5">
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          <span>
            <span className="inline-block size-3 rounded-sm bg-sky-600" />{" "}
            {t("store.howto.openCodePi.fresh")}
          </span>
          <span>
            <span className="inline-block size-3 rounded-sm bg-sky-200" />{" "}
            {t("store.howto.openCodePi.cached")}
          </span>
        </div>
        {tasks.map(({ messageKey, runs }) => (
          <div key={messageKey}>
            <h3 className="mb-1 text-base font-semibold">{t(messageKey)}</h3>
            {runs.map(([app, total, cached, seconds]) => {
              const time = seconds.toFixed(1) + " s";
              return (
                <ChartMark
                  key={app}
                  className="grid w-full grid-cols-[5em_minmax(0,1fr)_4.4em_3.6em] items-center gap-1 py-2 text-sm tabular-nums"
                  label={[
                    app,
                    count(total) + " " + t("store.howto.openCodePi.tokens"),
                    t("store.howto.openCodePi.fresh") +
                      " " +
                      count(total - cached),
                    t("store.howto.openCodePi.cached") + " " + count(cached),
                    time,
                  ].join(", ")}
                  tip={{
                    title: app,
                    value:
                      count(total) + " " + t("store.howto.openCodePi.tokens"),
                    rows: [
                      {
                        name: t("store.howto.openCodePi.fresh"),
                        value: count(total - cached),
                        swatch: { className: "bg-sky-600" },
                      },
                      {
                        name: t("store.howto.openCodePi.cached"),
                        value: count(cached),
                        swatch: { className: "bg-sky-200" },
                      },
                      { name: t("store.howto.openCodePi.time"), value: time },
                    ],
                  }}
                >
                  <span>{app}</span>
                  <span
                    className="flex h-4 overflow-hidden rounded-sm"
                    style={{ width: (100 * total) / max + "%" }}
                  >
                    <span
                      className="bg-sky-600"
                      style={{ width: (100 * (total - cached)) / total + "%" }}
                    />
                    <span className="grow bg-sky-200" />
                  </span>
                  <span className="text-end">{count(total)}</span>
                  <span className="text-end">{time}</span>
                </ChartMark>
              );
            })}
          </div>
        ))}
        <details className="text-sm leading-relaxed">
          <summary className="cursor-pointer">
            {t("store.howto.openCodePi.measurement")}
          </summary>
          <p className="mt-2">{t("store.howto.openCodePi.measurementBody")}</p>
          <p className="mt-2">
            {t("store.howto.openCodePi.subscription")}{" "}
            <a
              className="underline"
              href="https://github.com/BuilderIO/agent-native/tree/main/packages/docs/scripts/store-evidence/fieldwork/opencode-pi"
              target="_blank"
              rel="noopener noreferrer"
            >
              {t("store.howto.openCodePi.results")}
            </a>
            .
          </p>
        </details>
      </div>
    </BesideTable>
  );
}
export function HarnessComparison() {
  const t = useT();
  const [before, after] = t("store.howto.openCodePi.result").split(
    "@benchmark",
  );
  return (
    <section className="grid gap-8 lg:grid-cols-2">
      <div className="space-y-4">
        <h2 className="text-2xl font-medium tracking-tight">
          {t("store.howto.openCodePi.benchmark")}
        </h2>
        <p className="leading-relaxed">
          {before}
          <a
            href="https://www.vals.ai/benchmarks/harness-benchmark"
            target="_blank"
            rel="noreferrer"
            className="underline! underline-offset-4"
          >
            {t("store.howto.openCodePi.vals")}
          </a>
          {after}
        </p>
        <p className="leading-relaxed text-[var(--b-text-secondary)]">
          {t("store.howto.openCodePi.advice")}
        </p>
      </div>
      <table className="w-full self-start text-start tabular-nums">
        <caption className="caption-bottom pt-3 text-start text-sm leading-relaxed text-[var(--b-text-secondary)]">
          {t("store.howto.openCodePi.caption")}
        </caption>
        <thead>
          <tr>
            <th className="py-3">{t("store.howto.openCodePi.model")}</th>
            <th className="text-end">OpenCode</th>
            <th className="text-end">Pi</th>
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
              <td className="text-end">{openCode}%</td>
              <td className="text-end">{pi}%</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
