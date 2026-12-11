import { readFileSync } from "node:fs";

import { checkSubmission, starter } from "./submission.ts";

const [kind, file] = process.argv.slice(2);
if (kind !== "react" && kind !== "model")
  throw Error("Expected react or model and an optional TSX file");
if (!file) console.log(starter(kind === "model"));
else {
  const report = checkSubmission(readFileSync(file, "utf8"), kind === "model");
  console.log(JSON.stringify(report));
  if (report.errors.length) process.exitCode = 1;
}
