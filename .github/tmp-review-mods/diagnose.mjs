import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { out } from "./lib.mjs";

// Instrument only the runner's compiled Git extension. Keep the package untouched.
export function diagnose(cwd) {
  const path = join(cwd, "extensions/git/out/peelSource.js");
  let source = readFileSync(path, "utf8");
  function edit(pattern, replacement) {
    const next = source.replace(pattern, replacement);
    if (source === next) throw Error("Missing diagnostic hook");
    source = next;
  }
  edit(
    /(?:let|var|const) response = await send\(\);/,
    `$&
    trace("metadata " + response.status + " reset " + (Number(response.headers.get("x-ratelimit-reset")) || 0));
    if ([401,403,429].includes(response.status)) throw Error("Request stopped");`,
  );
  edit(
    /(?:const|var|let) result = await git\.exec\(folder, args,/,
    `const phase = !args.includes('--refetch') ? (args.includes('--depth=1') ? 'heads' : 'originals') : args.includes('--depth=1') ? 'commits' : 'blobs';
    if (args[0] === "fetch") trace(phase + " start");
    $&`,
  );
  edit(
    /if \(token\.isCancellationRequested \|\| args\[0\] !== ['"]fetch['"]/,
    String.raw`
    if (args[0] === "fetch") {
      const message = String(error.stderr || "") + String(error.message || "");
      const status = /(?:HTTP(?:\/\S+)?\s+|error:\s*)([45]\d\d)\b/i.exec(message)?.[1];
      const kind = status || (/timeout|timed out|too slow/i.test(message) ? "timeout" :
        /early EOF|disconnect|reset|RPC failed/i.test(message) ? "transport" :
        /not our ref|unadvertised/i.test(message) ? "missing" :
        /authentication|username/i.test(message) ? "authentication" : "git-error");
      trace(phase + " " + kind);
    }
    $&`,
  );
  edit(
    /return result\.stdout;/,
    'if (args[0] === "fetch") trace(phase + " complete"); $&',
  );
  source +=
    '\nfunction trace(value) { process.getBuiltinModule("fs").appendFileSync(' +
    JSON.stringify(join(out, "fetch.txt")) +
    ',value+"\\n"); }\n';
  writeFileSync(path, source);
  const mapPath = join(cwd, "extensions/git/out/reviewMap.js");
  const map = readFileSync(mapPath, "utf8");
  const hook = "if (response.status === 429";
  assertSingle(map, hook);
  writeFileSync(
    mapPath,
    map.replace(
      hook,
      'if ([401,403,429].includes(response.status)) { process.getBuiltinModule("fs").appendFileSync(' +
        JSON.stringify(join(out, "fetch.txt")) +
        ', "map "+response.status+"\\n"); throw Error("Request stopped"); } ' +
        hook,
    ),
  );
  function assertSingle(text, pattern) {
    if (text.split(pattern).length !== 2) throw Error("Missing map hook");
  }
}
