import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const DIRECTIVE =
  /(?:\/\/|\/?\*+)\s*@(?:vitest|jest)-environment\s+happy-dom(?![\w-])/;
const EXTENSIONS = ["ts", "tsx", "mts", "cts", "js", "jsx", "mjs", "cjs"];

function couldNotRun(reason: string): never {
  console.error(`[guard:template-test-environments] could not run: ${reason}`);
  process.exit(2);
}

function owningPackage(root: string, file: string): string | null {
  let dir = path.posix.dirname(file);
  while (dir.startsWith("templates/")) {
    if (existsSync(path.join(root, dir, "package.json"))) return dir;
    dir = path.posix.dirname(dir);
  }
  return null;
}

function readText(root: string, file: string): string {
  try {
    return readFileSync(path.join(root, file), "utf8");
  } catch (error) {
    couldNotRun(`cannot read ${file}: ${String(error)}`);
  }
}

function declaresHappyDom(root: string, pkgDir: string): boolean {
  const manifest = `${pkgDir}/package.json`;
  let pkg: {
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
  };
  try {
    pkg = JSON.parse(readText(root, manifest));
  } catch (error) {
    couldNotRun(`cannot parse ${manifest}: ${String(error)}`);
  }
  return !!{ ...pkg.dependencies, ...pkg.devDependencies }["happy-dom"];
}

function main(): void {
  const root = path.resolve(import.meta.dirname, "..");
  let files: string[];
  try {
    files = execFileSync(
      "git",
      ["ls-files", "-z", ...EXTENSIONS.map((ext) => `templates/*.${ext}`)],
      { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
    )
      .split("\0")
      .filter(Boolean);
  } catch (error) {
    couldNotRun(`git ls-files failed: ${String(error)}`);
  }
  if (files.length === 0) couldNotRun("git ls-files listed no template files");

  const missing = new Map<string, string>();
  const declares = new Map<string, boolean>();
  for (const file of files) {
    const pkgDir = owningPackage(root, file);
    const key = pkgDir ?? file;
    if (missing.has(key)) continue;
    if (pkgDir !== null && !declares.has(pkgDir)) {
      declares.set(pkgDir, declaresHappyDom(root, pkgDir));
    }
    if (pkgDir !== null && declares.get(pkgDir)) continue;
    if (DIRECTIVE.test(readText(root, file))) {
      missing.set(
        key,
        pkgDir === null
          ? `- ${file} (no package.json above it)`
          : `- ${pkgDir}/package.json`,
      );
    }
  }

  if (missing.size > 0) {
    console.error(
      `[guard:template-test-environments] ${missing.size} package(s) have happy-dom tests but do not declare happy-dom:\n${[
        ...missing.values(),
      ].join("\n")}`,
    );
    process.exitCode = 1;
    return;
  }
  console.log(
    `[guard:template-test-environments] clean (${files.length} files, ${declares.size} packages)`,
  );
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) main();
