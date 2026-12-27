import assert from "node:assert/strict";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, it, afterEach } from "vitest";

import {
  looksLikeMaterializedCorpus,
  materializeSourceCorpus,
  parseOutputDirectory,
  shouldIncludeCorpusSourceFile,
  swapCorpusDirIntoPlace,
} from "./materialize-source-corpus.mjs";

const scratchDirs = [];

function makeScratchDir() {
  const dir = mkdtempSync(join(tmpdir(), "materialize-corpus-test-"));
  scratchDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (scratchDirs.length > 0) {
    const dir = scratchDirs.pop();
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("shouldIncludeCorpusSourceFile", () => {
  it("keeps only the English example among template locale catalogs", () => {
    assert.equal(
      shouldIncludeCorpusSourceFile(
        "templates",
        "templates/plan/app/i18n/de-DE.ts",
      ),
      false,
    );
    assert.equal(
      shouldIncludeCorpusSourceFile(
        "templates",
        "templates/plan/app/i18n/en-US.ts",
      ),
      true,
    );
    assert.equal(
      shouldIncludeCorpusSourceFile(
        "templates",
        "templates/plan/app/i18n/index.ts",
      ),
      true,
    );
    assert.equal(
      shouldIncludeCorpusSourceFile(
        "templates",
        "templates/plan/app/i18n/formatters.ts",
      ),
      true,
    );
  });

  it("does not filter functional scaffold locales inside a template", () => {
    assert.equal(
      shouldIncludeCorpusSourceFile(
        "templates",
        "templates/plan/app/components/i18n/de-DE.ts",
      ),
      true,
    );
  });
});

describe("materializeSourceCorpus", () => {
  it("reuses an already-materialized corpus instead of rebuilding it", () => {
    const root = makeScratchDir();
    const targetDir = join(root, "corpus");
    mkdirSync(targetDir, { recursive: true });
    writeFileSync(join(targetDir, "README.md"), "concurrent winner");
    const lockDir = `${targetDir}.materialize-lock`;
    mkdirSync(lockDir);

    materializeSourceCorpus(targetDir);

    assert.equal(
      readFileSync(join(targetDir, "README.md"), "utf8"),
      "concurrent winner",
    );
    assert.equal(existsSync(join(targetDir, "templates")), false);
    assert.equal(existsSync(lockDir), true);
  });
});

describe("parseOutputDirectory", () => {
  it("resolves the package output path from the caller's working directory", () => {
    assert.equal(
      parseOutputDirectory(
        ["--output", "corpus"],
        join(tmpdir(), "core-corpus"),
      ),
      join(tmpdir(), "core-corpus", "corpus"),
    );
  });

  it("rejects a missing output directory", () => {
    assert.throws(
      () => parseOutputDirectory(["--output"]),
      /Expected a directory/,
    );
  });
});

describe("looksLikeMaterializedCorpus", () => {
  it("is true once README.md is present", () => {
    const dir = makeScratchDir();
    writeFileSync(join(dir, "README.md"), "generated");
    assert.equal(looksLikeMaterializedCorpus(dir), true);
  });

  it("is false for a directory with no README.md", () => {
    const dir = makeScratchDir();
    writeFileSync(join(dir, "other-file.txt"), "not a marker");
    assert.equal(looksLikeMaterializedCorpus(dir), false);
  });

  it("is false for a directory that does not exist", () => {
    const dir = join(makeScratchDir(), "missing");
    assert.equal(looksLikeMaterializedCorpus(dir), false);
  });
});

describe("swapCorpusDirIntoPlace", () => {
  it("renames a fresh temp dir into an empty target", () => {
    const root = makeScratchDir();
    const tempDir = join(root, "corpus.tmp-1-aaa");
    const targetDir = join(root, "corpus");
    mkdirSync(tempDir, { recursive: true });
    writeFileSync(join(tempDir, "README.md"), "fresh build");

    const applied = swapCorpusDirIntoPlace(tempDir, targetDir);

    assert.equal(applied, true);
    assert.equal(existsSync(tempDir), false);
    assert.equal(looksLikeMaterializedCorpus(targetDir), true);
  });

  it("replaces a stale target directory with the new temp dir's contents", () => {
    const root = makeScratchDir();
    const tempDir = join(root, "corpus.tmp-2-bbb");
    const targetDir = join(root, "corpus");
    mkdirSync(targetDir, { recursive: true });
    writeFileSync(join(targetDir, "README.md"), "stale build");
    writeFileSync(join(targetDir, "stale-only.txt"), "should be replaced");
    mkdirSync(tempDir, { recursive: true });
    writeFileSync(join(tempDir, "README.md"), "fresh build");

    const applied = swapCorpusDirIntoPlace(tempDir, targetDir);

    assert.equal(applied, true);
    assert.equal(existsSync(join(targetDir, "stale-only.txt")), false);
    assert.equal(looksLikeMaterializedCorpus(targetDir), true);
  });

  it("accepts a concurrent run's equivalent corpus instead of crashing when the rename loses", () => {
    const root = makeScratchDir();
    // Simulates the losing side of a real race: a concurrent run has already
    // produced a valid, fully-materialized corpus at targetDir. Making
    // targetDir read-only stands in for the real race window (another
    // process's write landing between our rmSync and renameSync) by making
    // our own rmSync unable to clear it, so renameSync fails with a tolerated
    // code (EPERM/EACCES surface through renameSync here since the directory
    // entry itself can't be unlinked) instead of the swap silently destroying
    // the winner's output first.
    const missingTempDir = join(root, "corpus.tmp-3-ccc-already-gone");
    const targetDir = join(root, "corpus");
    mkdirSync(targetDir, { recursive: true });
    writeFileSync(join(targetDir, "README.md"), "produced by the winner");
    chmodSync(targetDir, 0o555);

    try {
      const applied = swapCorpusDirIntoPlace(missingTempDir, targetDir);

      assert.equal(applied, false);
      assert.equal(looksLikeMaterializedCorpus(targetDir), true);
      assert.equal(
        readFileSync(join(targetDir, "README.md"), "utf8"),
        "produced by the winner",
      );
    } finally {
      chmodSync(targetDir, 0o755);
    }
  });

  it("still throws when the target never becomes a valid corpus", () => {
    const root = makeScratchDir();
    const missingTempDir = join(root, "corpus.tmp-4-ddd-never-existed");
    const targetDir = join(root, "corpus-never-created");

    assert.throws(
      () => swapCorpusDirIntoPlace(missingTempDir, targetDir),
      (error) => error.code === "ENOENT",
    );
  });
});
