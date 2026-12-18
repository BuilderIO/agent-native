import { useShellSettled } from "../../shell-ready";
import { storeApps, type App } from "./store-content";
import { mods, type Mod } from "./store-mods-data";

// Keep the same ranking across filters, tabs and Back within a document.
// SSR and the first hydration render both use the curated order.
const rank = new Map<App | Mod, number>(
  typeof window === "undefined"
    ? []
    : [...storeApps, ...mods].map((item) => [item, Math.random()]),
);

export function useShelfItems<T extends App | Mod>(
  items: readonly T[],
  candidates: readonly T[],
  shuffleRows = false,
) {
  const mounted = useShellSettled();
  function order(list: readonly T[]) {
    return mounted
      ? [...list].sort((a, b) => (rank.get(a) ?? 0) - (rank.get(b) ?? 0))
      : list;
  }
  const picks = order(candidates.filter((item) => items.includes(item))).slice(
    0,
    2,
  );
  const rows = (shuffleRows ? order(items) : items).filter(
    (item) => !picks.includes(item),
  );
  return { picks, rows };
}
