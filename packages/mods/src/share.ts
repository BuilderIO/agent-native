import {
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { parseArgs } from "node:util";

import { bundledCatalog } from "./catalog.ts";
import { derivedChecks } from "./githubChange.ts";
import { zip, unzip, limits, names, maxZip, type Files } from "./modArchive.ts";
import {
  checkoutSources,
  hasPrivateText,
  localMod,
  type Manifest,
  origin,
  publish,
  summary,
  validate,
} from "./packages.ts";
import { checkSource } from "./policy.ts";
import {
  check,
  command,
  Failure,
  git,
  repoName,
  rootOf,
  slug,
} from "./runtime.ts";

const help = `an-mod share --title <title> [paths...]
  Shares only staged changes when something is staged (stage single hunks with git add -p),
  otherwise all tracked changes. --staged or --all chooses explicitly.
  --base <ref> (default HEAD) | --summary <text> | --id <id> | --author <name>
  --app <id> | --repo <owner/repo> | --mod-version <n>
  Nothing is written until you choose a destination and confirm.
  --network-host <host>            Declare an HTTPS destination. Repeat for each host.
  --zip <file.zip>                 Save the package as a ZIP.
  --github <owner/repo> --public   Publish to your mods repository under mods/<id>.
  --yes --digest <digest>          Skip the prompt for the exact package you previewed.
  --dry-run | --json`;

function staged<T>(files: Files, work: (dir: string) => T) {
  const dir = mkdtempSync(join(tmpdir(), "an-mod-share-"));
  const remove = () => rmSync(dir, { recursive: true, force: true });
  try {
    for (const name of names) writeFileSync(join(dir, name), files[name]);
    const result = work(dir);
    if (result instanceof Promise) return result.finally(remove) as T;
    remove();
    return result;
  } catch (error) {
    remove();
    throw error;
  }
}

export function readSharedZip(path: string) {
  const stat = lstatSync(path, { throwIfNoEntry: false });
  check(
    stat?.isFile() && stat.size <= maxZip,
    "Expected a mod ZIP of at most 4 MiB: " + path,
  );
  let files: Files;
  try {
    files = unzip(readFileSync(path));
  } catch (error) {
    throw new Failure(
      2,
      error instanceof Error ? error.message : "Invalid ZIP",
    );
  }
  return staged(files, (dir) => localMod(dir));
}

function catalogApp(root: string, common: string) {
  const sources = checkoutSources({ root, common });
  return bundledCatalog().apps.find((a) => sources.matches(a.repo));
}

function changes(
  cwd: string,
  base: string,
  cached: boolean,
  paths: string[],
): string {
  return (
    command(cwd, "git", [
      "diff",
      ...(cached ? ["--cached"] : []),
      "--no-color",
      "--no-ext-diff",
      "--no-textconv",
      "--no-renames",
      "--no-relative",
      "--full-index",
      "--unified=3",
      "--inter-hunk-context=0",
      "--src-prefix=a/",
      "--dst-prefix=b/",
      base,
      "--",
      ...(paths.length ? paths.map((p) => ":(literal)" + p) : [":(top)"]),
      ":(top,exclude).agent-native",
    ])
      // Git copies a line from outside the hunk into its header. Drop it, so the
      // package holds only the changed lines and their context.
      .replace(/^(@@ -\S+ \+\S+ @@).*$/gm, "$1")
  );
}

async function confirm(question: string) {
  const rl = createInterface({ input: process.stdin, output: process.stderr });
  rl.on("SIGINT", () => rl.close());
  try {
    process.stderr.write(question + " [y/N] ");
    for await (const line of rl) return /^(y|yes)$/i.test(line.trim());
    return false;
  } finally {
    rl.close();
  }
}

export async function share(
  args: string[],
  cwd: string,
): Promise<Record<string, unknown>> {
  const text = { type: "string" } as const,
    flag = { type: "boolean" } as const;
  const { values: v, positionals: paths } = (() => {
    try {
      return parseArgs({
        args,
        allowPositionals: true,
        options: {
          base: text,
          title: text,
          summary: text,
          id: text,
          app: text,
          repo: text,
          author: text,
          "mod-version": text,
          "network-host": { type: "string", multiple: true },
          zip: text,
          github: text,
          digest: text,
          staged: flag,
          all: flag,
          public: flag,
          yes: flag,
          "dry-run": flag,
          json: flag,
          help: flag,
        },
      });
    } catch (e) {
      throw new Failure(2, String(e));
    }
  })();
  if (v.help) return { help };
  check(!(v.staged && v.all), "Choose --staged or --all, not both");
  check(v.zip !== "" && v.github !== "", "Expected a nonempty destination");
  const title = v.title?.trim();
  check(title, "Supply --title <title>. See share --help.");

  const { root, common } = rootOf(cwd);
  const base = v.base ?? "HEAD";
  check(/^[\w][\w./~^-]*$/.test(base), "Invalid base");
  const commit = git(root, ["rev-parse", "--verify", base + "^{commit}"]);
  const cached =
    !!v.staged ||
    (!v.all && !!git(root, ["diff", "--cached", "--name-only", "HEAD"]));
  const patch = changes(cwd, commit, cached, paths);
  check(
    patch,
    cached
      ? "Nothing is staged to share. Stage changes with git add -p."
      : "No tracked changes to share. Stage new files with git add.",
  );

  const app = catalogApp(root, common);
  const repo = v.repo ?? app?.repo ?? origin(root) ?? "local/" + basename(root);
  check(repoName(repo), "Supply --repo <owner/repo> for the app you changed");
  const name = (value: string) =>
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80);
  const id = v.id ?? name(title);
  check(slug(id), "Supply --id with lowercase letters, numbers or hyphens");
  const appId =
    v.app ??
    bundledCatalog().apps.find(
      (a) => a.repo.toLowerCase() === repo.toLowerCase(),
    )?.id ??
    name(basename(repo));
  // The same name Git would put on a commit.
  const author =
    v.author?.trim() ||
    git(root, ["var", "GIT_AUTHOR_IDENT"]).replace(/ <.*$/, "");
  check(author, "Supply --author <public name>");
  const description = v.summary?.trim() || title;
  const manifest: Manifest = {
    schemaVersion: 2,
    kind: "source",
    defaultOn: false,
    app: appId,
    id,
    version: Number(v["mod-version"] ?? 1),
    title,
    summary: description,
    description,
    author,
    base: commit,
    target: { repo, subdir: "." },
    metadata: {
      intent: description,
      checks: derivedChecks(patch),
      ...(v["network-host"] ? { networkHosts: v["network-host"] } : {}),
    },
  };
  validate(manifest, patch);
  checkSource(patch, repo, manifest.metadata.networkHosts);
  const files: Files = {
    "mod.json": Buffer.from(JSON.stringify(manifest, null, 2) + "\n"),
    "README.md": Buffer.from("# " + title + "\n\n" + description + "\n"),
    "changes.patch": Buffer.from(patch),
  };
  for (const file of names) {
    check(files[file].length <= limits[file], file + " is too large to share");
    check(
      !hasPrivateText(files[file].toString()),
      "A private path or credential is in " +
        file +
        ". Remove it from the shared changes, then preview again.",
    );
  }

  return staged(files, async (dir) => {
    const mod = localMod(dir);
    const archive = v.zip ? resolve(cwd, v.zip) : undefined;
    check(!archive || archive.endsWith(".zip"), "Name the file <name>.zip");
    let to: string | undefined;
    if (v.github) {
      check(repoName(v.github), "Use --github <owner/repo>");
      to = v.github + "/mods/" + id;
    }
    const { files: touched } = summary(mod);
    const untracked = cached
      ? []
      : git(root, ["ls-files", "--others", "--exclude-standard", "-z"])
          .split("\0")
          .filter(Boolean);
    const newer = !git(root, ["branch", "-r", "--contains", commit]);
    const review = [
      title + " (" + id + " v" + manifest.version + ") by " + author,
      "App: " + appId + " (" + repo + ") at " + commit,
      "Sharing " +
        (cached ? "staged changes only" : "all tracked changes") +
        ":",
      ...touched.map((f) => "  " + f.file + " +" + f.added + " -" + f.removed),
      ...(untracked.length
        ? [untracked.length + " untracked file(s) are not included."]
        : []),
      ...(newer
        ? [
            "Warning: the base commit isn't on any remote branch. Others may be unable to apply this mod. Choose an upstream commit with --base.",
          ]
        : []),
      "",
      ...names.flatMap((f) => ["--- " + f + " ---", files[f].toString()]),
      "Digest: " + mod.digest,
    ].join("\n");
    const result = {
      digest: mod.digest,
      selection: cached ? "staged" : "all",
      mod: summary({ ...mod, source: "share" }),
      package: Object.fromEntries(names.map((f) => [f, files[f].toString()])),
    };
    const preview = async (next: string) => ({
      ...result,
      state: "planned",
      ...(to && {
        github: await publish(dir, to, { dry: true, yes: false, json: true }),
      }),
      next,
      ...(!v.json && { brief: review + "\n\n" + next }),
    });

    const interactive = !!(
      !v.json &&
      !v.yes &&
      !process.env.CI &&
      process.stdin.isTTY &&
      process.stderr.isTTY
    );
    if (v["dry-run"] || (!archive && !to))
      return preview(
        "Nothing was written. Add --zip <file.zip> or --github <owner/repo> --public.",
      );
    if (to && !v.public)
      return preview(
        "Nothing was written. A public upload needs --public: anyone may see the files above and the Git names and emails.",
      );
    if (!interactive && !v.yes)
      return preview(
        "Nothing was written. Review the files, then repeat with --yes --digest " +
          mod.digest +
          ".",
      );
    if (v.yes)
      check(
        v.digest,
        "Preview first, then pass --yes --digest <digest> for that package",
      );
    check(
      !v.digest || v.digest === mod.digest,
      "The package changed since your preview. Nothing was written.",
      3,
    );

    let saved: string | undefined;
    if (interactive) console.error(review);
    if (archive) {
      if (interactive)
        check(
          await confirm("Save these files to " + archive + "?"),
          "Nothing was written.",
        );
      mkdirSync(resolve(archive, ".."), { recursive: true });
      try {
        writeFileSync(archive, zip(files), { flag: "wx" });
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
        throw new Failure(2, "Already exists: " + archive);
      }
      check(
        readSharedZip(archive).digest === mod.digest,
        "The saved ZIP does not match the preview",
        1,
      );
      saved = archive;
    }
    const published = to
      ? await publish(dir, to, { dry: false, yes: !!v.yes, json: !!v.json })
      : undefined;
    return {
      ...result,
      state: "ok",
      ...(saved && { zip: saved }),
      ...(published && { github: published }),
      ...(!v.json && {
        brief: [
          ...(saved ? ["Saved " + saved] : []),
          ...(published
            ? ["Published " + ("url" in published ? published.url : to)]
            : []),
          ...(published && "install" in published ? [published.install] : []),
        ].join("\n"),
      }),
    };
  });
}
