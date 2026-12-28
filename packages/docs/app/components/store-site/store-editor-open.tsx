import { TimeBar } from "./store-editor-timing";
import { desktopEditors, editorLaunchNote } from "./store-performance-reading";
import { evidenceUrl } from "./store-photo-report-data";

const copy = {
  title: "Time to readable text", // i18n-ignore: English-only benchmark article.
  result:
    "In all eight rounds, Lapce, Zed and CodeEdit each showed the first lines before VS Code did. Even the closest gap was over half a second. Lapce and Zed were too close to call.",
  scale: "Median time to readable text · Shorter bars are faster",
  method:
    "After one warm-up, we opened the same 1.8 MiB YAML file eight times per app on an M2 Pro. Each range runs from the last check with no window or a blank document to the first screenshot showing both YAML keys.",
  source: "See all 32 launches and first runs",
};

export const editorOpenMethod = copy.method + " " + editorLaunchNote;

const rows = desktopEditors
  .map(({ name, low, high }) => ({
    name,
    low: Math.floor(low),
    high: Math.ceil(high),
  }))
  .sort((a, b) => a.low - b.low);
// Seconds, because the slowest app took more than one. Each range is rounded outward.
const seconds = (low: number, high: number) =>
  `${(Math.floor(low / 10) / 100).toFixed(2)}–${(Math.ceil(high / 10) / 100).toFixed(2)} s`;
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
      <figure data-chart className="m-0 min-w-0">
        <figcaption className="mb-3 text-sm text-[var(--b-text-secondary)]">
          {copy.scale}
        </figcaption>
        {rows.map(({ name, low, high }) => (
          <div
            key={name}
            className="grid grid-cols-[5rem_1fr_7rem] items-center gap-2 border-t border-[var(--b-border-subtle)] py-3 text-sm"
          >
            <span>{name}</span>
            <TimeBar
              task={copy.title}
              app={name}
              time={seconds(low, high)}
              color="bg-sky-300"
            >
              {/* Solid to the earliest the text could have shown, faint to the latest. */}
              <span className="flex h-2 overflow-hidden rounded-sm bg-white/10">
                <span
                  className="h-full bg-sky-300"
                  style={{ width: (low / end) * 100 + "%" }}
                />
                <span
                  className="h-full bg-sky-300/40"
                  style={{ width: ((high - low) / end) * 100 + "%" }}
                />
              </span>
            </TimeBar>
            <span className="text-end tabular-nums">{seconds(low, high)}</span>
          </div>
        ))}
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
