import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const DIRECTIVE = /(?:\/\/|\/?\*+)\s*@vitest-environment\s+happy-dom\b/;

// Only happy-dom is guarded. clips, content, design and slides also have
// `@vitest-environment jsdom` tests and declare no jsdom; that is a known
// follow-up (the lockfile's jsdom entries are peer-suffixed, so not hand-edited).
function main(): void {
  const root = path.resolve(import.meta.dirname, "..");
  const files = execFileSync(
    "git",
    ["ls-files", "templates/*.ts", "templates/*.tsx"],
    { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
  )
    .split("\n")
    .filter(Boolean);
  const missing = new Set<string>();
  const declares = new Map<string, boolean>();
  for (const file of files) {
    const template = file.split("/")[1];
    if (missing.has(template)) continue;
    if (!declares.has(template)) {
      const pkgPath = path.join(root, "templates", template, "package.json");
      const pkg = existsSync(pkgPath)
        ? JSON.parse(readFileSync(pkgPath, "utf8"))
        : null;
      declares.set(
        template,
        !pkg || !!{ ...pkg.dependencies, ...pkg.devDependencies }["happy-dom"],
      );
    }
    if (declares.get(template)) continue;
    if (DIRECTIVE.test(readFileSync(path.join(root, file), "utf8"))) {
      missing.add(template);
    }
  }

  if (missing.size > 0) {
    console.error(
      `[guard:template-test-environments] ${missing.size} template(s) have @vitest-environment happy-dom tests but do not declare happy-dom:\n${[
        ...missing,
      ]
        .map((t) => `- templates/${t}/package.json`)
        .join("\n")}`,
    );
    process.exitCode = 1;
    return;
  }
  console.log("[guard:template-test-environments] clean");
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) main();
