import type { Trial } from "../components/store-site/store-fieldwork";
import taskLabelsData from "../components/store-site/store-task-labels.json";

const registry = taskLabelsData as Partial<
  Record<string, Record<string, string>>
>;

/**
 * Server-only lookup of translated speed-trial task labels for one page.
 * Returns only the tasks referenced by `trials` so client loader payloads stay tiny.
 */
export function localizedTaskLabels(
  locale: string,
  trials: readonly (Trial | undefined)[],
): Record<string, string> | undefined {
  if (locale === "en-US") return undefined;
  const map = registry[locale];
  if (!map) return undefined;
  const out: Record<string, string> = {};
  let count = 0;
  for (const trial of trials) {
    if (!trial) continue;
    for (const run of trial.runs) {
      for (const { task } of run.tasks) {
        const translated = map[task];
        if (translated && !(task in out)) {
          out[task] = translated;
          count++;
        }
      }
    }
  }
  return count > 0 ? out : undefined;
}
