import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import {
  resolveContentFolderPath,
  withoutTemporaryGrantAliases,
  withoutTemporaryGrantsAt,
} from "./grant-store";

const repository = path.join(os.tmpdir(), "agent-native");
const worktree = path.join(os.tmpdir(), "agent-native-worktrees", "fix-sync");
const notes = path.join(os.tmpdir(), "notes");

const main = {
  id: "folder-main",
  path: repository,
  kind: "persistent" as const,
  updatedAt: "2026-12-01T10:00:00.000Z",
};
const otherFolder = {
  id: "folder-notes",
  path: notes,
  kind: "persistent" as const,
  updatedAt: "2026-12-02T09:00:00.000Z",
};
const copy = {
  id: "folder-copy",
  path: worktree,
  kind: "temporary" as const,
  createdAt: "2026-12-02T10:00:00.000Z",
};
const alias = {
  id: "folder-alias",
  path: worktree,
  kind: "persistent" as const,
  updatedAt: "2026-12-02T11:00:00.000Z",
};

const directories: string[] = [];

afterEach(() => {
  for (const directory of directories.splice(0)) {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

function scratch() {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "content-folder-"));
  directories.push(directory);
  return directory;
}

describe("withoutTemporaryGrantAliases", () => {
  it("drops a persistent grant an earlier release minted at a working copy's path", () => {
    const result = withoutTemporaryGrantAliases(
      { [main.id]: main, [copy.id]: copy, [alias.id]: alias },
      main.id,
    );

    expect(Object.keys(result.grants).sort()).toEqual([copy.id, main.id]);
    expect(result.removed).toEqual([alias.id]);
    expect(result.activeGrantId).toBe(main.id);
  });

  it("makes the most recently used other persistent folder active when the alias was", () => {
    const result = withoutTemporaryGrantAliases(
      {
        [main.id]: main,
        [otherFolder.id]: otherFolder,
        [copy.id]: copy,
        [alias.id]: alias,
      },
      alias.id,
    );

    expect(result.removed).toEqual([alias.id]);
    expect(result.activeGrantId).toBe(otherFolder.id);
  });

  it("leaves no folder active when the alias was the only persistent one", () => {
    const result = withoutTemporaryGrantAliases(
      { [copy.id]: copy, [alias.id]: alias },
      alias.id,
    );

    expect(result.grants).toEqual({ [copy.id]: copy });
    expect(result.activeGrantId).toBeUndefined();
  });

  it("keeps every grant when no persistent grant shares a working copy's path", () => {
    const grants = { [main.id]: main, [copy.id]: copy };
    const result = withoutTemporaryGrantAliases(grants, main.id);

    expect(result).toEqual({ grants, activeGrantId: main.id, removed: [] });
  });
});

describe("withoutTemporaryGrantsAt", () => {
  it("removes the working copy whose folder the person chose, so it can become persistent", () => {
    const result = withoutTemporaryGrantsAt(
      { [main.id]: main, [copy.id]: copy },
      `${worktree}${path.sep}`,
    );

    expect(result).toEqual({ grants: { [main.id]: main }, removed: [copy.id] });
  });

  it("leaves grants at other paths alone", () => {
    const grants = { [main.id]: main, [copy.id]: copy };

    expect(withoutTemporaryGrantsAt(grants, repository)).toEqual({
      grants,
      removed: [],
    });
  });
});

describe("resolveContentFolderPath", () => {
  it("accepts an existing directory", () => {
    const folder = scratch();

    expect(resolveContentFolderPath(folder)).toBe(path.resolve(folder));
  });

  it("refuses a path that became a regular file instead of falling back to its parent", () => {
    const parent = scratch();
    const removedWorktree = path.join(parent, "worktree");
    fs.writeFileSync(removedWorktree, "gitdir: elsewhere\n");

    expect(resolveContentFolderPath(removedWorktree)).toBeNull();
  });

  it("refuses a symlinked folder, a missing folder, the filesystem root and no path", () => {
    const parent = scratch();
    const target = path.join(parent, "target");
    fs.mkdirSync(target);
    const link = path.join(parent, "link");
    fs.symlinkSync(target, link, "dir");

    expect(resolveContentFolderPath(link)).toBeNull();
    expect(resolveContentFolderPath(path.join(parent, "missing"))).toBeNull();
    expect(resolveContentFolderPath(path.parse(parent).root)).toBeNull();
    expect(resolveContentFolderPath(null)).toBeNull();
  });
});
