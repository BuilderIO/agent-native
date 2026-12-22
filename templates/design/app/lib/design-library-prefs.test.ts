import { describe, expect, it } from "vitest";

import {
  DEFAULT_DESIGN_LIBRARY_PREFS,
  DESIGN_LIBRARY_PREFS_STORAGE_KEY,
  readDesignLibraryPrefs,
  writeDesignLibraryPrefs,
} from "./design-library-prefs";

function memoryStorage(initial?: string) {
  const values = new Map<string, string>();
  if (initial !== undefined) {
    values.set(DESIGN_LIBRARY_PREFS_STORAGE_KEY, initial);
  }
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
  };
}

describe("design library preferences", () => {
  it("round-trips the sort, order and view", () => {
    const storage = memoryStorage();
    const prefs = {
      sortBy: "alphabetical",
      order: "asc",
      view: "list",
    } as const;
    expect(writeDesignLibraryPrefs(prefs, storage)).toBe(true);
    expect(readDesignLibraryPrefs(storage)).toEqual(prefs);
  });

  it("falls back per field for unknown values and wholly for unreadable data", () => {
    expect(
      readDesignLibraryPrefs(
        memoryStorage('{"sortBy":"size","order":"asc","view":"list"}'),
      ),
    ).toEqual({ ...DEFAULT_DESIGN_LIBRARY_PREFS, order: "asc", view: "list" });
    expect(readDesignLibraryPrefs(memoryStorage("not json"))).toEqual(
      DEFAULT_DESIGN_LIBRARY_PREFS,
    );
    expect(readDesignLibraryPrefs(null)).toEqual(DEFAULT_DESIGN_LIBRARY_PREFS);
  });

  it("reports a failed write", () => {
    expect(
      writeDesignLibraryPrefs(DEFAULT_DESIGN_LIBRARY_PREFS, {
        setItem: () => {
          throw new Error("quota");
        },
      }),
    ).toBe(false);
  });
});
