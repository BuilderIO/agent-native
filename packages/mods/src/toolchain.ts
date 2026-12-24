import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { delimiter, isAbsolute, join } from "node:path";

import { stateHome, command, Failure, check } from "./runtime.ts";

export function toolEnvironment(
  pinned: string,
  manager: "yarn" | "pnpm",
  release: string,
  retry: string,
) {
  const home = stateHome();
  mkdirSync(home, { recursive: true });
  function version(program: string, env: NodeJS.ProcessEnv) {
    // Probe the executable itself, even when the parent workspace pins another pnpm.
    const result = spawnSync(program, ["--version"], {
      cwd: home,
      env:
        program === "pnpm" ? { ...env, pnpm_config_pm_on_fail: "ignore" } : env,
      encoding: "utf8",
      timeout: 10000,
    });
    return result.status === 0 ? result.stdout.trim() : undefined;
  }
  if (
    version("node", process.env)?.startsWith(
      "v" + pinned.split(".")[0] + ".",
    ) &&
    version(manager, process.env) === release
  )
    return { ...process.env };
  const { platform, arch } = process;
  check(
    (platform === "darwin" || platform === "linux") &&
      (arch === "arm64" || arch === "x64"),
    retry,
    1,
  );
  const node =
    platform === "darwin" && arch === "arm64"
      ? "node-bin-darwin-arm64"
      : `node-${platform}-${arch}`;

  // Resolve outside the checkout so neither .npmrc nor its local executables
  // participate. Reuse just npm's bin directory in the app's child processes.
  let bin;
  try {
    bin = command(home, "npm", [
      "exec",
      "--yes",
      "--prefer-offline",
      "--ignore-scripts",
      "--package=" + node + "@" + pinned,
      "--package=" + manager + "@" + release,
      "--",
      "node",
      "-p",
      "process.env.PATH",
    ])
      .trim()
      .split(delimiter)[0];
  } catch (error) {
    throw new Failure(1, retry, {
      npmCode: (error as NodeJS.ErrnoException).code,
    });
  }
  check(bin && isAbsolute(bin), retry, 1);
  const env = { ...process.env, PATH: bin + delimiter + process.env.PATH };
  // npm skipped every install script. pnpm needs its own: until it links the
  // native binary, macOS cannot spawn pnpm and pnpm cannot find its node-gyp.
  const setup = join(bin, "..", "pnpm", "install.js");
  if (manager === "pnpm" && existsSync(setup))
    check(
      spawnSync(join(bin, "node"), [setup], { cwd: home, env }).status === 0,
      retry,
      1,
    );
  check(
    version("node", env) === "v" + pinned && version(manager, env) === release,
    retry,
    1,
  );
  return env;
}
