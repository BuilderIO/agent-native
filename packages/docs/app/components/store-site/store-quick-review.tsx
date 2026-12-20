import { IconArrowDownRight } from "@tabler/icons-react";

import saves from "../../../scripts/store-evidence/editors/save/results.json";
import type { Comparison } from "./store-alternatives-data";
import { sentimentIndex } from "./store-community";
import { matchedTasks, type Fieldwork } from "./store-fieldwork";
import { designMatch } from "./store-file-fidelity";
import { evidenceUrl, type FeatureGrid } from "./store-photo-report-data";

const marks = [
  ["differences", "Price", "Free", "Open-source editor"],
  ["interface", "Interface", "A−", "Familiar layers and curves"],
  ["matrix", "Features", "B", "Gaps in actions and plug-ins"],
  ["file-compatibility", "PSD fidelity", "B", "12 of 22 exact matches"],
  ["performance", "Performance", "C", "Slower on our large edit"],
] as const;

type Mark = readonly [string, string, string, string];
export function PhotoQuickReview({ figma = false }: { figma?: boolean }) {
  const app = figma ? "FigCraft" : "PhotoCraft";
  const community = sentimentIndex(figma ? "figcraft" : "photocraft");
  const cards: readonly Mark[] = figma
    ? [
        marks[0],
        ["interface", "Interface", "A−", "Familiar frames and layers"],
        ["matrix", "Features", "B", "More work to share libraries"],
        [
          "file-compatibility",
          ".fig import accuracy",
          "B",
          designMatch("figcraft").match + " median pixel match",
        ],
        ["performance", "Performance", "A−", "56–116 ms median exports"],
      ]
    : marks;
  return (
    <section aria-label={app + " at a glance"} className="min-w-0">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="m-0 text-xl font-medium tracking-tight">
          {app} at a glance
        </h2>
        <a
          href={
            evidenceUrl +
            (figma ? "#how-we-grade-figcraft" : "#how-we-grade-photocraft")
          }
          className="text-sm text-[var(--b-text-secondary)] underline underline-offset-4 hover:text-white"
        >
          {article.grading}
        </a>
      </div>
      <div className="grid grid-cols-2 gap-x-5 gap-y-4 md:grid-cols-3 lg:grid-cols-6">
        {[
          ...cards,
          [
            "reports",
            "User sentiment",
            community.score == null ? "—" : community.score + "/100",
            community.total + " reports",
          ] as const,
        ].map(([id, label, grade, note]) => (
          <a
            key={id}
            href={
              figma && id === "differences"
                ? "https://github.com/storytold/figcraft#readme"
                : "#" + id
            }
            className="group border-t border-[var(--b-border-default)] pt-3 hover:border-white"
          >
            <span className="flex items-center justify-between gap-1 text-sm">
              {label}
              <IconArrowDownRight
                size={15}
                aria-hidden
                className="text-[var(--b-text-secondary)] group-hover:text-white"
              />
            </span>
            <span
              className={
                "my-1.5 block text-3xl tracking-tight " +
                (grade === "—"
                  ? "text-[var(--b-text-secondary)]"
                  : grade === "A−" || grade === "Free"
                    ? "text-emerald-300"
                    : grade === "B"
                      ? "text-sky-300"
                      : "text-amber-200")
              }
            >
              {grade}
            </span>
            <span className="block text-sm text-[var(--b-text-secondary)]">
              {note}
            </span>
          </a>
        ))}
      </div>
    </section>
  );
}

const communityIds: Partial<
  Record<string, Parameters<typeof sentimentIndex>[0]>
> = {
  Miro: "miro",
  Excalidraw: "excalidraw",
  "Mermaid Live Editor": "mermaid",
  "VS Code": "vscode",
  "VS Code (OSS)": "code-server",
  Lapce: "lapce",
  CodeEdit: "codeedit",
  Zed: "zed",
};

function feedbackScore(
  name: string,
  alias: string | undefined,
  fieldwork?: Fieldwork,
) {
  const feedback = fieldwork?.feedback?.find(
    (item) => item.name === name || item.name === alias,
  );
  if (!feedback) {
    const id = communityIds[name];
    return !fieldwork?.feedback && id ? sentimentIndex(id) : null;
  }
  let total = 0,
    points = 0;
  for (const {
    counts: [positive, mixed, negative],
  } of feedback.sources) {
    total += positive + mixed + negative;
    points += positive + mixed / 2;
  }
  return {
    total,
    score:
      total >= 20 &&
      feedback.sources.some((source) => source.label !== "GitHub")
        ? Math.round((100 * points) / total)
        : null,
  };
}

// Use the first shared task in the published order, never the fastest result.
function sharedTask(names: string[], fieldwork?: Fieldwork) {
  if (!fieldwork?.trial && names.includes("VS Code (OSS)")) {
    const { VS, OSS, Lapce, CodeEdit, Zed } = saves.medians;
    const byName: Record<string, number> = {
      "VS Code": VS,
      "VS Code (OSS)": OSS,
      Lapce,
      CodeEdit,
      Zed,
    };
    const times = names.flatMap((name) => byName[name] ?? []);
    if (times.length === names.length) return { label: article.save, times };
  }
  if (!fieldwork?.trial) return;
  const first = matchedTasks(names, fieldwork.trial).at(0);
  if (first) return { label: first.task, times: first.values };
}

function Metric({
  label,
  value,
  ratio,
  href,
  color,
}: {
  label: string;
  value: string;
  ratio: number | null;
  href: string;
  color: string;
}) {
  return (
    <a className="group block text-sm" href={href}>
      <span className="flex items-baseline justify-between gap-1">
        <span className="text-[var(--b-text-secondary)] group-hover:text-white">
          {label}
        </span>
        <span className="tabular-nums">{value}</span>
      </span>
      {ratio !== null && (
        <span
          aria-hidden
          className="mt-1.5 block h-2 overflow-hidden rounded-sm bg-white/10"
          style={{
            maskImage:
              "repeating-linear-gradient(90deg, black 0 calc(10% - 2px), transparent calc(10% - 2px) 10%)",
          }}
        >
          <span
            className={"block h-full " + color}
            style={{ width: ratio * 100 + "%" }}
          />
        </span>
      )}
    </a>
  );
}

export function GroupQuickReview({
  group,
  guide,
  fieldwork,
}: {
  group: FeatureGrid;
  guide?: Comparison | undefined;
  fieldwork?: Fieldwork | undefined;
}) {
  const task = sharedTask(group.apps, fieldwork);
  const products = group.apps.map((name, i) => {
    const app =
      i > 0
        ? guide?.apps.find(
            (item) => item.name === name || item.name === name + " Browser",
          )
        : undefined;
    const supported = group.rows.filter(
      (row) => row.values[i] === "verified",
    ).length;
    const unknown = group.rows.filter(
      (row) => row.values[i] === "unknown",
    ).length;
    return {
      name,
      app,
      supported,
      unknown,
      sentiment: feedbackScore(name, app?.name, fieldwork),
    };
  });
  const showFeedback = products.some((item) => item.sentiment?.total);
  return (
    <section aria-label={article.overview}>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="m-0 text-xl font-medium tracking-tight">
          {article.overview}
        </h2>
        <a
          className="text-sm text-[var(--b-text-secondary)] underline underline-offset-4 hover:text-white"
          href={evidenceUrl + "#reading-the-alternatives-scorecards"}
        >
          {article.grading}
        </a>
      </div>
      <div
        className={
          "grid gap-5 sm:grid-cols-2 " +
          (products.length === 2
            ? ""
            : products.length === 3
              ? "lg:grid-cols-3"
              : products.length === 4
                ? "lg:grid-cols-4"
                : "md:grid-cols-3 xl:grid-cols-5")
        }
      >
        {products.map(({ name, app, supported, unknown, sentiment }, i) => {
          const icon = app
            ? "/store-preview/icons/" + app.icon
            : i === 0 && guide
              ? "/store-preview/brands/" + guide.slug + ".png"
              : undefined;
          const elapsed = task?.times[i];
          return (
            <article
              key={name}
              className="min-w-0 space-y-4 border-t border-[var(--b-border-default)] pt-4"
            >
              <h3 className="m-0 flex min-h-8 items-center gap-2 text-base font-medium">
                {icon && (
                  <img
                    alt=""
                    width={30}
                    height={30}
                    decoding="async"
                    loading="lazy"
                    className="size-[30px] shrink-0 object-contain"
                    src={icon}
                  />
                )}
                {name}
              </h3>
              <Metric
                label={article.features}
                value={supported + "/" + group.rows.length}
                ratio={supported / group.rows.length}
                color="bg-sky-300"
                href="#matrix"
              />
              {task && elapsed !== undefined && (
                <Metric
                  label={article.performance}
                  value={Number(elapsed.toFixed(2)) + " ms"}
                  ratio={elapsed / Math.max(...task.times)}
                  color="bg-amber-200"
                  href="#performance"
                />
              )}
              {showFeedback && (
                <Metric
                  label={article.sentiment}
                  value={
                    sentiment?.score == null ? "—" : sentiment.score + "/100"
                  }
                  ratio={
                    sentiment?.score == null ? null : sentiment.score / 100
                  }
                  color="bg-emerald-300"
                  href="#reports"
                />
              )}
              {(unknown > 0 || (showFeedback && sentiment?.score == null)) && (
                <p className="text-xs text-[var(--b-text-secondary)]">
                  {[
                    unknown > 0 && unknown + " " + article.unknown,
                    showFeedback &&
                      sentiment?.score == null &&
                      ((sentiment?.total ?? 0) >= 20
                        ? article.issues
                        : article.small),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              )}
            </article>
          );
        })}
      </div>
      <p className="mt-4 text-sm text-[var(--b-text-secondary)]">
        {article.supported}{" "}
        {task && (
          <>
            <span className="text-[var(--b-text-primary)]">{task.label}.</span>{" "}
            {article.speed}{" "}
          </>
        )}
        {showFeedback && article.sample}
      </p>
    </section>
  );
}

// Editorial content for the English comparison edition.
const article = {
  grading: "How we graded it",
  overview: "At a glance",
  features: "Features",
  performance: "Performance",
  sentiment: "Sentiment",
  unknown: "unverified",
  small: "Too few reports",
  issues: "Issue reports only",
  supported: "We count features that work without a mod.",
  speed: "Shorter bars mean less time on this test.",
  save: "Edit and save a 10 MiB file. Compare the two VS Code editions separately because they used commands instead of shortcuts",
  sample: "Sentiment reflects public reports in our sample.",
};
