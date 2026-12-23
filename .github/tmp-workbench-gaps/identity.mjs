// Proves that a folder holds VS Code's pinned source with exactly the published patch, or without it.
// Every step has its own fixed code. Nothing that Git prints is passed on.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";

/**
 * Git without the machine's own settings. GitHub's Macs have Git LFS switched on there, which replaces two test
 * databases of VS Code at checkout. The build and the check must both see the files as VS Code stores them.
 */
export const plainGit = {
  GIT_CONFIG_NOSYSTEM: "1",
  GIT_CONFIG_GLOBAL: "/dev/null",
};
export class IdentityError extends Error {
  constructor(code, fields = {}) {
    super(code);
    this.code = code;
    this.fields = fields;
  }
}

export function verifySource({ src, commit, patch, sha, index, product }) {
  const git = (code, args, allowed = [0]) => {
    const r = spawnSync("/usr/bin/git", args, {
      cwd: src,
      encoding: "utf8",
      maxBuffer: 1024 ** 3,
      stdio: ["ignore", "pipe", "ignore"],
      env: { PATH: "/usr/bin:/bin", ...plainGit, GIT_INDEX_FILE: index },
    });
    if (!allowed.includes(r.status))
      throw new IdentityError(code + "_GIT_ERROR", { status: r.status ?? -1 });
    return { status: r.status, text: r.stdout.trim() };
  };
  const need = (ok, code, fields) => {
    if (!ok) throw new IdentityError(code, fields);
  };
  const count = (text) => text.split("\n").filter(Boolean).length;
  const files = ["--", ".", ":(exclude,top)product.json"];

  need(git("HEAD", ["rev-parse", "HEAD"]).text === commit, "HEAD_DIFFERS");
  rmSync(index, { force: true });
  git("READ_TREE", ["read-tree", commit]);
  if (patch) {
    const digest = createHash("sha256").update(readFileSync(patch));
    need(digest.digest("hex") === sha, "PATCH_DIFFERS");
    git("APPLY", ["apply", "--cached", patch]);
  }
  // Exit 1 means that files differ. Anything else but 0 is an error of Git itself.
  if (git("DIFF", ["diff", "--quiet", ...files], [0, 1]).status === 1)
    throw new IdentityError("SOURCE_DIFFERS", {
      files: count(git("DIFF_NAMES", ["diff", "--name-only", ...files]).text),
    });
  const extra = git("OTHERS", ["ls-files", "-o", "--exclude-standard"]).text;
  need(!extra, "EXTRA_FILES", { files: count(extra) });
  const original = JSON.parse(
    git("PRODUCT", ["show", commit + ":product.json"]).text,
  );
  need(
    isDeepStrictEqual(
      JSON.parse(readFileSync(join(src, "product.json"), "utf8")),
      { ...original, ...product },
    ),
    "PRODUCT_DIFFERS",
  );
}
