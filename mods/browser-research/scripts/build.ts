import * as NodeCrypto from "node:crypto";
import * as NodeFS from "node:fs";
import * as NodeModule from "node:module";
import * as NodePath from "node:path";

import {
  CHROMIUM_EXTENSION_ID,
  CHROMIUM_EXTENSION_PUBLIC_KEY,
  EXTENSION_VERSION,
  FIREFOX_EXTENSION_ID,
  NATIVE_HOST_NAME,
  chromiumIdFromSha256Bytes,
} from "../src/shared/identity.ts";
import type { TargetBrowser } from "../src/shared/types.ts";
import { generateDeterministicIconPng } from "./png-icons.ts";

export interface BuildResult {
  readonly chromiumId: string;
  readonly firefoxId: string;
  readonly nativeHostName: string;
  readonly files: Readonly<Record<string, string>>;
  readonly totalBytes: number;
}

const ROOT_DIR = NodePath.resolve(import.meta.dirname, "..");
const SRC_DIR = NodePath.join(ROOT_DIR, "src");
const DEFAULT_DIST_DIR = NodePath.join(ROOT_DIR, "dist");
const ICON_SIZES = [16, 32, 48, 128] as const;

export function deriveChromiumExtensionIdFromBase64Key(
  publicKeyBase64: string,
): string {
  const der = Buffer.from(publicKeyBase64.trim(), "base64");
  const digest = NodeCrypto.createHash("sha256").update(der).digest();
  return chromiumIdFromSha256Bytes(digest);
}

function collectFiles(dir: string, baseDir = dir): string[] {
  const entries = NodeFS.readdirSync(dir, { withFileTypes: true }).sort(
    (a, b) => a.name.localeCompare(b.name),
  );
  const results: string[] = [];
  for (const entry of entries) {
    const full = NodePath.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(full, baseDir));
    } else if (entry.isFile()) {
      results.push(
        NodePath.relative(baseDir, full).split(NodePath.sep).join("/"),
      );
    }
  }
  return results;
}

function transpileTsToJs(source: string): string {
  const stripped = NodeModule.stripTypeScriptTypes(source, { mode: "strip" });
  // Rewrite relative `.ts` ESM specifiers to `.js` for browser execution.
  return stripped.replace(
    /(\b(?:from|import)\s*["'])(\.\.?\/[^"']+?)\.ts(["'])/g,
    "$1$2.js$3",
  );
}

export function createManifest(
  target: TargetBrowser,
  chromiumPublicKey: string,
): Record<string, unknown> {
  const icons = {
    "16": "icons/icon-16.png",
    "32": "icons/icon-32.png",
    "48": "icons/icon-48.png",
    "128": "icons/icon-128.png",
  };
  const actionIcons = {
    "16": "icons/icon-16.png",
    "32": "icons/icon-32.png",
  };

  const base = {
    manifest_version: 3,
    name: "Browser Research",
    short_name: "Research",
    version: EXTENSION_VERSION,
    description:
      "Explicit-only page annotations, research workspaces, Ask @Claude handoff, and opt-in tab grouping.",
    icons,
    action: {
      default_title: "Browser Research",
      default_popup: "ui/popup.html",
      default_icon: actionIcons,
    },
    optional_permissions: ["tabs", "tabGroups", "nativeMessaging"],
    content_security_policy: {
      extension_pages: "script-src 'self'; object-src 'none'",
    },
  };

  if (target === "chromium") {
    return {
      ...base,
      key: chromiumPublicKey,
      minimum_chrome_version: "116",
      permissions: [
        "activeTab",
        "scripting",
        "storage",
        "contextMenus",
        "sidePanel",
      ],
      side_panel: {
        default_path: "ui/panel.html",
      },
      background: {
        service_worker: "background.js",
        type: "module",
      },
      commands: {
        _execute_action: {
          suggested_key: { default: "Alt+Shift+R" },
          description: "Open Browser Research",
        },
      },
    };
  }

  return {
    ...base,
    browser_specific_settings: {
      gecko: {
        id: FIREFOX_EXTENSION_ID,
        strict_min_version: "139.0",
      },
    },
    permissions: ["activeTab", "scripting", "storage", "contextMenus"],
    sidebar_action: {
      default_title: "Browser Research",
      default_panel: "ui/panel.html",
      default_icon: actionIcons,
      open_at_install: false,
    },
    background: {
      scripts: ["background.js"],
      type: "module",
    },
    commands: {
      _execute_sidebar_action: {
        suggested_key: { default: "Alt+Shift+R" },
        description: "Toggle Browser Research sidebar",
      },
    },
  };
}

export function buildExtensions(options?: {
  readonly outDir?: string;
  readonly chromiumPublicKey?: string;
}): BuildResult {
  const outDir = NodePath.resolve(options?.outDir ?? DEFAULT_DIST_DIR);
  const chromiumPublicKey = (
    options?.chromiumPublicKey ??
    process.env.BROWSER_RESEARCH_CHROMIUM_KEY ??
    CHROMIUM_EXTENSION_PUBLIC_KEY
  ).trim();

  const chromiumId = deriveChromiumExtensionIdFromBase64Key(chromiumPublicKey);
  if (
    chromiumPublicKey === CHROMIUM_EXTENSION_PUBLIC_KEY &&
    chromiumId !== CHROMIUM_EXTENSION_ID
  ) {
    throw new Error(
      `Chromium ID mismatch: derived ${chromiumId}, expected ${CHROMIUM_EXTENSION_ID}`,
    );
  }

  NodeFS.rmSync(outDir, { recursive: true, force: true });
  NodeFS.mkdirSync(outDir, { recursive: true });

  const srcFiles = collectFiles(SRC_DIR);
  const compiledEntries: { readonly relOut: string; readonly bytes: Buffer }[] =
    [];

  for (const rel of srcFiles) {
    const abs = NodePath.join(SRC_DIR, rel);
    if (rel.endsWith(".ts")) {
      const source = NodeFS.readFileSync(abs, "utf8");
      const js = transpileTsToJs(source);
      compiledEntries.push({
        relOut: rel.slice(0, -3) + ".js",
        bytes: Buffer.from(js, "utf8"),
      });
    } else if (rel.endsWith(".html") || rel.endsWith(".css")) {
      compiledEntries.push({
        relOut: rel,
        bytes: NodeFS.readFileSync(abs),
      });
    }
  }

  const iconEntries = ICON_SIZES.map((size) => ({
    relOut: `icons/icon-${size}.png`,
    bytes: generateDeterministicIconPng(size),
  }));

  const targets: readonly TargetBrowser[] = ["chromium", "firefox"];
  const fileHashes: Record<string, string> = {};
  let totalBytes = 0;

  for (const target of targets) {
    const targetDir = NodePath.join(outDir, target);
    NodeFS.mkdirSync(targetDir, { recursive: true });

    const manifestJson =
      JSON.stringify(createManifest(target, chromiumPublicKey), null, 2) + "\n";
    const manifestBytes = Buffer.from(manifestJson, "utf8");

    const allTargetEntries = [
      { relOut: "manifest.json", bytes: manifestBytes },
      ...compiledEntries,
      ...iconEntries,
    ].sort((a, b) => a.relOut.localeCompare(b.relOut));

    for (const entry of allTargetEntries) {
      const dest = NodePath.join(targetDir, entry.relOut);
      NodeFS.mkdirSync(NodePath.dirname(dest), { recursive: true });
      NodeFS.writeFileSync(dest, entry.bytes);
      const manifestKey = `${target}/${entry.relOut}`;
      fileHashes[manifestKey] = NodeCrypto.createHash("sha256")
        .update(entry.bytes)
        .digest("hex");
      totalBytes += entry.bytes.length;
    }
  }

  const buildManifest = {
    version: EXTENSION_VERSION,
    nativeHostName: NATIVE_HOST_NAME,
    chromiumId,
    chromiumAllowedOrigin: `chrome-extension://${chromiumId}/`,
    firefoxId: FIREFOX_EXTENSION_ID,
    totalBytes,
    files: fileHashes,
  };
  const buildManifestPath = NodePath.join(outDir, "build-manifest.json");
  const buildManifestBytes = Buffer.from(
    JSON.stringify(buildManifest, null, 2) + "\n",
    "utf8",
  );
  NodeFS.writeFileSync(buildManifestPath, buildManifestBytes);
  totalBytes += buildManifestBytes.length;

  return {
    chromiumId,
    firefoxId: FIREFOX_EXTENSION_ID,
    nativeHostName: NATIVE_HOST_NAME,
    files: fileHashes,
    totalBytes,
  };
}

const isMain =
  process.argv[1] &&
  NodePath.resolve(process.argv[1]) === NodePath.resolve(import.meta.filename);

if (isMain) {
  const result = buildExtensions();
  console.log(
    JSON.stringify(
      {
        status: "ok",
        chromiumId: result.chromiumId,
        firefoxId: result.firefoxId,
        nativeHostName: result.nativeHostName,
        fileCount: Object.keys(result.files).length,
        totalBytes: result.totalBytes,
      },
      null,
      2,
    ),
  );
}
