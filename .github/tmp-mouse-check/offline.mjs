import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
// Runs the stand-in test on a disposable GitHub Mac so that nothing it launches can open an outside connection.
// One firewall rule in an anchor of our own drops TCP and UDP for one unused group. Loopback stays open, the
// host's own rules are never reloaded, and Electron keeps its normal sandbox. Never run this on a personal Mac.
// As root it adds the rule, starts itself again without root for the test, then removes the rule and checks.
import fs from "node:fs";
import net from "node:net";
import { setTimeout as wait } from "node:timers/promises";

const group = 4321;
const parent = "com.apple/*";
const anchor = "com.apple/chat-offline-test";
const rule = `block return out quick on ! lo0 proto { tcp, udp } from any to any group ${group}\n`;
const log = (code, fields = {}) =>
  console.log(JSON.stringify({ code, ...fields }));
let stage = "RUNNER";
function requireTrue(ok) {
  if (!ok) throw Error("check");
}

function run(file, args, input) {
  const r = spawnSync(file, args, { input, encoding: "utf8", timeout: 5000 });
  requireTrue(r.status === 0);
  return r;
}
const pf = (args, input) => run("/sbin/pfctl", args, input);
const mainRules = () =>
  ["rules", "nat"].map((kind) => pf(["-s", kind]).stdout).join("\n--\n");
// Exactly what our anchor holds. An empty answer counts only when a successful listing of the parent agrees:
// either the read itself succeeded, or the listing proves that our anchor does not exist. The rest throws.
function ownRules() {
  const r = spawnSync("/sbin/pfctl", ["-a", anchor, "-s", "rules"], {
    encoding: "utf8",
    timeout: 5000,
  });
  const text = (r.stdout ?? "").trim();
  const ok = r.status === 0 && !/DIOC|denied|invalid|permitted/i.test(r.stderr);
  if (ok && text) return text;
  requireTrue(!text);
  const listed = pf(["-a", "com.apple", "-s", "Anchors"])
    .stdout.split("\n")
    .map((line) => line.trim());
  requireTrue(
    listed.some((line) => line.startsWith("com.apple/")) &&
      (ok || !listed.includes(anchor)),
  );
  return "";
}
const members = () =>
  run("/bin/ps", ["-axo", "pid=,gid=,rgid="])
    .stdout.split("\n")
    .map((line) => line.trim().split(/\s+/).map(Number))
    .filter(([pid, gid, rgid]) => pid > 1 && (gid === group || rgid === group))
    .map(([pid]) => pid);

async function connects(host, port) {
  const socket = net.connect({ host, port });
  try {
    return await new Promise((resolve) => {
      const timer = setTimeout(() => resolve(false), 8000);
      const done = (value) => {
        clearTimeout(timer);
        resolve(value);
      };
      socket
        .once("connect", () => done(socket.remoteAddress))
        .once("error", () => done(false));
    });
  } finally {
    socket.destroy();
  }
}
async function blocked(address) {
  requireTrue(!(await connects(address, 443)));
  const server = net.createServer((s) => s.end()).listen(0, "127.0.0.1");
  await once(server, "listening");
  requireTrue(await connects("127.0.0.1", server.address().port));
  await new Promise((resolve) => server.close(resolve));
}

// Without root, inside the group.
async function inside([uid, address, script, ...args]) {
  stage = "DROP_ROOT";
  process.initgroups(Number(uid), group);
  process.setgid(group);
  process.setuid(Number(uid));
  requireTrue(
    process.getuid() === Number(uid) && process.geteuid() === Number(uid),
  );
  requireTrue(process.getgid() === group && process.getegid() === group);
  let regained = true;
  try {
    process.setuid(0);
  } catch {
    regained = false;
  }
  requireTrue(!regained);
  stage = "BLOCKED_BEFORE";
  await blocked(address);
  log("OFFLINE_OK", { outside: false, loopback: true });
  stage = "TEST";
  const child = spawn(process.execPath, [script, ...args], {
    stdio: "inherit",
  });
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"])
    process.on(signal, () => child.kill(signal));
  const [code] = await once(child, "exit");
  stage = "BLOCKED_AFTER";
  await blocked(address);
  log("OFFLINE_STILL_OK");
  return code ?? 1;
}

async function outside([uid, script, ...args]) {
  const output = process.env.GITHUB_OUTPUT;
  requireTrue(
    /^\d+$/.test(uid) &&
      Number(uid) >= 500 &&
      fs.existsSync(script) &&
      fs.statSync(output).isFile(),
  );

  // Stop before changing anything if the group is taken or our anchor would not be used.
  stage = "GROUP_FREE";
  requireTrue(
    !run("/usr/bin/dscacheutil", [
      "-q",
      "group",
      "-a",
      "gid",
      String(group),
    ]).stdout.trim(),
  );
  requireTrue(!members().length);
  stage = "ANCHOR_REACHABLE";
  const before = mainRules();
  requireTrue(
    before.split("\n").some((line) => line.startsWith(`anchor "${parent}"`)),
  );
  requireTrue(!before.includes(String(group)) && !ownRules());
  stage = "CONTROL";
  const address = await connects("github.com", 443);
  requireTrue(address);

  let code = 1,
    touched = false,
    enabling = false,
    owned,
    token,
    child,
    stop;
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"])
    process.on(signal, () => {
      stop = true;
      child?.kill("SIGTERM");
    });
  try {
    stage = "FIREWALL";
    touched = true;
    pf(["-a", anchor, "-f", "-"], rule);
    const loaded = ownRules();
    const active = loaded.split("\n");
    requireTrue(
      active.length === 2 &&
        ["tcp", "udp"].every((proto) =>
          active.some(
            (line) =>
              line.startsWith("block return out quick on ! lo0") &&
              line.includes(`proto ${proto} `) &&
              line.includes(`group = ${group}`),
          ),
        ),
    );
    owned = loaded;
    enabling = true;
    token = pf(["-E"]).stderr.match(/Token\s*:\s*(\d+)/)?.[1];
    requireTrue(token);
    requireTrue(
      /Status: Enabled/.test(pf(["-s", "info"]).stdout) &&
        mainRules() === before,
    );
    requireTrue(!stop);

    stage = "INSIDE";
    const { GITHUB_OUTPUT, ...env } = process.env;
    child = spawn(
      process.execPath,
      [import.meta.filename, "--inside", uid, address, script, ...args],
      { stdio: "inherit", env },
    );
    // End well before the workflow's own limit of five minutes, which could not stop a root process or clean up.
    const limit = setTimeout(() => child.kill("SIGTERM"), 110_000);
    const hard = setTimeout(() => child.kill("SIGKILL"), 125_000);
    const [exit] = await once(child, "exit");
    clearTimeout(limit);
    clearTimeout(hard);
    stage = "CONTROL_AFTER";
    requireTrue(await connects(address, 443));
    code = exit ?? 1;
  } catch {
    log("OFFLINE_FAILED", { stage });
  } finally {
    // Protection goes last. Anything unproven throws: the rule stays, the job fails and nothing else starts.
    let clean = false;
    try {
      stage = "CLEANUP_GROUP";
      for (let i = 0; members().length; i++) {
        requireTrue(i < 10);
        // The group was empty before, so every process in it is ours.
        for (const pid of members())
          try {
            process.kill(pid, "SIGKILL");
          } catch {}
        await wait(500);
      }
      stage = "CLEANUP_OWNERSHIP";
      const now = touched ? ownRules() : "";
      requireTrue(now === (owned ?? ""));
      stage = "CLEANUP_REMOVE";
      if (now) pf(["-a", anchor, "-F", "rules"]);
      if (enabling) {
        requireTrue(token);
        pf(["-X", token]);
      }
      stage = "CLEANUP_VERIFY";
      requireTrue(!touched || ownRules() === "");
      requireTrue(mainRules() === before);
      requireTrue(!token || !pf(["-s", "References"]).stdout.includes(token));
      requireTrue(!members().length);
      clean = true;
    } catch {}
    if (clean) fs.appendFileSync(output, "network_restored=true\n");
    else code = 1;
    log("OFFLINE_CLEANUP", { clean, ...(clean ? {} : { stage }) });
  }
  return code;
}

try {
  requireTrue(
    process.platform === "darwin" && process.env.GITHUB_ACTIONS === "true",
  );
  requireTrue(
    process.env.RUNNER_ENVIRONMENT === "github-hosted" &&
      process.getuid() === 0,
  );
  requireTrue(!process.env.GITHUB_TOKEN && !process.env.GH_TOKEN);
  const args = process.argv.slice(2);
  process.exitCode =
    args[0] === "--inside" ? await inside(args.slice(1)) : await outside(args);
} catch {
  log("OFFLINE_FAILED", { stage });
  process.exitCode = 1;
}
