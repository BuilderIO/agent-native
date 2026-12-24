import { spawnSync } from "node:child_process";
import {
  closeSync,
  realpathSync,
  existsSync,
  fstatSync,
  mkdirSync,
  openSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { basename, join } from "node:path";

import { check, command, Failure, json, save, withLease } from "./runtime.ts";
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

export function nativeLaunch(
  id: string,
  cwd: string,
  common: string,
  env: NodeJS.ProcessEnv,
) {
  if (id === "ghostty") return ghosttyLaunch(cwd, common, env);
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
