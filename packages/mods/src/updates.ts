import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

import { xml } from "./apps.ts";
import { catalog } from "./catalog.ts";
import { origin as upstreamRepo } from "./packages.ts";
import { cliApps } from "./registry.ts";
import {
  check,
  command,
  git,
  json,
  rootOf,
  save,
  stateHome,
  withLease,
} from "./runtime.ts";
import { project } from "./transaction.ts";

const label = "com.agent-native.mods-update";
const time = "10:00";
export function job(runtime: string, cli: string, weekly: boolean) {
  const args = [runtime, cli, "update", "--check", "--scheduled", "--json"];
  return {
    plist:
      '<?xml version="1.0" encoding="UTF-8"?><plist version="1.0"><dict><key>Label</key><string>' +
      label +
      "</string><key>ProgramArguments</key><array>" +
      args.map((x) => "<string>" + xml(x) + "</string>").join("") +
      "</array><key>StartCalendarInterval</key><dict>" +
      (weekly ? "<key>Weekday</key><integer>1</integer>" : "") +
      "<key>Hour</key><integer>10</integer><key>Minute</key><integer>0</integer></dict></dict></plist>",
    timer:
      "[Timer]\nOnCalendar=" +
      (weekly ? "Mon " : "") +
      "*-*-* " +
      time +
      ":00\nPersistent=true\n[Install]\nWantedBy=timers.target\n",
    service:
      "[Service]\nType=oneshot\nExecStart=" +
      args
        .map((x) =>
          JSON.stringify(x.replaceAll("%", "%%").replaceAll("$", "$$")),
        )
        .join(" ") +
      "\n",
    windows: [
      "/Create",
      "/TN",
      label,
      "/SC",
      weekly ? "WEEKLY" : "DAILY",
      ...(weekly ? ["/D", "MON"] : []),
      "/ST",
      time,
      "/TR",
      args.map((x) => '"' + x + '"').join(" "),
    ],
  };
}
export function nextRun(now: Date, weekly: boolean) {
  const next = new Date(now);
  next.setHours(10, 0, 0, 0);
  if (next <= now) next.setDate(next.getDate() + 1);
  if (weekly) next.setDate(next.getDate() + ((8 - next.getDay()) % 7));
  return next.toISOString();
}
const config = () => join(stateHome(), "updates.json");
const status = () =>
  existsSync(config()) ? json(config()) : { enabled: false };
export function updates(action: string, weekly = false) {
  if (action === "status") return status();
  check(
    action === "enable" || action === "disable",
    "Use updates enable, disable or status",
  );
  return withLease(stateHome(), () => {
    const info = status();
    const enable = action === "enable";
    if (enable === info.enabled) {
      check(
        !enable || info.weekly === weekly,
        "Disable before changing frequency",
      );
      if (!enable) return info;
    }
    const worker = join(stateHome(), "worker");
    const cli = join(worker, "cli.js");
    if (enable) {
      check(
        !process.execPath.includes("_npx"),
        "Use a stable Node installation",
      );
      const dist = dirname(fileURLToPath(import.meta.url));
      check(
        existsSync(join(dist, "cli.js")),
        "Use the built CLI to enable updates",
      );
      if (dist !== worker)
        cpSync(dist, worker, { recursive: true, verbatimSymlinks: true });
      save(join(worker, "package.json"), { type: "module" });
      if (info.enabled) return info;
    }
    const spec = job(process.execPath, cli, weekly);
    const created: string[] = [];
    const write = (path: string, body: string) => {
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, body, { flag: "wx", mode: 0o600 });
      created.push(path);
    };
    const run = (bin: string, ...args: string[]) =>
      command(homedir(), bin, args);
    try {
      if (process.platform === "darwin") {
        check(process.getuid, "LaunchAgents require a user session");
        const plist = join(
          homedir(),
          "Library",
          "LaunchAgents",
          label + ".plist",
        );
        if (enable) write(plist, spec.plist);
        run(
          "launchctl",
          enable ? "bootstrap" : "bootout",
          "gui/" + process.getuid(),
          plist,
        );
        if (!enable) rmSync(plist);
      } else if (process.platform === "linux") {
        const unit = join(
          process.env.XDG_CONFIG_HOME || join(homedir(), ".config"),
          "systemd/user",
          label,
        );
        if (enable) {
          write(unit + ".service", spec.service);
          write(unit + ".timer", spec.timer);
          run("systemctl", "--user", "daemon-reload");
        }
        run(
          "systemctl",
          "--user",
          enable ? "enable" : "disable",
          "--now",
          label + ".timer",
        );
        if (!enable) {
          rmSync(unit + ".service");
          rmSync(unit + ".timer");
          run("systemctl", "--user", "daemon-reload");
        }
      } else if (process.platform === "win32")
        run(
          "schtasks.exe",
          ...(enable ? spec.windows : ["/Delete", "/TN", label, "/F"]),
        );
      else check(false, "Unsupported scheduler");
    } catch (error) {
      for (const path of created) rmSync(path, { force: true });
      throw error;
    }
    const next = enable
      ? {
          enabled: true,
          weekly,
          worker: cli,
          next: nextRun(new Date(), weekly),
        }
      : { enabled: false };
    save(config(), next);
    return next;
  });
}
const recent = (value?: string) => {
  if (typeof value !== "string") return false;
  const age = Date.now() - Date.parse(value);
  return age >= 0 && age <= 30 * 86400000;
};

export function updateNotice(root: string, commit: string) {
  const last = status().last;
  if (!recent(last?.checked) || !Array.isArray(last.reports)) return;
  return last.reports.find(
    (row: { root?: string; commit?: string }) =>
      row.root === root && row.commit === commit,
  )?.next;
}

// A current catalog can outlive a reachable origin. Probe without fetching
// refs or letting an unattended check wait for credentials.
function originReachable(root: string) {
  const result = spawnSync(
    "git",
    [
      "-c",
      "credential.interactive=false",
      "ls-remote",
      "--exit-code",
      "origin",
      "HEAD",
    ],
    {
      cwd: root,
      env: {
        ...process.env,
        GIT_DIR: undefined,
        GIT_WORK_TREE: undefined,
        GIT_COMMON_DIR: undefined,
        GIT_TERMINAL_PROMPT: "0",
        GIT_ASKPASS: "",
        GIT_SSH_COMMAND: "ssh -o BatchMode=yes",
      },
      stdio: "ignore",
      timeout: 5000,
      windowsHide: true,
    },
  );
  return result.status === 0;
}

export async function checkUpdates(file?: string, scheduled = false) {
  const due = () => {
    const info = status();
    return !scheduled || (info.enabled && Date.parse(info.next) <= Date.now());
  };
  if (!due()) return { state: "skipped", reason: "not due" };
  const { apps: eligible, warnings } = cliApps({
    include: (app) => !scheduled || recent(app.lastOpenedAt),
  });
  const source = eligible.length ? await catalog(file) : undefined;
  return withLease(stateHome(), () => {
    if (!due()) return { state: "skipped", reason: "not due" };
    const reports = [];
    for (const app of eligible) {
      if (!source) break;
      const { data, origin } = source;
      const target = { app: app.id, root: app.root };
      try {
        const { common } = rootOf(app.root);
        reports.push(
          withLease(common, () => {
            if (git(app.root, ["status", "--porcelain"]))
              return { ...target, skipped: "dirty" };
            if (origin === "cache" || origin === "bundled")
              return { ...target, skipped: "offline" };
            const state = project(app.root).status();
            const repo = upstreamRepo(app.root);
            const listing = data.apps.find(
              (a) =>
                a.id === app.id && a.repo.toLowerCase() === repo?.toLowerCase(),
            );
            if (listing && !originReachable(app.root))
              return { ...target, skipped: "offline" };
            const latest = listing?.base;
            const upstream = latest ? latest !== app.base : "unverified";
            const mods = state.mods
              .filter(
                (m) =>
                  m.alias &&
                  data.mods.some(
                    (row) =>
                      row.app === app.id &&
                      row.id === m.alias &&
                      row.source?.id === m.id &&
                      row.source.patch !== m.digest,
                  ),
              )
              .map((m) => m.id);
            const changes = [...(upstream === true ? ["app"] : []), ...mods];
            return {
              ...target,
              commit: state.commit,
              upstream,
              ...(upstream === true && { current: app.base, latest }),
              mods,
              ...(changes.length && {
                next:
                  "Updates available for " +
                  app.id +
                  " (" +
                  changes.join(", ") +
                  "). " +
                  (mods.length
                    ? "Review with npx an-mod info " + mods[0] + ". "
                    : "") +
                  "Ask your agent to review the changes in " +
                  app.root +
                  " before updating.",
              }),
            };
          }),
        );
      } catch (error) {
        reports.push({ ...target, skipped: String(error) });
      }
    }
    const last = { checked: new Date().toISOString(), reports, warnings };
    const info = status();
    if (info.enabled)
      save(config(), {
        ...info,
        last,
        next: scheduled ? nextRun(new Date(), info.weekly) : info.next,
      });
    return last;
  });
}
