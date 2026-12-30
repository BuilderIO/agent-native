import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { bundledCatalog } from "./catalog.ts";
import {
  type Manifest,
  type Mod,
  hasPrivateText,
  remoteLocation,
  remoteMod,
  validate,
} from "./packages.ts";
import {
  check,
  command,
  Failure,
  git,
  hash,
  oid,
  repoName,
  slug,
} from "./runtime.ts";

// A fork branch or pull request becomes one source mod only when it is a
// focused, text-only change. Larger or ambiguous histories are refused
// instead of being cropped into something the author did not ship.
const maxFiles = 100;
const maxChangedLines = 4000;
const maxCommits = 50;
const maxPatchBytes = 2 * 1024 * 1024;
const maxChecks = 12;

function plain(value: unknown, max: number): string | undefined {
  return typeof value === "string" &&
    value.trim().length > 0 &&
    value.trim().length <= max &&
    !/[\p{Cc}\uFFFD]/u.test(value)
    ? value.trim()
    : undefined;
}

function slugify(text: string, max = 48): string {
  const value = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, max)
    .replace(/-+$/g, "");
  return slug(value) ? value : "";
}

function repoCopy(repo: string) {
  check(repoName(repo), "Invalid repository: " + repo);
  const [owner = "", name = ""] = repo.split("/");
  check(
    owner !== "." &&
      owner !== ".." &&
      name !== "." &&
      name !== ".." &&
      !owner.includes("..") &&
      !name.includes(".."),
    "Invalid repository: " + repo,
  );
  return { owner, name: name.replace(/\.git$/i, "") };
}

function githubUrl(repo: string) {
  repoCopy(repo);
  return "https://github.com/" + repo + ".git";
}

interface WebLink {
  repo: string;
  path: string[];
  // The one segment allowed to hold a decoded slash, for compare refs.
  slashSegment: number;
}

function webLink(input: string): WebLink | undefined {
  if (!/^https:\/\//i.test(input)) return undefined;
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    throw new Failure(2, "Invalid URL: " + input);
  }
  // Other hosts belong to the package forms remoteLocation already handles.
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.port ||
    !["github.com", "www.github.com"].includes(url.hostname.toLowerCase())
  )
    return undefined;
  const segments = url.pathname.split("/").filter(Boolean);
  const decode = (segment: string, allowSlash = false) => {
    let text: string;
    try {
      text = decodeURIComponent(segment);
    } catch {
      throw new Failure(2, "Invalid URL path");
    }
    check(allowSlash || !text.includes("/"), "Unsafe URL path");
    return text;
  };
  const kind = segments[2];
  const slashSegment = kind === "compare" ? 3 : -1;
  const path = segments.map((segment, i) =>
    decode(segment, i === slashSegment),
  );
  const [owner = "", name = ""] = path;
  const repo = owner + "/" + name.replace(/\.git$/i, "");
  repoCopy(repo);
  return { repo, path: path.slice(2), slashSegment };
}

interface PullLink {
  repo: string;
  number: number;
  commit?: string;
  url: string;
}

function pullLink(input: string): PullLink | undefined {
  const web = webLink(input);
  if (web) {
    if (web.path[0] !== "pull") return undefined;
    const head = /^(\d+)(?:\.(?:patch|diff))?$/.exec(web.path[1] ?? "");
    check(head, "Expected .../pull/<number>");
    const rest = web.path.slice(2);
    const commitIndex = rest.indexOf("commits");
    const candidate = commitIndex >= 0 ? rest[commitIndex + 1] : undefined;
    const commit = candidate && oid(candidate) ? candidate : undefined;
    return {
      repo: web.repo,
      number: Number(head[1]),
      ...(commit ? { commit } : {}),
      url: input.split(/[?#]/)[0] ?? input,
    };
  }
  const match =
    /^(?:github:)?([\w-]+\/[\w.-]+)\/pull\/(\d+)(?:\.(?:patch|diff))?(?:\/(?:files|checks|commits(?:\/[0-9a-f]{40})?)?)?\/?$/i.exec(
      input,
    );
  if (!match) return undefined;
  repoCopy(match[1] ?? "");
  return {
    repo: match[1] ?? "",
    number: Number(match[2]),
    url: "https://github.com/" + (match[1] ?? "") + "/pull/" + match[2],
  };
}

interface CommitLink {
  repo: string;
  sha: string;
}

function commitLink(input: string): CommitLink | undefined {
  const web = webLink(input);
  if (web) {
    if (web.path[0] !== "commit") return undefined;
    const sha = /^([0-9a-f]{40})(?:\.(?:patch|diff))?$/i.exec(
      web.path[1] ?? "",
    );
    check(sha, "Expected .../commit/<full sha>");
    return { repo: web.repo, sha: (sha[1] ?? "").toLowerCase() };
  }
  const match = /^(?:github:)?([\w-]+\/[\w.-]+)\/commit\/([0-9a-f]{40})$/i.exec(
    input,
  );
  if (!match) return undefined;
  repoCopy(match[1] ?? "");
  return { repo: match[1] ?? "", sha: (match[2] ?? "").toLowerCase() };
}

interface CompareLink {
  repo: string;
  baseRef: string;
  headRepo: string;
  headRef: string;
  url: string;
}

function compareRef(part: string, repo: string) {
  const colon = part.indexOf(":");
  const owner = colon >= 0 ? part.slice(0, colon) : undefined;
  const ref = colon >= 0 ? part.slice(colon + 1) : part;
  check(
    ref && !ref.includes("..") && /^[\w][\w./-]*$/.test(ref),
    "Invalid compare ref: " + part,
  );
  if (owner) check(/^[\w-]+$/.test(owner), "Invalid compare owner: " + part);
  return { ref, repo: owner ? owner + "/" + repoCopy(repo).name : repo };
}

function compareLink(input: string): CompareLink | undefined {
  const web = webLink(input);
  if (!web || web.path[0] !== "compare") return undefined;
  const spec = web.path[1] ?? "";
  check(
    spec.includes("..."),
    "Compare links need ... between the base and head refs",
  );
  const [basePart = "", headPart = ""] = spec.split("...");
  check(basePart && headPart, "Invalid compare link");
  const base = compareRef(basePart, web.repo);
  const head = compareRef(headPart, web.repo);
  check(
    !(base.ref === head.ref && base.repo === head.repo),
    "Compare link names the same ref twice",
  );
  return {
    repo: web.repo,
    baseRef: base.ref,
    headRepo: head.repo,
    headRef: head.ref,
    url: input.split(/[?#]/)[0] ?? input,
  };
}

// Branch names can contain slashes, so a tree link is split only once the
// repository's real branch and tag names are known.
function resolveTail(url: string, tail: string[]) {
  const first = tail[0] ?? "";
  if (oid(first)) return { ref: first, path: tail.slice(1).join("/") };
  const names = new Set(
    git(tmpdir(), ["ls-remote", "--heads", "--tags", url])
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

function defaultBranch(url: string) {
  const line = git(tmpdir(), ["ls-remote", "--symref", url, "HEAD"])
    .split("\n")
    .find((entry) => entry.startsWith("ref: "));
  const ref = /^ref:\s+refs\/heads\/(.+?)\tHEAD$/.exec(line ?? "")?.[1];
  check(ref, "Could not determine the default branch of " + url, 1);
  return ref;
}

function appForRepo(repo: string) {
  return bundledCatalog().apps.find(
    (app) => app.repo.toLowerCase() === repo.toLowerCase(),
  );
}

// The real upstream is the catalog app with the fork's repository name:
// GitHub forks keep the upstream name, so a fork of pingdotgg/t3code is
// someowner/t3code. A renamed fork cannot be placed this way; share its
// pull request link instead.
function upstreamFor(
  repo: string,
  { baseIsSelf = false }: { baseIsSelf?: boolean } = {},
): { upstream: string; app: string } {
  const exact = appForRepo(repo);
  if (exact) return { upstream: exact.repo, app: exact.id };
  const { name } = repoCopy(repo);
  const named = bundledCatalog().apps.filter(
    (app) => repoCopy(app.repo).name.toLowerCase() === name.toLowerCase(),
  );
  if (named.length === 1)
    return { upstream: named[0]?.repo ?? repo, app: named[0]?.id ?? "" };
  if (named.length > 1)
    throw new Failure(
      2,
      repo +
        " could be a fork of " +
        named.map((entry) => entry.repo).join(", ") +
        ". Use the pull request link on the upstream repository instead.",
    );
  if (baseIsSelf) {
    const fallback = slugify(name, 100);
    check(fallback, "Cannot name the app for repository " + repo);
    return { upstream: repo, app: fallback };
  }
  throw new Failure(
    2,
    repo +
      " is not a fork of a known app. Share the pull request link from the upstream repository, or a fork of a known app repository.",
  );
}

function fetchRef(dir: string, remote: string, ref: string, depth?: number) {
  check(!ref.startsWith("-"), "Invalid ref: " + ref);
  const depthArgs = depth ? ["--depth", String(depth)] : [];
  try {
    git(dir, [
      "fetch",
      "--no-tags",
      ...depthArgs,
      "--filter=blob:none",
      remote,
      ref,
    ]);
  } catch {
    // A host without partial-clone support still serves the full history.
    try {
      git(dir, ["fetch", "--no-tags", ...depthArgs, remote, ref]);
    } catch (error) {
      if (
        error instanceof Failure &&
        /couldn't find remote ref|not our ref|invalid refspec/i.test(
          error.message,
        )
      )
        throw new Failure(2, "No such branch, tag or commit: " + ref);
      throw error;
    }
  }
  return git(dir, ["rev-parse", "FETCH_HEAD^{commit}"]);
}

// One check per file, from its added lines only: an unchanged context
// line was already there before the change, so it cannot prove the new
// code survived applying this patch. Files with no usable added line get
// no check.
export function derivedChecks(
  patch: string,
): { file: string; includes: string }[] {
  const byFile = new Map<string, string[]>();
  let file: string | undefined;
  for (const line of patch.split("\n")) {
    const head = /^diff --git a\/(\S+) b\/\1$/.exec(line);
    if (head?.[1]) {
      file = head[1];
      if (!byFile.has(file)) byFile.set(file, []);
      continue;
    }
    if (file && line.startsWith("+") && !line.startsWith("+++"))
      byFile.get(file)?.push(line.slice(1).trim());
  }
  const checks: { file: string; includes: string }[] = [];
  for (const [name, added] of byFile) {
    const usable = [
      ...new Set(
        added.filter(
          (line) =>
            line.length >= 12 && /[A-Za-z]/.test(line) && !hasPrivateText(line),
        ),
      ),
    ];
    const within = usable.filter((line) => line.length <= 140);
    const candidates = within.length ? within : usable;
    const code = candidates.filter(
      (line) => !/^(?:\/\/|#|\/\*|\*|<!--)/.test(line),
    );
    const chosen = (code.length ? code : candidates).sort(
      (a, b) => b.length - a.length,
    )[0];
    // A single very long added line still proves itself by its first span.
    const includes =
      chosen && chosen.length > 180 ? chosen.slice(0, 180) : chosen;
    if (includes) checks.push({ file: name, includes });
    if (checks.length >= maxChecks) break;
  }
  return checks;
}

interface ChangeSpec {
  forkRepo: string;
  headRef: string;
  upstreamRepo: string;
  upstreamRef?: string;
  app: string;
  label: string;
  idSeed: string;
  preferSubject?: boolean;
  source: (head: string) => string;
  url: (head: string) => string;
}

async function synthesizeChange(spec: ChangeSpec): Promise<Mod> {
  const dir = mkdtempSync(join(tmpdir(), "an-mod-github-"));
  try {
    git(dir, ["init", "-q"]);
    git(dir, ["remote", "add", "fork", githubUrl(spec.forkRepo)]);
    git(dir, ["remote", "add", "upstream", githubUrl(spec.upstreamRepo)]);
    const head = fetchRef(dir, "fork", spec.headRef);
    check(oid(head), "Could not pin the head of " + spec.label, 1);
    if (oid(spec.headRef))
      check(
        head === spec.headRef.toLowerCase(),
        "Pinned revision moved while reading " + spec.label,
        3,
      );
    const upstreamRef =
      spec.upstreamRef ?? defaultBranch(githubUrl(spec.upstreamRepo));
    const upstreamHead = fetchRef(dir, "upstream", upstreamRef);
    let base: string;
    try {
      base = git(dir, ["merge-base", upstreamHead, head]);
    } catch {
      throw new Failure(
        2,
        spec.label +
          " has no common history with " +
          spec.upstreamRepo +
          ", so it is not a fork change that can be taken on its own.",
      );
    }
    check(oid(base), "Could not find the upstream merge base", 1);
    const commits = git(dir, ["rev-list", "--reverse", base + ".." + head])
      .split("\n")
      .filter(Boolean);
    check(
      commits.length > 0,
      spec.label +
        " has no changes against " +
        spec.upstreamRepo +
        " at " +
        base +
        ". It may already be upstream, or point at the wrong branch.",
    );
    check(
      commits.length <= maxCommits,
      spec.label +
        " has " +
        commits.length +
        " commits on top of upstream, more than one focused change. " +
        "Share a smaller branch or pull request.",
    );

    const numstat = git(dir, [
      "diff",
      "--no-renames",
      "--numstat",
      "--no-ext-diff",
      "--no-textconv",
      base,
      head,
      "--",
      ".",
    ]);
    const rows = numstat
      .split("\n")
      .filter(Boolean)
      .map((line) => line.split("\t"));
    let changedLines = 0;
    for (const row of rows) {
      const added = Number(row[0]);
      const removed = Number(row[1]);
      const path = row.slice(2).join("\t");
      check(
        Number.isSafeInteger(added) && Number.isSafeInteger(removed),
        "Binary change in " + path + " cannot be taken as a source mod",
      );
      changedLines += added + removed;
    }
    const files = rows.map((row) => row.slice(2).join("\t"));
    check(files.length > 0, spec.label + " does not change any files.");
    check(
      files.length <= maxFiles,
      spec.label +
        " changes " +
        files.length +
        " files, more than one focused change (" +
        maxFiles +
        " at most). Share a smaller branch or pull request.",
    );
    check(
      changedLines <= maxChangedLines,
      spec.label +
        " changes " +
        changedLines +
        " lines, more than one focused change (" +
        maxChangedLines +
        " at most). Share a smaller branch or pull request.",
    );

    for (const line of git(dir, [
      "diff",
      "--no-renames",
      "--name-status",
      base,
      head,
      "--",
      ".",
    ])
      .split("\n")
      .filter(Boolean)) {
      const [status = "", ...rest] = line.split("\t");
      check(
        status === "A" || status === "M",
        "Change to " +
          rest.join("\t") +
          " cannot be taken as a source mod. Additions and text edits only; deletions, renames and file-type changes are refused.",
      );
    }

    const patch = command(dir, "git", [
      "diff",
      "--no-renames",
      "--full-index",
      "--no-ext-diff",
      "--no-textconv",
      base,
      head,
      "--",
      ".",
    ]);
    check(
      Buffer.byteLength(patch) <= maxPatchBytes,
      spec.label + " is larger than one mod can carry (2 MiB at most).",
    );
    check(
      !/^(?:new file mode (?!100(?:644|755))|deleted file mode|old mode|new mode|Binary files )/m.test(
        patch,
      ),
      spec.label +
        " adds, removes or binary files or changes file types. Only ordinary text edits can be taken as a mod.",
    );

    const subjects = git(dir, [
      "log",
      "--reverse",
      "--format=%s",
      base + ".." + head,
    ])
      .split("\n")
      .filter(Boolean);
    const headSubject = plain(
      git(dir, ["show", "-s", "--format=%s", head]),
      100,
    );
    const subjectText = subjects
      .map((subject) => plain(subject, 160))
      .filter((subject): subject is string => !!subject)
      .join("; ")
      .slice(0, 1200);
    const intent =
      spec.label +
      " taken as one change against " +
      spec.upstreamRepo +
      " from merge base " +
      base +
      " at pinned revision " +
      head +
      "." +
      (subjectText ? " Commits: " + subjectText + "." : "");
    const title =
      (subjects.length === 1 ? plain(subjects[0], 100) : headSubject) ??
      plain(
        subjects.find((subject) => plain(subject, 100)),
        100,
      ) ??
      "Change from " + spec.forkRepo;
    const author =
      plain(git(dir, ["show", "-s", "--format=%an", head]), 80) ??
      plain(repoCopy(spec.forkRepo).owner, 80) ??
      "Unknown";
    check(
      !hasPrivateText([patch, intent, title, author].join("\n")),
      spec.label +
        " contains a private path or credential and cannot be shared as a mod.",
    );

    // Same identity the Store pins use, so the same change taken from a
    // fork and from the Store is recognized as one mod.
    const identity = hash(
      spec.app === "t3" ? base + patch : [spec.app, base, patch].join("\0"),
    );
    const seeded = spec.preferSubject
      ? spec.idSeed + "-" + slugify(subjects.at(-1) ?? "", 40)
      : spec.idSeed;
    const id = slugify(seeded, 72) || "change-" + identity.slice(0, 12);
    const manifest: Manifest = {
      schemaVersion: 2,
      kind: "source",
      defaultOn: false,
      version: 1,
      app: spec.app,
      id,
      title,
      summary: (
        title +
        " (" +
        files.length +
        " file(s) from " +
        spec.forkRepo +
        ")"
      ).slice(0, 500),
      description: intent.slice(0, 2000),
      author,
      base,
      target: { repo: spec.upstreamRepo, subdir: "." },
      // A raw fork or pull request carries no author declaration, so none
      // is invented here: networkHosts stays absent unless the author
      // shipped a manifest declaring it.
      metadata: { intent, checks: derivedChecks(patch) },
    };
    validate(manifest, patch);
    return {
      manifest,
      patch,
      source: spec.source(head),
      repo: spec.upstreamRepo,
      url: spec.url(head),
      identity,
    };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

async function forkChange({
  forkRepo,
  headRef,
  label,
  preferSubject = false,
}: {
  forkRepo: string;
  headRef: string;
  label: string;
  preferSubject?: boolean;
}) {
  const { upstream, app } = await upstreamFor(forkRepo);
  const seed =
    oid(headRef) || headRef === "HEAD"
      ? slugify(repoCopy(forkRepo).owner, 40)
      : slugify(repoCopy(forkRepo).owner + "-" + slugify(headRef, 40), 72);
  return synthesizeChange({
    forkRepo,
    headRef,
    upstreamRepo: upstream,
    app,
    label,
    idSeed: seed || "change",
    preferSubject,
    source: (head) => forkRepo + "@" + head,
    url: (head) => "https://github.com/" + forkRepo + "/tree/" + head,
  });
}

async function pullChange(pull: PullLink): Promise<Mod> {
  check(
    Number.isSafeInteger(pull.number) && pull.number > 0,
    "Invalid pull request number",
  );
  const { upstream, app } = await upstreamFor(pull.repo, { baseIsSelf: true });
  return synthesizeChange({
    forkRepo: pull.repo,
    headRef: pull.commit ?? "refs/pull/" + pull.number + "/head",
    upstreamRepo: upstream,
    app,
    label: pull.repo + " pull request " + pull.number,
    idSeed: "pr-" + pull.number,
    source: (head) => pull.repo + "/pull/" + pull.number + "@" + head,
    url: () => pull.url,
  });
}

async function compareChange(compare: CompareLink): Promise<Mod> {
  const { upstream, app } = await upstreamFor(compare.repo, {
    baseIsSelf: true,
  });
  const headOwner = repoCopy(compare.headRepo).owner;
  return synthesizeChange({
    forkRepo: compare.headRepo,
    headRef: compare.headRef,
    upstreamRepo: upstream,
    upstreamRef: compare.baseRef,
    app,
    label:
      compare.headRepo +
      " branch " +
      compare.headRef +
      " (compared with " +
      upstream +
      " " +
      compare.baseRef +
      ")",
    idSeed:
      slugify(headOwner + "-" + slugify(compare.headRef, 40), 72) || "change",
    source: (head) => compare.headRepo + "@" + head,
    url: () => compare.url,
  });
}

// A bare repository link, or a /tree/<ref> link with no folder below the
// ref, can be a published package at its root or a fork branch. Only the
// root contents tell them apart, so look (depth 1, no blobs) before routing.
function rootPackage(url: string, ref?: string) {
  const dir = mkdtempSync(join(tmpdir(), "an-mod-github-"));
  try {
    git(dir, ["init", "-q"]);
    git(dir, ["remote", "add", "origin", url]);
    fetchRef(dir, "origin", ref ?? "HEAD", 1);
    const names = git(dir, ["ls-tree", "--name-only", "FETCH_HEAD"]).split(
      "\n",
    );
    return names.includes("mod.json") || names.includes("mod.t3mod.json");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// At a repository root, a link that is not a fork of a known app keeps the
// package reader's own errors (for example "Missing mod.json"), exactly as
// before fork links were accepted.
async function forkOrPackage(text: string, fork: () => Promise<Mod>) {
  try {
    return await fork();
  } catch (error) {
    if (
      error instanceof Failure &&
      error.message.includes("is not a fork of a known app")
    )
      return remoteMod(text);
    throw error;
  }
}

function packagedAtRoot(url: string, ref?: string) {
  try {
    return rootPackage(url, ref);
  } catch {
    // Let remoteMod produce its canonical unreadable-repository error.
    return true;
  }
}

/**
 * Read one GitHub link as one source mod.
 *
 * Published package links keep their existing `remoteMod` behaviour exactly.
 * A focused fork branch, a pinned commit, a compare link, or an existing
 * pull request instead becomes a schema v2 mod whose patch is the diff from
 * the real upstream merge base to the pinned head revision. Nothing from
 * the linked repository is executed: it is fetched and diffed in a
 * temporary directory only, and no credentials are required or sent beyond
 * the public GitHub reads the existing package path already performs.
 */
export async function githubMod(input: string): Promise<Mod> {
  check(typeof input === "string" && input.trim(), "Expected a GitHub link");
  const text = input.trim();
  check(!/[\p{Cc}\uFFFD]/u.test(text), "Invalid GitHub link");
  check(
    !existsSync(text) && !text.startsWith("./") && !text.startsWith("../"),
    "Expected a GitHub link, not a local path. Local folders use localMod.",
  );

  const pull = pullLink(text);
  if (pull) return pullChange(pull);

  const commit = commitLink(text);
  if (commit)
    return forkChange({
      forkRepo: commit.repo,
      headRef: commit.sha,
      label: commit.repo + " commit " + commit.sha,
      preferSubject: true,
    });

  const compare = compareLink(text);
  if (compare) return compareChange(compare);

  const location = remoteLocation(text);
  if (location.tail) {
    const { ref, path } = resolveTail(location.url, location.tail);
    // A folder or file below the ref is a published package link, exactly
    // as remoteMod has always read it. A bare ref is either a package at
    // the repository root or the fork branch root.
    if (location.file || path) return remoteMod(text);
    if (packagedAtRoot(location.url, ref)) return remoteMod(text);
    return forkOrPackage(text, () =>
      forkChange({
        forkRepo: location.repo,
        headRef: ref,
        label: location.repo + " branch " + ref,
        preferSubject: oid(ref),
      }),
    );
  }
  if (location.path) return remoteMod(text);
  if (packagedAtRoot(location.url, location.ref)) return remoteMod(text);
  return forkOrPackage(text, () =>
    forkChange({
      forkRepo: location.repo,
      headRef: location.ref ?? "HEAD",
      label: location.ref
        ? location.repo + " branch " + location.ref
        : location.repo + " default branch",
      preferSubject: !location.ref || !!oid(location.ref),
    }),
  );
}
