import { options } from "../components/store-site/store-comparison-sources";
import translations from "../components/store-site/store-evidence-labels.json";

const catalogs: Partial<Record<string, Record<string, string>>> = translations;

/**
 * Every string in a page’s data, so the row labels, picture labels and captions
 * in it can be looked up with the names.
 */
export function pageStrings(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (!value || typeof value !== "object") return [];
  return Object.values(value).flatMap(pageStrings);
}

// Send only the evidence used by this page, never the full translation catalog.
export function localizedEvidenceLabels(
  locale: string,
  names: readonly string[],
) {
  const catalog = catalogs[locale];
  if (!catalog) return undefined;
  const labels: Record<string, string> = {};
  function add(source?: string) {
    if (source && catalog?.[source]) labels[source] = catalog[source];
  }
  add("Customization");
  add("Customize with mods");
  for (const name of new Set(names)) {
    add(name);
    add(options[name]?.note);
  }
  return labels;
}
