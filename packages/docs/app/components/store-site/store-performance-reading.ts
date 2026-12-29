import desktop from "../../../scripts/store-evidence/editors/edit/desktop.json";
import visible from "../../../scripts/store-evidence/editors/m2/medians.json";
import launches from "../../../scripts/store-evidence/editors/readable/trials.json";
import saves from "../../../scripts/store-evidence/editors/save/results.json";
import type { Trial } from "./store-fieldwork";

export function formatPerformanceList(items: string[], locale: string) {
  // Node and Chrome disagree on the Hindi serial comma. Format only the final pair together.
  if (locale === "hi-IN" && items.length > 2) {
    return [
      ...items.slice(0, -2),
      new Intl.ListFormat(locale).format(items.slice(-2)),
    ].join(", ");
  }
  return new Intl.ListFormat(locale).format(items);
}

// Keep the measured component or mod in the label when it differs from the app.
const scopedRuns: Record<string, string> = {
  MaterialCraft: "MaterialCraft CLI",
  "Univer Sheets": "Univer Sheets Core",
  "Agent-Native Mail": "Agent-Native Mail · reader component",
  "Agent-Native Clips": "Agent-Native Clips · transcript component",
  "Agent-Native Calendar": "Agent-Native Calendar · search component",
};

const milliseconds = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 2,
  useGrouping: false,
});
const seconds = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  useGrouping: false,
});

export function formatMilliseconds(ms: number) {
  return milliseconds.format(Number(ms.toPrecision(15))) + " ms";
}

export function formatDuration(ms: number) {
  return ms >= 1000
    ? seconds.format(Number((ms / 1000).toPrecision(15))) + " s"
    : formatMilliseconds(ms);
}

/**
 * One task’s times in one unit, so readers can compare them at a glance. The
 * slowest app picks it: seconds from 1 second up, or else milliseconds.
 */
export function taskTimes(times: readonly number[], locale = "en-US") {
  const inSeconds = Math.max(...times) >= 1000;
  const values = times.map(
    (ms) => Number(ms.toPrecision(15)) / (inSeconds ? 1000 : 1),
  );
  // A short time never reads as zero, and two different ones under a second don’t read as a tie.
  const clear = (digits: number) => {
    const rounded = values.map((time) => Number(time.toFixed(digits)));
    return (
      rounded.every((time) => time > 0) &&
      (inSeconds || new Set(rounded).size === new Set(values).size)
    );
  };
  const choices = inSeconds ? [2, 3] : [0, 1, 2];
  const digits = choices.find(clear) ?? choices.at(-1) ?? 0;
  const format = new Intl.NumberFormat(locale, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  return values.map((time) => format.format(time) + (inSeconds ? " s" : " ms"));
}

function reading(task: string, ms: number) {
  return { task, time: formatDuration(ms) };
}

export function validSeries({
  ms,
  attempts,
}: {
  ms: number[];
  attempts?: number;
}) {
  return (
    ms.length > 0 &&
    ms.every((t) => Number.isFinite(t) && t > 0) &&
    (attempts === undefined ||
      (Number.isInteger(attempts) && attempts >= ms.length))
  );
}

/** Combines task ratios so no single task decides the score. */
export function geometricMean(ratios: readonly number[]) {
  if (!ratios.length || ratios.some((ratio) => !(ratio > 0)))
    throw new Error("Invalid task ratio");
  return Math.exp(
    ratios.reduce((sum, ratio) => sum + Math.log(ratio), 0) / ratios.length,
  );
}

export function medianMs(ms: number[]) {
  if (!validSeries({ ms })) throw new Error("Invalid task measurement");
  const times = [...ms].sort((a, b) => a - b);
  const mid = Math.floor(times.length / 2);
  const low = times.at(Math.floor((times.length - 1) / 2)),
    high = times.at(mid);
  if (low === undefined || high === undefined)
    throw new Error("Missing median");
  return (low + high) / 2;
}

function median(task: string, ms: number[]) {
  return validSeries({ ms }) ? reading(task, medianMs(ms)) : undefined;
}

export function missingTimings(names: readonly string[], trial: Trial) {
  return names.filter((name) => !performanceReading(name, trial));
}

export function performanceReading(
  name: string,
  trial?: Trial,
): { task: string; time: string } | undefined {
  // An editor can appear in several guides with different tests.
  if (trial) {
    const run =
      trial.runs.find((r) => r.app === name) ??
      trial.runs.find((r) => r.app === scopedRuns[name]);
    if (!run) return undefined;
    const tasks = run.tasks.filter(validSeries);
    const sample =
      tasks.find(({ task }) =>
        trial.runs.every((other) =>
          other.tasks.some((t) => t.task === task && validSeries(t)),
        ),
      ) ?? tasks.at(0);
    if (!sample) return undefined;
    const label =
      run.app === name ? sample.task : run.app + " · " + sample.task;
    return median(label, sample.ms);
  }

  return undefined;
}

// A separate two-app study.
export const textNavigation = {
  title: "Finding text and jumping to a line", // i18n-ignore: English research article.
  // i18n-ignore: English research article.
  summary:
    "We used the same 20,001-line text file in VS Code 1.106.2 and Zed 0.174.6 on an M2 Pro. Zed reached the search match first in three of four pairs. VS Code reached line 16,001 first in three of four. Only four of 24 pairs passed the resource checks. The times include paced typing and screen capture. We left this two-editor test out of the grade.",
  names: ["VS Code", "Zed"],
  rows: [
    {
      label: "Find a unique match", // i18n-ignore: English study task.
      values: [
        medianMs([272.901, 289.895, 272.88, 263.998]),
        medianMs([273.187, 273.91, 261.506, 259.297]),
      ],
    },
    {
      label: "Go to line 16,001", // i18n-ignore: English study task.
      values: [
        medianMs([378.581, 387.676, 389.617, 394.699]),
        medianMs([456.638, 385.137, 393.856, 431.501]),
      ],
    },
  ],
  source: "fieldwork/dev/README.md#plain-text-navigation",
  link: "Plain-text trials",
};

export const editorLaunchNote =
  "We score the upper end of each launch range. Holding edit times fixed, other times within those ranges could put Lapce or Zed at B instead of A and CodeEdit at C instead of D. VS Code stays at D."; // i18n-ignore: English research article.

export const desktopEditors = (
  ["VS Code", "Lapce", "CodeEdit", "Zed"] as const
).map((name) => {
  const key = name === "VS Code" ? "VS" : name;
  const runs = launches[name];
  if (runs.length !== 8) throw new Error("Expected eight measured launches");
  return {
    name,
    edit: visible[key],
    save: saves.medians[key],
    low: medianMs(runs.map((run) => run.low)),
    high: medianMs(runs.map((run) => run.high)),
  };
});

export const extensionHeading = "VS Code extension commands"; // i18n-ignore: English research article.

export function largeEditorTask() {
  const row = desktop.medians.find((item) => item.MiB === 50);
  if (!row) throw new Error("Missing 50 MiB editor task");
  return row;
}
