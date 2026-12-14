import { afterEach, describe, expect, it, vi } from "vitest";

import { GitHubAppToken } from "./github-app.js";
import {
  GitHubWriteError,
  createGitHubBlob,
  createGitHubBranch,
  createGitHubCommit,
  createGitHubTree,
  getGitHubBranchHead,
  gitBlobSha,
  moveGitHubBranch,
  openOrUpdateGitHubPullRequest,
  readGitHubCommit,
  type GitHubWriteTarget,
} from "./github-git.js";

const BASE_SHA = "a".repeat(40);
const TREE_SHA = "b".repeat(40);
const NEW_TREE_SHA = "c".repeat(40);
const COMMIT_SHA = "d".repeat(40);
const FILE = "﻿# Title\r\n\r\nBody.\r\n";

interface Call {
  method: string;
  path: string;
  search: string;
  body: unknown;
  headers: Record<string, string>;
}

function json(value: unknown, status = 200): Response {
  return new Response(JSON.stringify(value), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function fakeGitHub(handler: (call: Call) => Response) {
  const calls: Call[] = [];
  const fetchImpl = vi.fn<typeof fetch>(async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input);
    const call: Call = {
      method: init?.method ?? "GET",
      path: url.pathname,
      search: url.search,
      body: typeof init?.body === "string" ? JSON.parse(init.body) : undefined,
      headers: (init?.headers ?? {}) as Record<string, string>,
    };
    calls.push(call);
    return handler(call);
  });
  return { calls, fetchImpl };
}

function target(
  fetchImpl?: typeof fetch,
  token: GitHubWriteTarget["token"] = "ghs_token_value",
): GitHubWriteTarget {
  return { owner: "BuilderIO", repo: "docs", token, fetchImpl };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("gitBlobSha", () => {
  it("matches git hash-object", () => {
    expect(gitBlobSha("")).toBe("e69de29bb2d1d6434b8b29ae775ad8c2e48c5391");
    expect(gitBlobSha("hello\n")).toBe(
      "ce013625030ba8dba906f756967f9e9ca394464a",
    );
    expect(gitBlobSha(new TextEncoder().encode("hello\n"))).toBe(
      "ce013625030ba8dba906f756967f9e9ca394464a",
    );
  });
});

describe("GitHub git writes", () => {
  it("commits exact bytes on a new branch and opens a pull request", async () => {
    const token = new GitHubAppToken(
      "ghs_app_token",
      Date.now() + 3_600_000,
      "42",
    );
    const { calls, fetchImpl } = fakeGitHub((call) => {
      const route = `${call.method} ${call.path}`;
      switch (route) {
        case "GET /repos/BuilderIO/docs/git/ref/heads/main":
          return json({ ref: "refs/heads/main", object: { sha: BASE_SHA } });
        case `GET /repos/BuilderIO/docs/git/commits/${BASE_SHA}`:
          return json({ sha: BASE_SHA, tree: { sha: TREE_SHA } });
        case "POST /repos/BuilderIO/docs/git/blobs":
          return json({ sha: gitBlobSha(FILE) }, 201);
        case "POST /repos/BuilderIO/docs/git/trees":
          return json({ sha: NEW_TREE_SHA }, 201);
        case "POST /repos/BuilderIO/docs/git/commits":
          return json({ sha: COMMIT_SHA }, 201);
        case "POST /repos/BuilderIO/docs/git/refs":
          return json(
            { ref: "refs/heads/content/edit", object: { sha: COMMIT_SHA } },
            201,
          );
        case "GET /repos/BuilderIO/docs/pulls":
          return json([]);
        case "POST /repos/BuilderIO/docs/pulls":
          return json(
            { number: 7, html_url: "https://github.com/BuilderIO/docs/pull/7" },
            201,
          );
        default:
          return json({ message: `unexpected ${route}` }, 500);
      }
    });
    const write = target(fetchImpl, token);

    const head = await getGitHubBranchHead(write, "main");
    expect(head).toBe(BASE_SHA);
    const commit = await readGitHubCommit(write, BASE_SHA);
    expect(commit).toEqual({ sha: BASE_SHA, treeSha: TREE_SHA });
    const blob = await createGitHubBlob(write, FILE);
    const tree = await createGitHubTree(write, {
      baseTree: commit.treeSha,
      files: [
        { path: "docs/page.md", blobSha: blob },
        { path: "docs/old.md", blobSha: null },
      ],
    });
    const created = await createGitHubCommit(write, {
      message: "Update page from Content",
      treeSha: tree,
      parents: [BASE_SHA],
    });
    await createGitHubBranch(write, "content/edit", created);
    const result = await openOrUpdateGitHubPullRequest(write, {
      title: "Update page",
      body: "Edited in Content.",
      head: "content/edit",
      base: "main",
    });

    expect(result).toEqual({
      pullRequest: {
        number: 7,
        url: "https://github.com/BuilderIO/docs/pull/7",
      },
      created: true,
    });
    expect(calls.map((call) => call.body)).toEqual([
      undefined,
      undefined,
      {
        content: Buffer.from(FILE, "utf8").toString("base64"),
        encoding: "base64",
      },
      {
        base_tree: TREE_SHA,
        tree: [
          {
            path: "docs/page.md",
            mode: "100644",
            type: "blob",
            sha: gitBlobSha(FILE),
          },
          { path: "docs/old.md", mode: "100644", type: "blob", sha: null },
        ],
      },
      {
        message: "Update page from Content",
        tree: NEW_TREE_SHA,
        parents: [BASE_SHA],
      },
      { ref: "refs/heads/content/edit", sha: COMMIT_SHA },
      undefined,
      {
        title: "Update page",
        body: "Edited in Content.",
        head: "content/edit",
        base: "main",
      },
    ]);
    expect(calls.at(6)?.search).toBe(
      "?state=open&head=BuilderIO%3Acontent%2Fedit&base=main",
    );
    for (const call of calls) {
      expect(call.headers.Authorization).toBe("Bearer ghs_app_token");
      expect(call.headers["X-GitHub-Api-Version"]).toBe("2022-11-28");
    }
  });

  it("reads a missing branch as null", async () => {
    const { fetchImpl } = fakeGitHub(() => json({ message: "Not Found" }, 404));
    await expect(
      getGitHubBranchHead(target(fetchImpl), "gone"),
    ).resolves.toBeNull();
  });

  it("uses the global fetch when none is passed", async () => {
    const { calls, fetchImpl } = fakeGitHub(() =>
      json({ object: { sha: BASE_SHA } }),
    );
    vi.stubGlobal("fetch", fetchImpl);
    await expect(getGitHubBranchHead(target(), "main")).resolves.toBe(BASE_SHA);
    expect(calls).toHaveLength(1);
  });

  it("refuses a blob GitHub stored with different bytes", async () => {
    const { fetchImpl } = fakeGitHub(() => json({ sha: "e".repeat(40) }, 201));
    const failure = createGitHubBlob(target(fetchImpl), FILE);
    await expect(failure).rejects.toBeInstanceOf(GitHubWriteError);
    await expect(failure).rejects.toMatchObject({
      step: "create blob",
      kind: "unexpected-response",
    });
  });

  it("names an existing branch as a conflict", async () => {
    const { fetchImpl } = fakeGitHub(() =>
      json({ message: "Reference already exists" }, 422),
    );
    await expect(
      createGitHubBranch(target(fetchImpl), "content/edit", COMMIT_SHA),
    ).rejects.toMatchObject({
      step: "create branch",
      status: 422,
      conflict: "branch-exists",
    });
  });

  it("moves a branch only forward", async () => {
    const { calls, fetchImpl } = fakeGitHub(() =>
      json({ message: "Update is not a fast forward" }, 422),
    );
    await expect(
      moveGitHubBranch(target(fetchImpl), "content/edit", COMMIT_SHA),
    ).rejects.toMatchObject({
      step: "move branch",
      conflict: "not-fast-forward",
    });
    expect(calls.at(0)).toMatchObject({
      method: "PATCH",
      path: "/repos/BuilderIO/docs/git/refs/heads/content/edit",
      body: { sha: COMMIT_SHA, force: false },
    });
  });

  it("updates the pull request already open for the branch", async () => {
    const { calls, fetchImpl } = fakeGitHub((call) =>
      call.method === "GET"
        ? json([
            { number: 7, html_url: "https://github.com/BuilderIO/docs/pull/7" },
          ])
        : json({
            number: 7,
            html_url: "https://github.com/BuilderIO/docs/pull/7",
          }),
    );
    await expect(
      openOrUpdateGitHubPullRequest(target(fetchImpl), {
        title: "Update page",
        body: "Edited again.",
        head: "content/edit",
        base: "main",
      }),
    ).resolves.toMatchObject({ created: false, pullRequest: { number: 7 } });
    expect(calls.map((call) => `${call.method} ${call.path}`)).toEqual([
      "GET /repos/BuilderIO/docs/pulls",
      "PATCH /repos/BuilderIO/docs/pulls/7",
    ]);
    expect(calls.at(1)?.body).toEqual({
      title: "Update page",
      body: "Edited again.",
    });
  });

  it("updates the pull request another writer opened first", async () => {
    let lists = 0;
    const { calls, fetchImpl } = fakeGitHub((call) => {
      if (call.method === "GET") {
        lists += 1;
        return json(
          lists === 1
            ? []
            : [
                {
                  number: 8,
                  html_url: "https://github.com/BuilderIO/docs/pull/8",
                },
              ],
        );
      }
      if (call.method === "POST") {
        return json(
          {
            message: "Validation Failed",
            errors: [
              {
                message:
                  "A pull request already exists for BuilderIO:content/edit.",
              },
            ],
          },
          422,
        );
      }
      return json({
        number: 8,
        html_url: "https://github.com/BuilderIO/docs/pull/8",
      });
    });
    await expect(
      openOrUpdateGitHubPullRequest(target(fetchImpl), {
        title: "Update page",
        body: "Edited.",
        head: "content/edit",
        base: "main",
      }),
    ).resolves.toMatchObject({ created: false, pullRequest: { number: 8 } });
    expect(calls.map((call) => call.method)).toEqual([
      "GET",
      "POST",
      "GET",
      "PATCH",
    ]);
  });

  it("reports a failed step with GitHub's text, without the token", async () => {
    const { fetchImpl } = fakeGitHub(
      () =>
        new Response(`bad token ghs_token_value ${"x".repeat(400)}`, {
          status: 500,
        }),
    );
    const failure = createGitHubTree(target(fetchImpl), {
      baseTree: TREE_SHA,
      files: [],
    });
    await expect(failure).rejects.toThrow(
      /^GitHub create tree failed: HTTP 500 bad token \[redacted\] x+$/,
    );
    const error: unknown = await failure.catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(GitHubWriteError);
    if (!(error instanceof GitHubWriteError)) return;
    expect(error.detail).toHaveLength(300);
    expect(error.detail).not.toContain("ghs_token_value");
    expect(error.conflict).toBeNull();
  });

  it("refuses a repository name that would leave the repository path", async () => {
    const { fetchImpl } = fakeGitHub(() => json({}));
    await expect(
      getGitHubBranchHead({ ...target(fetchImpl), repo: ".." }, "main"),
    ).rejects.toThrow('Invalid GitHub repository ".."');
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});
