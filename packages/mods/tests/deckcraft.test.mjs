import { spawnSync } from "node:child_process";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";

// SOURCE.md's pinned revision.
const revision = "99f845c691382f9d6e38d224cd19b617ac49096d";
const patches = resolve(import.meta.dirname, "../../../mods/deckcraft");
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
        app.name_download("blob:2", "keep-b.deckcraft".into());
        app.finish_download("blob:2", "completed");
        app.save();
        assert_eq!(asked.borrow()[2], "keep-b.deckcraft");`);

const completionWithName = rustTest(`
        app.finish_download("blob:1", "completed", Some("keep-a.deckcraft".into()));
        assert_eq!(app.session.active().unwrap().title(), "keep-a");
        app.save_as_dialog("deckcraft");
        assert_eq!(asked.borrow()[1], "keep-a.deckcraft");`);

// Without a filename-bearing completion, the original report remains reproducible.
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
  result.status === 0 &&
  /test result: ok\. [1-9]\d* passed/.test(result.output);

test("DeckCraft Save As keeps the chosen file name for later saves", async (t) => {
  const work = await mkdtemp(join(tmpdir(), "deckcraft-test-"));
  t.after(() => rm(work, { recursive: true, force: true }));
  const env = {
    ...process.env,
    CARGO_TARGET_DIR: process.env.CARGO_TARGET_DIR ?? join(work, "target"),
    CARGO_BUILD_JOBS: "4",
    CARGO_TERM_COLOR: "never",
  };
  const cargoVersion = run("cargo", ["--version"], { env });
  if (cargoVersion.status !== 0)
    throw new Error(
      `Cargo is required for the DeckCraft regression\n${cargoVersion.output}`,
    );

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
    throw new Error(`DeckCraft source download failed\n${download.output}`);
  must("tar", ["-xzf", archive, "-C", work]);
  const source = join(work, `deckcraft-${revision}`);
  for (const patch of (await readdir(patches)).sort())
    if (patch.endsWith(".patch"))
      must("patch", ["-p1", "-i", join(patches, patch)], { cwd: source });

  const options = { cwd: source, env };
  const fetch = run("cargo", ["fetch", "--locked"], options);
  if (fetch.status !== 0)
    throw new Error(`DeckCraft crate download failed\n${fetch.output}`);

  const optionsFor = (filter) => [
    "test",
    "--locked",
    "-p",
    "deckcraft-ui-egui",
    filter,
    "--",
    "--nocapture",
  ];
  const existing = run("cargo", optionsFor("desktop_save_tests"), {
    cwd: source,
    env,
  });
  if (!passed(existing)) throw failure(existing.output);

  const file = join(source, "crates/ui-egui/src/app/files.rs");
  const original = await readFile(file, "utf8");
  const cargoTest = async (fixture) => {
    await writeFile(file, original + fixture);
    return run("cargo", optionsFor("factory_save_as_title_sync"), options);
  };

  const result = await cargoTest(chosenName);
  if (passed(result)) return;
  if (!result.output.includes("no method named `name_download`"))
    throw failure(result.output);

  const namedCompletion = await cargoTest(completionWithName);
  if (passed(namedCompletion)) return;
  if (!namedCompletion.output.includes("E0061"))
    throw failure(namedCompletion.output);

  const baseline = await cargoTest(completionOnly);
  if (passed(baseline))
    throw new Error(
      "the completion-only test passed without a filename-bearing event",
    );
  throw failure(baseline.output);
});
