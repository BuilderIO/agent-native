import launches from "../../../scripts/store-evidence/editors/readable/trials.json";
import { evidenceUrl } from "./store-photo-report-data";

const copy = {
  title: "How soon can you read a large file?", // i18n-ignore: English-only benchmark article.
  result:
    "Lapce and Zed both showed the first lines in about a quarter of a second. Their ranges overlap, so we couldn’t pick a winner. CodeEdit took about half a second and VS Code just over a second.",
  scale: "Median time to readable text · Lower is faster",
  method:
    "All 32 launches displayed the expected text. We opened the same 1.8 MiB YAML file eight times per app on an M2 Pro after one warm-up each. Each band brackets the moment text appeared between screen captures. We didn’t time when typing became possible.",
  source: "See all 32 launches and first runs",
};

function middle(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  const lower = sorted.at(3);
  const upper = sorted.at(4);
  if (sorted.length !== 8 || lower === undefined || upper === undefined)
    throw new Error("Expected eight measured launches");
  return (lower + upper) / 2;
}

const rows = Object.entries(launches).map(([name, runs]) => ({
  name,
  low: Math.floor(middle(runs.map((r) => r.low))),
  high: Math.ceil(middle(runs.map((r) => r.high))),
}));
const end = Math.ceil(Math.max(...rows.map((r) => r.high)) / 100) * 100;

export function EditorOpen() {
  return (
    <article className="grid min-w-0 gap-5 border-t border-[var(--b-border-default)] py-8 md:grid-cols-[2fr_3fr] md:gap-x-10 lg:gap-x-16">
      <div>
        <h3 className="m-0 text-xl font-medium tracking-tight">{copy.title}</h3>
        <p className="mt-3 mb-0 leading-relaxed text-[var(--b-text-secondary)]">
          {copy.result}
        </p>
      </div>
      <figure className="m-0 min-w-0">
        <figcaption className="mb-3 text-sm text-[var(--b-text-secondary)]">
          {copy.scale}
        </figcaption>
        {rows.map(({ name, low, high }) => (
          <div
            key={name}
            className="grid grid-cols-[5rem_1fr_7rem] items-center gap-2 border-t border-[var(--b-border-subtle)] py-3 text-sm"
          >
            <span>{name}</span>
            <span aria-hidden className="relative h-2 rounded-sm bg-white/10">
              <span
                className="absolute h-full rounded-sm bg-sky-300"
                style={{
                  left: (low / end) * 100 + "%",
                  width: ((high - low) / end) * 100 + "%",
                }}
              />
            </span>
            <span className="text-end tabular-nums">
              {low}–{high} ms
            </span>
          </div>
        ))}
        <p className="mt-3 text-sm leading-relaxed text-[var(--b-text-secondary)]">
          {copy.method}
        </p>
        <a
          className="text-sm underline underline-offset-4"
          href={evidenceUrl.replace(
            "/README.md",
            "/editors/readable/README.md",
          )}
        >
          {copy.source}
        </a>
      </figure>
    </article>
  );
}
