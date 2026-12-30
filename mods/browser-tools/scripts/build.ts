#!/usr/bin/env node
import * as NodeCrypto from "node:crypto";
import * as NodeFSP from "node:fs/promises";
import * as NodePath from "node:path";
import * as NodeURL from "node:url";
import * as NodeZlib from "node:zlib";

// Deterministic zero-dependency builder for the shared Zen (Firefox MV3) and Brave (Chromium MV3) browser-tools extension.
import { required } from "./required.ts";

const __dirname = NodePath.dirname(NodeURL.fileURLToPath(import.meta.url));
export const BROWSER_TOOLS_ROOT = NodePath.resolve(__dirname, "..");

// Deterministic RSA-2048 SPKI DER public key for unpacked Brave/Chromium builds (no private key in repo).
// Generates stable extension ID across machines and isolated profile directories.
export const CHROMIUM_BROWSER_TOOLS_PUBLIC_KEY =
  "MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA0P6CZlj5dU/QZpvkwgrb" +
  "AqVU6qmHmkXcSFtO+0B5viB6YppkexM5kvKXl7AGa66QKNFVdAIS+xNNEbesxP7d" +
  "/5ou5+2zMfDCXhbzwHZEKyV2+nIrrYqDdYTkILABJI7OOI1C3EnM1vEYt90WBrKB" +
  "u2k+RJGyAsKXQ5nTVfX5Q8YRuhdHBiyoaqG16XIXOLLJvU9Iz0MMp52NdheHesps" +
  "LMsE1KWVvjh9jFR3ngLewQYYB9LVJ+wOL/EVURUVfvxeSWZhra4AijZCVPAI/2T0" +
  "FENGPTZTTlEv2mqEIkFh7tfbGrjls/oogmvhG7grs1WorzdJlTxenzTWW5VTMkMrbwIDAQAB";

export const ZEN_EXTENSION_ID = "zen-tools@agent-native.com";

export function deriveChromiumExtensionId(publicKeyBase64: string): string {
  const der = Buffer.from(publicKeyBase64, "base64");
  const digest = NodeCrypto.createHash("sha256").update(der).digest();
  const alphabet = "abcdefghijklmnop";
  let id = "";
  for (let i = 0; i < 16; i++) {
    const byte = required(digest[i]);
    id += required(alphabet[(byte >> 4) & 0x0f]);
    id += required(alphabet[byte & 0x0f]);
  }
  return id;
}

export const CHROMIUM_BROWSER_TOOLS_ID = deriveChromiumExtensionId(
  CHROMIUM_BROWSER_TOOLS_PUBLIC_KEY,
);

// Minimal deterministic RGBA PNG encoder using Node's built-in zlib.
function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Uint8Array): Buffer {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, 4, "ascii");
  const body = Buffer.concat([head.subarray(4), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([head, data, crc]);
}

export function renderExtensionIconPng(size: number): Buffer {
  const stride = size * 4 + 1;
  const raw = Buffer.alloc(stride * size);
  const cx = (size - 1) / 2;
  const cy = (size - 1) / 2;
  const radius = size * 0.44;
  const corner = size * 0.24;

  for (let y = 0; y < size; y++) {
    raw[y * stride] = 0;
    for (let x = 0; x < size; x++) {
      const idx = y * stride + 1 + x * 4;
      const dx = Math.abs(x - cx) - (radius - corner);
      const dy = Math.abs(y - cy) - (radius - corner);
      const dist =
        Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) +
        Math.min(Math.max(dx, dy), 0) -
        corner;
      const alpha = Math.max(0, Math.min(1, 0.5 - dist));
      if (alpha <= 0) continue;

      const t = (x + y) / (size * 2);
      // Warm coral-to-indigo gradient matching Zen + Agent-Native craft
      let r = Math.round(54 + (99 - 54) * t);
      let g = Math.round(83 + (102 - 83) * t);
      let b = Math.round(186 + (241 - 186) * t);

      // Draw crisp centered command ring + spark mark
      const nx = (x - cx) / radius;
      const ny = (y - cy) / radius;
      const dRing = Math.abs(Math.hypot(nx, ny) - 0.44);
      const dDot = Math.hypot(nx, ny);
      if (dRing < 0.12 || dDot < 0.18) {
        r = 255;
        g = 255;
        b = 255;
      }

      raw[idx] = r;
      raw[idx + 1] = g;
      raw[idx + 2] = b;
      raw[idx + 3] = Math.round(alpha * 255);
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = NodeZlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", compressed),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

const SHARED_FILES = [
  "background.js",
  "init.js",
  "popup.html",
  "popup.css",
  "popup.js",
  "ask.js",
  "redesign.js",
  "redesign-content.js",
] as const;

const ZEN_ONLY_FILES = [
  "little.js",
  "organize.js",
  "tab-tools.js",
  "snooze.js",
  "link-scrolling.js",
  "lasso.js",
  "panel.html",
] as const;

export interface EnabledBrowserToolsConfig {
  readonly commandCenter?: boolean;
  readonly ask?: boolean;
  readonly redesign?: boolean;
  readonly little?: boolean;
  readonly cleanup?: boolean;
  readonly snooze?: boolean;
  readonly linkScrolling?: boolean;
  readonly history?: boolean;
  readonly splitView?: boolean;
  readonly lasso?: boolean;
  readonly handle?: boolean;
}

function withoutSnoozePermissions(permissions: string[]) {
  return permissions.filter((name) => name !== "alarms" && name !== "sessions");
}

export async function buildChromiumManifest(
  sourceManifestPath = NodePath.join(BROWSER_TOOLS_ROOT, "manifest.json"),
): Promise<Record<string, unknown>> {
  const base = JSON.parse(
    await NodeFSP.readFile(sourceManifestPath, "utf8"),
  ) as Record<string, unknown>;
  const next: Record<string, unknown> = {
    manifest_version: 3,
    name: "Agent-Native for Brave",
    version: base.version ?? "1.0.0",
    description:
      "Search tabs, compare selected pages, and send chosen context to Agent-Native.",
    key: CHROMIUM_BROWSER_TOOLS_PUBLIC_KEY,
    icons: base.icons,
    action: base.action,
    commands: base.commands,
    permissions: withoutSnoozePermissions(base.permissions as string[]),
    optional_host_permissions: base.optional_host_permissions,
    background: {
      service_worker: "background.js",
    },
  };
  return next;
}

export async function stageBrowserToolsExtension(options: {
  readonly target: "firefox" | "chromium";
  readonly outDir: string;
  readonly enabledConfig?: EnabledBrowserToolsConfig | null;
}): Promise<{ readonly outDir: string; readonly manifestPath: string }> {
  const { target, outDir, enabledConfig = null } = options;
  await NodeFSP.rm(outDir, { recursive: true, force: true });
  await NodeFSP.mkdir(NodePath.join(outDir, "icons"), {
    recursive: true,
    mode: 0o700,
  });

  for (const size of [32, 48, 128] as const) {
    await NodeFSP.writeFile(
      NodePath.join(outDir, "icons", `icon-${size}.png`),
      renderExtensionIconPng(size),
    );
  }

  const files =
    target === "firefox"
      ? [...SHARED_FILES, ...ZEN_ONLY_FILES]
      : [...SHARED_FILES];
  for (const file of files) {
    const src = NodePath.join(BROWSER_TOOLS_ROOT, file);
    if (target === "chromium" && file === "popup.html") {
      const html = (await NodeFSP.readFile(src, "utf8")).replace(
        /\s*<script src="(little|organize|tab-tools|lasso|handle)\.js"><\/script>\n?/g,
        "\n",
      );
      await NodeFSP.writeFile(NodePath.join(outDir, file), html, "utf8");
    } else {
      await NodeFSP.copyFile(src, NodePath.join(outDir, file));
    }
  }

  // Copy optional panel.html if present for Firefox sidebar fallback.
  if (target === "firefox") {
    const panelSrc = NodePath.join(BROWSER_TOOLS_ROOT, "panel.html");
    const hasPanel = await NodeFSP.stat(panelSrc).then(
      (s) => s.isFile(),
      () => false,
    );
    if (hasPanel) {
      await NodeFSP.copyFile(panelSrc, NodePath.join(outDir, "panel.html"));
    }
  }

  const enabledJs = `globalThis.browserToolsEnabled = ${JSON.stringify(enabledConfig)};\n`;
  await NodeFSP.writeFile(
    NodePath.join(outDir, "enabled-mods.js"),
    enabledJs,
    "utf8",
  );

  const manifestPath = NodePath.join(outDir, "manifest.json");
  if (target === "firefox") {
    const source = NodePath.join(BROWSER_TOOLS_ROOT, "manifest.json");
    if (enabledConfig?.snooze === false) {
      const manifest = JSON.parse(await NodeFSP.readFile(source, "utf8"));
      manifest.permissions = withoutSnoozePermissions(manifest.permissions);
      await NodeFSP.writeFile(
        manifestPath,
        JSON.stringify(manifest, null, 2) + "\n",
      );
    } else {
      await NodeFSP.copyFile(source, manifestPath);
    }
  } else {
    const chromiumManifest = await buildChromiumManifest();
    await NodeFSP.writeFile(
      manifestPath,
      `${JSON.stringify(chromiumManifest, null, 2)}\n`,
      "utf8",
    );
  }

  return { outDir, manifestPath };
}

if (
  process.argv[1] &&
  NodePath.resolve(process.argv[1]) === NodeURL.fileURLToPath(import.meta.url)
) {
  const distDir = NodePath.join(BROWSER_TOOLS_ROOT, "dist");
  await stageBrowserToolsExtension({
    target: "firefox",
    outDir: NodePath.join(distDir, "firefox"),
  });
  await stageBrowserToolsExtension({
    target: "chromium",
    outDir: NodePath.join(distDir, "chromium"),
  });
  console.log(
    JSON.stringify(
      {
        ok: true,
        firefoxId: ZEN_EXTENSION_ID,
        chromiumId: CHROMIUM_BROWSER_TOOLS_ID,
        distDir,
      },
      null,
      2,
    ),
  );
}
