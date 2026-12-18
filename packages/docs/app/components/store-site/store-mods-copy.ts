import { useT } from "@agent-native/core/client/i18n";

import { apps } from "./store-content";
import type { ModAppId } from "./store-mods-data";
import { legacySummaryKeys, modName, modSummary } from "./store-mods-text";
export { modName, modSummary };
const appNames = new Map(apps.map((app) => [app.id, app.name]));

export function useModCopy() {
  const t = useT();
  const s = (key: string, defaultValue: string) =>
    t(`store.mods.${key}`, { defaultValue });
  return {
    allApps: s("allApps", "All apps"),
    filterByApp: s("filterByApp", "Filter mods by app"),
    appName: (id: Exclude<ModAppId, "t3">) =>
      s(`app.${id}`, appNames.get(id) ?? id),
    name: (id: string) => s(`${id}.name`, modName(id)),
    summary: (id: string) => {
      const legacy = legacySummaryKeys[id];
      return legacy
        ? t(legacy, { defaultValue: modSummary(id) })
        : t(`store.modSummaries.${id}`, { defaultValue: modSummary(id) });
    },
  };
}
