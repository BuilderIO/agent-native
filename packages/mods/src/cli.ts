#!/usr/bin/env node
import { run, Failure } from "./index.ts";
const args = process.argv.slice(2);
const machine = args.includes("--json");
try {
  const result = await run(args);
  const output = { protocolVersion: 1, state: "ok", ...result };
  if (machine) console.log(JSON.stringify(output));
  else if (typeof result.message === "string") console.log(result.message);
  else if (typeof result.patch === "string") process.stdout.write(result.patch);
  else if (typeof result.help === "string") console.log(result.help);
  else if (result.catalogOrigin && Array.isArray(result.mods))
    console.log(
      result.mods
        .map(
          (m) =>
            m.id +
            "  " +
            m.title +
            " (" +
            m.status +
            ")\n  " +
            m.summary +
            (m.standalone ? "\n  " + m.standalone : ""),
        )
        .join("\n") || "No matching mods",
    );
  else console.log(JSON.stringify(output, null, 2));
} catch (e) {
  const failure =
    e instanceof Failure
      ? e
      : new Failure(1, e instanceof Error ? e.message : String(e));
  process.exitCode = failure.code;
  const output = {
    protocolVersion: 1,
    state: ["", "error", "invalid", "busy_or_stale", "needs_resolution"][
      failure.code
    ],
    error: failure.message,
    ...failure.details,
  };
  if (machine) console.log(JSON.stringify(output));
  else console.error(failure.message, failure.details.brief ?? "");
}
