export type DesignSortBy = "alphabetical" | "created" | "modified";
export type DesignSortOrder = "asc" | "desc";
export type DesignLibraryView = "grid" | "list";

export interface DesignLibraryPrefs {
  sortBy: DesignSortBy;
  order: DesignSortOrder;
  view: DesignLibraryView;
}

export const DESIGN_LIBRARY_PREFS_STORAGE_KEY = "design:library-prefs";

export const DEFAULT_DESIGN_LIBRARY_PREFS: DesignLibraryPrefs = {
  sortBy: "modified",
  order: "desc",
  view: "grid",
};

const SORT_BY: readonly DesignSortBy[] = [
  "alphabetical",
  "created",
  "modified",
];
const ORDER: readonly DesignSortOrder[] = ["asc", "desc"];
const VIEW: readonly DesignLibraryView[] = ["grid", "list"];

function pick<T extends string>(
  allowed: readonly T[],
  value: unknown,
  fallback: T,
): T {
  return allowed.find((candidate) => candidate === value) ?? fallback;
}

function getLocalStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    // coercion-ok: unavailable browser storage intentionally falls back to the defaults.
    return null;
  }
}

export function readDesignLibraryPrefs(
  storage: Pick<Storage, "getItem"> | null = getLocalStorage(),
): DesignLibraryPrefs {
  if (!storage) return DEFAULT_DESIGN_LIBRARY_PREFS;
  try {
    const raw = storage.getItem(DESIGN_LIBRARY_PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_DESIGN_LIBRARY_PREFS;
    const parsed: unknown = JSON.parse(raw);
    const record =
      typeof parsed === "object" && parsed !== null
        ? (parsed as Record<string, unknown>)
        : {};
    return {
      sortBy: pick(SORT_BY, record.sortBy, DEFAULT_DESIGN_LIBRARY_PREFS.sortBy),
      order: pick(ORDER, record.order, DEFAULT_DESIGN_LIBRARY_PREFS.order),
      view: pick(VIEW, record.view, DEFAULT_DESIGN_LIBRARY_PREFS.view),
    };
  } catch {
    // coercion-ok: unreadable stored preferences fall back to the defaults.
    return DEFAULT_DESIGN_LIBRARY_PREFS;
  }
}

export function writeDesignLibraryPrefs(
  prefs: DesignLibraryPrefs,
  storage: Pick<Storage, "setItem"> | null = getLocalStorage(),
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(DESIGN_LIBRARY_PREFS_STORAGE_KEY, JSON.stringify(prefs));
    return true;
  } catch {
    // coercion-ok: a non-persisted preference is an acceptable browser-storage fallback.
    return false;
  }
}
