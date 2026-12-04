import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";

// Factory branches run in Builder containers that often aren't offered the
// SendPullRequest tool. When the instructions only said "Builder's pull
// request tool", agents that lacked it stopped with `PR: none` and the factory
// handed "open the PR" to a person, stranding proven fixes. These checks keep
// every place that tells a branch to send its PR naming the fallback.

const skillDir = fileURLToPath(
  new URL("../.agents/skills/factory-run/", import.meta.url),
);
const read = (path: string) => readFileSync(`${skillDir}${path}`, "utf8");

/** The text of the numbered step that starts with `**Live mode:**` or sends the PR. */
function liveModeStep(doc: string): string {
  const start = doc.search(/^\d+\. \*\*Live mode:\*\*/mu);
  assert.notEqual(start, -1, "no **Live mode:** step");
  const rest = doc.slice(start);
  const next = rest.slice(1).search(/^\d+\. /mu);
  return next === -1 ? rest : rest.slice(0, next + 1);
}

for (const doc of [
  "references/fix-branch.md",
  "references/refactor-branch.md",
]) {
  test(`${doc} names SendPullRequest and the gh fallback for sending the PR`, () => {
    const step = liveModeStep(read(doc));
    assert.match(step, /`SendPullRequest`/u);
    assert.match(step, /git push -u origin HEAD/u);
    assert.match(step, /gh pr create/u);
    assert.match(step, /no `--draft`/u);
    assert.doesNotMatch(
      step,
      /Builder's pull[- ]request tool/iu,
      "an unnamed 'Builder's pull request tool' is what branches stopped on",
    );
  });
}

test("fix-branch.md says a missing SendPullRequest never ends in PR: none", () => {
  const step = liveModeStep(read("references/fix-branch.md"));
  assert.match(step, /never a reason\s+to end with `PR: none`/u);
});

test("factory-run never routes a missing PR tool to a person", () => {
  const skill = read("SKILL.md");
  const closeLoop = skill.slice(skill.indexOf("### Close the loop"));
  assert.match(closeLoop, /missing PR tool is never a\s+`needs-person` ask/u);
  assert.match(closeLoop, /never tell a branch not to use `gh pr create`/u);
});
