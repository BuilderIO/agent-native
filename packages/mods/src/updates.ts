import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

import { xml } from "./apps.ts";
import { catalog } from "./catalog.ts";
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
      return info;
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
export async function checkUpdates(file?: string, scheduled = false) {
  const due = () => {
    const info = status();
    return !scheduled || (info.enabled && Date.parse(info.next) <= Date.now());
  };
  if (!due()) return { state: "skipped", reason: "not due" };
  const { data, origin } = await catalog(file);
  return withLease(stateHome(), () => {
    if (!due()) return { state: "skipped", reason: "not due" };
    const folder = join(stateHome(), "apps");
    const reports = [];
    for (const name of existsSync(folder) ? readdirSync(folder) : []) {
      if (!name.endsWith(".json")) continue;
      try {
        const app = json(join(folder, name));
        const { common } = rootOf(app.root);
        reports.push(
          withLease(common, () => {
            const state = project(app.root).status();
            if (git(app.root, ["status", "--porcelain"]))
              return { app: app.id, skipped: "dirty" };
            if (origin === "cache" || origin === "bundled")
              return { app: app.id, skipped: "offline" };
            const latest = data.apps.find((a) => a.id === app.id)?.base;
            return {
              app: app.id,
              upstream: latest ? latest !== app.base : "unverified",
              mods: state.mods
                .filter((m) =>
                  data.mods.some(
                    (row) =>
                      row.source?.id === m.id && row.source.patch !== m.digest,
                  ),
                )
                .map((m) => m.id),
            };
          }),
        );
      } catch (e) {
        reports.push({ target: name, skipped: String(e) });
      }
    }
    const last = { checked: new Date().toISOString(), reports };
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
