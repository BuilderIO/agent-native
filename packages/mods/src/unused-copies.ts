import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  readlinkSync,
  realpathSync,
  renameSync,
  rmdirSync,
  rmSync,
  statSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { homedir, hostname } from "node:os";
import { basename, dirname, isAbsolute, join } from "node:path";

import { brandedFigCraft } from "./figcraft.ts";
import { brandedProduct, zedBuild } from "./native.ts";
import {
  check,
  command,
  git,
  json,
  oid,
  read,
  rootOf,
  save,
  withLease,
} from "./runtime.ts";

const launchFolder = (common: string) => join(common, "agent-native", "launch");
const recordFile = (common: string, commit: string) =>
  join(common, "agent-native", "launch-owners", commit + ".json");
const openFolder = (common: string) =>
  join(common, "agent-native", "launch-open");

// A folder keeps its inode and birth time when it moves within one disk. The disk's own number
// can change after a restart, so it is compared with the repository's instead of being saved.
function identity(path: string) {
  const { ino, birthtimeNs } = lstatSync(path, { bigint: true });
  return ino + ":" + birthtimeNs;
}

// Git writes HEAD before it finishes populating a checkout. Keep the working
// tree off the launch path until Git has finished, including checkout hooks.
export function prepareLaunchCopy(
  root: string,
  destination: string,
  commit: string,
) {
  const parent = dirname(destination);
  mkdirSync(parent, { recursive: true });
  const staging = mkdtempSync(join(parent, ".an-mod-"));
  const checkout = join(staging, basename(destination));
  try {
    git(root, ["worktree", "add", "--detach", checkout, commit]);
    check(!existsSync(destination), "Another checkout is already here", 3);
    // A trashed copy may still be registered under the missing destination.
    git(root, ["worktree", "move", "--force", checkout, destination]);
  } finally {
    // Never remove a checkout with files left by a failed or interrupted Git.
    if (!existsSync(checkout)) rmdirSync(staging);
  }
}

/** Create or reuse the detached copy an app is built and opened from. */
export function launchCopy(root: string, commit: string) {
  const { common } = rootOf(root);
  const cwd = join(launchFolder(common), commit);
  // Tells a cleanup that this process is building or opening the copy. The cleanup looks for it just
  // before and just after a move, so opening an app never has to wait for the repository's lease.
  const open = join(openFolder(common), commit + "." + randomUUID());
  save(open, { pid: process.pid, host: hostname() });
  process.once("exit", () => rmSync(open, { force: true }));
  if (!existsSync(cwd)) {
    prepareLaunchCopy(root, cwd, commit);
    save(recordFile(common, commit), { path: cwd, identity: identity(cwd) });
  }
  check(
    realpathSync(cwd) === cwd &&
      rootOf(cwd).common === common &&
      git(cwd, ["rev-parse", "HEAD"]) === commit,
    "Launch checkout changed",
    3,
  );
  return cwd;
}

export function alive(pid: number) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code !== "ESRCH";
  }
}

function opening(common: string, commit: string) {
  const folder = openFolder(common);
  if (!existsSync(folder)) return false;
  return readdirSync(folder).some((name) => {
    if (!name.startsWith(commit + ".")) return false;
    const { pid, host } = json(join(folder, name));
    return (
      host !== hostname() || !Number.isSafeInteger(pid) || pid < 1 || alive(pid)
    );
  });
}

/**
 * Read `ps -o pid=,uid=,stat=`. It has no command text, so nothing a program calls itself can
 * imitate a row. Returns this user's running processes, or undefined if any line is unclear.
 * This process counts too, because its output can be redirected into the copy.
 */
export function processTable(text: string, self: number, uid: number) {
  if (!text.endsWith("\n")) return undefined;
  const seen = new Set<number>();
  const mine: number[] = [];
  for (const line of text.slice(0, -1).split("\n")) {
    // macOS shows the user "nobody" as -2.
    const row = /^\s*(\d+)\s+(-?\d+)\s+([A-Z][A-Za-z<>+]*)\s*$/.exec(line);
    const [, id, user, state = ""] = row ?? [];
    const pid = Number(id);
    if (!state || !Number.isSafeInteger(pid) || seen.has(pid)) return undefined;
    seen.add(pid);
    // "l" means other threads of an ended main thread may still run.
    const ended = state.startsWith("Z") && !state.includes("l");
    if (Number(user) === uid && !ended) mine.push(pid);
  }
  return seen.has(self) ? mine : undefined;
}

const lsofError =
  /\s\((?:readlink|l?stat|unknown|permission denied|operation not permitted|no such file|revoked|error)/i;

/** Read `lsof -F pn`. Every process must show a folder and a program, or have ended. */
export function openPaths(
  text: string,
  pids: number[],
  running: (pid: number) => boolean = alive,
) {
  const found = new Map(pids.map((id) => [id, { cwd: 0, txt: 0, bad: 0 }]));
  const paths: string[] = [];
  let pid = 0;
  let kind = "";
  for (const line of text.split("\n")) {
    const value = line.slice(1);
    if (line[0] === "p") {
      pid = Number(value);
      if (!found.has(pid)) found.set(pid, { cwd: 0, txt: 0, bad: 0 });
    } else if (line[0] === "f") kind = value;
    else if (line[0] === "n") {
      const seen = found.get(pid);
      if (!seen) return undefined;
      // lsof puts the reason it could not read a path where the path belongs.
      const needed = kind === "cwd" || kind === "txt" ? kind : undefined;
      if (lsofError.test(value) || (needed && !value.startsWith("/")))
        seen.bad++;
      else if (needed) seen[needed]++;
      paths.push(value);
    } else if (line) return undefined;
  }
  for (const [id, { cwd, txt, bad }] of found)
    if ((!cwd || !txt || bad) && running(id)) return undefined;
  return paths;
}

/** Every path that this user's programs run or have open, as text to search. Undefined means it is not certain. */
function programsNow(): string | undefined {
  const run = (program: string, args: string[]) => {
    const result = spawnSync(program, args, {
      encoding: "utf8",
      env: { ...process.env, LC_ALL: "C" },
      maxBuffer: 64 * 1024 * 1024,
    });
    return result.error || result.status !== 0 ? undefined : result.stdout;
  };
  const uid = process.getuid?.();
  if (uid === undefined || !["darwin", "linux"].includes(process.platform))
    return;
  const ps = existsSync("/bin/ps") ? "/bin/ps" : "/usr/bin/ps";
  const table = run(ps, ["-A", "-o", "pid=,uid=,stat="]);
  const pids = table && processTable(table, process.pid, uid);
  // Searched as one text, so a command with line breaks needs no parsing.
  const commands = run(ps, ["-A", "-ww", "-o", "args="]);
  if (!pids || !commands) return;
  if (process.platform === "darwin") {
    const flags = ["-nP", "-a", "-u", String(uid), "-F", "pn"];
    const list = run("/usr/sbin/lsof", flags);
    const paths = list && openPaths(list, pids);
    return paths ? [commands, ...paths].join("\n") : undefined;
  }
  const paths: string[] = [];
  for (const pid of pids)
    try {
      const at = "/proc/" + pid + "/";
      paths.push(readlinkSync(at + "cwd"), readlinkSync(at + "exe"));
      paths.push(readFileSync(at + "maps", "utf8"));
      for (const fd of readdirSync(at + "fd"))
        try {
          paths.push(readlinkSync(at + "fd/" + fd));
        } catch (error) {
          // The file was closed since the folder was read.
          if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
        }
    } catch {
      // coercion-ok: a process that cannot be read may use the copy, unless it has ended
      if (alive(pid)) return;
    }
  return [commands, ...paths].join("\n");
}

// A process that is just ending makes a list unclear for a moment. Only a fully clear list counts.
export const runningPrograms = () =>
  programsNow() ?? programsNow() ?? programsNow();

export interface Trash {
  /** Where trashed files go. */
  files: string;
  /** Linux keeps a note beside them that says where each one came from. */
  info?: string;
}

export function userTrash(
  platform: string = process.platform,
  home = homedir(),
  data = process.env.XDG_DATA_HOME,
): Trash | undefined {
  const base = realpathSync(home);
  if (platform === "darwin") return { files: join(base, ".Trash") };
  if (platform !== "linux") return undefined;
  const trash = join(
    data && isAbsolute(data) ? data : join(base, ".local/share"),
    "Trash",
  );
  return { files: join(trash, "files"), info: join(trash, "info") };
}

// Never create the Trash, follow a link to it or use another person's.
function trashProblem(trash: Trash, dev: number) {
  for (const path of [trash.files, trash.info]) {
    if (!path) continue;
    const found = lstatSync(path, { throwIfNoEntry: false });
    if (!found) return "there is no Trash at " + path;
    if (!found.isDirectory() || realpathSync(path) !== path)
      return "the Trash at " + path + " is a link or not a folder";
    if (found.uid !== process.getuid?.())
      return "the Trash at " + path + " belongs to someone else";
    if (found.dev !== dev) return "the Trash is on another disk";
  }
  return undefined;
}

// Reserve a new name with an empty folder that only the copy will replace.
function reserve(trash: Trash, from: string) {
  const pad = (n: number) => String(n).padStart(2, "0");
  const now = new Date();
  const date = [now.getFullYear(), now.getMonth() + 1, now.getDate()];
  const time = [now.getHours(), now.getMinutes(), now.getSeconds()];
  for (let n = 1; n < 1000; n++) {
    const name = basename(from) + (n > 1 ? " " + n : "");
    const to = join(trash.files, name);
    const note = trash.info && join(trash.info, name + ".trashinfo");
    const cancel = () => note && rmSync(note, { force: true });
    try {
      if (note)
        writeFileSync(
          note,
          "[Trash Info]\nPath=" +
            from.split("/").map(encodeURIComponent).join("/") +
            "\nDeletionDate=" +
            date.map(pad).join("-") +
            "T" +
            time.map(pad).join(":") +
            "\n",
          { flag: "wx", mode: 0o600 },
        );
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "EEXIST") continue;
      throw error;
    }
    try {
      mkdirSync(to, { mode: 0o700 });
      return { to, cancel };
    } catch (error) {
      cancel();
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    }
  }
  throw new Error("Every name for this copy is taken in the Trash");
}

// Why a copy is not simply what Git and the launcher put there, or undefined if it is.
function changed(cwd: string) {
  const run = (args: string[], input?: string) => {
    const rules = ["core.fsmonitor=false", "core.excludesFile=/dev/null"];
    return git(cwd, [...rules.flatMap((rule) => ["-c", rule]), ...args], input);
  };
  // Git skips files with these marks, so a change in one would not show below.
  if (
    run(["ls-files", "-v", "-z"])
      .split("\0")
      .some((f) => f && !f.startsWith("H "))
  )
    return "Git was told to ignore changes in it";
  const status = run([
    "status",
    "--porcelain",
    "-z",
    "--no-renames",
    "--untracked-files=all",
    "--ignored=matching",
    "--ignore-submodules=none",
  ]);
  const ignored: string[] = [];
  for (const entry of status.split("\0")) {
    if (!entry) continue;
    const file = entry.slice(3);
    if (entry.startsWith("!! ") && file.endsWith("/")) {
      ignored.push(file);
      continue;
    }
    if (entry.startsWith(" M ")) {
      const original = command(cwd, "git", ["show", "HEAD:" + file]);
      const path = join(cwd, file);
      const branded =
        file === "product.json"
          ? brandedProduct(original)
          : brandedFigCraft(file, original);
      if (branded === read(path) && !(lstatSync(path).mode & 0o111)) continue;
    }
    return "it has a changed or extra file, " + file;
  }
  if (!ignored.length) return undefined;
  // A folder is build output only if the app's own .gitignore says so. Any .gitignore that is not
  // committed and unchanged was refused above, which leaves private rules such as .git/info/exclude.
  const rules = run(
    ["check-ignore", "-v", "-z", "--stdin"],
    ignored.join("\0") + "\0",
  ).split("\0");
  const own = ignored.every(
    (folder, n) =>
      basename(rules[n * 4] ?? "") === ".gitignore" &&
      rules[n * 4 + 3] === folder,
  );
  return own ? undefined : "a private Git rule hides files in it";
}

export interface CopyOptions {
  /** The commit the app is on now. */
  current: string;
  trash?: Trash | undefined;
  programs?: () => string | undefined;
}

type Outcome =
  | { path: string; trashed: string; needed?: string }
  | { path: string; kept: string };

function trashCopy(
  root: string,
  common: string,
  commit: string,
  { current, trash, programs = runningPrograms }: CopyOptions,
): Outcome | undefined {
  const path = join(launchFolder(common), commit);
  const listed = git(root, ["worktree", "list", "--porcelain", "-z"])
    .split("\0\0")
    .map((block) => block.split("\0"));
  const entry = listed.find((lines) => lines[0] === "worktree " + path);
  // Another checkout, branch or tag at this version can still open the copy.
  if (
    commit === current ||
    git(root, ["for-each-ref", "--points-at", commit]) ||
    listed.some((lines) => lines !== entry && lines.includes("HEAD " + commit))
  )
    return undefined;
  const keep = (kept: string): Outcome => ({ path, kept });
  const used = () => {
    const text = programs();
    if (text === undefined) return "an-mod can't tell whether it is in use";
    if (text.includes(commit)) return "a running program uses it";
    return opening(common, commit) ? "it is being opened" : undefined;
  };

  if (!trash) return keep("this system has no Trash that an-mod can use");
  // The folder must be the one the launcher made, at its exact place.
  const record = recordFile(common, commit);
  if (!existsSync(record)) return keep("an-mod has no record of making it");
  const saved = json(record);
  const ours = (at: string) =>
    lstatSync(at).isDirectory() &&
    realpathSync(at) === at &&
    saved.path === path &&
    saved.identity === identity(at);
  const { dev } = statSync(common);
  if (!ours(path) || lstatSync(path).dev !== dev)
    return keep("it is not the folder that an-mod made");
  if (
    !entry?.includes("detached") ||
    !entry.includes("HEAD " + commit) ||
    entry.some((line) => line.startsWith("locked")) ||
    rootOf(path).root !== path ||
    rootOf(path).common !== common
  )
    return keep("Git no longer lists it as an unlocked copy of this version");

  if (lstatSync(zedBuild(common, commit), { throwIfNoEntry: false }))
    return keep("My Editor was built from it and still needs it");
  // Whether it is in use comes last, right before the move.
  const problem = changed(path) ?? trashProblem(trash, dev) ?? used();
  if (problem) return keep(problem);

  const admin = git(path, ["rev-parse", "--absolute-git-dir"]);
  const { to, cancel } = reserve(trash, path);
  try {
    // One rename on one disk. It moves the whole folder or nothing, and only over an empty folder.
    renameSync(path, to);
  } catch (error) {
    // coercion-ok: nothing moved, so only the reserved name is given back
    try {
      rmdirSync(to);
      cancel();
    } catch {
      // coercion-ok: something else is there now, so leave it
    }
    return keep("it could not be moved to the Trash: " + String(error));
  }
  // A program can start, or the folder can be swapped, just before the move.
  let doubt: string | undefined;
  try {
    doubt = ours(to) ? used() : "it changed while it was being moved";
  } catch (error) {
    // coercion-ok: an unreadable result is a doubt, so the copy goes back
    doubt = String(error);
  }
  if (doubt) {
    try {
      renameSync(to, path);
    } catch {
      // coercion-ok: its old place is taken, so say where the copy is and why it is needed
      return { path, trashed: to, needed: doubt };
    }
    try {
      cancel();
    } catch {
      // coercion-ok: the copy is back, and only an empty note stays in the Trash
    }
    return keep(doubt);
  }
  try {
    // Git forgets a missing copy three months after this date. Count from today.
    utimesSync(join(admin, "index"), new Date(), new Date());
  } catch {
    // coercion-ok: this only shortens how long Git remembers the copy
  }
  return { path, trashed: to };
}

/** Move launch copies that nothing uses to the Trash. Any doubt keeps a copy. */
export function trashUnusedCopies(root: string, options: CopyOptions) {
  const { common } = rootOf(root);
  const folder = launchFolder(common);
  const results: Outcome[] = [];
  if (!existsSync(folder) || realpathSync(folder) !== folder) return results;
  for (const commit of readdirSync(folder).filter(oid)) {
    let result: Outcome | undefined;
    try {
      withLease(common, () => {
        result = trashCopy(root, common, commit, options);
      });
    } catch (error) {
      // coercion-ok: only a check before the move, or ending the lease after it, can fail here
      result ??= { path: join(folder, commit), kept: String(error) };
    }
    if (result) results.push(result);
  }
  return results;
}

export function describeCopies(results: Outcome[]) {
  const lines = results.map((result) => {
    if ("kept" in result)
      return "Kept the build copy at " + result.path + ": " + result.kept + ".";
    const { path, trashed, needed } = result;
    return needed
      ? "Don't empty the Trash yet. The build copy from " +
          path +
          " may still be needed (" +
          needed +
          ") and could not be put back. It is now at " +
          trashed +
          "."
      : "Moved an unused build copy to the Trash. To put it back, move " +
          trashed +
          " to " +
          path +
          ".";
  });
  const moved = results.filter((result) => "trashed" in result);
  if (moved.length && !moved.some((result) => result.needed))
    lines.push("The space comes back when you empty the Trash.");
  return lines.map((line) => line + " ").join("");
}

/** Clean up after the last mod is removed, and say what happened to each copy. */
export function tidyCopies(root: string, current: string) {
  try {
    const trash = userTrash();
    return describeCopies(trashUnusedCopies(root, { current, trash }));
  } catch (error) {
    // coercion-ok: the mod is already removed, so a failed cleanup is only reported
    return "Unused build copies were not checked: " + String(error) + ". ";
  }
}
