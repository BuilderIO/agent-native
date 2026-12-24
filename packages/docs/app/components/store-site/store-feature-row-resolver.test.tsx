// @vitest-environment jsdom
import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import {
  cleanup,
  render as testingRender,
  waitFor,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, assert, expect, it, vi } from "vitest";

import { docsI18nCatalog } from "../../i18n";
import { localizedFeatureRows } from "../../lib/feature-rows.server";
import { FeatureReport } from "./store-photo-report";
import {
  assembleFeatureRows,
  missingFeatureTranslations,
  resolveLocalizedFeatureRows,
  warnMissingFeatureTranslations,
  type FeatureRowRegistry,
} from "./store-photo-report-data";

function render(ui: ReactNode, locale: "en-US" | "fr-FR" = "en-US") {
  return testingRender(
    <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale={locale}>
      {ui}
    </AgentNativeI18nProvider>,
  );
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const registry: FeatureRowRegistry = {
  "test-guide": {
    "row-a": { english: "Alpha feature", name: "Fonction alpha" },
    "tracker:Beta feature": { english: "Beta feature", name: "Fonction bêta" },
  },
};
const rows = [
  { id: "row-a", name: "Alpha feature" },
  { id: "extra-1", name: "Beta feature", tracker: true },
];

it("returns English names unchanged for en-US", () => {
  assert.deepEqual(
    resolveLocalizedFeatureRows("en-US", "test-guide", rows, {}),
    ["Alpha feature", "Beta feature"],
  );
});

it("resolves translated names by row id and tracker key", () => {
  assert.deepEqual(
    resolveLocalizedFeatureRows("fr-FR", "test-guide", rows, registry),
    ["Fonction alpha", "Fonction bêta"],
  );
});

it("refuses the whole guide when one row is missing or stale", () => {
  const withMissing = [...rows, { id: "row-b", name: "Gamma feature" }];
  assert.isUndefined(
    resolveLocalizedFeatureRows("fr-FR", "test-guide", withMissing, registry),
  );
  assert.deepEqual(
    missingFeatureTranslations("fr-FR", "test-guide", withMissing, registry),
    [{ rowId: "row-b", english: "Gamma feature" }],
  );
  const stale: FeatureRowRegistry = {
    "test-guide": {
      "row-a": { english: "Old alpha wording", name: "Fonction alpha" },
      "tracker:Beta feature": {
        english: "Beta feature",
        name: "Fonction bêta",
      },
    },
  };
  assert.isUndefined(
    resolveLocalizedFeatureRows("fr-FR", "test-guide", rows, stale),
  );
});

it("prints missing translations once and never for English", () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const withMissing = [...rows, { id: "row-b", name: "Gamma feature" }];
  warnMissingFeatureTranslations("fr-FR", "test-guide", withMissing, registry);
  warnMissingFeatureTranslations("fr-FR", "test-guide", withMissing, registry);
  warnMissingFeatureTranslations("en-US", "test-guide", withMissing, registry);
  assert.equal(warn.mock.calls.length, 1);
  assert.include(String(warn.mock.calls[0]?.[0]), "MISSING_TRANSLATION");
  assert.include(String(warn.mock.calls[0]?.[0]), "row=row-b");
});

it("renders the feature table in French only with resolved names", async () => {
  const assembled = assembleFeatureRows("lightroom");
  assert.isDefined(assembled);
  const localized = localizedFeatureRows("fr-FR", "lightroom");
  assert.isDefined(localized.featureNames);
  const names = localized.featureNames ?? [];
  assert.equal(names.length, assembled?.rows.length);
  const view = render(
    <FeatureReport slug="lightroom" resolvedNames={names} />,
    "fr-FR",
  );
  await waitFor(() => {
    assert.include(
      view.container.textContent ?? "",
      "Comparatif des fonctionnalités",
    );
  });
  assert.include(view.container.textContent ?? "", "Pris en charge");
  for (const name of names.slice(0, 3)) {
    assert.include(view.container.textContent ?? "", name);
  }
  expect(view.container.textContent).not.toContain("Feature comparison");
});

it("renders nothing on translated pages without resolved names", () => {
  const view = render(<FeatureReport slug="lightroom" />, "fr-FR");
  assert.equal(view.container.textContent?.trim(), "");
});

it("keeps the English feature table unchanged", () => {
  const view = render(<FeatureReport slug="lightroom" />);
  assert.include(view.container.textContent ?? "", "Feature comparison");
  assert.include(view.container.textContent ?? "", "Supported");
});
