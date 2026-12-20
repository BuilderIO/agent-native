import type { ReactNode } from "react";

import { alternativesPath } from "./store-alternatives-data";
import {
  communitySample,
  benchmarkFeedback,
  pilotIds,
} from "./store-community-data";
import { EditorLabel } from "./store-editor-label";
import { featureReport, labels } from "./store-photo-report-data";
import { useStorePath } from "./store-site-flag";
import { StoreScreenshot } from "./store-tiles";

const features = {
  figma: ["fig", "components", "libraries", "prototypes", "collaboration"],
  photoshop: [
    "masks",
    "curves",
    "smart-filters",
    "psd-handoff",
    "actions",
    "plugins",
  ],
};
const copy = {
  feature: "Feature",
  sentiment: "User sentiment",
  reports: "reports",
  unscored: "Unscored",
  sources:
    "Each source needs 40 firsthand reports to count toward the ranking. Mixed reports earn half credit. We exclude support forums and issue trackers.",
  breakdown: "All reports by source",
  columns: ["Source", "Positive", "Mixed", "Negative"],
  interfaces: "Compare the editor interfaces",
};
const tones = {
  verified: "text-emerald-300 light:text-emerald-800",
  partial: "text-amber-200 light:text-amber-800",
  missing: "text-rose-300 light:text-rose-800",
  unknown: "text-[var(--b-text-secondary)]",
  mod: "text-amber-200 light:text-amber-800",
};

const note =
  "m-0 max-w-[78ch] text-sm leading-relaxed text-[var(--b-text-secondary)]";
const link = "underline! underline-offset-4";
const rule = "border-t border-[var(--b-border-subtle)]";

function sampleFor(app: string) {
  const id = pilotIds[app];
  if (!id) throw new Error("Missing sentiment source for " + app);
  const sample = communitySample(id);
  return { ...sample, ...benchmarkFeedback(sample.sources) };
}
type Screenshot = {
  app: string;
  src: string;
  alt: string;
  width?: number;
  height?: number;
  hideHeader?: boolean;
};
export function BenchmarkEditorDetails({
  slug,
  images,
  caption,
  guideLabel,
  children,
}: {
  slug: keyof typeof features;
  images: Screenshot[];
  caption: string;
  guideLabel: string;
  children: ReactNode;
}) {
  const path = useStorePath();
  const guide = path(alternativesPath + slug + "/");
  const grid = featureReport(slug);
  if (!grid) throw new Error("Missing feature grid for " + slug);
  const samples = grid.apps.map(sampleFor);
  return (
    <>
      <div
        className={
          "grid gap-5 pt-5 lg:grid-cols-[minmax(0,21rem)_minmax(0,1fr)] lg:gap-10 " +
          rule
        }
      >
        <div className="space-y-2">{children}</div>
        <div className="min-w-0">
          <table className="w-full table-fixed text-center text-xs sm:text-sm [&_th]:font-medium [&_th]:[overflow-wrap:anywhere] [&_td]:[overflow-wrap:anywhere]">
            <thead>
              <tr>
                <th scope="col" className="w-[31%] pb-2 text-left">
                  {copy.feature}
                </th>
                {grid.apps.map((app) => (
                  <th className="pb-2" scope="col" key={app}>
                    <EditorLabel compact name={app} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {grid.rows
                .filter(({ id }) => features[slug].includes(id))
                .map(({ id, name, values }) => (
                  <tr className={rule} key={id}>
                    <th scope="row" className="py-2 pe-1 text-left">
                      <a className={link} href={guide + "#matrix-" + id}>
                        {name}
                      </a>
                    </th>
                    {values.map((status, index) => (
                      <td className={tones[status]} key={grid.apps[index]}>
                        {labels[status]}
                      </td>
                    ))}
                  </tr>
                ))}

              <tr className={rule}>
                <th scope="row" className="py-3 text-left">
                  {copy.sentiment}
                </th>
                {samples.map(({ name, score, total, href }) => (
                  <td key={name} className="py-2 tabular-nums">
                    {score === null ? copy.unscored : score + "/100"}
                    {total > 0 && (
                      <a
                        className={
                          "block text-xs text-[var(--b-text-secondary)] " + link
                        }
                        href={href}
                      >
                        {total} {copy.reports}
                      </a>
                    )}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
          <p className="mt-2 mb-0 text-xs leading-relaxed text-[var(--b-text-secondary)]">
            {copy.sources}
          </p>
          <details className="mt-3">
            <summary className="cursor-pointer text-sm font-medium">
              {copy.breakdown}
            </summary>
            <table className="mt-2 w-full text-end text-xs tabular-nums sm:text-sm">
              <thead>
                <tr>
                  {copy.columns.map((label) => (
                    <th
                      key={label}
                      scope="col"
                      className="pb-2 text-end font-medium first:text-start"
                    >
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {samples.flatMap(({ name, sources }) =>
                  sources.map(({ label, counts, href }) => (
                    <tr className={rule} key={name + label}>
                      <th
                        scope="row"
                        className="py-2 pe-1 text-start font-normal"
                      >
                        <a className={link} href={href}>
                          {name} · {label}
                        </a>
                      </th>
                      {counts.map((count, index) => (
                        <td key={copy.columns[index + 1]}>{count}</td>
                      ))}
                    </tr>
                  )),
                )}
              </tbody>
            </table>
          </details>
        </div>
      </div>
      <details className={rule + " pt-4"} open={slug === "photoshop"}>
        <summary className="cursor-pointer text-sm font-medium">
          {copy.interfaces}
        </summary>
        <p className={"mt-2 " + note}>{caption}</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {images.map(({ app, hideHeader, ...image }) => (
            <figure className="m-0 min-w-0" key={app}>
              {hideHeader ? (
                <div className="overflow-hidden rounded-xl">
                  <StoreScreenshot
                    hero={false}
                    {...image}
                    className="block h-auto w-full"
                    style={{ marginTop: "-4.2%" }}
                  />
                </div>
              ) : (
                <a className="block cursor-zoom-in" href={image.src}>
                  <StoreScreenshot
                    hero={false}
                    {...image}
                    className="h-auto w-full rounded-xl"
                  />
                </a>
              )}
              <figcaption className="mt-2 text-sm">
                <EditorLabel name={app} />
              </figcaption>
            </figure>
          ))}
        </div>
      </details>
      <a href={guide} className={"inline-block text-sm font-medium " + link}>
        {guideLabel}
      </a>
    </>
  );
}
