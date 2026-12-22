import {
  isDesignTokenType,
  type DesignTokenType,
} from "./design-token-types.js";
import {
  isDirectCssVarSelectionKey,
  isSafeCssTokenValue,
  isSafeCssVarName,
  stringifyCssVarValue,
} from "./resolve-tweaks.js";

export interface TokenItem {
  value: string;
  type?: DesignTokenType;
  source?: string;
}

export interface TokenStore {
  items: Record<string, TokenItem>;
  order: string[];
  imports: unknown[];
  baseline: Record<string, string>;
}

type DataRecord = Record<string, unknown>;

const LEGACY_TOKEN_KEYS = [
  "tokenTypes",
  "tokenOrder",
  "tokenImportSources",
  "tokenImports",
] as const;

function record(value: unknown): DataRecord {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as DataRecord)
    : {};
}

function stringRecord(value: unknown): Record<string, string> {
  return Object.fromEntries(
    Object.entries(record(value)).filter(
      (entry): entry is [string, string] =>
        isSafeCssVarName(entry[0]) && typeof entry[1] === "string",
    ),
  );
}

export function emptyTokenStore(): TokenStore {
  return { items: {}, order: [], imports: [], baseline: {} };
}

function hasStoredRecord(data: DataRecord): boolean {
  return "items" in record(data.tokens);
}

function directKeys(value: unknown): string[] {
  return Object.keys(record(value)).filter(isDirectCssVarSelectionKey);
}

export function hasLegacyTokenData(data: DataRecord): boolean {
  return (
    directKeys(data.tweakSelections).length > 0 ||
    directKeys(data.tweakSourceBaseline).length > 0 ||
    LEGACY_TOKEN_KEYS.some((key) => key in data)
  );
}

function parseStored(raw: DataRecord): TokenStore {
  const items: Record<string, TokenItem> = {};
  for (const [cssVar, entry] of Object.entries(record(raw.items))) {
    const item = record(entry);
    if (
      !isSafeCssVarName(cssVar) ||
      typeof item.value !== "string" ||
      !isSafeCssTokenValue(item.value)
    ) {
      continue;
    }
    items[cssVar] = {
      value: item.value,
      ...(isDesignTokenType(item.type) ? { type: item.type } : {}),
      ...(typeof item.source === "string" && item.source
        ? { source: item.source }
        : {}),
    };
  }
  return {
    items,
    order: Array.isArray(raw.order)
      ? raw.order.filter((name): name is string => typeof name === "string")
      : [],
    imports: Array.isArray(raw.imports) ? raw.imports : [],
    baseline: stringRecord(raw.baseline),
  };
}

function deriveLegacy(data: DataRecord): TokenStore {
  const types = record(data.tokenTypes);
  const sources = stringRecord(data.tokenImportSources);
  const selections = record(data.tweakSelections);
  const store = emptyTokenStore();
  for (const cssVar of directKeys(selections)) {
    const value = stringifyCssVarValue(
      cssVar,
      selections[cssVar] as string | number | boolean,
    );
    if (!isSafeCssTokenValue(value)) continue;
    const type = types[cssVar];
    store.items[cssVar] = {
      value,
      ...(isDesignTokenType(type) ? { type } : {}),
      ...(sources[cssVar] ? { source: sources[cssVar] } : {}),
    };
  }
  const baseline = record(data.tweakSourceBaseline);
  for (const cssVar of directKeys(baseline)) {
    const value = stringifyCssVarValue(
      cssVar,
      baseline[cssVar] as string | number | boolean,
    );
    if (isSafeCssTokenValue(value)) store.baseline[cssVar] = value;
  }
  if (Array.isArray(data.tokenOrder)) {
    store.order = data.tokenOrder.filter(
      (name): name is string => typeof name === "string",
    );
  }
  if (Array.isArray(data.tokenImports)) store.imports = data.tokenImports;
  return store;
}

export function readTokenStore(data: DataRecord): TokenStore {
  return hasStoredRecord(data)
    ? parseStored(record(data.tokens))
    : deriveLegacy(data);
}

function withoutKeys(source: unknown, drop: (key: string) => boolean) {
  return Object.fromEntries(
    Object.entries(record(source)).filter(([key]) => !drop(key)),
  );
}

export function writeTokenStore(
  data: DataRecord,
  store: TokenStore,
): DataRecord {
  const next: DataRecord = { ...data };
  for (const key of LEGACY_TOKEN_KEYS) delete next[key];
  if ("tweakSelections" in data) {
    next.tweakSelections = withoutKeys(
      data.tweakSelections,
      isDirectCssVarSelectionKey,
    );
  }
  if ("tweakSourceBaseline" in data) {
    next.tweakSourceBaseline = withoutKeys(
      data.tweakSourceBaseline,
      isDirectCssVarSelectionKey,
    );
  }
  next.tokens = store;
  return next;
}

export function migrateLegacyTokens(data: DataRecord): DataRecord {
  if (!hasLegacyTokenData(data)) return data;
  return writeTokenStore(
    data,
    hasStoredRecord(data) ? readTokenStore(data) : deriveLegacy(data),
  );
}

export function tokenCssVars(store: TokenStore): Record<string, string> {
  return Object.fromEntries(
    Object.entries(store.items).map(([cssVar, item]) => [cssVar, item.value]),
  );
}

export function pendingTokenChanges(
  store: TokenStore,
): { cssVar: string; oldValue: string; newValue: string }[] {
  return Object.entries(store.items).flatMap(([cssVar, item]) => {
    const oldValue = store.baseline[cssVar] ?? "(source default)";
    return oldValue === item.value
      ? []
      : [{ cssVar, oldValue, newValue: item.value }];
  });
}

export function withoutTokenKeys<T>(selections: unknown): Record<string, T> {
  return withoutKeys(selections, isDirectCssVarSelectionKey) as Record<
    string,
    T
  >;
}
