// @effect-diagnostics nodeBuiltinImport:off -- Code editor profile sync runs inside Electron main.
import * as NodeCrypto from "node:crypto";
import * as NodeFSP from "node:fs/promises";
import * as NodePath from "node:path";
import * as NodeUtil from "node:util";

import type { ResolvedNativeExternalLaunchOptions } from "./NativeBrowserSupport.ts";
import type {
  ManagedJsonKeyRecord,
  ManagedJsonParentRecord,
  NativeExternalManifest,
  NativeExternalModSpec,
  NativeExternalProfileCleanupResult,
  NativeExternalStoredState,
} from "./nativeTypes.ts";
import { required } from "./required.ts";

export type NativeCodeEditorAppId = "lapce" | "codeedit";

export const NATIVE_CODE_EDITOR_APP_IDS: readonly NativeCodeEditorAppId[] = [
  "lapce",
  "codeedit",
];

export type NativeCodeEditorManifest = Omit<NativeExternalManifest, "id"> & {
  readonly id: NativeCodeEditorAppId;
};

export const LAPCE_RELEASE = {
  version: "0.4.6",
  minCompatibleVersion: "0.4.6",
  tag: "v0.4.6",
  commit: "b012cef466741528f338879fa708355217fc40bd",
  sha256: "d4ba42218148446c265c6a823107a969b3b0dca5e14df834563f2859927228f5",
  bytes: 45_483_653,
  maxDownloadBytes: 120 * 1024 * 1024,
  url: "https://github.com/lapce/lapce/releases/download/v0.4.6/Lapce-macos.dmg",
  bundleName: "Lapce.app",
  executableName: "lapce",
  bundleId: "io.lapce",
  bundleVersion: "1",
  teamId: "CYSGAZFR8D",
  license: "Apache-2.0",
  sourceUrl: "https://github.com/lapce/lapce",
} as const;

export const CODEEDIT_RELEASE = {
  version: "0.3.6",
  minCompatibleVersion: "0.3.6",
  tag: "v0.3.6",
  commit: "05704cb7d2b19892ffcb9742b0ab3cc6116af165",
  sha256: "fa5478f80d591c15f08f5e7a93662b5baf33012718768bf0ae800b44ac4eeac9",
  bytes: 35_962_501,
  maxDownloadBytes: 100 * 1024 * 1024,
  url: "https://github.com/CodeEditApp/CodeEdit/releases/download/v0.3.6/CodeEdit.dmg",
  bundleName: "CodeEdit.app",
  executableName: "CodeEdit",
  bundleId: "app.codeedit.CodeEdit",
  bundleVersion: "47",
  teamId: "9VS2VKC5LQ",
  license: "MIT",
  sourceUrl: "https://github.com/CodeEditApp/CodeEdit",
} as const;

export interface LapceLayoutSettings {
  readonly modal?: boolean | undefined;
  readonly colorTheme?: "Lapce Dark" | "Lapce Light" | undefined;
  readonly fontSize?: number | undefined;
  readonly tabWidth?: number | undefined;
  readonly formatOnSave?: boolean | undefined;
  readonly autosaveIntervalMs?: number | undefined;
  readonly showBreadCrumbs?: boolean | undefined;
  readonly stickyHeader?: boolean | undefined;
  readonly renderWhitespace?:
    | "none"
    | "all"
    | "boundary"
    | "trailing"
    | undefined;
  readonly bracketPairColorization?: boolean | undefined;
  readonly enableInlayHints?: boolean | undefined;
  readonly enableErrorLens?: boolean | undefined;
  readonly wrapStyle?: "none" | "editor-width" | "wrap-width" | undefined;
  readonly openEditorsVisible?: boolean | undefined;
}

export interface CodeEditLayoutSettings {
  readonly appAppearance?: "system" | "light" | "dark" | undefined;
  readonly showEditorJumpBar?: boolean | undefined;
  readonly dimEditorsWithoutFocus?: boolean | undefined;
  readonly fileIconStyle?: "color" | "monochrome" | undefined;
  readonly navigatorTabBarPosition?: "top" | "side" | undefined;
  readonly projectNavigatorSize?: "small" | "medium" | "large" | undefined;
  readonly revealFileOnFocusChange?: boolean | undefined;
  readonly isAutoSaveOn?: boolean | undefined;
  readonly navigationStyle?: "openInTabs" | "openInPlace" | undefined;
  readonly defaultTabWidth?: number | undefined;
  readonly wrapLinesToEditorWidth?: boolean | undefined;
  readonly showGutter?: boolean | undefined;
  readonly showMinimap?: boolean | undefined;
  readonly showFoldingRibbon?: boolean | undefined;
  readonly reformatAtColumn?: number | undefined;
  readonly showReformattingGuide?: boolean | undefined;
  readonly terminalOptionAsMeta?: boolean | undefined;
  readonly terminalCursorStyle?: "block" | "underline" | "bar" | undefined;
  readonly terminalCursorBlink?: boolean | undefined;
}

type LayoutFieldRule =
  | { readonly type: "boolean" }
  | { readonly type: "integer"; readonly min: number; readonly max: number }
  | { readonly type: "enum"; readonly values: readonly string[] };

export const LAPCE_LAYOUT_ALLOWLIST: Readonly<
  Record<keyof LapceLayoutSettings, LayoutFieldRule>
> = {
  modal: { type: "boolean" },
  colorTheme: { type: "enum", values: ["Lapce Dark", "Lapce Light"] },
  fontSize: { type: "integer", min: 8, max: 32 },
  tabWidth: { type: "integer", min: 1, max: 8 },
  formatOnSave: { type: "boolean" },
  autosaveIntervalMs: { type: "integer", min: 0, max: 60_000 },
  showBreadCrumbs: { type: "boolean" },
  stickyHeader: { type: "boolean" },
  renderWhitespace: {
    type: "enum",
    values: ["none", "all", "boundary", "trailing"],
  },
  bracketPairColorization: { type: "boolean" },
  enableInlayHints: { type: "boolean" },
  enableErrorLens: { type: "boolean" },
  wrapStyle: { type: "enum", values: ["none", "editor-width", "wrap-width"] },
  openEditorsVisible: { type: "boolean" },
};

export const CODEEDIT_LAYOUT_ALLOWLIST: Readonly<
  Record<keyof CodeEditLayoutSettings, LayoutFieldRule>
> = {
  appAppearance: { type: "enum", values: ["system", "light", "dark"] },
  showEditorJumpBar: { type: "boolean" },
  dimEditorsWithoutFocus: { type: "boolean" },
  fileIconStyle: { type: "enum", values: ["color", "monochrome"] },
  navigatorTabBarPosition: { type: "enum", values: ["top", "side"] },
  projectNavigatorSize: { type: "enum", values: ["small", "medium", "large"] },
  revealFileOnFocusChange: { type: "boolean" },
  isAutoSaveOn: { type: "boolean" },
  navigationStyle: { type: "enum", values: ["openInTabs", "openInPlace"] },
  defaultTabWidth: { type: "integer", min: 1, max: 8 },
  wrapLinesToEditorWidth: { type: "boolean" },
  showGutter: { type: "boolean" },
  showMinimap: { type: "boolean" },
  showFoldingRibbon: { type: "boolean" },
  reformatAtColumn: { type: "integer", min: 40, max: 200 },
  showReformattingGuide: { type: "boolean" },
  terminalOptionAsMeta: { type: "boolean" },
  terminalCursorStyle: { type: "enum", values: ["block", "underline", "bar"] },
  terminalCursorBlink: { type: "boolean" },
};

const LAPCE_MOD_SPECS: readonly NativeExternalModSpec[] = [
  {
    id: "review-changes",
    name: "Review changes",
    summary:
      "Step through code changes from the menu bar and mark what you’ve checked.",
    menuBar: true,
  },
  {
    id: "focused-defaults",
    name: "Focused editor defaults",
    summary:
      "Enables format on save, 1s autosave, bracket pair colorization, and trailing whitespace guides in your isolated Lapce profile.",
  },
  {
    id: "modal-editing",
    name: "Modal editing (Vim)",
    summary:
      "Turns on Lapce's built-in Vim modal editing mode inside your isolated profile.",
  },
  {
    id: "minimal-chrome",
    name: "Quiet workspace chrome",
    summary:
      "Hides breadcrumbs, sticky headers, and the Open Editors list inside your isolated Lapce profile.",
  },
];

const LAPCE_MOD_LAYOUTS: Readonly<Record<string, LapceLayoutSettings>> = {
  "focused-defaults": {
    formatOnSave: true,
    autosaveIntervalMs: 1000,
    bracketPairColorization: true,
    renderWhitespace: "trailing",
  },
  "modal-editing": {
    modal: true,
  },
  "minimal-chrome": {
    showBreadCrumbs: false,
    stickyHeader: false,
    openEditorsVisible: false,
  },
};

const LAPCE_LAYOUT_TO_TOML: Readonly<
  Record<
    keyof LapceLayoutSettings,
    { readonly section: string; readonly key: string }
  >
> = {
  modal: { section: "core", key: "modal" },
  colorTheme: { section: "core", key: "color-theme" },
  fontSize: { section: "editor", key: "font-size" },
  tabWidth: { section: "editor", key: "tab-width" },
  formatOnSave: { section: "editor", key: "format-on-save" },
  autosaveIntervalMs: { section: "editor", key: "autosave-interval" },
  showBreadCrumbs: { section: "editor", key: "show-bread-crumbs" },
  stickyHeader: { section: "editor", key: "sticky-header" },
  renderWhitespace: { section: "editor", key: "render-whitespace" },
  bracketPairColorization: {
    section: "editor",
    key: "bracket-pair-colorization",
  },
  enableInlayHints: { section: "editor", key: "enable-inlay-hints" },
  enableErrorLens: { section: "editor", key: "enable-error-lens" },
  wrapStyle: { section: "editor", key: "wrap-style" },
  openEditorsVisible: { section: "ui", key: "open-editors-visible" },
};

const CODEEDIT_MOD_SPECS: readonly NativeExternalModSpec[] = [
  {
    id: "review-changes",
    name: "Review changes",
    summary:
      "Step through code changes from the menu bar and mark what you’ve checked.",
    menuBar: true,
  },
  {
    id: "focused-defaults",
    name: "Focused editor defaults",
    summary:
      "Hides the minimap, dims unfocused splits, and shows the 80-column reformatting guide in your isolated CodeEdit profile.",
  },
  {
    id: "minimal-chrome",
    name: "Quiet editor chrome",
    summary:
      "Hides the jump bar and uses monochrome sidebar file icons with a compact navigator inside your isolated CodeEdit profile.",
  },
  {
    id: "terminal-comfort",
    name: "Terminal Option-as-Meta",
    summary:
      "Uses Option as Meta in CodeEdit's integrated terminal and keeps editor auto-save enabled inside your isolated profile.",
  },
];

const CODEEDIT_MOD_LAYOUTS: Readonly<Record<string, CodeEditLayoutSettings>> = {
  "focused-defaults": {
    showMinimap: false,
    dimEditorsWithoutFocus: true,
    showReformattingGuide: true,
    reformatAtColumn: 80,
  },
  "minimal-chrome": {
    showEditorJumpBar: false,
    fileIconStyle: "monochrome",
    projectNavigatorSize: "small",
  },
  "terminal-comfort": {
    terminalOptionAsMeta: true,
    isAutoSaveOn: true,
  },
};

const CODEEDIT_LAYOUT_TO_PREF: Readonly<
  Record<keyof CodeEditLayoutSettings, string>
> = {
  appAppearance: "general.appAppearance",
  showEditorJumpBar: "general.showEditorJumpBar",
  dimEditorsWithoutFocus: "general.dimEditorsWithoutFocus",
  fileIconStyle: "general.fileIconStyle",
  navigatorTabBarPosition: "general.navigatorTabBarPosition",
  projectNavigatorSize: "general.projectNavigatorSize",
  revealFileOnFocusChange: "general.revealFileOnFocusChange",
  isAutoSaveOn: "general.isAutoSaveOn",
  navigationStyle: "navigation.navigationStyle",
  defaultTabWidth: "textEditing.defaultTabWidth",
  wrapLinesToEditorWidth: "textEditing.wrapLinesToEditorWidth",
  showGutter: "textEditing.showGutter",
  showMinimap: "textEditing.showMinimap",
  showFoldingRibbon: "textEditing.showFoldingRibbon",
  reformatAtColumn: "textEditing.reformatAtColumn",
  showReformattingGuide: "textEditing.showReformattingGuide",
  terminalOptionAsMeta: "terminal.optionAsMeta",
  terminalCursorStyle: "terminal.cursorStyle",
  terminalCursorBlink: "terminal.cursorBlink",
};

type ScalarPrefValue = boolean | number | string;

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function atomicWriteFile(
  filePath: string,
  content: string,
  mode = 0o600,
): Promise<void> {
  const dir = NodePath.dirname(filePath);
  await NodeFSP.mkdir(dir, { recursive: true, mode: 0o700 });
  const temp = NodePath.join(
    dir,
    `.${NodePath.basename(filePath)}-${NodeCrypto.randomUUID()}.tmp`,
  );
  try {
    await NodeFSP.writeFile(temp, content, { flag: "wx", mode });
    await NodeFSP.rename(temp, filePath);
  } catch (error) {
    await NodeFSP.rm(temp, { force: true }).catch(() => {});
    throw error;
  }
}

async function ensureRealDirectory(
  dirPath: string,
  label: string,
): Promise<void> {
  try {
    const stat = await NodeFSP.lstat(dirPath);
    if (stat.isSymbolicLink() || !stat.isDirectory()) {
      throw new Error(`${label} must be a real directory, not a symlink.`);
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException | null)?.code !== "ENOENT") throw error;
    await NodeFSP.mkdir(dirPath, { recursive: true, mode: 0o700 });
  }
}

async function ensureRealDirectoryChain(
  rootDir: string,
  segments: readonly string[],
  label: string,
): Promise<string> {
  await ensureRealDirectory(rootDir, `${label} root`);
  let current = rootDir;
  for (const segment of segments) {
    current = NodePath.join(current, segment);
    await ensureRealDirectory(current, `${label} (${segment})`);
  }
  return current;
}

async function assertNotSymlinkFile(
  filePath: string,
  label: string,
): Promise<boolean> {
  try {
    const stat = await NodeFSP.lstat(filePath);
    if (stat.isSymbolicLink() || !stat.isFile()) {
      throw new Error(`${label} must be a regular file, not a symlink.`);
    }
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException | null)?.code === "ENOENT")
      return false;
    throw error;
  }
}

function getNestedValue(
  root: Record<string, unknown>,
  dotPath: string,
): { readonly exists: boolean; readonly value: unknown } {
  const parts = dotPath.split(".");
  let cursor: unknown = root;
  for (const key of parts) {
    if (!isPlainRecord(cursor) || !Object.hasOwn(cursor, key)) {
      return { exists: false, value: undefined };
    }
    cursor = cursor[key];
  }
  return { exists: true, value: cursor };
}

function setNestedValue(
  root: Record<string, unknown>,
  dotPath: string,
  value: unknown,
): void {
  const parts = dotPath.split(".");
  let cursor: Record<string, unknown> = root;
  for (let i = 0; i < parts.length - 1; i++) {
    const key = required(parts[i]);
    if (!isPlainRecord(cursor[key])) cursor[key] = {};
    cursor = cursor[key] as Record<string, unknown>;
  }
  cursor[required(parts[parts.length - 1])] = value;
}

function deleteNestedValue(
  root: Record<string, unknown>,
  dotPath: string,
  shouldPruneEmptyParent: (parentPath: string) => boolean,
): void {
  const parts = dotPath.split(".");
  const trail: Array<{
    obj: Record<string, unknown>;
    key: string;
    path: string;
  }> = [];
  let cursor: unknown = root;
  for (let i = 0; i < parts.length; i++) {
    if (!isPlainRecord(cursor)) return;
    const key = required(parts[i]);
    if (!Object.hasOwn(cursor, key)) return;
    trail.push({ obj: cursor, key, path: parts.slice(0, i + 1).join(".") });
    cursor = cursor[key];
  }
  const leaf = trail.pop();
  if (!leaf) return;
  delete leaf.obj[leaf.key];
  while (trail.length > 0) {
    const parent = required(trail.pop());
    const candidate = parent.obj[parent.key];
    if (
      isPlainRecord(candidate) &&
      Object.keys(candidate).length === 0 &&
      shouldPruneEmptyParent(parent.path)
    ) {
      delete parent.obj[parent.key];
    } else {
      break;
    }
  }
}

function parentPathsOf(dotPath: string): readonly string[] {
  const parts = dotPath.split(".");
  const parents: string[] = [];
  for (let i = 1; i < parts.length; i++) {
    parents.push(parts.slice(0, i).join("."));
  }
  return parents;
}

function findDuplicateJsonObjectKey(raw: string): string | null {
  let i = 0;

  function skipWs() {
    while (i < raw.length && /\s/.test(required(raw[i]))) i++;
  }

  function readString(): string | null {
    if (raw[i] !== '"') return null;
    const start = i++;
    let escaped = false;
    while (i < raw.length) {
      const ch = required(raw[i++]);
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') return JSON.parse(raw.slice(start, i)) as string;
    }
    return null;
  }

  function scanValue(): string | null {
    skipWs();
    const ch = raw[i];
    if (ch === "{") {
      i++;
      const seen = new Set<string>();
      skipWs();
      if (raw[i] === "}") {
        i++;
        return null;
      }
      while (i < raw.length) {
        skipWs();
        const key = readString();
        if (key === null) return null;
        if (seen.has(key)) return key;
        seen.add(key);
        skipWs();
        if (raw[i] !== ":") return null;
        i++;
        const nested = scanValue();
        if (nested !== null) return nested;
        skipWs();
        if (raw[i] === ",") {
          i++;
          continue;
        }
        if (raw[i] === "}") {
          i++;
          return null;
        }
        return null;
      }
      return null;
    }
    if (ch === "[") {
      i++;
      skipWs();
      if (raw[i] === "]") {
        i++;
        return null;
      }
      while (i < raw.length) {
        const nested = scanValue();
        if (nested !== null) return nested;
        skipWs();
        if (raw[i] === ",") {
          i++;
          continue;
        }
        if (raw[i] === "]") {
          i++;
          return null;
        }
        return null;
      }
      return null;
    }
    if (ch === '"') {
      readString();
      return null;
    }
    while (i < raw.length && !/[\s,}\]]/.test(required(raw[i]))) i++;
    return null;
  }

  return scanValue();
}

function parseAllowlistedLayoutJson<T extends object>(
  appName: string,
  content: string,
  allowlist: Readonly<Record<string, LayoutFieldRule>>,
): T {
  const trimmed = content.trim();
  if (!trimmed) return {} as T;
  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed) as unknown;
  } catch (error) {
    throw new Error(
      `${appName} layout.json contains invalid JSON. Fix the file before continuing.`,
      { cause: error },
    );
  }
  const dup = findDuplicateJsonObjectKey(trimmed);
  if (dup !== null) {
    throw new Error(
      `${appName} layout.json contains duplicate key ${JSON.stringify(dup)}. Fix the file before continuing.`,
    );
  }
  if (!isPlainRecord(parsed)) {
    throw new Error(
      `${appName} layout.json must have a JSON object at the top level.`,
    );
  }
  const allowedKeys = Object.keys(allowlist);
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(parsed)) {
    const rule = Object.hasOwn(allowlist, key) ? allowlist[key] : undefined;
    if (!rule) {
      throw new Error(
        `${appName} layout.json contains unsupported key ${JSON.stringify(key)}. Allowed layout keys: ${allowedKeys.join(", ")}.`,
      );
    }
    if (rule.type === "boolean") {
      if (typeof value !== "boolean") {
        throw new Error(
          `${appName} layout.json key ${JSON.stringify(key)} must be a boolean.`,
        );
      }
    } else if (rule.type === "integer") {
      if (
        typeof value !== "number" ||
        !Number.isInteger(value) ||
        value < rule.min ||
        value > rule.max
      ) {
        throw new Error(
          `${appName} layout.json key ${JSON.stringify(key)} must be an integer between ${rule.min} and ${rule.max}.`,
        );
      }
    } else if (typeof value !== "string" || !rule.values.includes(value)) {
      throw new Error(
        `${appName} layout.json key ${JSON.stringify(key)} must be one of: ${rule.values.join(", ")}.`,
      );
    }
    result[key] = value;
  }
  return result as T;
}

export function validateLapceLayoutJson(content: string): LapceLayoutSettings {
  return parseAllowlistedLayoutJson<LapceLayoutSettings>(
    "Lapce",
    content,
    LAPCE_LAYOUT_ALLOWLIST,
  );
}

export function validateCodeEditLayoutJson(
  content: string,
): CodeEditLayoutSettings {
  return parseAllowlistedLayoutJson<CodeEditLayoutSettings>(
    "CodeEdit",
    content,
    CODEEDIT_LAYOUT_ALLOWLIST,
  );
}

function layoutDirPath(profileDir: string): string {
  return NodePath.resolve(profileDir, "..", "layout");
}

async function readLayoutOverrides<T extends object>(
  profileDir: string,
  appName: string,
  allowlist: Readonly<Record<string, LayoutFieldRule>>,
): Promise<T> {
  const dir = layoutDirPath(profileDir);
  try {
    const dirStat = await NodeFSP.lstat(dir);
    if (dirStat.isSymbolicLink() || !dirStat.isDirectory()) {
      throw new Error(
        `${appName} layout directory must be a real directory, not a symlink.`,
      );
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException | null)?.code === "ENOENT")
      return {} as T;
    throw error;
  }
  const layoutPath = NodePath.join(dir, "layout.json");
  const exists = await assertNotSymlinkFile(
    layoutPath,
    `${appName} layout.json`,
  );
  if (!exists) return {} as T;
  const raw = await NodeFSP.readFile(layoutPath, "utf8");
  return parseAllowlistedLayoutJson<T>(appName, raw, allowlist);
}

export function lapceSettingsPath(profileDir: string): string {
  return NodePath.join(
    profileDir,
    "home",
    "Library",
    "Application Support",
    "dev.lapce.Lapce-Stable",
    "settings.toml",
  );
}

export function codeEditSettingsPath(profileDir: string): string {
  return NodePath.join(
    profileDir,
    "home",
    "Library",
    "Application Support",
    "CodeEdit",
    "settings.json",
  );
}

function stripTomlInlineComment(raw: string): {
  readonly code: string;
  readonly comment: string;
} {
  let inDouble = false;
  let inSingle = false;
  let escaped = false;
  for (let i = 0; i < raw.length; i++) {
    const ch = required(raw[i]);
    if (inDouble) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inDouble = false;
      continue;
    }
    if (inSingle) {
      if (ch === "'") inSingle = false;
      continue;
    }
    if (ch === '"') {
      inDouble = true;
    } else if (ch === "'") {
      inSingle = true;
    } else if (ch === "#") {
      return { code: raw.slice(0, i), comment: raw.slice(i) };
    }
  }
  if (inDouble || inSingle) {
    throw new Error(
      "Lapce settings.toml contains an unterminated string literal.",
    );
  }
  return { code: raw, comment: "" };
}

function parseTomlScalar(rawValue: string): ScalarPrefValue | undefined {
  const trimmed = rawValue.trim();
  if (trimmed === "true") return true;
  if (trimmed === "false") return false;
  if (/^[+-]?\d+$/.test(trimmed)) {
    const parsed = Number(trimmed);
    if (Number.isSafeInteger(parsed)) return parsed;
  }
  if (trimmed.startsWith('"') && trimmed.endsWith('"') && trimmed.length >= 2) {
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      if (typeof parsed === "string") return parsed;
      // coercion-ok: Invalid quoted keys are rejected by the layout parser.
    } catch {
      return undefined;
    }
  }
  if (trimmed.startsWith("'") && trimmed.endsWith("'") && trimmed.length >= 2) {
    return trimmed.slice(1, -1);
  }
  return undefined;
}

function formatTomlScalar(value: ScalarPrefValue): string {
  if (typeof value === "boolean") return value ? "true" : "false";
  if (typeof value === "number") return String(value);
  return JSON.stringify(value);
}

interface TomlKeyOccurrence {
  readonly fullKey: string;
  readonly section: string | null;
  readonly key: string;
  readonly lineIndex: number;
  readonly parsedValue: ScalarPrefValue | undefined;
  readonly comment: string;
  readonly indent: string;
  readonly dottedInRoot: boolean;
}

interface ParsedLapceToml {
  readonly lines: string[];
  readonly sections: ReadonlyMap<
    string,
    { readonly headerLine: number; readonly endLine: number }
  >;
  readonly keys: ReadonlyMap<string, TomlKeyOccurrence>;
}

function countBracketDelta(code: string): number {
  let delta = 0;
  let inDouble = false;
  let inSingle = false;
  let escaped = false;
  for (let i = 0; i < code.length; i++) {
    const ch = required(code[i]);
    if (inDouble) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inDouble = false;
      continue;
    }
    if (inSingle) {
      if (ch === "'") inSingle = false;
      continue;
    }
    if (ch === '"') inDouble = true;
    else if (ch === "'") inSingle = true;
    else if (ch === "[" || ch === "{") delta++;
    else if (ch === "]" || ch === "}") delta--;
  }
  return delta;
}

function parseLapceToml(raw: string): ParsedLapceToml {
  const normalized = raw.replace(/\r\n/g, "\n");
  const lines =
    normalized.length === 0 ? [] : normalized.replace(/\n$/, "").split("\n");
  const sections = new Map<string, { headerLine: number; endLine: number }>();
  const keys = new Map<string, TomlKeyOccurrence>();

  let currentSection: string | null = null;
  let multilineDelim: '"""' | "'''" | null = null;
  let containerDepth = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = required(lines[i]);
    if (multilineDelim) {
      if (line.includes(multilineDelim)) multilineDelim = null;
      if (currentSection && sections.has(currentSection)) {
        required(sections.get(currentSection)).endLine = i;
      }
      continue;
    }

    const trimmedLine = line.trim();
    if (!trimmedLine || trimmedLine.startsWith("#")) {
      if (
        currentSection &&
        sections.has(currentSection) &&
        trimmedLine.startsWith("#")
      ) {
        required(sections.get(currentSection)).endLine = i;
      }
      continue;
    }

    if (trimmedLine.includes('"""') || trimmedLine.includes("'''")) {
      const delim = trimmedLine.includes('"""') ? '"""' : "'''";
      const first = trimmedLine.indexOf(delim);
      const second = trimmedLine.indexOf(delim, first + 3);
      if (second === -1) multilineDelim = delim;
      if (currentSection && sections.has(currentSection)) {
        required(sections.get(currentSection)).endLine = i;
      }
      continue;
    }

    const { code, comment } = stripTomlInlineComment(line);
    const trimmed = code.trim();
    if (!trimmed) continue;

    if (containerDepth > 0) {
      containerDepth = Math.max(0, containerDepth + countBracketDelta(code));
      if (currentSection && sections.has(currentSection)) {
        required(sections.get(currentSection)).endLine = i;
      }
      continue;
    }

    if (trimmed.startsWith("[[") && trimmed.endsWith("]]")) {
      currentSection = null;
      continue;
    }

    if (trimmed.startsWith("[")) {
      if (!trimmed.endsWith("]")) {
        throw new Error(
          `Lapce settings.toml contains a malformed table header on line ${i + 1}.`,
        );
      }
      const header = trimmed.slice(1, -1).trim();
      if (!header) {
        throw new Error(
          `Lapce settings.toml contains an empty table header on line ${i + 1}.`,
        );
      }
      if (sections.has(header)) {
        throw new Error(
          `Lapce settings.toml contains duplicate table [${header}].`,
        );
      }
      currentSection = header;
      sections.set(header, { headerLine: i, endLine: i });
      continue;
    }

    const eqIndex = code.indexOf("=");
    if (eqIndex === -1) {
      throw new Error(
        `Lapce settings.toml contains invalid syntax on line ${i + 1}.`,
      );
    }

    const lhs = code.slice(0, eqIndex);
    const rhs = code.slice(eqIndex + 1);
    containerDepth = Math.max(0, countBracketDelta(rhs));
    const keyToken = lhs.trim();
    const indent = /^(\s*)/.exec(lhs)?.[1] ?? "";
    if (!keyToken) {
      throw new Error(
        `Lapce settings.toml contains an empty key on line ${i + 1}.`,
      );
    }

    let fullKey: string;
    let keyName: string;
    let dottedInRoot = false;
    if (currentSection === null && keyToken.includes(".")) {
      fullKey = keyToken
        .split(".")
        .map((part) => part.trim())
        .join(".");
      keyName = fullKey;
      dottedInRoot = true;
    } else if (currentSection !== null) {
      fullKey = `${currentSection}.${keyToken}`;
      keyName = keyToken;
      if (sections.has(currentSection)) {
        required(sections.get(currentSection)).endLine = i;
      }
    } else {
      fullKey = keyToken;
      keyName = keyToken;
    }

    if (keys.has(fullKey)) {
      throw new Error(
        `Lapce settings.toml contains duplicate key ${JSON.stringify(fullKey)}.`,
      );
    }

    keys.set(fullKey, {
      fullKey,
      section: currentSection,
      key: keyName,
      lineIndex: i,
      parsedValue: containerDepth === 0 ? parseTomlScalar(rhs) : undefined,
      comment,
      indent,
      dottedInRoot,
    });
  }

  if (multilineDelim || containerDepth > 0) {
    throw new Error(
      "Lapce settings.toml contains an unterminated multiline value.",
    );
  }

  return { lines, sections, keys };
}

function serializeTomlLines(lines: readonly string[]): string {
  const cleaned: string[] = [];
  for (const line of lines) {
    if (
      line.trim() === "" &&
      (cleaned.length === 0 ||
        required(cleaned[cleaned.length - 1]).trim() === "")
    ) {
      continue;
    }
    cleaned.push(line);
  }
  while (
    cleaned.length > 0 &&
    required(cleaned[cleaned.length - 1]).trim() === ""
  ) {
    cleaned.pop();
  }
  return cleaned.length > 0 ? `${cleaned.join("\n")}\n` : "";
}

function expandLapceLayoutToToml(layout: LapceLayoutSettings): Map<
  string,
  {
    readonly section: string;
    readonly key: string;
    readonly value: ScalarPrefValue;
  }
> {
  const desired = new Map<
    string,
    {
      readonly section: string;
      readonly key: string;
      readonly value: ScalarPrefValue;
    }
  >();
  for (const [field, target] of Object.entries(LAPCE_LAYOUT_TO_TOML) as Array<
    [
      keyof LapceLayoutSettings,
      { readonly section: string; readonly key: string },
    ]
  >) {
    const value = layout[field];
    if (value !== undefined) {
      desired.set(`${target.section}.${target.key}`, {
        section: target.section,
        key: target.key,
        value,
      });
    }
  }
  return desired;
}

async function applyLapceTomlSettings(
  profileDir: string,
  desired: ReadonlyMap<
    string,
    {
      readonly section: string;
      readonly key: string;
      readonly value: ScalarPrefValue;
    }
  >,
  state: NativeExternalStoredState,
): Promise<NativeExternalStoredState> {
  const settingsPath = lapceSettingsPath(profileDir);
  const prevManaged = state.managedKeys ?? {};
  const prevParents = state.managedParents ?? {};

  if (desired.size === 0 && Object.keys(prevManaged).length === 0) {
    return {
      ...state,
      managedKeys: undefined,
      managedParents: undefined,
      managedFileCreated: undefined,
    };
  }

  const exists = await assertNotSymlinkFile(
    settingsPath,
    "Lapce settings.toml",
  );
  const existingRaw = exists
    ? await NodeFSP.readFile(settingsPath, "utf8")
    : "";
  const parsed = parseLapceToml(existingRaw);

  const trackedParents: Record<string, ManagedJsonParentRecord> = {
    ...prevParents,
  };
  for (const { section } of desired.values()) {
    if (!Object.hasOwn(trackedParents, section)) {
      trackedParents[section] = {
        existed: parsed.sections.has(section),
        wasNonRecord: false,
      };
    }
  }

  const lineReplacements = new Map<number, string | null>();
  const insertsBySection = new Map<string, string[]>();
  const nextManaged: Record<string, ManagedJsonKeyRecord> = {};
  let mutated = false;

  for (const [fullKey, record] of Object.entries(prevManaged)) {
    if (desired.has(fullKey)) continue;
    const occ = parsed.keys.get(fullKey);
    if (
      occ &&
      occ.parsedValue !== undefined &&
      NodeUtil.isDeepStrictEqual(occ.parsedValue, record.value)
    ) {
      if (
        record.hadPrevious &&
        (typeof record.previous === "boolean" ||
          typeof record.previous === "number" ||
          typeof record.previous === "string")
      ) {
        const suffix = occ.comment ? ` ${occ.comment}` : "";
        lineReplacements.set(
          occ.lineIndex,
          `${occ.indent}${occ.key} = ${formatTomlScalar(record.previous)}${suffix}`,
        );
      } else {
        lineReplacements.set(occ.lineIndex, null);
      }
      mutated = true;
    }
  }

  for (const [fullKey, entry] of desired) {
    const existingRecord = prevManaged[fullKey];
    const occ = parsed.keys.get(fullKey);
    if (existingRecord) {
      if (
        occ &&
        occ.parsedValue !== undefined &&
        NodeUtil.isDeepStrictEqual(occ.parsedValue, entry.value)
      ) {
        nextManaged[fullKey] = existingRecord;
        continue;
      }
      if (
        occ &&
        occ.parsedValue !== undefined &&
        NodeUtil.isDeepStrictEqual(occ.parsedValue, existingRecord.value)
      ) {
        const suffix = occ.comment ? ` ${occ.comment}` : "";
        lineReplacements.set(
          occ.lineIndex,
          `${occ.indent}${occ.key} = ${formatTomlScalar(entry.value)}${suffix}`,
        );
        nextManaged[fullKey] = { ...existingRecord, value: entry.value };
        mutated = true;
      } else {
        nextManaged[fullKey] = existingRecord;
      }
    } else if (occ) {
      if (occ.parsedValue === undefined) {
        throw new Error(
          `Could not safely update Lapce key ${JSON.stringify(fullKey)} because its existing TOML value is not a scalar.`,
        );
      }
      const suffix = occ.comment ? ` ${occ.comment}` : "";
      lineReplacements.set(
        occ.lineIndex,
        `${occ.indent}${occ.key} = ${formatTomlScalar(entry.value)}${suffix}`,
      );
      nextManaged[fullKey] = {
        value: entry.value,
        hadPrevious: true,
        previous: occ.parsedValue,
      };
      mutated = true;
    } else {
      const bucket = insertsBySection.get(entry.section) ?? [];
      bucket.push(`${entry.key} = ${formatTomlScalar(entry.value)}`);
      insertsBySection.set(entry.section, bucket);
      nextManaged[fullKey] = { value: entry.value, hadPrevious: false };
      mutated = true;
    }
  }

  const nextLines: string[] = [];
  const sectionInsertAtLine = new Map<number, string[]>();
  const appendedSections: Array<{
    readonly section: string;
    readonly lines: readonly string[];
  }> = [];

  for (const [section, linesToInsert] of insertsBySection) {
    const existingSec = parsed.sections.get(section);
    if (existingSec) {
      sectionInsertAtLine.set(existingSec.endLine, linesToInsert);
    } else {
      appendedSections.push({ section, lines: linesToInsert });
    }
  }

  for (let i = 0; i < parsed.lines.length; i++) {
    if (lineReplacements.has(i)) {
      const replacement = lineReplacements.get(i);
      if (replacement !== null && replacement !== undefined) {
        nextLines.push(replacement);
      }
    } else {
      nextLines.push(required(parsed.lines[i]));
    }
    const extra = sectionInsertAtLine.get(i);
    if (extra) {
      nextLines.push(...extra);
    }
  }

  for (const added of appendedSections) {
    if (
      nextLines.length > 0 &&
      required(nextLines[nextLines.length - 1]).trim() !== ""
    ) {
      nextLines.push("");
    }
    nextLines.push(`[${added.section}]`, ...added.lines);
  }

  // Prune empty [section] headers that we created once all of their managed keys are removed.
  const prunedLines: string[] = [];
  for (let i = 0; i < nextLines.length; i++) {
    const line = required(nextLines[i]);
    const trimmed = line.trim();
    if (
      trimmed.startsWith("[") &&
      !trimmed.startsWith("[[") &&
      trimmed.endsWith("]")
    ) {
      const header = trimmed.slice(1, -1).trim();
      const parentRecord = trackedParents[header];
      if (parentRecord && !parentRecord.existed) {
        let hasBody = false;
        for (let j = i + 1; j < nextLines.length; j++) {
          const look = required(nextLines[j]).trim();
          if (!look) continue;
          if (look.startsWith("[")) break;
          hasBody = true;
          break;
        }
        if (!hasBody) {
          mutated = true;
          continue;
        }
      }
    }
    prunedLines.push(line);
  }

  const nextContent = serializeTomlLines(prunedLines);
  const managedFileCreated = state.managedFileCreated ?? !exists;

  if (
    Object.keys(nextManaged).length === 0 &&
    nextContent === "" &&
    managedFileCreated
  ) {
    await NodeFSP.rm(settingsPath, { force: true }).catch(() => {});
  } else if (mutated || (!exists && desired.size > 0)) {
    parseLapceToml(nextContent);
    await atomicWriteFile(settingsPath, nextContent);
  }

  const nextManagedParents: Record<string, ManagedJsonParentRecord> = {};
  for (const fullKey of Object.keys(nextManaged)) {
    const section = fullKey.split(".")[0];
    if (section && trackedParents[section]) {
      nextManagedParents[section] = required(trackedParents[section]);
    }
  }

  return {
    ...state,
    managedKeys: Object.keys(nextManaged).length > 0 ? nextManaged : undefined,
    managedParents:
      Object.keys(nextManagedParents).length > 0
        ? nextManagedParents
        : undefined,
    managedFileCreated:
      Object.keys(nextManaged).length > 0 ? managedFileCreated : undefined,
  };
}

export async function syncLapceProfile(
  profileDir: string,
  enabledMods: ReadonlySet<string>,
  state: NativeExternalStoredState,
): Promise<NativeExternalStoredState> {
  await Promise.all([
    ensureRealDirectoryChain(
      profileDir,
      ["home", "Library", "Application Support", "dev.lapce.Lapce-Stable"],
      "Lapce config",
    ),
    ensureRealDirectory(layoutDirPath(profileDir), "Lapce layout"),
    ensureRealDirectory(
      NodePath.join(profileDir, "extra-plugins"),
      "Lapce extra-plugins",
    ),
    NodeFSP.mkdir(NodePath.join(profileDir, "xdg"), {
      recursive: true,
      mode: 0o700,
    }),
    NodeFSP.mkdir(NodePath.join(profileDir, "data"), {
      recursive: true,
      mode: 0o700,
    }),
    NodeFSP.mkdir(NodePath.join(profileDir, "state"), {
      recursive: true,
      mode: 0o700,
    }),
    NodeFSP.mkdir(NodePath.join(profileDir, "cache"), {
      recursive: true,
      mode: 0o700,
    }),
  ]);

  const merged: Record<string, unknown> = {};
  for (const modId of enabledMods) {
    const patch = LAPCE_MOD_LAYOUTS[modId];
    if (!patch) continue;
    Object.assign(merged, patch);
  }
  const overrides = await readLayoutOverrides<LapceLayoutSettings>(
    profileDir,
    "Lapce",
    LAPCE_LAYOUT_ALLOWLIST,
  );
  Object.assign(merged, overrides);

  const desired = expandLapceLayoutToToml(merged as LapceLayoutSettings);
  return applyLapceTomlSettings(profileDir, desired, state);
}

export async function cleanupLapceProfile(
  profileDir: string,
  state: NativeExternalStoredState,
): Promise<NativeExternalProfileCleanupResult> {
  try {
    const cleaned = await applyLapceTomlSettings(profileDir, new Map(), {
      ...state,
      enabledMods: [],
    });
    return {
      state: {
        enabledMods: [],
        managedKeys: cleaned.managedKeys,
        managedParents: cleaned.managedParents,
        managedFileCreated: cleaned.managedFileCreated,
      },
      errors: [],
    };
  } catch (error) {
    return {
      state: {
        enabledMods: state.enabledMods,
        managedKeys: state.managedKeys,
        managedParents: state.managedParents,
        managedFileCreated: state.managedFileCreated,
      },
      errors: [
        error instanceof Error
          ? error.message
          : "Could not clean up Lapce isolated settings.",
      ],
    };
  }
}

function expandCodeEditLayoutToPrefs(
  layout: CodeEditLayoutSettings,
): Map<string, ScalarPrefValue> {
  const desired = new Map<string, ScalarPrefValue>();
  for (const [field, prefPath] of Object.entries(
    CODEEDIT_LAYOUT_TO_PREF,
  ) as Array<[keyof CodeEditLayoutSettings, string]>) {
    const value = layout[field];
    if (value !== undefined) {
      desired.set(prefPath, value);
    }
  }
  return desired;
}

async function applyCodeEditSettings(
  profileDir: string,
  desired: ReadonlyMap<string, ScalarPrefValue>,
  state: NativeExternalStoredState,
): Promise<NativeExternalStoredState> {
  const settingsPath = codeEditSettingsPath(profileDir);
  const prevManaged = state.managedKeys ?? {};
  const prevParents = state.managedParents ?? {};

  if (desired.size === 0 && Object.keys(prevManaged).length === 0) {
    return {
      ...state,
      managedKeys: undefined,
      managedParents: undefined,
      managedFileCreated: undefined,
    };
  }

  let prefs: Record<string, unknown> = {};
  let prefsExisted = false;
  const exists = await assertNotSymlinkFile(
    settingsPath,
    "CodeEdit settings.json",
  );
  if (exists) {
    const raw = await NodeFSP.readFile(settingsPath, "utf8");
    prefsExisted = true;
    if (raw.trim().length > 0) {
      let parsed: unknown;
      try {
        parsed = JSON.parse(raw) as unknown;
      } catch (error) {
        throw new Error(
          "Could not update CodeEdit's isolated settings.json because it contains invalid JSON.",
          { cause: error },
        );
      }
      if (!isPlainRecord(parsed)) {
        throw new Error(
          "Could not update CodeEdit's isolated settings.json because its top-level value is not a JSON object.",
        );
      }
      prefs = parsed;
    }
  }

  const nextManaged: Record<string, ManagedJsonKeyRecord> = {};
  const trackedParents: Record<string, ManagedJsonParentRecord> = {
    ...prevParents,
  };
  let mutated = false;

  for (const key of desired.keys()) {
    for (const parentPath of parentPathsOf(key)) {
      if (Object.hasOwn(trackedParents, parentPath)) continue;
      const parentCurrent = getNestedValue(prefs, parentPath);
      if (!parentCurrent.exists) {
        trackedParents[parentPath] = { existed: false, wasNonRecord: false };
      } else if (!isPlainRecord(parentCurrent.value)) {
        trackedParents[parentPath] = {
          existed: true,
          wasNonRecord: true,
          previous: parentCurrent.value,
        };
      } else {
        trackedParents[parentPath] = { existed: true, wasNonRecord: false };
      }
    }
  }

  const shouldPruneEmptyParent = (parentPath: string): boolean => {
    const parentRecord = trackedParents[parentPath];
    return !parentRecord || !parentRecord.existed;
  };

  const touchedParents = new Set<string>();
  for (const [key, record] of Object.entries(prevManaged)) {
    if (desired.has(key)) continue;
    const current = getNestedValue(prefs, key);
    if (
      current.exists &&
      NodeUtil.isDeepStrictEqual(current.value, record.value)
    ) {
      if (record.hadPrevious) {
        setNestedValue(prefs, key, record.previous);
      } else {
        deleteNestedValue(prefs, key, shouldPruneEmptyParent);
        for (const parentPath of parentPathsOf(key))
          touchedParents.add(parentPath);
      }
      mutated = true;
    }
  }

  const activeDesiredParents = new Set<string>();
  for (const key of desired.keys()) {
    for (const parentPath of parentPathsOf(key))
      activeDesiredParents.add(parentPath);
  }
  const sortedTouchedParents = [...touchedParents].sort(
    (a, b) => b.split(".").length - a.split(".").length,
  );
  for (const parentPath of sortedTouchedParents) {
    if (activeDesiredParents.has(parentPath)) continue;
    const parentRecord = trackedParents[parentPath];
    if (!parentRecord?.wasNonRecord) continue;
    const currentParent = getNestedValue(prefs, parentPath);
    if (
      currentParent.exists &&
      isPlainRecord(currentParent.value) &&
      Object.keys(currentParent.value).length === 0
    ) {
      setNestedValue(prefs, parentPath, parentRecord.previous);
      mutated = true;
    }
  }

  for (const [key, value] of desired) {
    const existingRecord = prevManaged[key];
    const current = getNestedValue(prefs, key);
    if (existingRecord) {
      if (current.exists && NodeUtil.isDeepStrictEqual(current.value, value)) {
        nextManaged[key] = existingRecord;
        continue;
      }
      if (
        current.exists &&
        NodeUtil.isDeepStrictEqual(current.value, existingRecord.value)
      ) {
        setNestedValue(prefs, key, value);
        nextManaged[key] = { ...existingRecord, value };
        mutated = true;
      } else {
        nextManaged[key] = existingRecord;
      }
    } else {
      setNestedValue(prefs, key, value);
      nextManaged[key] = current.exists
        ? { value, hadPrevious: true, previous: current.value }
        : { value, hadPrevious: false };
      mutated = true;
    }
  }

  const managedFileCreated = state.managedFileCreated ?? !prefsExisted;
  if (
    Object.keys(nextManaged).length === 0 &&
    Object.keys(prefs).length === 0 &&
    managedFileCreated
  ) {
    await NodeFSP.rm(settingsPath, { force: true }).catch(() => {});
  } else if (mutated || (!prefsExisted && desired.size > 0)) {
    await atomicWriteFile(settingsPath, `${JSON.stringify(prefs, null, 2)}\n`);
  }

  const nextManagedParents: Record<string, ManagedJsonParentRecord> = {};
  for (const key of Object.keys(nextManaged)) {
    for (const parentPath of parentPathsOf(key)) {
      const record = trackedParents[parentPath];
      if (record) nextManagedParents[parentPath] = record;
    }
  }

  return {
    ...state,
    managedKeys: Object.keys(nextManaged).length > 0 ? nextManaged : undefined,
    managedParents:
      Object.keys(nextManagedParents).length > 0
        ? nextManagedParents
        : undefined,
    managedFileCreated:
      Object.keys(nextManaged).length > 0 ? managedFileCreated : undefined,
  };
}

export async function syncCodeEditProfile(
  profileDir: string,
  enabledMods: ReadonlySet<string>,
  state: NativeExternalStoredState,
): Promise<NativeExternalStoredState> {
  // Pre-create Library/Application Support/CodeEdit because CodeEdit's Settings.loadSettings
  // calls createDirectory(at:withIntermediateDirectories: false).
  await Promise.all([
    ensureRealDirectoryChain(
      profileDir,
      ["home", "Library", "Application Support", "CodeEdit"],
      "CodeEdit config",
    ),
    ensureRealDirectoryChain(
      profileDir,
      ["home", "Library", "Caches"],
      "CodeEdit caches",
    ),
    ensureRealDirectory(layoutDirPath(profileDir), "CodeEdit layout"),
    NodeFSP.mkdir(NodePath.join(profileDir, "xdg"), {
      recursive: true,
      mode: 0o700,
    }),
    NodeFSP.mkdir(NodePath.join(profileDir, "data"), {
      recursive: true,
      mode: 0o700,
    }),
    NodeFSP.mkdir(NodePath.join(profileDir, "state"), {
      recursive: true,
      mode: 0o700,
    }),
    NodeFSP.mkdir(NodePath.join(profileDir, "cache"), {
      recursive: true,
      mode: 0o700,
    }),
  ]);

  const merged: Record<string, unknown> = {};
  for (const modId of enabledMods) {
    const patch = CODEEDIT_MOD_LAYOUTS[modId];
    if (!patch) continue;
    Object.assign(merged, patch);
  }
  const overrides = await readLayoutOverrides<CodeEditLayoutSettings>(
    profileDir,
    "CodeEdit",
    CODEEDIT_LAYOUT_ALLOWLIST,
  );
  Object.assign(merged, overrides);

  const desired = expandCodeEditLayoutToPrefs(merged as CodeEditLayoutSettings);
  return applyCodeEditSettings(profileDir, desired, state);
}

export async function cleanupCodeEditProfile(
  profileDir: string,
  state: NativeExternalStoredState,
): Promise<NativeExternalProfileCleanupResult> {
  try {
    const cleaned = await applyCodeEditSettings(profileDir, new Map(), {
      ...state,
      enabledMods: [],
    });
    return {
      state: {
        enabledMods: [],
        managedKeys: cleaned.managedKeys,
        managedParents: cleaned.managedParents,
        managedFileCreated: cleaned.managedFileCreated,
      },
      errors: [],
    };
  } catch (error) {
    return {
      state: {
        enabledMods: state.enabledMods,
        managedKeys: state.managedKeys,
        managedParents: state.managedParents,
        managedFileCreated: state.managedFileCreated,
      },
      errors: [
        error instanceof Error
          ? error.message
          : "Could not clean up CodeEdit isolated settings.",
      ],
    };
  }
}

export const LAPCE_NATIVE_MANIFEST: NativeCodeEditorManifest = {
  id: "lapce",
  name: "Lapce",
  version: LAPCE_RELEASE.version,
  minCompatibleVersion: LAPCE_RELEASE.minCompatibleVersion,
  sha256: LAPCE_RELEASE.sha256,
  bytes: LAPCE_RELEASE.bytes,
  maxDownloadBytes: LAPCE_RELEASE.maxDownloadBytes,
  urls: [LAPCE_RELEASE.url],
  bundleName: LAPCE_RELEASE.bundleName,
  executableName: LAPCE_RELEASE.executableName,
  bundleId: LAPCE_RELEASE.bundleId,
  teamId: LAPCE_RELEASE.teamId,
  license: LAPCE_RELEASE.license,
  sourceUrl: LAPCE_RELEASE.sourceUrl,
  systemAppNames: ["Lapce.app"],
  stripCopyMetadataPreserveQuarantine: true,
  verifyGatekeeper: true,
  preserveLiveManagedStateOnRollback: true,
  guardWhileRunning: true,
  editableRelativeDir: "../layout",
  editableFiles: ["layout.json"],
  validateEditableFile: (_file, content) => {
    validateLapceLayoutJson(content);
  },
  editPrompt: (workspaceDir) =>
    `Lapce · Isolated editor preferences\n\nEdit only layout.json inside this clean sibling layout directory (${workspaceDir}). Only allowlisted keys are accepted: ${Object.keys(LAPCE_LAYOUT_ALLOWLIST).join(", ")}. Changes are validated and synced to your isolated Lapce settings.toml at launch, and Undo restores only these managed keys. Never modify signed Lapce.app, personal ~/Library/Application Support/dev.lapce.Lapce-Stable settings, shell commands, or plugin binaries.`,
  mods: LAPCE_MOD_SPECS,
  syncProfile: syncLapceProfile,
  cleanupProfile: cleanupLapceProfile,
  buildLaunch: (
    profileDir: string,
    baseEnv: NodeJS.ProcessEnv,
    _options?: ResolvedNativeExternalLaunchOptions,
  ) => {
    const isolatedHome = NodePath.join(profileDir, "home");
    return {
      // --wait keeps Lapce in the spawned process for PID tracking; --new avoids attaching to
      // another instance; --plugin-path carries profileDir in argv for liveness matching.
      args: [
        "--wait",
        "--new",
        "--plugin-path",
        NodePath.join(profileDir, "extra-plugins"),
      ],
      env: {
        ...baseEnv,
        HOME: isolatedHome,
        CFFIXED_USER_HOME: isolatedHome,
        XDG_CONFIG_HOME: NodePath.join(profileDir, "xdg"),
        XDG_DATA_HOME: NodePath.join(profileDir, "data"),
        XDG_STATE_HOME: NodePath.join(profileDir, "state"),
        XDG_CACHE_HOME: NodePath.join(profileDir, "cache"),
      },
    };
  },
};

export const CODEEDIT_NATIVE_MANIFEST: NativeCodeEditorManifest = {
  id: "codeedit",
  name: "CodeEdit",
  version: CODEEDIT_RELEASE.version,
  minCompatibleVersion: CODEEDIT_RELEASE.minCompatibleVersion,
  sha256: CODEEDIT_RELEASE.sha256,
  bytes: CODEEDIT_RELEASE.bytes,
  maxDownloadBytes: CODEEDIT_RELEASE.maxDownloadBytes,
  urls: [CODEEDIT_RELEASE.url],
  bundleName: CODEEDIT_RELEASE.bundleName,
  executableName: CODEEDIT_RELEASE.executableName,
  bundleId: CODEEDIT_RELEASE.bundleId,
  teamId: CODEEDIT_RELEASE.teamId,
  license: CODEEDIT_RELEASE.license,
  sourceUrl: CODEEDIT_RELEASE.sourceUrl,
  systemAppNames: ["CodeEdit.app"],
  stripCopyMetadataPreserveQuarantine: true,
  verifyGatekeeper: true,
  preserveLiveManagedStateOnRollback: true,
  guardWhileRunning: true,
  editableRelativeDir: "../layout",
  editableFiles: ["layout.json"],
  validateEditableFile: (_file, content) => {
    validateCodeEditLayoutJson(content);
  },
  editPrompt: (workspaceDir) =>
    `CodeEdit · Isolated editor preferences\n\nEdit only layout.json inside this clean sibling layout directory (${workspaceDir}). Only allowlisted keys are accepted: ${Object.keys(CODEEDIT_LAYOUT_ALLOWLIST).join(", ")}. Changes are validated and synced to your isolated CodeEdit settings.json at launch, and Undo restores only these managed keys. Never modify signed CodeEdit.app, personal ~/Library/Application Support/CodeEdit settings, accounts, or keychain items.`,
  mods: CODEEDIT_MOD_SPECS,
  syncProfile: syncCodeEditProfile,
  cleanupProfile: cleanupCodeEditProfile,
  buildLaunch: (
    profileDir: string,
    baseEnv: NodeJS.ProcessEnv,
    _options?: ResolvedNativeExternalLaunchOptions,
  ) => {
    const isolatedHome = NodePath.join(profileDir, "home");
    return {
      // Process-local NSArgumentDomain defaults disable saved window restoration and Sparkle
      // auto-update prompts, and carry profileDir in argv for liveness matching.
      args: [
        "-ApplePersistenceIgnoreState",
        "YES",
        "-SUEnableAutomaticChecks",
        "NO",
        "-SUAutomaticallyUpdate",
        "NO",
        "-SUHasLaunchedBefore",
        "YES",
        "-AgentNativeProfileDir",
        profileDir,
      ],
      env: {
        ...baseEnv,
        HOME: isolatedHome,
        CFFIXED_USER_HOME: isolatedHome,
        XDG_CONFIG_HOME: NodePath.join(profileDir, "xdg"),
        XDG_DATA_HOME: NodePath.join(profileDir, "data"),
        XDG_STATE_HOME: NodePath.join(profileDir, "state"),
        XDG_CACHE_HOME: NodePath.join(profileDir, "cache"),
      },
    };
  },
};

export const NATIVE_CODE_EDITOR_MANIFESTS: Readonly<
  Record<NativeCodeEditorAppId, NativeCodeEditorManifest>
> = {
  lapce: LAPCE_NATIVE_MANIFEST,
  codeedit: CODEEDIT_NATIVE_MANIFEST,
};
