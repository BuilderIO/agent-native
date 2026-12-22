import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";

import {
  testWorkspaceFiltersForPaths,
  VISUAL_TEST_PACKAGES,
} from "./ci-change-scope.ts";
import {
  isPresentationEdit,
  verifiedVisualFilters,
} from "./ci-visual-tests.ts";

const before = `import { AutocompleteInput } from "./autocomplete.js";
export function Search() {
  return <AutocompleteInput
    size="lg"
    radius="large"
    className="sidebar-search"
    onFocus={focus}
  >{label}</AutocompleteInput>;
}`;
const after = before.replace('    radius="large"\n', "");

test("recognizes only literal presentation props of reviewed imports", () => {
  assert.equal(isPresentationEdit(before, after), true);
  assert.equal(isPresentationEdit(after, before), true);
  const button =
    'import { Button as CTA } from "./button.js"; const x = <CTA variant="outline" color="gray" onClick={go} />;';
  assert.equal(
    isPresentationEdit(
      button,
      button.replace('"outline"', '"surface" highContrast'),
    ),
    true,
  );
  assert.equal(
    isPresentationEdit(
      button,
      button.replace('"outline"', '"surface" disabled'),
    ),
    false,
  );
  assert.equal(isPresentationEdit(before, before), false);
});

test("keeps broader tests for mixed edits, JSX structure, dynamic props and ambiguous bindings", () => {
  for (const changed of [
    after.replace("onFocus={focus}", "onFocus={save}"),
    after.replace("sidebar-search", "hidden"),
    after.replace('size="lg"', 'size="sm"'),
    after.replace("{label}", "<Text>{label}</Text>"),
    after.replace("{label}", "{other}"),
    after.replace("return", "save(); return"),
    after.replace('size="lg"', 'size="lg" aria-hidden'),
    after.replace('size="lg"', 'size="lg" radius={getRadius()}'),
    after.replace('size="lg"', 'size="lg" radius="unknown"'),
    after.replace("return", "return ("),
    after.replace("./autocomplete.js", "./other.js"),
  ])
    assert.equal(isPresentationEdit(before, changed), false, changed);
  for (const source of [
    before.replace('size="lg"', "{...props}"),
    before.replace('size="lg"', "render={custom}"),
    before.replace('size="lg"', 'radius="small"'),
    before.replace("Search()", "Search(AutocompleteInput)"),
    before.replace("./autocomplete.js", "./other.js"),
    before.replace("import {", "import type {"),
    before.replace('radius="large"', 'radius="large" +'),
    "const literal = `" + before + "`;",
    "/* " + before + " */",
  ]) {
    assert.equal(
      isPresentationEdit(source, source.replace('    radius="large"\n', "")),
      false,
      source,
    );
  }
});

test("a verified Toolkit edit keeps the whole changed Design workspace, while any shared behavior vetoes narrowing", (t) => {
  const cwd = mkdtempSync(join(tmpdir(), "ci-visual-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const git = (...args: string[]) =>
    execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
  git("init", "-q");
  git("config", "user.name", "CI test");
  git("config", "user.email", "ci@example.invalid");
  const search = "packages/toolkit/src/ui/base-ui/sidebar-search.tsx";
  const panel = "templates/design/app/components/layout/Panel.tsx";
  const css = "packages/design-system/css/parts/button.css";
  const spec = "templates/design/e2e/canvas.spec.ts";
  const paths = [search, css, panel, spec];
  const filters = testWorkspaceFiltersForPaths(paths);
  function commit(sources: string[]) {
    paths.forEach((path, index) => {
      mkdirSync(dirname(join(cwd, path)), { recursive: true });
      writeFileSync(join(cwd, path), sources[index]);
    });
    git("add", ".");
    git("commit", "-qm", "fixture");
    return git("rev-parse", "HEAD");
  }
  const base = commit([before, ".button {}", "const x = name;", "test(1);"]);
  const rest = [
    ".button { color: inherit }",
    "const x = <Text>{name}</Text>;",
    "test(2);",
  ];
  const head = commit([after, ...rest]);
  const cssOnly = commit([after, ".button { margin: 0 }", ...rest.slice(1)]);
  assert.deepEqual(
    verifiedVisualFilters(
      head,
      cssOnly,
      testWorkspaceFiltersForPaths([css]),
      cwd,
    ),
    VISUAL_TEST_PACKAGES,
  );
  assert.deepEqual(verifiedVisualFilters(base, head, filters, cwd), [
    ...VISUAL_TEST_PACKAGES,
    "...{templates/design}",
    "!./community-templates/**",
  ]);
  assert.equal(
    verifiedVisualFilters(base, head, ["...{packages/toolkit}"], cwd),
    undefined,
  );
  const mixed = commit([
    after.replace("onFocus={focus}", "onFocus={save}"),
    ...rest,
  ]);
  assert.equal(verifiedVisualFilters(base, mixed, filters, cwd), undefined);
  const blob = git("rev-parse", base + ":" + search);
  rmSync(join(cwd, ".git/objects", blob.slice(0, 2), blob.slice(2)));
  assert.equal(verifiedVisualFilters(base, head, filters, cwd), undefined);
});
