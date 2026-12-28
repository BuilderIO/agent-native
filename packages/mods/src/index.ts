import { existsSync, realpathSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";

import {
  cargoTools,
  ensureActiveSource,
  hasLaunchCommand,
  install,
  openApp,
  requireCargo,
  shortcut,
} from "./apps.ts";
import {
  catalog,
  type App,
  type Catalog,
  type Listing,
  fromStore,
  listing,
  search,
} from "./catalog.ts";
import { launchTarget } from "./checkout.ts";
import { publishApp, reportApp, withdrawApp } from "./communityApps.ts";
import { openDesktop } from "./desktop.ts";
import { discover } from "./directory.ts";
import { githubMod } from "./githubChange.ts";
import {
  type InstallReportTarget,
  fetchOptionalInstallCount,
  reportStoreInstalls,
  resolveAppInstallTarget,
  resolveModInstallTarget,
  resolveOfficialModTarget,
} from "./installCounts.ts";
import {
  type Mod,
  init,
  localMod,
  remoteLocation,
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
  app <owner/repo[@revision]|GitHub URL> [--dir <apps-home>] [--yes] [--foreground]
  open <app> [--yes] | shortcut add|remove <app>
  skills install [--agent <name>] [--global] [--yes]
  search [query] (alias: find) [--repo <target>] | info <ref|github-url> [--catalog <file>]
  add <ref|github-url>... [--repo <target>] [--plan] | list | status | remove <id>... | rollback
  resolve <operation> --verify|--commit
  init <id> | diff [--base <ref>] | validate [dir]
  share --title <title> [--staged|--all] [paths...] [--zip <file>] [--github <owner/repo> --public]
  publish app [owner/repo|GitHub URL] [--dry-run] [--yes --digest <digest>]
  report app <owner/repo> --reason <text> | withdraw app --id <listing-id>
  publish [dir] --to <owner/repo/path> [--dry-run] [--yes]
    Review the files and Git identity first. --yes skips the question and is required to push with --json.
  updates enable [--daily|--weekly] | updates status | updates disable | update --check
All commands accept --json. For skills install --json, also pass --yes.
Add finds the mod’s installed app. Use --repo <path> for a checkout or fork with a matching GitHub origin or upstream.
A mod ref is a mod ID, a folder, owner/repo/path@ref, github:owner/repo/path or a github.com URL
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
  dev: "",
  verify: "",
  commit: "",
  "dry-run": "",
  "expect-patch": "s",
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
  launch: [
    "dir",
    "repo",
    "plan",
    "foreground",
    "yes",
    "catalog",
    "expect-patch",
  ],
  app: ["dir", "yes", "foreground", "dev"],
  install: ["dir", "dock", "no-setup", "desktop-base", "catalog"],
  open: ["dir", "foreground", "yes", "dev"],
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
const cutoutNotice =
  "Apple’s subject detection requires Agent-Native Desktop on macOS 14 or later. This standalone build uses PhotoCraft’s own cutout.";
function announce(mod: Mod) {
  const { title, id, version, author, files, url } = summary(mod);
  const added = files.reduce((n, f) => n + f.added, 0),
    removed = files.reduce((n, f) => n + f.removed, 0);
  console.error(
    `Applying ${title} (${id} v${version}) by ${author}\n  from ${url}\n  ${files.length} file(s), +${added} -${removed}: ${files.map((f) => f.file).join(", ")}\n  Review the result with git diff before using it. Roll back with an-mod rollback.`,
  );
}
export async function run(args: string[]): Promise<Record<string, unknown>> {
  if (args[1] === "app" || args[1] === "--app") {
    if (args[0] === "publish" && !args.includes("--to"))
      return publishApp(args.slice(2), process.cwd());
    if (args[0] === "withdraw")
      return withdrawApp(args.slice(2), process.cwd());
    if (args[0] === "report") return reportApp(args.slice(2), process.cwd());
  }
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
    if (
      !v.json &&
      command === "photocraft" &&
      first === "photocraft-clean-cutout"
    )
      console.error(cutoutNotice);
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
      value("expect-patch"),
      !!file,
      !!v.json,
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
    const catalogData =
      first.includes("/") || nativeApps.some((a) => a.id === first)
        ? undefined
        : (await catalog(file)).data;
    const result = await install(
      first,
      catalogData,
      dir,
      !!v.dock,
      !!v["desktop-base"],
      !v["no-setup"],
    );
    const target = resolveAppInstallTarget({
      appId: result.id,
      official: !first.includes("/"),
      repo: first.includes("/") ? remoteLocation(first).repo : undefined,
      revision: result.base,
      catalog: catalogData,
    });
    if (target) reportStoreInstalls([target], { offline: !!file });
    return result;
  }
  if (action === "app") {
    count(1);
    const remote = remoteLocation(first);
    check(
      !remote.path &&
        !remote.tail &&
        (!remote.ref || /^[0-9a-f]{40}$/.test(remote.ref)),
      "Use a GitHub repository and an optional full commit.",
    );
    const id = repoId(remote.repo);
    const current = installed(id, appHome(dir), false);
    check(current?.owner !== "desktop", "Desktop owns this app.");
    check(
      !current ||
        (current.communityRepo?.toLowerCase() === remote.repo.toLowerCase() &&
          (!remote.ref || current.base === remote.ref)),
      "Different install. Choose another --dir.",
    );
    if (!current && remote.ref)
      await checkRevocations(
        [{ digest: remote.ref, source: first }],
        true,
        "apps",
      );
    const app =
      current ??
      (await install(
        first,
        undefined,
        appHome(dir),
        false,
        false,
        false,
        remote.repo,
      ));
    const state = project(app.root).status();
    await authorizeLaunch(app.root, state.repo, state.mods, !!v.yes, app);
    const reportFreshApp = () => {
      if (current) return;
      const target = resolveAppInstallTarget({
        repo: remote.repo,
        revision: app.base,
      });
      if (target) reportStoreInstalls([target], { offline: !!file });
    };
    if (!hasLaunchCommand(app, state.commit)) {
      return {
        state: "source_ready",
        source: app.root,
        root: app.root,
        next: "Inspect this repository's README for build and launch instructions.",
      };
    }
    const launched = await openApp(
      app,
      !!v.foreground,
      state.commit,
      true,
      undefined,
      v.dev ? "dev" : undefined,
    );
    if (launched.state !== "source_ready") reportFreshApp();
    return { ...launched, root: app.root };
  }
  if (action === "open") {
    count(1);
    const app = installed(first, dir);
    check(app, "Unknown installed app");
    if (app.owner === "desktop") return openDesktop(app);
    const state = project(app.root).status();
    await authorizeLaunch(app.root, state.repo, state.mods, !!v.yes, app);
    const result = await openApp(
      app,
      !!v.foreground,
      state.commit,
      true,
      undefined,
      v.dev ? "dev" : undefined,
    );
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
    ) {
      if (existsSync(first)) return { mod: summary(readLocal(first)) };
      const mod = await githubMod(first);
      const info = summary(mod);
      const target = file ? undefined : resolveModInstallTarget(mod);
      const installs = target
        ? await fetchOptionalInstallCount(target, { offline: !!file })
        : undefined;
      return { mod: installs !== undefined ? { ...info, installs } : info };
    }
    const { data, origin: catalogOrigin, reason } = await catalog(file);
    if (action === "info") {
      const row = listing(data, first);
      const target =
        !file && catalogOrigin === "live"
          ? resolveOfficialModTarget(row.id)
          : undefined;
      const installs = target
        ? await fetchOptionalInstallCount(target, { offline: !!file })
        : undefined;
      return {
        mod: installs !== undefined ? { ...row, installs } : row,
        catalogOrigin,
        reason,
      };
    }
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
      ...(await discover(
        data,
        p.join(" "),
        search(data, p.join(" ")).filter(
          (m) => !repo || matches.some((a) => a.id === m.app),
        ),
        !!file,
        repo
          ? (target) =>
              sources
                ? sources.matches(target)
                : target.toLowerCase() === coordinate?.toLowerCase() ||
                  matches.some(
                    (a) => a.repo.toLowerCase() === target.toLowerCase(),
                  )
          : undefined,
      )),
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
    const { manifest, digest, patch } = location.endsWith(".zip")
      ? readSharedZip(location)
      : localMod(location);
    const checks = checkSource(patch, manifest.metadata.networkHosts);
    return { manifest, digest, checks };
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
  let app =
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
        "Choose a mod for " + app.id,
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
  let autoInstalledApp: { repo: string; revision: string } | undefined;
  if (
    add?.repo &&
    add.external &&
    !app &&
    !repo &&
    (dir || process.env.AGENT_NATIVE_APPS_DIR || !inCheckout())
  ) {
    if (v.plan)
      return {
        state: "planned",
        repo: add.repo,
        app: add.app,
        install: true,
        mods: (await add.load()).map((m) => summary(m)),
      };
    const mods = await add.load();
    await checkInstall(mods);
    const fresh = await install(
      add.repo,
      undefined,
      appHome(dir),
      false,
      false,
      false,
      add.repo,
    );
    app = { ...fresh, owner: "cli" as const };
    autoInstalledApp = { repo: add.repo, revision: fresh.base };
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
    if (
      !v.json &&
      mods.some(
        ({ manifest }) =>
          manifest.app === "photocraft" &&
          manifest.id === "photocraft-clean-cutout",
      )
    )
      console.error(cutoutNotice);
    if (!v.plan) await checkInstall(mods);
    if (!v.plan && !v.json) for (const mod of mods) if (mod.url) announce(mod);
    const result = withSkill(["/an-mod-add", ...p, "--repo " + root], () =>
      project(root).change(mods, [], !!v.plan),
    );
    if (!v.plan && !file) {
      const targets: InstallReportTarget[] = [];
      if (autoInstalledApp) {
        const appTarget = resolveAppInstallTarget(autoInstalledApp);
        if (appTarget) targets.push(appTarget);
      }
      for (const mod of mods) {
        const modTarget = resolveModInstallTarget(mod);
        if (modTarget) targets.push(modTarget);
      }
      reportStoreInstalls(targets, { offline: !!file });
    }
    return result;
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
    let before: Set<string> | undefined;
    if (v.commit && !file) {
      try {
        before = new Set(
          targetRepo.status().mods.map((m) => m.id + "\0" + m.digest),
        );
      } catch {
        before = undefined;
      }
    }
    const result = targetRepo.resume(first, v.verify ? "verify" : "commit");
    if (
      v.commit &&
      !file &&
      before &&
      "mods" in result &&
      Array.isArray(result.mods)
    ) {
      const targets: InstallReportTarget[] = [];
      const resultRepo =
        "repo" in result && typeof result.repo === "string"
          ? result.repo
          : undefined;
      for (const m of result.mods) {
        if (before.has(m.id + "\0" + m.digest)) continue;
        const modTarget = resolveModInstallTarget({
          id: m.id,
          alias: m.alias,
          source: m.source,
          digest: m.digest,
          repo: resultRepo,
        });
        if (modTarget) targets.push(modTarget);
      }
      reportStoreInstalls(targets, { offline: !!file });
    }
    return result;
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
    external:
      pending.every((item) => !item.listing) &&
      refs.some((ref) => isRemote(ref) || ref.toLowerCase().endsWith(".zip")),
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
  expectedPatch?: string,
  offline = false,
  json = false,
) {
  const requested = name === "t3-code" ? "t3" : name;
  const row =
    isRemote(ref) || (ref.toLowerCase().endsWith(".zip") && existsSync(ref))
      ? undefined
      : listing(data, ref);
  const external = row
    ? undefined
    : existsSync(ref)
      ? readLocal(ref)
      : await githubMod(ref);
  const coordinate = requested.includes("/")
    ? remoteLocation(requested)
    : undefined;
  if (coordinate)
    check(
      !coordinate.path &&
        !coordinate.tail &&
        (!coordinate.ref || /^[a-f0-9]{40}$/.test(coordinate.ref)) &&
        coordinate.repo.toLowerCase() === external?.repo.toLowerCase(),
      "Mod targets a different repository",
    );
  const requestedId =
    requested === "vscode" && row?.app === "code-server" ? row.app : requested;
  const listed = coordinate?.ref
    ? undefined
    : data.apps.find((a) =>
        coordinate
          ? a.repo.toLowerCase() === coordinate.repo.toLowerCase()
          : a.id === requestedId,
      );
  const outside =
    external &&
    (coordinate ||
      requestedId === repoId(external.repo) ||
      requestedId === external.manifest.app)
      ? { id: repoId(external.repo), name: external.repo, repo: external.repo }
      : undefined;
  const target: App | undefined =
    listed ??
    (outside && coordinate?.ref
      ? { ...outside, base: coordinate.ref }
      : outside);
  check(target, "Unknown app: " + name);
  const id = target.id;
  const native = nativeApps.find(
    (a) => a.id === id && a.repo.toLowerCase() === target.repo.toLowerCase(),
  );
  check(
    !native ||
      !!coordinate?.ref ||
      (native.repo === target.repo && native.base === target.base),
    "This version of an-mod can't build the current " +
      target.name +
      " release. Run npx an-mod@latest " +
      name +
      " " +
      ref +
      ".",
  );
  const pdfSource =
    listed?.id === "pdfcraft" && listed.repo === "storytold/pdfcraft" && !repo;
  const buildNotice = pdfSource
    ? "This command prepares PdfCraft source. To build it, allow several minutes and use Rust 1.95 or later with Cargo, Git with your name and email set, and the Xcode Command Line Tools on Mac. You can also get PdfCraft in Agent-Native Desktop."
    : undefined;
  if (buildNotice && !plan && !json) console.error(buildNotice);
  let mod: Mod;
  if (!row) {
    check(external, "Missing mod package");
    mod = external;
    check(
      (!listed || coordinate || mod.manifest.app === id) &&
        mod.repo.toLowerCase() === target.repo.toLowerCase(),
      "Expected a package for " + target.repo,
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
  if (expectedPatch !== undefined)
    check(
      hash(mod.patch) === expectedPatch,
      "This mod changed. Review it again before installing.",
    );
  const { current, custom, remember } = await launchTarget(
    target,
    dir,
    repo,
    interactive,
  );
  if (coordinate?.ref) {
    check(
      !custom && (!current || current.base === coordinate.ref),
      "Installed app differs from the pinned source. Use --dir <new parent>.",
    );
    if (!plan)
      await checkRevocations(
        [{ digest: coordinate.ref, source: requested }],
        true,
        "apps",
      );
  }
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
    !receipt || (outdated && expectedPatch === undefined) || matches(receipt),
    "A different version is installed. Review the existing stack first.",
  );
  if (current && !custom)
    check(
      (receipt || !target.base || current.base === target.base) &&
        checkoutSources(rootOf(current.root)).matches(target.repo),
      "Installed app differs from the pinned source. Use --dir <new parent>.",
    );
  const next = outdated
    ? "Agent-Native now lists a different version of " +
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
      appRevision: current?.base ?? target.base,
      mod: summary(mod),
      installed: !!receipt,
      warning:
        buildNotice ??
        cargoTools(id, repo ? dirname(resolve(repo)) : dir)?.warning,
      root: current?.root,
      custom,
      next,
    };
  if (native && !current)
    console.error(
      "Installing " + native.name + ". The first build takes several minutes.",
    );
  const app =
    current ??
    (listed
      ? await install(id, data, appHome(dir), false, false, false)
      : await install(
          coordinate?.ref ? target.repo + "@" + coordinate.ref : target.repo,
          undefined,
          appHome(dir),
          false,
          false,
          false,
          target.repo,
        ));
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
  const reportLaunchInstalls = () => {
    if (offline) return;
    const targets: InstallReportTarget[] = [];
    if (!current) {
      const appTarget = resolveAppInstallTarget({
        appId: id,
        official: !!listed,
        repo: listed ? undefined : target.repo,
        revision: app.base,
        catalog: data,
      });
      if (appTarget) targets.push(appTarget);
    }
    if (!receipt) {
      const modTarget = row
        ? resolveOfficialModTarget(row.id)
        : resolveModInstallTarget(mod, data);
      if (modTarget) targets.push(modTarget);
    }
    reportStoreInstalls(targets, { offline });
  };
  // An app can have editable source without a known build command. Never
  // invent one or claim a running app. Leave a user's own checkout untouched.
  if (!hasLaunchCommand(app, status.commit)) {
    const source = custom
      ? undefined
      : ensureActiveSource(app, status.commit).source;
    const location = source ?? status.branch + " in " + app.root;
    const next =
      "Changes prepared at " +
      location +
      ". Only run code from authors you trust." +
      (pdfSource && source
        ? "\nBuild and open PdfCraft from the prepared folder with this command:\n" +
          (process.platform === "win32"
            ? "cargo run --release -p pdfcraft --manifest-path '" +
              join(source, "Cargo.toml").replaceAll("'", "''") +
              "'"
            : "cd " +
              shellQuote(source) +
              " && cargo run --release -p pdfcraft") +
          "\nThe default output is " +
          join(
            source,
            "target",
            "release",
            process.platform === "win32" ? "pdfcraft.exe" : "pdfcraft",
          ) +
          "."
        : " Follow the project's build instructions.");
    return {
      state: "source_ready",
      source,
      root: app.root,
      branch: status.branch,
      mod: mod.manifest.id,
      next,
      brief: next,
    };
  }
  await authorizeLaunch(app.root, status.repo, status.mods, yes, app);
  remember?.();
  const launched = await openApp(
    app,
    foreground,
    status.commit,
    !custom,
    cargoEnv,
  );
  if (launched.state !== "source_ready") reportLaunchInstalls();
  return {
    ...launched,
    root: app.root,
    branch: status.branch,
    mod: mod.manifest.id,
    next,
  };
}
