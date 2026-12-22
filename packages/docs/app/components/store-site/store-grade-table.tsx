import type { ReactNode } from "react";

import { guideScore } from "./store-benchmark-compatibility";
import { options, prices } from "./store-comparison-sources";
import type { App } from "./store-content";
import type { Fieldwork } from "./store-fieldwork";
import { Grade, letterGrade } from "./store-grade";
import { validSeries } from "./store-performance-reading";
import { notGraded, type RankingRows } from "./store-scoring";
import { AppIcon } from "./store-tiles";

// i18n-ignore: English comparison guides and reviews.
const copy = {
  app: "App",
  label: "Grades for each app",
  note: "An app gets an overall grade once it has a grade in every category.",
  columns: [
    "Overall",
    "Features",
    "Compatibility",
    "Performance",
    "User feedback",
    "Development",
    "Price",
    "Customization",
  ],
  levels: {
    source: "Full source",
    extensions: "Extensions",
    settings: "Settings",
  } as Record<string, string>,
};

export type OriginalScores = {
  performance: number | null;
  feedback: number | null;
};

type Cell = {
  value: number | null | undefined;
  href: string;
  grade?: string | undefined;
};
export type GradedProduct = {
  id?: string;
  name: string;
  /** The name in the price and customization tables, when it differs. */
  listed: string;
  icon: ReactNode;
  href?: string | undefined;
  overall: number | null;
  /** Features, compatibility, performance, user feedback, development. */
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

/** The original's row. Nobody has graded its features, files or development. */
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
    overall: null,
    cells: [
      { value: null, href: "matrix" },
      { value: null, href: "scoring" },
      { value: scores?.performance, href: "performance" },
      { value: scores?.feedback, href: feedbackId },
      { value: null, href: "development" },
    ],
  };
}

export function appGrades(
  app: App,
  listed: string,
  row: RankingRows[number] | undefined,
  fieldwork: Fieldwork | undefined,
  feedbackId: string,
  href?: string,
): GradedProduct {
  const result = row && guideScore(row);
  const [features, files, speed, development, feedback] = result?.values ?? [];
  return {
    id: app.id,
    name: app.name,
    listed,
    href,
    icon: <AppIcon app={app} size={28} />,
    overall: result?.score ?? null,
    cells: [
      { value: features, href: "matrix" },
      { value: files, href: row ? filesAnchor(row) : "scoring" },
      {
        value: speed,
        href: row && isTimed(row, fieldwork) ? "performance" : "scoring",
      },
      { value: feedback, href: feedbackId },
      {
        value: development,
        href: "development",
        grade: result?.project?.grade,
      },
    ],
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

/** One row per product with the same columns on every guide and review. */
export function GradeTable({ products }: { products: GradedProduct[] }) {
  return (
    <div>
      <div
        role="region"
        aria-label={copy.label}
        tabIndex={0}
        className="overflow-x-auto rounded-xl border border-[var(--b-border-subtle)]"
      >
        <table className="my-0 w-full min-w-[1020px] border-separate border-spacing-0 text-sm">
          <thead>
            <tr className="text-xs text-[var(--b-text-secondary)]">
              {[copy.app, ...copy.columns].map((label, i) => (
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
              <Row key={product.name} product={product} />
            ))}
          </tbody>
        </table>
      </div>
      {products.some(({ overall }) => overall === null) && (
        <p className="mt-3 mb-0 text-sm text-[var(--b-text-secondary)]">
          {copy.note}
        </p>
      )}
    </div>
  );
}

const first =
  "sticky start-0 z-10 bg-[var(--b-bg-page)] max-sm:border-e max-sm:border-e-[var(--b-border-subtle)] ";
const line = " border-s border-s-[var(--b-border-subtle)]";
const above = " border-t border-t-[var(--b-border-subtle)]";

function Row({ product }: { product: GradedProduct }) {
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
      <td className={"p-0" + above}>
        <a href="#scoring" className={cell} aria-label={name + " · Overall"}>
          {overall === null ? (
            <span className={plain}>{notGraded}</span>
          ) : (
            <Grade value={overall} />
          )}
        </a>
      </td>
      {cells.map(({ value, href, grade }, i) => (
        <td key={copy.columns[i + 1]} className={"p-0" + above + line}>
          {value == null ? (
            <span className={"flex h-14 items-center px-3 " + plain}>
              {notGraded}
            </span>
          ) : (
            <a
              href={"#" + href}
              className={cell}
              aria-label={name + " · " + copy.columns[i + 1]}
            >
              <Grade value={value} grade={grade ?? letterGrade(value)} />
            </a>
          )}
        </td>
      ))}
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
