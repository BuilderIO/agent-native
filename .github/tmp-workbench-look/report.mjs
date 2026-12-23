// Reads the results of VS Code's test runner. The same reader as in the test that runs the tests on the old code.
/** Every result line of the "full-json-stream" reporter. Throws a fixed code when the report isn't complete. */
export function read(stdout) {
  const passed = [];
  const failed = [];
  let stats;
  for (const line of stdout.split("\n")) {
    if (!/^\["(pass|fail|end)",/.test(line)) continue;
    let event;
    try {
      event = JSON.parse(line);
    } catch {
      throw new Error("REPORT_BROKEN");
    }
    const [kind, value] = event;
    if (kind === "end") {
      if (stats) throw new Error("REPORT_ENDS_TWICE");
      stats = value;
    } else (kind === "pass" ? passed : failed).push(value);
  }
  if (!stats) throw new Error("REPORT_NOT_FINISHED");
  if (!passed.length) throw new Error("NOTHING_PASSED");
  if (stats.passes !== passed.length || stats.failures !== failed.length)
    throw new Error("COUNT_DIFFERS");
  return { passed, failed };
}
