import comments from "../../../scripts/store-evidence/community/hn90.json";
import reports from "../../../scripts/store-evidence/community/reports.json";
import { evidenceUrl } from "./store-photo-report-data";

const categories = [
  ["positive", "Positive", "bg-emerald-300"],
  ["mixed", "Mixed", "bg-amber-200"],
  ["negative", "Negative", "bg-rose-300"],
] as const;

export function CommunityReports({ app }: { app: string }) {
  return (
    <>
      {app === "photocraft" && <ReportSample app={app} hn />}
      <ReportSample app={app} hn={false} />
    </>
  );
}
function ReportSample({ app, hn }: { app: string; hn: boolean }) {
  const sample = hn
    ? comments.filter((r) => r.sentiment)
    : reports.filter((r) => r.app === app);
  if (!sample.length) return null;
  const counts = categories.map(([value, label, color]) => ({
    value,
    label,
    color,
    count: sample.filter((r) => r.sentiment === value).length,
  }));
  return (
    <div className="mt-5">
      <h3 className="mb-2 text-lg font-medium">
        {hn
          ? "Hacker News · September 20 – December 18, 2026"
          : "Reddit · Hands-on examples"}
      </h3>
      <p className="mb-4 max-w-[76ch] leading-relaxed text-[var(--b-text-secondary)]">
        {hn
          ? "We read 120 comments mentioning PhotoCraft and found 26 people describing their own experience. Some switched for everyday editing. Others reported lag or trouble with tools like color selection."
          : app === "photocraft"
            ? "People described using PhotoCraft for everyday graphics and retouching. The sticking points included moving layers and opening large projects."
            : "Designers described getting usable screens into FigCraft, then discovering differences when they tried to edit components or adjust a layout."}
      </p>
      <div
        className="flex h-2.5 max-w-[42rem] gap-1 overflow-hidden rounded-sm"
        aria-hidden
      >
        {counts.map(({ color, count, value }) => (
          <span key={value} style={{ flex: count }} className={color} />
        ))}
      </div>
      <ul className="mt-3 mb-2 flex list-none flex-wrap gap-x-5 gap-y-1 p-0 text-sm">
        {counts.map(({ value, count, color, label }) => (
          <li key={value} className="flex items-center gap-2">
            <span className={"size-2.5 rounded-sm " + color} aria-hidden />
            {count} {label.toLowerCase()}
          </li>
        ))}
      </ul>
      <p className="m-0 text-sm leading-relaxed text-[var(--b-text-secondary)]">
        {hn
          ? "AI classification of one report per account over 90 days, including early releases. This sample reflects one forum."
          : sample.length +
            " selected reports from three r/ArtCraftAI discussions. These describe specific tasks and can’t predict overall satisfaction."}{" "}
        <a
          className="underline underline-offset-4"
          href={evidenceUrl.replace(
            "/README.md",
            hn ? "/community/hn90.md" : "/community/README.md",
          )}
        >
          How we chose and classified reports
        </a>
      </p>
      <details className="mt-3">
        <summary className="cursor-pointer text-sm">
          Read all {sample.length} reports
        </summary>
        <div className="mt-4 grid gap-5 md:grid-cols-2">
          {sample.map((r) => (
            <article
              key={r.url}
              className="border-t border-[var(--b-border-subtle)] pt-3"
            >
              <a className="underline underline-offset-4" href={r.url}>
                {"topic" in r ? String(r.topic) : "Hacker News · " + r.date}
              </a>
              <span className="ms-2 text-sm text-[var(--b-text-secondary)]">
                {r.sentiment}
                {!hn && " · " + r.date}
              </span>
              <p className="my-2 text-[var(--b-text-secondary)]">{r.summary}</p>
            </article>
          ))}
        </div>
      </details>
    </div>
  );
}
