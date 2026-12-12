import { useEffect, useLayoutEffect, useRef } from "react";

import {
  type GoogleFontCatalogEntry,
  type GoogleFontCatalogState,
  STATIC_GOOGLE_FONTS,
  getGoogleFontCatalogState,
  getGoogleFontPreviewStatus,
  googleFontPreviewFamily,
  googleFontFamilyQuery,
  googleFontFamilyValue,
  googleFontPreviewFace,
  loadGoogleFontCatalog,
  requestGoogleFontPreviews,
  resolveGoogleFont,
} from "./google-fonts.js";

export interface FontFamilyOption {
  value: string;
  key?: string;
  label?: string;
}

/** `[family, css2 axis spec]` for the families the picker offers offline. */
export const GOOGLE_FONT_FAMILIES: readonly (readonly [string, string])[] =
  STATIC_GOOGLE_FONTS.map((entry) => {
    const query = googleFontFamilyQuery(entry) ?? "";
    return [entry.family, query.slice(query.indexOf(":") + 1)] as const;
  });

export const GOOGLE_FONT_QUERIES = Object.fromEntries(
  STATIC_GOOGLE_FONTS.map((entry) => [
    entry.family,
    googleFontFamilyQuery(entry) ?? "",
  ]),
) as Record<string, string>;

const BUILTIN_FONT_FAMILY_OPTIONS = [
  { value: "inherit", key: "inherit" },
  { value: "sans-serif", key: "sansSerif" },
  { value: "serif", key: "serif" },
  { value: "monospace", key: "monospace" },
  { value: "'Inter', sans-serif", key: "inter" },
  { value: "'Poppins', sans-serif", key: "poppins" },
  { value: "'Playfair Display', serif", key: "playfairDisplay" },
  { value: "'JetBrains Mono', monospace", key: "jetBrainsMono" },
] as const satisfies readonly FontFamilyOption[];

const BUILTIN_FONT_FAMILY_NAMES = new Set(
  BUILTIN_FONT_FAMILY_OPTIONS.map((option) =>
    option.value.replace(/^['"]([^'"]+)['"].*$/, "$1"),
  ),
);

export const FONT_FAMILY_OPTIONS: readonly FontFamilyOption[] = [
  ...BUILTIN_FONT_FAMILY_OPTIONS,
  ...GOOGLE_FONT_FAMILIES.filter(
    ([family]) => !BUILTIN_FONT_FAMILY_NAMES.has(family),
  ).map(([family]) => ({
    value: `'${family}', sans-serif`,
    label: family,
  })),
];

function cleanFontFamilyName(value: string): string {
  const trimmed = value.trim();
  return (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
    ? trimmed.slice(1, -1).trim()
    : trimmed;
}

export function splitFontFamilyList(value: string | undefined): string[] {
  if (!value?.trim()) return [];
  const families: string[] = [];
  let token = "";
  let quote: '"' | "'" | null = null;
  for (let index = 0; index < value.length; index += 1) {
    const char = value[index];
    if ((char === '"' || char === "'") && value[index - 1] !== "\\") {
      if (quote === char) quote = null;
      else if (!quote) quote = char;
    }
    if (char === "," && !quote) {
      const family = cleanFontFamilyName(token);
      if (family) families.push(family);
      token = "";
    } else token += char;
  }
  const family = cleanFontFamilyName(token);
  if (family) families.push(family);
  return families;
}

function normalizeFontFamilyName(value: string): string {
  return cleanFontFamilyName(value).replace(/\s+/g, " ").toLowerCase();
}

function normalizeFontFamilyStack(value: string): string {
  return splitFontFamilyList(value).map(normalizeFontFamilyName).join(",");
}

export function displayFontFamilyName(value: string | undefined): string {
  const first = splitFontFamilyList(value)[0];
  if (!first) return "Sans Serif";
  const normalized = normalizeFontFamilyName(first);
  if (normalized === "sans-serif") {
    return "Sans Serif";
  }
  if (normalized === "serif") return "Serif";
  if (normalized === "monospace") {
    return "Monospace";
  }
  if (normalized === "system-ui" || normalized === "-apple-system")
    return "System UI";
  if (normalized === "blinkmacsystemfont") {
    return "Apple System";
  }
  return first;
}

export function resolveFontFamilySelectValue(
  value: string | undefined,
): string {
  const raw = value?.trim();
  if (!raw) return "sans-serif";
  const normalizedStack = normalizeFontFamilyStack(raw);
  const exact = FONT_FAMILY_OPTIONS.find(
    (option) => normalizeFontFamilyStack(option.value) === normalizedStack,
  );
  if (exact) return exact.value;
  const first = normalizeFontFamilyName(splitFontFamilyList(raw)[0] ?? "");
  return (
    FONT_FAMILY_OPTIONS.find(
      (option) =>
        normalizeFontFamilyName(splitFontFamilyList(option.value)[0] ?? "") ===
        first,
    )?.value ?? raw
  );
}

export interface FontFamilySelectOption {
  value: string;
  label: string;
}

export function sortFontFamilyOptions<T extends FontFamilySelectOption>(
  options: readonly T[],
): T[] {
  return [...options].sort((a, b) => {
    if (a.value === "inherit") return -1;
    if (b.value === "inherit") return 1;
    return a.label.localeCompare(b.label);
  });
}

export interface FontFamilyPickerLabels {
  /** Heading over the fonts the caller passes in `documentFonts`. */
  documentFonts?: string;
  /** Heading over the full list, shown when `documentFonts` has a heading. */
  allFonts?: string;
  /** Inline note when the Google Fonts catalog could not be read. */
  catalogUnavailable?: string;
}

const PREFETCH_SCREENS = 5;
const WARM_SCREENS = 4;
const SEARCH_PRELOAD_ROWS = 300;
const GENERIC_FONT_FAMILIES = new Set(["serif", "sans-serif", "monospace"]);

/** A row of the font list: a group heading or a font to choose. */
export type FontPickerRow =
  | { kind: "header"; key: string; label: string }
  | {
      kind: "option";
      key: string;
      value: string;
      label: string;
      font?: GoogleFontCatalogEntry;
      /** A CSS font stack to draw the label in when there is no catalog face. */
      previewFamily?: string;
      custom?: true;
    };

/**
 * Which fonts the list offers: every font, the Google Fonts catalog only, or
 * the document's fonts with the caller's options that are not Google fonts.
 */
export type FontPickerSource = "all" | "google" | "design";

export function firstFamilyKey(value: string): string {
  return normalizeFontFamilyName(splitFontFamilyList(value)[0] ?? "");
}

export function buildFontPickerRows({
  options,
  catalogFonts,
  documentFonts,
  search,
  labels,
  source = "all",
}: {
  options: readonly FontFamilySelectOption[];
  catalogFonts: readonly GoogleFontCatalogEntry[] | undefined;
  documentFonts: readonly string[];
  search: string;
  labels: FontFamilyPickerLabels;
  source?: FontPickerSource;
}): FontPickerRow[] {
  const optionByFamily = new Map<string, FontFamilySelectOption>();
  for (const option of options) {
    const key = firstFamilyKey(option.value);
    if (key && !optionByFamily.has(key)) optionByFamily.set(key, option);
  }
  const fromFont = (
    font: GoogleFontCatalogEntry,
    keyPrefix: string,
  ): FontPickerRow => {
    const option = optionByFamily.get(font.family.toLowerCase());
    return {
      kind: "option",
      key: `${keyPrefix}:${font.family}`,
      value: option?.value ?? googleFontFamilyValue(font),
      label: option?.label ?? font.family,
      font,
    };
  };

  const documentRows: FontPickerRow[] = [];
  const seenDocumentFonts = new Set<string>();
  for (const name of documentFonts) {
    const key = firstFamilyKey(name);
    if (
      !key ||
      seenDocumentFonts.has(key) ||
      GENERIC_FONT_FAMILIES.has(key) ||
      key === "inherit"
    ) {
      continue;
    }
    seenDocumentFonts.add(key);
    const font = resolveGoogleFont(key, catalogFonts);
    const option = optionByFamily.get(key);
    if (font) documentRows.push(fromFont(font, "document"));
    else {
      const family = splitFontFamilyList(name)[0] ?? name;
      documentRows.push({
        kind: "option",
        key: `document:${key}`,
        value: option?.value ?? `"${family}", sans-serif`,
        label: option?.label ?? displayFontFamilyName(name),
      });
    }
  }

  const otherRows: FontPickerRow[] = [];
  const staticGoogleRows: FontPickerRow[] = [];
  for (const option of options) {
    const key = firstFamilyKey(option.value);
    const font =
      key && !GENERIC_FONT_FAMILIES.has(key)
        ? resolveGoogleFont(key, catalogFonts)
        : undefined;
    if (font && font.family.toLowerCase() === key) {
      staticGoogleRows.push({
        kind: "option",
        key: `font:${font.family}`,
        value: option.value,
        label: option.label,
        font,
      });
    } else {
      otherRows.push({
        kind: "option",
        key: `option:${option.value}`,
        value: option.value,
        label: option.label,
      });
    }
  }
  const libraryRows =
    source === "design"
      ? []
      : catalogFonts
        ? catalogFonts.map((font) => fromFont(font, "font"))
        : staticGoogleRows;
  if (source === "google") {
    documentRows.length = 0;
    otherRows.length = 0;
  } else if (source === "design") {
    const designRows = otherRows.filter((row) => {
      const key = row.kind === "option" ? firstFamilyKey(row.value) : "";
      return !GENERIC_FONT_FAMILIES.has(key) && key !== "inherit";
    });
    otherRows.length = 0;
    otherRows.push(...designRows);
  }

  const query = search.trim().toLocaleLowerCase();
  const matches = (rows: FontPickerRow[]) => {
    if (!query) return rows;
    const prefix: FontPickerRow[] = [];
    const contains: FontPickerRow[] = [];
    for (const row of rows) {
      if (row.kind !== "option") continue;
      const label = row.label.toLocaleLowerCase();
      if (label.startsWith(query)) prefix.push(row);
      else if (label.includes(query)) contains.push(row);
    }
    return [...prefix, ...contains];
  };
  const documentMatches = matches(documentRows);
  const allMatches = matches([...otherRows, ...libraryRows]);

  const rows: FontPickerRow[] = [];
  const withHeadings =
    documentMatches.length > 0 && labels.documentFonts !== undefined;
  if (withHeadings && labels.documentFonts) {
    rows.push({
      kind: "header",
      key: "h:document",
      label: labels.documentFonts,
    });
  }
  rows.push(...documentMatches);
  if (withHeadings && labels.allFonts && allMatches.length > 0) {
    rows.push({ kind: "header", key: "h:all", label: labels.allFonts });
  }
  rows.push(...allMatches);

  const customName = search
    .trim()
    .replace(/[\\"\p{Cc}]/gu, "")
    .trim();
  const exactExists = rows.some(
    (row) =>
      row.kind === "option" && row.label.trim().toLocaleLowerCase() === query,
  );
  if (customName && !exactExists && source !== "google") {
    rows.push({
      kind: "option",
      key: `custom:${customName}`,
      value: `"${customName}", sans-serif`,
      label: customName,
      custom: true,
    });
  }
  return rows;
}

const PREVIEW_FADE_MS = 120;

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

interface FontLabelClassNames {
  /** Classes for the label, in its face or not. */
  className?: string;
  /** Classes for a label whose face has not loaded, drawn in the UI font. */
  pendingClassName?: string;
}

const DEFAULT_LABEL_CLASS = "min-w-0 truncate";
const DEFAULT_PENDING_CLASS = "min-w-0 truncate text-muted-foreground";

/** A catalog font's name, drawn in its own face once the preview loads. */
export function FontPreviewLabel({
  font,
  label,
  className = DEFAULT_LABEL_CLASS,
  pendingClassName = DEFAULT_PENDING_CLASS,
}: {
  font: GoogleFontCatalogEntry;
  label: string;
} & FontLabelClassNames) {
  const loaded = getGoogleFontPreviewStatus(font.family) === "loaded";
  const labelRef = useRef<HTMLSpanElement>(null);
  const mountedLoaded = useRef(loaded);
  useLayoutEffect(() => {
    if (!loaded || mountedLoaded.current) return;
    mountedLoaded.current = true;
    const element = labelRef.current;
    if (!element || prefersReducedMotion() || !("animate" in element)) return;
    element.animate([{ opacity: 0.65 }, { opacity: 1 }], {
      duration: PREVIEW_FADE_MS,
      easing: "ease-out",
    });
  }, [loaded]);
  if (!loaded) {
    return (
      <span
        ref={labelRef}
        className={pendingClassName}
        data-font-preview="pending"
      >
        {label}
      </span>
    );
  }
  const face = googleFontPreviewFace(font);
  return (
    <span
      ref={labelRef}
      className={className}
      data-font-preview="loaded"
      style={{
        fontFamily: `"${googleFontPreviewFamily(font.family)}"`,
        fontWeight: face.weight,
        fontStyle: face.italic ? "italic" : "normal",
      }}
    >
      {label}
    </span>
  );
}

/** An option row's label, in the font it names when that face is available. */
export function FontPickerRowLabel({
  row,
  className = DEFAULT_LABEL_CLASS,
  pendingClassName = DEFAULT_PENDING_CLASS,
}: {
  row: Extract<FontPickerRow, { kind: "option" }>;
} & FontLabelClassNames) {
  if (row.font) {
    return (
      <FontPreviewLabel
        font={row.font}
        label={row.label}
        className={className}
        pendingClassName={pendingClassName}
      />
    );
  }
  const generic = firstFamilyKey(row.value);
  const fontFamily =
    row.previewFamily ??
    (GENERIC_FONT_FAMILIES.has(generic) ? generic : undefined);
  return (
    <span
      className={className}
      style={fontFamily === undefined ? undefined : { fontFamily }}
    >
      {row.label}
    </span>
  );
}

export function previewFonts(
  rows: readonly FontPickerRow[],
): GoogleFontCatalogEntry[] {
  return rows.flatMap((row) =>
    row.kind === "option" && row.font ? [row.font] : [],
  );
}

/**
 * Loads faces ahead of the scroll so rows arrive already in their face: the
 * rows on screen jump the queue, then several screens in the scroll
 * direction. Search results are short, so all of them load as you type.
 * Returns the handler a list calls with each new scroll offset.
 */
export function useFontPreviewPrefetch({
  open,
  rows,
  first,
  last,
  search,
  screenRows,
}: {
  open: boolean;
  rows: readonly FontPickerRow[];
  first: number;
  last: number;
  search: string;
  screenRows: number;
}): (scrollTop: number) => void {
  const scrollDirection = useRef<1 | -1>(1);
  const lastScrollTop = useRef(0);
  useEffect(() => {
    if (!open) return;
    requestGoogleFontPreviews(previewFonts(rows.slice(first, last)), "next");
    if (search.trim()) {
      requestGoogleFontPreviews(
        previewFonts(rows.slice(0, SEARCH_PRELOAD_ROWS)),
      );
      return;
    }
    const buffer = screenRows * PREFETCH_SCREENS;
    requestGoogleFontPreviews(
      previewFonts(
        scrollDirection.current === 1
          ? rows.slice(last, last + buffer)
          : rows.slice(Math.max(0, first - buffer), first).reverse(),
      ),
    );
  }, [open, rows, first, last, search, screenRows]);
  return (scrollTop) => {
    if (scrollTop !== lastScrollTop.current) {
      scrollDirection.current = scrollTop > lastScrollTop.current ? 1 : -1;
    }
    lastScrollTop.current = scrollTop;
  };
}

/**
 * Requests the faces of a font list's first screens, and of the screen around
 * the selected font, so the list opens already drawn in its faces.
 */
export function warmFontPickerPreviews({
  options,
  catalog,
  documentFonts,
  selectedKey,
  screenRows,
  source,
}: {
  options: readonly FontFamilySelectOption[];
  catalog?: GoogleFontCatalogState;
  documentFonts: readonly string[];
  selectedKey: string;
  screenRows: number;
  source?: FontPickerSource;
}): void {
  const request = (state: GoogleFontCatalogState) => {
    const warmRows = buildFontPickerRows({
      options,
      catalogFonts: state.status === "ready" ? state.fonts : undefined,
      documentFonts,
      search: "",
      labels: {},
      ...(source !== undefined ? { source } : {}),
    });
    const selected = warmRows.findIndex(
      (row) =>
        row.kind === "option" && firstFamilyKey(row.value) === selectedKey,
    );
    requestGoogleFontPreviews(
      previewFonts(warmRows.slice(0, screenRows * WARM_SCREENS)),
    );
    if (selected > 0) {
      requestGoogleFontPreviews(
        previewFonts(
          warmRows.slice(
            Math.max(0, selected - screenRows),
            selected + screenRows,
          ),
        ),
      );
    }
  };
  if (catalog) {
    request(catalog);
    return;
  }
  request(getGoogleFontCatalogState());
  void loadGoogleFontCatalog().then(request);
}

/** Runs `callback` once, when the browser is next idle after mount. */
export function useWarmWhenIdle(callback: () => void): void {
  const callbackRef = useRef(callback);
  useLayoutEffect(() => {
    callbackRef.current = callback;
  }, [callback]);
  useEffect(() => {
    if ("requestIdleCallback" in window) {
      const handle = window.requestIdleCallback(() => callbackRef.current(), {
        timeout: 2000,
      });
      return () => window.cancelIdleCallback(handle);
    }
    const timer = setTimeout(() => callbackRef.current(), 1000);
    return () => clearTimeout(timer);
  }, []);
}
