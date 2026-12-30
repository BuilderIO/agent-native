#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import {
  closeSync,
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  openSync,
  readSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, extname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const packageDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const repoRoot = join(packageDir, "..", "..");
const corpusDir = join(packageDir, "corpus");
const maxSourceFileBytes = 1_000_000;
const textSampleBytes = 8192;

const textFileExtensions = new Set([
  ".bash",
  ".cjs",
  ".cts",
  ".css",
  ".csv",
  ".env",
  ".example",
  ".html",
  ".js",
  ".json",
  ".jsonc",
  ".jsonl",
  ".jsx",
  ".md",
  ".mdc",
  ".mdx",
  ".mjs",
  ".mts",
  ".plist",
  ".rs",
  ".sh",
  ".sql",
  ".svg",
  ".toml",
  ".ts",
  ".tsx",
  ".txt",
  ".yaml",
  ".yml",
  ".zsh",
]);

const textFileNames = new Set([
  ".dockerignore",
  ".gitignore",
  ".ignore",
  ".npmignore",
  ".npmrc",
  ".oxfmtrc",
  ".oxfmtrc.json",
  ".prettierignore",
  ".prettierrc",
  ".taurignore",
  "AGENTS.md",
  "DEVELOPING.md",
  "README.md",
  "_gitignore",
  "_redirects",
  "package.json",
]);

const excludedDirNames = new Set([
  ".agent-native",
  ".auth",
  ".cache",
  ".git",
  ".netlify",
  ".next",
  ".output",
  ".react-router",
  ".turbo",
  ".vercel",
  ".wrangler",
  "build",
  "coverage",
  "corpus",
  "dist",
  "pglite",
  "node_modules",
  "playwright-report",
  "scratch",
  "target",
  "test-results",
  "tmp",
]);

const excludedFileNames = new Set([
  ".DS_Store",
  "package-lock.json",
  "pnpm-lock.yaml",
  "yarn.lock",
]);

const excludedFileSuffixes = [".log", ".tsbuildinfo"];

function isCorpusOutputDirName(name) {
  return name === "corpus" || name.startsWith("corpus.tmp-");
}

function shouldSkipFile(name) {
  if (excludedFileNames.has(name)) return true;
  if (name === ".env") return true;
  if (name === ".env.local") return true;
  if (/^\.env\..*\.local$/.test(name)) return true;
  if (/\.(spec|test)\.[cm]?[jt]sx?$/.test(name)) return true;
  if (/\.e2e-host\.[cm]?[jt]sx?$/.test(name)) return true;
  return excludedFileSuffixes.some((suffix) => name.endsWith(suffix));
}

function shouldSkipRelativePath(relativePath) {
  const segments = relativePath.split("/");
  if (
    segments.some(
      (segment) =>
        excludedDirNames.has(segment) || isCorpusOutputDirName(segment),
    )
  ) {
    return true;
  }
  const name = segments[segments.length - 1];
  return shouldSkipFile(name);
}

export function shouldIncludeCorpusSourceFile(rootRel, sourcePath) {
  const normalizedPath = sourcePath.split("\\").join("/");
  if (rootRel !== "templates") return true;

  const localeCatalog =
    /^templates\/[^/]+\/app\/i18n\/([a-z]{2,3}-[A-Z]{2,4})\.[cm]?[jt]sx?$/.exec(
      normalizedPath,
    );
  return !localeCatalog || localeCatalog[1] === "en-US";
}

function hasTextLikeName(relativePath) {
  const name = basename(relativePath);
  if (textFileNames.has(name)) return true;
  if (name.startsWith(".env.example")) return true;
  if (name.startsWith(".oxfmt")) return true;
  if (name.startsWith(".prettier")) return true;
  return textFileExtensions.has(extname(name).toLowerCase());
}

function hasTextLikeContents(absPath) {
  // Read only the sample window: reading the whole file (up to the 1MB cap)
  // and slicing it made the filter pass dominate corpus materialization.
  const fd = openSync(absPath, "r");
  try {
    const buffer = Buffer.alloc(textSampleBytes);
    const bytesRead = readSync(fd, buffer, 0, textSampleBytes, 0);
    if (bytesRead === 0) return true;
    const sample = buffer.subarray(0, bytesRead);
    let controlBytes = 0;
    for (const byte of sample) {
      if (byte === 0) return false;
      if (
        byte < 32 &&
        byte !== 9 &&
        byte !== 10 &&
        byte !== 12 &&
        byte !== 13
      ) {
        controlBytes += 1;
      }
    }
    return controlBytes / sample.length < 0.01;
  } finally {
    closeSync(fd);
  }
}

function shouldIncludeSourceFile(relativePath) {
  if (!hasTextLikeName(relativePath)) return false;
  const absPath = join(repoRoot, relativePath);
  if (!existsSync(absPath)) return false;
  try {
    const stat = lstatSync(absPath);
    if (!stat.isFile()) return false;
    if (stat.size > maxSourceFileBytes) return false;
    return hasTextLikeContents(absPath);
  } catch {
    return false;
  }
}

function listTrackedFiles(rootRel) {
  try {
    const output = execFileSync(
      "git",
      ["-C", repoRoot, "ls-files", "-z", "--", rootRel],
      {
        encoding: "buffer",
        stdio: ["ignore", "pipe", "ignore"],
        // Template listings run well past Node's 1MB default buffer; without
        // this the git path always fails with ENOBUFS and silently falls
        // back to walking the whole templates tree.
        maxBuffer: 64 * 1024 * 1024,
      },
    );
    return output
      .toString("utf-8")
      .split("\0")
      .filter(Boolean)
      .map((file) => file.split("\\").join("/"));
  } catch {
    return null;
  }
}

function listFilesystemFiles(absRoot, relRoot) {
  if (!existsSync(absRoot)) return [];
  const files = [];
  for (const entry of readdirSync(absRoot, { withFileTypes: true })) {
    const abs = join(absRoot, entry.name);
    const rel = `${relRoot}/${entry.name}`.split("\\").join("/");
    if (entry.isDirectory()) {
      if (
        excludedDirNames.has(entry.name) ||
        isCorpusOutputDirName(entry.name)
      ) {
        continue;
      }
      files.push(...listFilesystemFiles(abs, rel));
    } else if (entry.isFile()) {
      files.push(rel);
    }
  }
  return files;
}

function sourceFilesFor(rootRel) {
  const tracked = listTrackedFiles(rootRel);
  // Union both listings: in a Labs checkout the public overlay's template
  // files are present on disk but untracked, so the git listing alone would
  // miss them; the filesystem walk alone misses tracked files under pruned
  // directory names. Filtering below drops anything absent on disk.
  const files = tracked
    ? [
        ...new Set([
          ...tracked,
          ...listFilesystemFiles(join(repoRoot, rootRel), rootRel),
        ]),
      ]
    : listFilesystemFiles(join(repoRoot, rootRel), rootRel);
  return files
    .filter(
      (file) =>
        shouldIncludeCorpusSourceFile(rootRel, file) &&
        !shouldSkipRelativePath(file) &&
        shouldIncludeSourceFile(file),
    )
    .sort();
}

function copySourceFiles(rootRel, targetName, baseDir) {
  const files = sourceFilesFor(rootRel);
  const prefix = `${rootRel}/`;
  let copied = 0;
  const madeDirs = new Set();
  for (const file of files) {
    if (!file.startsWith(prefix)) continue;
    const relToRoot = file.slice(prefix.length);
    const sourcePath = join(repoRoot, file);
    let stat;
    try {
      stat = lstatSync(sourcePath);
    } catch {
      continue;
    }
    if (!stat.isFile()) continue;
    const targetPath = join(baseDir, targetName, relToRoot);
    const targetDir = dirname(targetPath);
    if (!madeDirs.has(targetDir)) {
      mkdirSync(targetDir, { recursive: true });
      madeDirs.add(targetDir);
    }
    copyFileSync(sourcePath, targetPath);
    copied += 1;
  }
  return { files: copied };
}

function writeCorpusReadme(stats, baseDir) {
  const lines = [
    "# Agent-Native Source Corpus",
    "",
    "This directory is generated when `@agent-native/core-corpus` is built for npm.",
    "It gives coding agents a version-matched, searchable reference corpus",
    "inside installed apps at `node_modules/@agent-native/core-corpus/corpus`.",
    "",
    "## Contents",
    "",
    "- `templates/` -- source-only copies of first-party Agent-Native templates.",
    "",
    "Core and Toolkit source are not duplicated here: read the compiled sources",
    "and declarations under `node_modules/@agent-native/core/dist`, the docs",
    "under `node_modules/@agent-native/core/docs`, and Toolkit TypeScript under",
    "`node_modules/@agent-native/toolkit/src`.",
    "",
    "Runtime data, local env files, dependency folders, caches, tests, and build",
    "output are intentionally excluded. Use this corpus for reusable patterns",
    "and template best practices; use the app's own files as the source of truth",
    "for app-specific behavior.",
    "",
    "Binary assets and other files that runtime source-search cannot read are",
    "also excluded.",
    "",
    "## Lookup",
    "",
    "```bash",
    "pnpm add @agent-native/core-corpus@<installed-core-version>",
    'pnpm action source-search --query "defineAction useActionQuery"',
    "pnpm action source-search --path templates/plan/AGENTS.md",
    'rg -n "defineAction|useActionQuery" node_modules/@agent-native/core-corpus/corpus',
    "```",
    "",
    "## Generated Counts",
    "",
    `- template files: ${stats.templateFiles}`,
    "",
  ];
  writeFileSync(join(baseDir, "README.md"), lines.join("\n"));
}

const swapMaxAttempts = 5;
const swapRetryDelayMs = 40;

function sleepSync(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

export function looksLikeMaterializedCorpus(dir) {
  return existsSync(join(dir, "README.md"));
}

export function swapCorpusDirIntoPlace(tempDir, targetDir = corpusDir) {
  for (let attempt = 1; attempt <= swapMaxAttempts; attempt += 1) {
    try {
      rmSync(targetDir, { recursive: true, force: true });
    } catch {
      // A concurrent rename may already be repopulating targetDir; let the
      // renameSync below decide the outcome instead of failing here.
    }
    try {
      renameSync(tempDir, targetDir);
      return true;
    } catch (error) {
      const code = error && error.code;
      const concurrentWriter =
        code === "ENOTEMPTY" ||
        code === "EEXIST" ||
        code === "ENOENT" ||
        code === "EPERM";
      if (!concurrentWriter) throw error;
      if (looksLikeMaterializedCorpus(targetDir)) {
        rmSync(tempDir, { recursive: true, force: true });
        return false;
      }
      if (attempt < swapMaxAttempts) {
        sleepSync(swapRetryDelayMs * attempt);
        continue;
      }
      throw error;
    }
  }
  return false;
}

export function parseOutputDirectory(args, cwd = process.cwd()) {
  const outputIndex = args.indexOf("--output");
  if (outputIndex === -1) return corpusDir;
  const output = args[outputIndex + 1];
  if (!output || output.startsWith("--")) {
    throw new Error("Expected a directory after --output.");
  }
  return resolve(cwd, output);
}

const corpusLockWaitMs = 30000;
const corpusLockStaleMs = 30000;

// Vitest workers run the corpus specs in parallel and each worker used to
// materialize its own full copy of the corpus at once, which pushed the
// slower workers past their beforeAll timeout under runner contention.
// Claim an atomic lock directory instead: the winner builds the corpus and
// losers wait for its README, then reuse it.
function claimCorpusLock(outputDir) {
  const lockDir = `${outputDir}.materialize-lock`;
  for (let claimAttempt = 0; claimAttempt < 3; claimAttempt += 1) {
    try {
      mkdirSync(lockDir);
      return { lockDir, ownsLock: true };
    } catch (error) {
      if (!error || error.code !== "EEXIST") {
        return { lockDir, ownsLock: false };
      }
    }
    let waitedMs = 0;
    while (waitedMs < corpusLockWaitMs) {
      if (looksLikeMaterializedCorpus(outputDir)) {
        return { lockDir, ownsLock: false, ready: true };
      }
      let lockStat;
      try {
        lockStat = statSync(lockDir);
      } catch {
        break;
      }
      if (Date.now() - lockStat.mtimeMs > corpusLockStaleMs) {
        try {
          rmSync(lockDir, { recursive: true, force: true });
        } catch {}
        break;
      }
      sleepSync(Math.min(100, corpusLockWaitMs - waitedMs));
      waitedMs += 100;
    }
    if (looksLikeMaterializedCorpus(outputDir)) {
      return { lockDir, ownsLock: false, ready: true };
    }
  }
  return { lockDir, ownsLock: false };
}

export function materializeSourceCorpus(targetDir = corpusDir) {
  const outputDir = resolve(targetDir);
  if (looksLikeMaterializedCorpus(outputDir)) {
    return;
  }

  const { lockDir, ownsLock, ready } = claimCorpusLock(outputDir);
  if (ready) {
    console.log(
      `[agent-native] Materialized source corpus at ${relative(repoRoot, outputDir)} (accepted a concurrent run's equivalent corpus).`,
    );
    return;
  }

  try {
    if (looksLikeMaterializedCorpus(outputDir)) {
      return;
    }
    const tempDir = `${outputDir}.tmp-${process.pid}-${randomBytes(4).toString("hex")}`;
    rmSync(tempDir, { recursive: true, force: true });
    mkdirSync(tempDir, { recursive: true });

    const templateStats = copySourceFiles("templates", "templates", tempDir);

    writeCorpusReadme({ templateFiles: templateStats.files }, tempDir);

    const applied = swapCorpusDirIntoPlace(tempDir, outputDir);

    const size = relative(repoRoot, outputDir);
    const note = applied
      ? ""
      : " (accepted a concurrent run's equivalent corpus)";
    console.log(
      `[agent-native] Materialized source corpus at ${size} (${templateStats.files} template files).${note}`,
    );
  } finally {
    if (ownsLock) {
      try {
        rmSync(lockDir, { recursive: true, force: true });
      } catch {}
    }
  }
}

if (fileURLToPath(import.meta.url) === resolve(process.argv[1] ?? "")) {
  materializeSourceCorpus(parseOutputDirectory(process.argv.slice(2)));
}
