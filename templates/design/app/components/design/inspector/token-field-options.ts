import {
  STARTER_TOKENS_FILENAME,
  type DesignTokenType,
} from "@shared/design-token-types";

import type { DesignToken } from "../edit-panel/design-color-tokens";
import { parseVarReference } from "./color-picker-tokens";

export interface TokenFieldOption {
  cssVar: string;
  name: string;
  value: string;
  resolved: string;
}

/**
 * Where a token is listed from. `source` is the raw `index-design-tokens`
 * source a new token is filed under; null keeps it in this design file.
 */
export interface TokenLibrary {
  key: string;
  source: string | null;
  kind: "file" | "starter" | "named";
  name: string;
}

export interface TokenFieldGroup {
  type: DesignTokenType;
  tier: "semantic" | "primitive";
  library: TokenLibrary;
  options: TokenFieldOption[];
}

export const THIS_FILE_LIBRARY: TokenLibrary = {
  key: "file",
  source: null,
  kind: "file",
  name: "",
};

const FILE_SOURCES = new Set(["", "Unknown", "Tweaks", "Current design"]);
const FILE_EXTENSION = /(?:\.(?:tokens|dtcg))?\.[a-z0-9]+$/i;

export function tokenLibrary(source: string | undefined): TokenLibrary {
  const raw = source?.trim() ?? "";
  if (FILE_SOURCES.has(raw) || /\.html?$/i.test(raw)) return THIS_FILE_LIBRARY;
  if (raw === STARTER_TOKENS_FILENAME) {
    return { key: "starter", source: raw, kind: "starter", name: "" };
  }
  const name = raw.replace(FILE_EXTENSION, "") || raw;
  return { key: `named:${name}`, source: raw, kind: "named", name };
}

/** The library's name in the list and the create form. */
export function tokenLibraryName(
  t: (key: string) => string,
  library: TokenLibrary,
): string {
  if (library.kind === "file") return t("designEditor.tokens.library.thisFile");
  if (library.kind === "starter") {
    return t("designEditor.tokens.library.starter");
  }
  return library.name;
}

/** Every library the tokens come from, this file first. */
export function tokenLibraries(tokens: readonly DesignToken[]): TokenLibrary[] {
  const byKey = new Map<string, TokenLibrary>([
    [THIS_FILE_LIBRARY.key, THIS_FILE_LIBRARY],
  ]);
  for (const token of tokens) {
    const library = tokenLibrary(token.source);
    if (!byKey.has(library.key)) byKey.set(library.key, library);
  }
  return [...byKey.values()];
}

const MAX_ALIAS_DEPTH = 8;

export function tokenFieldName(cssVar: string): string {
  return cssVar.replace(/^--/, "");
}

export function boundTokenVar(authored: string | undefined): string | null {
  if (!authored) return null;
  return parseVarReference(authored)?.name ?? null;
}

export function resolveTokenValue(
  value: string,
  byVar: ReadonlyMap<string, DesignToken>,
): string | null {
  let current = value.trim();
  const seen = new Set<string>();
  for (let depth = 0; depth < MAX_ALIAS_DEPTH; depth += 1) {
    const reference = parseVarReference(current);
    if (!reference) return current;
    if (seen.has(reference.name)) return null;
    seen.add(reference.name);
    const next = byVar.get(reference.name);
    if (!next && reference.fallback === undefined) return null;
    current = (next ? next.value : (reference.fallback ?? "")).trim();
  }
  return null;
}

export function unitlessTokenValue(value: string, fieldUnit = "px"): string {
  const trimmed = value.trim();
  const match = /^(-?(?:\d+\.?\d*|\.\d+))([a-z%]*)$/i.exec(trimmed);
  const number = match?.[1];
  if (number === undefined) return trimmed;
  const unit = (match?.[2] ?? "").toLowerCase();
  if (unit === "deg") return `${number}°`;
  return unit === fieldUnit.toLowerCase() ? number : trimmed;
}

export function buildTokenFieldGroups(
  tokens: readonly DesignToken[],
  accepts: readonly DesignTokenType[],
  query = "",
  fieldUnit = "px",
): TokenFieldGroup[] {
  const byVar = new Map(tokens.map((token) => [token.cssVar, token]));
  const needle = query.trim().replace(/^--/, "").toLowerCase();
  const groups = new Map<string, TokenFieldGroup>();
  for (const type of accepts) {
    for (const token of tokens) {
      if (token.type !== type) continue;
      const resolved = resolveTokenValue(token.value, byVar);
      if (resolved === null) continue;
      const option = {
        cssVar: token.cssVar,
        name: tokenFieldName(token.cssVar),
        value: unitlessTokenValue(resolved, fieldUnit),
        resolved,
      };
      if (
        needle &&
        !option.name.toLowerCase().includes(needle) &&
        !option.value.toLowerCase().includes(needle)
      ) {
        continue;
      }
      const library = tokenLibrary(token.source);
      const tier = parseVarReference(token.value) ? "semantic" : "primitive";
      const key = `${library.key}:${type}:${tier}`;
      const group = groups.get(key);
      if (group) group.options.push(option);
      else groups.set(key, { type, tier, library, options: [option] });
    }
  }
  const libraryOrder = tokenLibraries(tokens).map((library) => library.key);
  return [...groups.values()].sort(
    (a, b) =>
      libraryOrder.indexOf(a.library.key) -
        libraryOrder.indexOf(b.library.key) ||
      accepts.indexOf(a.type) - accepts.indexOf(b.type) ||
      (a.tier === b.tier ? 0 : a.tier === "semantic" ? -1 : 1),
  );
}

/** The option's value equals the typed number, in the field's unit. */
export function tokenOptionMatchesDraft(
  option: TokenFieldOption,
  draft: string,
): boolean {
  const typed = draft.trim();
  if (!typed || !isNumericDraft(typed)) return false;
  const number = Number(typed);
  return Number.isFinite(number) && Number(option.value) === number;
}

/** The CSS value a token created from a typed number holds. */
export function createdTokenValue(
  type: DesignTokenType,
  draft: string,
  fieldUnit = "px",
): string | null {
  const number = Number(draft.trim());
  if (!draft.trim() || !Number.isFinite(number)) return null;
  if (type === "opacity") return String(number / 100);
  if (type === "line-height") {
    if (fieldUnit === "%") return String(number / 100);
    return fieldUnit === "px" ? `${number}px` : String(number);
  }
  if (type === "letter-spacing") {
    return `${number}${fieldUnit === "em" ? "em" : "px"}`;
  }
  return `${number}${fieldUnit || "px"}`;
}

/** The name a token created from a typed number starts with. */
export function createdTokenName(type: DesignTokenType, draft: string): string {
  return `${type}-${draft.trim().replace(/\./g, "-")}`;
}

/** Strips a leading `--`, turns spaces into `-` and lowercases a typed name. */
export function normalizeCreatedTokenName(name: string): string {
  return name.trim().replace(/^--/, "").replace(/\s+/g, "-").toLowerCase();
}

export function isNumericDraft(draft: string): boolean {
  const trimmed = draft.trim();
  return trimmed === "" || /^[-+]?[\d.(]/.test(trimmed);
}
