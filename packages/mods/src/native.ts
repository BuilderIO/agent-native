import { spawnSync } from "node:child_process";
import {
  chmodSync,
  closeSync,
  copyFileSync,
  realpathSync,
  existsSync,
  fstatSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  openSync,
  readFileSync,
  rmSync,
  statfsSync,
} from "node:fs";
import { createConnection } from "node:net";
import { basename, dirname, join } from "node:path";

import {
  atomic,
  check,
  command,
  Failure,
  json,
  read,
  save,
  withAsyncLease,
  withLease,
} from "./runtime.ts";
import { toolEnvironment } from "./toolchain.ts";

const codeIdentity = {
  nameShort: "My Code",
  nameLong: "My Code",
  applicationName: "my-code",
  dataFolderName: ".my-code",
  sharedDataFolderName: ".my-code-shared",
  darwinBundleIdentifier: "com.agentnative.mycode",
};

const stockCodeIdentity = {
  nameShort: "Code - OSS",
  nameLong: "Code - OSS",
  applicationName: "code-oss",
  dataFolderName: ".vscode-oss",
  sharedDataFolderName: ".vscode-oss-shared",
  darwinBundleIdentifier: "com.visualstudio.code.oss",
};

export function checkCodeProduct(cwd: string, prepare = false) {
  const path = join(cwd, "product.json");
  const product = json(path);
  check(
    !existsSync(join(cwd, "product.overrides.json")),
    "Refusing to open VS Code with product.overrides.json. Remove the override from the launch checkout.",
  );
  const matches = (identity: typeof codeIdentity) =>
    Object.entries(identity).every(([key, value]) => product[key] === value);
  // Only brand a pristine upstream identity in the detached launch checkout.
  // Once built, any identity change invalidates launch, including a return to stock.
  if (prepare && matches(stockCodeIdentity)) {
    save(path, { ...product, ...codeIdentity });
    return;
  }
  check(
    matches(codeIdentity),
    "Refusing to open VS Code. The name, bundle ID or data folders in product.json do not match My Code. Rebuild from a clean copy.",
  );
}

/** VS Code's product.json as the launcher writes it. */
export const brandedProduct = (original: string) =>
  JSON.stringify({ ...JSON.parse(original), ...codeIdentity }, null, 2) + "\n";

/** My Editor is kept outside its launch copy, which must then keep its branded source. */
export const zedBuild = (common: string, commit: string) =>
  join(common, "agent-native", "zed", "built", commit);

class Stopped extends Failure {}

function buildStep(
  cwd: string,
  env: NodeJS.ProcessEnv,
  title: string,
  args: string[],
  optional = false,
) {
  console.error(title + "...");
  check(env.HOME, "Missing build home");
  const log = join(env.HOME, "an-mod-build.log");
  const fd = openSync(log, "a", 0o600);
  const start = fstatSync(fd).size;
  try {
    const [program, ...rest] = args;
    check(program, "Missing build command");
    const result = spawnSync(program, rest, {
      cwd,
      env,
      stdio: ["ignore", fd, fd],
    });
    if (result.error) throw result.error;
    if (result.signal === "SIGINT" || result.status === 130)
      throw new Stopped(130, title + " was stopped.");
    if (optional && result.status !== null && result.status !== 0) {
      console.error(
        "Could not download built-in debug extensions. Continuing without them. See " +
          log,
      );
      return;
    }
    if (result.status === 0) return;
    // Build scripts look up releases anonymously, which GitHub limits by address.
    const output = readFileSync(log).subarray(start).toString();
    const limited =
      /api\.github\.com/.test(output) &&
      /Request failed: (403|429)|rate limit/i.test(output);
    throw new Failure(
      1,
      title +
        " failed. " +
        (limited
          ? "GitHub's hourly download limit was reached. Wait an hour or set GITHUB_TOKEN, then try again. "
          : "") +
        "See " +
        log,
    );
  } finally {
    closeSync(fd);
  }
}

function buildCode(cwd: string, env: NodeJS.ProcessEnv) {
  const manager = json(join(cwd, "package.json")).packageManager;
  check(
    typeof manager === "string" && /^pnpm@\d+\.\d+\.\d+$/.test(manager),
    "Expected an exact pnpm version in VS Code's package.json.",
  );
  const version = manager.slice(5);
  const tools = toolEnvironment(
    "24.22.3",
    "pnpm",
    version,
    "VS Code needs Node 24 and pnpm " +
      version +
      ". Check npm access and try again.",
  );
  // The app never uses these test browsers (over 250 MB), and their download
  // is refused in some places.
  const buildEnv = {
    ...env,
    PATH: tools.PATH,
    PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD: "1",
  };
  buildStep(cwd, buildEnv, "Installing dependencies", [
    "pnpm",
    "install",
    "--frozen-lockfile",
  ]);
  buildStep(cwd, buildEnv, "Downloading Electron", ["pnpm", "run", "electron"]);
  buildStep(
    cwd,
    buildEnv,
    "Downloading built-in extensions",
    ["pnpm", "run", "download-builtin-extensions"],
    true,
  );
  buildStep(cwd, buildEnv, "Compiling VS Code", ["pnpm", "run", "build-fast"]);
}

function privateHome(home: string) {
  return {
    HOME: home,
    CFFIXED_USER_HOME: home,
    XDG_CONFIG_HOME: join(home, ".config"),
    GIT_CONFIG_GLOBAL: "/dev/null",
  };
}

// The pinned editor appends the first four version characters and "-main.sock".
// macOS reserves one of sun_path's 104 bytes for the terminating NUL.
function fitsCodeSocket(data: string) {
  return Buffer.byteLength(join(data, "1.15-main.sock")) <= 103;
}

function codeDirectory(path: string, create = true) {
  if (!lstatSync(path, { throwIfNoEntry: false })) {
    if (!create) return false;
    check(
      realpathSync(dirname(path)) === dirname(path),
      "Refusing to create a redirected app profile.",
    );
    mkdirSync(path, { mode: 0o700 });
  }
  check(
    lstatSync(path).isDirectory() && realpathSync(path) === path,
    "Refusing to use a redirected app profile: " + path,
  );
  return true;
}

// Called under the app lease. Store a choice, never an absolute path: a
// relocated installation must keep using the same settings and backups.
export function codeUserData(common: string) {
  const parent = join(common, "agent-native");
  const profile = join(parent, "vscode");
  codeDirectory(parent);
  codeDirectory(profile);
  const regular = join(profile, "data");
  const compact = join(common, "an-vscode");
  const choice = join(profile, "user-data.json");
  const saved = lstatSync(choice, { throwIfNoEntry: false })
    ? json(choice, 64)
    : undefined;
  check(
    saved === undefined || saved === "regular" || saved === "compact",
    "Invalid My Code profile selection: " + choice,
  );
  const hasRegular = codeDirectory(regular, false);
  const hasCompact = codeDirectory(compact, false);
  const legacy = hasRegular && readdirSync(regular).length > 0;
  // Setup can stop between creating the compact directory and saving the
  // choice. An unused empty directory is harmless even after a regular reopen.
  const occupied = hasCompact && readdirSync(compact).length > 0;
  check(
    (saved === "compact" ? hasCompact && !legacy : !occupied) &&
      (saved !== "regular" || hasRegular),
    "My Code is installed, but its profile location is ambiguous or missing. Preserve " +
      regular +
      " and " +
      compact +
      " before repairing the install.",
  );
  const short =
    saved === "compact" || (!saved && !legacy && !fitsCodeSocket(regular));
  const data = short ? compact : regular;
  check(
    fitsCodeSocket(data),
    "My Code is installed, but its macOS socket path is too long. " +
      (saved || legacy ? "Keep your existing profile at " + data + ". " : "") +
      "Install a separate copy with --dir <shorter-parent>.",
  );
  codeDirectory(data);
  if (!saved) save(choice, short ? "compact" : "regular");
  return data;
}

export function codeLaunch(
  cwd: string,
  profile: string,
  executable: string,
  env: NodeJS.ProcessEnv,
  data: string,
) {
  const test = env.AN_MOD_TEST_PROFILE === "1";
  if (test) {
    console.error(
      "My Code test profile is on. Using a private home and mock keychain.",
    );
    Object.assign(env, privateHome(join(profile, "home")));
  }
  Object.assign(env, {
    VSCODE_DEV: "1",
    NODE_ENV: "development",
    VSCODE_CLI: "1",
    VSCODE_SKIP_PRELAUNCH: "1",
  });
  return [
    executable,
    cwd,
    "--user-data-dir",
    data,
    "--extensions-dir",
    join(profile, "extensions"),
    "--shared-data-dir",
    join(profile, "shared"),
    "--disable-extension=vscode.vscode-api-tests",
    ...(test ? ["--use-mock-keychain", "--password-store=basic"] : []),
    "--disable-updates",
    "--skip-welcome",
    "--skip-release-notes",
  ];
}

// Name every missing tool at once, before a build that takes minutes.
function checkGhosttyTools(cwd: string, env: NodeJS.ProcessEnv) {
  const output = (program: string, ...args: string[]) => {
    const result = spawnSync(program, args, { cwd, env, encoding: "utf8" });
    return result.status === 0 ? result.stdout.trim() : undefined;
  };
  const missing: string[] = [];
  const xcode = /^Xcode (\d+)/.exec(output("xcodebuild", "-version") ?? "");
  if (Number(xcode?.[1] ?? 0) < 26)
    missing.push("Xcode 26 or later, selected with xcode-select");
  else if (output("xcrun", "metal", "--version") === undefined)
    missing.push(
      "Apple's Metal toolchain. Run xcodebuild -downloadComponent MetalToolchain",
    );
  if (output("zig", "version") !== "0.17.0")
    missing.push("Zig 0.17.0, exactly this version, on your PATH");
  if (output("msgfmt", "--version") === undefined)
    missing.push("gettext. With Homebrew, run brew install gettext");
  check(
    !missing.length,
    "Ghostty Tag can't be built yet. Missing on this Mac:\n" +
      missing.map((tool) => "- " + tool + "\n").join("") +
      "Then run the same command again. Setup steps: https://github.com/BuilderIO/agent-native/blob/main/mods/ghostty/ghostty-tag-agent/README.md",
  );
}

function ghosttyLaunch(
  cwd: string,
  common: string,
  env: NodeJS.ProcessEnv,
  // Builds are keyed by the mods commit, not the folder name, so one stable
  // visible source folder can move between commits and still reuse warm builds.
  commit = basename(cwd),
) {
  check(
    process.platform === "darwin" && process.arch === "arm64",
    "Ghostty Tag requires Apple silicon, full Xcode and Zig 0.17.0.",
  );
  // A stock checkout after removal must never open the user's terminal.
  const project = "macos/Ghostty.xcodeproj";
  check(
    readFileSync(join(cwd, project, "project.pbxproj"), "utf8").includes(
      "PRODUCT_BUNDLE_IDENTIFIER = com.agentnative.ghosttytag;",
    ),
    "No isolated Ghostty build in this checkout. Install ghostty-tag-agent first.",
  );
  const profile = join(common, "agent-native", "ghostty");
  const home = join(profile, "home");
  mkdirSync(home, { recursive: true });
  check(realpathSync(home) === home, "Refusing a redirected Ghostty profile.");
  // Launching from an existing terminal can pass its config and resource paths.
  for (const key of Object.keys(env))
    if (key.startsWith("GHOSTTY_")) delete env[key];
  const products = join(cwd, "macos/build");
  const bundle = join(products, "ReleaseLocal/GhosttyTag.app/Contents");
  const executable = join(bundle, "MacOS/ghostty");
  const marker = join(profile, "built", commit);
  return withLease(common, () => {
    if (existsSync(marker) && existsSync(executable))
      console.error("Reusing the existing Ghostty Tag build. Source: " + cwd);
    if (!existsSync(marker) || !existsSync(executable)) {
      checkGhosttyTools(cwd, env);
      rmSync(marker, { force: true });
      const buildEnv = { ...env, ...privateHome(home) };
      buildStep(cwd, buildEnv, "Building GhosttyKit with Zig 0.17.0", [
        "zig",
        "build",
        "-Doptimize=ReleaseFast",
        "-Demit-macos-app=false",
        "-Dxcframework-target=native",
      ]);
      buildStep(cwd, buildEnv, "Building Ghostty Tag with Xcode", [
        "/usr/bin/xcodebuild",
        "-project",
        project,
        "-scheme",
        "Ghostty",
        "-configuration",
        "ReleaseLocal",
        "-derivedDataPath",
        join(cwd, ".dd"),
        "SYMROOT=" + products,
        "ARCHS=arm64",
        "ONLY_ACTIVE_ARCH=YES",
        "-quiet",
        "build",
      ]);
    }
    const plist = join(bundle, "Info.plist");
    check(
      realpathSync(executable) === executable && realpathSync(plist) === plist,
      "Refusing a redirected Ghostty app.",
    );
    const info = JSON.parse(
      command(cwd, "/usr/bin/plutil", ["-convert", "json", "-o", "-", plist]),
    );
    check(
      info.CFBundleIdentifier === "com.agentnative.ghosttytag" &&
        info.CFBundleName === "GhosttyTag" &&
        info.CFBundleDisplayName === "Ghostty Tag" &&
        info.CFBundleExecutable === "ghostty",
      "Refusing to open a different Ghostty app.",
    );
    // Keep the normal shell and agent login, but isolate the terminal settings.
    const config = join(profile, "config.ghostty");
    if (!existsSync(config)) closeSync(openSync(config, "wx", 0o600));
    check(
      realpathSync(config) === config,
      "Refusing a redirected Ghostty config.",
    );
    if (!existsSync(marker)) save(marker, true);
    // Release builds ignore GHOSTTY_CONFIG_PATH. Read this file and no other.
    return [
      executable,
      "--config-default-files=false",
      "--config-file=" + config,
      "--working-directory=" + process.cwd(),
    ];
  });
}

// The Welcome page draws this shape in the theme's own colour.
const myEditorLogo = `<svg width="96" height="96" viewBox="0 0 96 96" fill="none" xmlns="http://www.w3.org/2000/svg">
<path d="M10 14h32M54 14h14M10 34h76v48H10zM48 26v64" stroke="black" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
`;

// Only the detached launch checkout gets a new identity, so My Editor never shares
// a name, bundle ID, data folder or keychain entry with the person's own Zed.
const zedDataChange = (data: string): [string, string, string] => [
  "zed/src/main.rs",
  "= args.user_data_dir.as_deref() {",
  "= args.user_data_dir.as_deref().or(Some(" + JSON.stringify(data) + ")) {",
];

function zedChanges(data: string): [string, string, string][] {
  return [
    zedDataChange(data),
    // Zed checks at compile time that this matches the program's file name.
    [
      "paths/src/paths.rs",
      'pub const APP_NAME: &str = "Zed";',
      'pub const APP_NAME: &str = "My-Editor";',
    ],
    [
      "release_channel/src/lib.rs",
      'ReleaseChannel::Dev => "Zed Dev",',
      'ReleaseChannel::Dev => "My Editor",',
    ],
    [
      "release_channel/src/lib.rs",
      'ReleaseChannel::Dev => "dev.zed.Zed-Dev",',
      'ReleaseChannel::Dev => "com.agentnative.myeditor",',
    ],
    // A login shell can set ZED_DEVELOPMENT_USE_KEYCHAIN again after launch.
    [
      "zed_credentials_provider/src/zed_credentials_provider.rs",
      "if use_development_provider {",
      'if use_development_provider || paths::APP_NAME == "My-Editor" {',
    ],
    ["zed/Cargo.toml", 'default-run = "zed"', 'default-run = "my-editor"'],
    ["zed/Cargo.toml", '[[bin]]\nname = "zed"', '[[bin]]\nname = "my-editor"'],
    ["zed/src/zed.rs", 'Some("About Zed".into())', 'Some("About".into())'],
    // Zed's own icon isn't ours to show.
    [
      "zed/src/zed.rs",
      "img(self.app_icon.clone()).size_16()",
      "img(self.app_icon.clone()).size_0()",
    ],
    [
      "zed/src/zed/app_menus.rs",
      'name: "Zed".into()',
      'name: "My Editor".into()',
    ],
    ["zed/src/zed/app_menus.rs", '"About Zed"', '"About"'],
    ["zed/src/zed/app_menus.rs", '"Hide Zed"', '"Hide My Editor"'],
    ["zed/src/zed/app_menus.rs", '"Quit Zed"', '"Quit My Editor"'],
    [
      "onboarding/src/onboarding.rs",
      '"Welcome to Zed"',
      '"Welcome to My Editor"',
    ],
    ["workspace/src/welcome.rs", '"Welcome to Zed"', '"Welcome to My Editor"'],
    [
      "workspace/src/welcome.rs",
      '"Welcome back to Zed"',
      '"Welcome back to My Editor"',
    ],
  ];
}

function checkZedProduct(cwd: string, data: string, prepare: boolean) {
  for (const [file, stock, branded] of zedChanges(data)) {
    const path = join(cwd, "crates", file);
    check(realpathSync(path) === path, "Redirected My Editor source file");
    const text = read(path);
    if (prepare && text.includes(stock))
      atomic(
        path,
        text.replace(stock, () => branded),
      );
    else
      check(
        text.includes(branded) && !text.includes(stock),
        "Unexpected My Editor identity in " + file,
      );
  }
  const logo = join(cwd, "assets/images/zed_logo.svg");
  check(realpathSync(logo) === logo, "Redirected My Editor source file");
  if (prepare) atomic(logo, myEditorLogo);
  else check(read(logo) === myEditorLogo, "Unexpected My Editor logo");
}

/** The launcher's version of a Zed file (repo-relative path), or its original text. */
export function brandedZed(file: string, original: string, data: string) {
  if (file === "assets/images/zed_logo.svg") return myEditorLogo;
  let text = original;
  for (const [name, stock, branded] of zedChanges(data))
    if (file === "crates/" + name) text = text.replace(stock, () => branded);
  return text;
}

/**
 * The launcher's version of a file it brands for isolation, or undefined for
 * a file (or app) it never edits. Lets the active-source sync tell its own
 * regenerable branding apart from a person's edits.
 */
export function brandedContent(
  id: string,
  file: string,
  original: string,
  data = "",
) {
  if (id === "vscode" && file === "product.json")
    return brandedProduct(original);
  if (id === "zed") return brandedZed(file, original, data);
  return undefined;
}

const zedPlist = `<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
<key>CFBundleIdentifier</key><string>com.agentnative.myeditor</string>
<key>CFBundleExecutable</key><string>my-editor</string>
<key>CFBundleName</key><string>My Editor</string>
<key>CFBundleDisplayName</key><string>My Editor</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleVersion</key><string>1.33.0</string>
<key>NSHighResolutionCapable</key><true/>
</dict></plist>`;

// The first build peaked at 13 GB, including the source that is already here.
const zedBuildSpace = 13e9;

// Name everything that is missing at once, before a build that takes minutes.
function checkZedTools(cwd: string, env: NodeJS.ProcessEnv, building: boolean) {
  const run = (program: string, ...args: string[]) => {
    const result = spawnSync(program, args, {
      cwd,
      env: { ...env, RUSTUP_AUTO_INSTALL: "0" },
      encoding: "utf8",
    });
    // Without the program, Node returns null instead of its output.
    return result.error
      ? { status: 1, stdout: "", stderr: "" }
      : { status: result.status, stdout: result.stdout, stderr: result.stderr };
  };
  const needed = /channel = "1\.(\d+)/.exec(
    read(join(cwd, "rust-toolchain.toml")),
  )?.[1];
  check(needed, "Expected a Rust version in Zed's rust-toolchain.toml.");
  const missing: string[] = [];
  const cargo = run("cargo", "--version");
  // rustup downloads the version that Zed asks for when the build starts.
  const rustup = cargo.status !== 0 && cargo.stderr.includes("toolchain");
  const found = /^cargo 1\.(\d+)/.exec(cargo.stdout)?.[1];
  if (!rustup && Number(found ?? 0) < Number(needed))
    missing.push(
      "Rust 1." + needed + " or later. Install rustup from https://rustup.rs",
    );
  if (run("xcrun", "--sdk", "macosx", "--show-sdk-path").status !== 0)
    missing.push("Apple's Command Line Tools. Run xcode-select --install");
  if (run("cmake", "--version").status !== 0)
    missing.push("CMake. With Homebrew, run brew install cmake");
  const disk = statfsSync(cwd);
  const free = disk.bavail * disk.bsize;
  // A build that failed halfway already holds part of the space.
  if (!building && free < zedBuildSpace)
    missing.push(
      "Disk space. The build needs 13 GB free, and this Mac has " +
        Math.floor(free / 1e9) +
        " GB",
    );
  check(
    !missing.length,
    "My Editor can't be built yet. Missing on this Mac:\n" +
      missing.map((tool) => "- " + tool + "\n").join("") +
      "Then run the same command again. Setup steps: https://github.com/BuilderIO/agent-native/blob/main/mods/zed/zed-test-screenshot/README.md",
  );
}

// A personal Cargo setting can move the finished program to another folder.
function zedTarget(own: string, env: NodeJS.ProcessEnv) {
  const cargo = env.CARGO_HOME || join(own, ".cargo");
  const personal =
    env.CARGO_BUILD_TARGET ||
    ["config.toml", "config"].some((name) => {
      const file = join(cargo, name);
      return existsSync(file) && /^\s*(build\.)?target\s*=/m.test(read(file));
    });
  return personal ? "aarch64-apple-darwin" : undefined;
}

// Two copies must never write to the same data folder.
function runningZed(profile: string) {
  const list = spawnSync("/bin/ps", ["-axww", "-o", "pid=,command="], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  check(list.status === 0, "Could not check whether My Editor is open.");
  const built = join(profile, "built") + "/";
  const end = "/Contents/MacOS/my-editor";
  for (const line of list.stdout.split("\n")) {
    const match = /^\s*(\d+)\s+(.+)$/.exec(line);
    if (!match) continue;
    const command = match[2];
    if (command?.startsWith(built) && command.includes(end))
      return {
        pid: Number(match[1]),
        executable: command.slice(0, command.indexOf(end) + end.length),
      };
  }
  return undefined;
}

// Only this exact build may receive the handoff. Never report open(1)'s pid.
export function activeZedPid(common: string, commit: string) {
  const running = runningZed(join(common, "agent-native", "zed"));
  const expected = join(
    zedBuild(common, commit),
    "My Editor.app/Contents/MacOS/my-editor",
  );
  return running?.executable === expected ? running.pid : undefined;
}

function zedLaunch(
  cwd: string,
  common: string,
  env: NodeJS.ProcessEnv,
  commit = basename(cwd),
) {
  check(
    process.platform === "darwin" && process.arch === "arm64",
    "My Editor requires a Mac with Apple silicon.",
  );
  const profile = join(common, "agent-native", "zed");
  const home = join(profile, "home");
  const data = join(profile, "data");
  const target = join(profile, "target");
  const app = join(zedBuild(common, commit), "My Editor.app");
  const bundle = join(app, "Contents");
  const executable = join(bundle, "MacOS/my-editor");
  const info = join(bundle, "Info.plist");
  // Launching from a terminal inside Zed can pass that app's own settings.
  for (const key of Object.keys(env))
    if (key.startsWith("ZED_")) delete env[key];
  env.ZED_RELEASE_CHANNEL = "dev";
  return withLease(common, () => {
    const running = runningZed(profile);
    check(
      !running || running.executable === executable,
      "My Editor is open with an earlier set of mods. Save your work, quit it and run the same command again.",
      3,
    );
    const config = join(data, "config");
    for (const path of [home, config, join(bundle, "MacOS")]) {
      mkdirSync(path, { recursive: true });
      check(
        realpathSync(path) === path,
        "Refusing a redirected My Editor profile.",
      );
    }
    // The development sign-in store is a plain file in this folder.
    chmodSync(data, 0o700);
    const settings = join(config, "settings.json");
    if (!existsSync(settings))
      save(settings, { telemetry: { diagnostics: false, metrics: false } });
    if (existsSync(info) && existsSync(executable))
      console.error("Reusing the existing My Editor build. Source: " + cwd);
    // The property list is written last, so it marks a finished build.
    if (!existsSync(info) || !existsSync(executable)) {
      checkZedTools(cwd, env, existsSync(target));
      checkZedProduct(cwd, data, true);
      const own = env.HOME;
      check(own, "Missing home folder");
      const triple = zedTarget(own, env);
      const buildEnv: NodeJS.ProcessEnv = {
        ...env,
        ...privateHome(home),
        RUSTUP_HOME: env.RUSTUP_HOME || join(own, ".rustup"),
        CARGO_HOME: env.CARGO_HOME || join(own, ".cargo"),
        CARGO_TARGET_DIR: target,
        CARGO_INCREMENTAL: "0",
        // Both, or Cargo compiles hundreds of packages twice.
        CARGO_PROFILE_DEV_DEBUG: "0",
        CARGO_PROFILE_DEV_BUILD_OVERRIDE_DEBUG: "0",
      };
      delete buildEnv.CARGO_BUILD_TARGET;
      // Node waits for Cargo, which Control-C stops. Then the files are removed.
      const wait = () => undefined;
      process.on("SIGINT", wait);
      try {
        buildStep(
          cwd,
          buildEnv,
          "Building My Editor. The first build takes about 20 minutes",
          [
            "cargo",
            "build",
            "--locked",
            "--package",
            "zed",
            "--bin",
            "my-editor",
            "--features",
            "gpui_platform/runtime_shaders,util/debug-embed",
            ...(triple ? ["--target", triple] : []),
          ],
        );
      } catch (error) {
        if (error instanceof Stopped)
          rmSync(target, { recursive: true, force: true, maxRetries: 5 });
        throw error;
      } finally {
        process.off("SIGINT", wait);
      }
      rmSync(executable, { force: true });
      copyFileSync(join(target, triple ?? "", "debug/my-editor"), executable);
      atomic(info, zedPlist);
      // Gigabytes that only the build needs. A failed build keeps them.
      rmSync(target, { recursive: true, force: true });
    }
    checkZedProduct(cwd, data, false);
    check(
      realpathSync(executable) === executable && read(info) === zedPlist,
      "Refusing to open a different My Editor app.",
    );
    // macOS brings the open copy to the front.
    if (running) return ["/usr/bin/open", app];
    return [executable, "--user-data-dir", data];
  });
}

// DbGate's own desktop app, built from the modified source and kept on a private profile.
function dbgateLaunch(
  cwd: string,
  common: string,
  env: NodeJS.ProcessEnv,
  commit = basename(cwd),
) {
  check(
    process.platform === "darwin" || process.platform === "linux",
    "DbGate builds require macOS or Linux.",
  );
  const profile = join(common, "agent-native", "dbgate");
  const home = join(profile, "home");
  const data = join(profile, "data");
  const app = join(cwd, "app");
  const marker = join(app, ".agent-native-built");
  const electron = join(
    app,
    "node_modules/electron/dist",
    process.platform === "darwin"
      ? "Electron.app/Contents/MacOS/Electron"
      : "electron",
  );
  return withLease(common, () => {
    for (const path of [home, data]) mkdirSync(path, { recursive: true });
    if (!existsSync(marker) || read(marker) !== commit) {
      const build = { ...env, HOME: home };
      const install = [
        "yarn",
        "install",
        "--frozen-lockfile",
        "--ignore-engines",
      ];
      const label = "Building DbGate. The first build takes a few minutes";
      buildStep(cwd, build, label, install);
      buildStep(cwd, build, label, ["yarn", "plugins:copydist"]);
      buildStep(app, build, label, install);
      buildStep(app, build, label, [
        "node",
        "node_modules/electron/install.js",
      ]);
      buildStep(cwd, build, label, ["yarn", "build:app:local"]);
      atomic(marker, commit);
    }
    env.HOME = home;
    env.USAGE_ANALYTICS = "false";
    delete env.ELECTRON_RUN_AS_NODE;
    delete env.DEVMODE;
    return [electron, app, "--user-data-dir", data];
  });
}

// VS Code hands the launch to the instance serving this profile. A socket
// file alone can be stale after a crash, so check for a listener without
// sending a command or changing the running window.
async function checkCodeClosed(data: string) {
  for (const entry of readdirSync(data, { withFileTypes: true })) {
    if (!entry.isSocket() || !/^\d\.\d\d-main\.sock$/.test(entry.name))
      continue;
    const running = await new Promise<boolean>((resolve, reject) => {
      const socket = createConnection(join(data, entry.name));
      socket.once("connect", () => {
        socket.destroy();
        resolve(true);
      });
      socket.once("error", (error: NodeJS.ErrnoException) => {
        if (error.code === "ECONNREFUSED" || error.code === "ENOENT")
          resolve(false);
        else reject(error);
      });
    });
    check(
      !running,
      "Quit My Code and open it again to see your changes. Your open window was left untouched.",
      1,
    );
  }
}

export async function nativeLaunch(
  id: string,
  cwd: string,
  common: string,
  env: NodeJS.ProcessEnv,
  commit = basename(cwd),
) {
  if (id === "ghostty") return ghosttyLaunch(cwd, common, env, commit);
  if (id === "zed") return zedLaunch(cwd, common, env, commit);
  if (id === "dbgate") return dbgateLaunch(cwd, common, env, commit);
  check(
    id === "vscode" && process.platform === "darwin",
    "VS Code builds require macOS.",
  );
  // Portable and app-data variables override even explicit CLI paths.
  for (const key of Object.keys(env))
    if (/^(VSCODE_|CURSOR_)/.test(key)) delete env[key];
  const profile = join(common, "agent-native", id);
  codeDirectory(join(common, "agent-native"));
  const name = codeIdentity.nameLong;
  const bundle = join(cwd, ".build/electron", name + ".app", "Contents");
  const executable = join(bundle, "MacOS", codeIdentity.nameShort);
  const marker = join(profile, "built", commit);
  const ready = () =>
    existsSync(executable) &&
    existsSync(join(cwd, "out/main.js")) &&
    existsSync(join(cwd, "node_modules"));
  return withAsyncLease(common, async () => {
    const data = codeUserData(common);
    await checkCodeClosed(data);
    const folders = ["home", "extensions", "shared", "built"].map((name) =>
      join(profile, name),
    );
    for (const path of folders) codeDirectory(path);
    if (existsSync(marker) && ready())
      console.error("Reusing the existing My Code build. Source: " + cwd);
    if (!existsSync(marker) || !ready()) {
      checkCodeProduct(cwd, true);
      rmSync(marker, { force: true });
      console.error("Building My Code. The first build takes several minutes.");
      buildCode(cwd, { ...env, ...privateHome(join(profile, "home")) });
      check(
        ready(),
        "Build finished without the expected app at " + executable,
        1,
      );
    }
    checkCodeProduct(cwd);
    check(
      realpathSync(executable) === executable,
      "Refusing to launch a redirected My Code binary.",
    );
    const info = JSON.parse(
      command(cwd, "/usr/bin/plutil", [
        "-convert",
        "json",
        "-o",
        "-",
        join(bundle, "Info.plist"),
      ]),
    );
    check(
      info.CFBundleName === name &&
        info.CFBundleIdentifier === codeIdentity.darwinBundleIdentifier &&
        (!info.CFBundleDisplayName || info.CFBundleDisplayName === name),
      "Refusing to open My Code. The built app has a different name or bundle ID.",
    );
    // A build can take minutes. Recheck the paths before passing them to Electron.
    for (const path of [data, ...folders])
      check(codeDirectory(path, false), "My Code profile disappeared: " + path);
    if (!existsSync(marker)) save(marker, true);
    return codeLaunch(cwd, profile, executable, env, data);
  });
}
