import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, extname, join, relative, resolve } from "node:path";

export const FIGCRAFT_BASE_COMMIT = "7caa0f2a188a0ce83e7d50562dfff50d81705d20";
export const FIGCRAFT_COMMIT_URL = `https://github.com/storytold/figcraft/commit/${FIGCRAFT_BASE_COMMIT}`;
export const EXPLODE_PATCH_URL =
  "https://github.com/BuilderIO/agent-native/blob/main/mods/figcraft/figcraft-explode-layers/changes.patch";

const REQUIRED_ROOT_FILES = [
  "LICENSE-MIT",
  "LICENSE-APACHE",
  "NOTICE",
  "ATTRIBUTION.md",
];

const PERMISSIVE_SPDX = new Set([
  "0BSD",
  "Apache-2.0",
  "Apache-2.0 WITH LLVM-exception",
  "BlueOak-1.0.0",
  "BSD-2-Clause",
  "BSD-2-Clause-Patent",
  "BSD-3-Clause",
  "BSD-3-Clause-Clear",
  "BSL-1.0",
  "CC0-1.0",
  "CDLA-Permissive-2.0",
  "ISC",
  "MIT",
  "MIT-0",
  "OFL-1.1",
  "Unicode-3.0",
  "Unicode-DFS-2016",
  "Unlicense",
  "Zlib",
]);

const SKIP_DIRS = new Set([
  ".git",
  "target",
  "tests",
  "benches",
  "examples",
  "fuzz",
  "testdata",
]);

const CODE_OR_BINARY_EXTS = new Set([
  ".rs",
  ".toml",
  ".lock",
  ".json",
  ".c",
  ".h",
  ".cc",
  ".cpp",
  ".hpp",
  ".m",
  ".mm",
  ".swift",
  ".py",
  ".sh",
  ".bash",
  ".zsh",
  ".yml",
  ".yaml",
  ".js",
  ".mjs",
  ".cjs",
  ".ts",
  ".tsx",
  ".jsx",
  ".css",
  ".html",
  ".xml",
  ".svg",
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".gif",
  ".ico",
  ".ttf",
  ".otf",
  ".ttc",
  ".woff",
  ".woff2",
  ".wasm",
  ".gz",
  ".zip",
  ".tar",
  ".xz",
  ".zst",
  ".pdf",
  ".a",
  ".o",
  ".so",
  ".dylib",
]);

const NOTICE_NAME_RE = /(licen[cs]e|copying|copyright|notice|ofl|ufl)/i;
const NOTICE_DIR_RE = /^(licen[cs]es?|fonts)$/i;

function tokenizeSpdx(expr) {
  const normalized = expr.replace(/\//g, " OR ");
  const tokens = [];
  let i = 0;
  while (i < normalized.length) {
    const ch = normalized[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === "(" || ch === ")") {
      tokens.push(ch);
      i++;
      continue;
    }
    let j = i;
    while (j < normalized.length && !/[\s()]/.test(normalized[j])) j++;
    tokens.push(normalized.slice(i, j));
    i = j;
  }
  // Merge `X WITH Y` into one license atom.
  const merged = [];
  for (let k = 0; k < tokens.length; k++) {
    if (
      k + 2 < tokens.length &&
      tokens[k + 1] === "WITH" &&
      tokens[k] !== "(" &&
      tokens[k] !== ")"
    ) {
      merged.push(`${tokens[k]} WITH ${tokens[k + 2]}`);
      k += 2;
    } else {
      merged.push(tokens[k]);
    }
  }
  return merged;
}

export function isPermissiveSpdx(expr) {
  if (!expr || !expr.trim()) return false;
  const tokens = tokenizeSpdx(expr.trim());
  let pos = 0;

  function parseOr() {
    let val = parseAnd();
    while (pos < tokens.length && tokens[pos] === "OR") {
      pos++;
      const rhs = parseAnd();
      val = val || rhs;
    }
    return val;
  }

  function parseAnd() {
    let val = parseAtom();
    while (pos < tokens.length && tokens[pos] === "AND") {
      pos++;
      const rhs = parseAtom();
      val = val && rhs;
    }
    return val;
  }

  function parseAtom() {
    if (pos >= tokens.length) return false;
    if (tokens[pos] === "(") {
      pos++;
      const val = parseOr();
      if (tokens[pos] === ")") pos++;
      return val;
    }
    const id = tokens[pos++];
    return PERMISSIVE_SPDX.has(id);
  }

  const ok = parseOr();
  return ok && pos === tokens.length;
}

function collectNoticeFiles(dir, rootDir, out, inNoticeDir = false) {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  entries.sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue;
      collectNoticeFiles(
        full,
        rootDir,
        out,
        inNoticeDir || NOTICE_DIR_RE.test(entry.name),
      );
    } else if (entry.isFile()) {
      const ext = extname(entry.name).toLowerCase();
      if (CODE_OR_BINARY_EXTS.has(ext)) continue;
      if (!inNoticeDir && !NOTICE_NAME_RE.test(entry.name)) continue;
      const st = statSync(full);
      if (st.size === 0 || st.size > 512 * 1024) continue;
      const buf = readFileSync(full);
      if (buf.includes(0)) continue;
      out.set(full, relative(rootDir, full));
    }
  }
}

function gitCheckoutRoot(crateDir) {
  const marker = "/git/checkouts/";
  const idx = crateDir.indexOf(marker);
  if (idx < 0) return null;
  const rest = crateDir.slice(idx + marker.length).split("/");
  if (rest.length < 2) return null;
  const root = crateDir.slice(0, idx + marker.length) + rest[0] + "/" + rest[1];
  return root !== crateDir && existsSync(root) ? root : null;
}

function sourceLinkFor(pkg) {
  if (typeof pkg.source === "string" && pkg.source.startsWith("git+")) {
    const gitUrl = pkg.source.slice(4);
    if (pkg.repository && !gitUrl.startsWith(pkg.repository)) {
      return `${gitUrl} (upstream: ${pkg.repository})`;
    }
    return gitUrl;
  }
  if (pkg.repository) return pkg.repository;
  if (pkg.homepage) return pkg.homepage;
  if (typeof pkg.source === "string" && pkg.source.startsWith("registry+")) {
    return `https://crates.io/crates/${pkg.name}/${pkg.version}`;
  }
  return pkg.source || "(unknown source)";
}

function findCrateNoticeFiles(pkg) {
  const crateDir = dirname(pkg.manifest_path);
  const found = new Map();

  if (pkg.license_file) {
    const explicit = resolve(crateDir, pkg.license_file);
    if (existsSync(explicit) && statSync(explicit).isFile()) {
      found.set(explicit, relative(crateDir, explicit));
    }
  }

  collectNoticeFiles(crateDir, crateDir, found);

  // Git workspace crates (e.g. storytold/egui/crates/epaint_default_fonts) often place
  // shared LICENSE-MIT / LICENSE-APACHE / NOTICE files at the git checkout root.
  const gitRoot = gitCheckoutRoot(crateDir);
  if (gitRoot) {
    for (const entry of readdirSync(gitRoot, { withFileTypes: true })) {
      if (!entry.isFile()) continue;
      const ext = extname(entry.name).toLowerCase();
      if (CODE_OR_BINARY_EXTS.has(ext)) continue;
      if (!NOTICE_NAME_RE.test(entry.name)) continue;
      const full = join(gitRoot, entry.name);
      if (found.has(full)) continue;
      const st = statSync(full);
      if (st.size === 0 || st.size > 512 * 1024) continue;
      const buf = readFileSync(full);
      if (buf.includes(0)) continue;
      found.set(full, `(workspace root) ${entry.name}`);
    }
  }

  return [...found.entries()]
    .sort((a, b) => a[1].localeCompare(b[1]))
    .map(([path, label]) => ({
      path,
      label,
      text: readFileSync(path, "utf8").replace(/\r\n/g, "\n").trimEnd(),
    }));
}

function collectLinkedNormalCrates(metadata, rootPackageName = "figcraft") {
  const pkgById = new Map(metadata.packages.map((p) => [p.id, p]));
  const workspaceSet = new Set(metadata.workspace_members);
  const rootPkg = metadata.packages.find(
    (p) => p.name === rootPackageName && workspaceSet.has(p.id),
  );
  assert(
    rootPkg,
    `Could not find workspace package "${rootPackageName}" in cargo metadata`,
  );

  const nodeById = new Map(metadata.resolve.nodes.map((n) => [n.id, n]));
  const visited = new Set([rootPkg.id]);
  const queue = [rootPkg.id];

  while (queue.length > 0) {
    const curId = queue.shift();
    const node = nodeById.get(curId);
    if (!node) continue;
    for (const dep of node.deps || []) {
      const hasNormal = (dep.dep_kinds || []).some((k) => k.kind === null);
      if (!hasNormal) continue;
      if (!visited.has(dep.pkg)) {
        visited.add(dep.pkg);
        queue.push(dep.pkg);
      }
    }
  }

  const thirdParty = [];
  for (const id of visited) {
    if (workspaceSet.has(id)) continue;
    const pkg = pkgById.get(id);
    if (pkg) thirdParty.push(pkg);
  }
  thirdParty.sort(
    (a, b) =>
      a.name.localeCompare(b.name) ||
      a.version.localeCompare(b.version) ||
      a.id.localeCompare(b.id),
  );
  return thirdParty;
}

export function generateNotices({
  cwd,
  outDir,
  platform = "aarch64-apple-darwin",
  rootPackage = "figcraft",
  baseCommit = FIGCRAFT_BASE_COMMIT,
  patchUrl = EXPLODE_PATCH_URL,
  patchSha = "",
  summaryPath = "",
}) {
  mkdirSync(outDir, { recursive: true });

  // 1. Copy FigCraft root license and attribution files from the exact built checkout.
  for (const file of REQUIRED_ROOT_FILES) {
    const src = join(cwd, file);
    assert(existsSync(src), `Missing required FigCraft license file: ${src}`);
    copyFileSync(src, join(outDir, file));
  }

  // 2. Write the modified-build notice beside the app and root licenses.
  const commitUrl = `https://github.com/storytold/figcraft/commit/${baseCommit}`;
  const modLines = [
    `This is a modified FigCraft build with the Explode layers mod, based on FigCraft by the ArtCraft team and not made or endorsed by the ArtCraft team.`,
    `FigCraft source commit: ${commitUrl}`,
    `Explode layers patch: ${patchUrl}${patchSha ? ` (SHA-256: ${patchSha})` : ""}`,
    `FigCraft license texts and third-party notices are included beside this file: LICENSE-MIT, LICENSE-APACHE, NOTICE, ATTRIBUTION.md, and THIRD-PARTY-NOTICES.txt.`,
  ];
  writeFileSync(join(outDir, "MODIFIED-BUILD.txt"), modLines.join("\n") + "\n");

  // 3. Query cargo metadata for normal dependencies linked into the macOS app.
  const raw = execFileSync(
    "cargo",
    [
      "metadata",
      "--format-version",
      "1",
      "--filter-platform",
      platform,
      "--locked",
    ],
    { cwd, encoding: "utf8", maxBuffer: 128 * 1024 * 1024 },
  );
  const metadata = JSON.parse(raw);
  const crates = collectLinkedNormalCrates(metadata, rootPackage);
  assert(
    crates.length > 0,
    "No linked third-party crates found in cargo metadata",
  );

  const missingBoth = [];
  const licenseWithoutText = [];
  const nonPermissive = [];
  const copyleftOptional = [];
  const crateRecords = [];

  for (const pkg of crates) {
    const license = (pkg.license || "").trim();
    const sourceLink = sourceLinkFor(pkg);
    const files = findCrateNoticeFiles(pkg);
    const hasLicenseField = license.length > 0;
    const hasNoticeFiles = files.length > 0;

    if (!hasLicenseField && !hasNoticeFiles) {
      missingBoth.push({
        name: pkg.name,
        version: pkg.version,
        source: sourceLink,
      });
    } else if (hasLicenseField && !hasNoticeFiles) {
      licenseWithoutText.push({
        name: pkg.name,
        version: pkg.version,
        license,
        source: sourceLink,
      });
    }

    const permissive = hasLicenseField ? isPermissiveSpdx(license) : false;
    if (!permissive) {
      nonPermissive.push({
        name: pkg.name,
        version: pkg.version,
        license: license || "(none; see license file)",
        source: sourceLink,
        files: files.map((f) => f.label),
      });
    } else if (/\b(MPL|LGPL|GPL|AGPL|EPL|EUPL|CC-BY)\b/i.test(license)) {
      copyleftOptional.push({
        name: pkg.name,
        version: pkg.version,
        license,
        source: sourceLink,
      });
    }

    crateRecords.push({
      name: pkg.name,
      version: pkg.version,
      license: license || "(see included license file)",
      repository: pkg.repository || "",
      sourceLink,
      isGit: typeof pkg.source === "string" && pkg.source.startsWith("git+"),
      files,
    });
  }

  // 4. Write THIRD-PARTY-NOTICES.txt before asserting so failures still leave inspectable output.
  const lines = [];
  lines.push("THIRD-PARTY NOTICES");
  lines.push("===================");
  lines.push("");
  lines.push(modLines[0]);
  lines.push(modLines[1]);
  lines.push(modLines[2]);
  lines.push("");
  lines.push(
    `Generated from cargo metadata (--filter-platform ${platform}, normal dependencies of ${rootPackage}; dev and build-only dependencies excluded).`,
  );
  lines.push(`Total linked third-party crates: ${crateRecords.length}`);
  lines.push("");

  if (nonPermissive.length > 0) {
    lines.push("CRATES NOT UNDER A STRICTLY PERMISSIVE SPDX LICENSE");
    lines.push("---------------------------------------------------");
    for (const c of nonPermissive) {
      lines.push(
        `- ${c.name} ${c.version} | ${c.license} | Source: ${c.source}`,
      );
    }
    lines.push("");
  }

  if (licenseWithoutText.length > 0) {
    lines.push("CRATES WITH A LICENSE FIELD BUT NO BUNDLED LICENSE TEXT FILE");
    lines.push("------------------------------------------------------------");
    for (const c of licenseWithoutText) {
      lines.push(
        `- ${c.name} ${c.version} | ${c.license} | Source: ${c.source}`,
      );
    }
    lines.push("");
  }

  for (const c of crateRecords) {
    lines.push("=".repeat(78));
    lines.push(`Crate: ${c.name} ${c.version}`);
    lines.push(`License: ${c.license}`);
    lines.push(`Repository / Source: ${c.sourceLink}`);
    if (c.files.length === 0) {
      lines.push(
        "Notice files: (none found in crate package; governed by Cargo.toml license field above)",
      );
    } else {
      for (const f of c.files) {
        lines.push("");
        lines.push(`--- ${f.label} ---`);
        lines.push(f.text);
      }
    }
    lines.push("");
  }

  const noticesPath = join(outDir, "THIRD-PARTY-NOTICES.txt");
  writeFileSync(noticesPath, lines.join("\n"));

  const epaintDefaultFonts = crateRecords.find(
    (c) => c.name === "epaint_default_fonts",
  );
  const summary = {
    platform,
    rootPackage,
    totalCrates: crateRecords.length,
    gitCrates: crateRecords
      .filter((c) => c.isGit)
      .map((c) => ({
        name: c.name,
        version: c.version,
        license: c.license,
        source: c.sourceLink,
        files: c.files.map((f) => f.label),
      })),
    epaintDefaultFontsFiles: epaintDefaultFonts
      ? epaintDefaultFonts.files.map((f) => f.label)
      : [],
    missingBoth,
    licenseWithoutText,
    nonPermissive,
    copyleftOptional,
    noticesBytes: statSync(noticesPath).size,
  };

  if (summaryPath) {
    writeFileSync(summaryPath, JSON.stringify(summary, null, 2) + "\n");
  }

  console.log(
    "Third-party notices summary:",
    JSON.stringify(
      {
        totalCrates: summary.totalCrates,
        gitCrates: summary.gitCrates.length,
        epaintDefaultFontsFiles: summary.epaintDefaultFontsFiles,
        missingBothCount: missingBoth.length,
        licenseWithoutTextCount: licenseWithoutText.length,
        nonPermissiveCount: nonPermissive.length,
        copyleftOptionalCount: copyleftOptional.length,
        noticesBytes: summary.noticesBytes,
      },
      null,
      2,
    ),
  );

  assert.equal(
    missingBoth.length,
    0,
    `Crates missing both license field and license file: ${JSON.stringify(missingBoth)}`,
  );

  return summary;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const flag = (name, fallback = "") => {
    const i = args.indexOf(`--${name}`);
    return i >= 0 && i + 1 < args.length ? args[i + 1] : fallback;
  };
  const cwd = flag("cwd", process.cwd());
  const outDir = flag("out");
  assert(outDir, "Usage: node notices.mjs --cwd <figcraft> --out <dir>");
  generateNotices({
    cwd,
    outDir,
    platform: flag("platform", "aarch64-apple-darwin"),
    rootPackage: flag("root-package", "figcraft"),
    baseCommit: flag("base-commit", FIGCRAFT_BASE_COMMIT),
    patchUrl: flag("patch-url", EXPLODE_PATCH_URL),
    patchSha: flag("patch-sha", ""),
    summaryPath: flag("summary", ""),
  });
}
