import { options } from "../components/store-site/store-comparison-sources";
import translations from "../components/store-site/store-evidence-labels.json";

const catalogs: Partial<Record<string, Record<string, string>>> = translations;

// Send only the evidence used by this page, never the full translation catalog.
export function localizedEvidenceLabels(
  locale: string,
  names: readonly string[],
  /** The page’s data, for the row labels, picture labels and captions in it. */
  page?: unknown,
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
    add(options[name]?.note);
  }
  function addAll(value: unknown) {
    if (typeof value === "string") add(value);
    else if (value && typeof value === "object")
      Object.values(value).forEach(addAll);
  }
  addAll(page);
  return labels;
}
