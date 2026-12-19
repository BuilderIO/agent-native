import { useT } from "@agent-native/core/client/i18n";

import { alternativesForApp } from "./store-alternatives-data";
import { apps } from "./store-content";
import { modDetail } from "./store-mod-details";
import { modName, modSummary, useModCopy } from "./store-mods-copy";
import type { Mod } from "./store-mods-data";

function normalize(text: string) {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[-_\s]+/g, " ")
    .trim();
}

export function isModNameMatch(term: string, mod: Mod, localizedName: string) {
  const query = normalize(term);
  return (
    !!query &&
    [localizedName, modName(mod.id), mod.id].some(
      (name) => normalize(name) === query,
    )
  );
}

export function matchesSearch(term: string, fields: string[]) {
  const haystack = normalize(fields.join(" "));
  const query = normalize(term);
  return !!query && query.split(" ").every((word) => haystack.includes(word));
}

export function useModSearch(term: string) {
  const t = useT();
  const copy = useModCopy();
  return (mod: Mod) => {
    if (!term) return true;
    const detail = modDetail(mod);
    return matchesSearch(term, [
      mod.id,
      ...(apps.find((app) => app.id === mod.app)?.aliases ?? []),
      mod.app === "t3" ? "T3 Code" : copy.appName(mod.app),
      copy.name(mod.id),
      copy.summary(mod.id),
      modName(mod.id),
      modSummary(mod.id),
      ...alternativesForApp(mod.app).map(({ name }) => name),
      detail && "id" in detail
        ? t(`store.modGuides.${detail.id}.task`, { defaultValue: detail.task })
        : "",
    ]);
  };
}
