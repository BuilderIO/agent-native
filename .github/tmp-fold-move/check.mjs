import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  existsSync,
  readFileSync,
  readdirSync,
  statfsSync,
  writeFileSync,
  mkdirSync,
} from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

import { film } from "./film.mjs";
import { foldLocal, foldPublic, foldSmoke } from "./fold.mjs";
import { failed, out, run, sleep, step, tmp, windowTool } from "./lib.mjs";
import { mapReopen } from "./map.mjs";
import {
  firstLine,
  moveLocal,
  movePublic,
  moveSmoke,
  together,
} from "./move.mjs";

const lane = process.env.LANE;
const sisters = ["vscode-pr-map", "vscode-peel-stack"];
const pkg = resolve("packages/mods");
const root = join(homedir(), ".agent-native/apps/vscode");
const base = "5333c1dd678257d8b3d71cbd683e0923ad2d3d0d";
assert.equal(process.env.GITHUB_ACTIONS, "true");
assert(!existsSync(root));
const free = () => {
  const disk = statfsSync(homedir());
  return (disk.bavail * disk.bsize) / 1024 ** 3;
};
const cli = (...args) =>
  JSON.parse(
    run(tmp, process.execPath, join(pkg, "dist/cli.js"), ...args, "--json"),
  );
const binary = (cwd) =>
  join(cwd, ".build/electron/My Code.app/Contents/MacOS/My Code");
/** Builds the current set of mods with the installer, looks at the window it opens and quits it. */
async function open(...args) {
  const before = free();
  const start = Date.now();
  const app = cli(...args);
  const facts = `${((Date.now() - start) / 60000).toFixed(1)} min, ${(before - free()).toFixed(1)} GiB used, ${free().toFixed(1)} GiB left`;
  assert.equal(app.state, "started");
  assert.equal(app.launch[0], binary(app.cwd));
  await sleep(15000);
  run(tmp, windowTool, "window", String(app.pid));
  run(tmp, windowTool, "quit", String(app.pid));
  for (let i = 0; i < 60; i++) {
    try {
      process.kill(app.pid, 0);
    } catch {
      return { ...app, facts, binary: app.launch[0] };
    }
    await sleep(500);
  }
  throw Error("My Code stayed open");
}
const changed = (commit) =>
  run(root, "git", "diff", "--no-renames", "--name-only", base, commit, "--")
    .split("\n")
    .filter((f) => f && f !== ".agent-native-mods.json");

/** The two review mods aren't on the main branch yet. They come from their own public branch, at a fixed commit. */
const sister = resolve("sister");
const folder = (mod) =>
  sisters.includes(mod) ? `${sister}/mods/vscode/${mod}` : `mods/vscode/${mod}`;

const patches = {
  "vscode-fold-repeats":
    "ac6e4cd46d6c7d412fc5700acb51296cf7742df323255e46e46f8d42f2237c91",
  "vscode-code-move":
    "0d8aa92fc8fd1c74697c362ab9a10ee26e15b0afcfee8b94dfc451b8c688b1d9",
  "vscode-pr-map":
    "f65069dcb10a7cfa2952d4181b1fb387ff533c6a54e25dcb7ef198264f3488e8",
  "vscode-peel-stack":
    "a2697e391528d8ae2939562d7e1544fb2590b5c4ba8b3b6c204c6ed6074f6424",
  "vscode-canvas":
    "aebcdefdc82df5db44e7402f9f51a46afcf865e7949ea1877db6a2a525a08ad5",
  "vscode-live-component":
    "2c0315ca70051c988d0764f5840121e233595f404f7af5540ed818666cde18aa",
  "vscode-agent-workbench":
    "17dc4bd028d09d59363d1a5c7f19778f610562ab5f58c3ab35769c6211ef39c9",
};

/** The checkout holds exactly these mods and nothing else. */
function holds(commit, ...mods) {
  const files = new Set(
    mods.flatMap((mod) =>
      [
        ...readFileSync(folder(mod) + `/changes.patch`, "utf8").matchAll(
          /^diff --git .* b\/(.*)$/gm,
        ),
      ].map((m) => m[1]),
    ),
  );
  const other = changed(commit).filter((f) => !files.has(f));
  const missing = [...files].filter((f) => !changed(commit).includes(f));
  assert.deepEqual(missing, []);
  return `${files.size} files${other.length ? ", also " + other.join(", ") : ""}`;
}
const need = async (name, work) => {
  let value;
  await step(name, async () => {
    value = await work();
    return value.facts;
  });
  if (!value) {
    const log = join(root, ".git/agent-native/vscode/home/an-mod-build.log");
    if (existsSync(log)) console.log(readFileSync(log, "utf8").slice(-9000));
    process.exit(1);
  }
  return value;
};
const drop = (app) =>
  run(root, "git", "worktree", "remove", "--force", app.cwd);

function tests(cwd) {
  const passing = (text) => {
    const [, n] = /(\d+) passing/.exec(text) ?? [];
    assert(Number(n) > 0 && !/\d+ failing/.test(text), text.slice(-1500));
    return n + " tests";
  };
  const mocha =
    (...files) =>
    () =>
      passing(
        run(
          cwd,
          "node_modules/.bin/mocha",
          "--ui",
          "tdd",
          "--no-color",
          ...files,
        ),
      );
  return (async () => {
    await step("types of the editor", () =>
      run(
        cwd,
        "node_modules/.bin/tsc",
        "-p",
        "src",
        "--noEmit",
        "--skipLibCheck",
      ).slice(-400),
    );
    await step("types of the Git extension", () =>
      run(cwd, "node_modules/.bin/tsc", "-p", "extensions/git").slice(-400),
    );
    await step(
      "unit tests, move",
      mocha("out/vs/editor/test/common/diff/codeMoves.test.js"),
    );
    await step("browser tests", () => {
      const list = join(tmp, "suites.txt");
      const suites = [
        "workbench/contrib/multiDiffEditor/test/browser/multiDiffEditorWithFileList",
        "editor/test/browser/widget/virtualizedItemManager",
        "editor/test/browser/widget/multiDiffEditorWidget",
      ];
      for (const s of suites)
        assert(existsSync(join(cwd, "out/vs", s + ".test.js")), s);
      writeFileSync(list, suites.map((s) => `src/vs/${s}.test.ts\n`).join(""));
      return passing(
        run(
          cwd,
          process.execPath,
          "test/unit/browser/index.js",
          "--browser",
          "chromium-chrome",
          "--runList",
          list,
          "--workers",
          "1",
          "--stall-timeout",
          "120",
        ),
      );
    });
  })();
}

const both = ["vscode-fold-repeats", "vscode-code-move"];
if (lane === "film") {
  await need("get VS Code", () => cli("install", "vscode"));
  for (const mod of both)
    await step("add " + mod, () => {
      cli("add", mod, "--repo", "vscode");
    });
  const app = await need("build both", () => open("open", "vscode"));
  for (const mod of both) await step("film " + mod, () => film(mod, app));
} else if (lane === "all") {
  const all = [
    ...both,
    ...sisters,
    "vscode-canvas",
    "vscode-live-component",
    "vscode-agent-workbench",
  ];
  await step("the seven patches are the reviewed ones", () => {
    for (const mod of all) {
      const id = createHash("sha256")
        .update(readFileSync(folder(mod) + "/changes.patch"))
        .digest("hex");
      console.log(mod, id);
      assert.equal(id, patches[mod], mod);
    }
  });
  if (failed()) process.exit(1);
  await need("get VS Code", () => cli("install", "vscode"));
  for (const mod of all)
    await step("add " + mod, () => {
      cli("add", sisters.includes(mod) ? folder(mod) : mod, "--repo", "vscode");
    });
  const app = await need("build all seven", () => open("open", "vscode"));
  await step("exactly the seven mods", () => holds(app.commit, ...all));
  await foldSmoke(app, "all-fold");
  await moveSmoke(app, "all-move");
  await together(app);
  await mapReopen(app);
  await step("types of the editor", () =>
    run(
      app.cwd,
      "node_modules/.bin/tsc",
      "-p",
      "src",
      "--noEmit",
      "--skipLibCheck",
    ).slice(-400),
  );
  for (const mod of [
    "vscode-peel-stack",
    "vscode-fold-repeats",
    "vscode-canvas",
    "vscode-pr-map",
    "vscode-agent-workbench",
    "vscode-code-move",
    "vscode-live-component",
  ])
    await step("remove " + mod, () => {
      cli("remove", mod, "--repo", "vscode");
    });
  await step("source is Microsoft's again", () => {
    assert.deepEqual(changed("HEAD"), []);
  });
} else {
  await need("get VS Code", () => cli("install", "vscode"));
  const order = lane === "fold" ? both : [...both].reverse();
  await step("add " + order.join(", then "), () => {
    for (const mod of order) {
      console.log(new Date().toISOString(), "adding", mod);
      cli("add", mod, "--repo", "vscode");
    }
  });
  const app = await need("build both", () => open("open", "vscode"));
  await step("exactly the two mods", () => holds(app.commit, ...both));
  const [local, open_, first, last, smoke] =
    lane === "fold"
      ? [foldLocal, foldPublic, both[0], both[1], moveSmoke]
      : [moveLocal, movePublic, both[1], both[0], foldSmoke];
  await local(app);
  await open_(app);
  await step("film", () => film(first, app));
  if (lane === "move") await firstLine(app, "with-move");
  if (lane === "move") await together(app);
  if (lane === "move") await tests(app.cwd);
  await step("remove " + first, () => {
    cli("remove", first, "--repo", "vscode");
    drop(app);
  });
  const kept = await need("build with only " + last, () =>
    open("open", "vscode"),
  );
  await step("exactly the mod that stays", () => holds(kept.commit, last));
  await smoke(kept, "kept");
  if (lane === "move") await firstLine(kept, "without-move");
  await step("remove " + last, () => {
    cli("remove", last, "--repo", "vscode");
    drop(kept);
  });
  await step("source is Microsoft's again", () => {
    assert.deepEqual(changed("HEAD"), []);
  });
  if (lane === "fold") {
    const app = await need("the command from the README, fold alone", () =>
      open("vscode", first),
    );
    await step("only this mod", () => holds(app.commit, first));
  }
}
await step("no system prompt appeared", () =>
  assert.equal(run(tmp, windowTool, "prompts"), "0"),
);
console.log(failed(), "failed");
process.exit(failed() ? 1 : 0);
