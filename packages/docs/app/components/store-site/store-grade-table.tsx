import { IconArrowDown } from "@tabler/icons-react";
import type { ReactNode } from "react";

import { options, prices } from "./store-comparison-sources";
import type { App } from "./store-content";
import type { Fieldwork } from "./store-fieldwork";
import { guideScore } from "./store-file-results";
import { Grade } from "./store-grade";
import { GradeLink, type gradePanels } from "./store-grade-preview";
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
  method: "How we grade",
  columns: [...gradeColumns, "Price", "Customization"],
  levels: {
    source: "Full source",
    extensions: "Extensions",
    settings: "Settings",
  } as Record<string, string>,
};

type GradePanels = ReturnType<typeof gradePanels>;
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
    : "scoring";
}

const cell =
  "flex h-14 items-center px-3 no-underline! hover:bg-[var(--b-bg-raised)]";
const plain = "text-xs leading-snug text-[var(--b-text-secondary)]";

export function GradeTable({
  products,
  note: ownNote,
  panels,
}: {
  products: GradedProduct[];
  note?: string | undefined;
  /** Adds a panel to every grade of a product. */
  panels?: ((product: GradedProduct) => GradePanels) | undefined;
}) {
  const coverage = gradeCoverage(products);
  const shown = gradeColumns.map(
    (_, i) =>
      i === 0 || products.some(({ cells }) => cells[i - 1]?.applies !== false),
  );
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
                    (i > 1 ? line : "") +
                    (phoneWidths[i] ?? "")
                  }
                >
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {products.map((product) => (
              <Row
                key={product.name}
                product={product}
                shown={shown}
                panels={panels?.(product)}
              />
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

// On a phone the app and its overall grade fit side by side, and the rest scrolls.
const phoneWidths = [" max-sm:w-[200px]", " max-sm:w-[102px]"];
const first =
  "sticky start-0 z-10 bg-[var(--b-bg-page)] max-sm:border-e max-sm:border-e-[var(--b-border-subtle)] ";
const line = " border-s border-s-[var(--b-border-subtle)]";
const above = " border-t border-t-[var(--b-border-subtle)]";

function Row({
  product,
  shown,
  panels,
}: {
  product: GradedProduct;
  shown: boolean[];
  panels?: GradePanels | undefined;
}) {
  const { id, name, listed, icon, href, overall, cells } = product;
  const price = prices[listed];
  const custom = options[listed]?.level;
  const label = "flex w-fit items-center gap-3 sm:whitespace-nowrap";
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
          <a href={href} className={label + " group/app no-underline!"}>
            {icon}
            <span className="underline-offset-4 group-hover/app:underline">
              {name}
            </span>
            <IconArrowDown
              size={15}
              aria-hidden
              className="-ms-1.5 text-[var(--b-text-secondary)] group-hover/app:text-[var(--b-text-primary)]"
            />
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
        const column = copy.columns[i] ?? "";
        const panel =
          panels?.find((entry) => entry.label === column) ??
          // This A has no number, so it always comes with its reason.
          (item.standard && {
            label: column,
            href: "#" + href,
            go: copy.method,
            panel: (
              <p className="m-0 text-sm text-[var(--b-text-secondary)]">
                {item.standard}
              </p>
            ),
          });
        const grade =
          value == null ? (
            <span className={plain}>{text}</span>
          ) : (
            <Grade value={value} standard={Boolean(item.standard)} />
          );
        return (
          <td
            key={copy.columns[i]}
            className={"p-0" + above + (shown.indexOf(true) < i ? line : "")}
          >
            {panel ? (
              <GradeLink name={name} {...panel} side="bottom" className={cell}>
                {grade}
              </GradeLink>
            ) : value == null && i ? (
              <span className={"flex h-14 items-center px-3 " + plain}>
                {text}
              </span>
            ) : (
              <a
                href={"#" + href}
                className={cell}
                aria-label={[name, copy.columns[i], text].join(" · ")}
              >
                {grade}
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
