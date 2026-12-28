import assert from "node:assert/strict";
import {
  mkdtemp,
  readdir,
  readFile,
  rm,
  stat,
  symlink,
  writeFile,
  mkdir,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { runInNewContext } from "node:vm";

import {
  disableLiveSnippets,
  enableLiveSnippets,
  HANDY_HOOK_SCRIPT,
  liveSnippetProblem,
  liveSnippetState,
} from "../desktop/handyLiveSnippets.ts";

const snippets = [
  { phrase: "My sample address.", value: "42 Example Street" },
  { phrase: "sign off", value: "Thanks, Sam" },
];
const body = HANDY_HOOK_SCRIPT.slice(HANDY_HOOK_SCRIPT.indexOf("\n") + 1);
const expand = runInNewContext(body + "expand");

async function data(t) {
  const dir = await mkdtemp(join(tmpdir(), "handy-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

test("only a whole dictation that matches a phrase is replaced", () => {
  const config = { snippets };
  for (const said of [
    "my sample address",
    "My sample address.",
    "  MY  SAMPLE ADDRESS?  ",
  ])
    assert.equal(expand(said, config), "42 Example Street");
  for (const said of [
    "",
    "send my sample address today",
    '"my sample address"',
    "“My sample address.”",
    "my sample address, please",
    "say new line.",
    "kept\nas\ndictated\n",
  ])
    assert.equal(expand(said, config), said);
});

test("the hook never adds a line break", () => {
  for (const value of ["a\nb", "a\rb", "a\tb", "a\u2028b", "end\n"]) {
    const bad = [{ phrase: "x", value }];
    assert.equal(liveSnippetProblem(bad), "multiline");
    assert.equal(expand("x", { snippets: bad }), "x");
  }
});

// The macOS bridge is stubbed here; the real one is checked in the signed app.
function runHook(input, config) {
  let output = null;
  let code = 0;
  const handle = {
    fileHandleWithStandardInput: { readDataToEndOfFile: input },
    fileHandleWithStandardOutput: { writeData: (value) => (output = value) },
  };
  const $ = (value) => ({ dataUsingEncoding: () => value });
  Object.assign($, {
    NSFileHandle: handle,
    NSString: {
      alloc: { initWithDataEncoding: (value) => ({ js: value }) },
      stringWithContentsOfFileEncodingError: () => ({ js: config }),
    },
    NSHomeDirectory: () => ({ js: "/Users/example" }),
    exit: (value) => (code = value),
  });
  runInNewContext(body + "run()", { $, ObjC: { import() {} } });
  return { output, code };
}

test("output carries one newline for Handy to remove", () => {
  const config = JSON.stringify({ version: 1, snippets });
  assert.deepEqual(runHook("sign off.", config), {
    output: "Thanks, Sam\n",
    code: 0,
  });
  assert.deepEqual(runHook("plain words\n", config), {
    output: "plain words\n\n",
    code: 0,
  });
});

test("a broken or missing snippet file fails without output", () => {
  for (const config of ["{", undefined, "{}"])
    assert.deepEqual(runHook("private words", config), {
      output: null,
      code: 1,
    });
});

test("opt in, update and opt out leave nothing behind", async (t) => {
  const dir = await data(t);
  await writeFile(join(dir, "history.db"), "original");
  assert.equal(await liveSnippetState(dir), "off");
  assert.equal(await enableLiveSnippets(dir, snippets), "on");
  assert.equal(await enableLiveSnippets(dir, snippets.slice(1)), "on");
  assert.equal(
    (await stat(join(dir, "hooks", "transcription"))).mode & 0o777,
    0o700,
  );
  assert.deepEqual((await readdir(join(dir, "hooks"))).sort(), [
    "agent-native-snippets.json",
    "transcription",
  ]);
  assert.equal(await disableLiveSnippets(dir), "off");
  assert.deepEqual(await readdir(join(dir, "hooks")), []);
  assert.equal(await readFile(join(dir, "history.db"), "utf8"), "original");
  assert.equal(await disableLiveSnippets(dir), "off");
});

test("someone else's hook is never replaced or removed", async (t) => {
  for (const make of [
    (hook) => writeFile(hook, "#!/bin/sh\ncat\n"),
    (hook) => writeFile(hook, HANDY_HOOK_SCRIPT + "// mine\n"),
    (hook) => symlink("/nonexistent", hook),
    (hook) => mkdir(hook),
  ]) {
    const dir = await data(t);
    await mkdir(join(dir, "hooks"));
    await make(join(dir, "hooks", "transcription"));
    assert.equal(await enableLiveSnippets(dir, snippets), "other-hook");
    assert.equal(await disableLiveSnippets(dir), "other-hook");
    assert.deepEqual(await readdir(join(dir, "hooks")), ["transcription"]);
  }
});
