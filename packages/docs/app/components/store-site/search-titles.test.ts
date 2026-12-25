import { expect, it } from "vitest";

import { reviews } from "./guides";
import { searchTitles } from "./search-titles";
import { storeApps } from "./store-content";
import { storeAppPage } from "./store-pages";

it("says what each Store app does when its usual title is only its name", () => {
  const nameOnly = storeApps.flatMap((app) => {
    const { path, title } = storeAppPage(app);
    // Excalidraw keeps its usual title so the others can be compared with it.
    return title.replace(" · Agent-Native", "") === app.name &&
      app.id !== "excalidraw"
      ? { name: app.name, path }
      : [];
  });
  expect(
    Object.keys(searchTitles)
      .filter((path) => path.startsWith("/apps/store/"))
      .sort(),
  ).toEqual(nameOnly.map(({ path }) => path).sort());
  expect(
    nameOnly.filter(
      ({ name, path }) => !searchTitles[path]?.startsWith(name + " - "),
    ),
  ).toEqual([]);
});

it("calls every English review a review and gives its year", () => {
  expect(
    reviews
      .map(({ path, title }) => searchTitles[path] ?? title)
      .filter((title) => !/ review\b.*\b2027\b/.test(title)),
  ).toEqual([]);
});
