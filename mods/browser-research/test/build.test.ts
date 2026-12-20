import * as NodeAssert from "node:assert/strict";
import * as NodeChildProcess from "node:child_process";
import * as NodeFS from "node:fs";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";
import * as NodeTest from "node:test";

import {
  buildExtensions,
  deriveChromiumExtensionIdFromBase64Key,
} from "../scripts/build.ts";
import {
  CHROMIUM_EXTENSION_ID,
  CHROMIUM_EXTENSION_PUBLIC_KEY,
  FIREFOX_EXTENSION_ID,
  NATIVE_HOST_NAME,
} from "../src/shared/identity.ts";
import { required } from "../src/shared/required.ts";

const MOD_ROOT = NodePath.resolve(import.meta.dirname, "..");
const FORBIDDEN_PERMISSIONS = [
  "<all_urls>",
  "http://*/*",
  "https://*/*",
  "history",
  "cookies",
  "downloads",
  "webRequest",
  "webRequestBlocking",
  "identity",
  "bookmarks",
  "browsingData",
  "clipboardRead",
  "debugger",
];

function walkFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of NodeFS.readdirSync(dir, { withFileTypes: true })) {
    const full = NodePath.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full));
    else if (entry.isFile()) out.push(full);
  }
  return out;
}

void NodeTest.describe(
  "reproducible build, MV3 manifests, and static privacy audit",
  () => {
    void NodeTest.it(
      "produces bit-for-bit identical builds across consecutive runs",
      () => {
        const tmpA = NodeFS.mkdtempSync(
          NodePath.join(NodeOS.tmpdir(), "br-build-a-"),
        );
        const tmpB = NodeFS.mkdtempSync(
          NodePath.join(NodeOS.tmpdir(), "br-build-b-"),
        );
        try {
          const resA = buildExtensions({ outDir: tmpA });
          const resB = buildExtensions({ outDir: tmpB });

          NodeAssert.deepEqual(resA, resB);
          const manifestA = NodeFS.readFileSync(
            NodePath.join(tmpA, "build-manifest.json"),
            "utf8",
          );
          const manifestB = NodeFS.readFileSync(
            NodePath.join(tmpB, "build-manifest.json"),
            "utf8",
          );
          NodeAssert.equal(manifestA, manifestB);

          NodeAssert.ok(
            resA.totalBytes < 512 * 1024,
            `Expected totalBytes < 512KB, got ${resA.totalBytes}`,
          );
        } finally {
          NodeFS.rmSync(tmpA, { recursive: true, force: true });
          NodeFS.rmSync(tmpB, { recursive: true, force: true });
        }
      },
    );

    void NodeTest.it(
      "emits minimal MV3 manifests with correct browser IDs and optional-only nativeMessaging",
      () => {
        const tmp = NodeFS.mkdtempSync(
          NodePath.join(NodeOS.tmpdir(), "br-manifest-"),
        );
        try {
          const res = buildExtensions({ outDir: tmp });
          NodeAssert.equal(res.firefoxId, FIREFOX_EXTENSION_ID);
          NodeAssert.equal(res.chromiumId, CHROMIUM_EXTENSION_ID);
          NodeAssert.equal(res.nativeHostName, NATIVE_HOST_NAME);
          NodeAssert.equal(
            deriveChromiumExtensionIdFromBase64Key(
              CHROMIUM_EXTENSION_PUBLIC_KEY,
            ),
            CHROMIUM_EXTENSION_ID,
          );

          for (const target of ["chromium", "firefox"] as const) {
            const manifest = JSON.parse(
              NodeFS.readFileSync(
                NodePath.join(tmp, target, "manifest.json"),
                "utf8",
              ),
            ) as Record<string, unknown>;

            NodeAssert.equal(manifest.manifest_version, 3);
            NodeAssert.equal("host_permissions" in manifest, false);
            NodeAssert.equal("content_scripts" in manifest, false);
            NodeAssert.equal("externally_connectable" in manifest, false);

            const perms = manifest.permissions as string[];
            const optPerms = manifest.optional_permissions as string[];
            NodeAssert.ok(perms.includes("activeTab"));
            NodeAssert.ok(!perms.includes("nativeMessaging"));
            NodeAssert.ok(!perms.includes("tabs"));
            NodeAssert.ok(!perms.includes("tabGroups"));

            NodeAssert.ok(optPerms.includes("nativeMessaging"));
            NodeAssert.ok(optPerms.includes("tabs"));
            NodeAssert.ok(optPerms.includes("tabGroups"));

            for (const forbidden of FORBIDDEN_PERMISSIONS) {
              NodeAssert.ok(
                !perms.includes(forbidden),
                `${target} permissions must not include ${forbidden}`,
              );
              NodeAssert.ok(
                !optPerms.includes(forbidden),
                `${target} optional_permissions must not include ${forbidden}`,
              );
            }

            if (target === "chromium") {
              NodeAssert.equal(manifest.key, CHROMIUM_EXTENSION_PUBLIC_KEY);
              NodeAssert.ok(perms.includes("sidePanel"));
              NodeAssert.deepEqual(manifest.side_panel, {
                default_path: "ui/panel.html",
              });
              NodeAssert.deepEqual(manifest.background, {
                service_worker: "background.js",
                type: "module",
              });
            } else {
              const bss = manifest.browser_specific_settings as {
                gecko: { id: string; strict_min_version: string };
              };
              NodeAssert.equal(bss.gecko.id, "research@agent-native.com");
              NodeAssert.ok(!perms.includes("sidePanel"));
              NodeAssert.deepEqual(manifest.background, {
                scripts: ["background.js"],
                type: "module",
              });
            }

            for (const size of [16, 32, 48, 128]) {
              const png = NodeFS.readFileSync(
                NodePath.join(tmp, target, `icons/icon-${size}.png`),
              );
              NodeAssert.equal(
                png.subarray(0, 8).toString("hex"),
                "89504e470d0a1a0a",
              );
            }

            const jsFiles = walkFiles(NodePath.join(tmp, target)).filter((f) =>
              f.endsWith(".js"),
            );
            NodeAssert.ok(jsFiles.length >= 6);
            for (const jsFile of jsFiles) {
              NodeChildProcess.execFileSync(
                process.execPath,
                ["--check", jsFile],
                { stdio: "pipe" },
              );
              const text = NodeFS.readFileSync(jsFile, "utf8");
              for (const match of text.matchAll(
                /\b(?:from|import)\s*["'](\.\.?\/[^"']+)["']/g,
              )) {
                const resolved = NodePath.resolve(
                  NodePath.dirname(jsFile),
                  required(match[1]),
                );
                NodeAssert.ok(
                  NodeFS.existsSync(resolved),
                  `Missing relative import ${match[1]} referenced by ${jsFile}`,
                );
              }
            }
          }
        } finally {
          NodeFS.rmSync(tmp, { recursive: true, force: true });
        }
      },
    );

    void NodeTest.it(
      "passes static privacy audit: zero network sends, passive listeners, or unsafe DOM sinks in src/",
      () => {
        const srcFiles = walkFiles(NodePath.join(MOD_ROOT, "src")).filter((f) =>
          f.endsWith(".ts"),
        );
        const forbiddenPatterns: { label: string; regex: RegExp }[] = [
          { label: "fetch()", regex: /\bfetch\s*\(/ },
          { label: "XMLHttpRequest", regex: /\bXMLHttpRequest\b/ },
          { label: "WebSocket", regex: /\bWebSocket\b/ },
          { label: "navigator.sendBeacon", regex: /\bsendBeacon\b/ },
          { label: "innerHTML", regex: /\.innerHTML\b/ },
          { label: "eval()", regex: /\beval\s*\(/ },
          { label: "tabs.onUpdated", regex: /tabs\.onUpdated/ },
          { label: "tabs.onActivated", regex: /tabs\.onActivated/ },
          { label: "webNavigation", regex: /\bwebNavigation\b/ },
          { label: "onMessageExternal", regex: /\bonMessageExternal\b/ },
        ];

        for (const file of srcFiles) {
          const content = NodeFS.readFileSync(file, "utf8");
          for (const check of forbiddenPatterns) {
            NodeAssert.equal(
              check.regex.test(content),
              false,
              `Forbidden pattern ${check.label} found in ${NodePath.relative(MOD_ROOT, file)}`,
            );
          }
        }
      },
    );
  },
);
