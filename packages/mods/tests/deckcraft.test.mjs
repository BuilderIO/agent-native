import { spawnSync } from "node:child_process";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";

// SOURCE.md's pinned revision.
const revision = "99f845c691382f9d6e38d224cd19b617ac49096d";
const patches = resolve(import.meta.dirname, "../../../mods/deckcraft");
const offline =
  /could not resolve|couldn't resolve|failed to download|failed to fetch|network failure|spurious network|unable to update registry|connection (refused|reset|timed out)|operation timed out/i;

// Both Rust fixtures live here, outside the patches, so reverting the product
// code does not revert the check.
const rustTest = (body) => `
#[cfg(test)]
mod factory_save_as_title_sync {
    #![allow(clippy::unwrap_used, clippy::expect_used)]
    use crate::{Services, Session, SlideApp};

    #[test]
    fn factory_save_as_title_sync() {
        let asked = std::rc::Rc::new(std::cell::RefCell::new(Vec::new()));
        let seen = asked.clone();
        let services = Services {
            inbox: Some(Default::default()),
            save_download: Some(Box::new(move |name, _| {
                seen.borrow_mut().push(name.to_owned());
                Ok(format!("blob:{}", seen.borrow().len()))
            })),
            ..Default::default()
        };
        let mut app = SlideApp::new(Session::with_new(), services);
        app.save_as_dialog("deckcraft");
${body}
    }
}
`;

const chosenName = rustTest(`
        app.name_download("blob:1", "keep-a.deckcraft".into());
        app.finish_download("blob:1", "completed");
        assert_eq!(app.session.active().unwrap().title(), "keep-a");
        app.save_as_dialog("deckcraft");
        assert_eq!(asked.borrow()[1], "keep-a.deckcraft");
        app.name_download("blob:2", "keep-b.pptx".into());
        app.finish_download("blob:2", "completed");
        app.save();
        assert_eq!(asked.borrow()[2], "keep-b.pptx");`);

// Without name_download there is no way to deliver the chosen name.
const completionOnly = rustTest(`
        app.finish_download("blob:1", "completed");
        assert_eq!(app.session.active().unwrap().title(), "keep-a");`);

function run(command, args, options) {
  const result = spawnSync(command, args, {
    encoding: "utf8",
    maxBuffer: 64 << 20,
    ...options,
  });
  result.output = `${result.stdout ?? ""}${result.stderr ?? ""}${result.error?.message ?? ""}`;
  return result;
}

function must(command, args, options) {
  const result = run(command, args, options);
  if (result.status !== 0)
    throw new Error(`${command} ${args.join(" ")}\n${result.output}`);
}

function failure(output) {
  const error = new Error(output);
  // Only a failed Rust assertion is a behavior result; fix-proof looks for this.
  if (output.includes("assertion `left == right` failed")) {
    error.name = "AssertionError";
    error.code = "ERR_ASSERTION";
  }
  return error;
}

// A filter that matches no test also exits 0.
const passed = (result) =>
  result.status === 0 && /test result: ok\. 1 passed/.test(result.output);

test("DeckCraft Save As keeps the chosen file name for later saves", async (t) => {
  const work = await mkdtemp(join(tmpdir(), "deckcraft-test-"));
  t.after(() => rm(work, { recursive: true, force: true }));
  const env = {
    ...process.env,
    CARGO_TARGET_DIR: process.env.CARGO_TARGET_DIR ?? join(work, "target"),
    CARGO_BUILD_JOBS: "4",
    CARGO_TERM_COLOR: "never",
  };
  if (run("cargo", ["--version"], { env }).error?.code === "ENOENT")
    return t.skip("could not run: Cargo is not installed");

  const archive = join(work, "source.tar.gz");
  const download = run("curl", [
    "-fsSL",
    "--retry",
    "3",
    `https://github.com/storytold/deckcraft/archive/${revision}.tar.gz`,
    "-o",
    archive,
  ]);
  if (download.status !== 0)
    return t.skip(`could not run: source download failed: ${download.output}`);
  must("tar", ["-xzf", archive, "-C", work]);
  const source = join(work, `deckcraft-${revision}`);
  for (const patch of (await readdir(patches)).sort())
    if (patch.endsWith(".patch"))
      must("patch", ["-p1", "-i", join(patches, patch)], { cwd: source });

  const options = { cwd: source, env };
  const fetch = run("cargo", ["fetch", "--locked"], options);
  if (fetch.status !== 0) {
    if (offline.test(fetch.output))
      return t.skip(`could not run: crate download failed: ${fetch.output}`);
    throw new Error(fetch.output);
  }

  const file = join(source, "crates/ui-egui/src/app/files.rs");
  const original = await readFile(file, "utf8");
  const cargoTest = async (fixture) => {
    await writeFile(file, original + fixture);
    return run(
      "cargo",
      [
        "test",
        "--locked",
        "-p",
        "deckcraft-ui-egui",
        "factory_save_as_title_sync",
        "--",
        "--nocapture",
      ],
      options,
    );
  };

  const result = await cargoTest(chosenName);
  if (passed(result)) return;
  const errors = result.output.match(/^error\b.*$/gm) ?? [];
  const missing = /^error\[E0599\]: no method named `name_download`/;
  const onlyMissing =
    errors.some((line) => missing.test(line)) &&
    errors.every(
      (line) => missing.test(line) || line.startsWith("error: could not"),
    );
  if (!onlyMissing) throw failure(result.output);

  const baseline = await cargoTest(completionOnly);
  if (passed(baseline))
    throw new Error(
      `name_download is missing, yet the completion-only test passed\n${baseline.output}`,
    );
  throw failure(baseline.output);
});
