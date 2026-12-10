import assert from "node:assert/strict";
import { test } from "node:test";

import { checkSubmission, starter } from "./submission.ts";

await test("both starters work in the host and the scoped stylesheet is supported", () => {
  assert.deepEqual(
    checkSubmission(
      'import "@agent-native/design-system/editor.css";\n' + starter(false),
      false,
    ).errors,
    [],
  );
  assert.deepEqual(checkSubmission(starter(true), true).errors, []);
});
await test("the host cannot supply required props or await an asynchronous model", () => {
  const report = checkSubmission(
    "export default function Panel({label}:{label:string}) {return <div>{label}</div>}",
    false,
  );
  assert.match(report.errors.join(" "), /host\.tsx.*label/);
  assert.match(
    checkSubmission(
      "export default async function run(){return {}}",
      true,
    ).errors.join(" "),
    /host\.tsx.*never/,
  );
});
