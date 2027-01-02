import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  createReadStream,
  readFileSync,
  readdirSync,
  realpathSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { join, sep } from "node:path";

const [mode, input, image] = process.argv.slice(2);
const { name, upstream } = JSON.parse(
  readFileSync(new URL("../source.json", import.meta.url), "utf8"),
);
const unsigned = upstream.macosArm64.binarySha256;
assert.match(unsigned, /^[a-f0-9]{64}$/);
const version = upstream.tag.slice(1);
assert.match(version, /^\d+\.\d+\.\d+$/);
const app = realpathSync(input);
const contents = join(app, "Contents");
const assets = join(contents, "Resources/app");
const engine = join(assets, "blood-browser");
const info = (file: string, key: string) =>
  execFileSync("plutil", ["-extract", key, "raw", "-o", "-", file], {
    encoding: "utf8",
  }).trim();
const plist = join(contents, "Info.plist");
const bundleId = info(plist, "CFBundleIdentifier");
const minOS = info(plist, "LSMinimumSystemVersion");
const electron = info(
  join(
    contents,
    "Frameworks/Electron Framework.framework/Resources/Info.plist",
  ),
  "CFBundleVersion",
);

async function hash(file: string) {
  const digest = createHash("sha256");
  for await (const data of createReadStream(file)) digest.update(data);
  return digest.digest("hex");
}

// Verify the reviewed build before import of the signing identity, then recheck
// the app copied from the final disk image before publishing its digest.
assert.equal(bundleId, "com.builder.blood-browser-local");
assert.equal(info(plist, "CFBundleExecutable"), name);
assert.equal(info(plist, "CFBundleShortVersionString"), version);
assert.match(minOS, /^15\.0(?:\.0)?$/);
assert.equal(electron, "45.8.3");
for (const path of readdirSync(app, { recursive: true, withFileTypes: true })) {
  if (path.isSymbolicLink()) {
    const target = realpathSync(join(path.parentPath, path.name));
    assert.ok(target.startsWith(app + sep), "External bundle link");
  }
}
for (const executable of [join(contents, "MacOS", name), engine]) {
  assert.equal(realpathSync(executable), executable);
  assert.equal(
    execFileSync("lipo", ["-archs", executable], { encoding: "utf8" }).trim(),
    "arm64",
  );
}
const { main, online, profile, variant } = JSON.parse(
  readFileSync(join(assets, "package.json"), "utf8"),
);
assert.equal(online, false);
assert.equal(profile, "testing");
assert.equal(variant, "default");
assert.match(main, /^(?:\.\/)?[a-zA-Z0-9._-]+\.(?:c|m)?js$/);
const entry = join(assets, main);
assert.equal(realpathSync(entry), entry);
const code = readFileSync(entry, "utf8");
assert.doesNotMatch(
  code,
  /--remote-debugging-pipe|Fetch\.fulfillRequest|web-load/,
);
assert.ok(!readdirSync(assets).includes("live.sb"));
const digest = await hash(engine);
if (mode === "check") {
  assert.equal(digest, unsigned, "Unexpected upstream binary");
  assert.equal(
    code.split(unsigned).length,
    2,
    "Expected one embedded upstream pin",
  );
} else if (mode === "pin") {
  // Signing changes the Mach-O. Keep exactly one hard-coded runtime digest.
  assert.notEqual(digest, unsigned);
  assert.equal(code.split(unsigned).length, 2);
  writeFileSync(entry, code.replace(unsigned, digest));
} else {
  assert.equal(mode, "manifest");
  assert.notEqual(digest, unsigned);
  assert.ok(!code.includes(unsigned));
  assert.equal(code.split(digest).length, 2, "Installed engine pin mismatch");
  const {
    GITHUB_RUN_NUMBER: build,
    GITHUB_SHA: sourceCommit,
    GITHUB_REPOSITORY: repo,
  } = process.env;
  assert.match(build ?? "", /^[1-9]\d*$/);
  assert.match(sourceCommit ?? "", /^[a-f0-9]{40}$/);
  assert.equal(repo, "BuilderIO/agent-native");
  assert.equal(info(plist, "CFBundleVersion"), build);
  const suffix = `${version}-test.${build}`;
  const tag = `blood-browser-local-v${suffix}`;
  const stem = `Blood-Browser-Local-${suffix}-arm64`;
  const fileName = stem + ".dmg";
  assert.ok(image.endsWith("/" + fileName));
  const url =
    process.argv[5] === "true"
      ? `https://github.com/${repo}/releases/download/${tag}/${fileName}`
      : null;
  const manifest = {
    schemaVersion: 1,
    name,
    version,
    build: Number(build),
    sourceCommit,
    channel: "testing",
    tag,
    macosDmg: {
      fileName,
      url,
      sha256: await hash(image),
      bytes: statSync(image).size,
      bundleName: name + ".app",
      bundleId,
      shortVersion: version,
      bundleVersion: build,
      executableName: name,
      teamId: "W3PMF2T3MW",
      arch: "arm64",
      minimumSystemVersion: minOS,
    },
    engine: {
      tag: upstream.tag,
      commit: upstream.commit,
      upstreamSha256: unsigned,
      signedSha256: digest,
    },
    electronVersion: electron,
  };
  writeFileSync(
    image.slice(0, -4) + ".json",
    JSON.stringify(manifest, null, 2) + "\n",
    { flag: "wx" },
  );
}
