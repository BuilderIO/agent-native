import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import type { DocsLocale } from "../components/docs-locale";

export type GuideI18nBundle = Record<string, { h: string; t: string }>;
export type RequiredUnit = { id: string; en: string };
export type GuideI18nKind = "shared" | "comparison" | "review";

// Must match the Stage 2 extractors/assembler 100%: sha256(en.trim()).slice(0, 12).
export function sourceHash(en: string): string {
  return createHash("sha256").update(en.trim()).digest("hex").slice(0, 12);
}

const LOCALE_PATTERN = /^[a-z]{2}-[A-Z]{2}$/;
const SEGMENT_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;

const cache = new Map<string, GuideI18nBundle | null>();

function bundlePath(
  locale: string,
  kind: GuideI18nKind,
  slugOrId: string | undefined,
): string | null {
  if (!LOCALE_PATTERN.test(locale)) return null;
  const root = join(
    dirname(fileURLToPath(import.meta.url)),
    "..",
    "data",
    "guides-i18n",
  );
  if (kind === "shared") return join(root, locale, "shared.json");
  if (!slugOrId || !SEGMENT_PATTERN.test(slugOrId)) return null;
  const folder = kind === "comparison" ? "comparisons" : "reviews";
  return join(root, locale, folder, `${slugOrId}.json`);
}

function parseBundle(raw: string): GuideI18nBundle | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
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
  let path: string | null = null;
  try {
    path = bundlePath(locale, kind, slugOrId);
  } catch {
    return null;
  }
  if (!path) return null;
  const cached = cache.get(path);
  if (cached !== undefined) return cached;
  let bundle: GuideI18nBundle | null = null;
  try {
    bundle = parseBundle(readFileSync(path, "utf8"));
  } catch {
    bundle = null;
  }
  cache.set(path, bundle);
  return bundle;
}

export function resolveUnit(
  bundle: GuideI18nBundle | null,
  unitId: string,
  currentEnglish: string,
): string | null {
  if (!bundle) return null;
  const entry = bundle[unitId];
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
