import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";
import { createInterface } from "node:readline";

import { bundledCatalog } from "./catalog.ts";
import {
  check,
  command,
  Failure,
  git,
  hash,
  json,
  oid,
  read,
  repoName,
  save,
  slug,
} from "./runtime.ts";

export interface Manifest {
  schemaVersion: number;
  kind: "source";
  id: string;
  app: string;
  title: string;
  description: string;
  summary: string;
  author: string;
  defaultOn: false;
  version: number;
  base: string;
  target?: { repo: string; subdir: string };
  metadata: {
    intent: string;
    networkHosts?: string[];
    checks?: { file: string; includes: string }[];
  };
}
export interface Mod {
  url?: string;
  proof?: import("./catalog.ts").Proof | undefined;
  manifest: Manifest;
  patch: string;
  source: string;
  repo: string;
  alias?: string;
  identity?: string;
}
export function safePath(path: string) {
  check(
    typeof path === "string" &&
      path.length > 0 &&
      !/[\\:\x00-\x1f~*?\[\]]/.test(path) &&
      !path.startsWith("-") &&
      path
        .split("/")
        .every(
          (p) =>
            p &&
            p === p.trim() &&
            !p.endsWith(".") &&
            p.toLowerCase() !== "node_modules" &&
            !/^\.(?:git(?:modules|attributes)?|agent-native|env(?:\..*)?)$/i.test(
              p,
            ),
        ),
    "Unsafe path: " + path,
  );
  return path;
}
export function paths(patch: string) {
  check(
    typeof patch === "string" &&
      patch.endsWith("\n") &&
      !patch.includes("\0") &&
      Buffer.byteLength(patch) <= 2097152,
    "Expected a nonempty text patch of at most 2 MiB",
  );
  const files: string[] = [];
  const lines = patch.slice(0, -1).split("\n");
  let i = 0;
  while (i < lines.length) {
    const head = /^diff --git a\/(.+) b\/\1$/.exec(lines[i++] ?? "");
    check(head?.[1], "Expected an ordinary Git diff");
    const path = safePath(head[1]);
    files.push(path);
    const added = /^new file mode 100(?:644|755)$/.test(lines[i] ?? "");
    if (added) i++;
    if (
      /^index [0-9a-f]+\.\.[0-9a-f]+(?: 100(?:644|755))?$/.test(lines[i] ?? "")
    )
      i++;
    check(
      lines[i++]?.replace(/\t$/, "") ===
        "--- " + (added ? "/dev/null" : "a/" + path) &&
        lines[i++]?.replace(/\t$/, "") === "+++ b/" + path,
      "Only regular text additions and edits are allowed",
    );
    let edits = 0;
    while (lines[i]?.startsWith("@@ ")) {
      const hunk = /^@@ -\d+(?:,(\d+))? \+\d+(?:,(\d+))? @@/.exec(
        lines[i++] ?? "",
      );
      check(hunk, "Malformed hunk");
      let before = Number(hunk[1] ?? 1),
        after = Number(hunk[2] ?? 1);
      while (before || after) {
        const line = lines[i++];
        check(
          line !== undefined && (!line || /^[ +-]/.test(line)),
          "Truncated hunk",
        );
        if (line[0] !== "+") before--;
        if (line[0] !== "-") after--;
        check(before >= 0 && after >= 0, "Hunk length mismatch");
        if (line[0] === "+" || line[0] === "-") edits++;
        if (lines[i] === "\\ No newline at end of file") i++;
      }
    }
    check(edits, "Missing file edits");
  }
  check(
    files.length &&
      new Set(files.map((f) => f.toLowerCase())).size === files.length,
    "Invalid or duplicate patch paths",
  );
  return files;
}
export function validate(input: unknown, patch: string, legacy = false) {
  check(
    input &&
      typeof input === "object" &&
      "kind" in input &&
      input.kind === "source" &&
      "defaultOn" in input &&
      input.defaultOn === false &&
      "metadata" in input &&
      input.metadata,
    "Invalid source package",
  );
  const m = input as Manifest;
  check(
    ((legacy && m.schemaVersion === 1) || m.schemaVersion === 2) &&
      slug(m.app) &&
      slug(m.id) &&
      oid(m.base) &&
      Number.isSafeInteger(m.version) &&
      m.version > 0,
    "Invalid source manifest or base",
  );
  for (const t of [
    m.title,
    m.author,
    m.description,
    m.summary,
    m.metadata.intent,
  ])
    check(typeof t === "string" && t.trim(), "Missing manifest text or intent");
  const files = paths(patch);
  if (m.schemaVersion === 2) {
    check(
      m.target && repoName(m.target.repo) && Array.isArray(m.metadata.checks),
      "Supply target.repo, target.subdir and metadata.checks",
    );
    if (m.target.subdir !== ".") {
      const root = safePath(m.target.subdir) + "/";
      check(
        files.every((f) => f.startsWith(root)),
        "Patch outside target subdirectory",
      );
    }
  }
  for (const c of m.metadata.checks ?? [])
    check(
      typeof c.includes === "string" && c.includes && safePath(c.file),
      "Invalid declarative check",
    );
  return files;
}
const filenames = ["mod.json", "README.md", "changes.patch"];
const segment = String.raw`(?:\w+(?:[.-]\w+)*|\(\w[\w-]*\)|\[\w[\w-]*\])`;
const appPath = new RegExp(
  String.raw`(?:["'\x60](?:@/|\./)?|^(?:---|\+\+\+) [ab]/|^diff --git a/|(?<=^diff --git \S+) b/)(?:app|components|features|packages|pages|routes|src|templates)(?:/${segment})+`,
  "gm",
);
const separator = String.raw`(?:\\u00(?:2f|5c)|%(?:2f|5c)|[\\/])`;
const privateText = new RegExp(
  String.raw`-----BEGIN [A-Z ]*PRIVATE KEY-----|(?:gh[pousr]_|sk-)[\w-]{20,}|${separator}(?:Users|home)${separator}+[^\\/]|[A-Za-z]:\\Users\\`,
  "i",
);
export function hasPrivateText(text: string) {
  return privateText.test(
    text.replace(appPath, (path) =>
      path.replace(/\/(?:home|users)(?=\/)/g, "/_"),
    ),
  );
}
// Published Store folders also hold listing media and older patches.
const storeFolders = ["assets", "previous"];
// Callers that only read or install a mod pass `install` to accept a published
// Store folder: schema 1, no target, and the folders above, which are never read.
export function localMod(folder: string, install = false) {
  const dir = resolve(folder);
  check(
    existsSync(dir) &&
      lstatSync(dir).isDirectory() &&
      filenames.every((name) => existsSync(join(dir, name))),
    "Expected mod.json, README.md and changes.patch in one folder",
  );
  const unexpected = readdirSync(dir).filter(
    (name) =>
      !filenames.includes(name) &&
      !(
        install &&
        storeFolders.includes(name) &&
        lstatSync(join(dir, name)).isDirectory()
      ),
  );
  check(
    !unexpected.length,
    "Unexpected in the mod folder: " +
      unexpected
        .sort()
        .map((name) => JSON.stringify(name))
        .join(", ") +
      ". Expected only mod.json, README.md and changes.patch" +
      (install ? ", plus optional assets and previous directories" : ""),
  );
  const manifest: Manifest = json(join(dir, "mod.json")),
    patch = read(join(dir, "changes.patch"));
  const text = read(join(dir, "README.md"), 131072);
  check(
    text.trim() && read(join(dir, "mod.json"), 65536),
    "Missing README or manifest",
  );
  validate(manifest, patch, install);
  // Store manifests name only the app. The catalog supplies its repository.
  const repo =
    manifest.target?.repo ??
    (manifest.schemaVersion === 1
      ? bundledCatalog().apps.find((a) => a.id === manifest.app)?.repo
      : undefined);
  check(repo && repoName(repo), "Missing target");
  const digest = hash(JSON.stringify(filenames.map((f) => read(join(dir, f)))));
  return {
    manifest,
    patch,
    source: "local:" + digest,
    repo,
    digest,
  };
}
export function remoteRef(input: string) {
  const [coordinate = "", ref, ...rest] = input.split("@"),
    [owner, name, ...parts] = coordinate.split("/");
  const repo = owner + "/" + name;
  check(
    name &&
      repoName(repo) &&
      !rest.length &&
      (ref === undefined ||
        (/^[\w][\w./-]*$/.test(ref) && !ref.includes(".."))),
    "Expected owner/repo[/path][@ref]",
  );
  return {
    repo,
    url: "https://github.com/" + repo + ".git",
    path: parts.length ? safePath(parts.join("/")) : "",
    ref,
    tail: undefined as string[] | undefined,
    file: undefined as string | undefined,
  };
}
const githubHosts = [
  "github.com",
  "www.github.com",
  "raw.githubusercontent.com",
];
// A GitHub URL puts the ref and path in one run of segments. Branch names can
// contain slashes, so the split waits for the remote's real branches and tags.
export function remoteLocation(input: string) {
  if (/^github:/i.test(input)) return remoteRef(input.slice(7));
  if (!/^https?:\/\//i.test(input)) return remoteRef(input);
  const url = (() => {
    try {
      return new URL(input);
    } catch {
      throw new Failure(2, "Invalid URL: " + input);
    }
  })();
  check(
    url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.port &&
      githubHosts.includes(url.hostname.toLowerCase()),
    "Expected an https://github.com or raw.githubusercontent.com URL",
  );
  const parts = url.pathname
    .split("/")
    .filter(Boolean)
    .map((part) => {
      try {
        const text = decodeURIComponent(part);
        check(!text.includes("/"), "Unsafe URL path");
        return text;
      } catch (e) {
        if (e instanceof Failure) throw e;
        throw new Failure(2, "Invalid URL path");
      }
    });
  const raw = url.hostname.toLowerCase() === "raw.githubusercontent.com";
  const [owner = "", name = "", ...rest] = parts;
  const base = remoteRef(owner + "/" + name.replace(/\.git$/, ""));
  if (!rest.length && !raw) return base;
  const kind = raw ? "raw" : rest.shift();
  check(
    rest.length && (kind === "tree" || kind === "blob" || kind === "raw"),
    "Expected github.com/owner/repo, .../tree/<ref>/<path> or .../blob/<ref>/<path>/mod.json",
  );
  const file =
    kind !== "tree" &&
    [...filenames, "mod.t3mod.json"].includes(rest.at(-1) ?? "")
      ? rest.pop()
      : undefined;
  if (rest[0] === "refs" && (rest[1] === "heads" || rest[1] === "tags"))
    rest.splice(0, 2);
  check(rest.length, "Missing branch, tag or commit in URL");
  return { ...base, tail: rest, file };
}
function resolveTail(dir: string, url: string, tail: string[]) {
  const first = tail[0] ?? "";
  if (oid(first)) return { ref: first, path: tail.slice(1).join("/") };
  const names = new Set(
    git(dir, ["ls-remote", "--heads", "--tags", url])
      .split("\n")
      .map(
        (line) => /\trefs\/(?:heads|tags)\/(.+?)(?:\^\{\})?$/.exec(line)?.[1],
      ),
  );
  for (let n = tail.length; n > 0; n--) {
    const ref = tail.slice(0, n).join("/");
    if (names.has(ref)) return { ref, path: tail.slice(n).join("/") };
  }
  throw new Failure(
    2,
    "No branch or tag named " +
      first +
      " in the repository. Use a branch, tag or full commit hash.",
  );
}
function initRemote(dir: string, url: string) {
  git(dir, ["init", "-q"]);
  git(dir, ["remote", "add", "origin", url]);
}
export function fetchRepo(dir: string, url: string, ref = "HEAD") {
  initRemote(dir, url);
  git(dir, ["fetch", "--no-tags", "--depth=1", "origin", ref]);
  const commit = git(dir, ["rev-parse", "FETCH_HEAD^{commit}"]);
  git(dir, ["checkout", "-q", "--detach", commit]);
  return commit;
}
function temporary<T>(fn: (dir: string) => T) {
  const dir = mkdtempSync(join(tmpdir(), "an-mod-"));
  try {
    return fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
function child(root: string, path: string) {
  let dir = root;
  for (const part of path.split("/")) {
    dir = join(dir, part);
    if (existsSync(dir))
      check(lstatSync(dir).isDirectory(), "Expected a real directory");
  }
  return dir;
}
function unreadable(error: unknown, repo: string) {
  if (!(error instanceof Failure) || error.code !== 1) return error;
  if (
    /not found|could not read|authentication|denied|not exist|does not appear|403|404/i.test(
      error.message,
    )
  )
    return new Failure(
      1,
      "Cannot read github.com/" +
        repo +
        ". It may not exist or may be private. Check the URL and your Git credentials.",
    );
  if (
    /couldn't find remote ref|not our ref|invalid refspec/i.test(error.message)
  )
    return new Failure(2, "No such branch, tag or commit in " + repo);
  return error;
}
// Desktop publishes a repository with a self-contained mod and a second copy
// of its patch. Stage only the CLI's three files and run normal v2 validation.
function stageDesktopPublication(dir: string, staged: string) {
  const plain = (value: unknown, max: number) =>
    typeof value === "string" &&
    value.trim() &&
    value.length <= max &&
    !/[\p{Cc}\uFFFD]/u.test(value);
  const manifest = json(join(dir, "agent-native.json"), 65536);
  check(
    manifest?.version === 1 &&
      manifest.package === "mod.t3mod.json" &&
      manifest.patch === "change.patch" &&
      manifest.readme === "README.md",
    "Expected a Desktop source mod publication",
  );
  const mod = json(join(dir, "mod.t3mod.json"), 4 * 1024 * 1024);
  const listing = json(join(dir, "listing.json"), 1024 * 1024);
  const patch = read(join(dir, "change.patch"));
  const readme = read(join(dir, "README.md"), 131072);
  check(
    mod?.version === 1 &&
      typeof mod.base === "string" &&
      oid(mod.base) &&
      plain(mod.name, 100) &&
      (mod.author === undefined || plain(mod.author, 80)) &&
      (mod.id === undefined || slug(mod.id)) &&
      (mod.intent === undefined || typeof mod.intent === "string") &&
      mod.app === manifest.app &&
      mod.base === manifest.base &&
      mod.appVersion === manifest.appVersion &&
      mod.patch === patch &&
      typeof mod.instructions === "string" &&
      mod.instructions.trim() &&
      mod.instructions.length <= 16384 &&
      plain(listing?.title, 80) &&
      listing.title === manifest.name &&
      plain(listing.summary, 500) &&
      listing.summary === manifest.description &&
      readme ===
        ["# " + listing.title, listing.summary, mod.instructions].join("\n\n"),
    "Desktop package does not match its publication",
  );
  const target = bundledCatalog().apps.find((a) => a.id === mod.app);
  check(target, "Unknown Desktop source target");
  // Match Desktop's sourceModIdentity when the author omitted an ID.
  const key = hash(
    mod.app === "t3" ? mod.base + patch : [mod.app, mod.base, patch].join("\0"),
  );
  const source: Manifest = {
    schemaVersion: 2,
    kind: "source",
    defaultOn: false,
    version: 1,
    app: target.id,
    base: mod.base,
    id: mod.id ?? key.slice(0, 12),
    title: listing.title,
    summary: listing.summary,
    description: listing.summary,
    author: mod.author ?? "Unknown",
    target: { repo: target.repo, subdir: "." },
    metadata: { intent: mod.intent ?? mod.instructions, checks: [] },
  };
  save(join(staged, "mod.json"), source);
  writeFileSync(join(staged, "changes.patch"), patch);
  writeFileSync(join(staged, "README.md"), readme);
}
export function remoteMod(input: string) {
  const location = remoteLocation(input),
    { repo, url } = location;
  return temporary((dir) => {
    try {
      const { ref, path } = location.tail
        ? resolveTail(dir, url, location.tail)
        : location;
      check(
        ref === undefined ||
          (/^[\w][\w./-]*$/.test(ref) && !ref.includes("..")),
        "Unsupported ref name",
      );
      if (path) safePath(path);
      const commit = fetchRepo(dir, url, ref);
      const folder = path ? child(dir, path) : dir;
      const where = (path ? repo + "/" + path : repo) + "@" + commit;
      const staged = path ? folder : join(dir, ".git", "package");
      const entries = path ? [] : readdirSync(dir);
      const desktop =
        !path &&
        !entries.includes("mod.json") &&
        entries.includes("mod.t3mod.json") &&
        (!location.file || location.file === "mod.t3mod.json");
      check(
        location.file !== "mod.t3mod.json" || desktop,
        "Expected a Desktop publication at the repository root",
      );
      const required = desktop
        ? [
            "agent-native.json",
            "mod.t3mod.json",
            "listing.json",
            "README.md",
            "change.patch",
          ]
        : filenames;
      for (const name of required)
        check(
          existsSync(join(folder, name)),
          "Missing " +
            name +
            " in " +
            where +
            ". A mod needs " +
            required.join(", ") +
            " in one folder.",
        );
      if (!path) {
        mkdirSync(staged);
        if (desktop) stageDesktopPublication(dir, staged);
        else
          for (const f of filenames)
            writeFileSync(join(staged, f), read(join(dir, f)));
      }
      return {
        ...localMod(staged, true),
        source: where,
        url:
          "https://github.com/" +
          repo +
          "/tree/" +
          commit +
          (path ? "/" + path : ""),
      };
    } catch (e) {
      throw unreadable(e, repo);
    }
  });
}
export function summary(mod: Omit<Mod, "repo">) {
  const { manifest, patch } = mod;
  const files: { file: string; added: number; removed: number }[] = [];
  for (const line of patch.split("\n")) {
    const head = /^diff --git a\/(\S+) b\//.exec(line);
    if (head?.[1]) files.push({ file: head[1], added: 0, removed: 0 });
    const last = files.at(-1);
    if (!last || /^(?:\+\+\+|---) /.test(line)) continue;
    if (line.startsWith("+")) last.added++;
    else if (line.startsWith("-")) last.removed++;
  }
  return {
    id: manifest.id,
    title: manifest.title,
    summary: manifest.summary,
    description: manifest.description,
    author: manifest.author,
    version: manifest.version,
    app: manifest.app,
    target: manifest.target,
    base: manifest.base,
    intent: manifest.metadata.intent,
    checks: manifest.metadata.checks ?? [],
    files,
    digest: hash(patch),
    source: mod.source,
    url: mod.url,
  };
}
function githubRemote(root: string, name: string) {
  // Read the configured fetch URL, before Git applies local mirror rewrites.
  const remote = git(root, [
    "config",
    "--local",
    "--get-all",
    "remote." + name + ".url",
  ]);
  return /^(?:git@github\.com:|https:\/\/github\.com\/|ssh:\/\/git@github\.com\/)([\w.-]+\/[\w.-]+?)(?:\.git)?\/?$/i.exec(
    remote,
  )?.[1];
}
export function origin(root: string) {
  // A fetch refspec alone keeps origin in the remote list after its URL is unset.
  return git(root, [
    "config",
    "--local",
    "--get",
    "--default",
    "",
    "remote.origin.url",
  ])
    ? githubRemote(root, "origin")
    : undefined;
}

// Installed apps are bound to their original clone. Only an independent
// checkout can identify the source of a fork through its upstream remote.
export function checkoutSources({
  root,
  common,
}: {
  root: string;
  common: string;
}) {
  const names = git(root, ["remote"]);
  const managed = existsSync(join(common, "agent-native", "base.json"));
  const repos = names
    .split("\n")
    .filter((name) => name === "origin" || (!managed && name === "upstream"))
    .map((name) => githubRemote(root, name)?.toLowerCase());
  return {
    matches: (repo: string) => repos.includes(repo.toLowerCase()),
    localOnly: !managed && !names,
  };
}
export function diff(root: string, base: string) {
  check(/^[\w][\w./~-]*$/.test(base), "Invalid base");
  return command(root, "git", [
    "diff",
    "--no-ext-diff",
    "--no-textconv",
    "--no-renames",
    "--full-index",
    base,
    "--",
    ".",
    ":(exclude).agent-native",
  ]);
}
export function init(root: string, id: string, base: string) {
  check(slug(id), "Supply a lowercase mod ID");
  const repo = origin(root) ?? "local/" + basename(root);
  check(repoName(repo), "Use a GitHub origin or a simple directory name");
  const dir = child(root, ".agent-native/mods/" + id);
  check(!existsSync(dir), "Package already exists");
  const patch = diff(root, base);
  const manifest = {
    schemaVersion: 2,
    kind: "source",
    defaultOn: false,
    app: basename(repo)
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "-"),
    id,
    version: 1,
    title: id,
    summary: "",
    description: "",
    author: "",
    base: git(root, ["rev-parse", "--verify", base + "^{commit}"]),
    target: { repo, subdir: "." },
    metadata: { intent: "", checks: [] },
  };
  mkdirSync(dir, { recursive: true });
  save(join(dir, "mod.json"), manifest);
  writeFileSync(join(dir, "README.md"), "# " + id + "\n");
  writeFileSync(join(dir, "changes.patch"), patch);
  return {
    dir,
    next: "Describe the change in mod.json and README.md, review changes.patch, then validate.",
  };
}
async function confirmPublish() {
  const rl = createInterface({ input: process.stdin, output: process.stderr });
  rl.on("SIGINT", () => rl.close());
  try {
    process.stderr.write("Publish this mod? [y/N] ");
    for await (const line of rl) return /^(y|yes)$/i.test(line.trim());
    return false;
  } finally {
    rl.close();
  }
}

export async function publish(
  dir: string,
  to: string,
  { dry, yes, json }: { dry: boolean; yes: boolean; json: boolean },
) {
  const { repo, path, url, ref } = remoteRef(to);
  check(path && !ref, "Supply a stable owner/repo/path destination");
  check(
    dry ||
      yes ||
      (!json && !process.env.CI && process.stdin.isTTY && process.stderr.isTTY),
    "Nothing was pushed. Review --dry-run first, then pass --yes to publish without a prompt.",
  );
  const mod = localMod(dir);
  const contents = filenames.map((file) => read(join(dir, file)));
  check(hash(JSON.stringify(contents)) === mod.digest, "Source changed", 3);
  check(
    !hasPrivateText(contents.join("\n")),
    "Remove private paths or credentials before publishing",
  );
  const root = mkdtempSync(join(tmpdir(), "an-mod-"));
  try {
    if (dry) initRemote(root, url);
    else fetchRepo(root, url);
    const branch =
      "refs/heads/mods/" + mod.manifest.id + "-" + mod.digest.slice(0, 12);
    const message = "Publish " + mod.manifest.id + " v" + mod.manifest.version;
    const identity = (role: string) =>
      git(root, ["var", "GIT_" + role + "_IDENT"]).replace(
        / \d+ [+-]\d{4}$/,
        "",
      );
    const author = identity("AUTHOR");
    const committer = identity("COMMITTER");
    check(
      !/[\p{Cc}\p{Bidi_Control}]/u.test(path + author + committer),
      "Invalid path or Git identity",
    );
    const warning =
      "If this repository is public, anyone can see all of this, including both email addresses.";
    const details = {
      to,
      repo,
      path,
      branch,
      files: filenames,
      message,
      author,
      committer,
      warning,
      digest: mod.digest,
      visibility: "inherits destination",
      privacy: "checked common credentials and home paths",
    };
    const files = filenames.map((file) => path + "/" + file);
    const summary = [
      "GitHub repository: " + repo,
      "New branch: " + branch.slice("refs/heads/".length),
      "Files:",
      ...files.map((file) => "  " + file),
      "Commit message: " + message,
      "Author: " + author,
      "Committer: " + committer,
      warning,
    ].join("\n");
    if (dry)
      return {
        ...details,
        state: "planned",
        ...(!json && {
          brief:
            summary +
            "\nDigest: " +
            mod.digest +
            "\nDry run. Nothing was pushed.",
        }),
      };
    const dest = child(root, path);
    mkdirSync(dest, { recursive: true });
    if (readdirSync(dest).length) {
      const prev = localMod(dest);
      check(
        prev.manifest.id === mod.manifest.id &&
          prev.manifest.app === mod.manifest.app &&
          prev.manifest.version < mod.manifest.version,
        "Use the same identity and increase version",
      );
    }
    filenames.forEach((file, i) => {
      const text = contents[i];
      check(text, "Missing file content");
      writeFileSync(join(dest, file), text);
    });
    git(root, ["--literal-pathspecs", "add", "--", ...files]);
    git(root, ["commit", "-q", "-m", message]);
    const commit = git(root, ["rev-parse", "HEAD"]);
    check(
      git(root, ["show", "-s", "--format=%an <%ae>%n%cn <%ce>%n%B", commit]) ===
        [author, committer, message].join("\n"),
      "Git changed the commit details. Nothing was pushed.",
    );
    check(
      git(root, [
        "diff",
        "--no-renames",
        "--name-only",
        "-z",
        "FETCH_HEAD",
        commit,
      ])
        .split("\0")
        .every((file) => file === "" || files.includes(file)) &&
        files.every(
          (file, i) =>
            command(root, "git", ["show", commit + ":" + file]) === contents[i],
        ),
      "Git changed the files. Nothing was pushed.",
    );
    const destination = () =>
      git(root, ["remote", "get-url", "--push", "--all", "origin"]);
    const target = destination();
    check(
      target === git(root, ["remote", "get-url", "origin"]),
      "Git has a different push destination. Nothing was pushed.",
    );
    console.error(summary);
    check(yes || (await confirmPublish()), "Nothing was pushed.");
    check(
      destination() === target,
      "The destination changed. Nothing was pushed.",
      3,
    );
    git(root, ["push", "--no-follow-tags", "origin", commit + ":" + branch]);
    check(
      git(root, ["ls-remote", "origin", branch]).startsWith(commit + "\t"),
      "Published ref did not match",
      1,
    );
    const page = "https://github.com/" + repo + "/tree/" + commit + "/" + path;
    const install = "npx an-mod add " + page;
    return {
      ...details,
      ref: repo + "/" + path + "@" + commit,
      ...(!json && { brief: "Published " + page + "\n" + install }),
      url: page,
      install,
    };
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}
