import { existsSync, realpathSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";

import {
  cargoTools,
  install,
  openApp,
  requireCargo,
  shortcut,
} from "./apps.ts";
import {
  catalog,
  type Catalog,
  type Listing,
  fromStore,
  listing,
  search,
} from "./catalog.ts";
import { launchTarget } from "./checkout.ts";
import { openDesktop } from "./desktop.ts";
import { githubMod } from "./githubChange.ts";
import {
  type Mod,
  init,
  localMod,
  publish,
  summary,
  diff,
  checkoutSources,
  validate,
} from "./packages.ts";
import {
  authorizeLaunch,
  bundledPatch,
  checkRevocations,
  checkSource,
  checkCandidate,
} from "./policy.ts";
import {
  installed,
  inventory,
  modInstall,
  repoId,
  nativeApps,
} from "./registry.ts";
import {
  appHome,
  check,
  Failure,
  git,
  hash,
  rootOf,
  shellQuote,
  slug,
} from "./runtime.ts";
import { share, readSharedZip } from "./share.ts";
import { installSkills } from "./skills.ts";
import { project } from "./transaction.ts";
import { tidyCopies } from "./unused-copies.ts";
import { checkUpdates, updates, updateNotice } from "./updates.ts";

export { catalogData } from "./catalog.ts";
export { project, localMod };
export { validate } from "./packages.ts";
export { Failure } from "./runtime.ts";
function inCheckout() {
  for (let path = process.cwd(); ; path = dirname(path)) {
    if (existsSync(join(path, ".git"))) return true;
    if (dirname(path) === path) return false;
  }
}
const help = `npx an-mod <command> (Node 22.18+ and Git)
Excalidraw uses automatic Node 22 selection on macOS and Linux (arm64/x64).
  <app> <mod> [--dir <apps-home> | --repo <clone>] [--plan] [--yes] [--foreground] (e.g. t3-code simple-sidebar)
    First run: install (default) or remember a trusted clone. --yes skips the prompt.
  list --apps | status --repo <app> (use --dir <parent> or desktop:<app> for duplicates)
  install <slug|owner/repo[@ref]> [--dir <apps-home>] [--dock] [--desktop-base] [--no-setup]
  open <app> [--yes] | shortcut add|remove <app>
  skills install [--agent <name>] [--global] [--yes]
  search [query] (alias: find) [--repo <target>] | info <ref|github-url> [--catalog <file>]
  add <ref|github-url>... [--repo <target>] [--plan] | list | status | remove <id>... | rollback
  resolve <operation> --verify|--commit
  init <id> | diff [--base <ref>] | validate [dir]
  share --title <title> [--staged|--all] [paths...] [--zip <file>] [--github <owner/repo> --public]
  publish [dir] --to <owner/repo/path> [--dry-run] [--yes]
    Review the files and Git identity first. --yes skips the question and is required to push with --json.
  updates enable [--daily|--weekly] | updates status | updates disable | update --check
All commands accept --json. For skills install --json, also pass --yes.
Add finds the mod’s installed app. Use --repo <path> for a checkout or fork with a matching GitHub origin or upstream.
A mod ref is a Store ID, a folder, owner/repo/path@ref, github:owner/repo/path or a github.com URL
(repo, /tree/<ref>/<path> or /blob/<ref>/<path>/mod.json).`;
const flags = {
  agent: "s",
  global: "",
  yes: "",
  apps: "",
  scheduled: "",
  foreground: "",
  json: "",
  help: "",
  plan: "",
  dock: "",
  "no-setup": "",
  "desktop-base": "",
  verify: "",
  commit: "",
  "dry-run": "",
  weekly: "",
  daily: "",
  check: "",
  repo: "s",
  dir: "s",
  base: "s",
  to: "s",
  catalog: "s",
};
const allowed: Record<string, string[]> = {
  launch: ["dir", "repo", "plan", "foreground", "yes", "catalog"],
  install: ["dir", "dock", "no-setup", "desktop-base", "catalog"],
  open: ["dir", "foreground", "yes"],
  shortcut: ["dir"],
  skills: ["agent", "global", "yes"],
  search: ["catalog", "repo", "dir"],
  info: ["catalog"],
  add: ["plan", "catalog", "repo", "dir"],
  list: ["repo", "dir", "apps"],
  status: ["repo", "dir"],
  remove: ["repo", "dir"],
  rollback: ["repo", "dir"],
  resolve: ["repo", "dir", "commit", "verify"],
  init: ["base", "repo", "dir"],
  diff: ["base", "repo", "dir"],
  validate: [],
  publish: ["to", "dry-run", "yes"],
  updates: ["daily", "weekly"],
  update: ["check", "catalog", "scheduled"],
};
function storeReference(ref: string) {
  if (!/^https:\/\/(?:www\.)?agent-native\.com\//i.test(ref)) return ref;
  const url = new URL(ref);
  const path =
    /^\/(?:[a-z]{2}(?:-[A-Z]{2})?\/)?apps\/mods\/([a-z0-9-]+)\/?$/.exec(
      url.pathname,
    );
  const query =
    /^\/apps\/?$/.test(url.pathname) && url.searchParams.get("tab") === "mods"
      ? url.searchParams.getAll("mod")
      : [];
  const id = path?.[1] ?? (query.length === 1 ? query[0] : undefined);
  check(id && slug(id), "Expected an Agent-Native mod link");
  return id;
}
const isRemote = (ref: string) =>
  ref.includes("/") || /^(?:https?|github):/i.test(ref);
function readLocal(ref: string): Mod {
  return ref.toLowerCase().endsWith(".zip")
    ? readSharedZip(ref)
    : localMod(ref, true);
}
async function checkInstall(mods: Mod[]) {
  for (const mod of mods) checkCandidate(mod, mod.patch);
  await checkRevocations(
    mods.map((m) => ({ digest: hash(m.patch), source: m.source })),
    mods.some((m) => !bundledPatch(m.repo, m.manifest.id, hash(m.patch))),
  );
}
function announce(mod: Mod) {
  const { title, id, version, author, files, url } = summary(mod);
  const added = files.reduce((n, f) => n + f.added, 0),
    removed = files.reduce((n, f) => n + f.removed, 0);
  console.error(
    `Applying ${title} (${id} v${version}) by ${author}\n  from ${url}\n  ${files.length} file(s), +${added} -${removed}: ${files.map((f) => f.file).join(", ")}\n  Review the result with git diff before using it. Roll back with an-mod rollback.`,
  );
}
export async function run(args: string[]): Promise<Record<string, unknown>> {
  if (args[0] === "share") return share(args.slice(1), process.cwd());
  const options = Object.fromEntries(
    Object.entries(flags).map(([name, kind]) => [
      name,
      { type: kind ? ("string" as const) : ("boolean" as const) },
    ]),
  );
  const parsed = (() => {
    try {
      return parseArgs({ args, options, allowPositionals: true });
    } catch (e) {
      throw new Failure(2, String(e));
    }
  })();
  const v = parsed.values,
    [command, ...p] = parsed.positionals,
    action =
      command === "find"
        ? "search"
        : command &&
            !Object.hasOwn(allowed, command) &&
            p.length === 1 &&
            command !== "help"
          ? "launch"
          : command;
  if (!action || v.help || action === "help") return { help };
  check(
    Object.hasOwn(allowed, action) &&
      Object.keys(v).every(
        (key) => key === "json" || allowed[action]?.includes(key),
      ),
    "Unknown command or option. See --help.",
  );
  check(
    v.repo !== "" && v.dir !== "",
    "Expected a nonempty target or directory",
  );
  const value = (key: string) =>
    typeof v[key] === "string" ? (v[key] as string) : undefined;
  const repo = value("repo"),
    dir = value("dir"),
    file = value("catalog") ?? process.env.AGENT_NATIVE_MODS_CATALOG;
  const count = (min: number, max = min) =>
    check(
      p.length >= min && p.length <= max,
      "Invalid arguments for " + action,
    );
  const first =
    action === "info" || action === "launch"
      ? storeReference(p[0] ?? "")
      : (p[0] ?? "");
  if (action === "launch") {
    count(1);
    check(command && command !== "launch", "Supply an app and a mod ID.");
    check(!repo || !dir, "Choose --repo <clone> or --dir <parent>, not both.");
    const cargoEnv = v.plan
      ? undefined
      : requireCargo(command, repo ? dirname(resolve(repo)) : dir);
    const { data, origin: catalogOrigin, reason } = await catalog(file);
    if (reason)
      console.error(
        "Using the " + catalogOrigin + " mod catalog. " + reason + ".",
      );
    return launchMod(
      data,
      command,
      first,
      dir,
      repo,
      !!(
        process.stdin.isTTY &&
        process.stderr.isTTY &&
        !process.env.CI &&
        !v.plan &&
        !v.json &&
        !v.yes &&
        !dir
      ),
      !!v.plan,
      !!v.foreground,
      cargoEnv,
      !!v.yes,
    );
  }
  if (action === "skills") {
    count(1);
    check(first === "install", "Use skills install");
    return installSkills(value("agent"), !!v.global, !!v.yes, !!v.json);
  }
  if (action === "install") {
    count(1);
    if (!first.includes("/")) requireCargo(first, dir);
    return install(
      first,
      first.includes("/") || nativeApps.some((a) => a.id === first)
        ? undefined
        : (await catalog(file)).data,
      dir,
      !!v.dock,
      !!v["desktop-base"],
      !v["no-setup"],
    );
  }
  if (action === "open") {
    count(1);
    const app = installed(first, dir);
    check(app, "Unknown installed app");
    if (app.owner === "desktop") return openDesktop(app);
    const state = project(app.root).status();
    await authorizeLaunch(app.root, state.repo, state.mods, !!v.yes);
    const result = await openApp(app, !!v.foreground, state.commit);
    return { ...result, next: updateNotice(app.root, String(result.commit)) };
  }
  if (action === "shortcut") {
    count(2);
    check(process.platform === "darwin", "Shortcuts require macOS");
    const app = installed(p[1] ?? "", dir);
    check(app?.owner === "cli", "Manage this shortcut in Desktop");
    return { bundle: shortcut(app, first) };
  }
  if (action === "search" || action === "info") {
    if (action === "info") count(1);
    if (
      action === "info" &&
      first === p[0] &&
      (existsSync(first) || isRemote(first))
    )
      return {
        mod: summary(
          existsSync(first) ? readLocal(first) : await githubMod(first),
        ),
      };
    const { data, origin: catalogOrigin, reason } = await catalog(file);
    if (action === "info")
      return { mod: listing(data, first), catalogOrigin, reason };
    const sources =
      repo && existsSync(repo) ? checkoutSources(rootOf(repo)) : undefined;
    const coordinate = repo?.replace(/^desktop:/, "");
    const matches = data.apps.filter((a) =>
      sources
        ? sources.matches(a.repo)
        : a.id === coordinate ||
          a.repo.toLowerCase() === coordinate?.toLowerCase() ||
          a.aliases?.some(
            (alias) => alias.toLowerCase() === coordinate?.toLowerCase(),
          ),
    );
    return {
      mods: search(data, p.join(" ")).filter(
        (m) => !repo || matches.some((a) => a.id === m.app),
      ),
      catalogOrigin,
      reason,
    };
  }
  if (action === "updates") {
    count(1);
    check(
      !(v.daily && v.weekly) && (!(v.daily || v.weekly) || first === "enable"),
      "Choose one frequency for enable",
    );
    return updates(first, !!v.weekly);
  }
  if (action === "update") {
    count(0);
    check(v.check, "Use update --check");
    return checkUpdates(file, !!v.scheduled);
  }
  if (action === "validate") {
    count(0, 1);
    const location = first || ".";
    const { manifest, digest, patch, repo } = location.endsWith(".zip")
      ? readSharedZip(location)
      : localMod(location);
    const checks = checkSource(patch, repo, manifest.metadata.networkHosts);
    return { manifest, digest, checks, aiCheck: "No AI check was run" };
  }
  if (action === "publish") {
    count(0, 1);
    const to = value("to");
    check(to, "Supply --to owner/repo/path");
    return publish(first || ".", to, {
      dry: !!v["dry-run"],
      yes: !!v.yes,
      json: !!v.json,
    });
  }
  const inspect = action === "list" || action === "status";
  if (inspect) count(0);
  if (v.apps || (inspect && !repo && (dir || !inCheckout()))) {
    check(!repo, "Use --apps without --repo");
    return inventory(dir);
  }
  if (action === "add") count(1, 100);
  const add = action === "add" ? await prepareAdd(p, file) : undefined;
  const app =
    !repo && add
      ? modInstall(add.app, add.repo, dir)
      : repo && (slug(repo) || repo.startsWith("desktop:"))
        ? installed(repo, dir, !!dir || repo.startsWith("desktop:"))
        : undefined;
  if (
    app &&
    repo &&
    !dir &&
    !repo.startsWith("desktop:") &&
    existsSync(repo) &&
    realpathSync(repo) !== app.root
  )
    throw new Failure(
      3,
      "Ambiguous app and local path. Use ./" +
        repo +
        " or select an install with --dir or desktop:<app>.",
    );
  if (app?.owner === "desktop") {
    if (inspect) return { ...app };
    if (add?.listing) {
      const mod = add.listing;
      check(
        mod.app === app.id && mod.id.length <= 80,
        "Choose a Store mod for " + app.id,
      );
      const url = "agentnative-app://store/mod/" + mod.id;
      return {
        state: "requires_desktop",
        url,
        next: "Review this mod in Desktop at " + url,
      };
    }
    throw new Failure(
      2,
      "Desktop owns this app. Manage changes in Desktop at agentnative-app://store/app/" +
        app.id,
    );
  }
  if (add && !app && !repo)
    check(
      !dir && !process.env.AGENT_NATIVE_APPS_DIR && inCheckout(),
      "No matching install. Run an-mod install " +
        add.app +
        " or pass --repo <path>.",
    );
  check(
    !dir || app,
    "Use --dir with --repo <app> to select an install, or use --repo <path> alone.",
  );
  const checkout = rootOf(app?.root ?? repo ?? ".");
  const { root } = checkout;
  if (add) {
    check(
      add.repo,
      "This listing requires Desktop and has no standalone source patch",
    );
    check(
      !app || app.id === add.app || app.id === repoId(add.repo),
      "Mod targets " + add.app,
    );
    const sources = checkoutSources(checkout);
    check(
      sources.matches(add.repo) ||
        (!app &&
          sources.localOnly &&
          add.localBase &&
          git(root, ["rev-parse", "HEAD"]) === add.localBase),
      "Mod targets " +
        add.repo +
        ". Choose a matching install or pass --repo <path> with a matching GitHub origin or upstream.",
    );
    const mods = await add.load();
    if (!v.plan) await checkInstall(mods);
    if (!v.plan && !v.json) for (const mod of mods) if (mod.url) announce(mod);
    return withSkill(["/an-mod-add", ...p, "--repo " + root], () =>
      project(root).change(mods, [], !!v.plan),
    );
  }
  if (action === "diff") {
    count(0);
    return { patch: diff(root, value("base") ?? "HEAD") };
  }
  if (action === "init") {
    count(1);
    return init(root, first, value("base") ?? "HEAD");
  }
  const targetRepo = project(root);
  if (inspect) {
    const current = targetRepo.status(true);
    return {
      ...current,
      next: updateNotice(root, current.commit),
      ...(app && {
        owner: app.owner,
        id: app.id,
        lastOpenedAt: app.lastOpenedAt,
      }),
    };
  }
  if (action === "rollback") {
    count(0);
    return targetRepo.rollback();
  }
  if (action === "resolve") {
    count(1);
    check(!!v.verify !== !!v.commit, "Choose --verify or --commit");
    return targetRepo.resume(first, v.verify ? "verify" : "commit");
  }
  count(1, 100);
  const result = targetRepo.change([], p);
  if (!("mods" in result) || result.mods.length) return result;
  return {
    ...result,
    next:
      "All mods removed. The app itself stays installed at " +
      root +
      ". " +
      tidyCopies(root, result.commit) +
      result.next,
  };
}

async function prepareAdd(refs: string[], file?: string) {
  let store: Catalog | undefined;
  const pending: {
    app: string;
    repo: string | undefined;
    localBase?: string | undefined;
    listing?: Listing;
    load: () => Mod | Promise<Mod>;
  }[] = [];
  for (const raw of refs) {
    const ref = storeReference(raw);
    const local = ref === raw && existsSync(ref);
    if (local || isRemote(ref)) {
      const mod = local ? readLocal(ref) : await githubMod(ref);
      pending.push({
        app: mod.manifest.app,
        repo: mod.repo,
        localBase: local ? mod.manifest.base : undefined,
        load: () => mod,
      });
    } else {
      const data = (store ??= (await catalog(file)).data);
      const row = listing(data, ref);
      pending.push({
        app: row.app,
        repo: data.apps.find((a) => a.id === row.app)?.repo,
        listing: row,
        load: () => fromStore(data, ref),
      });
    }
  }
  const first = pending[0];
  check(
    first &&
      pending.every(
        (m) =>
          m.app === first.app &&
          m.repo?.toLowerCase() === first.repo?.toLowerCase(),
      ),
    "Choose mods for the same app and repository",
  );
  return {
    app: first.app,
    repo: first.repo,
    localBase: pending.every((item) => item.localBase === first.localBase)
      ? first.localBase
      : undefined,
    listing: pending.length === 1 ? first.listing : undefined,
    load: async () => {
      const mods: Mod[] = [];
      for (const mod of pending) mods.push(await mod.load());
      return mods;
    },
  };
}

// Name the skill that can finish a mod that doesn't fit this copy yet.
function withSkill<T>(words: (string | undefined)[], work: () => T): T {
  try {
    return work();
  } catch (error) {
    if (error instanceof Failure && error.code === 4)
      error.details.skill = words.filter(Boolean).join(" ");
    throw error;
  }
}

// Bare IDs use the published catalog. Explicit paths opt into trusted source packages.
async function launchMod(
  data: Catalog,
  name: string,
  ref: string,
  dir: string | undefined,
  repo: string | undefined,
  interactive: boolean,
  plan = false,
  foreground = false,
  cargoEnv?: NodeJS.ProcessEnv,
  yes = false,
) {
  const requested = name === "t3-code" ? "t3" : name;
  check(
    data.apps.some((a) => a.id === requested),
    "Unknown app: " + name,
  );
  const row = isRemote(ref) ? undefined : listing(data, ref);
  // The legacy vscode search alias belongs to code-server. A listing identifies its own app.
  const id =
    requested === "vscode" && row?.app === "code-server" ? row.app : requested;
  const native = nativeApps.find((a) => a.id === id);
  const target = data.apps.find((a) => a.id === id);
  check(target, "Unknown app: " + name);
  check(
    !native || (native.repo === target.repo && native.base === target.base),
    "This version of an-mod can't build the current " +
      target.name +
      " release. Run npx an-mod@latest " +
      name +
      " " +
      ref +
      ".",
  );
  let mod: Mod;
  if (!row) {
    check(target.base, "Missing app source pin");
    mod = existsSync(ref) ? readLocal(ref) : await githubMod(ref);
    check(
      mod.manifest.app === id &&
        mod.repo.toLowerCase() === target.repo.toLowerCase() &&
        (!native || mod.manifest.base === target.base),
      "Expected a package for " + target.repo + " at " + target.base,
    );
  } else {
    check(row.app === id, "Mod targets " + row.app + ", not " + name);
    check(
      row.source && target.base === row.source.base,
      "This mod needs Desktop or a matching app release. See " + row.url,
    );
    mod = await fromStore(data, ref);
    validate(mod.manifest, mod.patch, true);
  }
  const { current, custom, remember } = await launchTarget(
    target,
    dir,
    repo,
    interactive,
  );
  const matches = (m: { identity?: string | undefined; digest: string }) =>
    mod.identity
      ? m.identity === mod.identity
      : m.digest === summary(mod).digest;
  const receipt =
    current &&
    project(current.root)
      .status()
      .mods.find((m) => m.id === mod.manifest.id);
  // The catalog can move ahead of an install. Keep opening the version the
  // person already reviewed. Replacing it stays an explicit remove and add.
  const outdated = !!(
    receipt &&
    !matches(receipt) &&
    mod.identity &&
    receipt.alias === mod.alias
  );
  check(
    !receipt || outdated || matches(receipt),
    "A different version is installed. Review the existing stack first.",
  );
  if (current && !custom)
    check(
      (receipt || current.base === target.base) &&
        checkoutSources(rootOf(current.root)).matches(target.repo),
      "Installed app differs from the pinned source. Use --dir <new parent>.",
    );
  const next = outdated
    ? "The Store now lists a different version of " +
      mod.manifest.title +
      ". Your installed version stays in place. " +
      (current.base === target.base
        ? "To replace it, run npx an-mod remove " +
          mod.manifest.id +
          " --repo " +
          shellQuote(current.root) +
          " and repeat this command."
        : "It needs a newer " +
          target.name +
          ". Repeat this command with --dir <new parent> for a separate copy.")
    : undefined;
  if (plan)
    return {
      state: "planned",
      app: id,
      repo: target.repo,
      mod: summary(mod),
      installed: !!receipt,
      warning: cargoTools(id, repo ? dirname(resolve(repo)) : dir)?.warning,
      root: current?.root,
      custom,
      next,
    };
  if (native && !current)
    console.error(
      "Installing " + native.name + ". The first build takes several minutes.",
    );
  const app =
    current ?? (await install(id, data, appHome(dir), false, false, false));
  check(
    app.launch.length,
    "No known launch command. Inspect the app instructions in " + app.root,
  );
  const stack = project(app.root);
  if (!receipt) {
    await checkInstall([mod]);
    if (native) console.error("Applying " + mod.manifest.title + "...");
    const copy = custom ? "--repo " + app.root : dir && "--dir " + dir;
    withSkill(["/an-mod", name, ref, copy], () => stack.change([mod]));
  }
  const status = stack.status();
  check(
    status.mods.some(
      (m) =>
        m.id === mod.manifest.id &&
        (outdated ? m.digest === receipt.digest : matches(m)),
    ),
    "Mod is no longer installed",
    3,
  );
  await authorizeLaunch(app.root, status.repo, status.mods, yes);
  remember?.();
  return {
    ...(await openApp(app, foreground, status.commit, !custom, cargoEnv)),
    root: app.root,
    branch: status.branch,
    mod: mod.manifest.id,
    next,
  };
}
