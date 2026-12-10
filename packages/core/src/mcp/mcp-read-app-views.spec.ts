import { fileURLToPath } from "node:url";

import { beforeAll, describe, expect, it } from "vitest";

import {
  BASELINE_PATH,
  readReadAppViews,
} from "../../../../scripts/guard-no-new-read-app-views.js";
import {
  LOAD_TIMEOUT_MS,
  catalogBaselineForApps,
  catalogTemplateScope,
  loadAppCatalogs,
  templateIdsWithAgentChat,
  readActionsOpeningWholeApp,
  type AppCatalog,
} from "./advertised-catalog.harness.js";

const VIEWS = readReadAppViews(
  fileURLToPath(new URL("../../../../", import.meta.url)),
);

let apps: AppCatalog[] = [];

function openingIds(): Set<string> {
  const ids = new Set<string>();
  for (const app of apps) {
    for (const name of readActionsOpeningWholeApp(app)) {
      ids.add(`${app.appId}/${name}`);
    }
  }
  return ids;
}

describe("read-only actions show a piece of the app or nothing", () => {
  beforeAll(async () => {
    apps = await loadAppCatalogs();
  }, LOAD_TIMEOUT_MS);

  it("finds every eligible app's catalog", () => {
    expect(apps.map((app) => app.appId)).toEqual(templateIdsWithAgentChat());
  });

  it("finds the full app catalog inventory", ({ skip }) => {
    skip(
      catalogTemplateScope.isScoped,
      "The full catalog count requires an unscoped run",
    );
    expect(apps.length).toBeGreaterThan(10);
  });

  it("keeps new read-only actions from opening the whole app", () => {
    const missing = [...openingIds()]
      .filter((id) => {
        const [section, name] = id.split("/") as [string, string];
        return !VIEWS[section]?.includes(name);
      })
      .sort();
    expect(
      missing.map(
        (id) =>
          `${id} is read-only but opens the whole app in the chat: its embedApp() view asks for the side panel. ` +
          "A read, list or search answers in text with its link. To show the user one thing, such as a clip or a chart, " +
          'use `embedApp({ display: "inline" })` on a route that renders only that piece. When the user asks to open the app, ' +
          "the built-in open_app tool does it. " +
          `Do not add it to ${BASELINE_PATH}: that baseline may only shrink (guard:no-new-read-app-views rejects added ids).`,
      ),
    ).toEqual([]);
  });

  it("keeps the baseline limited to read-only actions that still open the whole app", () => {
    const opening = openingIds();
    const baseline = catalogBaselineForApps(
      VIEWS,
      apps.map((app) => app.appId),
    );
    const stale = Object.entries(baseline).flatMap(([section, names]) =>
      names
        .filter((name) => !opening.has(`${section}/${name}`))
        .map((name) => `${section}/${name}`),
    );
    expect(
      stale.map(
        (id) =>
          `${id} in ${BASELINE_PATH} names an action that was removed, is no longer read-only, or no longer opens the whole app. Delete it.`,
      ),
    ).toEqual([]);
  });
});
