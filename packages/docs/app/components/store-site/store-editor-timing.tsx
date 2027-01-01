import { useOptionalLocale, useT } from "@agent-native/core/client/i18n";
import { IconChevronDown } from "@tabler/icons-react";
import { useId, useState, type ReactNode } from "react";

import { ChartMark } from "./store-chart-tooltip";
import { DataDate } from "./store-data-date";
import { EditorLabel } from "./store-editor-label";
import { EditorOpen, editorOpenMethod } from "./store-editor-open";
import { ExpandRows } from "./store-expand-rows";
import { Grade, type ScoreRange } from "./store-grade";
import { Highlights } from "./store-highlights";
import {
  desktopEditors,
  taskTimes,
  largeEditorTask,
  extensionHeading,
  textNavigation,
} from "./store-performance-reading";
import { evidenceUrl } from "./store-photo-report-data";
import { borderlineNote } from "./store-scoring";

const yellow = "bg-amber-200";
const neutral = "bg-[var(--b-text-tertiary)]";
const palette = [
  "bg-sky-300",
  "bg-emerald-300",
  yellow,
  "bg-violet-300",
  "bg-rose-300",
];
/**
 * One color per app for a whole comparison. `names` are the apps in the legend.
 * `others` only show up in the expanded charts and take the colors left over.
 */
export function timingColors(names: string[], others: string[] = []) {
  const colors = new Map<string, string>();
  const compositor = names.indexOf("Compositor");
  for (const [i, name] of names.entries()) {
    // Compositor is always yellow, so the app in yellow’s place takes its color.
    const swapped = palette[i] === yellow && compositor >= 0 ? compositor : i;
    colors.set(
      name,
      i === compositor ? yellow : (palette.at(swapped) ?? neutral),
    );
  }
  for (const name of others) {
    if (colors.has(name)) continue;
    const used = new Set(colors.values());
    colors.set(name, palette.find((color) => !used.has(color)) ?? neutral);
  }
  return (name: string) => colors.get(name) ?? neutral;
}
/** A bar’s length is elapsed time, against the slowest in its row. */
export function timeWidth(values: number[], value: number) {
  const slowest = Math.max(...values);
  return slowest > 0 ? (100 * value) / slowest + "%" : "0%";
}
/** A bar that names its task, app and exact time on hover, focus or tap. */
export function TimeBar({
  task,
  app,
  time,
  color,
  thin = false,
  children,
}: {
  task: string;
  app: string;
  time: string;
  /** The bar’s color class. */
  color: string | undefined;
  thin?: boolean;
  /** The drawn bar. */
  children: ReactNode;
}) {
  return (
    <ChartMark
      label={`${task.replace(/\n/g, " ")}, ${app}: ${time}`}
      tip={{
        title: task,
        rows: [
          {
            name: app,
            value: time,
            ...(color && { swatch: { className: color } }),
          },
        ],
      }}
      className={
        "block w-full rounded-sm p-0 hover:brightness-110 focus-visible:outline-offset-2 " +
        (thin ? "py-1" : "py-1.5")
      }
    >
      {children}
    </ChartMark>
  );
}
type Row = { task: string; values: number[]; image?: string; names?: string[] };
export function TimingChart({
  names,
  rows,
  color = timingColors(names),
  showAll = false,
  taskLabels,
}: {
  names: string[];
  rows: Row[];
  /** The comparison’s colors, when this chart shows only some of its apps. */
  color?: (name: string) => string;
  showAll?: boolean;
  taskLabels?: Record<string, string> | undefined;
}) {
  const t = useT();
  const locale = useOptionalLocale()?.locale ?? "en-US";
  const english = locale === "en-US";
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  return (
    <figure className="m-0">
      <figcaption className="mb-3 text-sm text-[var(--b-text-secondary)]">
        {english ? article.median : t("guideSections.medianShorterBarsFaster")}
      </figcaption>
      <div id={id} data-chart>
        {rows.map(({ task, values, image, names: editors = names }, index) => {
          const times = taskTimes(values, locale);
          const displayTask = (!english && taskLabels?.[task]) || task;
          return (
            <div
              key={task}
              hidden={!showAll && !expanded && index >= 3}
              className="grid items-center gap-2 border-t border-[var(--b-border-subtle)] py-3 md:grid-cols-[14rem_1fr]"
            >
              <span
                className={showAll ? "grid gap-1" : "flex items-center gap-3"}
              >
                {image && (
                  <a href={image} className="group relative shrink-0">
                    <img
                      decoding="async"
                      loading="lazy"
                      className="size-12 rounded-md bg-white/5 object-contain"
                      src={image}
                      alt={"View " + displayTask + " file preview"}
                    />
                    <img
                      decoding="async"
                      loading="lazy"
                      aria-hidden
                      alt=""
                      src={image}
                      className="pointer-events-none absolute bottom-full start-0 z-20 mb-1 hidden w-56 max-w-none rounded-lg bg-black shadow-xl group-hover:block group-focus-visible:block"
                    />
                  </a>
                )}
                {displayTask}
                {showAll && task === "Launch to Open dialog" && (
                  <span className="text-xs text-[var(--b-text-secondary)]">
                    {sampleFindings.launch}
                  </span>
                )}
              </span>
              {showAll && task === "Launch to Open dialog" ? (
                <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm tabular-nums">
                  {times.map((time, i) => (
                    <span
                      key={editors[i]}
                      className="inline-flex items-center gap-2"
                    >
                      <EditorLabel
                        compact="inline"
                        name={measurement(editors[i], task)}
                      />
                      {time}
                    </span>
                  ))}
                </div>
              ) : (
                <div className="space-y-2">
                  {values.map((value, i) => (
                    <div
                      key={editors[i]}
                      className="grid grid-cols-[minmax(0,40%)_1fr_5rem] items-center gap-2 text-xs tabular-nums sm:grid-cols-[11rem_1fr_5.5rem] sm:text-sm"
                    >
                      <EditorLabel
                        compact="inline"
                        name={measurement(editors[i], task)}
                      />
                      <TimeBar
                        task={displayTask}
                        app={measurement(editors[i], task)}
                        time={measurement(times[i], task)}
                        color={color(measurement(editors[i], task))}
                      >
                        <span className="block h-3 rounded-sm bg-white/5">
                          <span
                            className={
                              "block h-full rounded-sm " +
                              color(measurement(editors[i], task))
                            }
                            style={{ width: timeWidth(values, value) }}
                          />
                        </span>
                      </TimeBar>
                      <span className="text-end">{times[i]}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
      {!showAll && (
        <ExpandRows
          expanded={expanded}
          onToggle={() => setExpanded(!expanded)}
          target={id}
          count={rows.length}
          limit={3}
          noun="tasks"
        />
      )}
    </figure>
  );
}
export function TimingSection({
  id = "performance",
  heading,
  score,
  range,
  summary,
  children,
  more,
  method,
}: {
  id?: string;
  heading?: string | undefined;
  score?: number | null | undefined;
  range?: ScoreRange | undefined;
  summary: string;
  children: ReactNode;
  more: ReactNode;
  method: string;
}) {
  const t = useT();
  return (
    <section
      id={id}
      className="min-w-0 scroll-mt-32 border-t border-[var(--b-border-subtle)] pt-7"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="m-0 text-2xl font-medium tracking-tight">
          {heading ?? t("guideSections.performanceComparison")}
        </h2>
        <Grade value={score ?? null} />
      </div>
      <div className="my-4 grid max-w-[68ch] gap-3 leading-relaxed text-[var(--b-text-secondary)]">
        {summary
          .split("\n\n")
          .filter(Boolean)
          .map((paragraph, index) => (
            <p key={index} className="m-0">
              <Highlights text={paragraph} />
            </p>
          ))}
      </div>
      {children}
      <details className="group border-t border-[var(--b-border-subtle)]">
        <summary className="flex cursor-pointer list-none items-center gap-2 [&::-webkit-details-marker]:hidden py-4 text-sm">
          {t("guideSections.howWeTimed")}
          <IconChevronDown
            size={17}
            aria-hidden
            className="shrink-0 group-open:rotate-180"
          />
        </summary>
        {more}
        {range && (
          <p className="text-sm text-[var(--b-text-secondary)]">
            {borderlineNote(range)}
          </p>
        )}
        <a
          className="inline-block my-4 text-sm underline underline-offset-4"
          href={method}
        >
          {t("guideSections.testSetup")}
        </a>
        <div className="mb-4">
          <DataDate section="performance" />
        </div>
      </details>
    </section>
  );
}
function measurement<T>(value: T | undefined, label: string): T {
  if (value === undefined) throw new Error(`Missing benchmark data: ${label}`);
  return value;
}

export function EditorTiming({
  app,
  score,
}: { app?: string; score?: number | null } = {}) {
  if (app && !desktopEditors.some((editor) => editor.name === app)) return null;
  const editors = desktopEditors.filter(
    ({ name }) => !app || name === "VS Code" || name === app,
  );
  const names = editors.map(({ name }) => name);
  const large = largeEditorTask();
  return (
    <TimingSection
      score={score}
      summary={app ? article.pairSummary : article.editorSummary}
      method={evidenceUrl.replace("/README.md", "/editors/save/README.md")}
      more={
        <>
          <p className="text-sm leading-relaxed text-[var(--b-text-secondary)]">
            {editorOpenMethod}
          </p>
          <p className="text-sm leading-relaxed text-[var(--b-text-secondary)]">
            {article.visibleMethod}{" "}
            <a
              className="underline underline-offset-4"
              href={evidenceUrl.replace("/README.md", "/editors/m2/README.md")}
            >
              {article.visibleSource}
            </a>
          </p>
          <p className="text-sm leading-relaxed text-[var(--b-text-secondary)]">
            {article.saveMethod}
          </p>
        </>
      }
    >
      <EditorOpen />
      <SpeedRow
        label={article.visibleEdit}
        note={article.visibleScale}
        names={names}
        values={editors.map(({ edit }) => edit)}
      />
      <SpeedRow
        label={article.editAndSave}
        note={article.saveScale}
        names={names}
        values={editors.map(({ save }) => save)}
      />
      {!app && (
        <>
          <h3 className="mt-6 text-lg font-medium">{textNavigation.title}</h3>
          <p className="my-3 text-sm leading-relaxed text-[var(--b-text-secondary)] lg:max-w-[75%]">
            {textNavigation.summary}{" "}
            <a
              className="underline underline-offset-4"
              href={evidenceUrl.replace("README.md", textNavigation.source)}
            >
              {textNavigation.link}
            </a>
          </p>
          {textNavigation.rows.map(({ label, values }) => (
            <SpeedRow
              key={label}
              label={label}
              names={textNavigation.names}
              values={values}
              note="Median of four pairs"
            />
          ))}
          <h3 className="mt-6 text-lg font-medium">{extensionHeading}</h3>
          <SpeedRow
            label={article.openLarge}
            note={article.command}
            names={["VS Code"]}
            values={[large.openMs]}
          />
          <SpeedRow
            label={article.editLarge}
            note={article.command}
            names={["VS Code"]}
            values={[large.insertMs]}
          />
          <p className="my-4 text-sm text-[var(--b-text-secondary)]">
            {article.commandNote}{" "}
            <a
              className="underline"
              href={evidenceUrl.replace(
                "/README.md",
                "/editors/edit/README.md",
              )}
            >
              {article.commandSource}
            </a>
          </p>
        </>
      )}
    </TimingSection>
  );
}
function SpeedRow({
  label,
  note,
  names,
  values,
}: {
  label: string;
  note: string;
  names: string[];
  values: number[];
}) {
  const times = taskTimes(values, useOptionalLocale()?.locale);
  const colors: Record<string, string> = {
    "VS Code": "bg-sky-300",
    Zed: "bg-amber-200",
    CodeEdit: "bg-emerald-300",
    Lapce: "bg-rose-300",
  };
  return (
    <div
      role="group"
      data-chart
      aria-label={label}
      className="grid items-center gap-3 border-t border-[var(--b-border-subtle)] py-4 md:grid-cols-[15rem_1fr]"
    >
      <div>
        {label}
        <span className="block text-sm text-[var(--b-text-secondary)]">
          {note}
        </span>
      </div>
      <div className="space-y-2">
        {names.map((name, i) => (
          <div
            key={name}
            className="grid grid-cols-[8rem_1fr_5rem] items-center gap-2 text-xs tabular-nums sm:grid-cols-[8.5rem_1fr_5.5rem] sm:text-sm"
          >
            <EditorLabel compact="inline" name={name} />
            <TimeBar
              task={label}
              app={name}
              time={measurement(times[i], name)}
              color={colors[name]}
            >
              <span className="block h-3 rounded-sm bg-white/5">
                <span
                  className={"block h-full rounded-sm " + colors[name]}
                  style={{
                    width: timeWidth(values, measurement(values[i], name)),
                  }}
                />
              </span>
            </TimeBar>
            <span className="text-end">{times[i]}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// These checks describe what survived an edit or import. The original studies
// used browser builds, so their timings stay in the source records.
export const sampleFindings = {
  launch: "Includes a Photoshop disk warning",
  boards:
    "In our navigation check, panning back returned to the diagram’s original position and zooming in and back out returned to the original size in Miro, Excalidraw and Mermaid.",
  poster:
    "Compositor kept the Riviera poster’s five layers separate. We moved the sun without moving the coastline or the title. The original lettering is part of an image, so changing the title means replacing it.",
  decoder:
    "We ran Compositor 2.1.1’s own PSD reader outside the app, and it handled 23 of 26 files. It rejected all three 32-bit files. That check stopped before displaying the files.",
  figcraft:
    "The FigCraft browser editor couldn’t open the 85.7 MB Nuxt UI design kit.",
  pencil:
    "We stopped the OpenPencil core reader before it finished importing the 85.7 MB Nuxt UI design kit.",
  cli: "All 24 edits made with the FigCraft command line reopened successfully. Each saved file contained the new rectangle.",
};

export function PhotoSamples({
  showDecoder = false,
}: {
  showDecoder?: boolean;
}) {
  return (
    <details className="group border-t border-[var(--b-border-subtle)]">
      <summary className="flex cursor-pointer list-none items-center gap-2 py-4 [&::-webkit-details-marker]:hidden">
        {article.posterHeading}
        <IconChevronDown
          size={17}
          aria-hidden
          className="group-open:rotate-180"
        />
      </summary>
      <div className="grid gap-4 md:grid-cols-2">
        {[
          ["Photoshop", "photoshop"],
          ["Compositor", "compositor"],
        ].map(([app, file]) => (
          <figure key={file} className="m-0">
            <a href={"/store-preview/samples/riviera-" + file + ".webp"}>
              <img
                decoding="async"
                loading="lazy"
                className="aspect-video w-full object-contain"
                src={"/store-preview/samples/riviera-" + file + ".webp"}
                alt={"Riviera poster and its layers in " + app}
              />
            </a>
            <figcaption>{app}</figcaption>
          </figure>
        ))}
      </div>
      <p className="lg:max-w-[75%]">
        {sampleFindings.poster}{" "}
        <a className="underline" href="/store-preview/samples/riviera.psd">
          {article.samePsd}
        </a>
        {" · "}
        <a
          className="underline"
          href={evidenceUrl.replace(
            "/README.md",
            "/fieldwork/visual/template-edits.md#riviera-travel-poster",
          )}
        >
          {article.posterSource}
        </a>
      </p>
      {showDecoder && (
        <p className="lg:max-w-[75%]">
          {sampleFindings.decoder}{" "}
          <a
            className="underline"
            href={evidenceUrl.replace(
              "/README.md",
              "/psd-import/compositor/README.md",
            )}
          >
            {article.decoderSource}
          </a>
        </p>
      )}
    </details>
  );
}

export function BoardSamples() {
  return (
    <p className="lg:max-w-[75%] text-sm leading-relaxed text-[var(--b-text-secondary)]">
      {sampleFindings.boards}{" "}
      <a
        className="underline"
        href={evidenceUrl.replace(
          "/README.md",
          "/fieldwork/boards/README.md#diagram-navigation",
        )}
      >
        {article.boardSource}
      </a>
    </p>
  );
}

export function DesignSamples({ app }: { app?: string }) {
  return (
    <p className="lg:max-w-[75%] text-sm leading-relaxed text-[var(--b-text-secondary)]">
      {app !== "OpenPencil" && sampleFindings.figcraft}{" "}
      {app !== "FigCraft" && sampleFindings.pencil}{" "}
      {app !== "OpenPencil" && sampleFindings.cli}{" "}
      <a
        className="underline"
        href={evidenceUrl.replace("/README.md", "/fig-import/README.md")}
      >
        {article.importSource}
      </a>
    </p>
  );
}

// Editorial content for the English comparison edition.
const article = {
  median: "Median time · Shorter bars are faster",
  openLarge: "Open a 50 MiB text file",
  editLarge: "Insert a character in 50 MiB",
  command: "Extension command · M4 Max",
  commandNote:
    "In a separate test, a VS Code extension opened a local file five times and inserted 55 characters in total. The timer stopped when the command finished, before checking the screen.",
  commandSource: "Large-file results",
  pairSummary:
    "We graded four desktop editors on two M2 Pro tasks. One measured when a sample YAML file became readable after launch. The other measured when an edit appeared in an already open lockfile of the same size. We left saves out of the grade because the input methods differed.",
  editorSummary:
    "In three desktop editors, we saw the **first typed character within 67 ms** in the median trial. CodeEdit took 131 ms. The character could appear between screenshots, so close results are hard to distinguish. The separate save test used a larger file on a different Mac.",
  visibleEdit: "First visible edit",
  visibleScale: "1.8 MiB YAML · Median on M2 Pro",
  visibleMethod:
    "We sent an x to the start of an open file and timed the first screenshot showing it. Each median covers three runs and includes capture time.",
  visibleSource: "See the paired screenshots and edit timings",
  editAndSave: "Edit and save",
  saveScale: "10 MiB text · Median on M4 Max",
  saveMethod:
    "We sent keyboard shortcuts to Lapce, CodeEdit and Zed. An extension sent commands to VS Code. Each time, we added a letter, waited 5 ms and requested a save. We stopped the clock when the file grew, then checked every byte. We used the middle of 11 runs per editor after a warm-up on a shared Mac.",

  posterHeading: "Opening the Riviera poster",
  samePsd: "Download the layered PSD",
  posterSource: "Poster results",
  decoderSource: "Decoder results",
  boardSource: "Navigating diagrams",
  importSource: "Import results and sample files",
};
