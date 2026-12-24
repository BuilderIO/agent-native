import { spawnSync } from "node:child_process";
import {
  chmodSync,
  closeSync,
  copyFileSync,
  realpathSync,
  existsSync,
  fstatSync,
  mkdirSync,
  openSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { basename, join } from "node:path";

import {
  atomic,
  check,
  command,
  Failure,
  json,
  read,
  save,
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

export function codeLaunch(
  cwd: string,
  profile: string,
  executable: string,
  env: NodeJS.ProcessEnv,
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
    join(profile, "data"),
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

function ghosttyLaunch(cwd: string, common: string, env: NodeJS.ProcessEnv) {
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
  const marker = join(profile, "built", basename(cwd));
  return withLease(common, () => {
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

// Only the detached launch checkout gets a new identity, so My Zed never shares
// a name, bundle ID, data folder or keychain entry with the person's own Zed.
function checkZedProduct(cwd: string, prepare: boolean) {
  const changes = [
    // Zed checks at compile time that this matches the program's file name.
    [
      "paths/src/paths.rs",
      'pub const APP_NAME: &str = "Zed";',
      'pub const APP_NAME: &str = "My-Zed";',
    ],
    [
      "release_channel/src/lib.rs",
      'ReleaseChannel::Dev => "Zed Dev",',
      'ReleaseChannel::Dev => "My Zed",',
    ],
    [
      "release_channel/src/lib.rs",
      'ReleaseChannel::Dev => "dev.zed.Zed-Dev",',
      'ReleaseChannel::Dev => "com.agentnative.myzed",',
    ],
    // A login shell can set ZED_DEVELOPMENT_USE_KEYCHAIN again after launch.
    [
      "zed_credentials_provider/src/zed_credentials_provider.rs",
      "if use_development_provider {",
      'if use_development_provider || paths::APP_NAME == "My-Zed" {',
    ],
    ["zed/Cargo.toml", 'default-run = "zed"', 'default-run = "my-zed"'],
    ["zed/Cargo.toml", '[[bin]]\nname = "zed"', '[[bin]]\nname = "my-zed"'],
  ] as const;
  for (const [file, stock, branded] of changes) {
    const path = join(cwd, "crates", file);
    check(realpathSync(path) === path, "Redirected My Zed source file");
    const text = read(path);
    if (prepare && text.includes(stock))
      atomic(path, text.replace(stock, branded));
    else
      check(
        text.includes(branded) && !text.includes(stock),
        "Unexpected My Zed identity in " + file,
      );
  }
}

const zedPlist = `<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
<key>CFBundleIdentifier</key><string>com.agentnative.myzed</string>
<key>CFBundleExecutable</key><string>my-zed</string>
<key>CFBundleName</key><string>My Zed</string>
<key>CFBundleDisplayName</key><string>My Zed</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleVersion</key><string>1.33.0</string>
<key>NSHighResolutionCapable</key><true/>
</dict></plist>`;

// Name every missing tool at once, before a build that takes minutes.
function checkZedTools(cwd: string, env: NodeJS.ProcessEnv) {
  const run = (program: string, ...args: string[]) =>
    spawnSync(program, args, {
      cwd,
      env: { ...env, RUSTUP_AUTO_INSTALL: "0" },
      encoding: "utf8",
    });
  const needed = /channel = "1\.(\d+)/.exec(
    read(join(cwd, "rust-toolchain.toml")),
  )?.[1];
  check(needed, "Expected a Rust version in Zed's rust-toolchain.toml.");
  const missing: string[] = [];
  const cargo = run("cargo", "--version");
  // rustup downloads the version that Zed asks for when the build starts.
  const rustup = cargo.status !== 0 && /toolchain/.test(cargo.stderr ?? "");
  const found = /^cargo 1\.(\d+)/.exec(cargo.stdout ?? "")?.[1];
  if (!rustup && Number(found ?? 0) < Number(needed))
    missing.push(
      "Rust 1." + needed + " or later. Install rustup from https://rustup.rs",
    );
  if (run("xcrun", "--sdk", "macosx", "--show-sdk-path").status !== 0)
    missing.push("Apple's Command Line Tools. Run xcode-select --install");
  if (run("cmake", "--version").status !== 0)
    missing.push("CMake. With Homebrew, run brew install cmake");
  check(
    !missing.length,
    "My Zed can't be built yet. Missing on this Mac:\n" +
      missing.map((tool) => "- " + tool + "\n").join("") +
      "Then run the same command again. Setup steps: https://github.com/BuilderIO/agent-native/blob/main/mods/zed/zed-test-screenshot/README.md",
  );
}

function zedLaunch(cwd: string, common: string, env: NodeJS.ProcessEnv) {
  check(
    process.platform === "darwin" && process.arch === "arm64",
    "My Zed requires a Mac with Apple silicon.",
  );
  const profile = join(common, "agent-native", "zed");
  const home = join(profile, "home");
  const data = join(profile, "data");
  const target = join(profile, "target");
  const bundle = join(profile, "built", basename(cwd), "My Zed.app/Contents");
  const executable = join(bundle, "MacOS/my-zed");
  const info = join(bundle, "Info.plist");
  // Launching from a terminal inside Zed can pass that app's own settings.
  for (const key of Object.keys(env))
    if (key.startsWith("ZED_")) delete env[key];
  env.ZED_RELEASE_CHANNEL = "dev";
  return withLease(common, () => {
    for (const path of [home, data, join(bundle, "MacOS")]) {
      mkdirSync(path, { recursive: true });
      check(realpathSync(path) === path, "Refusing a redirected Zed profile.");
    }
    // Zed's development sign-in store is a plain file in this folder.
    chmodSync(data, 0o700);
    // The property list is written last, so it marks a finished build.
    if (!existsSync(info) || !existsSync(executable)) {
      checkZedTools(cwd, env);
      checkZedProduct(cwd, true);
      const own = env.HOME;
      check(own, "Missing home folder");
      buildStep(
        cwd,
        {
          ...env,
          ...privateHome(home),
          RUSTUP_HOME: env.RUSTUP_HOME || join(own, ".rustup"),
          CARGO_HOME: env.CARGO_HOME || join(own, ".cargo"),
          CARGO_TARGET_DIR: target,
          CARGO_INCREMENTAL: "0",
          // Both, or Cargo compiles hundreds of packages twice.
          CARGO_PROFILE_DEV_DEBUG: "0",
          CARGO_PROFILE_DEV_BUILD_OVERRIDE_DEBUG: "0",
        },
        "Building My Zed. The first build takes a while",
        [
          "cargo",
          "build",
          "--locked",
          "--package",
          "zed",
          "--bin",
          "my-zed",
          "--features",
          "gpui_platform/runtime_shaders,util/debug-embed",
        ],
      );
      rmSync(executable, { force: true });
      copyFileSync(join(target, "debug/my-zed"), executable);
      atomic(info, zedPlist);
      // Gigabytes that only the build needs. A failed build keeps them.
      rmSync(target, { recursive: true, force: true });
    }
    checkZedProduct(cwd, false);
    check(
      realpathSync(executable) === executable && read(info) === zedPlist,
      "Refusing to open a different Zed app.",
    );
    return [executable, "--user-data-dir", data];
  });
}

export function nativeLaunch(
  id: string,
  cwd: string,
  common: string,
  env: NodeJS.ProcessEnv,
) {
  if (id === "ghostty") return ghosttyLaunch(cwd, common, env);
  if (id === "zed") return zedLaunch(cwd, common, env);
  check(
    id === "vscode" && process.platform === "darwin",
    "VS Code builds require macOS.",
  );
  // Portable and app-data variables override even explicit CLI paths.
  for (const key of Object.keys(env))
    if (/^(VSCODE_|CURSOR_)/.test(key)) delete env[key];
  const profile = join(common, "agent-native", id);
  for (const folder of ["home", "data", "extensions", "shared"]) {
    const path = join(profile, folder);
    mkdirSync(path, { recursive: true });
    check(
      realpathSync(path) === path,
      "Refusing to use a redirected app profile.",
    );
  }
  const name = codeIdentity.nameLong;
  const bundle = join(cwd, ".build/electron", name + ".app", "Contents");
  const executable = join(bundle, "MacOS", codeIdentity.nameShort);
  const marker = join(profile, "built", basename(cwd));
  const ready = () =>
    existsSync(executable) &&
    existsSync(join(cwd, "out/main.js")) &&
    existsSync(join(cwd, "node_modules"));
  return withLease(common, () => {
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
    if (!existsSync(marker)) save(marker, true);
    return codeLaunch(cwd, profile, executable, env);
  });
}
