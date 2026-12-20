#!/usr/bin/env node
// @effect-diagnostics nodeBuiltinImport:off -- Disposable isolated CodeEdit verifier runs directly under Node.
// Verifies the real pinned CodeEdit v0.3.6 DMG, SHA-256, Apple Developer ID signature, Gatekeeper
// assessment, Info.plist versions, CFFIXED_USER_HOME isolation semantics, and isolated profile
// JSON sync + layout override + cleanup without spawning GUI windows or touching personal profiles.
//
// Example:
//   env -i node mods/codeedit/verify-codeedit.ts [--dmg /path/to/CodeEdit.dmg]
import * as NodeChildProcess from "node:child_process";
import * as NodeCrypto from "node:crypto";
import * as NodeFS from "node:fs";
import * as NodeFSP from "node:fs/promises";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";
import * as NodeStreamPromises from "node:stream/promises";
import * as NodeUtil from "node:util";

import {
  CODEEDIT_NATIVE_MANIFEST,
  CODEEDIT_RELEASE,
  cleanupCodeEditProfile,
  codeEditSettingsPath,
  syncCodeEditProfile,
} from "../../packages/mods/desktop/NativeCodeEditorsSupport.ts";
import type { NativeExternalStoredState } from "../../packages/mods/desktop/nativeTypes.ts";

const execFileAsync = NodeUtil.promisify(NodeChildProcess.execFile);
const MIN_FREE_BYTES = 15 * 1024 * 1024 * 1024;

const MINIMAL_PATH = [
  NodePath.dirname(process.execPath),
  "/opt/homebrew/bin",
  "/usr/local/bin",
  "/usr/bin",
  "/bin",
  "/usr/sbin",
  "/sbin",
].join(":");

function parseArgs(argv: readonly string[]): {
  readonly dmgPath: string | null;
} {
  let dmgPath: string | null = null;
  for (let i = 0; i < argv.length; i++) {
    const flag = required(argv[i]);
    if (flag === "--dmg") {
      const value = argv[++i];
      if (!value) throw new Error("Missing path after --dmg.");
      dmgPath = NodePath.resolve(value);
    } else {
      throw new Error(`Unknown flag: ${flag}. Supported: --dmg <path>.`);
    }
  }
  return { dmgPath };
}

async function assertDiskHeadroom(targetDir: string): Promise<number> {
  const stats = await NodeFSP.statfs(targetDir);
  const availBytes = Number(stats.bavail) * Number(stats.bsize);
  if (availBytes < MIN_FREE_BYTES) {
    throw new Error(
      `Insufficient free disk space (${(availBytes / 1024 ** 3).toFixed(2)} GiB available; need >= 15 GiB).`,
    );
  }
  return availBytes;
}

function buildMinimalEnv(
  syntheticHome: string,
  syntheticTmp: string,
  extra: Record<string, string> = {},
): NodeJS.ProcessEnv {
  return {
    HOME: syntheticHome,
    CFFIXED_USER_HOME: syntheticHome,
    TMPDIR: syntheticTmp,
    PATH: MINIMAL_PATH,
    LANG: "en_US.UTF-8",
    ...extra,
  };
}

async function sha256File(filePath: string): Promise<string> {
  const hash = NodeCrypto.createHash("sha256");
  await NodeStreamPromises.pipeline(NodeFS.createReadStream(filePath), hash);
  return hash.digest("hex");
}

function parsePlistValue(plist: string, key: string): string | null {
  const match = new RegExp(
    `<key>${key}<\\/key>\\s*<string>([^<]+)<\\/string>`,
  ).exec(plist);
  return match?.[1]?.trim() ?? null;
}

async function downloadPinnedDmg(destPath: string): Promise<void> {
  const response = await fetch(CODEEDIT_RELEASE.url, {
    credentials: "omit",
    signal: AbortSignal.timeout(300_000),
  });
  if (!response.ok || !response.body) {
    throw new Error(`CodeEdit download returned HTTP ${response.status}.`);
  }
  let downloaded = 0;
  await NodeStreamPromises.pipeline(
    response.body,
    async function* (stream) {
      for await (const chunk of stream) {
        downloaded += chunk.byteLength;
        if (downloaded > CODEEDIT_RELEASE.maxDownloadBytes) {
          throw new Error("CodeEdit DMG exceeded maxDownloadBytes.");
        }
        yield chunk;
      }
    },
    NodeFS.createWriteStream(destPath, { flags: "wx", mode: 0o600 }),
  );
}

async function assertSyntheticHomeClean(syntheticHome: string): Promise<void> {
  const forbidden = [
    NodePath.join(syntheticHome, "Library", "Application Support", "CodeEdit"),
    NodePath.join(syntheticHome, ".config", "codeedit"),
  ];
  for (const target of forbidden) {
    const exists = await NodeFSP.stat(target).then(
      () => true,
      () => false,
    );
    if (exists) {
      throw new Error(
        `Unexpected global CodeEdit path created inside synthetic HOME: ${target}`,
      );
    }
  }
}

async function main() {
  const { dmgPath } = parseArgs(process.argv.slice(2));
  const freeBytes = await assertDiskHeadroom(NodeOS.tmpdir());
  const workRoot = await NodeFSP.mkdtemp(
    NodePath.join(NodeOS.tmpdir(), "an-codeedit-verify-"),
  );
  const syntheticHome = NodePath.join(workRoot, "synthetic-home");
  const syntheticTmp = NodePath.join(workRoot, "synthetic-tmp");
  const mountPoint = NodePath.join(workRoot, "mount");
  const stagedApp = NodePath.join(workRoot, CODEEDIT_RELEASE.bundleName);
  const appRoot = NodePath.join(workRoot, "app");
  const profileDir = NodePath.join(appRoot, "profile");
  const layoutDir = NodePath.join(appRoot, "layout");
  let mounted = false;

  await Promise.all([
    NodeFSP.mkdir(syntheticHome, { recursive: true, mode: 0o700 }),
    NodeFSP.mkdir(syntheticTmp, { recursive: true, mode: 0o700 }),
    NodeFSP.mkdir(mountPoint, { recursive: true, mode: 0o700 }),
  ]);

  const minimalEnv = buildMinimalEnv(syntheticHome, syntheticTmp);

  try {
    // 1. Acquire and hash-verify the pinned official DMG.
    const verifiedDmgPath = dmgPath ?? NodePath.join(workRoot, "CodeEdit.dmg");
    if (!dmgPath) {
      await downloadPinnedDmg(verifiedDmgPath);
    }
    const stat = await NodeFSP.stat(verifiedDmgPath);
    if (stat.size !== CODEEDIT_RELEASE.bytes) {
      throw new Error(
        `CodeEdit DMG size mismatch (expected ${CODEEDIT_RELEASE.bytes}, got ${stat.size}).`,
      );
    }
    const digest = await sha256File(verifiedDmgPath);
    if (digest !== CODEEDIT_RELEASE.sha256) {
      throw new Error(
        `CodeEdit DMG SHA-256 mismatch (expected ${CODEEDIT_RELEASE.sha256}, got ${digest}).`,
      );
    }

    // 2. Mount and extract preserving quarantine metadata, then verify Info.plist, codesign, and Gatekeeper.
    await execFileAsync(
      "/usr/bin/hdiutil",
      [
        "attach",
        "-nobrowse",
        "-readonly",
        "-mountpoint",
        mountPoint,
        verifiedDmgPath,
      ],
      { env: minimalEnv, timeout: 120_000 },
    );
    mounted = true;
    await execFileAsync(
      "/usr/bin/ditto",
      [
        "--norsrc",
        "--noextattr",
        "--qtn",
        NodePath.join(mountPoint, CODEEDIT_RELEASE.bundleName),
        stagedApp,
      ],
      { env: minimalEnv, timeout: 120_000 },
    );
    await execFileAsync("/usr/bin/hdiutil", ["detach", mountPoint], {
      env: minimalEnv,
      timeout: 60_000,
    });
    mounted = false;

    const plist = await NodeFSP.readFile(
      NodePath.join(stagedApp, "Contents", "Info.plist"),
      "utf8",
    );
    const bundleId = parsePlistValue(plist, "CFBundleIdentifier");
    const shortVersion = parsePlistValue(plist, "CFBundleShortVersionString");
    const bundleVersion = parsePlistValue(plist, "CFBundleVersion");
    if (
      bundleId !== CODEEDIT_RELEASE.bundleId ||
      shortVersion !== CODEEDIT_RELEASE.version ||
      bundleVersion !== CODEEDIT_RELEASE.bundleVersion
    ) {
      throw new Error(
        `CodeEdit Info.plist mismatch: bundleId=${bundleId}, version=${shortVersion}, build=${bundleVersion}.`,
      );
    }

    const detail = await execFileAsync(
      "/usr/bin/codesign",
      ["-dv", "--verbose=2", stagedApp],
      {
        env: minimalEnv,
        timeout: 60_000,
      },
    );
    const combined = `${detail.stdout}\n${detail.stderr}`;
    const signedId = /^Identifier=(.+)$/m.exec(combined)?.[1]?.trim() ?? null;
    const teamId = /^TeamIdentifier=(.+)$/m.exec(combined)?.[1]?.trim() ?? null;
    if (
      signedId !== CODEEDIT_RELEASE.bundleId ||
      teamId !== CODEEDIT_RELEASE.teamId
    ) {
      throw new Error(
        `CodeEdit signing identity mismatch: id=${signedId}, teamId=${teamId}.`,
      );
    }
    await execFileAsync(
      "/usr/bin/codesign",
      ["--verify", "--deep", "--strict", stagedApp],
      {
        env: minimalEnv,
        timeout: 60_000,
      },
    );
    await execFileAsync(
      "/usr/sbin/spctl",
      ["--assess", "--type", "execute", stagedApp],
      {
        env: minimalEnv,
        timeout: 60_000,
      },
    );

    // 3. Verify arm64 architecture presence in the extracted Mach-O executable.
    const execPath = NodePath.join(
      stagedApp,
      "Contents",
      "MacOS",
      CODEEDIT_RELEASE.executableName,
    );
    const { stdout: lipoOut } = await execFileAsync(
      "/usr/bin/lipo",
      ["-info", execPath],
      {
        env: minimalEnv,
        timeout: 30_000,
      },
    );
    if (!lipoOut.includes("arm64")) {
      throw new Error(
        `CodeEdit executable missing arm64 slice: ${lipoOut.trim()}`,
      );
    }

    // 4. Isolated profile lifecycle: enable mods, apply sibling layout override, then cleanly revert.
    const launch = CODEEDIT_NATIVE_MANIFEST.buildLaunch(profileDir, minimalEnv);
    let state: NativeExternalStoredState = {
      enabledMods: CODEEDIT_NATIVE_MANIFEST.mods.map((mod) => mod.id),
    };
    state = await syncCodeEditProfile(
      profileDir,
      new Set(state.enabledMods),
      state,
    );
    const settingsPath = codeEditSettingsPath(profileDir);
    const jsonAfterMods = JSON.parse(
      await NodeFSP.readFile(settingsPath, "utf8"),
    ) as {
      general?: Record<string, unknown>;
      textEditing?: Record<string, unknown>;
      terminal?: Record<string, unknown>;
    };
    if (
      jsonAfterMods.textEditing?.showMinimap !== false ||
      jsonAfterMods.general?.showEditorJumpBar !== false ||
      jsonAfterMods.terminal?.optionAsMeta !== true
    ) {
      throw new Error(
        `Unexpected CodeEdit settings.json after mods: ${JSON.stringify(jsonAfterMods)}`,
      );
    }

    await NodeFSP.writeFile(
      NodePath.join(layoutDir, "layout.json"),
      `${JSON.stringify({ defaultTabWidth: 2, appAppearance: "dark" }, null, 2)}\n`,
    );
    state = await syncCodeEditProfile(
      profileDir,
      new Set(state.enabledMods),
      state,
    );
    const jsonAfterLayout = JSON.parse(
      await NodeFSP.readFile(settingsPath, "utf8"),
    ) as {
      general?: Record<string, unknown>;
      textEditing?: Record<string, unknown>;
    };
    if (
      jsonAfterLayout.textEditing?.defaultTabWidth !== 2 ||
      jsonAfterLayout.general?.appAppearance !== "dark"
    ) {
      throw new Error(
        `CodeEdit layout override was not synced: ${JSON.stringify(jsonAfterLayout)}`,
      );
    }

    await NodeFSP.rm(NodePath.join(layoutDir, "layout.json"));
    const cleaned = await cleanupCodeEditProfile(profileDir, state);
    if (cleaned.errors.length > 0) {
      throw new Error(`CodeEdit cleanup failed: ${cleaned.errors.join("; ")}`);
    }
    const settingsRemain = await NodeFSP.stat(settingsPath).then(
      () => true,
      () => false,
    );
    if (settingsRemain) {
      throw new Error(
        "Expected CodeEdit settings.json created by sync to be deleted on cleanup.",
      );
    }

    await assertSyntheticHomeClean(syntheticHome);

    console.log(
      JSON.stringify(
        {
          ok: true,
          id: "codeedit",
          freeGiB: Number((freeBytes / 1024 ** 3).toFixed(2)),
          version: shortVersion,
          bundleVersion,
          bundleId,
          teamId,
          gatekeeper: "accepted",
          architectures: lipoOut.trim(),
          launchArgs: launch.args,
          isolatedModsAndCleanup: "ok",
          syntheticHomeClean: true,
        },
        null,
        2,
      ),
    );
  } finally {
    if (mounted) {
      await execFileAsync(
        "/usr/bin/hdiutil",
        ["detach", mountPoint, "-force"],
        {
          env: minimalEnv,
        },
      ).catch(() => {});
    }
    await NodeFSP.rm(workRoot, { recursive: true, force: true }).catch(
      () => {},
    );
  }
}

await main();

function required<T>(value: T | null | undefined): T {
  if (value == null) throw new Error("Missing expected value");
  return value;
}
