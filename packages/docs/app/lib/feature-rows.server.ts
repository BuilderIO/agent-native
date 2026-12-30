import featureRowRegistryData from "../components/store-site/store-feature-row-registry.json";
import {
  assembleFeatureRows,
  resolveLocalizedFeatureRows,
  warnMissingFeatureTranslations,
  type FeatureGrid,
  type FeatureRowRegistry,
} from "../components/store-site/store-photo-report-data";

const featureRowRegistry = featureRowRegistryData as unknown as Record<
  string,
  FeatureRowRegistry
>;

/**
 * Server-only resolution of translated feature-row names for one guide.
 * Returns {} when any rendered row lacks a valid translation, so the page
 * omits the whole feature table for that locale (grades still show).
 */
export function localizedFeatureRows(
  locale: string,
  slug: string,
  grid?: FeatureGrid,
): { featureNames?: string[]; appendixNames?: string[] } {
  if (locale === "en-US") return {};
  const assembled = assembleFeatureRows(slug, grid);
  if (!assembled) return {};
  const registry: FeatureRowRegistry = featureRowRegistry[locale] ?? {};
  warnMissingFeatureTranslations(locale, slug, assembled.rows, registry);
  const featureNames = resolveLocalizedFeatureRows(
    locale,
    slug,
    assembled.rows,
    registry,
  );
  if (!featureNames) return {};
  let appendixNames: string[] | undefined;
  if (assembled.appendix) {
    const appendixRows = assembled.appendix.rows.map((row) => ({
      id: row.feature,
      name: row.feature,
      tracker: true,
    }));
    warnMissingFeatureTranslations(locale, slug, appendixRows, registry);
    appendixNames = resolveLocalizedFeatureRows(
      locale,
      slug,
      appendixRows,
      registry,
    );
    if (!appendixNames) return {};
  }
  return appendixNames ? { featureNames, appendixNames } : { featureNames };
}

/**
 * Returns a copy of `grid` with row names replaced by their localized labels
 * from `store-feature-row-registry.json`, leaving `grid` unchanged for `en-US`
 * or when any row lacks a valid translation.
 */
export function localizeFeatureGrid<Row extends FeatureGrid["rows"][number]>(
  locale: string,
  slug: string,
  grid: { apps: string[]; rows: Row[] } | undefined,
  { featureNames } = localizedFeatureRows(locale, slug, grid),
) {
  if (!grid || locale === "en-US") return grid;
  if (!featureNames) return grid;
  return {
    ...grid,
    rows: grid.rows.map((row, i) => ({
      ...row,
      name: featureNames[i] ?? row.name,
    })),
  };
}
