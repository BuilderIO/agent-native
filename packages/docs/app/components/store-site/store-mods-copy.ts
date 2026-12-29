import { useT } from "@agent-native/core/client/i18n";

import { hostApp } from "./store-mod-hosts";
import type { ModAppId } from "./store-mods-data";
import { legacySummaryKeys, modName, modSummary } from "./store-mods-text";
export { modName, modSummary };

export function useModCopy() {
  const t = useT();
  const s = (key: string, defaultValue: string) =>
    t(`store.mods.${key}`, { defaultValue });
  return {
    demo: (id: string, defaultValue: string) =>
      id === "dbeaver-compare-results" || id === "dbeaver-copy-mermaid"
        ? t(`store.modDemos.${id}`, { defaultValue })
        : undefined,
    appName: (id: Exclude<ModAppId, "t3">) =>
      s(`app.${id}`, hostApp(id)?.name ?? id),
    name: (id: string) =>
      t(`store.modNames.${id}`, { defaultValue: modName(id) }),
    summary: (id: string) => {
      const legacy = legacySummaryKeys[id];
      return legacy
        ? t(legacy, { defaultValue: modSummary(id) })
        : t(`store.modSummaries.${id}`, { defaultValue: modSummary(id) });
    },
  };
}
