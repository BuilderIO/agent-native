import { existsSync } from "node:fs";
import { parseArgs } from "node:util";

import { install, installed, openApp, shortcut, target } from "./apps.ts";
import { catalog, fromStore, listing } from "./catalog.ts";
import {
  init,
  localMod,
  publish,
  remoteMod,
  summary,
  diff,
  origin,
} from "./packages.ts";
import { check, Failure, rootOf } from "./runtime.ts";
import { project } from "./transaction.ts";
import { checkUpdates, updates } from "./updates.ts";

export { catalogData } from "./catalog.ts";
export { project, localMod };
export { validate } from "./packages.ts";
export { Failure } from "./runtime.ts";
const help = `npx an-mod <command> (Node 24+ and Git)
Also available as npx @agent-native/mods.
  install <slug|owner/repo[@ref]> [--dir <apps-home>] [--dock] [--desktop-base] [--no-setup]
  open <app> | shortcut add|remove <app>
  find [query] [--repo <target>] | info <ref|github-url> [--catalog <file>]
  add <ref|github-url>... [--repo <target>] [--plan] | list | status | remove <id>... | rollback
  resolve <operation> --verify|--commit
  init <id> | diff [--base <ref>] | validate [dir] | publish [dir] --to <owner/repo/path> [--dry-run]
  updates enable [--daily|--weekly] | updates status | updates disable | update --check
All commands accept --json. Use --repo for a local checkout or installed app.
A mod ref is a Store ID, a folder, owner/repo/path@ref, github:owner/repo/path or a github.com URL
(repo, /tree/<ref>/<path> or /blob/<ref>/<path>/mod.json).`;
const flags = {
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
  install: ["dir", "dock", "no-setup", "desktop-base", "catalog"],
  open: ["dir", "foreground"],
  shortcut: ["dir"],
  find: ["catalog", "repo", "dir"],
  info: ["catalog"],
  add: ["plan", "catalog", "repo", "dir"],
  list: ["repo", "dir"],
  status: ["repo", "dir"],
  remove: ["repo", "dir"],
  rollback: ["repo", "dir"],
  resolve: ["repo", "dir", "commit", "verify"],
  init: ["base", "repo", "dir"],
  diff: ["base", "repo", "dir"],
  validate: [],
  publish: ["to", "dry-run"],
  updates: ["daily", "weekly"],
  update: ["check", "catalog", "scheduled"],
};
const isRemote = (ref: string) =>
  ref.includes("/") || /^(?:https?|github):/i.test(ref);
function announce(mod: ReturnType<typeof remoteMod>) {
  const { title, id, version, author, files, url } = summary(mod);
  const added = files.reduce((n, f) => n + f.added, 0),
    removed = files.reduce((n, f) => n + f.removed, 0);
  console.error(
    `Applying ${title} (${id} v${version}) by ${author}\n  from ${url}\n  ${files.length} file(s), +${added} -${removed}: ${files.map((f) => f.file).join(", ")}\n  Review the result with git diff before using it. Roll back with an-mod rollback.`,
  );
}
export async function run(args: string[]): Promise<Record<string, unknown>> {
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
    [action, ...p] = parsed.positionals;
  if (!action || v.help || action === "help") return { help };
  check(
    Object.hasOwn(allowed, action) &&
      Object.keys(v).every(
        (key) => key === "json" || allowed[action]?.includes(key),
      ),
    "Unknown command or option. See --help.",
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
  const first = p[0] ?? "";
  if (action === "install") {
    count(1);
    return install(
      first,
      first.includes("/") ? undefined : (await catalog(file)).data,
      dir,
      !!v.dock,
      !!v["desktop-base"],
      !v["no-setup"],
    );
  }
  if (action === "open") {
    count(1);
    return (await openApp(installed(first, dir), !!v.foreground)) as Record<
      string,
      unknown
    >;
  }
  if (action === "shortcut") {
    count(2);
    check(process.platform === "darwin", "Shortcuts require macOS");
    return { bundle: shortcut(installed(p[1] ?? "", dir), first) };
  }
  if (action === "find" || action === "info") {
    count(action === "find" ? 0 : 1, 1);
    if (action === "info" && (existsSync(first) || isRemote(first)))
      return {
        mod: summary(existsSync(first) ? localMod(first) : remoteMod(first)),
      };
    const { data, origin: catalogOrigin, reason } = await catalog(file);
    if (action === "info")
      return { mod: listing(data, first), catalogOrigin, reason };
    const coordinate =
      repo && existsSync(repo) ? origin(rootOf(repo).root) : repo;
    const app =
      data.apps.find(
        (a) =>
          a.id === repo ||
          a.repo.toLowerCase() === coordinate?.toLowerCase() ||
          a.aliases?.some(
            (alias) => alias.toLowerCase() === coordinate?.toLowerCase(),
          ),
      )?.id ?? repo;
    const mods = data.mods.filter(
      (m) =>
        (!repo || m.app === app) &&
        [m.id, m.source?.id, m.title, m.summary, m.app]
          .join(" ")
          .toLowerCase()
          .includes(first.toLowerCase()),
    );
    return { mods, catalogOrigin, reason };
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
    const { manifest, digest } = localMod(first || ".");
    return { manifest, digest };
  }
  if (action === "publish") {
    count(0, 1);
    const to = value("to");
    check(to, "Supply --to owner/repo/path");
    return publish(first || ".", to, !!v["dry-run"]);
  }
  const root = rootOf(target(repo, dir)).root;
  if (action === "diff") {
    count(0);
    return { patch: diff(root, value("base") ?? "HEAD") };
  }
  if (action === "init") {
    count(1);
    return init(root, first, value("base") ?? "HEAD");
  }
  const targetRepo = project(root);
  if (action === "status" || action === "list") {
    count(0);
    return targetRepo.status();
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
  if (action === "remove") return targetRepo.change([], p);
  let store;
  const mods = [];
  for (const ref of p) {
    if (existsSync(ref)) mods.push(localMod(ref));
    else if (isRemote(ref)) {
      const mod = remoteMod(ref);
      if (!v.plan && !args.includes("--json")) announce(mod);
      mods.push(mod);
    } else {
      store ??= (await catalog(file)).data;
      mods.push(await fromStore(store, ref));
    }
  }
  return targetRepo.change(mods, [], !!v.plan);
}
