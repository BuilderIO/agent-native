import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { packageForPatch, sourcePackages } from "../desktop/sourcePackages.ts";

const NOTECRAFT_0_0_42 = "54e9c1ff76c9c4844569d90e18003cf6104edfe5";

const allowedBaseOnlyPaths = new Set([
  "Cargo.lock",
  "Cargo.toml",
  "apps/notecraft-web/Cargo.toml",
  "apps/notecraft-web/Trunk.toml",
  "crates/model/Cargo.toml",
  "crates/ocr/Cargo.toml",
  "crates/ui-egui/Cargo.toml",
  "rust-toolchain.toml",
  "vendor/eframe/src/web/events.rs",
  "vendor/eframe/src/web/input.rs",
]);

function patchSection(patch, path) {
  return patch
    .split(/^diff --git /m)
    .find((part) => part.startsWith(`a/${path} b/${path}\n`));
}

test("NoteCraft 0.0.42 base patch fixes web export and stays within Desktop path limits", () => {
  const patch = readFileSync(
    "../../mods/notecraft/001-web-build.patch",
    "utf8",
  );
  const files = [...patch.matchAll(/^diff --git a\/(.+?) b\/(.+?)$/gm)].map(
    ([, left, right]) => {
      assert.equal(left, right);
      return left;
    },
  );
  assert.ok(files.length > 0);
  for (const file of files) {
    const allowed =
      file.startsWith("apps/notecraft-web/") ||
      file.startsWith("crates/") ||
      allowedBaseOnlyPaths.has(file);
    assert.ok(allowed, `Unexpected path in 001-web-build.patch: ${file}`);
  }

  const exportDiff = patchSection(patch, "crates/store/src/export.rs");
  assert.ok(
    exportDiff,
    "001-web-build.patch must patch crates/store/src/export.rs",
  );
  assert.match(
    exportDiff,
    /\+#\[cfg\(target_arch = "wasm32"\)\] use notecraft_model::playground::std;/,
  );
  assert.match(
    exportDiff,
    /\+.*fs::metadata\(&folder\)\.is_ok_and\(\|m\| m\.is_dir\(\)\)/,
  );
  assert.match(exportDiff, /\+.*fs::metadata\(&target\)\.is_ok\(\)/);
  assert.match(
    exportDiff,
    /fn notebook_written_by_0_0_34_opens_and_exports_with_all_its_text/,
  );
  assert.match(
    exportDiff,
    /fn virtual_fs_exports_page_with_picture_and_path_based_notecraft_link/,
  );

  const linksDiff = patchSection(patch, "crates/store/src/links.rs");
  assert.ok(
    linksDiff,
    "001-web-build.patch must patch crates/store/src/links.rs",
  );
  assert.match(
    linksDiff,
    /\+            if std::fs::metadata\(&full\)\.is_ok_and\(\|m\| m\.is_dir\(\)\)/,
  );
  assert.match(
    linksDiff,
    /\+            if std::fs::metadata\(&full\)\.is_ok_and\(\|m\| m\.is_file\(\)\)/,
  );

  const playgroundDiff = patchSection(patch, "crates/model/src/playground.rs");
  assert.ok(
    playgroundDiff,
    "001-web-build.patch must create crates/model/src/playground.rs",
  );
  assert.match(playgroundDiff, /pub fn symlink_metadata</);
  assert.match(playgroundDiff, /pub fn is_symlink\(&self\) -> bool/);
  assert.match(playgroundDiff, /pub fn file_type\(&self\) -> Self/);

  const portableDiff = patchSection(patch, "crates/ui-egui/src/portable.rs");
  assert.ok(
    portableDiff,
    "001-web-build.patch must patch crates/ui-egui/src/portable.rs",
  );
  assert.match(portableDiff, /pub fn download_error_message/);
  assert.match(
    portableDiff,
    /fn exported_page_with_text_and_picture_arrives_complete_in_zip/,
  );
  assert.match(portableDiff, /fn failed_export_shows_a_plain_message/);

  const webMainDiff = patchSection(patch, "apps/notecraft-web/src/main.rs");
  assert.ok(
    webMainDiff,
    "001-web-build.patch must create apps/notecraft-web/src/main.rs",
  );
  assert.match(
    webMainDiff,
    /notecraft_ui_egui::portable::download_error_message/,
  );
  assert.match(webMainDiff, /self\.app\.export_download_failed\(&message\)/);
  assert.match(
    webMainDiff,
    /self\.app\.take_egui_clipboard_commands\(ui\.ctx\(\)\)/,
  );

  const appDiff = patchSection(patch, "crates/ui-egui/src/app.rs");
  assert.ok(
    appDiff,
    "001-web-build.patch must patch crates/ui-egui/src/app.rs",
  );
  assert.match(appDiff, /pub fn export_download_failed\(/);
  assert.match(
    appDiff,
    /fn export_download_failed_clears_downloaded_flag_and_records_error/,
  );
  assert.match(appDiff, /fn deliver_copy\(/);
  assert.match(appDiff, /fn clipboard_now\(/);
  assert.match(appDiff, /fn poll_clipboard_writes\(/);
  assert.match(appDiff, /fn queue_portable_download\(/);
  assert.match(appDiff, /struct PendingCut/);
  assert.match(appDiff, /struct PendingPaste/);
  assert.match(appDiff, /pub fn take_egui_clipboard_commands\(/);
  assert.match(appDiff, /self\.own_modal_open\(\)/);
  assert.match(appDiff, /fn cut_cancelled_message\(\)/);
  assert.match(
    appDiff,
    /\+        let ctrl_shift = Modifiers::COMMAND \| Modifiers::SHIFT;/,
  );
  assert.match(
    appDiff,
    /fn async_ribbon_cut_waits_for_write_result_and_aborts_if_failed_or_page_changed/,
  );
  assert.match(
    appDiff,
    /fn delayed_cut_drops_without_deleting_when_caret_moves_to_another_cell_with_same_text/,
  );
  assert.match(
    appDiff,
    /fn delayed_cut_drops_on_page_change_reload_blur_and_competing_copy/,
  );
  assert.match(
    appDiff,
    /fn container_cut_waits_for_clipboard_write_and_keeps_box_on_failure/,
  );
  assert.match(
    appDiff,
    /fn same_frame_box_removal_does_not_delete_next_container_on_cut/,
  );
  assert.match(
    appDiff,
    /fn egui_copy_text_from_title_advances_clipboard_write_and_drops_pending_cut/,
  );
  assert.match(appDiff, /fn delayed_cut_drops_when_own_modal_opens/);
  assert.match(
    appDiff,
    /fn delayed_paste_drops_when_page_cell_or_modal_changes/,
  );
  assert.match(appDiff, /fn cmd_shift_z_redoes_in_body_with_mac_modifiers/);
  assert.match(
    appDiff,
    /fn copy_event_delivers_in_same_frame_and_falls_back_to_plain_text/,
  );
  assert.match(
    appDiff,
    /fn failed_copy_and_cut_report_error_and_keep_page_text/,
  );
  assert.match(
    appDiff,
    /fn cut_event_delivers_with_plain_fallback_and_removes_text_in_same_frame/,
  );

  const clipboardDiff = patchSection(patch, "crates/ui-egui/src/clipboard.rs");
  assert.ok(
    clipboardDiff,
    "001-web-build.patch must patch crates/ui-egui/src/clipboard.rs",
  );
  assert.match(clipboardDiff, /pub enum WriteOutcome/);
  assert.match(clipboardDiff, /pub\(crate\) struct ActiveCopyEvent/);
  assert.match(clipboardDiff, /pub\(crate\) struct ClipboardWriteTracker/);
  assert.match(
    clipboardDiff,
    /fn active_copy_event_survives_microtask_checkpoint_until_event_phase_zero/,
  );
  assert.match(clipboardDiff, /fn active_copy_event_rejects_untrusted_events/);
  assert.match(
    clipboardDiff,
    /fn clipboard_write_tracker_blocks_stale_fallback_after_sync_or_async_newer_copy/,
  );

  const clipDiff = patchSection(
    patch,
    "crates/ui-egui/src/playground_clipboard.rs",
  );
  assert.ok(
    clipDiff,
    "001-web-build.patch must create crates/ui-egui/src/playground_clipboard.rs",
  );
  assert.match(clipDiff, /fn install_copy_listeners\(/);
  assert.match(clipDiff, /fn write_active_copy_event\(/);
  assert.match(clipDiff, /isTrusted/);
  assert.match(clipDiff, /eventPhase/);
  assert.match(clipDiff, /is_latest_write/);
  assert.match(clipDiff, /pub fn write_copy\(/);
  assert.match(clipDiff, /pub fn advance_generation\(\)/);
  assert.match(clipDiff, /pub fn take_write_result\(\)/);

  const eframeEventsDiff = patchSection(
    patch,
    "vendor/eframe/src/web/events.rs",
  );
  assert.ok(
    eframeEventsDiff,
    "001-web-build.patch must patch vendor/eframe/src/web/events.rs",
  );
  assert.match(eframeEventsDiff, /!event\.is_trusted\(\)/);
  // The web runner must finish queued edits before the next shortcut or press.
  assert.match(
    eframeEventsDiff,
    /finish_pending_edits\(runner\);\n\+    }\n +runner\.input\.set_modifiers/,
  );
  assert.match(
    eframeEventsDiff,
    /finish_pending_edits\(runner\);\n +let modifiers = modifiers_from_mouse_event/,
  );
  assert.match(
    eframeEventsDiff,
    /finish_pending_edits\(runner\);\n\+ +push_touches\(runner, egui::TouchPhase::Start/,
  );

  const containersDiff = patchSection(
    patch,
    "crates/ui-egui/src/containers.rs",
  );
  assert.ok(
    containersDiff,
    "001-web-build.patch must patch crates/ui-egui/src/containers.rs",
  );
  assert.match(containersDiff, /pub struct ContainerCut/);
  assert.match(containersDiff, /pub cut_container: Option<ContainerCut>/);
});

test("mods/build.sh supports NoteCraft 0.0.42 web builds with notices", () => {
  execFileSync("bash", ["-n", "../../mods/build.sh"]);
  const buildSh = readFileSync("../../mods/build.sh", "utf8");
  assert.match(buildSh, /^\s*notecraft\)$/m);
  // oracle-change: release and local builds now read their source pins from one recipe.
  const { notecraft } = JSON.parse(
    readFileSync("../../mods/editor-builds.json", "utf8"),
  );
  assert.equal(
    notecraft.source,
    "https://github.com/AlienTechSoftware/notecraft",
  );
  assert.equal(notecraft.revision, NOTECRAFT_0_0_42);
  assert.equal(notecraft.version, "0.0.42");
  assert.equal(notecraft.fontsRevision, undefined);
  assert.match(buildSh, /TRUNK_TOOLS_WASM_BINDGEN=0\.2\.129/);
  assert.match(buildSh, /id="notecraft_canvas"/);
  assert.match(buildSh, /OFL-NotoSansCJKsc\.txt/);
  assert.match(buildSh, /licenses\/PDF-RENDERING-NOTICES\.txt/);
});

test("Desktop finds every NoteCraft mod on 0.0.42 by current and previous patch digests", () => {
  const mods = Object.entries(sourcePackages).filter(
    ([, mod]) => mod.manifest.app === "notecraft",
  );
  assert.deepEqual(mods.map(([id]) => id).sort(), [
    "notecraft-find-broken-links",
    "notecraft-show-backlinks",
  ]);
  for (const [id, mod] of mods) {
    assert.equal(
      mod.manifest.base,
      NOTECRAFT_0_0_42,
      `${id} must target NoteCraft 0.0.42`,
    );
    const digest = createHash("sha256")
      .update(readFileSync(`../../mods/notecraft/${id}/changes.patch`))
      .digest("hex");
    assert.equal(mod.patchId, digest, `${id} has an outdated patchId`);
    assert.equal(packageForPatch("notecraft", digest)?.manifest.id, id);
    assert.ok(
      mod.previousPatchIds?.length,
      `${id} must retain previousPatchIds`,
    );
    for (const prev of mod.previousPatchIds) {
      const prevPath = `../../mods/notecraft/${id}/previous/${prev}.patch`;
      assert.ok(
        existsSync(prevPath),
        `Missing previous patch ${id}/previous/${prev}.patch`,
      );
      assert.equal(
        createHash("sha256").update(readFileSync(prevPath)).digest("hex"),
        prev,
        `Digest mismatch for ${id}/previous/${prev}.patch`,
      );
    }
  }
});

// Shared crates/store/src/lib.rs from NoteCraft 0.0.42. Both mods add a module here.
const storeLib = `//! NoteCraft store (layer L2): notebooks as plain folders.
//!
//! A notebook, a section group, a section and a page are all folders. A page is a
//! folder with one content file (\`index.html\` or \`index.md\`) and an \`assets\` folder;
//! a notebook, section group or section is a folder with a small \`_node.toml\`. Pages
//! nest to any depth. Sync comes from the folder, not from NoteCraft; \`backup\` keeps optional
//! dated copies of whole notebooks in a folder the user chooses (issue #552).
//!
//! This crate reads and writes that layout: the tree, page content, attachments,
//! settings, search, and a checker for the folder rules. It does not know about any
//! user interface. The layout is described in \`docs/folder-format.md\`.

pub mod assets;
pub mod authors;
pub mod backup;
pub mod check;
pub mod cloud;
pub mod error;
pub mod export;
pub mod fingerprint;
pub mod links;
pub mod ops;
pub mod page;
pub mod page_templates;
pub mod paragraphs;
pub mod protect;
pub mod read_state;
pub mod recent;
pub mod recycle;
pub mod search;
pub mod settings;
pub mod spoken;
pub mod tags;
pub mod testing;
pub mod tree;
pub mod tree_hash;

pub use error::{Result, StoreError};
pub use notecraft_model::{NodeKind, PageFormat};
pub use settings::{FormatSource, Settings};
pub use tree::{Node, NodeInfo};
pub use tree_hash::{TreeSnapshot, file_hash, snapshot_tree, tree_manifest};

pub mod coordination;
`;

function storeLibHunk(id) {
  const patch = readFileSync(
    `../../mods/notecraft/${id}/changes.patch`,
    "utf8",
  );
  const section = patchSection(patch, "crates/store/src/lib.rs");
  assert.ok(section, `Missing crates/store/src/lib.rs in ${id}`);
  const hunk = section.slice(section.indexOf("@@ "));
  return "--- a/lib.rs\n+++ b/lib.rs\n" + hunk;
}

test("NoteCraft mods apply and reverse cleanly in either order on 0.0.42", (t) => {
  const cwd = mkdtempSync(join(tmpdir(), "notecraft-mods-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const file = join(cwd, "lib.rs");
  const apply = (input, ...flags) =>
    execFileSync("git", ["apply", "--no-index", ...flags, "-"], { cwd, input });
  const backlinks = storeLibHunk("notecraft-show-backlinks");
  const broken = storeLibHunk("notecraft-find-broken-links");
  const brokenFull = readFileSync(
    "../../mods/notecraft/notecraft-find-broken-links/changes.patch",
    "utf8",
  );
  assert.match(brokenFull, /\+        self\.prefer_navigation = false;/);
  assert.match(
    brokenFull,
    /fn open_broken_links_for_scope_clears_prefer_navigation/,
  );

  for (const [first, second] of [
    [backlinks, broken],
    [broken, backlinks],
  ]) {
    writeFileSync(file, storeLib);
    apply(first);
    const alone = readFileSync(file, "utf8");
    apply(second);
    const both = readFileSync(file, "utf8");
    assert.match(both, /pub mod backlinks;/);
    assert.match(both, /pub mod broken_links;/);
    apply(second, "--reverse");
    assert.equal(readFileSync(file, "utf8"), alone);
    apply(first, "--reverse");
    assert.equal(readFileSync(file, "utf8"), storeLib);
  }
});
