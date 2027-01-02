import assert from "node:assert/strict";
import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { registerLabs } from "@agent-native/core/labs/registry";
import { runWithRequestContext } from "@agent-native/core/server";
import { CREATIVE_CONTEXT_LIBRARY_LAB } from "@agent-native/creative-context";
import { and, eq } from "drizzle-orm";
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

import type { GitHubBotStatus } from "../shared/github-source.js";

const github = vi.hoisted(() => {
  const blobSha = (content: string) => {
    let hash = 5381;
    for (let index = 0; index < content.length; index++) {
      hash = (hash * 33 + content.charCodeAt(index)) >>> 0;
    }
    return `blob${hash.toString(16)}${content.length.toString(16)}`;
  };
  const state = {
    commits: new Map<string, Map<string, string>>(),
    head: "",
    blobReads: 0,
  };
  let commitCount = 0;
  return {
    state,
    blobSha,
    reset() {
      state.commits.clear();
      state.head = "";
      state.blobReads = 0;
    },
    commit(files: Record<string, string>) {
      commitCount += 1;
      const sha = `commit${commitCount.toString().padStart(4, "0")}`;
      state.commits.set(sha, new Map(Object.entries(files)));
      state.head = sha;
      return sha;
    },
  };
});

const bot = vi.hoisted(() => ({
  status: { status: "ready" } as GitHubBotStatus,
}));

vi.mock("./_github-bot.js", () => ({
  readGitHubBotStatus: async () => bot.status,
}));

vi.mock("../server/lib/github-source-client.js", async (importOriginal) => {
  const original =
    await importOriginal<
      typeof import("../server/lib/github-source-client.js")
    >();
  const { GitHubSourceError } = original;
  const findBlob = (sha: string) => {
    for (const files of github.state.commits.values()) {
      for (const content of files.values()) {
        if (github.blobSha(content) === sha) return content;
      }
    }
    return null;
  };
  return {
    ...original,
    readGitHubDefaultBranch: async () => "main",
    readGitHubBranchHead: async (
      target: { branch: string },
      etag?: string | null,
    ) => {
      if (target.branch !== "main") {
        throw new GitHubSourceError("branch_not_found", "No such branch.");
      }
      const current = `"etag-${github.state.head}"`;
      if (etag === current) return { status: "not-modified" as const };
      return { status: "ok" as const, sha: github.state.head, etag: current };
    },
    readGitHubFolderTree: async (target: {
      commitSha: string;
      path: string;
    }) => {
      const files = github.state.commits.get(target.commitSha);
      if (!files) throw new GitHubSourceError("unavailable", "No commit.");
      const prefix = target.path ? `${target.path}/` : "";
      return [...files]
        .filter(([path]) => path.startsWith(prefix))
        .map(([path, content]) => ({
          path: path.slice(prefix.length),
          type: "blob" as const,
          sha: github.blobSha(content),
          size: content.length,
        }));
    },
    readGitHubBlob: async (target: { sha: string }) => {
      github.state.blobReads += 1;
      const content = findBlob(target.sha);
      if (content === null) {
        throw new GitHubSourceError("repository_not_found", "No blob.", 404);
      }
      return new TextEncoder().encode(content);
    },
    readGitHubBlobTexts: async () => new Map<string, string>(),
    readGitHubRenames: async () => [],
    readGitHubConnected: async () => true,
  };
});

vi.mock("@agent-native/core/private-blob", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/private-blob")>()),
  isPrivateBlobConfiguredForRequest: async () => false,
}));

// guard:allow-unscoped — isolated test database for GitHub collections linked for review.
const path = join(
  tmpdir(),
  `content-github-review-${process.pid}-${Date.now()}.pglite`,
);
const owner = `github-review-${Date.now()}@example.com`;
const FOLDER_URL = "https://github.com/acme/site/tree/main/docs";
const INSTALL_URL = "https://github.com/apps/content-bot/installations/new";

let getDb: typeof import("../server/db/index.js").getDb;
let schema: typeof import("../server/db/schema.js");
let createDatabase: typeof import("./create-content-database.js").default;
let linkFolder: typeof import("./link-github-folder.js").default;
let syncFolder: typeof import("./sync-github-folder.js").default;
let editDocument: typeof import("./edit-document.js").default;
let updateDocument: typeof import("./update-document.js").default;
let deleteDocument: typeof import("./delete-document.js").default;
let setProperty: typeof import("./set-document-property.js").default;
let resolveConflict: typeof import("./resolve-github-sync-conflict.js").default;
let createCollection: typeof import("./create-github-collection.js").default;
let getDocument: typeof import("./get-document.js").default;
let liveCopyPage: typeof import("../server/test-support/live-copy-page.js");
let liveBodyWriterGate: typeof import("../server/lib/live-body-writer.js").liveBodyWriterGate;
let spaceId: string;

const as = async <T>(run: () => T | Promise<T>): Promise<Awaited<T>> =>
  await runWithRequestContext({ userEmail: owner, orgScope: "personal" }, run);

async function failure(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (error) {
    return error as Error & { errorCode?: string; details?: unknown };
  }
  throw new Error("Expected the call to fail.");
}

beforeAll(async () => {
  process.env.DATABASE_URL = `pglite:${path}`;
  registerLabs([CREATIVE_CONTEXT_LIBRARY_LAB]);
  const db = await import("../server/db/index.js");
  getDb = db.getDb;
  schema = db.schema;
  await (await import("../server/plugins/db.js")).default(undefined as never);
  createDatabase = (await import("./create-content-database.js")).default;
  linkFolder = (await import("./link-github-folder.js")).default;
  syncFolder = (await import("./sync-github-folder.js")).default;
  editDocument = (await import("./edit-document.js")).default;
  updateDocument = (await import("./update-document.js")).default;
  deleteDocument = (await import("./delete-document.js")).default;
  setProperty = (await import("./set-document-property.js")).default;
  resolveConflict = (await import("./resolve-github-sync-conflict.js")).default;
  createCollection = (await import("./create-github-collection.js")).default;
  getDocument = (await import("./get-document.js")).default;
  liveCopyPage = await import("../server/test-support/live-copy-page.js");
  ({ liveBodyWriterGate } = await import("../server/lib/live-body-writer.js"));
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
  bot.status = { status: "ready" };
});

let collectionCount = 0;
async function newCollection() {
  collectionCount += 1;
  const created = await as(() =>
    createDatabase.run({
      spaceId,
      title: `Reviewed docs ${collectionCount}`,
      idempotencyKey: `github-review-collection-${collectionCount}`,
    }),
  );
  return created.database;
}

const GUIDE = `---
title: Getting started
status: Draft
order: 1
---

First paragraph.

Second paragraph.

Third paragraph.
`;

const FILES = {
  "docs/guide.md": GUIDE,
  "docs/faq.md": "# Questions\n\nAsk away.\n",
};

function guideWith(change: (text: string) => string) {
  return { ...FILES, "docs/guide.md": change(GUIDE) };
}

async function guidePage(databaseId: string) {
  return pageAt(databaseId, "docs/guide.md");
}

async function pageAt(databaseId: string, sourcePath: string) {
  const [row] = await getDb()
    .select({
      documentId: schema.documents.id,
      title: schema.documents.title,
      content: schema.documents.content,
      sourceWriteMode: schema.documents.sourceWriteMode,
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

async function pageIcon(documentId: string) {
  const rows = await getDb()
    .select({ icon: schema.documents.icon })
    .from(schema.documents)
    .where(eq(schema.documents.id, documentId));
  return rows.at(0)?.icon;
}

async function writeModes(databaseId: string) {
  const rows = await getDb()
    .select({ sourceWriteMode: schema.documents.sourceWriteMode })
    .from(schema.contentDatabaseItems)
    .innerJoin(
      schema.documents,
      eq(schema.documents.id, schema.contentDatabaseItems.documentId),
    )
    .where(eq(schema.contentDatabaseItems.databaseId, databaseId));
  return rows.map((row) => row.sourceWriteMode);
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

async function value(documentId: string, propertyId: string) {
  const rows = await getDb()
    .select({ valueJson: schema.documentPropertyValues.valueJson })
    .from(schema.documentPropertyValues)
    .where(
      and(
        eq(schema.documentPropertyValues.documentId, documentId),
        eq(schema.documentPropertyValues.propertyId, propertyId),
      ),
    );
  const row = rows.at(0);
  return row ? JSON.parse(row.valueJson) : undefined;
}

async function rowState(documentId: string) {
  const rows = await getDb()
    .select({ values: schema.contentDatabaseSourceRows.sourceValuesJson })
    .from(schema.contentDatabaseSourceRows)
    .where(eq(schema.contentDatabaseSourceRows.documentId, documentId));
  const row = rows.at(0);
  assert(row?.values);
  return JSON.parse(row.values).$github as Record<string, unknown>;
}

async function columnNames(databaseId: string) {
  const rows = await getDb()
    .select({ name: schema.documentPropertyDefinitions.name })
    .from(schema.documentPropertyDefinitions)
    .where(eq(schema.documentPropertyDefinitions.databaseId, databaseId));
  return rows.map((row) => row.name);
}

async function pageUpdatedAt(documentId: string) {
  const rows = await getDb()
    .select({ updatedAt: schema.documents.updatedAt })
    .from(schema.documents)
    .where(eq(schema.documents.id, documentId));
  const row = rows.at(0);
  assert(row);
  return row.updatedAt;
}

async function markTakeFile(documentId: string, at?: string) {
  const rows = await getDb()
    .select({
      id: schema.contentDatabaseSourceRows.id,
      values: schema.contentDatabaseSourceRows.sourceValuesJson,
    })
    .from(schema.contentDatabaseSourceRows)
    .where(eq(schema.contentDatabaseSourceRows.documentId, documentId));
  const row = rows.at(0);
  assert(row?.values);
  const values = JSON.parse(row.values);
  delete values.$github.conflict;
  values.$github.takeFile = true;
  if (at) values.$github.takeFileAt = at;
  await getDb()
    .update(schema.contentDatabaseSourceRows)
    .set({ sourceValuesJson: JSON.stringify(values) })
    .where(eq(schema.contentDatabaseSourceRows.id, row.id));
}

async function history(documentId: string) {
  return getDb()
    .select({ content: schema.documentVersions.content })
    .from(schema.documentVersions)
    .where(eq(schema.documentVersions.documentId, documentId));
}

async function linkForReview(files: Record<string, string> = FILES) {
  github.commit(files);
  const database = await newCollection();
  await as(() =>
    linkFolder.run({
      databaseId: database.id,
      url: FOLDER_URL,
      mode: "review",
    }),
  );
  return { database, guide: await guidePage(database.id) };
}

async function edit(documentId: string, find: string, replace: string) {
  await as(() => editDocument.run({ id: documentId, find, replace }));
}

async function setOrder(databaseId: string, documentId: string, order: number) {
  const propertyId = await column(databaseId, "order");
  await as(() =>
    setProperty.run({ documentId, databaseId, propertyId, value: order }),
  );
}

async function sync(databaseId: string) {
  return (await as(() => syncFolder.run({ databaseId }))).sync;
}

describe("a GitHub folder linked for review", () => {
  it("is offered only where Content's GitHub bot is on the repository", async () => {
    github.commit(FILES);
    const database = await newCollection();
    const link = (args: { mode?: "review"; dryRun?: true }) =>
      as(() =>
        linkFolder.run({ databaseId: database.id, url: FOLDER_URL, ...args }),
      );

    bot.status = { status: "not-set-up" };
    expect(await link({ dryRun: true })).toMatchObject({
      modes: ["view_only"],
      bot: { status: "not-set-up" },
    });
    expect(await failure(link({ mode: "review" }))).toMatchObject({
      errorCode: "GITHUB_BOT_NOT_SET_UP",
    });

    bot.status = { status: "not-installed", installUrl: INSTALL_URL };
    const notInstalled = await failure(link({ mode: "review" }));
    expect(notInstalled).toMatchObject({
      errorCode: "GITHUB_BOT_NOT_INSTALLED",
      details: { installUrl: INSTALL_URL },
    });
    expect(notInstalled.message).toContain(INSTALL_URL);
    expect(await writeModes(database.id)).toEqual([]);

    bot.status = { status: "ready" };
    expect(await link({ dryRun: true })).toMatchObject({
      modes: ["view_only", "review"],
    });
    await link({ mode: "review" });
    expect(await writeModes(database.id)).toEqual(["review", "review"]);
  });

  it("makes a new collection for review only where the bot is on the repository", async () => {
    github.commit(FILES);
    const create = (args: { mode?: "review"; dryRun?: true }) =>
      as(() => createCollection.run({ url: FOLDER_URL, spaceId, ...args }));
    const collectionsBefore = (
      await getDb().select().from(schema.contentDatabases)
    ).length;

    bot.status = { status: "not-installed", installUrl: INSTALL_URL };
    expect(await create({ dryRun: true })).toMatchObject({
      modes: ["view_only"],
      bot: { status: "not-installed", installUrl: INSTALL_URL },
    });
    expect(await failure(create({ mode: "review" }))).toMatchObject({
      errorCode: "GITHUB_BOT_NOT_INSTALLED",
    });
    expect((await getDb().select().from(schema.contentDatabases)).length).toBe(
      collectionsBefore,
    );

    bot.status = { status: "ready" };
    expect(await create({ dryRun: true })).toMatchObject({
      modes: ["view_only", "review"],
    });
    const made = await create({ mode: "review" });
    if (made.dryRun) throw new Error("Expected a new collection");
    expect(await writeModes(made.database.id)).toEqual(["review", "review"]);
  });

  it("lets people edit a page's text, title and columns, but not trash it", async () => {
    const { database, guide } = await linkForReview();
    const order = await column(database.id, "order");

    await edit(guide.documentId, "First paragraph.", "First, edited.");
    await as(() =>
      updateDocument.run({ id: guide.documentId, title: "A better start" }),
    );
    await setOrder(database.id, guide.documentId, 5);

    expect(await guidePage(database.id)).toMatchObject({
      title: "A better start",
      content: expect.stringContaining("First, edited."),
    });
    expect(await value(guide.documentId, order)).toBe(5);
    await expect(
      as(() => deleteDocument.run({ id: guide.documentId })),
    ).rejects.toThrow("Delete the file");
  });

  it("merges a push with edits to other parts of the page", async () => {
    const { database, guide } = await linkForReview();
    const order = await column(database.id, "order");
    const status = await column(database.id, "status");
    await edit(guide.documentId, "First paragraph.", "First, edited.");
    await setOrder(database.id, guide.documentId, 5);
    github.commit(
      guideWith((text) =>
        text
          .replace("Third paragraph.", "Third, from GitHub.")
          .replace("status: Draft", "status: Archived"),
      ),
    );

    expect(await sync(database.id)).toMatchObject({
      updated: 1,
      conflicted: 0,
    });

    const merged = await guidePage(database.id);
    expect(merged.content).toContain("First, edited.");
    expect(merged.content).toContain("Second paragraph.");
    expect(merged.content).toContain("Third, from GitHub.");
    expect(await value(guide.documentId, order)).toBe(5);
    expect(await value(guide.documentId, status)).toBe("archived");

    github.commit(
      guideWith((text) =>
        text
          .replace("Second paragraph.", "Second, from GitHub.")
          .replace("Third paragraph.", "Third, from GitHub.")
          .replace("status: Draft", "status: Archived"),
      ),
    );
    await sync(database.id);
    const again = await guidePage(database.id);
    expect(again.content).toContain("First, edited.");
    expect(again.content).toContain("Second, from GitHub.");
  });

  it("holds a page back when a push changes what people edited, until someone takes GitHub's version", async () => {
    const { database, guide } = await linkForReview();
    await edit(guide.documentId, "Second paragraph.", "Second, as we like it.");
    github.commit(
      guideWith((text) =>
        text.replace("Second paragraph.", "Second, as GitHub has it."),
      ),
    );

    expect(await sync(database.id)).toMatchObject({
      updated: 0,
      conflicted: 1,
    });
    expect((await guidePage(database.id)).content).toContain(
      "Second, as we like it.",
    );
    const held = await rowState(guide.documentId);
    expect(held.conflict).toMatchObject({
      blobSha: github.blobSha(
        GUIDE.replace("Second paragraph.", "Second, as GitHub has it."),
      ),
    });
    expect(held.blobSha).toBe(github.blobSha(GUIDE));
    expect(
      (await as(() => getDocument.run({ id: guide.documentId }))).source,
    ).toMatchObject({
      mode: "github",
      writeMode: "review",
      syncState: "conflicted",
    });

    github.commit({
      ...guideWith((text) =>
        text.replace("Second paragraph.", "Second, as GitHub has it."),
      ),
      "docs/faq.md": "# Questions\n\nAsk us anything.\n",
    });
    const reads = github.state.blobReads;
    expect(await sync(database.id)).toMatchObject({
      updated: 1,
      conflicted: 0,
    });
    expect(github.state.blobReads - reads).toBe(1);

    const resolved = await as(() =>
      resolveConflict.run({ documentId: guide.documentId }),
    );
    expect(resolved).toMatchObject({
      syncState: "synced",
      applied: true,
      pageStatus: "synced",
    });
    const taken = await guidePage(database.id);
    expect(taken.content).toContain("Second, as GitHub has it.");
    expect(taken.content).not.toContain("Second, as we like it.");
    expect(await rowState(guide.documentId)).not.toHaveProperty("conflict");
    expect(
      (await as(() => getDocument.run({ id: guide.documentId }))).source,
    ).not.toHaveProperty("syncState");
    expect(
      (await history(guide.documentId)).some((entry) =>
        entry.content.includes("Second, as we like it."),
      ),
    ).toBe(true);
    expect(
      await failure(
        as(() => resolveConflict.run({ documentId: guide.documentId })),
      ),
    ).toMatchObject({ errorCode: "NO_GITHUB_CONFLICT" });
  });

  it("holds a page back when a push changes a column people changed", async () => {
    const { database, guide } = await linkForReview();
    const order = await column(database.id, "order");
    await setOrder(database.id, guide.documentId, 5);
    github.commit(
      guideWith((text) =>
        text
          .replace("order: 1", "order: 2")
          .replace("Third paragraph.", "Third, from GitHub."),
      ),
    );

    expect(await sync(database.id)).toMatchObject({ conflicted: 1 });
    expect(await value(guide.documentId, order)).toBe(5);
    expect((await guidePage(database.id)).content).not.toContain(
      "Third, from GitHub.",
    );
  });

  it("holds a page back when a push changes only a column people changed", async () => {
    const { database, guide } = await linkForReview();
    const order = await column(database.id, "order");
    await setOrder(database.id, guide.documentId, 5);
    github.commit(guideWith((text) => text.replace("order: 1", "order: 2")));

    expect(await sync(database.id)).toMatchObject({ conflicted: 1 });
    expect(await value(guide.documentId, order)).toBe(5);
    const held = await rowState(guide.documentId);
    expect(held.blobSha).toBe(github.blobSha(GUIDE));
    expect(held).toHaveProperty("conflict");
  });

  it("keeps a page's own icon unless a push changes the icon too", async () => {
    const { database, guide } = await linkForReview();
    await as(() => updateDocument.run({ id: guide.documentId, icon: "🚀" }));
    const icon = await pageIcon(guide.documentId);
    expect(icon).toBeTruthy();
    const retitled = (text: string) =>
      text.replace("title: Getting started", "title: Start here");

    github.commit(guideWith(retitled));
    expect(await sync(database.id)).toMatchObject({
      updated: 1,
      conflicted: 0,
    });
    expect((await guidePage(database.id)).title).toBe("Start here");
    expect(await pageIcon(guide.documentId)).toBe(icon);

    github.commit(
      guideWith((text) =>
        retitled(text).replace(
          "title: Start here",
          "title: Start here\nicon: 📘",
        ),
      ),
    );
    expect(await sync(database.id)).toMatchObject({ conflicted: 1 });
    expect(await pageIcon(guide.documentId)).toBe(icon);
  });

  it("links to a page the same push adds while merging people's edits", async () => {
    const linking = GUIDE.replace(
      "Second paragraph.",
      "See [the glossary](glossary.md).",
    );
    const { database, guide } = await linkForReview({
      ...FILES,
      "docs/guide.md": linking,
    });
    await edit(guide.documentId, "First paragraph.", "First, edited.");
    github.commit({
      ...FILES,
      "docs/guide.md": linking.replace(
        "Third paragraph.",
        "Third, from GitHub.",
      ),
      "docs/glossary.md": "# Glossary\n\nWords.\n",
    });

    expect(await sync(database.id)).toMatchObject({ conflicted: 0 });
    const glossary = await pageAt(database.id, "docs/glossary.md");
    const merged = await guidePage(database.id);
    expect(merged.content).toContain("First, edited.");
    expect(merged.content).toContain("Third, from GitHub.");
    expect(merged.content).toContain(`/page/${glossary.documentId}`);
  });

  it("follows the file's icon, removal included, unless both sides changed it", async () => {
    const withIcon = GUIDE.replace(
      "title: Getting started",
      "title: Getting started\nicon: 📘",
    );
    const untouched = await linkForReview({
      ...FILES,
      "docs/guide.md": withIcon,
    });
    github.commit(FILES);
    expect(await sync(untouched.database.id)).toMatchObject({ conflicted: 0 });
    expect(await pageIcon(untouched.guide.documentId)).toBeNull();

    const edited = await linkForReview({ ...FILES, "docs/guide.md": withIcon });
    await as(() =>
      updateDocument.run({ id: edited.guide.documentId, icon: "🚀" }),
    );
    const icon = await pageIcon(edited.guide.documentId);
    github.commit(FILES);
    expect(await sync(edited.database.id)).toMatchObject({ conflicted: 1 });
    expect(await pageIcon(edited.guide.documentId)).toBe(icon);
  });

  it("widens a column for a push without holding pages nobody edited", async () => {
    const tagged = (tags: string) =>
      GUIDE.replace("order: 1", `order: 1\ntags: ${tags}`);
    const { database, guide } = await linkForReview({
      ...FILES,
      "docs/guide.md": tagged("[alpha, beta]"),
    });
    github.commit({ ...FILES, "docs/guide.md": tagged("{group: alpha}") });

    expect(await sync(database.id)).toMatchObject({
      updated: 1,
      conflicted: 0,
    });
    expect(await rowState(guide.documentId)).not.toHaveProperty("conflict");
  });

  it("writes nothing from a file it holds back, not even a new column", async () => {
    const { database, guide } = await linkForReview();
    await edit(guide.documentId, "Second paragraph.", "Second, as we like it.");
    github.commit(
      guideWith((text) =>
        text
          .replace("order: 1", "order: 1\nowner: Sam")
          .replace("Second paragraph.", "Second, as GitHub has it."),
      ),
    );

    expect(await sync(database.id)).toMatchObject({ conflicted: 1 });
    expect(await columnNames(database.id)).not.toContain("owner");
  });

  it("lets a held row through once someone clears the cell the push removed", async () => {
    const { database, guide } = await linkForReview();
    const order = await column(database.id, "order");
    await setOrder(database.id, guide.documentId, 5);
    const withoutOrder = guideWith((text) => text.replace("order: 1\n", ""));
    github.commit(withoutOrder);
    expect(await sync(database.id)).toMatchObject({ conflicted: 1 });

    await as(() =>
      setProperty.run({
        documentId: guide.documentId,
        databaseId: database.id,
        propertyId: order,
        value: null,
      }),
    );
    github.commit({
      ...withoutOrder,
      "docs/faq.md": "# Questions\n\nAsk us anything.\n",
    });
    expect(await sync(database.id)).toMatchObject({ conflicted: 0 });
    expect(await rowState(guide.documentId)).not.toHaveProperty("conflict");
  });

  it("holds a page back when GitHub no longer has the version it last took", async () => {
    const { database, guide } = await linkForReview();
    await edit(guide.documentId, "First paragraph.", "First, edited.");
    github.state.commits.clear();
    github.commit(
      guideWith((text) =>
        text.replace("Third paragraph.", "Third, from GitHub."),
      ),
    );

    expect(await sync(database.id)).toMatchObject({ conflicted: 1 });
    expect((await guidePage(database.id)).content).toContain("First, edited.");
  });

  it("keeps a renamed page's own title when its held file is renamed and retitled", async () => {
    const NOTES = "---\nid: notes-1\n---\n\nJust text.\n";
    const { database } = await linkForReview({
      ...FILES,
      "docs/notes.md": NOTES,
    });
    const notes = await pageAt(database.id, "docs/notes.md");
    await as(() =>
      updateDocument.run({ id: notes.documentId, title: "Handbook" }),
    );
    const retitled = (title: string) =>
      NOTES.replace("id: notes-1", `id: notes-1\ntitle: ${title}`);

    github.commit({ ...FILES, "docs/handbook.md": retitled("v2") });
    expect(await sync(database.id)).toMatchObject({ conflicted: 1 });
    github.commit({ ...FILES, "docs/handbook.md": retitled("v3") });
    expect(await sync(database.id)).toMatchObject({ conflicted: 1 });

    const rows = await getDb()
      .select({ title: schema.documents.title })
      .from(schema.documents)
      .where(eq(schema.documents.id, notes.documentId));
    expect(rows.at(0)?.title).toBe("Handbook");
  });

  it("takes GitHub's version for a waiting request, even without a new push", async () => {
    const { database, guide } = await linkForReview();
    await edit(guide.documentId, "Second paragraph.", "Second, as we like it.");
    github.commit(
      guideWith((text) =>
        text.replace("Second paragraph.", "Second, as GitHub has it."),
      ),
    );
    expect(await sync(database.id)).toMatchObject({ conflicted: 1 });

    await markTakeFile(guide.documentId);
    expect(await sync(database.id)).toMatchObject({ updated: 1 });
    expect((await guidePage(database.id)).content).toContain(
      "Second, as GitHub has it.",
    );
    expect(await rowState(guide.documentId)).not.toHaveProperty("takeFile");
  });

  it("takes GitHub's version for a request nobody edited the page after", async () => {
    const { database, guide } = await linkForReview();
    await edit(guide.documentId, "Second paragraph.", "Second, as we like it.");
    github.commit(
      guideWith((text) =>
        text.replace("Second paragraph.", "Second, as GitHub has it."),
      ),
    );
    expect(await sync(database.id)).toMatchObject({ conflicted: 1 });

    await markTakeFile(guide.documentId, await pageUpdatedAt(guide.documentId));
    expect(await sync(database.id)).toMatchObject({ updated: 1 });
    expect((await guidePage(database.id)).content).toContain(
      "Second, as GitHub has it.",
    );
    expect(await rowState(guide.documentId)).not.toHaveProperty("takeFileAt");
  });

  it("keeps edits made after someone asked for GitHub's version, and holds the page again", async () => {
    const { database, guide } = await linkForReview();
    await edit(guide.documentId, "Second paragraph.", "Second, as we like it.");
    github.commit(
      guideWith((text) =>
        text.replace("Second paragraph.", "Second, as GitHub has it."),
      ),
    );
    expect(await sync(database.id)).toMatchObject({ conflicted: 1 });

    await markTakeFile(guide.documentId, await pageUpdatedAt(guide.documentId));
    await edit(guide.documentId, "First paragraph.", "First, written later.");
    const heldAgain = await sync(database.id);
    expect(heldAgain).toMatchObject({ updated: 0, conflicted: 1 });
    const { githubSyncChangedRows } =
      await import("./_github-source-freshness.js");
    expect(githubSyncChangedRows(heldAgain)).toBe(true);
    const kept = (await guidePage(database.id)).content;
    expect(kept).toContain("First, written later.");
    expect(kept).toContain("Second, as we like it.");
    const state = await rowState(guide.documentId);
    expect(state).toHaveProperty("conflict");
    expect(state).not.toHaveProperty("takeFile");
    expect(state).not.toHaveProperty("takeFileAt");
    expect(
      (await as(() => getDocument.run({ id: guide.documentId }))).source,
    ).toMatchObject({ syncState: "conflicted" });

    expect(
      await as(() => resolveConflict.run({ documentId: guide.documentId })),
    ).toMatchObject({ applied: true, pageStatus: "synced" });
    expect((await guidePage(database.id)).content).toContain(
      "Second, as GitHub has it.",
    );
  });

  it("keeps the first request's time when someone asks again", async () => {
    const { database, guide } = await linkForReview();
    await edit(guide.documentId, "Second paragraph.", "Second, as we like it.");
    github.commit(
      guideWith((text) =>
        text.replace("Second paragraph.", "Second, as GitHub has it."),
      ),
    );
    expect(await sync(database.id)).toMatchObject({ conflicted: 1 });

    await markTakeFile(guide.documentId, await pageUpdatedAt(guide.documentId));
    await edit(guide.documentId, "First paragraph.", "First, written later.");
    expect(
      await as(() => resolveConflict.run({ documentId: guide.documentId })),
    ).toMatchObject({ applied: false, pageStatus: "conflicted" });
    const kept = (await guidePage(database.id)).content;
    expect(kept).toContain("First, written later.");
    expect(kept).toContain("Second, as we like it.");
    expect(await rowState(guide.documentId)).not.toHaveProperty("takeFile");
  });

  it("dates a merged page after an edit saved since the sync began", async () => {
    const { database, guide } = await linkForReview();
    await edit(guide.documentId, "First paragraph.", "First, edited.");
    const later = new Date(Date.now() + 60_000).toISOString();
    await getDb()
      .update(schema.documents)
      .set({ updatedAt: later })
      .where(eq(schema.documents.id, guide.documentId));
    github.commit(
      guideWith((text) =>
        text.replace("Third paragraph.", "Third, from GitHub."),
      ),
    );

    expect(await sync(database.id)).toMatchObject({
      updated: 1,
      conflicted: 0,
    });
    const merged = await guidePage(database.id);
    expect(merged.content).toContain("First, edited.");
    expect(merged.content).toContain("Third, from GitHub.");
    expect(Date.parse(await pageUpdatedAt(guide.documentId))).toBeGreaterThan(
      Date.parse(later),
    );
  });

  it("lets someone ask again for GitHub's version while a request waits", async () => {
    const { database, guide } = await linkForReview();
    await edit(guide.documentId, "Second paragraph.", "Second, as we like it.");
    github.commit(
      guideWith((text) =>
        text.replace("Second paragraph.", "Second, as GitHub has it."),
      ),
    );
    expect(await sync(database.id)).toMatchObject({ conflicted: 1 });

    await markTakeFile(guide.documentId);
    expect(
      await as(() => resolveConflict.run({ documentId: guide.documentId })),
    ).toMatchObject({ applied: true });
    expect((await guidePage(database.id)).content).toContain(
      "Second, as GitHub has it.",
    );
  });

  it("tries a held page again at the next push after someone edits it", async () => {
    const { database, guide } = await linkForReview();
    await edit(guide.documentId, "Second paragraph.", "Second, as we like it.");
    const resolvedText = GUIDE.replace(
      "Second paragraph.",
      "Second, as GitHub has it.",
    );
    github.commit({ ...FILES, "docs/guide.md": resolvedText });
    expect(await sync(database.id)).toMatchObject({ conflicted: 1 });

    await edit(
      guide.documentId,
      "Second, as we like it.",
      "Second, as GitHub has it.",
    );
    github.commit({
      ...FILES,
      "docs/guide.md": resolvedText,
      "docs/faq.md": "# Questions\n\nAsk us anything.\n",
    });
    expect(await sync(database.id)).toMatchObject({
      updated: 2,
      conflicted: 0,
    });
    const state = await rowState(guide.documentId);
    expect(state).not.toHaveProperty("conflict");
    expect(state.blobSha).toBe(github.blobSha(resolvedText));
  });

  describe("on its live copy", () => {
    afterEach(async () => {
      await liveCopyPage.turnLiveCopyFlagsOff();
    });

    it("merges a push with edits through the live copy", async () => {
      const { database, guide } = await linkForReview();
      await liveCopyPage.putPageOnLiveCopy(guide.documentId, { seeded: true });
      expect(await liveBodyWriterGate(guide.documentId)).toEqual({
        writePath: "live_copy",
      });
      await edit(guide.documentId, "First paragraph.", "First, edited.");
      github.commit(
        guideWith((text) =>
          text.replace("Third paragraph.", "Third, from GitHub."),
        ),
      );

      expect(await sync(database.id)).toMatchObject({
        updated: 1,
        conflicted: 0,
      });
      const merged = await guidePage(database.id);
      expect(merged.content).toContain("First, edited.");
      expect(merged.content).toContain("Third, from GitHub.");
    });

    it("keeps typing between GitHub merge planning and the live commit in a titled toggle", async () => {
      const body = [
        "Outside.",
        "<empty-block/>",
        "<details open>",
        "<summary>Plan</summary>",
        "\tAlpha.",
        "\tDelta.",
        "</details>",
      ].join("\n");
      const files = guideWith(
        (text) => text.slice(0, text.indexOf("First paragraph.")) + body + "\n",
      );
      const { database, guide } = await linkForReview(files);
      expect(guide.content).toBe(body);
      await liveCopyPage.putPageOnLiveCopy(guide.documentId, { seeded: true });
      await edit(guide.documentId, "Outside.", "Local heading.");
      github.commit({
        ...files,
        "docs/guide.md": files["docs/guide.md"].replace(
          "Delta.",
          "From GitHub.",
        ),
      });

      const writer = await import("../server/live-copy/write.js");
      const commit = writer.editContentLiveCopy;
      const pending = vi
        .spyOn(writer, "editContentLiveCopy")
        .mockImplementationOnce(async (id, options) => {
          expect(id).toBe(guide.documentId);
          expect(options.edit).toBe("rebase-body");
          await edit(id, "Alpha.", "Typed while syncing.");
          return commit(id, options);
        });
      try {
        expect(await sync(database.id)).toMatchObject({
          updated: 1,
          conflicted: 0,
        });
        expect(pending).toHaveBeenCalled();
        expect((await guidePage(database.id)).content).toBe(
          body
            .replace("Outside.", "Local heading.")
            .replace("Alpha.", "Typed while syncing.")
            .replace("Delta.", "From GitHub."),
        );
      } finally {
        pending.mockRestore();
      }
    });

    it("holds a live page back when a push changes what people edited", async () => {
      const { database, guide } = await linkForReview();
      await liveCopyPage.putPageOnLiveCopy(guide.documentId, { seeded: true });
      await edit(
        guide.documentId,
        "Second paragraph.",
        "Second, as we like it.",
      );
      github.commit(
        guideWith((text) =>
          text.replace("Second paragraph.", "Second, as GitHub has it."),
        ),
      );

      expect(await sync(database.id)).toMatchObject({ conflicted: 1 });
      expect((await guidePage(database.id)).content).toContain(
        "Second, as we like it.",
      );
      expect(await liveBodyWriterGate(guide.documentId)).toEqual({
        writePath: "live_copy",
      });
    });

    it("keeps live edits made after someone asked for GitHub's version", async () => {
      const { database, guide } = await linkForReview();
      await liveCopyPage.putPageOnLiveCopy(guide.documentId, { seeded: true });
      await edit(
        guide.documentId,
        "Second paragraph.",
        "Second, as we like it.",
      );
      github.commit(
        guideWith((text) =>
          text.replace("Second paragraph.", "Second, as GitHub has it."),
        ),
      );
      expect(await sync(database.id)).toMatchObject({ conflicted: 1 });

      await markTakeFile(
        guide.documentId,
        await pageUpdatedAt(guide.documentId),
      );
      await edit(guide.documentId, "First paragraph.", "First, written later.");
      expect(await sync(database.id)).toMatchObject({
        updated: 0,
        conflicted: 1,
      });
      const kept = (await guidePage(database.id)).content;
      expect(kept).toContain("First, written later.");
      expect(kept).toContain("Second, as we like it.");
      expect(await rowState(guide.documentId)).not.toHaveProperty("takeFile");
      expect(await liveBodyWriterGate(guide.documentId)).toEqual({
        writePath: "live_copy",
      });
    });
  });
});
