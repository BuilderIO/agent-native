import desktop from "../../../scripts/store-evidence/editors/edit/desktop.json";
import oss from "../../../scripts/store-evidence/editors/edit/oss.json";
import visible from "../../../scripts/store-evidence/editors/m2/medians.json";
import launches from "../../../scripts/store-evidence/editors/readable/trials.json";
import saves from "../../../scripts/store-evidence/editors/save/results.json";
import diagramTrials from "../../../scripts/store-evidence/fieldwork/boards/navigation.json";
import exportsData from "../../../scripts/store-evidence/figexports/chart-input.json";
import decoder from "../../../scripts/store-evidence/psd-import/compositor/results.json";
import large from "../../../scripts/store-evidence/psd-import/large.json";
import workflow from "../../../scripts/store-evidence/psd-import/workflow/summary.json";
import type { Trial } from "./store-fieldwork";

export { diagramTrials };

// Keep the measured component or mod in the label when it differs from the app.
const scopedRuns: Record<string, string> = {
  Immich: "Rank sharpness mod only",
  "SVG-Edit": "SVG-Edit with Merge shades",
  Squoosh: "Squoosh with Limit size",
  MaterialCraft: "MaterialCraft CLI",
  "Univer Sheets": "Univer Sheets Core",
  "Agent-Native Mail": "Agent-Native Mail · reader component",
  "Agent-Native Clips": "Agent-Native Clips · transcript component",
  "Agent-Native Calendar": "Agent-Native Calendar · search component",
};

function reading(task: string, ms: number) {
  return {
    task,
    time:
      ms >= 1000
        ? (ms / 1000).toFixed(2) + " s"
        : Number(ms.toFixed(2)) + " ms",
  };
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
    const local = trial.local?.runs.find((run) => run.app === name);
    if (trial.local && local && validSeries(local))
      return median(trial.local.task, local.ms);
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

  if (name === "Compositor")
    return median(
      "PSD decoder only",
      decoder.results
        .filter((file) => file.outcome === "ok")
        .map((file) => file.median_ms),
    );
  if (name === "PhotoCraft" || name === "Photoshop") {
    const edit =
      name === "PhotoCraft" ? workflow.photocraft : workflow.photoshop;
    return reading("Complete edit", edit.medianMs);
  }
  const svg = exportsData.series.find(
    (r) => r.app === name && r.format === "SVG",
  );
  if (svg) return reading("SVG export", svg.medianMs);
  const editors: Partial<Record<string, number>> = {
    "VS Code": saves.medians.VS,
    "VS Code (OSS)": saves.medians.OSS,
    Zed: saves.medians.Zed,
    CodeEdit: saves.medians.CodeEdit,
    Lapce: saves.medians.Lapce,
  };
  const elapsed = editors[name];
  if (typeof elapsed === "number") return reading("Edit and save", elapsed);
  return undefined;
}

function largeEditorTask({ medians }: typeof desktop | typeof oss) {
  const row = medians.find((item) => item.MiB === 50);
  if (!row) throw new Error("Missing 50 MiB editor task");
  return row;
}

export const largeEditorTasks = [
  largeEditorTask(desktop),
  largeEditorTask(oss),
] as const;

// These studies predate the fieldwork format. Use only workloads with the same
// endpoint for every member of the cohort. Each task has at least three runs.
export function studyRatio(name: string) {
  const diagram = diagramTrials.find((row) => row.app === name);
  if (diagram) {
    const tasks = ["pan", "center"] as const;
    if (diagramTrials.some((row) => tasks.some((task) => row[task].length < 3)))
      return null;
    return medianMs(
      tasks.map(
        (task) =>
          medianMs(diagram[task]) /
          Math.min(...diagramTrials.map((row) => medianMs(row[task]))),
      ),
    );
  }
  const exports = exportsData.series.filter((s) => s.app === name);
  if (exports.length) {
    const formats = ["SVG", "PDF", "PNG", "JPEG"];
    const ratios = formats.map((format) => {
      const group = exportsData.series.filter((s) => s.format === format);
      const current = group.find((s) => s.app === name);
      if (
        !current ||
        group.length !== 3 ||
        group.some((s) => s.samplesMs.length < 3)
      )
        throw new Error("Incomplete frame exports for " + format);
      return current.medianMs / Math.min(...group.map((s) => s.medianMs));
    });
    return medianMs(ratios);
  }
  if (name === "PhotoCraft" || name === "Photoshop") {
    const times = name === "PhotoCraft" ? large.photocraft : large.photoshop;
    // Opening and inversion have different redraw endpoints. Both export
    // timers run from save confirmation to a local file on disk.
    return medianMs(
      (["pngMs", "jpegMs"] as const).map(
        (key) =>
          times[key] / Math.min(large.photocraft[key], large.photoshop[key]),
      ),
    );
  }
  if (name === "VS Code (OSS)") {
    const [vs, server] = largeEditorTasks;
    return medianMs([
      ...(["openMs", "insertMs"] as const).map((key) => {
        return server[key] / Math.min(vs[key], server[key]);
      }),
      visible.OSS / Math.min(visible.VS, visible.OSS),
      saves.medians.OSS / Math.min(saves.medians.VS, saves.medians.OSS),
    ]);
  }
  const editor = name === "VS Code" ? "VS" : name;
  if (
    editor === "VS" ||
    editor === "Lapce" ||
    editor === "CodeEdit" ||
    editor === "Zed"
  ) {
    const first = Math.min(
      visible.VS,
      visible.Lapce,
      visible.CodeEdit,
      visible.Zed,
    );
    const upper = (runs: typeof launches.Zed) =>
      medianMs(runs.map((r) => r.high));
    const launch = upper(launches[editor === "VS" ? "VS Code" : editor]);
    return medianMs([
      visible[editor] / first,
      launch / Math.min(...Object.values(launches).map(upper)),
    ]);
  }
  return null;
}
