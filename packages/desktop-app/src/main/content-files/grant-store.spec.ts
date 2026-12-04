import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

import {
  contentFolderState,
  resolveContentFolderPath,
  sameContentFolderPath,
  settleContentFilesGrants,
  withoutTemporaryGrantAliases,
  withoutTemporaryGrantsAt,
  type ContentFolderState,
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
  vi.restoreAllMocks();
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

  it("removes a working copy whose path differs only in case on Windows", () => {
    const result = withoutTemporaryGrantsAt(
      { [main.id]: main, [copy.id]: { ...copy, path: "C:\\Work\\Copy" } },
      "c:\\work\\copy",
      "win32",
    );

    expect(result.removed).toEqual([copy.id]);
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

function lstatFails(code: string) {
  vi.spyOn(fs, "lstatSync").mockImplementation(() => {
    throw Object.assign(new Error(code), { code });
  });
}

describe("contentFolderState", () => {
  it("calls an existing directory usable", () => {
    expect(contentFolderState(scratch())).toBe("usable");
  });

  it("calls a missing folder, a file, a symlink, the root and no path gone", () => {
    const parent = scratch();
    const file = path.join(parent, "worktree");
    fs.writeFileSync(file, "gitdir: elsewhere\n");
    const target = path.join(parent, "target");
    fs.mkdirSync(target);
    const link = path.join(parent, "link");
    fs.symlinkSync(target, link, "dir");

    expect(contentFolderState(path.join(parent, "missing"))).toBe("gone");
    expect(contentFolderState(path.join(file, "child"))).toBe("gone");
    expect(contentFolderState(file)).toBe("gone");
    expect(contentFolderState(link)).toBe("gone");
    expect(contentFolderState(path.parse(parent).root)).toBe("gone");
    expect(contentFolderState(null)).toBe("gone");
  });

  it("calls a folder it can't read right now unavailable, not gone", () => {
    const folder = scratch();
    lstatFails("EACCES");

    expect(contentFolderState(folder)).toBe("unavailable");
    expect(resolveContentFolderPath(folder)).toBeNull();
  });

  it.each([
    ["ENOENT", "gone"],
    ["ENOTDIR", "gone"],
    ["EPERM", "unavailable"],
    ["EBUSY", "unavailable"],
    ["EIO", "unavailable"],
  ] as const)("calls a folder whose lstat fails with %s %s", (code, state) => {
    const folder = scratch();
    lstatFails(code);

    expect(contentFolderState(folder)).toBe(state);
  });
});

describe("sameContentFolderPath", () => {
  it("ignores case and a trailing separator on Windows", () => {
    expect(
      sameContentFolderPath("C:\\Repos\\Notes", "c:/repos/notes/", "win32"),
    ).toBe(true);
    expect(
      sameContentFolderPath("C:\\Repos\\Notes", "C:\\Repos\\Other", "win32"),
    ).toBe(false);
  });

  it("ignores case on macOS", () => {
    expect(
      sameContentFolderPath("/Users/a/Notes", "/users/a/notes/", "darwin"),
    ).toBe(true);
  });

  it("compares exactly on Linux", () => {
    expect(
      sameContentFolderPath("/home/a/Notes", "/home/a/notes", "linux"),
    ).toBe(false);
    expect(
      sameContentFolderPath("/home/a/Notes", "/home/a/Notes/", "linux"),
    ).toBe(true);
  });
});

describe("settleContentFilesGrants", () => {
  const states =
    (byPath: Record<string, ContentFolderState>) => (folder: string) =>
      byPath[folder] ?? "usable";

  it("removes the alias of a working copy whose folder is gone, then the copy, and picks another active folder", () => {
    const result = settleContentFilesGrants(
      {
        [main.id]: main,
        [otherFolder.id]: otherFolder,
        [copy.id]: copy,
        [alias.id]: alias,
      },
      alias.id,
      states({ [worktree]: "gone" }),
    );

    expect(result.removedAliases).toEqual([alias.id]);
    expect(result.removedTemporary).toEqual([copy.id]);
    expect(Object.keys(result.grants).sort()).toEqual([
      main.id,
      otherFolder.id,
    ]);
    expect(result.activeGrantId).toBe(otherFolder.id);
  });

  it("keeps the stored active folder when it survives", () => {
    const result = settleContentFilesGrants(
      { [main.id]: main, [copy.id]: copy, [alias.id]: alias },
      main.id,
      states({}),
    );

    expect(result.grants).toEqual({ [main.id]: main, [copy.id]: copy });
    expect(result.activeGrantId).toBe(main.id);
  });

  it("falls back to the first folder when the active working copy is gone", () => {
    const result = settleContentFilesGrants(
      { [main.id]: main, [copy.id]: copy },
      copy.id,
      states({ [worktree]: "gone" }),
    );

    expect(result.grants).toEqual({ [main.id]: main });
    expect(result.activeGrantId).toBe(main.id);
  });

  it.each(["win32", "darwin"] as const)(
    "removes an alias whose path differs only in case on %s",
    (platform) => {
      const caseAlias = { ...alias, path: worktree.toUpperCase() };
      const result = settleContentFilesGrants(
        { [main.id]: main, [copy.id]: copy, [caseAlias.id]: caseAlias },
        caseAlias.id,
        states({}),
        platform,
      );

      expect(result.removedAliases).toEqual([caseAlias.id]);
      expect(result.activeGrantId).toBe(main.id);
    },
  );

  it("keeps a persistent folder whose path differs only in case on Linux", () => {
    const caseAlias = { ...alias, path: worktree.toUpperCase() };
    const result = settleContentFilesGrants(
      { [main.id]: main, [copy.id]: copy, [caseAlias.id]: caseAlias },
      main.id,
      states({}),
      "linux",
    );

    expect(result.removedAliases).toEqual([]);
    expect(Object.keys(result.grants)).toContain(caseAlias.id);
  });

  it("keeps a working copy whose folder can't be read right now", () => {
    const result = settleContentFilesGrants(
      { [main.id]: main, [copy.id]: copy },
      copy.id,
      states({ [worktree]: "unavailable" }),
    );

    expect(result.grants).toEqual({ [main.id]: main, [copy.id]: copy });
    expect(result.removedTemporary).toEqual([]);
    expect(result.activeGrantId).toBe(copy.id);
  });

  it("returns no grants and no active folder when nothing is left", () => {
    const result = settleContentFilesGrants(
      { [copy.id]: copy },
      copy.id,
      states({ [worktree]: "gone" }),
    );

    expect(result).toEqual({
      grants: {},
      activeGrantId: undefined,
      removedAliases: [],
      removedTemporary: [copy.id],
    });
  });
});
