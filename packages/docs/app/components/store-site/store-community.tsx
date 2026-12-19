import { IconBrandReddit } from "@tabler/icons-react";
import photo from "../../../scripts/store-evidence/community/hn-photocraft.json";
import ps from "../../../scripts/store-evidence/community/hn-photoshop.json";
import fig from "../../../scripts/store-evidence/community/hn-figma.json";
import fc from "../../../scripts/store-evidence/community/hn-figcraft.json";
import reports from "../../../scripts/store-evidence/community/reports.json";
import { evidenceUrl } from "./store-photo-report-data";

const categories = [
  ["positive", "bg-emerald-300"],
  ["mixed", "bg-amber-200"],
  ["negative", "bg-rose-300"],
] as const;
type Entry = {
  date: string;
  url: string;
  sentiment?: string;
  summary?: string;
  topic?: string;
};
function Accounts({ rows, title }: { rows: Entry[]; title: string }) {
  return (
    <details className="mt-3 text-sm">
      <summary className="cursor-pointer">{title}</summary>
      {rows.map((r) => (
        <article
          key={r.url}
          className="mt-3 border-t border-[var(--b-border-subtle)] pt-3"
        >
          <a className="underline underline-offset-4" href={r.url}>
            {r.topic ?? r.date.slice(0, 10)}
          </a>{" "}
          · {r.sentiment}
          <p className="my-2 text-[var(--b-text-secondary)]">{r.summary}</p>
        </article>
      ))}
    </details>
  );
}
function Sample({
  name,
  rows,
  icon,
}: {
  name: string;
  rows: Entry[];
  icon: string;
}) {
  const sample = rows.filter((r) => r.sentiment);
  const counts = categories.map(([value, color]) => ({
    value,
    color,
    count: sample.filter((r) => r.sentiment === value).length,
  }));
  return (
    <div className="min-w-0 border-t border-[var(--b-border-subtle)] pt-4">
      <h4 className="m-0 flex items-center gap-2 text-base font-medium">
        <img
          src={"/store-preview/" + icon + ".png"}
          className="size-6 rounded-md"
          alt=""
        />
        {name}
      </h4>
      <p className="mt-2 mb-3 text-sm text-[var(--b-text-secondary)]">
        {sample.length} firsthand reports from {rows.length} mentions
      </p>
      {sample.length ? (
        <>
          <div
            aria-hidden
            className="flex h-2.5 gap-1 overflow-hidden rounded-sm"
          >
            {counts
              .filter((c) => c.count)
              .map((c) => (
                <span
                  key={c.value}
                  className={c.color}
                  style={{ flex: c.count }}
                />
              ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
            {counts.map((c) => (
              <span key={c.value} className="flex items-center gap-2">
                <span className={"size-2.5 rounded-sm " + c.color} />
                {c.count} {c.value}
              </span>
            ))}
          </div>
          <Accounts title={"Read " + name + " reports"} rows={sample} />
        </>
      ) : (
        <p className="text-sm">Too few comments to draw a conclusion.</p>
      )}
    </div>
  );
}
export function CommunityReports({ app }: { app: string }) {
  const photoshop = app === "photocraft";
  const name = photoshop ? "PhotoCraft" : "FigCraft";
  return (
    <>
      <div className="mt-5 flex flex-wrap items-center gap-2 text-sm">
        <span
          aria-hidden
          className="inline-grid size-5 place-items-center rounded-sm bg-orange-600 text-white"
        >
          Y
        </span>
        Hacker News · Through Dec 18, 2026
        <a
          className="ms-2 underline underline-offset-4"
          href={evidenceUrl.replace("/README.md", "/community/hn-sample.md")}
        >
          How we counted
        </a>
      </div>
      <div className="mt-4 grid gap-6 md:grid-cols-2">
        <Sample
          name={name}
          icon={"icons/" + app}
          rows={photoshop ? photo : fc}
        />
        <Sample
          name={photoshop ? "Photoshop" : "Figma"}
          icon={photoshop ? "brands/photoshop" : "brands/figma"}
          rows={photoshop ? ps : fig}
        />
      </div>
      <p className="my-4 text-sm text-[var(--b-text-secondary)]">
        {photoshop
          ? "Six of the ten Photoshop reports came from one discussion. Some cover older versions."
          : "Seven of the 19 Figma reports came from one discussion."}{" "}
        These counts reflect individual experiences, not an approval rating.
      </p>
      <div className="flex items-baseline gap-2 border-t border-[var(--b-border-subtle)]">
        <IconBrandReddit
          aria-hidden
          size={20}
          className="relative top-1 text-orange-400"
        />
        <Accounts
          rows={reports.filter((r) => r.app === app)}
          title={
            "Reddit · Six selected " + name + " examples from r/ArtCraftAI"
          }
        />
      </div>
    </>
  );
}
