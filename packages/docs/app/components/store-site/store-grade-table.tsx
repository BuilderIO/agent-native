import { IconArrowDown } from "@tabler/icons-react";
import { Fragment, type ReactNode } from "react";

import {
  customizationGrades,
  options,
  priceGrade,
  prices,
} from "./store-comparison-sources";
import type { App } from "./store-content";
import { development } from "./store-development";
import { appIcon, EvenIcon } from "./store-even-icon";
import type { Fieldwork } from "./store-fieldwork";
import { guideScore } from "./store-file-results";
import { Grade, gradeColors } from "./store-grade";
import { GradeLink, type gradePanels } from "./store-grade-preview";
import { validSeries } from "./store-performance-reading";
import { GuideQuestion } from "./store-question-columns";
import {
  appValues,
  gradeColumns,
  gradeCoverage,
  gradeText,
  originalValues,
  overallValue,
  pendingText,
  type GradeValue,
  type OriginalScores,
  type ProductGrades,
  type RankingRows,
} from "./store-scoring";

const copy = {
  app: "App",
  table: "Grades for each app",
  about: "About these grades",
  ungraded: "Not graded",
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
export type GradedProduct = Omit<ProductGrades, "name" | "cells"> & {
  id?: string;
  name: string;
  listed: string;
  icon: ReactNode;
  href?: string | undefined;
  cells: Cell[];
};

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
    icon: <EvenIcon src={icon} size={28} />,
    ...linked(originalValues(scores), [
      "matrix",
      "scoring",
      "performance",
      feedbackId,
      "development",
    ]),
  };
}

function linked(
  { overall, overallReason, pending, original, cells }: ProductGrades,
  anchors: string[],
) {
  return {
    overall,
    overallReason,
    pending,
    original,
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
    icon: <EvenIcon src={appIcon(app)} size={28} />,
    ...linked(appValues(row && guideScore(row), development(app.name)?.score), [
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
  return slug === "photoshop" ? "file-compatibility" : "scoring";
}

const cell =
  "flex min-h-14 items-center px-3 py-2 no-underline! hover:bg-[var(--b-bg-raised)]";
const plain =
  "text-xs leading-snug whitespace-normal wrap-anywhere text-[var(--b-text-secondary)]";

export function GradeTable({
  products,
  panels,
}: {
  products: GradedProduct[];
  /** Adds a panel to every grade of a product. */
  panels?: ((product: GradedProduct) => GradePanels) | undefined;
}) {
  const { shown, files, details, note, reasons } = gradeCoverage(products);
  const lines = (notes: typeof reasons) =>
    notes.map(({ label, sentence }) => (
      <p
        key={label + sentence}
        className="mt-3 mb-0 text-sm text-[var(--b-text-secondary)]"
      >
        <strong className="font-medium">{label}:</strong> {sentence}
      </p>
    ));
  const about = details.length + files.length + reasons.length > 0 || note;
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
          className="my-0 w-full border-separate border-spacing-0 text-sm min-[360px]:max-[400px]:[--narrower:40px]"
          style={{
            minWidth: `calc(${204 + 102 * labels.length}px - var(--narrower, 0px))`,
          }}
        >
          <thead>
            <tr className="text-xs text-[var(--b-text-secondary)]">
              {[copy.app, ...labels].map((label, i) => (
                <th
                  key={label}
                  scope="col"
                  className={
                    "py-3 text-start font-medium " +
                    (i ? "px-3" : first) +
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
      {about && (
        <GuideQuestion question={copy.about}>
          <div className="pb-6">
            {lines(details)}
            {files.map((text) => (
              <p
                key={text}
                className="mt-3 mb-0 text-sm text-[var(--b-text-secondary)]"
              >
                {text}
              </p>
            ))}
            {lines(reasons)}
            {note && (
              <p className="mt-3 mb-0 text-sm text-[var(--b-text-secondary)]">
                {note}
              </p>
            )}
          </div>
        </GuideQuestion>
      )}
    </div>
  );
}

// On a phone the app and its overall grade fit side by side, and the rest scrolls.
// From 360px to 400px the app column and the table are 40px narrower, so the widest grades fit beside it.
const phoneWidths = [
  " max-sm:w-[200px] min-[360px]:max-[400px]:w-[160px]",
  " max-sm:w-[102px]",
];
// Below 360px there is no room beside it, so the app column scrolls along.
const first =
  "px-4 min-[360px]:max-[400px]:px-3 min-[360px]:sticky start-0 z-10 bg-[var(--b-bg-page)] max-sm:border-e max-sm:border-e-[var(--b-border-subtle)] ";
const line = " border-s border-s-[var(--b-border-subtle)]";
const above = " border-t border-t-[var(--b-border-subtle)]";

/** Wraps between words and after hyphens, but never inside a price such as “$9.99/mo”. */
function Price({ label }: { label: string }) {
  return (
    <span>
      {label.split(" ").map((word, i) => (
        <Fragment key={i}>
          {i > 0 && " "}
          {pieces(word).map((piece, at) => (
            <span key={at} className="whitespace-nowrap">
              {piece}
            </span>
          ))}
        </Fragment>
      ))}
    </span>
  );
}

function pieces(word: string) {
  return /\d/.test(word) ? [word] : (word.match(/[^-]*-|[^-]+/g) ?? []);
}

function Row({
  product,
  shown,
  panels,
}: {
  product: GradedProduct;
  shown: boolean[];
  panels?: GradePanels | undefined;
}) {
  const { id, name, listed, icon, href, pending, cells } = product;
  const price = prices[listed];
  const custom = options[listed]?.level;
  const label =
    "flex w-fit items-center gap-3 min-[360px]:max-[400px]:gap-2 sm:whitespace-nowrap";
  const extras = [
    [
      price && <Price label={price.label} />,
      "#prices",
      price && priceGrade(price.label),
    ],
    [
      custom && copy.levels[custom],
      "#customization",
      custom && customizationGrades[custom],
    ],
  ] as const;
  return (
    <tr id={id && "score-" + id} className="scroll-mt-32">
      <th scope="row" className={"text-start font-medium " + first + above}>
        {href ? (
          <a href={href} className={label + " group/app no-underline!"}>
            {icon}
            <span className="underline-offset-4 group-hover/app:underline">
              {name}
            </span>
            <IconArrowDown
              size={15}
              aria-hidden
              className="-ms-1.5 shrink-0 min-[360px]:max-[400px]:hidden text-[var(--b-text-secondary)] group-hover/app:text-[var(--b-text-primary)]"
            />
          </a>
        ) : (
          <span className={label}>
            {icon}
            {name}
          </span>
        )}
      </th>
      {[{ ...overallValue(product), href: "scoring" }, ...cells].flatMap(
        (item, i) => {
          if (!shown[i]) return [];
          const { value, href, soFar } = item;
          // This A has no number, and an unfinished score can change, so both
          // always come with their reason.
          const reason =
            item.standard ??
            (soFar && pending ? pendingText(pending, name) : undefined);
          // How many reports are positive and a borderline score’s range are
          // under the table.
          const text =
            item.count && !item.reason && value == null
              ? copy.ungraded
              : gradeText({ ...item, count: undefined, range: undefined });
          const column = copy.columns[i] ?? "";
          const panel =
            panels?.find((entry) => entry.label === column) ??
            (reason && {
              label: column,
              href: "#" + href,
              go: copy.method,
              panel: (
                <p className="m-0 text-sm text-[var(--b-text-secondary)]">
                  {reason}
                </p>
              ),
            });
          const grade =
            value == null ? (
              <span className={plain}>{text}</span>
            ) : (
              <Grade value={value} standard={Boolean(item.standard)} bare />
            );
          return (
            <td
              key={copy.columns[i]}
              className={"p-0" + above + (shown.indexOf(true) < i ? line : "")}
            >
              {panel ? (
                <GradeLink
                  name={name}
                  {...panel}
                  side="bottom"
                  className={cell}
                >
                  {grade}
                </GradeLink>
              ) : value == null ? (
                <span
                  className={"flex min-h-14 items-center px-3 py-2 " + plain}
                >
                  {text}
                </span>
              ) : (
                <a
                  href={item.performanceHref ?? "#" + href}
                  className={cell}
                  aria-label={[name, copy.columns[i], text].join(" · ")}
                >
                  {grade}
                </a>
              )}
            </td>
          );
        },
      )}
      {extras.map(([text, target, grade]) => (
        <td key={target} className={"p-0" + above + line}>
          {text && (
            <a
              href={target}
              className={
                cell +
                " " +
                (grade
                  ? "text-sm leading-snug font-medium whitespace-normal wrap-anywhere " +
                    gradeColors[grade]
                  : plain)
              }
            >
              {text}
            </a>
          )}
        </td>
      ))}
    </tr>
  );
}
