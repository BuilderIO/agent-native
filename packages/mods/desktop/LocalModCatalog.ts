// @effect-diagnostics nodeBuiltinImport:off -- Local catalogs use Git plumbing and a disposable index in the desktop main process.
import * as NodeChildProcess from "node:child_process";
import * as NodeFSP from "node:fs/promises";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";

import { directory } from "./ModDirectory.ts";

// Only an operator-selected, dedicated bare repository. No URLs, user Git configuration,
// network transports or checkouts. Only the separate review command promotes a proposal.
export function localModCatalog(root: string) {
  async function git(args: string[], input?: string, index?: string) {
    const cwd = await directory(root);
    return new Promise<Buffer>((resolve, reject) => {
      const child = NodeChildProcess.execFile(
        "/usr/bin/git",
        [
          "--git-dir=.",
          "--no-replace-objects",
          "-c",
          "core.hooksPath=/dev/null",
          ...args,
        ],
        {
          cwd,
          encoding: "buffer",
          maxBuffer: 6 * 1024 * 1024,
          timeout: 15_000,
          env: {
            PATH: "/usr/bin:/bin",
            GIT_CONFIG_NOSYSTEM: "1",
            GIT_CONFIG_GLOBAL: "/dev/null",
            GIT_ALLOW_PROTOCOL: "",
            GIT_TERMINAL_PROMPT: "0",
            GIT_AUTHOR_NAME: "Mod Store",
            GIT_AUTHOR_EMAIL: "mods@localhost",
            GIT_COMMITTER_NAME: "Mod Store",
            GIT_COMMITTER_EMAIL: "mods@localhost",
            ...(index && { GIT_INDEX_FILE: index }),
          },
        },
        (error, stdout) => {
          if (error) reject(new Error("Local mod catalog operation failed."));
          else resolve(stdout);
        },
      );
      child.stdin?.on("error", () =>
        reject(new Error("Could not write the mod.")),
      );
      child.stdin?.end(input);
    });
  }

  async function verify() {
    if (
      (await git(["rev-parse", "--is-bare-repository"])).toString().trim() !==
        "true" ||
      (await git(["config", "--local", "--bool", "agentnative.modCatalog"]))
        .toString()
        .trim() !== "true"
    )
      throw new Error("Expected a dedicated bare mod catalog.");
  }

  async function prepare(path: string, content: string) {
    const main = (
      await git(["rev-parse", "--verify", "refs/heads/main^{commit}"])
    )
      .toString()
      .trim();
    if ((await git(["ls-tree", main, "--", path])).length)
      throw new Error("This mod is already in the team catalog.");
    await using temp = await NodeFSP.mkdtempDisposable(
      NodePath.join(NodeOS.tmpdir(), "mod-index-"),
    );
    const index = NodePath.join(temp.path, "index");
    const blob = (await git(["hash-object", "-w", "--stdin"], content))
      .toString()
      .trim();
    await git(["read-tree", main], undefined, index);
    await git(
      ["update-index", "--add", "--cacheinfo", "100644", blob, path],
      undefined,
      index,
    );
    const tree = (await git(["write-tree"], undefined, index))
      .toString()
      .trim();
    const commit = (
      await git([
        "commit-tree",
        tree,
        "-p",
        main,
        "-m",
        "Submit T3 mod for review",
      ])
    )
      .toString()
      .trim();
    return { main, commit };
  }

  async function submit(branch: string, path: string, content: string) {
    await verify();
    const { commit } = await prepare(path, content);
    const ref = "refs/heads/" + branch;
    // Empty old value means create only, including on a racing retry.
    await git(["update-ref", ref, commit, ""]);
    return ref;
  }

  async function files() {
    const output = await git([
      "ls-tree",
      "-rlz",
      "refs/heads/main",
      "--",
      "reviewed/t3/",
    ]);
    return output
      .toString()
      .split("\0")
      .flatMap((line) => {
        const match = /^100644 blob ([0-9a-f]{40}) +(\d+)\t(.+)$/.exec(line);
        return match
          ? [
              {
                type: "blob",
                mode: "100644",
                sha: match[1],
                size: Number(match[2]),
                path: match[3],
              },
            ]
          : [];
      });
  }

  return {
    verify,
    submit,
    files,
    prepare,
    git,
    blob: (id: string) => git(["cat-file", "blob", id]),
  };
}
