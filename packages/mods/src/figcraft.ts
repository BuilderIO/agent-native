import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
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
  try {
    copyFileSync(binary, join(temp, appName));
    renameSync(join(temp, appName), executable);
    atomic(
      join(contents, "Info.plist"),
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
  return executable;
}

export function checkFigCraftTools(cwd: string, env: NodeJS.ProcessEnv) {
  const probe = (tool: string) =>
    spawnSync(tool, ["--version"], {
      cwd,
      env: { ...env, RUSTUP_AUTO_INSTALL: "0" },
      encoding: "utf8",
      timeout: 10000,
    });
  const rust = probe("rustc");
  const version = /^rustc (\d+)\.(\d+)\./.exec(rust.stdout);
  check(
    rust.status === 0 &&
      version &&
      (Number(version[1]) > 1 ||
        (version[1] === "1" && Number(version[2]) >= 95)) &&
      probe("cargo").status === 0,
    "FigCraft needs Rust 1.95 or later and Cargo. Install them from https://rustup.rs and retry.",
    1,
  );
}

export function figCraftLaunch(
  cwd: string,
  common: string,
  env: NodeJS.ProcessEnv,
  build: () => string,
) {
  // A checkout can select a different toolchain from the caller's.
  checkFigCraftTools(cwd, env);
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
    const binary = build();
    check(
      binary.startsWith(target + sep) && realpathSync(binary) === binary,
      "Refusing to launch FigCraft outside its build directory.",
    );
    return process.platform === "darwin" ? macBundle(target, binary) : binary;
  });
}
