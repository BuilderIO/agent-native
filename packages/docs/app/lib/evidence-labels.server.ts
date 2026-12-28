import { options } from "../components/store-site/store-comparison-sources";
import { development } from "../components/store-site/store-development";
import translations from "../components/store-site/store-evidence-labels.json";

const catalogs: Partial<Record<string, Record<string, string>>> = translations;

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
    add(options[name]?.note);
    add(development(name)?.changes?.scope);
  }
  return labels;
}
