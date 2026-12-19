import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
  symlinkSync,
  statSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const id = "ghostty-natural-language-terminal";
function fixture(t) {
  const home = mkdtempSync(join(tmpdir(), "ghostty profile "));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const config = join(home, ".config/ghostty/config");
  const rc = join(home, ".zshrc");
  const script = join(home, ".agent-native/mods/ghostty/suggest.zsh");
  mkdirSync(join(home, ".config/ghostty"), { recursive: true });
  writeFileSync(config, "font-size = 15");
  function run(...args) {
    return JSON.parse(
      execFileSync(process.execPath, ["src/cli.ts", ...args, "--json"], {
        env: {
          HOME: home,
          PATH: process.env.PATH,
          AGENT_NATIVE_MODS_CATALOG: "../docs/public/mods/index.json",
        },
        encoding: "utf8",
        stdio: "pipe",
      }),
    );
  }
  return { home, config, rc, script, run };
}

test("standalone Ghostty plan, install, repeat, and remove preserve other settings", (t) => {
  const { run, script, rc, config } = fixture(t);
  writeFileSync(rc, "# my zshrc\n", { mode: 0o644 });
  const add = ["add", id, "--shell", "zsh"];
  const info = run("info", id);
  assert.equal(info.mod.standalone, "an-mod " + add.join(" "));
  assert.equal(run(...add, "--plan").installed, false);
  assert.equal(existsSync(script), false);
  assert.equal(readFileSync(config, "utf8"), "font-size = 15");
  assert.equal(run(...add).installed, true);
  const after = readFileSync(rc, "utf8");
  assert.equal(statSync(rc).mode & 0o777, 0o644);
  assert.match(after, /source .*suggest\.zsh/);
  assert.match(readFileSync(config, "utf8"), /super\+i=csi:/);
  assert.equal(run(...add).installed, true);
  assert.equal(readFileSync(rc, "utf8"), after);
  assert.equal(run("status", "--shell", "zsh").installed, true);
  writeFileSync(rc, after + "# later edit\n");
  assert.equal(run("remove", id, "--shell", "zsh").installed, false);
  assert.equal(existsSync(script), false);
  assert.equal(readFileSync(rc, "utf8"), "# my zshrc\n# later edit\n");
  assert.equal(readFileSync(config, "utf8"), "font-size = 15");
});
test("refuses conflicting shortcuts, symlinks, and mixed repo requests before writing", (t) => {
  const { run, script, rc, config } = fixture(t);
  const add = ["add", id, "--shell", "zsh"];
  assert.throws(() => run(...add, "--repo", "."));
  writeFileSync(config, "keybind = global:cmd+i=new_tab\n");
  assert.throws(() => run(...add));
  assert.equal(existsSync(rc), false);
  writeFileSync(config, "# original\n");
  symlinkSync(config, rc);
  assert.throws(() => run(...add));
  assert.equal(readFileSync(config, "utf8"), "# original\n");
  assert.equal(existsSync(script), false);
});

test(
  "interactive zsh previews suggestions without executing them",
  { skip: process.platform !== "darwin", timeout: 30000 },
  () => {
    const result = execFileSync("/bin/zsh", ["-f", "tests/ghostty.test.zsh"], {
      encoding: "utf8",
      timeout: 25000,
    });
    assert.match(result, /codex passed/);
    assert.match(result, /claude passed/);
  },
);
