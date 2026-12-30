#!/usr/bin/env node
const args = process.argv.slice(2);
const machine = args.includes("--json");
const version = process.versions.node;
const [major = 0, minor = 0] = version.split(".").map(Number);
if (major < 22 || (major === 22 && minor < 18)) {
  fail(
    1,
    `an-mod requires Node.js 22.18.0 or newer. You have Node.js ${version}.`,
  );
} else {
  void main();
}

function printResult(result: Record<string, unknown>) {
  const output = { protocolVersion: 1, state: "ok", ...result };
  if (machine) console.log(JSON.stringify(output));
  else if (typeof result.brief === "string") console.log(result.brief);
  else if (typeof result.patch === "string") process.stdout.write(result.patch);
  else if (typeof result.help === "string") console.log(result.help);
  else if (result.catalogOrigin && Array.isArray(result.mods)) {
    if (result.warning) console.error(result.warning);
    const apps = Array.isArray(result.apps)
      ? result.apps.map(
          (a) => a.name + "  (" + a.origin + ")\n  " + (a.ref ?? a.repo),
        )
      : [];
    console.log(
      [
        ...apps,
        ...result.mods.map(
          (m) =>
            m.id +
            "  " +
            m.title +
            " (" +
            m.status +
            ")\n  " +
            m.summary +
            (m.ref ? "\n  " + m.ref : ""),
        ),
      ].join("\n") || "No matching apps or mods",
    );
  } else if (Object.keys(result).length)
    console.log(JSON.stringify(output, null, 2));
}

async function main() {
  const { run, Failure } = await import("./index.ts");
  try {
    printResult(await run(args));
  } catch (e) {
    if (e instanceof Failure) fail(e.code, e.message, e.details);
    else fail(1, e instanceof Error ? e.message : String(e));
  }
}

function fail(
  code: number,
  error: string,
  details: Record<string, unknown> = {},
) {
  process.exitCode = code;
  const output = {
    protocolVersion: 1,
    state: ["", "error", "invalid", "busy_or_stale", "needs_resolution"][code],
    error,
    ...details,
  };
  if (machine) console.log(JSON.stringify(output));
  else if (details.skill)
    console.error(
      `${details.failed} doesn't fit the code in this copy yet. Your app hasn't changed.

Your coding agent can finish it. In Claude Code, Codex or another agent, type:

  ${details.skill}

No an-mod skill there yet? Install it first:

  npx an-mod skills install

Agents: run the same command with --json for the files to edit.`,
    );
  else if (details.brief) console.error(error, details.brief);
  else console.error(error);
}
