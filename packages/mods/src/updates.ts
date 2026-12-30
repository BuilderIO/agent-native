import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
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
  withAsyncLease,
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

function originProblem(root: string, repo: string) {
  try {
    if (upstreamRepo(root)?.toLowerCase() !== repo) return "origin changed";
  } catch (error) {
    return String(error);
  }
}

export function updateNotice(root: string, commit: string) {
  const last = status().last;
  if (!recent(last?.checked) || !Array.isArray(last.reports)) return;
  const report = last.reports.find(
    (row: { root?: string; commit?: string }) =>
      row.root === root && row.commit === commit,
  );
  if (report?.next && report.repo && !originProblem(root, report.repo))
    return report.next;
}

class Interrupted extends Error {}

// A current catalog can outlive a reachable origin. Probe without fetching
// refs or letting an unattended check wait for credentials.
async function originReachable(root: string) {
  const windows = process.platform === "win32";
  const probe = spawn(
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
      detached: !windows,
      windowsHide: true,
    },
  );
  // ls-remote delegates to a transport helper that can outlive Git itself.
  const interruption = new AbortController();
  const stop = () => {
    if (!probe.pid || probe.exitCode !== null || probe.signalCode !== null)
      return;
    if (windows) {
      const result = spawnSync(
        "taskkill",
        ["/PID", String(probe.pid), "/T", "/F"],
        {
          windowsHide: true,
          stdio: "ignore",
          timeout: 2000,
        },
      );
      if (result.status !== 0) probe.kill();
    } else {
      try {
        process.kill(-probe.pid, "SIGKILL");
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "ESRCH") throw error;
      }
    }
  };
  const interrupt = () => {
    interruption.abort(new Interrupted("Update check interrupted"));
    stop();
  };
  const signals = ["SIGINT", "SIGTERM", "SIGHUP"] as const;
  for (const signal of signals) process.on(signal, interrupt);
  const timer = setTimeout(stop, 5000);
  try {
    const [code] = await once(probe, "exit");
    interruption.signal.throwIfAborted();
    return code === 0;
  } finally {
    clearTimeout(timer);
    for (const signal of signals) process.off(signal, interrupt);
  }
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
  return withAsyncLease(stateHome(), async () => {
    if (!due()) return { state: "skipped", reason: "not due" };
    const pending = [];
    for (const app of eligible) {
      if (!source) break;
      const { data, origin } = source;
      const target = { app: app.id, root: app.root };
      try {
        const { common } = rootOf(app.root);
        pending.push(
          await withAsyncLease(common, async () => {
            const dirty = () => git(app.root, ["status", "--porcelain"]);
            if (dirty()) return { ...target, skipped: "dirty" };
            if (origin === "cache" || origin === "bundled")
              return { ...target, skipped: "offline" };
            const repo = upstreamRepo(app.root)?.toLowerCase();
            const listing = data.apps.find(
              (a) => a.id === app.id && a.repo.toLowerCase() === repo,
            );
            if (listing) {
              if (!(await originReachable(app.root)))
                return { ...target, skipped: "offline" };
              // The lease excludes other CLI writers, not edits in the working tree.
              if (dirty()) return { ...target, skipped: "dirty" };
            }
            const state = project(app.root).status();
            const latest = listing?.base;
            const upstream = latest ? latest !== app.base : "unverified";
            const mods = state.mods
              .filter(
                (m) =>
                  listing &&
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
              repo: listing?.repo.toLowerCase(),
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
        if (error instanceof Interrupted) throw error;
        pending.push({ ...target, skipped: String(error) });
      }
    }
    // Another app's probe can still be pending when an earlier origin changes.
    const reports = pending.map((row) => {
      if (!("repo" in row) || !row.repo) return row;
      const { app, root, repo } = row;
      const skipped = originProblem(root, repo);
      return skipped ? { app, root, skipped } : row;
    });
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
