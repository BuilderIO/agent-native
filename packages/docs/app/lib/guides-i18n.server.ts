import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import type { DocsLocale } from "../components/docs-locale";
import {
  sourceHash,
  walkAlternativesGuide,
  walkAppGuide,
  walkGradeReasons,
  walkGuideData,
  walkHighlights,
  walkOriginalGuide,
  type GuideI18nBundle,
  type GuideI18nEntry,
  type RequiredUnit,
} from "./guides-i18n-walk";

export { sourceHash, type GuideI18nBundle, type RequiredUnit };
export type GuideI18nKind = "shared" | "comparison" | "review";

const LOCALE_PATTERN = /^[a-z]{2}-[A-Z]{2}$/;
const SEGMENT_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;

function viteServer(env?: { SSR: boolean }) {
  return env?.SSR;
}

const globLoaders: Partial<Record<string, () => Promise<unknown>>> = viteServer(
  import.meta.env,
)
  ? import.meta.glob("../i18n/guides/*/{comparisons,reviews}/*.json", {
      import: "default",
    })
  : {};

const cache = new Map<string, GuideI18nBundle | null>();

function relativeKey(
  locale: string,
  kind: GuideI18nKind,
  slugOrId: string | undefined,
): string | null {
  if (!LOCALE_PATTERN.test(locale)) return null;
  if (kind === "shared") return `../i18n/guides/${locale}/shared.json`;
  if (!slugOrId || !SEGMENT_PATTERN.test(slugOrId)) return null;
  const folder = kind === "comparison" ? "comparisons" : "reviews";
  return `../i18n/guides/${locale}/${folder}/${slugOrId}.json`;
}

function bundlePath(
  locale: string,
  kind: GuideI18nKind,
  slugOrId: string | undefined,
): string | null {
  if (!LOCALE_PATTERN.test(locale)) return null;
  const root = join(
    dirname(fileURLToPath(import.meta.url)),
    "..",
    "i18n",
    "guides",
  );
  if (kind === "shared") return join(root, locale, "shared.json");
  if (!slugOrId || !SEGMENT_PATTERN.test(slugOrId)) return null;
  const folder = kind === "comparison" ? "comparisons" : "reviews";
  return join(root, locale, folder, `${slugOrId}.json`);
}

function parseBundleObject(parsed: unknown): GuideI18nBundle | null {
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
    return null;
  const units = (parsed as { units?: unknown }).units;
  if (!units || typeof units !== "object" || Array.isArray(units)) return null;
  const bundle: GuideI18nBundle = {};
  for (const [id, entry] of Object.entries(units)) {
    if (
      entry &&
      typeof entry === "object" &&
      typeof (entry as { h?: unknown }).h === "string" &&
      typeof (entry as { t?: unknown }).t === "string"
    ) {
      bundle[id] = entry as { h: string; t: string };
    }
  }
  return bundle;
}

export function loadGuideI18n(
  locale: DocsLocale,
  kind: GuideI18nKind,
  slugOrId?: string,
): GuideI18nBundle | null {
  if (locale === "en-US") return null;
  const path = bundlePath(locale, kind, slugOrId);
  if (!path) return null;
  const cached = cache.get(path);
  if (cached !== undefined) return cached;
  let bundle: GuideI18nBundle | null = null;
  try {
    bundle = parseBundleObject(JSON.parse(readFileSync(path, "utf8")));
  } catch {
    bundle = null;
  }
  cache.set(path, bundle);
  return bundle;
}

export async function loadGuideI18nAsync(
  locale: DocsLocale,
  kind: GuideI18nKind,
  slugOrId?: string,
): Promise<GuideI18nBundle | null> {
  if (locale === "en-US") return null;
  const key = relativeKey(locale, kind, slugOrId);
  if (!key) return null;
  const cached = cache.get(key);
  if (cached !== undefined) return cached;
  const loader = globLoaders[key];
  if (loader) {
    try {
      const mod = await loader();
      const bundle = parseBundleObject(mod);
      cache.set(key, bundle);
      return bundle;
    } catch {
      cache.set(key, null);
      return null;
    }
  }
  const sync = loadGuideI18n(locale, kind, slugOrId);
  cache.set(key, sync);
  return sync;
}

export function resolveUnit(
  bundle: GuideI18nBundle | null,
  unitId: string,
  currentEnglish: string,
): string | null {
  if (!bundle) return null;
  const entry: GuideI18nEntry | undefined = Object.hasOwn(bundle, unitId)
    ? bundle[unitId]
    : undefined;
  if (!entry) return null;
  if (entry.h !== sourceHash(currentEnglish)) return null;
  if (!entry.t.trim()) return null;
  return entry.t;
}

export function isPageTranslationComplete(
  bundle: GuideI18nBundle | null,
  requiredUnits: RequiredUnit[],
): boolean {
  if (!bundle || requiredUnits.length === 0) return false;
  return requiredUnits.every(
    (unit) => resolveUnit(bundle, unit.id, unit.en) !== null,
  );
}

export function resolveLocalizedMap(
  bundle: GuideI18nBundle | null,
  requiredUnits: RequiredUnit[],
): Record<string, string> | null {
  if (!isPageTranslationComplete(bundle, requiredUnits)) return null;
  const map: Record<string, string> = {};
  for (const unit of requiredUnits) {
    map[unit.id] = resolveUnit(bundle, unit.id, unit.en) as string;
  }
  return map;
}

export function applyComparisonBundle<
  A extends { slug: string },
  O extends { slug: string },
  C extends { slug: string },
  G,
>(
  bundle: GuideI18nBundle | null,
  slug: string,
  input: {
    alt: A | undefined;
    orig?: O | undefined;
    cmp?: C | undefined;
    gr?: G | undefined;
  },
) {
  if (!bundle || !input.alt) return null;
  let total = 0;
  let missing = 0;
  const visit = (id: string, en: string) => {
    total++;
    const t = resolveUnit(bundle, id, en);
    if (t === null) {
      missing++;
      return en;
    }
    return t;
  };
  const alt = walkAlternativesGuide(input.alt, visit);
  const orig = input.orig ? walkOriginalGuide(input.orig, visit) : undefined;
  const cmp = input.cmp ? walkGuideData(input.cmp, visit) : undefined;
  const gr = input.gr
    ? walkGradeReasons("alternatives/" + slug, input.gr, visit)
    : undefined;
  if (total === 0 || (total - missing) / total < 0.8) return null;
  return { alt, orig, cmp, gr };
}

export function applyReviewBundle<
  R extends { id: string },
  O extends { slug: string },
  H extends readonly unknown[],
  G,
>(
  bundle: GuideI18nBundle | null,
  origBundle: GuideI18nBundle | null,
  id: string,
  input: { rev: R; orig?: O; hl?: H; gr?: G | undefined },
) {
  if (!bundle) return null;
  let total = 0;
  let missing = 0;
  const visit = (uid: string, en: string) => {
    total++;
    const t = resolveUnit(bundle, uid, en) ?? resolveUnit(origBundle, uid, en);
    if (t === null) {
      missing++;
      return en;
    }
    return t;
  };
  const rev = walkAppGuide(input.rev, visit);
  const orig = input.orig ? walkOriginalGuide(input.orig, visit) : undefined;
  const hl = input.hl?.length ? walkHighlights(id, input.hl, visit) : input.hl;
  const gr = input.gr
    ? walkGradeReasons("reviews/" + id, input.gr, visit)
    : undefined;
  if (total === 0 || (total - missing) / total < 0.8) return null;
  return { rev, orig, hl, gr };
}
