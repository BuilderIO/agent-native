import {
  copyFileSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
} from "node:fs";
import { join, sep } from "node:path";

import { atomic, check, command, read, withLease } from "./runtime.ts";

const bundleId = "com.agentnative.myfigcraft";
const appName = "My FigCraft";

// These IDs are compiled into the desktop window, secondary windows and
// ArtCraft's agent switch. FIGCRAFT_CONFIG_DIR alone only moves the profile.
const branding = [
  [
    "apps/figcraft/src/main.rs",
    [
      ['else { "ai.storyteller.figcraft" }', 'else { "' + bundleId + '" }'],
      [
        "if let Some(root) = launch_profile::current().root() {",
        "if let Some(root) = services::config_dir() {",
      ],
      [
        'figcraft_ui_egui::channel::install_nightly(env!("FIGCRAFT_BUILT_VERSION"), option_env!("FIGCRAFT_BUILD_SHA"));',
        "// My FigCraft uses the stable channel with private font and icon stores.",
      ],
      ["fig.set_startup_update_check(true);", "fig.disable_updates();"],
    ],
  ],
  // Also protect launches from Finder, which do not inherit the CLI environment.
  [
    "apps/figcraft/src/services.rs",
    [
      [
        "config_dir_for(crate::launch_profile::current(), &craft_settings::Probe { platform_config_dir: platform_dir(), ..Default::default() })",
        'Some(PathBuf::from(env!("FIGCRAFT_CONFIG_DIR")))',
      ],
    ],
  ],
  [
    "crates/text/src/fontdb.rs",
    [
      [
        "v.extend(craft_font_catalog::font_store_dir(&craft_font_catalog::FontEnv::from_process()));",
        'v.push(std::path::PathBuf::from(env!("FIGCRAFT_CONFIG_DIR")).join("Fonts"));',
      ],
    ],
  ],
  // Keep temporary handoffs in the OS temp directory with distinct names.
  [
    "crates/engine/src/cmd/image.rs",
    [
      [
        'base.join("FigCraft image edits")',
        'base.join("My FigCraft image edits")',
      ],
    ],
  ],
  [
    "crates/agent/src/session.rs",
    [
      [
        'temp_dir().join("figcraft-agent")',
        'temp_dir().join("my-figcraft-agent")',
      ],
    ],
  ],
  [
    "crates/ui-egui/src/framework.rs",
    [
      [
        'const APP_ID: &str = "ai.storyteller.figcraft";',
        'const APP_ID: &str = "' + bundleId + '";',
      ],
      [
        'id: "figcraft", name: "FigCraft"',
        'id: "my-figcraft", name: "My FigCraft"',
      ],
    ],
  ],
  [
    "crates/ui-egui/src/channel.rs",
    [['else { "FigCraft" }', 'else { "My FigCraft" }']],
  ],
  [
    "crates/ui-egui/src/agents.rs",
    [
      [
        'const LAUNCHER_APP_ID: &str = "figcraft";',
        'const LAUNCHER_APP_ID: &str = "my-figcraft";',
      ],
      [
        'const APP_NAME: &str = "FigCraft";',
        'const APP_NAME: &str = "My FigCraft";',
      ],
    ],
  ],
] as const;

export function isExpectedFigCraftBranding(
  cwd: string,
  rel: string,
  gitDir?: string,
) {
  const entry = branding.find(([file]) => file === rel);
  if (!entry) return false;
  const path = join(cwd, rel);
  try {
    const st = lstatSync(path);
    if (st.isSymbolicLink() || !st.isFile() || realpathSync(path) !== path)
      return false;
    let expected = command(
      cwd,
      "git",
      gitDir
        ? ["--git-dir", gitDir, "show", "HEAD:" + rel]
        : ["show", "HEAD:" + rel],
    );
    for (const [stock, custom] of entry[1]) {
      if (!expected.includes(stock)) return false;
      expected = expected.replace(stock, custom);
    }
    return readFileSync(path).equals(Buffer.from(expected, "utf8"));
  } catch {
    // coercion-ok: fail closed when FigCraft branding cannot be verified against HEAD
    return false;
  }
}

function prepareFigCraft(cwd: string) {
  for (const [file, edits] of branding) {
    const path = join(cwd, file);
    check(realpathSync(path) === path, "Redirected FigCraft source: " + file);
    const original = command(cwd, "git", ["show", "HEAD:" + file]);
    let branded = original;
    for (const [stock, custom] of edits) {
      check(
        branded.includes(stock),
        "Cannot isolate this FigCraft version. Unexpected identity in " + file,
      );
      branded = branded.replace(stock, custom);
    }
    const current = read(path);
    check(
      current === original || current === branded,
      "Refusing to open FigCraft with a changed build identity in " + file,
    );
    if (current !== branded) atomic(path, branded);
  }
}

function privateDirectory(path: string) {
  mkdirSync(path, { recursive: true, mode: 0o700 });
  check(
    realpathSync(path) === path,
    "Refusing to use a redirected FigCraft folder.",
  );
  return path;
}

// Cargo emits a bare Mach-O executable. Give AppKit its own bundle identity
// without registering the stock application's document types or URL schemes.
function macBundle(cwd: string, binary: string) {
  const contents = join(cwd, appName + ".app", "Contents");
  const bin = privateDirectory(join(contents, "MacOS"));
  const temp = mkdtempSync(join(bin, ".install-"));
  const executable = join(bin, appName);
  const infoPlist = join(contents, "Info.plist");
  try {
    copyFileSync(binary, join(temp, appName));
    renameSync(join(temp, appName), executable);
    atomic(
      infoPlist,
      '<?xml version="1.0" encoding="UTF-8"?><plist version="1.0"><dict>' +
        "<key>CFBundlePackageType</key><string>APPL</string>" +
        "<key>CFBundleIdentifier</key><string>" +
        bundleId +
        "</string>" +
        "<key>CFBundleName</key><string>" +
        appName +
        "</string>" +
        "<key>CFBundleExecutable</key><string>" +
        appName +
        "</string>" +
        "<key>NSHighResolutionCapable</key><true/></dict></plist>",
    );
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
  return { executable, bundleFiles: [executable, infoPlist] };
}

export interface CargoReportedTarget {
  packageName: string;
  targetName: string;
  kinds: string[];
  files: string[];
}

export interface CargoBuildResult {
  executable: string;
  reportedFiles: string[];
  bundleFiles?: string[];
  buildScriptOutDirs: string[];
  reportedTargets?: CargoReportedTarget[];
}

export function figCraftLaunch(
  cwd: string,
  common: string,
  env: NodeJS.ProcessEnv,
  build: () => CargoBuildResult,
): CargoBuildResult {
  return withLease(common, () => {
    const config = privateDirectory(
      join(common, "agent-native/figcraft/config"),
    );
    for (const key of Object.keys(env))
      if (key.startsWith("FIGCRAFT_CONTROL_")) delete env[key];
    env.FIGCRAFT_CONFIG_DIR = config;
    env.FIGCRAFT_BUILD_CHANNEL = "stable";
    const target = privateDirectory(join(cwd, "target"));
    env.CARGO_TARGET_DIR = target;
    prepareFigCraft(cwd);
    const built = build();
    check(
      built.executable.startsWith(target + sep) &&
        realpathSync(built.executable) === built.executable,
      "Refusing to launch FigCraft outside its build directory.",
    );
    if (process.platform === "darwin") {
      const bundled = macBundle(target, built.executable);
      return {
        executable: bundled.executable,
        reportedFiles: built.reportedFiles,
        bundleFiles: bundled.bundleFiles,
        buildScriptOutDirs: built.buildScriptOutDirs,
        ...(built.reportedTargets
          ? { reportedTargets: built.reportedTargets }
          : {}),
      };
    }
    return built;
  });
}
