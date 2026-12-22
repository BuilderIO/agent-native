import type { ReactNode } from "react";

import { guideScore } from "./store-benchmark-compatibility";
import { options, prices } from "./store-comparison-sources";
import type { App } from "./store-content";
import type { Fieldwork } from "./store-fieldwork";
import { Grade, letterGrade } from "./store-grade";
import { validSeries } from "./store-performance-reading";
import {
  appValues,
  gradeColumns,
  gradeCoverage,
  gradeText,
  originalValues,
  type GradeValue,
  type OriginalScores,
  type ProductGrades,
  type RankingRows,
} from "./store-scoring";
import { AppIcon } from "./store-tiles";

const copy = {
  app: "App",
  table: "Grades for each app",
  columns: [...gradeColumns, "Price", "Customization"],
  levels: {
    source: "Full source",
    extensions: "Extensions",
    settings: "Settings",
  } as Record<string, string>,
};

type Cell = GradeValue & { href: string };
export type GradedProduct = {
  id?: string;
  name: string;
  listed: string;
  icon: ReactNode;
  href?: string | undefined;
  overall: number | null;
  cells: Cell[];
};

function appIcon(src: string) {
  return (
    <img
      alt=""
      src={src}
      className="size-7 rounded-[22%] object-contain"
      loading="lazy"
      decoding="async"
      width={28}
      height={28}
    />
  );
}

export function originalGrades(
  name: string,
  listed: string,
  icon: string,
  scores: OriginalScores | undefined,
  feedbackId: string,
  href?: string,
): GradedProduct {
  return {
    name,
    listed,
    href,
    icon: appIcon(icon),
    ...linked(originalValues(scores), [
      "matrix",
      "scoring",
      "performance",
      feedbackId,
      "development",
    ]),
  };
}

function linked({ overall, cells }: ProductGrades, anchors: string[]) {
  return {
    overall,
    cells: cells.map((item, i) => ({ ...item, href: anchors[i] ?? "scoring" })),
  };
}

export function appGrades(
  app: Pick<App, "id" | "name" | "icon">,
  listed: string,
  row: RankingRows[number] | undefined,
  fieldwork: Fieldwork | undefined,
  feedbackId: string,
  href?: string,
): GradedProduct {
  return {
    id: app.id,
    name: app.name,
    listed,
    href,
    icon: <AppIcon app={app} size={28} />,
    ...linked(appValues(row && guideScore(row)), [
      "matrix",
      row ? filesAnchor(row) : "scoring",
      row && isTimed(row, fieldwork) ? "performance" : "scoring",
      feedbackId,
      "development",
    ]),
  };
}

function isTimed(row: RankingRows[number], fieldwork: Fieldwork | undefined) {
  return (
    row.performance !== null ||
    [fieldwork?.trial, ...(fieldwork?.additionalTrials ?? [])].some((trial) =>
      trial?.runs.find((run) => run.app === row.app)?.tasks.some(validSeries),
    )
  );
}

function filesAnchor({ slug }: RankingRows[number]) {
  if (slug === "vs-code") return "extension-catalog";
  return ["figma", "photoshop"].includes(slug)
    ? "file-compatibility"
    : "office-files";
}

const cell =
  "flex h-14 items-center px-3 no-underline! hover:bg-[var(--b-bg-raised)]";
const plain = "text-xs leading-snug text-[var(--b-text-secondary)]";

export function GradeTable({
  products,
  note: ownNote,
}: {
  products: GradedProduct[];
  note?: string | undefined;
}) {
  const coverage = gradeCoverage(products);
  const { shown } = coverage;
  const note = ownNote ?? coverage.note;
  const labels = copy.columns.filter((_, i) => shown[i] ?? true);
  return (
    <div>
      <div
        role="region"
        aria-label={copy.table}
        tabIndex={0}
        className="overflow-x-auto rounded-xl border border-[var(--b-border-subtle)]"
      >
        <table
          className="my-0 w-full border-separate border-spacing-0 text-sm"
          style={{ minWidth: 204 + 102 * labels.length }}
        >
          <thead>
            <tr className="text-xs text-[var(--b-text-secondary)]">
              {[copy.app, ...labels].map((label, i) => (
                <th
                  key={label}
                  scope="col"
                  className={
                    "py-3 text-start font-medium " +
                    (i ? "px-3" : "px-4 " + first) +
                    (i > 1 ? line : "")
                  }
                >
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {products.map((product) => (
              <Row key={product.name} product={product} shown={shown} />
            ))}
          </tbody>
        </table>
      </div>
      {note && (
        <p className="mt-3 mb-6 text-sm text-[var(--b-text-secondary)]">
          {note}
        </p>
      )}
    </div>
  );
}

const first =
  "sticky start-0 z-10 bg-[var(--b-bg-page)] max-sm:border-e max-sm:border-e-[var(--b-border-subtle)] ";
const line = " border-s border-s-[var(--b-border-subtle)]";
const above = " border-t border-t-[var(--b-border-subtle)]";

function Row({ product, shown }: { product: GradedProduct; shown: boolean[] }) {
  const { id, name, listed, icon, href, overall, cells } = product;
  const price = prices[listed];
  const custom = options[listed]?.level;
  const label = "flex w-fit items-center gap-3 whitespace-nowrap";
  const extras = [
    [price?.label, "#prices"],
    [custom && copy.levels[custom], "#customization"],
  ] as const;
  return (
    <tr id={id && "score-" + id} className="scroll-mt-32">
      <th
        scope="row"
        className={"px-4 text-start font-medium " + first + above}
      >
        {href ? (
          <a href={href} className={label}>
            {icon}
            {name}
          </a>
        ) : (
          <span className={label}>
            {icon}
            {name}
          </span>
        )}
      </th>
      {[{ value: overall, href: "scoring" }, ...cells].flatMap((item, i) => {
        if (!shown[i]) return [];
        const { value, href } = item;
        const text = gradeText(item);
        return (
          <td
            key={copy.columns[i]}
            className={"p-0" + above + (shown.indexOf(true) < i ? line : "")}
          >
            {value == null && i ? (
              <span className={"flex h-14 items-center px-3 " + plain}>
                {text}
              </span>
            ) : (
              <a
                href={"#" + href}
                className={cell}
                aria-label={[name, copy.columns[i], text].join(" · ")}
              >
                {value == null ? (
                  <span className={plain}>{text}</span>
                ) : (
                  <Grade
                    value={value}
                    grade={item.grade ?? letterGrade(value)}
                  />
                )}
              </a>
            )}
          </td>
        );
      })}
      {extras.map(([text, target]) => (
        <td key={target} className={"p-0" + above + line}>
          {text && (
            <a href={target} className={cell + " " + plain}>
              {text}
            </a>
          )}
        </td>
      ))}
    </tr>
  );
}
