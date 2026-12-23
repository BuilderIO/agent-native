import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { registerLabs } from "@agent-native/core/labs/registry";
import { runWithRequestContext } from "@agent-native/core/server";
import { CREATIVE_CONTEXT_LIBRARY_LAB } from "@agent-native/creative-context";
import { and, eq, gt, ne } from "drizzle-orm";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { firstRow } from "../server/lib/first-row.js";

const TOKEN = "test-bot-token";

/**
 * A small GitHub: refs, commits, trees and blobs that both the sync's reader
 * and the bot's git calls see, plus the repository's pull requests.
 */
const github = vi.hoisted(() => {
  interface Commit {
    tree: string;
    parents: string[];
    message: string;
  }
  interface Pull {
    number: number;
    head: string;
    base: string;
    title: string;
    body: string;
    state: "open" | "closed" | "merged";
  }
  const state = {
    blobs: new Map<string, string>(),
    trees: new Map<string, Map<string, string>>(),
    commits: new Map<string, Commit>(),
    refs: new Map<string, string>(),
    pulls: [] as Pull[],
    /** File modes by repository path; files not here are "100644". */
    modes: new Map<string, string>(),
    /**
     * Requests that fail once with a server error: "fail" before GitHub does
     * anything, "lose" after it does what was asked.
     */
    faults: [] as Array<{
      method: string;
      path: string;
      mode: "fail" | "lose";
    }>,
    requests: [] as Array<{
      method: string;
      path: string;
      authorization: string | null;
      body: Record<string, unknown>;
    }>,
  };
  let count = 0;
  const id = (prefix: string) => {
    count += 1;
    return `${prefix}${count.toString(16).padStart(39, "0")}`;
  };
  const api = {
    state,
    /** Set to Git's own blob hash before any test runs. */
    blobSha: (_content: string): string => {
      throw new Error("blobSha isn't set yet.");
    },
    reset() {
      state.blobs.clear();
      state.trees.clear();
      state.commits.clear();
      state.refs.clear();
      state.pulls.length = 0;
      state.modes.clear();
      state.faults.length = 0;
      state.requests.length = 0;
    },
    storeBlob(content: string) {
      const sha = api.blobSha(content);
      state.blobs.set(sha, content);
      return sha;
    },
    treeOf(ref: string) {
      const sha = state.refs.get(ref) ?? ref;
      const commit = state.commits.get(sha);
      if (!commit) throw new Error(`No commit ${ref}.`);
      const tree = state.trees.get(commit.tree);
      if (!tree) throw new Error(`No tree for ${ref}.`);
      return tree;
    },
    fileOn(ref: string, path: string) {
      const sha = api.treeOf(ref).get(path);
      return sha === undefined ? undefined : state.blobs.get(sha);
    },
    headCommit(ref: string) {
      const sha = state.refs.get(ref);
      const commit = sha ? state.commits.get(sha) : undefined;
      if (!sha || !commit) throw new Error(`No branch ${ref}.`);
      return { sha, ...commit };
    },
    makeCommit(tree: Map<string, string>, parents: string[], message: string) {
      const treeSha = id("2");
      state.trees.set(treeSha, tree);
      const sha = id("1");
      state.commits.set(sha, { tree: treeSha, parents, message });
      return sha;
    },
    /** Commits these files, and only these, to a branch. */
    commitTo(branch: string, files: Record<string, string>) {
      const tree = new Map(
        Object.entries(files).map(
          ([path, content]) => [path, api.storeBlob(content)] as const,
        ),
      );
      const parent = state.refs.get(branch);
      const sha = api.makeCommit(tree, parent ? [parent] : [], "Push");
      state.refs.set(branch, sha);
      return sha;
    },
    commitMain(files: Record<string, string>) {
      return api.commitTo("main", files);
    },
    ancestors(sha: string) {
      const seen = new Set<string>();
      const stack = [sha];
      while (stack.length > 0) {
        const next = stack.pop();
        if (next === undefined || seen.has(next)) continue;
        seen.add(next);
        stack.push(...(state.commits.get(next)?.parents ?? []));
      }
      return seen;
    },
    /** Merges a pull request: main takes the files its branch changed. */
    mergePull(number: number) {
      const pull = state.pulls.find((entry) => entry.number === number);
      if (!pull || pull.state !== "open") throw new Error("No open pull.");
      const head = state.refs.get(pull.head);
      const main = state.refs.get("main");
      if (!head || !main) throw new Error("No branch to merge.");
      const onMain = api.ancestors(main);
      let base = head;
      while (!onMain.has(base)) {
        const parent = state.commits.get(base)?.parents[0];
        if (!parent) throw new Error("No merge base.");
        base = parent;
      }
      const baseTree = api.treeOf(base);
      const tree = new Map(api.treeOf(main));
      for (const [path, sha] of api.treeOf(head)) {
        if (baseTree.get(path) !== sha) tree.set(path, sha);
      }
      state.refs.set("main", api.makeCommit(tree, [main, head], "Merge"));
      pull.state = "merged";
    },
    closePull(number: number) {
      const pull = state.pulls.find((entry) => entry.number === number);
      if (pull) pull.state = "closed";
    },
    /** GitHub's REST API for the bot's writes to acme/site. */
    fetch: async (
      input: string | URL | Request,
      init?: RequestInit,
    ): Promise<Response> => {
      const url = new URL(input instanceof Request ? input.url : input);
      const prefix = "/repos/acme/site";
      if (!url.pathname.startsWith(prefix)) throw new Error(`Off-repo ${url}`);
      const path = url.pathname.slice(prefix.length);
      const method = init?.method ?? "GET";
      const headers = (init?.headers ?? {}) as Record<
        string,
        string | undefined
      >;
      const body = (
        typeof init?.body === "string" ? JSON.parse(init.body) : {}
      ) as Record<string, unknown>;
      const json = (value: unknown, status = 200) =>
        new Response(JSON.stringify(value), {
          status,
          headers: { "content-type": "application/json" },
        });
      const fail = (status: number, message: string) =>
        json({ message }, status);
      const fault = state.faults.findIndex(
        (entry) => entry.method === method && entry.path === path,
      );
      if (fault >= 0) {
        const entry = state.faults[fault];
        state.faults.splice(fault, 1);
        if (entry.mode === "lose") await api.fetch(input, init);
        return fail(500, "Server error");
      }
      state.requests.push({
        method,
        path: `${path}${url.search}`,
        authorization: headers.Authorization ?? null,
        body,
      });
      const pullJson = (pull: Pull) => ({
        number: pull.number,
        html_url: `https://github.com/acme/site/pull/${pull.number}`,
      });

      let match = /^\/git\/ref\/heads\/(.+)$/.exec(path);
      if (method === "GET" && match?.[1]) {
        const sha = state.refs.get(decodeURIComponent(match[1]));
        return sha ? json({ object: { sha } }) : fail(404, "Not Found");
      }
      match = /^\/git\/commits\/(.+)$/.exec(path);
      if (method === "GET" && match?.[1]) {
        const commit = state.commits.get(match[1]);
        return commit
          ? json({ sha: match[1], tree: { sha: commit.tree } })
          : fail(404, "Not Found");
      }
      if (method === "POST" && path === "/git/blobs") {
        const content = Buffer.from(String(body.content), "base64").toString(
          "utf8",
        );
        return json({ sha: api.storeBlob(content) }, 201);
      }
      if (method === "POST" && path === "/git/trees") {
        const base = state.trees.get(String(body.base_tree));
        if (!base) return fail(422, "base_tree is not a tree");
        const tree = new Map(base);
        for (const entry of body.tree as Array<{ path: string; sha: string }>) {
          if (!state.blobs.has(entry.sha)) {
            return fail(422, `tree.sha ${entry.sha} is not a valid blob`);
          }
          tree.set(entry.path, entry.sha);
        }
        const treeSha = id("2");
        state.trees.set(treeSha, tree);
        return json({ sha: treeSha }, 201);
      }
      if (method === "POST" && path === "/git/commits") {
        const parents = body.parents as string[];
        if (
          !state.trees.has(String(body.tree)) ||
          parents.some((parent) => !state.commits.has(parent))
        ) {
          return fail(422, "Invalid commit");
        }
        const sha = id("1");
        state.commits.set(sha, {
          tree: String(body.tree),
          parents,
          message: String(body.message),
        });
        return json({ sha }, 201);
      }
      if (method === "POST" && path === "/git/refs") {
        const branch = String(body.ref).replace(/^refs\/heads\//, "");
        if (state.refs.has(branch)) {
          return fail(422, "Reference already exists");
        }
        state.refs.set(branch, String(body.sha));
        return json({ ref: body.ref }, 201);
      }
      match = /^\/git\/refs\/heads\/(.+)$/.exec(path);
      if (method === "PATCH" && match?.[1]) {
        const branch = decodeURIComponent(match[1]);
        const current = state.refs.get(branch);
        if (!current) return fail(422, "Reference does not exist");
        if (!api.ancestors(String(body.sha)).has(current)) {
          return fail(422, "Update is not a fast forward");
        }
        state.refs.set(branch, String(body.sha));
        return json({ ref: `refs/heads/${branch}` });
      }
      if (method === "GET" && path === "/pulls") {
        const head = url.searchParams.get("head")?.replace(/^acme:/, "");
        const base = url.searchParams.get("base");
        return json(
          state.pulls
            .filter(
              (pull) =>
                pull.state === "open" &&
                pull.head === head &&
                pull.base === base,
            )
            .map(pullJson),
        );
      }
      if (method === "POST" && path === "/pulls") {
        const head = String(body.head);
        if (!state.refs.has(head)) return fail(422, "No head branch");
        if (
          state.pulls.some(
            (pull) => pull.state === "open" && pull.head === head,
          )
        ) {
          return fail(422, `A pull request already exists for acme:${head}.`);
        }
        const pull: Pull = {
          number: state.pulls.length + 1,
          head,
          base: String(body.base),
          title: String(body.title),
          body: String(body.body),
          state: "open",
        };
        state.pulls.push(pull);
        return json(pullJson(pull), 201);
      }
      match = /^\/pulls\/(\d+)$/.exec(path);
      if (method === "PATCH" && match?.[1]) {
        const number = Number(match[1]);
        const pull = state.pulls.find((entry) => entry.number === number);
        if (!pull) return fail(404, "Not Found");
        if (typeof body.title === "string") pull.title = body.title;
        if (typeof body.body === "string") pull.body = body.body;
        return json(pullJson(pull));
      }
      throw new Error(`The fake GitHub has no ${method} ${path}.`);
    },
  };
  return api;
});

const bot = vi.hoisted(() => ({ setUp: true, writer: true }));

vi.mock("./_github-bot.js", () => ({
  readGitHubBotStatus: async () => ({ status: "ready" }),
  isGitHubBotSetUp: () => bot.setUp,
  openGitHubBotWriter: async () =>
    bot.writer
      ? {
          owner: "acme",
          repo: "site",
          token: TOKEN,
          fetchImpl: github.fetch,
        }
      : null,
}));

vi.mock("../server/lib/github-source-client.js", async (importOriginal) => {
  const original =
    await importOriginal<
      typeof import("../server/lib/github-source-client.js")
    >();
  const { GitHubSourceError } = original;
  return {
    ...original,
    readGitHubDefaultBranch: async () => "main",
    readGitHubBranchHead: async (
      target: { branch: string },
      etag?: string | null,
    ) => {
      const head = github.state.refs.get(target.branch);
      if (target.branch !== "main" || !head) {
        throw new GitHubSourceError("branch_not_found", "No such branch.");
      }
      const current = `"etag-${head}"`;
      if (etag === current) return { status: "not-modified" as const };
      return { status: "ok" as const, sha: head, etag: current };
    },
    readGitHubFolderTree: async (target: {
      commitSha: string;
      path: string;
    }) => {
      const prefix = target.path ? `${target.path}/` : "";
      return [...github.treeOf(target.commitSha)]
        .filter(([path]) => path.startsWith(prefix))
        .map(([path, sha]) => ({
          path: path.slice(prefix.length),
          type: "blob" as const,
          sha,
          size: github.state.blobs.get(sha)?.length ?? 0,
          mode: github.state.modes.get(path) ?? "100644",
        }));
    },
    readGitHubBlob: async (target: { sha: string }) => {
      const content = github.state.blobs.get(target.sha);
      if (content === undefined) {
        throw new GitHubSourceError("repository_not_found", "No blob.", 404);
      }
      return new TextEncoder().encode(content);
    },
    readGitHubBlobTexts: async () => new Map<string, string>(),
    readGitHubRenames: async () => [],
    readGitHubConnected: async () => true,
  };
});

const changes = vi.hoisted(() => [] as Array<Record<string, unknown>>);
vi.mock("@agent-native/core/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/server")>()),
  recordChange: (event: Record<string, unknown>) => {
    changes.push(event);
  },
}));

vi.mock("@agent-native/core/private-blob", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/private-blob")>()),
  isPrivateBlobConfiguredForRequest: async () => false,
}));

// guard:allow-unscoped — isolated test database for the GitHub bot's sender.
const path = join(
  tmpdir(),
  `content-github-sender-${process.pid}-${Date.now()}.pglite`,
);
const owner = `sender-${Date.now()}@example.com`;
const SECOND_EDITOR = "second.editor@example.com";
const FOLDER_URL = "https://github.com/acme/site/tree/main/docs";

let getDb: typeof import("../server/db/index.js").getDb;
let schema: typeof import("../server/db/schema.js");
let createDatabase: typeof import("./create-content-database.js").default;
let getDatabase: typeof import("./get-content-database.js").default;
let getDocument: typeof import("./get-document.js").default;
let linkFolder: typeof import("./link-github-folder.js").default;
let syncFolder: typeof import("./sync-github-folder.js").default;
let editDocument: typeof import("./edit-document.js").default;
let updateDocument: typeof import("./update-document.js").default;
let setProperty: typeof import("./set-document-property.js").default;
let sendGitHubSourceEdits: typeof import("./_github-sender.js").sendGitHubSourceEdits;
let runGitHubSourceSweep: typeof import("./_github-source-freshness.js").runGitHubSourceSweep;
let spaceId: string;

const as = async <T>(run: () => T | Promise<T>): Promise<Awaited<T>> =>
  await runWithRequestContext({ userEmail: owner, orgScope: "personal" }, run);

/** The test's clock, which only moves when a test moves it. */
let clock = Date.now();
function tick(ms: number) {
  clock += ms;
  vi.setSystemTime(clock);
}
/** Past the minute a page's edits must stop for. */
const QUIET = 61_000;

beforeAll(async () => {
  github.blobSha = (
    await import("@agent-native/core/provider-api/github-git")
  ).gitBlobSha;
  process.env.DATABASE_URL = `pglite:${path}`;
  registerLabs([CREATIVE_CONTEXT_LIBRARY_LAB]);
  const db = await import("../server/db/index.js");
  getDb = db.getDb;
  schema = db.schema;
  await (await import("../server/plugins/db.js")).default(undefined as never);
  createDatabase = (await import("./create-content-database.js")).default;
  getDatabase = (await import("./get-content-database.js")).default;
  getDocument = (await import("./get-document.js")).default;
  linkFolder = (await import("./link-github-folder.js")).default;
  syncFolder = (await import("./sync-github-folder.js")).default;
  editDocument = (await import("./edit-document.js")).default;
  updateDocument = (await import("./update-document.js")).default;
  setProperty = (await import("./set-document-property.js")).default;
  ({ sendGitHubSourceEdits } = await import("./_github-sender.js"));
  ({ runGitHubSourceSweep } = await import("./_github-source-freshness.js"));
  await as(() =>
    import("./_content-spaces.js").then((m) =>
      m.provisionContentSpaces(getDb(), owner),
    ),
  );
  const spaces = await as(async () =>
    (await import("./list-content-spaces.js")).default.run({}),
  );
  spaceId = spaces.spaces[0].id;
}, 120_000);

afterAll(() => {
  rmSync(path, { recursive: true, force: true });
});

beforeEach(() => {
  github.reset();
  bot.setUp = true;
  bot.writer = true;
  vi.useFakeTimers({ toFake: ["Date"] });
  tick(1_000);
});

afterEach(() => {
  vi.useRealTimers();
});

const GUIDE = `---
title: Getting started
status: Draft
order: 1
---

First paragraph.

Second paragraph.

Third paragraph.
`;

const FAQ = "# Questions\n\nAsk away.\n";

const FILES = {
  "docs/guide.md": GUIDE,
  "docs/faq.md": FAQ,
};

let collectionCount = 0;
async function linkForReview(files: Record<string, string> = FILES) {
  github.commitMain(files);
  collectionCount += 1;
  const { database } = await as(() =>
    createDatabase.run({
      spaceId,
      title: `Sent docs ${collectionCount}`,
      idempotencyKey: `github-sender-collection-${collectionCount}`,
    }),
  );
  await as(() =>
    linkFolder.run({
      databaseId: database.id,
      url: FOLDER_URL,
      mode: "review",
    }),
  );
  const [source] = await getDb()
    .select({ id: schema.contentDatabaseSources.id })
    .from(schema.contentDatabaseSources)
    .where(eq(schema.contentDatabaseSources.databaseId, database.id));
  assert(source);
  return {
    database,
    sourceId: source.id,
    guide: await pageAt(database.id, "docs/guide.md"),
    faq: await pageAt(database.id, "docs/faq.md"),
  };
}

async function pageAt(databaseId: string, sourcePath: string) {
  const [row] = await getDb()
    .select({
      documentId: schema.documents.id,
      content: schema.documents.content,
    })
    .from(schema.contentDatabaseItems)
    .innerJoin(
      schema.documents,
      eq(schema.documents.id, schema.contentDatabaseItems.documentId),
    )
    .where(
      and(
        eq(schema.contentDatabaseItems.databaseId, databaseId),
        eq(schema.documents.sourcePath, sourcePath),
      ),
    );
  assert(row);
  return row;
}

async function column(databaseId: string, name: string) {
  const [definition] = await getDb()
    .select({ id: schema.documentPropertyDefinitions.id })
    .from(schema.documentPropertyDefinitions)
    .where(
      and(
        eq(schema.documentPropertyDefinitions.databaseId, databaseId),
        eq(schema.documentPropertyDefinitions.name, name),
      ),
    );
  assert(definition);
  return definition.id;
}

async function rowState(documentId: string) {
  const row = firstRow(
    await getDb()
      .select({ values: schema.contentDatabaseSourceRows.sourceValuesJson })
      .from(schema.contentDatabaseSourceRows)
      .where(eq(schema.contentDatabaseSourceRows.documentId, documentId)),
  );
  assert(row?.values);
  return JSON.parse(row.values).$github as Record<string, unknown>;
}

/** An edit from the editor, so history records the person who made it. */
async function edit(documentId: string, find: string, replace: string) {
  await as(() =>
    editDocument.run(
      { id: documentId, find, replace },
      { caller: "frontend", userEmail: owner },
    ),
  );
}

/** A page's stored value in a column, as JSON. */
async function storedValue(
  databaseId: string,
  documentId: string,
  name: string,
) {
  const propertyId = await column(databaseId, name);
  const value = firstRow(
    await getDb()
      .select({ valueJson: schema.documentPropertyValues.valueJson })
      .from(schema.documentPropertyValues)
      .where(
        and(
          eq(schema.documentPropertyValues.documentId, documentId),
          eq(schema.documentPropertyValues.propertyId, propertyId),
        ),
      ),
  );
  assert(value?.valueJson);
  return JSON.parse(value.valueJson) as unknown;
}

/** The round the link's bot is on. */
async function outgoing(sourceId: string) {
  const source = firstRow(
    await getDb()
      .select({ metadataJson: schema.contentDatabaseSources.metadataJson })
      .from(schema.contentDatabaseSources)
      .where(eq(schema.contentDatabaseSources.id, sourceId)),
  );
  assert(source?.metadataJson);
  const round = JSON.parse(source.metadataJson).github.outgoing as {
    branch: string;
    headSha: string;
    pending: unknown;
  } | null;
  assert(round);
  return round;
}

/** A history entry by someone else, holding the page as it is now. */
async function historyEntryBy(documentId: string, actorEmail: string) {
  const [page] = await getDb()
    .select({
      title: schema.documents.title,
      content: schema.documents.content,
    })
    .from(schema.documents)
    .where(eq(schema.documents.id, documentId));
  assert(page);
  await getDb().insert(schema.documentVersions).values({
    id: randomUUID(),
    ownerEmail: owner,
    documentId,
    title: page.title,
    content: page.content,
    actorEmail,
    actorKind: "human",
    checkpointKind: "after",
    createdAt: new Date().toISOString(),
  });
}

async function setValue(
  databaseId: string,
  documentId: string,
  name: string,
  value: unknown,
) {
  const propertyId = await column(databaseId, name);
  await as(() =>
    setProperty.run({ documentId, databaseId, propertyId, value }),
  );
}

async function sync(databaseId: string) {
  return (await as(() => syncFolder.run({ databaseId }))).sync;
}

async function send(sourceId: string) {
  return await sendGitHubSourceEdits({ sourceId, budgetMs: 20_000 });
}

/** The lines that differ between two texts with the same number of lines. */
function changedLines(before: string, after: string | undefined) {
  assert(after !== undefined);
  const a = before.split("\n");
  const b = after.split("\n");
  if (a.length !== b.length) return { before: a, after: b };
  return a.flatMap((line, index) =>
    line === b[index] ? [] : [[line, b[index]]],
  );
}

/** Everything Content stores for a collection, as one string. */
async function storedFor(databaseId: string) {
  const db = getDb();
  const sources = await db
    .select()
    .from(schema.contentDatabaseSources)
    .where(eq(schema.contentDatabaseSources.databaseId, databaseId));
  const items = await db
    .select({ documentId: schema.contentDatabaseItems.documentId })
    .from(schema.contentDatabaseItems)
    .where(eq(schema.contentDatabaseItems.databaseId, databaseId));
  const parts: unknown[] = [sources];
  for (const { documentId } of items) {
    parts.push(
      await db
        .select()
        .from(schema.documents)
        .where(eq(schema.documents.id, documentId)),
      await db
        .select()
        .from(schema.contentDatabaseSourceRows)
        .where(eq(schema.contentDatabaseSourceRows.documentId, documentId)),
      await db
        .select()
        .from(schema.documentVersions)
        .where(eq(schema.documentVersions.documentId, documentId)),
      await db
        .select()
        .from(schema.documentPropertyValues)
        .where(eq(schema.documentPropertyValues.documentId, documentId)),
    );
  }
  return JSON.stringify(parts);
}

async function writeBack(documentId: string) {
  const page = await as(() => getDocument.run({ id: documentId }));
  return page.source?.githubWriteBack;
}

function onlyPull() {
  expect(github.state.pulls).toHaveLength(1);
  const pull = github.state.pulls[0];
  assert(pull);
  return pull;
}

describe("Content's bot sending a review link's edits to GitHub", () => {
  it("links only the row the pull request carries, in both the collection and the open page", async () => {
    const { database, sourceId, guide, faq } = await linkForReview();
    await edit(guide.documentId, "Second paragraph.", "Second, edited.");
    expect(await writeBack(guide.documentId)).toBeUndefined();
    tick(QUIET);
    await send(sourceId);
    const expected = {
      pullRequest: { number: 1, url: "https://github.com/acme/site/pull/1" },
    };
    expect(await writeBack(guide.documentId)).toEqual(expected);
    expect(await writeBack(faq.documentId)).toBeUndefined();
    const collection = await as(() =>
      getDatabase.run({ databaseId: database.id, compactRows: true }),
    );
    assert("items" in collection);
    const byPage = new Map(
      collection.items.map(
        ({ document }) =>
          [document.id, document.source?.githubWriteBack] as const,
      ),
    );
    expect(byPage.get(guide.documentId)).toEqual(expected);
    expect(byPage.has(faq.documentId)).toBe(true);
    expect(byPage.get(faq.documentId)).toBeUndefined();
  });

  it("commits a page a minute after its edits stop, changing only the edited line, and opens a pull request", async () => {
    const { database, sourceId, guide } = await linkForReview();
    const linkedAt = github.state.refs.get("main");
    await edit(guide.documentId, "Second paragraph.", "Second, edited.");

    tick(30_000);
    expect(await send(sourceId)).toMatchObject({ state: "idle", committed: 0 });
    expect(github.state.requests).toEqual([]);

    tick(31_000);
    const sent = await send(sourceId);
    expect(sent).toMatchObject({
      state: "sent",
      committed: 1,
      pullRequest: { number: 1 },
    });

    const pull = onlyPull();
    expect(pull).toMatchObject({ base: "main", state: "open" });
    expect(pull.head).toMatch(/^content\/sent-docs-\d+-[0-9a-f]{6}-1$/);
    expect(pull.title).toBe(`Edits from Content: Sent docs ${collectionCount}`);
    expect(pull.body).toContain("- `guide.md`");
    expect(
      changedLines(GUIDE, github.fileOn(pull.head, "docs/guide.md")),
    ).toEqual([["Second paragraph.", "Second, edited."]]);
    expect(github.fileOn(pull.head, "docs/faq.md")).toBe(FAQ);
    const commit = github.headCommit(pull.head);
    expect(commit.parents).toEqual([linkedAt]);
    expect(commit.message).toMatch(/^Edit "Getting started" in Content\n/);
    expect(commit.message).toContain(`Co-authored-by: `);
    expect(commit.message).toContain(`<${owner}>`);

    // The bot's token goes only to GitHub, in each request's header.
    expect(github.state.requests.length).toBeGreaterThan(0);
    for (const request of github.state.requests) {
      expect(request.authorization).toBe(`Bearer ${TOKEN}`);
    }
    expect(await storedFor(database.id)).not.toContain(TOKEN);

    expect(await rowState(guide.documentId)).toMatchObject({
      sent: {
        round: 1,
        blobSha: github.treeOf(pull.head).get("docs/guide.md"),
      },
    });
    // Nothing more to send.
    tick(QUIET);
    const before = github.state.requests.length;
    expect(await send(sourceId)).toMatchObject({ state: "idle" });
    expect(github.state.requests).toHaveLength(before);
  });

  it("adds later edits to the same pull request, written from the branch's version", async () => {
    const { sourceId, guide } = await linkForReview();
    await edit(guide.documentId, "Second paragraph.", "Second, edited.");
    tick(QUIET);
    await send(sourceId);
    const pull = onlyPull();
    const first = github.headCommit(pull.head).sha;

    tick(1_000);
    await edit(guide.documentId, "Third paragraph.", "Third, edited.");
    tick(QUIET);
    const before = github.state.requests.length;
    expect(await send(sourceId)).toMatchObject({
      state: "sent",
      committed: 1,
      pullRequest: { number: pull.number },
    });
    // The round's pull request is updated by its number.
    const calls = github.state.requests
      .slice(before)
      .map(({ method, path }) => `${method} ${path}`);
    expect(calls).toContain(`PATCH /pulls/${pull.number}`);
    expect(calls).not.toContain("POST /pulls");

    onlyPull();
    const second = github.headCommit(pull.head);
    expect(second.parents).toEqual([first]);
    expect(
      changedLines(GUIDE, github.fileOn(pull.head, "docs/guide.md")),
    ).toEqual([
      ["Second paragraph.", "Second, edited."],
      ["Third paragraph.", "Third, edited."],
    ]);
  });

  it("changes one frontmatter line for a column edit", async () => {
    const { database, sourceId, guide } = await linkForReview();
    await setValue(database.id, guide.documentId, "order", 5);
    tick(QUIET);
    expect(await send(sourceId)).toMatchObject({ state: "sent", committed: 1 });
    expect(
      changedLines(GUIDE, github.fileOn(onlyPull().head, "docs/guide.md")),
    ).toEqual([["order: 1", "order: 5"]]);
  });

  it("credits everyone who edited the page since its last version", async () => {
    const { sourceId, guide } = await linkForReview();
    await edit(guide.documentId, "Second paragraph.", "Second, edited.");
    tick(1_000);
    await historyEntryBy(guide.documentId, SECOND_EDITOR);
    tick(QUIET);
    await send(sourceId);
    const message = github.headCommit(onlyPull().head).message;
    expect(message).toContain(`<${owner}>`);
    expect(message).toContain(
      `Co-authored-by: Second.editor <${SECOND_EDITOR}>`,
    );
  });

  it("waits for each page's own edits to stop", async () => {
    const { sourceId, guide, faq } = await linkForReview();
    await edit(faq.documentId, "Ask away.", "Ask us anything.");
    tick(40_000);
    await edit(guide.documentId, "Second paragraph.", "Second, edited.");
    tick(21_000);
    expect(await send(sourceId)).toMatchObject({ state: "sent", committed: 1 });
    const pull = onlyPull();
    expect(github.fileOn(pull.head, "docs/faq.md")).toBe(
      "# Questions\n\nAsk us anything.\n",
    );
    expect(github.fileOn(pull.head, "docs/guide.md")).toBe(GUIDE);

    tick(40_000);
    expect(await send(sourceId)).toMatchObject({
      state: "sent",
      committed: 1,
      pullRequest: { number: pull.number },
    });
    expect(pull.body).toContain("- `faq.md`");
    expect(pull.body).toContain("- `guide.md`");
  });

  it("leaves links alone where the bot isn't set up or isn't on the repository", async () => {
    const { sourceId, guide } = await linkForReview();
    await edit(guide.documentId, "Second paragraph.", "Second, edited.");
    tick(QUIET);

    bot.setUp = false;
    expect(await send(sourceId)).toMatchObject({ state: "off" });
    bot.setUp = true;
    bot.writer = false;
    expect(await send(sourceId)).toMatchObject({ state: "off" });
    expect(github.state.requests).toEqual([]);
    expect(await rowState(guide.documentId)).not.toHaveProperty("sent");

    bot.writer = true;
    expect(await send(sourceId)).toMatchObject({ state: "sent", committed: 1 });
  });

  it("keeps the page when its pull request merges, and sends later edits in a new one", async () => {
    const { database, sourceId, guide } = await linkForReview();
    await edit(guide.documentId, "Second paragraph.", "Second, edited.");
    tick(QUIET);
    await send(sourceId);
    const first = onlyPull();

    tick(1_000);
    await edit(guide.documentId, "Third paragraph.", "Third, edited.");
    tick(1_000);
    github.mergePull(first.number);
    await sync(database.id);

    const merged = await pageAt(database.id, "docs/guide.md");
    expect(merged.content).toContain("Second, edited.");
    expect(merged.content).toContain("Third, edited.");
    const state = await rowState(guide.documentId);
    expect(state).not.toHaveProperty("sent");
    expect(state).not.toHaveProperty("conflict");

    tick(QUIET);
    expect(await send(sourceId)).toMatchObject({
      state: "sent",
      committed: 1,
      pullRequest: { number: 2 },
    });
    const second = github.state.pulls[1];
    assert(second);
    expect(second.head).toMatch(/-2$/);
    const mainGuide = github.fileOn("main", "docs/guide.md");
    assert(mainGuide);
    expect(
      changedLines(mainGuide, github.fileOn(second.head, "docs/guide.md")),
    ).toEqual([["Third paragraph.", "Third, edited."]]);
  });

  it("sends nothing after a merge when no one edited since", async () => {
    const { database, sourceId, guide } = await linkForReview();
    await edit(guide.documentId, "Second paragraph.", "Second, edited.");
    tick(QUIET);
    await send(sourceId);
    github.mergePull(onlyPull().number);
    tick(1_000);
    changes.length = 0;
    await sync(database.id);
    expect(await rowState(guide.documentId)).not.toHaveProperty("sent");
    expect(changes).toContainEqual(
      expect.objectContaining({
        key: "sync-github-folder",
        resourceType: "document",
        resourceId: guide.documentId,
      }),
    );
    expect(await writeBack(guide.documentId)).toBeUndefined();

    tick(QUIET);
    const before = github.state.requests.length;
    expect(await send(sourceId)).toMatchObject({ state: "idle" });
    expect(github.state.requests).toHaveLength(before);
    expect(github.state.pulls).toHaveLength(1);
  });

  it("says why it can't write a value frontmatter can't hold, and doesn't retry until the page changes", async () => {
    const dated = GUIDE.replace(
      "order: 1\n",
      "order: 1\npublished: 2024-05-01\n",
    );
    const { database, sourceId, guide } = await linkForReview({
      ...FILES,
      "docs/guide.md": dated,
    });
    const published = await storedValue(
      database.id,
      guide.documentId,
      "published",
    );
    await setValue(database.id, guide.documentId, "published", {
      start: "2024-05-01",
      end: "2024-05-03",
    });
    tick(QUIET);
    expect(await send(sourceId)).toMatchObject({
      state: "sent",
      committed: 0,
      refused: 1,
      pullRequest: null,
    });
    expect(github.state.pulls).toEqual([]);
    expect(await rowState(guide.documentId)).toMatchObject({
      sendNote: {
        reason: "refused",
        message: expect.stringContaining("published"),
      },
    });
    expect(await writeBack(guide.documentId)).toEqual({
      note: {
        reason: "refused",
        message: expect.stringContaining("published"),
      },
    });
    const table = await as(() =>
      getDatabase.run({ databaseId: database.id, compactRows: true }),
    );
    assert("items" in table);
    expect(
      table.items.find(({ document }) => document.id === guide.documentId)
        ?.document.source?.githubWriteBack,
    ).toEqual(await writeBack(guide.documentId));

    tick(QUIET);
    const before = github.state.requests.length;
    expect(await send(sourceId)).toMatchObject({ state: "idle" });
    expect(github.state.requests).toHaveLength(before);

    // Put back, the page matches its file and the reason goes.
    await setValue(database.id, guide.documentId, "published", published);
    expect(await writeBack(guide.documentId)).toBeUndefined();
    tick(QUIET);
    expect(await send(sourceId)).toMatchObject({
      state: "idle",
      changedDocumentIds: [guide.documentId],
    });
    expect(github.state.requests).toHaveLength(before);
    expect(await rowState(guide.documentId)).not.toHaveProperty("sendNote");

    await setValue(database.id, guide.documentId, "published", "2024-05-02");
    tick(QUIET);
    expect(await send(sourceId)).toMatchObject({ state: "sent", committed: 1 });
    const lines = changedLines(
      dated,
      github.fileOn(onlyPull().head, "docs/guide.md"),
    );
    expect(lines).toHaveLength(1);
    expect(lines).toEqual([
      [
        "published: 2024-05-01",
        expect.stringMatching(/^published: "?2024-05-02"?$/),
      ],
    ]);
    expect(await rowState(guide.documentId)).not.toHaveProperty("sendNote");
  });

  it("holds back a page whose file changed on main after the pull request began, until it merges", async () => {
    const { database, sourceId, guide, faq } = await linkForReview();
    await edit(guide.documentId, "Second paragraph.", "Second, edited.");
    tick(QUIET);
    await send(sourceId);
    const first = onlyPull();

    const faqOnMain = "# Questions\n\nAsk away, please.\n";
    github.commitMain({ ...FILES, "docs/faq.md": faqOnMain });
    tick(1_000);
    await sync(database.id);
    await edit(faq.documentId, "Ask away, please.", "Ask away, anytime.");
    tick(QUIET);
    expect(await send(sourceId)).toMatchObject({
      state: "sent",
      committed: 0,
      waiting: 1,
    });
    expect(github.fileOn(first.head, "docs/faq.md")).toBe(FAQ);
    expect(await rowState(faq.documentId)).toMatchObject({
      sendNote: { reason: "waiting" },
    });
    // A waiting page isn't read from GitHub again for a while.
    tick(QUIET);
    const before = github.state.requests.length;
    expect(await send(sourceId)).toMatchObject({ state: "idle" });
    expect(github.state.requests).toHaveLength(before);

    github.mergePull(first.number);
    tick(1_000);
    await sync(database.id);
    tick(QUIET);
    expect(await send(sourceId)).toMatchObject({
      state: "sent",
      committed: 1,
      pullRequest: { number: 2 },
    });
    const second = github.state.pulls[1];
    assert(second);
    expect(github.fileOn(second.head, "docs/faq.md")).toBe(
      "# Questions\n\nAsk away, anytime.\n",
    );
  });

  it("retires a wait on an earlier pull request even when the file on main stays the same", async () => {
    const { database, sourceId, guide, faq } = await linkForReview();
    await edit(guide.documentId, "Second paragraph.", "Second, edited.");
    tick(QUIET);
    await send(sourceId);
    const first = onlyPull();
    github.commitMain({
      ...FILES,
      "docs/faq.md": "# Questions\n\nAsk away, please.\n",
    });
    tick(1_000);
    await sync(database.id);
    await edit(faq.documentId, "Ask away, please.", "Ask away, anytime.");
    tick(QUIET);
    await send(sourceId);
    expect(await writeBack(faq.documentId)).toMatchObject({
      note: { reason: "waiting" },
    });
    github.closePull(first.number);
    await edit(guide.documentId, "Third paragraph.", "Third, edited.");
    tick(QUIET);
    expect(await send(sourceId)).toMatchObject({
      pullRequest: { number: 2 },
      changedDocumentIds: expect.arrayContaining([
        faq.documentId,
        guide.documentId,
      ]),
    });
    expect(await writeBack(faq.documentId)).toBeUndefined();
    expect(await send(sourceId)).toMatchObject({ committed: 1 });
    expect(await writeBack(faq.documentId)).toMatchObject({
      pullRequest: { number: 2 },
    });
  });

  it("refreshes a newly sent page even when updating the pull request description fails", async () => {
    const { sourceId, guide, faq } = await linkForReview();
    await edit(guide.documentId, "Second paragraph.", "Second, edited.");
    tick(QUIET);
    await send(sourceId);
    const pull = onlyPull();
    await edit(faq.documentId, "Ask away.", "Ask anytime.");
    tick(QUIET);
    github.state.faults.push({
      method: "PATCH",
      path: `/pulls/${pull.number}`,
      mode: "fail",
    });
    expect(await send(sourceId)).toMatchObject({
      state: "error",
      changedDocumentIds: [faq.documentId],
    });
    expect(await writeBack(faq.documentId)).toMatchObject({
      pullRequest: { number: pull.number },
    });
  });

  it("puts main's exact file back on the branch when someone undoes their edit", async () => {
    const { sourceId, guide } = await linkForReview();
    await edit(guide.documentId, "Second paragraph.", "Second, edited.");
    tick(QUIET);
    await send(sourceId);
    const pull = onlyPull();

    tick(1_000);
    await edit(guide.documentId, "Second, edited.", "Second paragraph.");
    tick(QUIET);
    expect(await send(sourceId)).toMatchObject({ state: "sent", committed: 1 });
    expect(github.fileOn(pull.head, "docs/guide.md")).toBe(GUIDE);
    expect(pull.body).not.toContain("guide.md");
    expect(await writeBack(guide.documentId)).toBeUndefined();
  });

  it("holds back a page someone changed on the pull request's branch", async () => {
    const { sourceId, guide } = await linkForReview();
    await edit(guide.documentId, "Second paragraph.", "Second, edited.");
    tick(QUIET);
    await send(sourceId);
    const pull = onlyPull();
    const onBranch = github.fileOn(pull.head, "docs/guide.md");
    assert(onBranch);
    github.commitTo(pull.head, {
      ...Object.fromEntries(
        [...github.treeOf(pull.head)].map(([path, sha]) => [
          path,
          github.state.blobs.get(sha) ?? "",
        ]),
      ),
      "docs/guide.md": onBranch.replace("Third paragraph.", "Third, reviewed."),
    });
    const reviewed = github.headCommit(pull.head).sha;

    tick(1_000);
    await edit(guide.documentId, "First paragraph.", "First, edited.");
    tick(QUIET);
    expect(await send(sourceId)).toMatchObject({
      state: "sent",
      committed: 0,
      waiting: 1,
    });
    expect(github.headCommit(pull.head).sha).toBe(reviewed);
    expect(await rowState(guide.documentId)).toMatchObject({
      sendNote: {
        reason: "waiting",
        message: expect.stringContaining("pull request's branch"),
      },
    });
  });

  it("credits only the people who edited since the bot last saw the page match its file, title edits included", async () => {
    const EARLY_EDITOR = "early.editor@example.com";
    const { sourceId, guide } = await linkForReview();
    await historyEntryBy(guide.documentId, EARLY_EDITOR);
    tick(1_000);
    expect(await send(sourceId)).toMatchObject({ state: "idle" });
    const { matchedAt } = await rowState(guide.documentId);
    assert(typeof matchedAt === "string");

    tick(1_000);
    await as(() =>
      updateDocument.run(
        { id: guide.documentId, title: "Getting started, again" },
        { caller: "frontend", userEmail: owner },
      ),
    );
    // The title change was someone else's.
    await getDb()
      .update(schema.documentVersions)
      .set({ actorEmail: SECOND_EDITOR })
      .where(
        and(
          eq(schema.documentVersions.documentId, guide.documentId),
          gt(schema.documentVersions.createdAt, matchedAt),
        ),
      );
    tick(1_000);
    await edit(guide.documentId, "Second paragraph.", "Second, edited.");
    tick(QUIET);
    expect(await send(sourceId)).toMatchObject({ state: "sent", committed: 1 });

    const pull = onlyPull();
    expect(github.fileOn(pull.head, "docs/guide.md")).toContain(
      "Getting started, again",
    );
    const message = github.headCommit(pull.head).message;
    expect(message).toContain(`<${owner}>`);
    expect(message).toContain(`<${SECOND_EDITOR}>`);
    expect(message).not.toContain(EARLY_EDITOR);
  });

  it("sends a column edit whose time is from before the bot's last look", async () => {
    const { database, sourceId, guide } = await linkForReview();
    tick(1_000);
    expect(await send(sourceId)).toMatchObject({ state: "idle" });
    const { checkedAt } = await rowState(guide.documentId);
    assert(typeof checkedAt === "string");

    // An edit that took its time before waiting for the collection's lock.
    tick(1_000);
    await setValue(database.id, guide.documentId, "order", 5);
    const stamped = new Date(Date.parse(checkedAt) - 1_000).toISOString();
    await getDb()
      .update(schema.documentPropertyValues)
      .set({ updatedAt: stamped })
      .where(eq(schema.documentPropertyValues.documentId, guide.documentId));
    await getDb()
      .update(schema.documents)
      .set({ updatedAt: stamped })
      .where(eq(schema.documents.id, guide.documentId));

    tick(QUIET);
    expect(await send(sourceId)).toMatchObject({ state: "sent", committed: 1 });
    expect(
      changedLines(GUIDE, github.fileOn(onlyPull().head, "docs/guide.md")),
    ).toEqual([["order: 1", "order: 5"]]);
  });

  it("opens the pull request on the next send when it failed to open", async () => {
    const { sourceId, guide } = await linkForReview();
    await edit(guide.documentId, "Second paragraph.", "Second, edited.");
    tick(QUIET);
    github.state.faults.push({ method: "POST", path: "/pulls", mode: "fail" });
    expect(await send(sourceId)).toMatchObject({ state: "error" });
    expect(github.state.pulls).toEqual([]);
    expect(await writeBack(guide.documentId)).toBeUndefined();
    const { branch } = await outgoing(sourceId);
    const commit = github.headCommit(branch).sha;
    expect(github.headCommit(branch).message).toContain(`<${owner}>`);

    tick(1_000);
    expect(await send(sourceId)).toMatchObject({
      state: "sent",
      committed: 0,
      pullRequest: { number: 1 },
    });
    const pull = onlyPull();
    expect(pull.head).toBe(branch);
    expect((await writeBack(guide.documentId))?.pullRequest?.number).toBe(
      pull.number,
    );
    expect(github.headCommit(branch).sha).toBe(commit);
    expect(pull.body).toContain("- `guide.md`");
  });

  it("keeps a commit whose branch moved though GitHub's answer was lost, and builds on it", async () => {
    const { sourceId, guide } = await linkForReview();
    await edit(guide.documentId, "Second paragraph.", "Second, edited.");
    tick(QUIET);
    github.state.faults.push({
      method: "POST",
      path: "/git/refs",
      mode: "lose",
    });
    expect(await send(sourceId)).toMatchObject({ state: "error" });
    const cut = await outgoing(sourceId);
    expect(cut.pending).toBeTruthy();
    const commit = github.headCommit(cut.branch).sha;
    expect(await rowState(guide.documentId)).not.toHaveProperty("sent");

    tick(1_000);
    await edit(guide.documentId, "Third paragraph.", "Third, edited.");
    tick(QUIET);
    expect(await send(sourceId)).toMatchObject({
      state: "sent",
      committed: 1,
      pullRequest: { number: 1 },
    });
    expect(await outgoing(sourceId)).toMatchObject({ pending: null });
    const pull = onlyPull();
    expect(github.headCommit(pull.head).parents).toEqual([commit]);
    expect(
      changedLines(GUIDE, github.fileOn(pull.head, "docs/guide.md")),
    ).toEqual([
      ["Second paragraph.", "Second, edited."],
      ["Third paragraph.", "Third, edited."],
    ]);
  });

  it("drops a commit whose branch never got there, and sends the page again", async () => {
    const { sourceId, guide } = await linkForReview();
    const linkedAt = github.state.refs.get("main");
    await edit(guide.documentId, "Second paragraph.", "Second, edited.");
    tick(QUIET);
    github.state.faults.push({
      method: "POST",
      path: "/git/refs",
      mode: "fail",
    });
    expect(await send(sourceId)).toMatchObject({ state: "error" });
    expect((await outgoing(sourceId)).pending).toBeTruthy();

    tick(1_000);
    expect(await send(sourceId)).toMatchObject({
      state: "sent",
      committed: 1,
      pullRequest: { number: 1 },
    });
    const pull = onlyPull();
    expect(github.headCommit(pull.head).parents).toEqual([linkedAt]);
    expect(
      changedLines(GUIDE, github.fileOn(pull.head, "docs/guide.md")),
    ).toEqual([["Second paragraph.", "Second, edited."]]);
  });

  it("starts a new branch when someone else moved one whose pull request never opened", async () => {
    const { sourceId, guide } = await linkForReview();
    await edit(guide.documentId, "Second paragraph.", "Second, edited.");
    tick(QUIET);
    github.state.faults.push({ method: "POST", path: "/pulls", mode: "fail" });
    await send(sourceId);
    const { branch } = await outgoing(sourceId);
    github.commitTo(branch, { "docs/other.md": "Someone else's.\n" });

    // The first send starts a new round; the next carries the page's edits
    // over to it.
    tick(1_000);
    expect(await send(sourceId)).toMatchObject({ committed: 0 });
    tick(1_000);
    expect(await send(sourceId)).toMatchObject({
      state: "sent",
      committed: 1,
      pullRequest: { number: 1 },
    });
    const pull = onlyPull();
    expect(pull.head).not.toBe(branch);
    expect(pull.head).toMatch(/-2$/);
    expect(
      changedLines(GUIDE, github.fileOn(pull.head, "docs/guide.md")),
    ).toEqual([["Second paragraph.", "Second, edited."]]);
    expect(github.headCommit(pull.head).message).toContain(`<${owner}>`);
  });

  it("keeps a script's mode and a byte order mark, and won't write through a symbolic link", async () => {
    const BOM = String.fromCharCode(0xfeff);
    const { database, sourceId, guide, faq } = await linkForReview({
      ...FILES,
      "docs/faq.md": `${BOM}${FAQ}`,
      "docs/linked.md": "guide.md",
    });
    github.state.modes.set("docs/guide.md", "100755");
    github.state.modes.set("docs/linked.md", "120000");
    const linked = await pageAt(database.id, "docs/linked.md");
    await edit(guide.documentId, "Second paragraph.", "Second, edited.");
    await edit(faq.documentId, "Ask away.", "Ask us anything.");
    await edit(linked.documentId, "guide.md", "faq.md");
    tick(QUIET);
    expect(await send(sourceId)).toMatchObject({
      state: "sent",
      committed: 2,
      refused: 1,
    });

    const pull = onlyPull();
    expect(github.fileOn(pull.head, "docs/faq.md")).toBe(
      `${BOM}# Questions\n\nAsk us anything.\n`,
    );
    const tree = github.state.requests.find(
      ({ method, path }) => method === "POST" && path === "/git/trees",
    );
    expect(tree?.body.tree).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ path: "docs/guide.md", mode: "100755" }),
        expect.objectContaining({ path: "docs/faq.md", mode: "100644" }),
      ]),
    );
    expect(github.fileOn(pull.head, "docs/linked.md")).toBe("guide.md");
    expect(await rowState(linked.documentId)).toMatchObject({
      sendNote: {
        reason: "refused",
        message: expect.stringContaining("symbolic link"),
      },
    });
  });

  it("keeps the pull request beside a conflict when a push changes the same line", async () => {
    const { database, sourceId, guide } = await linkForReview();
    await edit(guide.documentId, "Second paragraph.", "Second, edited.");
    tick(QUIET);
    await send(sourceId);
    github.commitMain({
      ...FILES,
      "docs/guide.md": GUIDE.replace("Second paragraph.", "Second, on main."),
    });
    tick(1_000);
    await sync(database.id);
    expect(
      (await as(() => getDocument.run({ id: guide.documentId }))).source,
    ).toMatchObject({
      syncState: "conflicted",
      githubWriteBack: { pullRequest: { number: onlyPull().number } },
    });
  });

  it("holds back a page it already sent when its file changes on main", async () => {
    const { database, sourceId, guide } = await linkForReview();
    await edit(guide.documentId, "Second paragraph.", "Second, edited.");
    tick(QUIET);
    await send(sourceId);
    const pull = onlyPull();
    const sentFile = github.fileOn(pull.head, "docs/guide.md");

    github.commitMain({
      ...FILES,
      "docs/guide.md": GUIDE.replace("First paragraph.", "First, on main."),
    });
    tick(1_000);
    await sync(database.id);
    await edit(guide.documentId, "Third paragraph.", "Third, edited.");
    tick(QUIET);
    expect(await send(sourceId)).toMatchObject({
      state: "sent",
      committed: 0,
      waiting: 1,
    });
    expect(github.fileOn(pull.head, "docs/guide.md")).toBe(sentFile);
    expect(await rowState(guide.documentId)).toMatchObject({
      sendNote: { reason: "waiting" },
    });
    expect(await writeBack(guide.documentId)).toEqual({
      pullRequest: {
        number: pull.number,
        url: "https://github.com/acme/site/pull/1",
      },
      note: {
        reason: "waiting",
        message: expect.stringContaining("changed on GitHub"),
      },
    });
  });

  it("keeps sending a page after an edit links it to another page", async () => {
    const { sourceId, guide, faq } = await linkForReview();
    await edit(
      guide.documentId,
      "Second paragraph.",
      `Second, see [the questions](/page/${faq.documentId}).`,
    );
    tick(QUIET);
    expect(await send(sourceId)).toMatchObject({ state: "sent", committed: 1 });
    const pull = onlyPull();
    expect(github.fileOn(pull.head, "docs/guide.md")).toMatch(
      /\[the questions\]\((\.\/)?faq\.md\)/,
    );

    tick(1_000);
    await edit(guide.documentId, "Third paragraph.", "Third, edited.");
    tick(QUIET);
    expect(await send(sourceId)).toMatchObject({ state: "sent", committed: 1 });
    const lines = changedLines(
      GUIDE,
      github.fileOn(pull.head, "docs/guide.md"),
    );
    expect(lines).toHaveLength(2);
    expect(lines).toContainEqual(["Third paragraph.", "Third, edited."]);
  });

  it("keeps the page when its pull request merges a commit a send didn't settle", async () => {
    const { database, sourceId, guide } = await linkForReview();
    await edit(guide.documentId, "Second paragraph.", "Second, edited.");
    tick(QUIET);
    await send(sourceId);
    const pull = onlyPull();

    tick(1_000);
    await edit(guide.documentId, "Third paragraph.", "Third, edited.");
    tick(QUIET);
    github.state.faults.push({
      method: "PATCH",
      path: `/git/refs/heads/${pull.head}`,
      mode: "lose",
    });
    expect(await send(sourceId)).toMatchObject({ state: "error" });
    expect((await outgoing(sourceId)).pending).toBeTruthy();

    tick(1_000);
    await edit(guide.documentId, "Third, edited.", "Third, edited again.");
    github.mergePull(pull.number);
    tick(1_000);
    await sync(database.id);
    const page = await pageAt(database.id, "docs/guide.md");
    expect(page.content).toContain("Second, edited.");
    expect(page.content).toContain("Third, edited again.");
    const state = await rowState(guide.documentId);
    expect(state).not.toHaveProperty("conflict");
    expect(state).not.toHaveProperty("sent");
  });

  it("credits no one again whose edit merged before the next commit", async () => {
    const FIRST_EDITOR = "first.editor@example.com";
    const { database, sourceId, guide } = await linkForReview();
    tick(1_000);
    expect(await send(sourceId)).toMatchObject({ state: "idle" });
    const before = new Date().toISOString();
    tick(1_000);
    await edit(guide.documentId, "Second paragraph.", "Second, edited.");
    await getDb()
      .update(schema.documentVersions)
      .set({ actorEmail: FIRST_EDITOR })
      .where(
        and(
          eq(schema.documentVersions.documentId, guide.documentId),
          gt(schema.documentVersions.createdAt, before),
        ),
      );
    tick(QUIET);
    await send(sourceId);
    const first = onlyPull();
    expect(github.headCommit(first.head).message).toContain(
      `<${FIRST_EDITOR}>`,
    );

    tick(1_000);
    await edit(guide.documentId, "Third paragraph.", "Third, edited.");
    github.mergePull(first.number);
    tick(1_000);
    await sync(database.id);
    tick(QUIET);
    expect(await send(sourceId)).toMatchObject({
      state: "sent",
      committed: 1,
      pullRequest: { number: 2 },
    });
    const second = github.state.pulls[1];
    assert(second);
    const message = github.headCommit(second.head).message;
    expect(message).toContain(`<${owner}>`);
    expect(message).not.toContain(FIRST_EDITOR);
  });

  it("won't write through a symbolic link, even to undo an edit", async () => {
    const { sourceId, guide } = await linkForReview();
    await edit(guide.documentId, "Second paragraph.", "Second, edited.");
    tick(QUIET);
    await send(sourceId);
    const pull = onlyPull();
    const head = github.headCommit(pull.head).sha;

    github.state.modes.set("docs/guide.md", "120000");
    tick(1_000);
    await edit(guide.documentId, "Second, edited.", "Second paragraph.");
    tick(QUIET);
    expect(await send(sourceId)).toMatchObject({
      state: "sent",
      committed: 0,
      refused: 1,
    });
    expect(github.headCommit(pull.head).sha).toBe(head);
  });

  it("sends edits from the background sync while reads keep the link checked", async () => {
    const { database, sourceId, guide } = await linkForReview();
    // Only this test's collection is left for the background sync.
    await getDb()
      .update(schema.contentDatabases)
      .set({ deletedAt: new Date().toISOString() })
      .where(ne(schema.contentDatabases.id, database.id));
    await edit(guide.documentId, "Second paragraph.", "Second, edited.");
    tick(QUIET);
    // A read just checked the link, so the background sync doesn't.
    await getDb()
      .update(schema.contentDatabaseSources)
      .set({ lastRefreshedAt: new Date().toISOString() })
      .where(eq(schema.contentDatabaseSources.id, sourceId));
    changes.length = 0;
    await runGitHubSourceSweep({ deadlineAt: Date.now() + 90_000 });
    expect(changes.map((event) => event.resourceId)).toEqual([
      database.documentId,
      guide.documentId,
    ]);
    expect(
      changedLines(GUIDE, github.fileOn(onlyPull().head, "docs/guide.md")),
    ).toEqual([["Second paragraph.", "Second, edited."]]);
  });
});
