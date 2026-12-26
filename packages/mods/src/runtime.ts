import { spawnSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import {
  closeSync,
  constants,
  existsSync,
  fstatSync,
  lstatSync,
  mkdirSync,
  openSync,
  readFileSync,
  readdirSync,
  realpathSync,
  renameSync,
  rmdirSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { homedir, hostname } from "node:os";
import { dirname, join, resolve } from "node:path";

export class Failure extends Error {
  code: number;
  details: Record<string, unknown>;
  constructor(
    code: number,
    message: string,
    details: Record<string, unknown> = {},
  ) {
    super(message);
    this.code = code;
    this.details = details;
  }
}
export function check(ok: unknown, message: string, code = 2): asserts ok {
  if (!ok) throw new Failure(code, message);
}
export function shellQuote(s: string) {
  return "'" + s.replaceAll("'", "'\\''") + "'";
}
export const hash = (data: string | Buffer) =>
  createHash("sha256").update(data).digest("hex");
export const oid = (s: string) =>
  typeof s === "string" && /^[0-9a-f]{40}$/.test(s);
export const slug = (s: string) =>
  typeof s === "string" && /^[a-z0-9][a-z0-9-]{0,99}$/.test(s);
export const repoName = (s: string) =>
  typeof s === "string" && /^[\w-][\w.-]*\/[\w-][\w.-]*$/.test(s);
export const appHome = (dir?: string) =>
  resolve(
    dir ||
      process.env.AGENT_NATIVE_APPS_DIR ||
      join(homedir(), ".agent-native/apps"),
  );
export const stateHome = () => join(homedir(), ".agent-native/mods");
export function read(path: string, limit = 2 * 1024 * 1024) {
  const stat = lstatSync(path);
  check(
    stat.isFile() && stat.size <= limit,
    "Expected bounded regular file: " + path,
  );
  const bytes = readFileSync(path);
  check(bytes.length === stat.size, "File changed during read", 3);
  return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(
    bytes,
  );
}
export function json(path: string, limit = 16 * 1024 * 1024) {
  try {
    return JSON.parse(read(path, limit));
  } catch (e) {
    if (e instanceof SyntaxError)
      throw new Failure(2, "Invalid JSON in " + path);
    throw e;
  }
}
export function atomic(file: string, data: string) {
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
  const tmp = file + "." + randomUUID();
  writeFileSync(tmp, data, { flag: "wx", mode: 0o600 });
  renameSync(tmp, file);
}
export const save = (file: string, data: unknown) =>
  atomic(file, JSON.stringify(data, null, 2) + "\n");
export function command(
  cwd: string,
  program: string,
  args: string[],
  options: {
    input?: string | undefined;
    index?: string | undefined;
    env?: NodeJS.ProcessEnv;
  } = {},
) {
  const { input, index } = options;
  const env = { ...(options.env ?? process.env) };
  for (const name of [
    "GIT_DIR",
    "GIT_INDEX_FILE",
    "GIT_WORK_TREE",
    "GIT_COMMON_DIR",
    "GIT_OBJECT_DIRECTORY",
    "GIT_ALTERNATE_OBJECT_DIRECTORIES",
  ])
    delete env[name];
  if (index) env.GIT_INDEX_FILE = index;
  env.GIT_TERMINAL_PROMPT = "0";
  if (program === "git") env.LC_ALL = "C";
  env.GIT_OPTIONAL_LOCKS = "0";
  const result = spawnSync(program, args, {
    cwd,
    env,
    input,
    encoding: "utf8",
    maxBuffer: 16 * 1024 * 1024,
    windowsHide: true,
  });
  if (result.error) throw result.error;
  if (result.status !== 0)
    throw new Failure(
      1,
      result.stderr.trim().replace(/(https?:\/\/)[^/\s]*@/g, "$1") ||
        program + " failed",
    );
  return result.stdout;
}
export const git = (
  cwd: string,
  args: string[],
  input?: string,
  index?: string,
) => command(cwd, "git", args, { input, index }).trimEnd();
export function rootOf(dir: string) {
  const root = realpathSync(git(dir, ["rev-parse", "--show-toplevel"]));
  const common = realpathSync(
    git(root, ["rev-parse", "--path-format=absolute", "--git-common-dir"]),
  );
  assertCliPath(root);
  assertCliPath(common);
  return { root, common };
}
export function assertCliPath(path: string) {
  check(
    !/(?:^|[\\/])(?:launcher-packages|\.agent-native-desktop|\.t3[\\/]userdata)(?:[\\/]|$)/i.test(
      path,
    ),
    "Desktop owns this checkout",
  );
}
function boot() {
  if (process.platform === "linux")
    return readFileSync("/proc/sys/kernel/random/boot_id", "utf8").trim();
  if (process.platform === "darwin")
    return command("/", "/usr/sbin/sysctl", ["-n", "kern.boottime"]).trim();
  return null;
}
function releaseVerifiedLeaseDir(
  parentDir: string,
  dirName: string,
  expectedDir: { dev: bigint; ino: bigint },
  expectedOwner: { dev: bigint; ino: bigint },
) {
  try {
    const parentStat = lstatSync(parentDir);
    if (
      parentStat.isSymbolicLink() ||
      !parentStat.isDirectory() ||
      realpathSync(parentDir) !== parentDir
    )
      return;
    const dirPath = join(parentDir, dirName);
    const dirStat = lstatSync(dirPath, { bigint: true });
    if (
      dirStat.isSymbolicLink() ||
      !dirStat.isDirectory() ||
      dirStat.dev !== expectedDir.dev ||
      dirStat.ino !== expectedDir.ino
    )
      return;
    const entries = readdirSync(dirPath);
    if (entries.length !== 1 || entries[0] !== "owner") return;
    const ownerPath = join(dirPath, "owner");
    const ownerStat = lstatSync(ownerPath, { bigint: true });
    if (
      ownerStat.isSymbolicLink() ||
      !ownerStat.isFile() ||
      ownerStat.dev !== expectedOwner.dev ||
      ownerStat.ino !== expectedOwner.ino ||
      ownerStat.nlink !== 1n
    )
      return;
    unlinkSync(ownerPath);
    const afterStat = lstatSync(dirPath, { bigint: true });
    if (
      afterStat.isSymbolicLink() ||
      !afterStat.isDirectory() ||
      afterStat.dev !== expectedDir.dev ||
      afterStat.ino !== expectedDir.ino
    )
      return;
    rmdirSync(dirPath);
  } catch {
    // coercion-ok: preserve lease directory and any unexpected contents if verification fails
  }
}

// Publish a populated directory. A contender cannot rename over a nonempty lease.
function acquireLease(common: string) {
  const commonAbs = resolve(common);
  const commonReal = realpathSync(commonAbs);
  check(
    !lstatSync(commonAbs).isSymbolicLink() && commonReal === commonAbs,
    "Refusing to acquire lease in redirected repository.",
    3,
  );
  const parent = join(commonReal, "agent-native");
  try {
    lstatSync(parent);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    mkdirSync(parent, { mode: 0o700 });
  }
  check(
    !lstatSync(parent).isSymbolicLink() &&
      lstatSync(parent).isDirectory() &&
      realpathSync(parent) === parent,
    "Refusing to acquire lease in redirected agent-native folder.",
    3,
  );
  const lock = join(parent, "writer"),
    id = randomUUID(),
    staging = join(parent, id);
  mkdirSync(staging, { mode: 0o700 });
  const stagingStat = lstatSync(staging, { bigint: true });
  check(
    !stagingStat.isSymbolicLink() && stagingStat.isDirectory(),
    "Cannot verify lease staging directory",
    3,
  );
  const leaseDirIdentity = { dev: stagingStat.dev, ino: stagingStat.ino };
  const owner = { id, pid: process.pid, host: hostname(), boot: boot() };
  let ownerFd: number | undefined;
  let ownerIdentity: { dev: bigint; ino: bigint };
  try {
    ownerFd = openSync(
      join(staging, "owner"),
      constants.O_CREAT |
        constants.O_EXCL |
        constants.O_WRONLY |
        constants.O_NOFOLLOW,
      0o600,
    );
    const fdStat = fstatSync(ownerFd, { bigint: true });
    check(fdStat.isFile(), "Cannot verify lease owner file", 3);
    ownerIdentity = { dev: fdStat.dev, ino: fdStat.ino };
    writeFileSync(ownerFd, JSON.stringify(owner, null, 2) + "\n");
  } finally {
    if (ownerFd !== undefined) {
      try {
        closeSync(ownerFd);
      } catch {
        // coercion-ok: ignore close failure on lease owner descriptor
      }
    }
  }
  const isStrictEnoent = (p: string) => {
    try {
      lstatSync(p);
      return false;
    } catch (err) {
      return (err as NodeJS.ErrnoException).code === "ENOENT";
    }
  };
  const current = () => json(join(lock, "owner"));
  let acquired = false;
  try {
    let occupied = false;
    // Never overwrite a preexisting empty writer/ directory; require strict ENOENT first.
    if (isStrictEnoent(lock)) {
      try {
        renameSync(staging, lock);
        acquired = true;
      } catch (e) {
        if (!existsSync(lock)) throw e;
        occupied = true;
      }
    } else {
      occupied = true;
    }
    if (occupied) {
      let dead = false;
      try {
        const old = current();
        if (
          old.host === owner.host &&
          old.boot &&
          old.boot === owner.boot &&
          Number.isSafeInteger(old.pid) &&
          old.pid > 0
        ) {
          try {
            process.kill(old.pid, 0);
          } catch (err) {
            dead = (err as NodeJS.ErrnoException).code === "ESRCH";
          }
        }
        if (dead) {
          // All contenders for a dead generation use the same destination.
          check(/^[\da-f-]{36}$/.test(old.id), "Unknown lease", 3);
          const retired = join(parent, "dead-" + old.id);
          if (isStrictEnoent(retired) && current().id === old.id) {
            renameSync(lock, retired);
            if (isStrictEnoent(lock)) {
              renameSync(staging, lock);
              acquired = true;
            }
          }
        }
      } catch {
        // coercion-ok: treat unreadable or mismatched lease owner as live
        dead = false;
      }
      if (!acquired)
        throw new Failure(
          3,
          "Repository is busy or its lease cannot be verified",
        );
    }
  } finally {
    if (!acquired) {
      releaseVerifiedLeaseDir(parent, id, leaseDirIdentity, ownerIdentity);
    }
  }
  return {
    id,
    directory: lock,
    directoryIdentity: leaseDirIdentity,
    release() {
      try {
        const lockStat = lstatSync(lock, { bigint: true });
        if (
          lockStat.isSymbolicLink() ||
          !lockStat.isDirectory() ||
          lockStat.dev !== leaseDirIdentity.dev ||
          lockStat.ino !== leaseDirIdentity.ino
        )
          return;
        const entries = readdirSync(lock);
        if (entries.length !== 1 || entries[0] !== "owner") return;
        const ownerStat = lstatSync(join(lock, "owner"), { bigint: true });
        if (
          ownerStat.isSymbolicLink() ||
          !ownerStat.isFile() ||
          ownerStat.dev !== ownerIdentity.dev ||
          ownerStat.ino !== ownerIdentity.ino ||
          ownerStat.nlink !== 1n
        )
          return;
        if (current().id !== id) return;
        try {
          lstatSync(staging);
          return;
        } catch (err) {
          if ((err as NodeJS.ErrnoException).code !== "ENOENT") return;
        }
        renameSync(lock, staging);
        releaseVerifiedLeaseDir(parent, id, leaseDirIdentity, ownerIdentity);
      } catch {
        // coercion-ok: preserve lease directory and unexpected contents on release verification failure
      }
    },
  };
}
export function withLease<T>(
  common: string,
  fn: (
    id: string,
    directory: string,
    directoryIdentity: { dev: bigint; ino: bigint },
  ) => T,
) {
  const lease = acquireLease(common);
  try {
    return fn(lease.id, lease.directory, lease.directoryIdentity);
  } finally {
    lease.release();
  }
}
export async function withAsyncLease<T>(common: string, fn: () => Promise<T>) {
  const lease = acquireLease(common);
  try {
    return await fn();
  } finally {
    lease.release();
  }
}

// Git reports detached HEAD during a rebase or bisect, even though the
// operation still owns a branch. Its state is local to each worktree.
function branchInUse(common: string, ref: string) {
  const linked = join(common, "worktrees");
  const dirs = [common];
  if (lstatSync(linked, { throwIfNoEntry: false }))
    for (const id of readdirSync(linked)) dirs.push(join(linked, id));
  return dirs.some((dir) => {
    const state = (file: string) => {
      const path = join(dir, file);
      return lstatSync(path, { throwIfNoEntry: false }) && read(path).trimEnd();
    };
    return (
      state("rebase-merge/head-name") === ref ||
      state("rebase-apply/head-name") === ref ||
      state("rebase-merge/update-refs")?.split("\n").includes(ref) ||
      state("BISECT_START") === ref.slice("refs/heads/".length)
    );
  });
}

export function checkoutMatches(
  root: string,
  head: string,
  branch: string,
  ref: string,
) {
  return (
    git(root, ["rev-parse", "HEAD"]) === head &&
    git(root, ["rev-parse", "--abbrev-ref", "HEAD"]) === branch &&
    !git(root, ["worktree", "list", "--porcelain", "-z"])
      .split("\0")
      .includes("branch " + ref) &&
    !branchInUse(
      git(root, ["rev-parse", "--path-format=absolute", "--git-common-dir"]),
      ref,
    )
  );
}
