import { BesideTable } from "./store-beside-table";
// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { ChartMark } from "./store-chart-tooltip";

// Median totals and their actual cached inputs. Elapsed time has its own median.
// Source: scripts/store-evidence/fieldwork/opencode-pi/runs.csv
const tasks = [
  {
    name: "Add live search to a record collection",
    runs: [
      ["OpenCode", 25460, 17850, 24.5],
      ["Pi", 9867, 6183, 24.9],
    ],
  },
  {
    name: "Fix three checkout bugs and add tests",
    runs: [
      ["OpenCode", 48338, 41237, 31.6],
      ["Pi", 18122, 13887, 32.9],
    ],
  },
  {
    name: "Add reading status to the API, page and CSV",
    runs: [
      ["OpenCode", 46248, 36966, 56.3],
      ["Pi", 26347, 18730, 61.3],
    ],
  },
] as const;
const max = Math.max(
  ...tasks.flatMap((task) => task.runs.map((row) => row[1])),
);
const count = (n: number) => n.toLocaleString("en-US");

export function OpenCodePiTokens() {
  return (
    <BesideTable
      fits
      lead={
        <div className="space-y-4">
          <h2 className="text-2xl font-semibold">Does Pi use fewer tokens?</h2>
          <p>
            <strong>
              Pi used 43% to 63% fewer tokens on these three tasks.
            </strong>{" "}
            Both apps passed every check on the first request. Adding search
            took about 25 seconds in either app.
          </p>
          <p>
            Most of the difference came from cached input. A provider can charge
            less for that repeated text, so the bars won’t tell you how much
            money you’d save.
          </p>
        </div>
      }
    >
      <div className="grid min-w-0 gap-5">
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          <span>
            <span className="inline-block size-3 rounded-sm bg-sky-600" /> New
            input and output
          </span>
          <span>
            <span className="inline-block size-3 rounded-sm bg-sky-200" />{" "}
            Cached input
          </span>
        </div>
        {tasks.map(({ name, runs }) => (
          <div key={name}>
            <h3 className="mb-1 text-base font-semibold">{name}</h3>
            {runs.map(([app, total, cached, seconds]) => {
              const time = seconds.toFixed(1) + " s";
              return (
                <ChartMark
                  key={app}
                  className="grid w-full grid-cols-[5em_minmax(0,1fr)_4.4em_3.6em] items-center gap-1 py-2 text-sm tabular-nums"
                  label={
                    app +
                    ", " +
                    count(total) +
                    " tokens, " +
                    count(total - cached) +
                    " new input and output, " +
                    count(cached) +
                    " cached input, " +
                    time
                  }
                  tip={{
                    title: app,
                    value: count(total) + " tokens",
                    rows: [
                      {
                        name: "New input and output",
                        value: count(total - cached),
                        swatch: { className: "bg-sky-600" },
                      },
                      {
                        name: "Cached input",
                        value: count(cached),
                        swatch: { className: "bg-sky-200" },
                      },
                      { name: "Time", value: time },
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
            How we measured time and tokens
          </summary>
          <p className="mt-2">
            OpenCode 2.7.0 and Pi 1.12.0 ran in the terminal with GPT-6.3 Astra
            at medium effort. Each got the same request on a fresh copy of each
            project three times. The bars show median totals, including cached
            input. Times are separate medians. Pi used between 25,002 and 41,141
            tokens on the reading list. The cached portion of each bar comes
            from the run with the median total.
          </p>
          <p className="mt-2">
            These were small projects on a subscription.{" "}
            <a
              className="underline"
              href="https://github.com/BuilderIO/agent-native/tree/main/packages/docs/scripts/store-evidence/fieldwork/opencode-pi"
              target="_blank"
              rel="noopener noreferrer"
            >
              See the prompts and all 18 results
            </a>
            .
          </p>
        </details>
      </div>
    </BesideTable>
  );
}
