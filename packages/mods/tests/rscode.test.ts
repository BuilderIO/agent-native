import * as assert from "node:assert/strict";
import * as NodeFS from "node:fs";
import * as NodeFSP from "node:fs/promises";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";
import * as NodeTest from "node:test";
import * as NodeVM from "node:vm";

import type { NativeExternalStoredState } from "../desktop/nativeTypes.ts";
import {
  RSCODE_MOD_SPECS,
  RSCODE_NATIVE_MANIFEST,
  RSCODE_PEEL_STACK_EXTENSION_ID,
  RSCODE_PR_MAP_EXTENSION_ID,
  RSCODE_RELEASE,
  cleanupRSCodeProfile,
  rscodeExtensionsDir,
  rscodeUserDir,
  syncRSCodeProfile,
  validateRSCodeEditableFile,
} from "../desktop/RSCodeSupport.ts";

const emptyState: NativeExternalStoredState = {
  enabledMods: [],
  managedKeys: {},
  managedParents: {},
};

async function withTempProfile(run: (profileDir: string) => Promise<void>) {
  const dir = await NodeFSP.mkdtemp(
    NodePath.join(NodeOS.tmpdir(), "rscode-support-test-"),
  );
  try {
    await run(dir);
  } finally {
    await NodeFSP.rm(dir, { recursive: true, force: true });
  }
}

NodeTest.test(
  "RSCODE_NATIVE_MANIFEST pins signed notarized v1.151.0.6 release and isolation flags",
  () => {
    assert.equal(RSCODE_NATIVE_MANIFEST.id, "rscode");
    assert.equal(RSCODE_NATIVE_MANIFEST.version, RSCODE_RELEASE.version);
    assert.equal(RSCODE_NATIVE_MANIFEST.version, "1.151.0.6");
    assert.equal(RSCODE_NATIVE_MANIFEST.bundleId, "com.rokartur.rscode");
    assert.equal(RSCODE_NATIVE_MANIFEST.teamId, "N529W98U62");
    assert.equal(RSCODE_NATIVE_MANIFEST.minDarwinMajor, 22);
    assert.equal(RSCODE_NATIVE_MANIFEST.verifyGatekeeper, true);
    assert.equal(
      RSCODE_NATIVE_MANIFEST.stripCopyMetadataPreserveQuarantine,
      true,
    );
    assert.equal(RSCODE_NATIVE_MANIFEST.guardWhileRunning, true);
    assert.match(RSCODE_NATIVE_MANIFEST.sha256, /^[0-9a-f]{64}$/);
    assert.deepEqual(
      RSCODE_MOD_SPECS.map((m) => m.id),
      ["pr-map", "peel-stack"],
    );
    assert.deepEqual(RSCODE_NATIVE_MANIFEST.editableFiles, [
      "settings.json",
      "keybindings.json",
    ]);

    const profileDir = "/tmp/isolated-rscode-profile";
    const launch = RSCODE_NATIVE_MANIFEST.buildLaunch(profileDir, {
      HOME: "/Users/personal-home",
      PATH: "/usr/bin:/bin",
    });
    assert.ok(launch.args.includes("--user-data-dir"));
    assert.ok(launch.args.includes(NodePath.join(profileDir, "ud")));
    assert.ok(launch.args.includes("--extensions-dir"));
    assert.ok(launch.args.includes(rscodeExtensionsDir(profileDir)));
    assert.ok(launch.args.includes("--shared-data-dir"));
    assert.ok(launch.args.includes(NodePath.join(profileDir, "shared")));
    assert.ok(launch.args.includes("--disable-updates"));
    assert.ok(launch.args.includes("--disable-telemetry"));
  },
);

NodeTest.test(
  "validateRSCodeEditableFile accepts valid JSONC settings/keybindings and rejects wrong shapes",
  () => {
    assert.doesNotThrow(() =>
      validateRSCodeEditableFile(
        "settings.json",
        '{\n  // comment\n  "editor.fontSize": 14,\n  "editor.minimap.enabled": false,\n}\n',
      ),
    );
    assert.doesNotThrow(() =>
      validateRSCodeEditableFile(
        "keybindings.json",
        '[\n  { "key": "ctrl+cmd+m", "command": "rscodePrMap.open" },\n]\n',
      ),
    );
    assert.throws(() => validateRSCodeEditableFile("settings.json", "[]"));
    assert.throws(() => validateRSCodeEditableFile("keybindings.json", "{}"));
    assert.throws(() =>
      validateRSCodeEditableFile("settings.json", "{ broken"),
    );
    assert.throws(() => validateRSCodeEditableFile("tasks.json", "{}"));
  },
);

NodeTest.test(
  "syncRSCodeProfile installs, toggles, preserves user extensions, syntax-checks JS, and cleans up",
  async () => {
    await withTempProfile(async (profileDir) => {
      const extRoot = rscodeExtensionsDir(profileDir);
      const userExtDir = NodePath.join(extRoot, "acme.user-theme-1.0.0");
      await NodeFSP.mkdir(userExtDir, { recursive: true });
      await NodeFSP.writeFile(
        NodePath.join(extRoot, "extensions.json"),
        JSON.stringify([
          {
            identifier: { id: "acme.user-theme" },
            version: "1.0.0",
            location: { $mid: 1, path: userExtDir, scheme: "file" },
            relativeLocation: "acme.user-theme-1.0.0",
          },
        ]),
      );

      const stateBoth = await syncRSCodeProfile(
        profileDir,
        new Set(["pr-map", "peel-stack"]),
        emptyState,
      );
      assert.equal(
        NodeFS.existsSync(
          NodePath.join(rscodeUserDir(profileDir), "settings.json"),
        ),
        true,
      );

      const prMapJs = await NodeFSP.readFile(
        NodePath.join(extRoot, RSCODE_PR_MAP_EXTENSION_ID, "extension.js"),
        "utf8",
      );
      const peelJs = await NodeFSP.readFile(
        NodePath.join(extRoot, RSCODE_PEEL_STACK_EXTENSION_ID, "extension.js"),
        "utf8",
      );
      assert.doesNotThrow(() => new NodeVM.Script(prMapJs));
      assert.doesNotThrow(() => new NodeVM.Script(peelJs));

      const manifestBoth = JSON.parse(
        await NodeFSP.readFile(
          NodePath.join(extRoot, "extensions.json"),
          "utf8",
        ),
      ) as Array<{ identifier: { id: string } }>;
      assert.deepEqual(manifestBoth.map((e) => e.identifier.id).sort(), [
        "acme.user-theme",
        RSCODE_PEEL_STACK_EXTENSION_ID,
        RSCODE_PR_MAP_EXTENSION_ID,
      ]);

      // Disabling pr-map keeps peel-stack and user extension intact.
      const statePeelOnly = await syncRSCodeProfile(
        profileDir,
        new Set(["peel-stack"]),
        stateBoth,
      );
      assert.equal(
        NodeFS.existsSync(NodePath.join(extRoot, RSCODE_PR_MAP_EXTENSION_ID)),
        false,
      );
      assert.equal(
        NodeFS.existsSync(
          NodePath.join(extRoot, RSCODE_PEEL_STACK_EXTENSION_ID),
        ),
        true,
      );
      assert.equal(NodeFS.existsSync(userExtDir), true);

      // Cleanup removes remaining managed extensions while preserving user extensions.
      const cleanup = await cleanupRSCodeProfile(profileDir, {
        ...statePeelOnly,
        enabledMods: ["peel-stack"],
      });
      assert.deepEqual(cleanup.errors, []);
      assert.deepEqual(cleanup.state.enabledMods, []);
      assert.equal(
        NodeFS.existsSync(
          NodePath.join(extRoot, RSCODE_PEEL_STACK_EXTENSION_ID),
        ),
        false,
      );
      assert.equal(NodeFS.existsSync(userExtDir), true);
    });
  },
);

NodeTest.test(
  "syncRSCodeProfile rejects symlinked extensions directory",
  async () => {
    await withTempProfile(async (profileDir) => {
      const decoy = await NodeFSP.mkdtemp(
        NodePath.join(NodeOS.tmpdir(), "rscode-decoy-"),
      );
      try {
        await NodeFSP.symlink(decoy, rscodeExtensionsDir(profileDir));
        await assert.rejects(
          () => syncRSCodeProfile(profileDir, new Set(["pr-map"]), emptyState),
          /symlink/i,
        );
      } finally {
        await NodeFSP.rm(decoy, { recursive: true, force: true });
      }
    });
  },
);

NodeTest.test(
  "RSCode leaves a user-owned extension in the same location intact",
  async () => {
    await withTempProfile(async (profileDir) => {
      const ext = NodePath.join(
        rscodeExtensionsDir(profileDir),
        RSCODE_PR_MAP_EXTENSION_ID,
      );
      await NodeFSP.mkdir(ext, { recursive: true });
      const file = NodePath.join(ext, "extension.js");
      await NodeFSP.writeFile(file, "local edits");
      await assert.rejects(
        syncRSCodeProfile(profileDir, new Set(["pr-map"]), emptyState),
        /unmanaged/,
      );
      await cleanupRSCodeProfile(profileDir, emptyState);
      assert.equal(await NodeFSP.readFile(file, "utf8"), "local edits");
    });
  },
);
