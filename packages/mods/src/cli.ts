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
  else if (result.catalogOrigin && Array.isArray(result.mods))
    console.log(
      result.mods
        .map(
          (m) => m.id + "  " + m.title + " (" + m.status + ")\n  " + m.summary,
        )
        .join("\n") || "No matching mods",
    );
  else if (Object.keys(result).length)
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
  else if (details.brief) console.error(error, details.brief);
  else console.error(error);
}
