#!/usr/bin/env node
// Reproducible verification of Zen 1.26b native UI source editing, compilation and revert.
// Zero third-party dependencies: runs directly on Node 24+ alongside git and cargo.
// @effect-diagnostics nodeBuiltinImport:off -- Standalone offline verification harness.
import * as NodeAssert from "node:assert/strict";
import * as NodeChildProcess from "node:child_process";
import * as NodeCrypto from "node:crypto";
import * as NodeFS from "node:fs";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";

interface SourceSpec {
  readonly id: string;
  readonly license: {
    readonly spdx: string;
    readonly file: string;
    readonly sha256: string;
  };
  readonly upstream: {
    readonly repository: string;
    readonly tag: string;
    readonly commit: string;
    readonly tarballUrl: string;
    readonly tarballSha256: string;
    readonly engine: { readonly product: string; readonly version: string };
  };
  readonly patches: readonly {
    readonly name: string;
    readonly sha256: string;
  }[];
}

const MOD_DIR = import.meta.dirname;
const SPEC_PATH = NodePath.join(MOD_DIR, "source.json");
const SPEC = JSON.parse(NodeFS.readFileSync(SPEC_PATH, "utf8")) as SourceSpec;

function sha256File(filePath: string): string {
  return NodeCrypto.createHash("sha256")
    .update(NodeFS.readFileSync(filePath))
    .digest("hex");
}

function run(
  cmd: string,
  args: readonly string[],
  options: { readonly cwd?: string; readonly env?: NodeJS.ProcessEnv } = {},
): string {
  return NodeChildProcess.execFileSync(cmd, [...args], {
    cwd: options.cwd,
    env: options.env ?? process.env,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
}

function compileFfprefs(zenRoot: string, cargoTargetDir: string) {
  NodeFS.mkdirSync(NodePath.join(zenRoot, "engine/modules/libpref/init"), {
    recursive: true,
  });
  NodeFS.mkdirSync(NodePath.join(zenRoot, "engine/browser/app/profile"), {
    recursive: true,
  });
  run("cargo", ["run", "--quiet", "--bin", "ffprefs", "--", "../../"], {
    cwd: NodePath.join(zenRoot, "tools/ffprefs"),
    env: { ...process.env, CARGO_TARGET_DIR: cargoTargetDir },
  });
  const zenJsPath = NodePath.join(zenRoot, "engine/browser/app/profile/zen.js");
  const staticPrefsPath = NodePath.join(
    zenRoot,
    "engine/modules/libpref/init/zen-static-prefs.inc",
  );
  NodeAssert.ok(
    NodeFS.existsSync(zenJsPath),
    "ffprefs did not emit engine/browser/app/profile/zen.js",
  );
  NodeAssert.ok(
    NodeFS.existsSync(staticPrefsPath),
    "ffprefs did not emit engine/modules/libpref/init/zen-static-prefs.inc",
  );
  return { zenJsPath, staticPrefsPath };
}

async function main() {
  const args = process.argv.slice(2);
  let tarballArg: string | undefined;
  let keepWork = false;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--tarball") tarballArg = args[++i];
    else if (args[i] === "--keep") keepWork = true;
  }

  // 1. Verify checked-in LICENSE and patch integrity against source.json.
  const licensePath = NodePath.join(MOD_DIR, SPEC.license.file);
  NodeAssert.equal(
    sha256File(licensePath),
    SPEC.license.sha256,
    "mods/zen/LICENSE SHA-256 mismatch",
  );
  const patchEntry = required(SPEC.patches[0]);
  const patchPath = NodePath.join(MOD_DIR, patchEntry.name);
  NodeAssert.equal(
    sha256File(patchPath),
    patchEntry.sha256,
    `${patchEntry.name} SHA-256 mismatch`,
  );

  const work = NodeFS.mkdtempSync(
    NodePath.join(NodeOS.tmpdir(), "zen-1.26b-verify-"),
  );
  const cargoTargetDir = NodePath.join(work, "ffprefs-target");
  const zenRoot = NodePath.join(work, "src");
  const tarballPath = tarballArg ?? NodePath.join(work, "zen-1.26b.tar.gz");

  try {
    if (!tarballArg) {
      run("curl", [
        "-fsSL",
        "--retry",
        "3",
        SPEC.upstream.tarballUrl,
        "-o",
        tarballPath,
      ]);
    }
    const actualTarballSha = sha256File(tarballPath);
    NodeAssert.equal(
      actualTarballSha,
      SPEC.upstream.tarballSha256,
      `Pinned Zen ${SPEC.upstream.tag} tarball SHA-256 mismatch`,
    );

    NodeFS.mkdirSync(zenRoot, { recursive: true });
    run("tar", ["-xzf", tarballPath, "--strip-components=1", "-C", zenRoot]);

    // Verify upstream surfer.json & MPL-2.0 LICENSE match our pinned provenance.
    const surfer = JSON.parse(
      NodeFS.readFileSync(NodePath.join(zenRoot, "surfer.json"), "utf8"),
    ) as {
      version: { product: string; version: string };
      brands: { release: { release: { displayVersion: string } } };
      license: { licenseType: string };
    };
    NodeAssert.equal(
      surfer.brands.release.release.displayVersion,
      SPEC.upstream.tag,
    );
    NodeAssert.equal(surfer.version.product, SPEC.upstream.engine.product);
    NodeAssert.equal(surfer.version.version, SPEC.upstream.engine.version);
    NodeAssert.equal(surfer.license.licenseType, SPEC.license.spdx);
    NodeAssert.equal(
      sha256File(NodePath.join(zenRoot, "LICENSE")),
      SPEC.license.sha256,
      "Upstream LICENSE does not match checked-in LICENSE",
    );

    const compile = () => {
      const cwd = zenRoot;
      run("node", ["scripts/build_tokens.mjs"], { cwd });
      run("node", ["scripts/build_tokens.mjs", "--check"], { cwd });
      for (const file of [
        "src/zen/common/modules/ZenVerticalTabsManager.mjs",
        "src/zen/common/zen-sets.js",
      ]) {
        run("node", ["--check", file], { cwd });
      }
      const prefs = compileFfprefs(zenRoot, cargoTargetDir);
      return {
        tokens: sha256File(
          NodePath.join(cwd, "src/zen/common/styles/zen-tokens.css"),
        ),
        studio: sha256File(
          NodePath.join(cwd, "src/zen/tokens/tokens-studio.json"),
        ),
        prefs: sha256File(prefs.zenJsPath),
        staticPrefs: sha256File(prefs.staticPrefsPath),
        compact: NodeFS.readFileSync(prefs.zenJsPath, "utf8").includes(
          'pref("zen.view.sidebar.compact-layout", true);',
        ),
      };
    };
    const baseline = compile();
    NodeAssert.equal(baseline.compact, false);
    run("git", ["apply", patchPath], { cwd: zenRoot });
    const modified = compile();
    NodeAssert.equal(modified.compact, true);
    NodeAssert.notEqual(modified.tokens, baseline.tokens);
    NodeAssert.notEqual(modified.studio, baseline.studio);
    run("git", ["apply", "-R", patchPath], { cwd: zenRoot });
    NodeAssert.deepEqual(compile(), baseline);
    console.log(
      "Zen sidebar patch compiled and reverted. All four generated files match the original build.",
    );
  } finally {
    if (keepWork) console.log(work);
    else NodeFS.rmSync(work, { recursive: true, force: true });
  }
}
await main();

function required<T>(value: T | null | undefined): T {
  if (value == null) throw new Error("Missing expected value");
  return value;
}
