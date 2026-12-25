import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

import type { Plugin } from "vite";

/**
 * Records the published commit in `/mods/index.json`. The mod CLI reads each
 * package from that commit, so a cached index keeps working after main changes.
 * Also records the commit's time in seconds, so a client that keeps its last
 * index can tell an older copy from a newer one.
 */
export function modsIndexRevisionPlugin(): Plugin {
  let root: string;

  return {
    name: "agent-native-docs-mods-index-revision",
    apply: "build",
    configResolved(config) {
      root = config.root;
    },
    closeBundle() {
      stampModsIndex(root, path.resolve(root, "build/client/mods/index.json"));
    },
  };
}

export function stampModsIndex(root: string, output: string): void {
  // The server environment can close first, before public files are copied.
  if (!fs.existsSync(output)) return;
  const git = (...args: string[]) =>
    execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
  // Local edits have no commit to read packages from. The CLI then uses main.
  if (git("status", "--porcelain", "--", "../../mods", "public/mods")) {
    console.warn("[mods] Uncommitted mods. The index has no revision.");
    return;
  }
  const index = JSON.parse(fs.readFileSync(output, "utf8"));
  // A commit count would be wrong here, because the website builds from a
  // shallow clone.
  const [revision, time] = git("show", "-s", "--format=%H %ct", "HEAD").split(
    " ",
  );
  if (index.revision === revision) return;
  fs.writeFileSync(
    output,
    JSON.stringify({ ...index, revision, committedAt: Number(time) }, null, 2) +
      "\n",
  );
}
