// @effect-diagnostics nodeBuiltinImport:off -- Browser profile sync and WebExtension validation run inside Electron main.
import * as NodeCrypto from "node:crypto";
import * as NodeFS from "node:fs";
import * as NodeFSP from "node:fs/promises";
import * as NodePath from "node:path";
import * as NodeURL from "node:url";
import * as NodeUtil from "node:util";

import type {
  ManagedJsonKeyRecord,
  ManagedJsonParentRecord,
  NativeExternalAppId,
  NativeExternalLaunchOptions,
  NativeExternalManifest,
  NativeExternalModSpec,
  NativeExternalProfileCleanupResult,
  NativeExternalStoredState,
} from "./nativeTypes.ts";
import { required } from "./required.ts";

export type NativeBrowserAppId = "zen" | "brave";

export const NATIVE_BROWSER_APP_IDS: readonly NativeBrowserAppId[] = [
  "zen",
  "brave",
];

export interface ResolvedNativeExternalLaunchOptions {
  readonly localExtensionDirs?: readonly string[] | undefined;
}

// agent-native-brand-ok: Existing user profiles rely on this exact delimiter for removal.
const ZEN_MANAGED_BEGIN = "// BEGIN AGENT NATIVE MANAGED LAYOUT";
// agent-native-brand-ok: Existing user profiles rely on this exact delimiter for removal.
const ZEN_MANAGED_END = "// END AGENT NATIVE MANAGED LAYOUT";
// agent-native-brand-ok: Existing user profiles rely on this exact delimiter for removal.
const ZEN_SITE_STYLES_BEGIN = "/* BEGIN AGENT NATIVE MANAGED SITE STYLES */";
// agent-native-brand-ok: Existing user profiles rely on this exact delimiter for removal.
const ZEN_SITE_STYLES_END = "/* END AGENT NATIVE MANAGED SITE STYLES */";

export const ZEN_UNAVAILABLE_EXTENSION_MOD_MESSAGE =
  "This mod isn't available in Zen yet.";

const ZEN_EXTENSION_MOD_IDS: ReadonlySet<string> = new Set([
  "agent-split-view",
  "ask-my-tabs",
  "website-redesign",
  "tab-cleanup",
  "smart-history",
  "snooze-tabs",
  "link-scrolling",
]);

export function isZenExtensionMod(modId: string): boolean {
  return ZEN_EXTENSION_MOD_IDS.has(modId);
}

const BRAVE_EXTENSION_MOD_IDS = new Set(["ask-my-tabs"]);

// Deterministic RSA-2048 SPKI DER public key for Brave unpacked staging (matches browser-tools/scripts/build.ts).
const CHROMIUM_BROWSER_TOOLS_PUBLIC_KEY =
  "MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA0P6CZlj5dU/QZpvkwgrb" +
  "AqVU6qmHmkXcSFtO+0B5viB6YppkexM5kvKXl7AGa66QKNFVdAIS+xNNEbesxP7d" +
  "/5ou5+2zMfDCXhbzwHZEKyV2+nIrrYqDdYTkILABJI7OOI1C3EnM1vEYt90WBrKB" +
  "u2k+RJGyAsKXQ5nTVfX5Q8YRuhdHBiyoaqG16XIXOLLJvU9Iz0MMp52NdheHesps" +
  "LMsE1KWVvjh9jFR3ngLewQYYB9LVJ+wOL/EVURUVfvxeSWZhra4AijZCVPAI/2T0" +
  "FENGPTZTTlEv2mqEIkFh7tfbGrjls/oogmvhG7grs1WorzdJlTxenzTWW5VTMkMrbwIDAQAB";

const BROWSER_TOOLS_SHARED_FILES = [
  "background.js",
  "init.js",
  "popup.html",
  "popup.css",
  "popup.js",
  "ask.js",
  "redesign.js",
  "redesign-content.js",
] as const;

const BROWSER_TOOLS_ZEN_FILES = [
  "little.js",
  "organize.js",
  "tab-tools.js",
  "snooze.js",
  "link-scrolling.js",
  "lasso.js",
  "panel.html",
] as const;

const BROWSER_TOOLS_ICON_FILES = [
  "icons/icon-32.png",
  "icons/icon-48.png",
  "icons/icon-128.png",
] as const;

export interface BrowserToolsSourceOptions {
  readonly moduleDir?: string | undefined;
  readonly resourcesPath?: string | undefined;
}

export interface ZenLayoutSettings {
  readonly compactSidebar?: boolean | undefined;
  readonly sidebarOnRight?: boolean | undefined;
  readonly singleToolbar?: boolean | undefined;
  readonly showFullUrl?: boolean | undefined;
  readonly sidebarExpanded?: boolean | undefined;
  readonly sidebarMaxWidth?: number | undefined;
  readonly contentSeparation?: number | undefined;
  readonly compactAnimateSidebar?: boolean | undefined;
  readonly compactHideToolbar?: boolean | undefined;
  readonly urlbarBehavior?:
    | "default"
    | "floating-on-type"
    | "float"
    | undefined;
  readonly borderRadius?: number | undefined;
}

export interface BraveLayoutSettings {
  readonly verticalTabs?: boolean | undefined;
  readonly verticalTabsCollapsed?: boolean | undefined;
  readonly verticalTabsOnRight?: boolean | undefined;
  readonly verticalTabsShowToggle?: boolean | undefined;
  readonly compactHorizontalTabs?: boolean | undefined;
  readonly showBookmarkBar?: boolean | undefined;
  readonly showHomeButton?: boolean | undefined;
  readonly showRewardsButton?: boolean | undefined;
  readonly showWalletButton?: boolean | undefined;
  readonly showVpnButton?: boolean | undefined;
  readonly showAiChatButton?: boolean | undefined;
  readonly showNewTabRewards?: boolean | undefined;
  readonly showNewTabNews?: boolean | undefined;
  readonly showNewTabSponsoredSites?: boolean | undefined;
  readonly showNewTabBrandedBackground?: boolean | undefined;
}

type LayoutFieldRule =
  | { readonly type: "boolean" }
  | { readonly type: "enum"; readonly values: readonly string[] }
  | { readonly type: "integer"; readonly min: number; readonly max: number };

const ZEN_LAYOUT_ALLOWLIST: Readonly<
  Record<keyof ZenLayoutSettings, LayoutFieldRule>
> = {
  compactSidebar: { type: "boolean" },
  sidebarOnRight: { type: "boolean" },
  singleToolbar: { type: "boolean" },
  showFullUrl: { type: "boolean" },
  sidebarExpanded: { type: "boolean" },
  sidebarMaxWidth: { type: "integer", min: 200, max: 600 },
  contentSeparation: { type: "integer", min: 0, max: 24 },
  compactAnimateSidebar: { type: "boolean" },
  compactHideToolbar: { type: "boolean" },
  urlbarBehavior: {
    type: "enum",
    values: ["default", "floating-on-type", "float"],
  },
  borderRadius: { type: "integer", min: 0, max: 24 },
};

const BRAVE_LAYOUT_ALLOWLIST: Readonly<
  Record<keyof BraveLayoutSettings, LayoutFieldRule>
> = {
  verticalTabs: { type: "boolean" },
  verticalTabsCollapsed: { type: "boolean" },
  verticalTabsOnRight: { type: "boolean" },
  verticalTabsShowToggle: { type: "boolean" },
  compactHorizontalTabs: { type: "boolean" },
  showBookmarkBar: { type: "boolean" },
  showHomeButton: { type: "boolean" },
  showRewardsButton: { type: "boolean" },
  showWalletButton: { type: "boolean" },
  showVpnButton: { type: "boolean" },
  showAiChatButton: { type: "boolean" },
  showNewTabRewards: { type: "boolean" },
  showNewTabNews: { type: "boolean" },
  showNewTabSponsoredSites: { type: "boolean" },
  showNewTabBrandedBackground: { type: "boolean" },
};

const ZEN_MOD_SPECS: readonly NativeExternalModSpec[] = [
  {
    id: "agent-split-view",
    name: "Agent Split View",
    summary:
      "Open Zen beside your full Agent-Native chat. Requires macOS window control.",
    unavailable: ZEN_UNAVAILABLE_EXTENSION_MOD_MESSAGE,
  },
  {
    id: "ask-my-tabs",
    name: "Ask across tabs",
    summary: "Choose pages and edit exactly what goes to your assistant.",
    unavailable: ZEN_UNAVAILABLE_EXTENSION_MOD_MESSAGE,
  },
  {
    id: "website-redesign",
    name: "Site reading styles",
    summary: "Save a type size and contrast setting for one site.",
    unavailable: ZEN_UNAVAILABLE_EXTENSION_MOD_MESSAGE,
  },
  {
    id: "tab-cleanup",
    name: "Archive idle tabs",
    summary:
      "Close duplicate and idle tabs in one pass and restore them later.",
    unavailable: ZEN_UNAVAILABLE_EXTENSION_MOD_MESSAGE,
  },
  {
    id: "smart-history",
    name: "Find a past visit",
    summary:
      "Search your history for one site within a date range, from the keyboard.",
    unavailable: ZEN_UNAVAILABLE_EXTENSION_MOD_MESSAGE,
  },
  {
    id: "snooze-tabs",
    name: "Snooze tabs",
    summary:
      "Send a research tab away until tomorrow morning and have it reopen in its workspace.",
    unavailable: ZEN_UNAVAILABLE_EXTENSION_MOD_MESSAGE,
  },
  {
    id: "link-scrolling",
    name: "Link scrolling",
    summary: "Scroll two versions of a document together in split view.",
    unavailable: ZEN_UNAVAILABLE_EXTENSION_MOD_MESSAGE,
  },
  {
    id: "compact-sidebar",
    name: "Compact sidebar",
    summary:
      "Auto-hides Zen's vertical tab sidebar until hover while keeping the toolbar and address/security bar visible.",
  },
  {
    id: "right-sidebar",
    name: "Right-hand tab sidebar",
    summary:
      "Moves Zen's vertical tab sidebar to the right edge of your isolated browser window.",
  },
  {
    id: "dual-toolbar",
    name: "Separate top address bar",
    summary:
      "Uses a dedicated top navigation toolbar showing full URLs instead of Zen's single-toolbar layout.",
  },
  {
    id: "arc-command-chrome",
    name: "Arc-style command bar chrome",
    summary:
      "Floats the address bar as a Cmd+L command palette, hides the sidebar and toolbar until hover, and rounds the page into a spaced card in your isolated Zen profile.",
  },
];

const ZEN_MOD_EXTRA_PREFS: Readonly<
  Record<string, Readonly<Record<string, boolean | number | string>>>
> = {
  "website-redesign": {
    "zen.boosts.enabled": true,
    "zen.boosts.dissolve-on-zap": true,
    "zen.boosts.custom-fonts": true,
    "toolkit.legacyUserProfileCustomizations.stylesheets": true,
  },
  "tab-cleanup": {
    "zen.view.show-clear-tabs-button": true,
    "zen.tabs.select-recently-used-on-close": true,
    "zen.tabs.close-on-back-with-no-history": true,
  },
  "smart-history": {
    "browser.urlbar.suggest.history": true,
    "browser.urlbar.suggest.openpage": true,
    "browser.urlbar.shortcuts.history": true,
  },
};

const ZEN_MOD_LAYOUTS: Readonly<Record<string, ZenLayoutSettings>> = {
  "compact-sidebar": {
    compactSidebar: true,
    compactAnimateSidebar: true,
  },
  "right-sidebar": {
    sidebarOnRight: true,
  },
  "dual-toolbar": {
    singleToolbar: false,
    showFullUrl: true,
  },
  "arc-command-chrome": {
    urlbarBehavior: "float",
    singleToolbar: true,
    compactSidebar: true,
    compactHideToolbar: true,
    compactAnimateSidebar: true,
    contentSeparation: 12,
    borderRadius: 14,
  },
};

const BRAVE_MOD_SPECS: readonly NativeExternalModSpec[] = [
  {
    id: "ask-my-tabs",
    name: "Compare selected tabs",
    summary:
      "Put the tabs you choose into one question, and check the sources and wording before you share it.",
  },
  {
    id: "vertical-tabs",
    name: "Vertical tabs",
    summary:
      "Switches Brave to a vertical tab strip on the left with a collapse toggle inside your isolated profile.",
  },
  {
    id: "clean-toolbar",
    name: "Quiet toolbar & new tab",
    summary:
      "Hides optional Rewards, Wallet, VPN, Leo AI toolbar icons and promotional New Tab cards while keeping Brave Shields and security UI intact.",
  },
  {
    id: "compact-chrome",
    name: "Compact tabs & bookmark bar",
    summary:
      "Enables compact horizontal tabs and shows the bookmarks bar across tabs in your isolated Brave profile.",
  },
];

const BRAVE_MOD_LAYOUTS: Readonly<Record<string, BraveLayoutSettings>> = {
  "vertical-tabs": {
    verticalTabs: true,
    verticalTabsCollapsed: false,
    verticalTabsShowToggle: true,
    verticalTabsOnRight: false,
  },
  "clean-toolbar": {
    showRewardsButton: false,
    showWalletButton: false,
    showVpnButton: false,
    showAiChatButton: false,
    showNewTabRewards: false,
    showNewTabNews: false,
    showNewTabSponsoredSites: false,
    showNewTabBrandedBackground: false,
  },
  "compact-chrome": {
    compactHorizontalTabs: true,
    showBookmarkBar: true,
    showHomeButton: false,
  },
};

const BRAVE_LAYOUT_TO_PREF: Readonly<
  Record<keyof BraveLayoutSettings, string>
> = {
  verticalTabs: "brave.tabs.vertical_tabs_enabled",
  verticalTabsCollapsed: "brave.tabs.vertical_tabs_collapsed",
  verticalTabsOnRight: "brave.tabs.vertical_tabs_on_right",
  verticalTabsShowToggle: "brave.tabs.vertical_tabs_show_toggle_button",
  compactHorizontalTabs: "brave.tabs.compact_horizontal_tabs",
  showBookmarkBar: "bookmark_bar.show_on_all_tabs",
  showHomeButton: "browser.show_home_button",
  showRewardsButton: "brave.show_brave_rewards_button",
  showWalletButton: "brave.wallet.show_wallet_icon_on_toolbar",
  showVpnButton: "brave.brave_vpn.show_button",
  showAiChatButton: "brave.ai_chat.show_toolbar_button",
  showNewTabRewards: "brave.new_tab_page.show_rewards",
  showNewTabNews: "brave.new_tab_page.show_brave_news",
  showNewTabSponsoredSites: "brave.new_tab_page.show_sponsored_sites",
  showNewTabBrandedBackground:
    "brave.new_tab_page.show_branded_background_image",
};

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

async function writeFileIfChanged(
  filePath: string,
  content: string,
  mode = 0o600,
): Promise<void> {
  const existing = await NodeFSP.readFile(filePath, "utf8").catch(
    () => undefined,
  );
  if (existing === content) return;
  await atomicWriteFile(filePath, content, mode);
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
    } else if (rule.type === "enum") {
      if (typeof value !== "string" || !rule.values.includes(value)) {
        throw new Error(
          `${appName} layout.json key ${JSON.stringify(key)} must be one of ${rule.values.join(", ")}.`,
        );
      }
    } else if (
      typeof value !== "number" ||
      !Number.isInteger(value) ||
      value < rule.min ||
      value > rule.max
    ) {
      throw new Error(
        `${appName} layout.json key ${JSON.stringify(key)} must be an integer between ${rule.min} and ${rule.max}.`,
      );
    }
    result[key] = value;
  }
  return result as T;
}

function validateZenLayoutJson(content: string): ZenLayoutSettings {
  return parseAllowlistedLayoutJson<ZenLayoutSettings>(
    "Zen Browser",
    content,
    ZEN_LAYOUT_ALLOWLIST,
  );
}

function validateBraveLayoutJson(content: string): BraveLayoutSettings {
  return parseAllowlistedLayoutJson<BraveLayoutSettings>(
    "Brave Browser",
    content,
    BRAVE_LAYOUT_ALLOWLIST,
  );
}

function layoutDirPath(profileDir: string): string {
  return NodePath.resolve(profileDir, "..", "layout");
}

async function ensureRealLayoutDir(
  profileDir: string,
  appName: string,
): Promise<string> {
  const dir = layoutDirPath(profileDir);
  try {
    const stat = await NodeFSP.lstat(dir);
    if (stat.isSymbolicLink() || !stat.isDirectory()) {
      throw new Error(
        `${appName} layout directory must be a real directory, not a symlink.`,
      );
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException | null)?.code !== "ENOENT") throw error;
    await NodeFSP.mkdir(dir, { recursive: true, mode: 0o700 });
  }
  return dir;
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
  let raw: string;
  try {
    const stat = await NodeFSP.lstat(layoutPath);
    if (stat.isSymbolicLink() || !stat.isFile()) {
      throw new Error(
        `${appName} layout.json must be a regular file, not a symlink.`,
      );
    }
    raw = await NodeFSP.readFile(layoutPath, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException | null)?.code === "ENOENT")
      return {} as T;
    throw error;
  }
  return parseAllowlistedLayoutJson<T>(appName, raw, allowlist);
}

function normalizeBraveVersion(rawVersion: string | null): string | null {
  if (!rawVersion) return null;
  const trimmed = rawVersion.trim();
  // Brave's macOS Info.plist prefixes the Chromium milestone (e.g. 159.1.101.66 -> 1.101.66).
  const fourPart = /^(\d+)\.(\d+\.\d+\.\d+)$/.exec(trimmed);
  if (fourPart && Number(fourPart[1]) >= 70) {
    return required(fourPart[2]);
  }
  return trimmed;
}

export function supportsLocalWebExtensionLaunch(
  id: NativeExternalAppId,
): boolean {
  return id === "brave";
}

async function validateLocalWebExtensionDir(dirPath: string): Promise<string> {
  if (!dirPath || typeof dirPath !== "string" || !dirPath.trim()) {
    throw new Error(
      "Local WebExtension directory path must be a non-empty string.",
    );
  }
  if (/[\0\r\n,]/.test(dirPath)) {
    throw new Error(
      "Local WebExtension directory path cannot contain commas or control characters.",
    );
  }
  const resolved = NodePath.resolve(dirPath);
  let realDir: string;
  try {
    realDir = await NodeFSP.realpath(resolved);
  } catch (error) {
    throw new Error(`Local WebExtension directory does not exist: ${dirPath}`, {
      cause: error,
    });
  }
  if (/[\0\r\n,]/.test(realDir)) {
    throw new Error(
      "Resolved local WebExtension directory path cannot contain commas or control characters.",
    );
  }
  const dirStat = await NodeFSP.stat(realDir);
  if (!dirStat.isDirectory()) {
    throw new Error(`Local WebExtension path must be a directory: ${dirPath}`);
  }
  const manifestPath = NodePath.join(realDir, "manifest.json");
  let manifestLstat: NodeFS.Stats;
  try {
    manifestLstat = await NodeFSP.lstat(manifestPath);
  } catch (error) {
    throw new Error(
      `Local WebExtension directory is missing manifest.json: ${dirPath}`,
      {
        cause: error,
      },
    );
  }
  if (manifestLstat.isSymbolicLink() || !manifestLstat.isFile()) {
    throw new Error(
      `Local WebExtension manifest.json must be a regular file: ${manifestPath}`,
    );
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(
      await NodeFSP.readFile(manifestPath, "utf8"),
    ) as unknown;
  } catch (error) {
    throw new Error(
      `Local WebExtension manifest.json contains invalid JSON: ${manifestPath}`,
      {
        cause: error,
      },
    );
  }
  if (
    !isPlainRecord(parsed) ||
    (parsed.manifest_version !== 2 && parsed.manifest_version !== 3) ||
    typeof parsed.name !== "string" ||
    !parsed.name.trim()
  ) {
    throw new Error(
      `Local WebExtension manifest.json must declare manifest_version 2 or 3 and a non-empty name: ${manifestPath}`,
    );
  }
  return realDir;
}

export async function resolveBrowserLaunchOptions(
  id: NativeExternalAppId,
  appName: string,
  options?: NativeExternalLaunchOptions,
): Promise<ResolvedNativeExternalLaunchOptions> {
  const rawDirs = options?.localExtensionDirs;
  if (!rawDirs || rawDirs.length === 0) return {};
  if (!supportsLocalWebExtensionLaunch(id)) {
    if (id === "zen") {
      throw new Error(
        "Zen Browser does not support loading unpacked local WebExtensions via CLI flags without modifying its signed bundle. Load temporary extensions manually via about:debugging inside the isolated Zen profile.",
      );
    }
    throw new Error(
      `${appName} does not support local WebExtension launch options.`,
    );
  }
  const seen = new Set<string>();
  const validated: string[] = [];
  for (const dir of rawDirs) {
    const realDir = await validateLocalWebExtensionDir(dir);
    if (!seen.has(realDir)) {
      seen.add(realDir);
      validated.push(realDir);
    }
  }
  return { localExtensionDirs: validated };
}

function expandZenLayoutToPrefs(
  layout: ZenLayoutSettings,
): Map<string, boolean | number | string> {
  const desired = new Map<string, boolean | number | string>();
  if (layout.compactSidebar !== undefined) {
    desired.set("zen.view.compact.enable-at-startup", layout.compactSidebar);
    desired.set(
      "zen.view.compact.hide-toolbar",
      layout.compactHideToolbar ?? false,
    );
    if (layout.compactSidebar) {
      desired.set("zen.view.compact.hide-tabbar", true);
      desired.set("zen.view.compact.show-sidebar-and-toolbar-on-hover", true);
    }
  }
  if (layout.compactAnimateSidebar !== undefined) {
    desired.set(
      "zen.view.compact.animate-sidebar",
      layout.compactAnimateSidebar,
    );
  }
  if (layout.sidebarOnRight !== undefined) {
    desired.set("zen.tabs.vertical", true);
    desired.set("zen.tabs.vertical.right-side", layout.sidebarOnRight);
  }
  if (layout.singleToolbar !== undefined) {
    desired.set("zen.view.use-single-toolbar", layout.singleToolbar);
  }
  if (layout.showFullUrl !== undefined) {
    desired.set("zen.browser-toolbar.full-url", layout.showFullUrl);
  }
  if (layout.sidebarExpanded !== undefined) {
    desired.set("zen.view.sidebar-expanded", layout.sidebarExpanded);
  }
  if (layout.sidebarMaxWidth !== undefined) {
    desired.set("zen.view.sidebar-expanded.max-width", layout.sidebarMaxWidth);
  }
  if (layout.contentSeparation !== undefined) {
    desired.set(
      "zen.theme.content-element-separation",
      layout.contentSeparation,
    );
  }
  if (layout.urlbarBehavior !== undefined) {
    desired.set("zen.urlbar.behavior", layout.urlbarBehavior);
  }
  if (layout.borderRadius !== undefined) {
    desired.set("zen.theme.border-radius", layout.borderRadius);
  }
  return desired;
}

function expandBraveLayoutToPrefs(
  layout: BraveLayoutSettings,
): Map<string, unknown> {
  const desired = new Map<string, unknown>();
  for (const [field, prefKey] of Object.entries(BRAVE_LAYOUT_TO_PREF)) {
    const value = layout[field as keyof BraveLayoutSettings];
    if (value !== undefined) {
      desired.set(prefKey, value);
    }
  }
  return desired;
}

interface ParsedGeckoPrefLine {
  readonly lineIndex: number;
  readonly key: string;
  readonly value: boolean | number | string;
}

function parseGeckoPrefStatement(
  line: string,
): { readonly key: string; readonly value: boolean | number | string } | null {
  const match =
    /^\s*user_pref\(\s*("(?:[^"\\]|\\.)*")\s*,\s*(.+?)\s*\)\s*;\s*(?:\/\/.*)?$/.exec(
      line,
    );
  if (!match) return null;
  let key: unknown;
  let value: unknown;
  try {
    key = JSON.parse(required(match[1])) as unknown;
    value = JSON.parse(required(match[2])) as unknown;
    // coercion-ok: Malformed preferences are unrecognized and remain untouched.
  } catch {
    return null;
  }
  if (typeof key !== "string" || !key) return null;
  if (
    typeof value !== "boolean" &&
    typeof value !== "number" &&
    typeof value !== "string"
  ) {
    return null;
  }
  return { key, value };
}

function parseGeckoPrefLines(raw: string): readonly ParsedGeckoPrefLine[] {
  const lines = raw.split(/\r?\n/);
  const result: ParsedGeckoPrefLine[] = [];
  let inBlockComment = false;
  for (let idx = 0; idx < lines.length; idx++) {
    const line = required(lines[idx]);
    const trimmed = line.trim();
    if (inBlockComment) {
      if (trimmed.includes("*/")) inBlockComment = false;
      continue;
    }
    if (trimmed.startsWith("/*")) {
      if (!trimmed.includes("*/")) inBlockComment = true;
      continue;
    }
    if (!trimmed || trimmed.startsWith("//") || trimmed.startsWith("#"))
      continue;
    const parsed = parseGeckoPrefStatement(line);
    if (parsed) result.push({ lineIndex: idx, ...parsed });
  }
  return result;
}

function stripManagedZenBlock(raw: string): {
  readonly userContent: string;
  readonly hadManagedBlock: boolean;
} {
  const lines = raw.split(/\r?\n/);
  const kept: string[] = [];
  let inside = false;
  let hadManagedBlock = false;
  for (const line of lines) {
    if (line.trim() === ZEN_MANAGED_BEGIN) {
      inside = true;
      hadManagedBlock = true;
      continue;
    }
    if (line.trim() === ZEN_MANAGED_END) {
      inside = false;
      continue;
    }
    if (!inside) kept.push(line);
  }
  if (inside) {
    throw new Error(
      "Zen's isolated user.js has an unclosed Agent-Native managed block. Fix the file before changing layout settings.",
    );
  }
  return { userContent: kept.join("\n").replace(/^\n+/, ""), hadManagedBlock };
}

function renderManagedZenBlock(
  desired: ReadonlyMap<string, boolean | number | string>,
): string {
  const lines = [
    ZEN_MANAGED_BEGIN,
    "// Managed by Agent-Native from Store toggles and layout/layout.json.",
  ];
  for (const [key, value] of desired) {
    lines.push(`user_pref(${JSON.stringify(key)}, ${JSON.stringify(value)});`);
  }
  lines.push(ZEN_MANAGED_END);
  return lines.join("\n");
}

async function applyZenLayoutPrefs(
  profileDir: string,
  desired: ReadonlyMap<string, boolean | number | string>,
  state: NativeExternalStoredState,
): Promise<NativeExternalStoredState> {
  const zenProfileDir = NodePath.join(profileDir, "zen-profile");
  const userJsPath = NodePath.join(zenProfileDir, "user.js");
  const prefsJsPath = NodePath.join(zenProfileDir, "prefs.js");

  const prevManaged: Record<string, ManagedJsonKeyRecord> = {
    ...state.managedKeys,
  };
  const hadManagedKeys = Object.keys(prevManaged).length > 0;

  let rawUserJs: string | undefined;
  let userJsExisted = false;
  try {
    rawUserJs = await NodeFSP.readFile(userJsPath, "utf8");
    userJsExisted = true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException | null)?.code !== "ENOENT") {
      throw new Error("Could not read Zen's isolated user.js.", {
        cause: error,
      });
    }
  }

  if (
    desired.size === 0 &&
    !hadManagedKeys &&
    (!userJsExisted || !rawUserJs?.includes(ZEN_MANAGED_BEGIN))
  ) {
    return { ...state, managedKeys: undefined, managedFileCreated: undefined };
  }

  const stripped = stripManagedZenBlock(rawUserJs ?? "");

  let prefsRaw: string | undefined;
  try {
    prefsRaw = await NodeFSP.readFile(prefsJsPath, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException | null)?.code !== "ENOENT") {
      throw new Error("Could not read Zen's isolated prefs.js.", {
        cause: error,
      });
    }
  }

  const prefsMap = new Map<string, boolean | number | string>();
  if (prefsRaw !== undefined) {
    for (const entry of parseGeckoPrefLines(prefsRaw)) {
      prefsMap.set(entry.key, entry.value);
    }
  }

  const keysToDeleteFromPrefs = new Set<string>();
  const keysToRestoreInPrefs = new Map<string, boolean | number | string>();
  for (const [key, record] of Object.entries(prevManaged)) {
    if (desired.has(key)) continue;
    const currentInPrefs = prefsMap.get(key);
    if (
      currentInPrefs !== undefined &&
      NodeUtil.isDeepStrictEqual(currentInPrefs, record.value)
    ) {
      if (
        record.hadPrevious &&
        (typeof record.previous === "boolean" ||
          typeof record.previous === "number" ||
          typeof record.previous === "string")
      ) {
        keysToRestoreInPrefs.set(key, record.previous);
      } else {
        keysToDeleteFromPrefs.add(key);
      }
    }
  }

  const nextManaged: Record<string, ManagedJsonKeyRecord> = {};
  for (const [key, value] of desired) {
    const existingRecord = prevManaged[key];
    if (existingRecord) {
      nextManaged[key] = { ...existingRecord, value };
    } else if (prefsMap.has(key)) {
      nextManaged[key] = {
        value,
        hadPrevious: true,
        previous: prefsMap.get(key),
      };
    } else {
      nextManaged[key] = { value, hadPrevious: false };
    }
  }

  if (
    prefsRaw !== undefined &&
    (keysToDeleteFromPrefs.size > 0 || keysToRestoreInPrefs.size > 0)
  ) {
    const lines = prefsRaw.split(/\r?\n/);
    const updatedLines: string[] = [];
    const restoredSeen = new Set<string>();
    for (const line of lines) {
      const parsed = parseGeckoPrefStatement(line);
      if (parsed && keysToDeleteFromPrefs.has(parsed.key)) continue;
      if (parsed && keysToRestoreInPrefs.has(parsed.key)) {
        if (!restoredSeen.has(parsed.key)) {
          restoredSeen.add(parsed.key);
          updatedLines.push(
            `user_pref(${JSON.stringify(parsed.key)}, ${JSON.stringify(keysToRestoreInPrefs.get(parsed.key))});`,
          );
        }
        continue;
      }
      updatedLines.push(line);
    }
    await writeFileIfChanged(
      prefsJsPath,
      `${updatedLines.join("\n").replace(/\n*$/, "")}\n`,
    );
  }

  const managedFileCreated = state.managedFileCreated ?? !userJsExisted;
  if (desired.size > 0) {
    // Managed layout prefs come first so any user_pref(...) lines below still win.
    const managedBlock = renderManagedZenBlock(desired);
    const nextUserJs =
      stripped.userContent.trim().length > 0
        ? `${managedBlock}\n\n${stripped.userContent.replace(/\n*$/, "")}\n`
        : `${managedBlock}\n`;
    await writeFileIfChanged(userJsPath, nextUserJs);
    return {
      ...state,
      managedKeys: nextManaged,
      managedFileCreated,
    };
  }

  if (stripped.userContent.trim().length === 0 && managedFileCreated) {
    await NodeFSP.rm(userJsPath, { force: true }).catch(() => {});
  } else if (userJsExisted && stripped.hadManagedBlock) {
    const nextUserJs =
      stripped.userContent.trim().length > 0
        ? `${stripped.userContent.replace(/\n*$/, "")}\n`
        : "";
    await writeFileIfChanged(userJsPath, nextUserJs);
  }

  return {
    ...state,
    managedKeys: undefined,
    managedFileCreated: undefined,
  };
}

export function resolveBrowserToolsSourceDir(
  options?: BrowserToolsSourceOptions,
): string | null {
  const resources =
    options && "resourcesPath" in options
      ? options.resourcesPath
      : "resourcesPath" in process
        ? process.resourcesPath
        : undefined;
  const moduleDir =
    options?.moduleDir ??
    NodePath.dirname(NodeURL.fileURLToPath(import.meta.url));
  const candidates = [
    ...(typeof resources === "string" && resources
      ? [NodePath.join(resources, "editor-mods", "browser-tools")]
      : []),
    NodePath.resolve(moduleDir, "../../../mods/browser-tools"),
  ];
  for (const candidate of candidates) {
    if (NodeFS.existsSync(NodePath.join(candidate, "manifest.json"))) {
      return candidate;
    }
  }
  return null;
}

function browserToolsStagedDir(profileDir: string): string {
  return NodePath.join(profileDir, "extensions", "browser-tools");
}

async function assertRequiredRegularFile(
  filePath: string,
  errorMessage: string,
): Promise<void> {
  let stat: NodeFS.Stats;
  try {
    stat = await NodeFSP.lstat(filePath);
  } catch (error) {
    throw new Error(errorMessage, { cause: error });
  }
  if (stat.isSymbolicLink() || !stat.isFile()) {
    throw new Error(errorMessage);
  }
}

export async function syncBrowserToolsExtension(
  profileDir: string,
  target: "firefox" | "chromium",
  enabledMods: ReadonlySet<string>,
  options?: BrowserToolsSourceOptions,
): Promise<void> {
  const activeSet =
    target === "firefox" ? ZEN_EXTENSION_MOD_IDS : BRAVE_EXTENSION_MOD_IDS;
  const anyEnabled = [...enabledMods].some((id) => activeSet.has(id));
  const outDir = browserToolsStagedDir(profileDir);
  if (!anyEnabled) {
    await NodeFSP.rm(outDir, { recursive: true, force: true });
    return;
  }
  const sourceDir = resolveBrowserToolsSourceDir(options);
  if (!sourceDir) {
    throw new Error(
      "Could not find the bundled browser extension files to install this mod.",
    );
  }

  const stagedTmp = `${outDir}.stage-${NodeCrypto.randomUUID()}`;
  await NodeFSP.mkdir(NodePath.join(stagedTmp, "icons"), {
    recursive: true,
    mode: 0o700,
  });
  let renamed = false;
  try {
    const files =
      target === "firefox"
        ? [...BROWSER_TOOLS_SHARED_FILES, ...BROWSER_TOOLS_ZEN_FILES]
        : [...BROWSER_TOOLS_SHARED_FILES];
    for (const file of files) {
      const src = NodePath.join(sourceDir, file);
      await assertRequiredRegularFile(
        src,
        `Bundled browser extension is missing required file: ${file}.`,
      );
      if (target === "chromium" && file === "popup.html") {
        const html = (await NodeFSP.readFile(src, "utf8")).replace(
          /\s*<script src="(little|organize|tab-tools|lasso|handle)\.js"><\/script>\n?/g,
          "\n",
        );
        await NodeFSP.writeFile(NodePath.join(stagedTmp, file), html, {
          mode: 0o600,
        });
      } else {
        await NodeFSP.copyFile(src, NodePath.join(stagedTmp, file));
      }
    }
    for (const iconFile of BROWSER_TOOLS_ICON_FILES) {
      const iconSrc = NodePath.join(sourceDir, iconFile);
      await assertRequiredRegularFile(
        iconSrc,
        `Bundled browser extension is missing required file: ${iconFile}.`,
      );
      await NodeFSP.copyFile(iconSrc, NodePath.join(stagedTmp, iconFile));
    }
    const enabledConfig =
      target === "firefox"
        ? {
            commandCenter: false,
            ask: enabledMods.has("ask-my-tabs"),
            redesign: enabledMods.has("website-redesign"),
            little: false,
            cleanup: enabledMods.has("tab-cleanup"),
            snooze: enabledMods.has("snooze-tabs"),
            linkScrolling: enabledMods.has("link-scrolling"),
            history: enabledMods.has("smart-history"),
            splitView: enabledMods.has("agent-split-view"),
            lasso: false,
            handle: false,
          }
        : {
            commandCenter: false,
            ask: enabledMods.has("ask-my-tabs"),
            redesign: false,
          };
    await NodeFSP.writeFile(
      NodePath.join(stagedTmp, "enabled-mods.js"),
      `globalThis.browserToolsEnabled = ${JSON.stringify(enabledConfig)};\n`,
      { mode: 0o600 },
    );

    const baseManifest = JSON.parse(
      await NodeFSP.readFile(NodePath.join(sourceDir, "manifest.json"), "utf8"),
    ) as Record<string, unknown>;
    if (target === "chromium" || !enabledMods.has("snooze-tabs")) {
      baseManifest.permissions = (baseManifest.permissions as string[]).filter(
        (permission) => permission !== "alarms" && permission !== "sessions",
      );
    }
    const manifest =
      target === "firefox"
        ? baseManifest
        : {
            manifest_version: 3,
            name: "Agent-Native for Brave",
            version: baseManifest.version ?? "1.0.0",
            description:
              "Search tabs, compare selected pages, and send chosen context to Agent-Native.",
            key: CHROMIUM_BROWSER_TOOLS_PUBLIC_KEY,
            icons: baseManifest.icons,
            action: baseManifest.action,
            commands: baseManifest.commands,
            permissions: baseManifest.permissions,
            optional_host_permissions: baseManifest.optional_host_permissions,
            background: { service_worker: "background.js" },
          };
    await NodeFSP.writeFile(
      NodePath.join(stagedTmp, "manifest.json"),
      `${JSON.stringify(manifest, null, 2)}\n`,
      { mode: 0o600 },
    );

    await NodeFSP.mkdir(NodePath.dirname(outDir), {
      recursive: true,
      mode: 0o700,
    });
    await NodeFSP.rm(outDir, { recursive: true, force: true });
    await NodeFSP.rename(stagedTmp, outDir);
    renamed = true;

    for (const file of [
      "manifest.json",
      "enabled-mods.js",
      ...files,
      ...BROWSER_TOOLS_ICON_FILES,
    ]) {
      await assertRequiredRegularFile(
        NodePath.join(outDir, file),
        `Staged browser extension is missing required file: ${file}.`,
      );
    }
    await validateLocalWebExtensionDir(outDir);
  } catch (error) {
    // coercion-ok: Preserve the original staging error while removing partial output.
    await NodeFSP.rm(stagedTmp, { recursive: true, force: true }).catch(
      () => undefined,
    );
    if (renamed) {
      // coercion-ok: Preserve the verification error while removing incomplete staged output.
      await NodeFSP.rm(outDir, { recursive: true, force: true }).catch(
        () => undefined,
      );
    }
    throw error;
  }
}

async function syncZenUserContentCss(
  profileDir: string,
  enabled: boolean,
): Promise<void> {
  const chromeDir = NodePath.join(profileDir, "zen-profile", "chrome");
  const cssPath = NodePath.join(chromeDir, "userContent.css");
  const existing = await NodeFSP.readFile(cssPath, "utf8").catch((error) => {
    if ((error as NodeJS.ErrnoException | null)?.code === "ENOENT")
      return undefined;
    throw error;
  });
  const stripManaged = (raw: string): string => {
    const start = raw.indexOf(ZEN_SITE_STYLES_BEGIN);
    if (start === -1) return raw;
    const end = raw.indexOf(ZEN_SITE_STYLES_END, start);
    if (end === -1) return raw;
    const before = raw.slice(0, start).replace(/\n*$/, "");
    const after = raw
      .slice(end + ZEN_SITE_STYLES_END.length)
      .replace(/^\n*/, "");
    if (!before) return after;
    if (!after) return before;
    return `${before}\n\n${after}`;
  };

  const userRemainder =
    existing !== undefined ? stripManaged(existing).trim() : "";
  if (!enabled) {
    if (existing === undefined) return;
    if (!userRemainder && existing.includes(ZEN_SITE_STYLES_BEGIN)) {
      await NodeFSP.rm(cssPath, { force: true }).catch(() => {});
    } else if (existing.includes(ZEN_SITE_STYLES_BEGIN)) {
      await writeFileIfChanged(cssPath, `${userRemainder}\n`);
    }
    return;
  }

  const siteStylesPath = NodePath.join(
    layoutDirPath(profileDir),
    "site-styles.css",
  );
  const customRules = (
    await NodeFSP.readFile(siteStylesPath, "utf8").catch(
      (error: NodeJS.ErrnoException) => {
        if (error.code !== "ENOENT") throw error;
        return "";
      },
    )
  ).trim();
  const managedBlock = [
    ZEN_SITE_STYLES_BEGIN,
    "/* Reversible per-domain site styles managed by Agent-Native Website Redesign. */",
    customRules ||
      "/* Add @-moz-document domain(...) rules in layout/site-styles.css or via the extension. */",
    ZEN_SITE_STYLES_END,
  ].join("\n");
  const next = userRemainder
    ? `${managedBlock}\n\n${userRemainder}\n`
    : `${managedBlock}\n`;
  await writeFileIfChanged(cssPath, next);
}

async function syncZenProfile(
  profileDir: string,
  enabledMods: ReadonlySet<string>,
  state: NativeExternalStoredState,
): Promise<NativeExternalStoredState> {
  for (const modId of enabledMods) {
    if (ZEN_EXTENSION_MOD_IDS.has(modId)) {
      throw new Error(ZEN_UNAVAILABLE_EXTENSION_MOD_MESSAGE);
    }
  }
  await Promise.all([
    NodeFSP.mkdir(NodePath.join(profileDir, "zen-profile"), {
      recursive: true,
      mode: 0o700,
    }),
    ensureRealLayoutDir(profileDir, "Zen Browser"),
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
    const patch = ZEN_MOD_LAYOUTS[modId];
    if (!patch) continue;
    Object.assign(merged, patch);
  }
  const overrides = await readLayoutOverrides<ZenLayoutSettings>(
    profileDir,
    "Zen Browser",
    ZEN_LAYOUT_ALLOWLIST,
  );
  Object.assign(merged, overrides);
  const desired = expandZenLayoutToPrefs(merged as ZenLayoutSettings);
  for (const modId of enabledMods) {
    const extraPrefs = ZEN_MOD_EXTRA_PREFS[modId];
    if (!extraPrefs) continue;
    for (const [prefKey, prefVal] of Object.entries(extraPrefs)) {
      desired.set(prefKey, prefVal);
    }
  }
  await Promise.all([
    syncBrowserToolsExtension(profileDir, "firefox", new Set()),
    syncZenUserContentCss(profileDir, false),
  ]);
  return applyZenLayoutPrefs(profileDir, desired, state);
}

async function cleanupZenProfile(
  profileDir: string,
  state: NativeExternalStoredState,
): Promise<NativeExternalProfileCleanupResult> {
  try {
    await Promise.all([
      syncBrowserToolsExtension(profileDir, "firefox", new Set()),
      syncZenUserContentCss(profileDir, false),
    ]);
    const cleaned = await applyZenLayoutPrefs(profileDir, new Map(), {
      ...state,
      enabledMods: [],
    });
    return {
      state: {
        enabledMods: [],
        managedKeys: cleaned.managedKeys,
        managedFileCreated: cleaned.managedFileCreated,
      },
      errors: [],
    };
  } catch (error) {
    return {
      state: {
        enabledMods: state.enabledMods,
        managedKeys: state.managedKeys,
        managedFileCreated: state.managedFileCreated,
      },
      errors: [
        error instanceof Error
          ? error.message
          : "Could not clean up Zen Browser layout prefs.",
      ],
    };
  }
}

async function applyBraveLayoutPrefs(
  profileDir: string,
  desired: ReadonlyMap<string, unknown>,
  state: NativeExternalStoredState,
): Promise<NativeExternalStoredState> {
  const defaultProfileDir = NodePath.join(profileDir, "user-data", "Default");
  const prefsPath = NodePath.join(defaultProfileDir, "Preferences");

  const prevManaged: Record<string, ManagedJsonKeyRecord> = {
    ...state.managedKeys,
  };
  const prevParents: Record<string, ManagedJsonParentRecord> = {
    ...state.managedParents,
  };
  const hadManagedKeys = Object.keys(prevManaged).length > 0;

  if (desired.size === 0 && !hadManagedKeys) {
    return { ...state, managedKeys: undefined, managedParents: undefined };
  }

  let prefsExisted = false;
  let prefs: Record<string, unknown> = {};
  try {
    const raw = await NodeFSP.readFile(prefsPath, "utf8");
    prefsExisted = true;
    const trimmed = raw.trim();
    if (trimmed) {
      let parsed: unknown;
      try {
        parsed = JSON.parse(trimmed) as unknown;
      } catch (error) {
        throw new Error(
          "Could not update Brave Browser isolated Preferences because it contains invalid JSON.",
          { cause: error },
        );
      }
      if (!isPlainRecord(parsed)) {
        throw new Error(
          "Could not update Brave Browser isolated Preferences because its top-level value is not a JSON object.",
        );
      }
      prefs = parsed;
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException | null)?.code !== "ENOENT") {
      throw error;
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
    await NodeFSP.rm(prefsPath, { force: true }).catch(() => {});
  } else if (mutated || (!prefsExisted && desired.size > 0)) {
    await atomicWriteFile(prefsPath, `${JSON.stringify(prefs, null, 2)}\n`);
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

async function syncBraveProfile(
  profileDir: string,
  enabledMods: ReadonlySet<string>,
  state: NativeExternalStoredState,
): Promise<NativeExternalStoredState> {
  await Promise.all([
    NodeFSP.mkdir(NodePath.join(profileDir, "user-data", "Default"), {
      recursive: true,
      mode: 0o700,
    }),
    ensureRealLayoutDir(profileDir, "Brave Browser"),
    NodeFSP.mkdir(NodePath.join(profileDir, "cache"), {
      recursive: true,
      mode: 0o700,
    }),
  ]);

  const merged: Record<string, unknown> = {};
  for (const modId of enabledMods) {
    const patch = BRAVE_MOD_LAYOUTS[modId];
    if (!patch) continue;
    Object.assign(merged, patch);
  }
  const overrides = await readLayoutOverrides<BraveLayoutSettings>(
    profileDir,
    "Brave Browser",
    BRAVE_LAYOUT_ALLOWLIST,
  );
  Object.assign(merged, overrides);
  const desired = expandBraveLayoutToPrefs(merged as BraveLayoutSettings);
  await syncBrowserToolsExtension(profileDir, "chromium", enabledMods);
  return applyBraveLayoutPrefs(profileDir, desired, state);
}

async function cleanupBraveProfile(
  profileDir: string,
  state: NativeExternalStoredState,
): Promise<NativeExternalProfileCleanupResult> {
  try {
    await syncBrowserToolsExtension(profileDir, "chromium", new Set());
    const cleaned = await applyBraveLayoutPrefs(profileDir, new Map(), {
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
          : "Could not clean up Brave Browser layout prefs.",
      ],
    };
  }
}

export const NATIVE_BROWSER_MANIFESTS: Readonly<
  Record<NativeBrowserAppId, NativeExternalManifest>
> = {
  zen: {
    id: "zen",
    name: "Zen Browser",
    version: "1.26b",
    minCompatibleVersion: "1.26b",
    sha256: "dabc7ceb98ad232485b9924512d90db8d83612dcdbbcc3395ae5431dda50b98f",
    bytes: 243_280_321,
    maxDownloadBytes: 350 * 1024 * 1024,
    urls: [
      "https://github.com/zen-browser/desktop/releases/download/1.26b/zen.macos-universal.dmg",
    ],
    bundleName: "Zen.app",
    executableName: "zen",
    bundleId: "app.zen-browser.zen",
    teamId: "9V5K9TP787",
    license: "MPL-2.0",
    sourceUrl: "https://github.com/zen-browser/desktop",
    systemAppNames: ["Zen.app", "Zen Browser.app"],
    stripCopyMetadataPreserveQuarantine: true,
    verifyGatekeeper: true,
    preserveLiveManagedStateOnRollback: true,
    guardWhileRunning: true,
    editableRelativeDir: "../layout",
    editableFiles: ["layout.json"],
    validateEditableFile: (_file, content) => {
      validateZenLayoutJson(content);
    },
    editPrompt: (workspaceDir) =>
      `Zen Browser · Isolated layout preferences\n\nEdit only layout.json inside this clean sibling layout directory (${workspaceDir}). Only allowlisted layout keys are accepted: ${Object.keys(ZEN_LAYOUT_ALLOWLIST).join(", ")}. Changes are validated and applied to the isolated Zen profile at launch, and Undo restores only these layout keys. This edits layout preferences only (not full Zen source code and never modifies signed Zen.app, raw profile data, history, cookies, security settings, or default browser settings). Never hide browser security UI.`,
    mods: ZEN_MOD_SPECS,
    syncProfile: syncZenProfile,
    cleanupProfile: cleanupZenProfile,
    buildLaunch: (profileDir, baseEnv) => ({
      args: [
        "--new-instance",
        "--no-remote",
        "--profile",
        NodePath.join(profileDir, "zen-profile"),
      ],
      env: {
        ...baseEnv,
        MOZ_NO_REMOTE: "1",
        MOZ_LEGACY_PROFILES: "1",
        XDG_CONFIG_HOME: NodePath.join(profileDir, "xdg"),
        XDG_DATA_HOME: NodePath.join(profileDir, "data"),
        XDG_STATE_HOME: NodePath.join(profileDir, "state"),
        XDG_CACHE_HOME: NodePath.join(profileDir, "cache"),
      },
    }),
  },
  brave: {
    id: "brave",
    name: "Brave Browser",
    version: "1.101.66",
    minCompatibleVersion: "1.101.66",
    normalizeVersion: normalizeBraveVersion,
    sha256: "05d11a7e9f9aca8e2dc788901dc2cc3ea9b9c9fa891ca3cfc394378f6527e762",
    bytes: 258_486_715,
    maxDownloadBytes: 380 * 1024 * 1024,
    urls: [
      "https://github.com/brave/brave-browser/releases/download/v1.101.66/Brave-Browser-arm64.dmg",
    ],
    bundleName: "Brave Browser.app",
    executableName: "Brave Browser",
    bundleId: "com.brave.Browser",
    teamId: "KL8N8XSYF4",
    license: "MPL-2.0",
    sourceUrl: "https://github.com/brave/brave-browser",
    systemAppNames: ["Brave Browser.app"],
    stripCopyMetadataPreserveQuarantine: true,
    verifyGatekeeper: true,
    preserveLiveManagedStateOnRollback: true,
    guardWhileRunning: true,
    editableRelativeDir: "../layout",
    editableFiles: ["layout.json"],
    validateEditableFile: (_file, content) => {
      validateBraveLayoutJson(content);
    },
    editPrompt: (workspaceDir) =>
      `Brave Browser · Isolated layout preferences\n\nEdit only layout.json inside this clean sibling layout directory (${workspaceDir}). Only allowlisted layout keys are accepted: ${Object.keys(BRAVE_LAYOUT_ALLOWLIST).join(", ")}. Changes are validated and applied to the isolated Brave profile at launch, and Undo restores only these layout keys. This edits layout preferences only (not full Brave source code and never modifies signed Brave Browser.app, raw Default profile data, history, cookies, security settings, or default browser settings). Never hide Brave Shields or browser security UI.`,
    mods: BRAVE_MOD_SPECS,
    syncProfile: syncBraveProfile,
    cleanupProfile: cleanupBraveProfile,
    buildLaunch: (profileDir, baseEnv, options, enabledMods) => {
      const args = [
        `--user-data-dir=${NodePath.join(profileDir, "user-data")}`,
        `--disk-cache-dir=${NodePath.join(profileDir, "cache")}`,
        "--no-first-run",
        "--no-default-browser-check",
      ];
      const extensionDirs: string[] = [];
      const anyBraveToolEnabled =
        enabledMods &&
        [...enabledMods].some((id) => BRAVE_EXTENSION_MOD_IDS.has(id));
      const staged = browserToolsStagedDir(profileDir);
      if (
        anyBraveToolEnabled &&
        NodeFS.existsSync(NodePath.join(staged, "manifest.json"))
      ) {
        extensionDirs.push(staged);
      }
      if (
        options?.localExtensionDirs &&
        options.localExtensionDirs.length > 0
      ) {
        for (const dir of options.localExtensionDirs) {
          if (!extensionDirs.includes(dir)) extensionDirs.push(dir);
        }
      }
      if (extensionDirs.length > 0) {
        args.push(`--load-extension=${extensionDirs.join(",")}`);
      }
      return {
        args,
        env: { ...baseEnv },
      };
    },
  },
};
