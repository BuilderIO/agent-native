import { useOptionalLocale, useT } from "@agent-native/core/client/i18n";
import { IconArrowDown } from "@tabler/icons-react";
import type { ReactNode } from "react";

import type { OutsideApp } from "./guides/types";
import { benchmarkFeedback, feedbackFor } from "./store-community-data";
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
import { display, Grade, gradeColors, gradeStatusLabel } from "./store-grade";
import { GradeLink, type gradePanels } from "./store-grade-preview";
import { validSeries } from "./store-performance-reading";
import { Price } from "./store-price";
import { GuideQuestion } from "./store-question-columns";
import {
  appValues,
  gradeColumns,
  gradeCoverage,
  gradeSample,
  gradeText,
  originalValues,
  overallValue,
  pendingText,
  ungradedValues,
  type GradeTextCopy,
  type GradeValue,
  type OriginalScores,
  type ProductGrades,
  type RankingRows,
} from "./store-scoring";

const columnKeys = [...gradeColumns, "Price", "Customization"];

/** Turns [text](address) into a link. */
function Linked({ text }: { text: string }) {
  return text.split(/(\[[^\]]+\]\([^)]+\))/).map((part) => {
    const [, label, href] = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part) ?? [];
    return href ? (
      <a key={part} className="underline underline-offset-4" href={href}>
        {label}
      </a>
    ) : (
      part
    );
  });
}

export const columnTextKeys: Record<string, string> = {
  Overall: "col.overall",
  Features: "col.features",
  Compatibility: "col.compatibility",
  Performance: "col.performance",
  "User feedback": "col.userFeedback",
  Development: "col.development",
  Price: "grades.price",
  Customization: "grades.customization",
};
const statusTextKeys: Record<string, string> = {
  "Not tested": "status.notTested",
  "Not graded": "status.notGraded",
  "Not compared": "status.notCompared",
  "Can't test yet": "status.cantTestYet",
  "Can’t test yet": "status.cantTestYet",
  "Doesn't apply": "status.doesNotApply",
  "Doesn’t apply": "status.doesNotApply",
  "Too few reports": "status.tooFewReports",
  New: "status.new",
  "No dated releases": "status.noDatedReleases",
  "No public record": "status.couldntCheck",
  "No longer available": "status.noLongerAvailable",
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
  {
    overall,
    overallReason,
    pending,
    measured,
    original,
    ungraded,
    cells,
  }: ProductGrades,
  anchors: string[],
) {
  return {
    overall,
    overallReason,
    pending,
    measured,
    original,
    ungraded,
    cells: cells.map((item, i) => ({ ...item, href: anchors[i] ?? "scoring" })),
  };
}

export function appGrades(
  app: Pick<App, "id" | "name" | "icon"> & Pick<OutsideApp, "ungraded">,
  listed: string,
  row: RankingRows[number] | undefined,
  fieldwork: Fieldwork | undefined,
  feedbackId: string,
  href?: string,
): GradedProduct {
  const reports =
    !row && !app.ungraded
      ? feedbackFor(fieldwork, app.name, listed)
      : undefined;
  return {
    id: app.id,
    name: app.name,
    listed,
    href,
    icon: <EvenIcon src={appIcon(app)} size={28} />,
    ...linked(
      app.ungraded
        ? ungradedValues(app.name)
        : appValues(
            row && guideScore(row),
            development(app.name)?.score,
            reports && benchmarkFeedback(reports.sources),
          ),
      [
        "matrix",
        row ? filesAnchor(row) : "scoring",
        row && isTimed(row, fieldwork) ? "performance" : "scoring",
        feedbackId,
        "development",
      ],
    ),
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
  return slug === "photoshop" ? "file-compatibility" : "scoring";
}

const deadOnTranslatedPages = new Set([
  "matrix",
  "performance",
  "development",
  "extension-catalog",
  "file-compatibility",
]);
const unlinked = "flex min-h-14 items-center px-3 py-2 ";
const cell = unlinked + "no-underline! hover:bg-[var(--b-bg-raised)]";
// The third column runs past the edge of a phone, so “Can’t test yet” takes two lines there.
const besideEdge = " min-[360px]:max-[460px]:max-w-12";
const plain =
  "text-xs leading-snug whitespace-normal wrap-anywhere text-[var(--b-text-secondary)]";

export function GradeTable({
  products,
  panels,
  matrixLive,
  notice,
  notes = [],
}: {
  products: GradedProduct[];
  /** Adds a panel to every grade of a product. */
  panels?: ((product: GradedProduct) => GradePanels) | undefined;
  /** The feature table renders on this translated page, so its links are live. */
  matrixLive?: boolean;
  /** Plain note shown directly beneath the table when grades come from separate tests. */
  notice?: string | undefined;
  /** More to know about these grades, in the reader’s language. */
  notes?: string[];
}) {
  const t = useT();
  const { locale } = useOptionalLocale() ?? { locale: "en-US" as const };
  const english = locale === "en-US";
  const textCopy: GradeTextCopy = {
    notGraded: t("status.notGraded"),
    notYetGraded: t("grades.notYetGraded"),
    discontinued: t("grades.noLongerAvailable"),
    doesNotApply: t("grades.doesNotApply"),
    reference: t("grades.reference"),
    borderline: t("grades.borderline"),
    roundOmitted: t("grades.roundOmitted"),
    rangeJoiner: t("grades.rangeTo"),
    statusLabel: (status) =>
      statusTextKeys[status]
        ? t(statusTextKeys[status])
        : gradeStatusLabel(status),
  };
  const { shown, files, details, note, reasons, reference } =
    gradeCoverage(products);
  const lines = (notes: typeof reasons) =>
    notes.map(({ label, sentence }) => (
      <p
        key={label + sentence}
        className="mt-3 mb-0 text-sm text-[var(--b-text-secondary)]"
      >
        <strong className="font-medium">{label}:</strong>{" "}
        <Linked text={sentence} />
      </p>
    ));
  const about = details.length + files.length + reasons.length > 0 || note;
  const labels = columnKeys.filter((_, i) => shown[i] ?? true);
  const columnLabels = columnKeys.map((key) => t(columnTextKeys[key] ?? key));
  // The English notes under the table already name a borderline score’s range.
  const ranges = english
    ? []
    : products.flatMap((product) =>
        [overallValue(product), ...product.cells].flatMap(
          ({ value, range }, i) =>
            shown[i] && value != null && range
              ? [
                  t("grades.borderlineNote", {
                    column: columnLabels[i] ?? "",
                    app: product.name,
                    low: display(range[0]),
                    high: display(range[1]),
                  }),
                ]
              : [],
        ),
      );
  const everyNote = [
    ...(reference ? [t("grades.referenceNote")] : []),
    ...ranges,
    ...notes,
  ];
  return (
    <div>
      <div
        role="region"
        aria-label={t("grades.tableLabel")}
        tabIndex={0}
        className="overflow-x-auto min-[360px]:max-[400px]:scroll-ps-[160px] rounded-xl border border-[var(--b-border-subtle)]"
        style={{ background: moreColumns }}
      >
        <table
          className="my-0 w-full border-separate border-spacing-0 text-sm min-[360px]:max-[400px]:[--narrower:40px]"
          style={{
            minWidth: `calc(${204 + 102 * labels.length}px - var(--narrower, 0px))`,
          }}
        >
          <thead>
            <tr className="text-xs text-[var(--b-text-secondary)]">
              {[
                t("grades.app"),
                ...labels.map((key) => t(columnTextKeys[key] ?? key)),
              ].map((label, i) => (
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
                english={english}
                textCopy={textCopy}
                methodLabel={t("grades.howWeGrade")}
                levelLabels={{
                  source: t("grades.levelFullSource"),
                  extensions: t("grades.levelExtensions"),
                  settings: t("grades.levelSettings"),
                }}
                columnLabels={columnLabels}
                unverified={t("features.unverified")}
                matrixLive={matrixLive}
                reference={reference}
              />
            ))}
          </tbody>
        </table>
      </div>
      {notice && (
        <p className="mt-3 mb-0 text-sm text-[var(--b-text-secondary)]">
          {notice}
        </p>
      )}
      {((english && about) || everyNote.length > 0) && (
        <GuideQuestion question={t("grades.about")}>
          <div className="pb-6">
            {english && lines(details)}
            {[...everyNote, ...(english ? files : [])].map((text) => (
              <p
                key={text}
                className="mt-3 mb-0 text-sm text-[var(--b-text-secondary)]"
              >
                {text}
              </p>
            ))}
            {english && lines(reasons)}
            {english && note && (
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

// A shadow at each side that has more columns. The covers scroll with the table
// and hide the shadow where it ends.
const cover = "var(--b-bg-page) 40%, transparent) ";
const shade =
  "color-mix(in srgb, var(--b-text-primary) 22%, transparent), transparent) ";
const moreColumns = [
  `linear-gradient(to left, ${cover}right / 48px 100% no-repeat local`,
  `linear-gradient(to right, ${cover}left / 48px 100% no-repeat local`,
  `linear-gradient(to left, ${shade}right / 16px 100% no-repeat scroll`,
  `linear-gradient(to right, ${shade}left / 16px 100% no-repeat scroll`,
].join(", ");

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

function Row({
  product,
  shown,
  panels,
  english,
  textCopy,
  methodLabel,
  levelLabels,
  columnLabels,
  unverified,
  matrixLive,
  reference,
}: {
  product: GradedProduct;
  shown: boolean[];
  panels?: GradePanels | undefined;
  english: boolean;
  textCopy: GradeTextCopy;
  methodLabel: string;
  levelLabels: Record<string, string>;
  columnLabels: string[];
  unverified: string;
  matrixLive?: boolean;
  reference: boolean;
}) {
  const t = useT();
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
      custom && levelLabels[custom],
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
          // The reference app has no letter, and an unfinished score can change,
          // so both always come with their reason.
          const reason = english
            ? (item.standard ??
              (soFar && pending ? pendingText(pending, name) : undefined))
            : undefined;
          // A borderline score’s range is under the table.
          const text = gradeText(
            { ...item, range: undefined },
            english ? undefined : textCopy,
            columnKeys[i],
          );
          const column = columnKeys[i] ?? "";
          const panel =
            panels?.find((entry) => entry.label === column) ??
            (reason && {
              label: column,
              href: "#" + href,
              go: methodLabel,
              panel: (
                <p className="m-0 text-sm text-[var(--b-text-secondary)]">
                  {reason}
                </p>
              ),
            });
          // Where the reference app has a dash too, this one says “Not graded” in words.
          const dash =
            product.ungraded &&
            i > 0 &&
            !(reference && column === "Compatibility");
          const sample =
            english || item.fileResult?.separate
              ? gradeSample(item)
              : item.count
                ? t(
                    item.count === 1
                      ? "feedback.reportsCountOne"
                      : "feedback.reportsCount",
                    { total: item.count },
                  )
                : gradeSample(item) && item.fileResult
                  ? item.fileResult.instead
                    ? t("grades.noImport")
                    : t(
                        item.fileResult.openingOnly
                          ? "grades.openingCount"
                          : "grades.fileCount",
                        {
                          passed: item.fileResult.passed,
                          total: item.fileResult.total,
                        },
                      )
                  : undefined;
          const mark = dash ? (
            <span className={plain}>
              <span aria-hidden>—</span>
              <span className="sr-only">{text}</span>
            </span>
          ) : value == null ? (
            <span
              className={
                plain + (english && column === "Features" ? besideEdge : "")
              }
            >
              {text}
            </span>
          ) : (
            <Grade
              value={value}
              field={column}
              reference={item.standard && textCopy.reference}
            />
          );
          const grade = sample ? (
            <span className="inline-flex flex-col items-start gap-1">
              {mark}
              <span className="text-xs font-normal text-[var(--b-text-secondary)]">
                {sample}
              </span>
            </span>
          ) : (
            mark
          );
          return (
            <td
              key={columnKeys[i]}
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
              ) : value == null ||
                (!english &&
                  !item.performanceHref &&
                  deadOnTranslatedPages.has(href) &&
                  !(href === "matrix" && matrixLive)) ? (
                <span className={unlinked}>{grade}</span>
              ) : (
                <a
                  href={item.performanceHref ?? "#" + href}
                  className={cell}
                  aria-label={[name, columnLabels[i], text].join(" · ")}
                >
                  {grade}
                </a>
              )}
            </td>
          );
        },
      )}
      {extras.map(([text, target, grade]) => {
        // “Free” says it all. Other prices link to their details.
        const linked = target === "#prices" ? price?.label !== "Free" : english;
        const cls =
          (linked ? cell + " " : unlinked) +
          (grade
            ? "text-sm leading-snug font-medium whitespace-normal wrap-anywhere " +
              gradeColors[grade]
            : plain);
        return (
          <td key={target} className={"p-0" + above + line}>
            {text ? (
              linked ? (
                <a href={target} className={cls}>
                  {text}
                </a>
              ) : (
                <span className={cls}>{text}</span>
              )
            ) : (
              <span className={unlinked + plain}>{unverified}</span>
            )}
          </td>
        );
      })}
    </tr>
  );
}
