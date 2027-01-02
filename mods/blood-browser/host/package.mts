import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  constants,
  copyFileSync,
  cpSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { basename, dirname, join, resolve } from "node:path";
import { gunzipSync } from "node:zlib";

import { buildSync } from "esbuild";

const host = import.meta.dirname;
const { name, upstream } = JSON.parse(
  readFileSync(join(host, "../source.json"), "utf8"),
);
const version = upstream.tag.slice(1);
const engine = upstream.macosArm64;
const args = process.argv.slice(2);
const check = args[0] === "--verify-inputs";
if (
  !(check
    ? args.length === 2
    : args.length === 1 || (args.length === 3 && args[1] === "--offline")) ||
  (!check && args[0].startsWith("-"))
) {
  throw Error(
    "Expected <empty-output-dir> [--offline <inputs-dir>] or --verify-inputs <inputs-dir>",
  );
}
const offline = check ? args[1] : args[2];
if (offline !== undefined) assert.ok(offline, "Missing local inputs directory");
const electron = join(
  dirname(createRequire(import.meta.url).resolve("electron/package.json")),
  "dist",
);
assert.equal(readFileSync(join(electron, "version"), "utf8").trim(), "45.8.3");
const base = join(electron, "Electron.app/Contents");
assert.equal(process.platform, "darwin");
assert.equal(process.arch, "arm64");
if (!check)
  assert.deepEqual(readdirSync(args[0]), [], "Use an empty output directory");

function verify(data: Buffer, digest: string, label: string) {
  assert.equal(
    createHash("sha256").update(data).digest("hex"),
    digest,
    "Unexpected " + label + " digest",
  );
  return data;
}
async function input(url: string, digest: string) {
  const file = basename(url);
  if (offline) return verify(readFileSync(join(offline, file)), digest, file);
  const response = await fetch(url, { signal: AbortSignal.timeout(60000) });
  if (!response.ok)
    throw Error("Could not retrieve " + file + " (" + response.status + ")");
  return verify(Buffer.from(await response.arrayBuffer()), digest, file);
}
const [archive, license, notices] = await Promise.all([
  input(engine.url, engine.sha256),
  input(
    `https://raw.githubusercontent.com/context-dot-dev/blood-browser/${upstream.commit}/LICENSE`,
    "6171ba732d535fac659da8ae923e4cc5b3b6e910650ca0525f817f93b59870ad",
  ),
  input(
    new URL("NOTICES.txt", engine.url).href,
    "2ef435368d05f715096a22e47b72403b9463c4f77eb0a943deffbf5bb77ee3f6",
  ),
]);
const binary = verify(
  gunzipSync(archive, { maxOutputLength: 32 * 1024 * 1024 }),
  engine.binarySha256,
  "Blood Browser",
);
if (check) {
  console.log(
    "Blood Browser archive, engine, license and notices match the pinned inputs.",
  );
  process.exit(0);
}
const app = join(resolve(args[0]), name + ".app");
const root = join(app, "Contents");
const resources = join(root, "Resources");
const assets = join(resources, "app");
mkdirSync(join(root, "MacOS"), { recursive: true });
mkdirSync(assets, { recursive: true });
copyFileSync(join(base, "MacOS/Electron"), join(root, "MacOS", name));
copyFileSync(join(base, "PkgInfo"), join(root, "PkgInfo"));
cpSync(join(base, "Frameworks"), join(root, "Frameworks"), {
  recursive: true,
  verbatimSymlinks: true,
  mode: constants.COPYFILE_FICLONE,
});
for (const file of readdirSync(join(base, "Resources"))) {
  if (file.endsWith(".lproj"))
    cpSync(join(base, "Resources", file), join(resources, file), {
      recursive: true,
    });
}
copyFileSync(join(host, "../release/host.icns"), join(resources, "local.icns"));
copyFileSync(
  join(electron, "LICENSE"),
  join(resources, "LICENSE.electron.txt"),
);
copyFileSync(
  join(electron, "LICENSES.chromium.html"),
  join(resources, "LICENSES.chromium.html"),
);
const info = join(root, "Info.plist");
copyFileSync(join(base, "Info.plist"), info);
for (const [key, value] of Object.entries({
  CFBundleName: name,
  CFBundleDisplayName: name,
  CFBundleExecutable: name,
  CFBundleIdentifier: "com.builder.blood-browser-local",
  CFBundleShortVersionString: version,
  CFBundleVersion: version,
  CFBundleIconFile: "local.icns",
  LSMinimumSystemVersion: "15.0",
})) {
  execFileSync("/usr/bin/plutil", ["-replace", key, "-string", value, info]);
}
for (const key of [
  "ElectronAsarIntegrity",
  "NSAppTransportSecurity",
  "NSMicrophoneUsageDescription",
  "NSAudioCaptureUsageDescription",
  "NSCameraUsageDescription",
  "NSBluetoothAlwaysUsageDescription",
  "NSBluetoothPeripheralUsageDescription",
]) {
  execFileSync("/usr/bin/plutil", ["-remove", key, info]);
}

for (const key of [
  "main",
  "preload",
  "ui",
  "default",
  "chrome",
  "arc-sidebar",
]) {
  const native = key === "main" || key === "preload";
  const layout = key === "chrome" || key === "arc-sidebar";
  const source = layout ? join(host, "..", key) : host;
  buildSync({
    absWorkingDir: host,
    entryPoints: [join(source, layout ? "index.ts" : key + ".ts")],
    bundle: true,
    define: { BLOOD_OFFLINE: "true" },
    platform: native ? "node" : "browser",
    external: native ? ["electron"] : [],
    format: native ? "cjs" : "esm",
    outfile: join(assets, key + (native ? ".cjs" : ".js")),
  });
  if (layout || key === "default")
    copyFileSync(
      join(source, layout ? "style.css" : "default.css"),
      join(assets, key + ".css"),
    );
}
for (const file of ["common.css", "index.html", "policy.sb"]) {
  copyFileSync(join(host, file), join(assets, file));
}
writeFileSync(join(assets, "blood-browser"), binary, {
  flag: "wx",
  mode: 0o755,
});
writeFileSync(join(assets, "LICENSE"), license);
writeFileSync(join(assets, "NOTICES.txt"), notices);
writeFileSync(
  join(assets, "package.json"),
  JSON.stringify({
    name,
    profile: "testing",
    variant: "default",
    online: false,
    main: "main.cjs",
    version,
  }),
);
console.log(app);
