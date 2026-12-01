import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { runWithRequestContext } from "@agent-native/core/server";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("./_local-file-documents.js", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("./_local-file-documents.js")>();
  return { ...original, isContentLocalFileMode: async () => false };
});
vi.mock("@agent-native/core/application-state", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@agent-native/core/application-state")
  >()),
  writeAppState: vi.fn().mockResolvedValue(undefined),
}));

const TEST_DB_PATH = join(
  tmpdir(),
  `content-full-width-${process.pid}-${Date.now()}.pglite`,
);
const OWNER = "full-width-owner@example.com";
const VIEWER = "full-width-viewer@example.com";

const person = { caller: "frontend" as const, userEmail: OWNER };
const agent = { caller: "mcp" as const, userEmail: OWNER };

let db: typeof import("../server/db/index.js");
let createDocument: typeof import("./create-document.js").default;
let getDocument: typeof import("./get-document.js").default;
let setFullWidth: typeof import("./set-document-full-width.js").default;
let duplicatePage: typeof import("./duplicate-page.js").default;

const as = <T>(userEmail: string, run: () => Promise<T>) =>
  runWithRequestContext({ userEmail, orgId: null }, run);

async function readFullWidth(userEmail: string, id: string) {
  const document = await as(userEmail, () =>
    getDocument.run({ id }, { caller: "frontend", userEmail }),
  );
  return (document as { fullWidth?: unknown }).fullWidth;
}

async function newPage(title: string) {
  return as(OWNER, () => createDocument.run({ title }));
}

beforeAll(async () => {
  process.env.DATABASE_URL = `pglite:${TEST_DB_PATH}`;
  db = await import("../server/db/index.js");
  createDocument = (await import("./create-document.js")).default;
  getDocument = (await import("./get-document.js")).default;
  setFullWidth = (await import("./set-document-full-width.js")).default;
  duplicatePage = (await import("./duplicate-page.js")).default;
  await (await import("../server/plugins/db.js")).default(undefined as any);
}, 60_000);

afterAll(() => {
  rmSync(TEST_DB_PATH, { force: true, recursive: true });
});

describe("set-document-full-width", () => {
  it("names the page it changes so every open copy redraws", () => {
    expect(
      setFullWidth.changeResource?.({ id: "doc-1" } as never, {} as never),
    ).toEqual({ resourceType: "document", resourceId: "doc-1" });
  });

  it("saves the layout on the page for everyone who can read it", async () => {
    const page = await newPage("Wide plans");
    await db
      .getDb()
      .insert(db.schema.documentShares)
      .values({
        id: `share-${page.id}`,
        resourceId: page.id,
        principalType: "user",
        principalId: VIEWER,
        role: "viewer",
        createdBy: OWNER,
        createdAt: new Date().toISOString(),
      });

    expect(await readFullWidth(OWNER, page.id)).toBe(false);

    await as(OWNER, () =>
      setFullWidth.run({ id: page.id, fullWidth: true }, person),
    );
    expect(await readFullWidth(OWNER, page.id)).toBe(true);
    expect(await readFullWidth(VIEWER, page.id)).toBe(true);

    await as(OWNER, () =>
      setFullWidth.run({ id: page.id, fullWidth: "off" } as never, person),
    );
    expect(await readFullWidth(VIEWER, page.id)).toBe(false);
  });

  it("refuses a viewer", async () => {
    const page = await newPage("Read only");
    await db
      .getDb()
      .insert(db.schema.documentShares)
      .values({
        id: `share-${page.id}`,
        resourceId: page.id,
        principalType: "user",
        principalId: VIEWER,
        role: "viewer",
        createdBy: OWNER,
        createdAt: new Date().toISOString(),
      });

    await expect(
      as(VIEWER, () =>
        setFullWidth.run(
          { id: page.id, fullWidth: true },
          { caller: "frontend", userEmail: VIEWER },
        ),
      ),
    ).rejects.toThrow();
    expect(await readFullWidth(OWNER, page.id)).toBe(false);
  });

  it("refuses agents on a page they may not edit, and still lets a person", async () => {
    const page = await newPage("Locked");
    await db
      .getDb()
      .update(db.schema.documents)
      .set({ agentTextLocked: 1 })
      .where(eq(db.schema.documents.id, page.id));

    await expect(
      as(OWNER, () =>
        setFullWidth.run({ id: page.id, fullWidth: true }, agent),
      ),
    ).rejects.toMatchObject({ errorCode: "AGENT_TEXT_LOCKED" });
    expect(await readFullWidth(OWNER, page.id)).toBe(false);

    await as(OWNER, () =>
      setFullWidth.run({ id: page.id, fullWidth: true }, person),
    );
    expect(await readFullWidth(OWNER, page.id)).toBe(true);
  });

  it("keeps the layout on a duplicate", async () => {
    const page = await newPage("Wide source");
    await as(OWNER, () =>
      setFullWidth.run({ id: page.id, fullWidth: true }, person),
    );

    const copy = await as(OWNER, () =>
      duplicatePage.run({ documentId: page.id }),
    );

    expect(await readFullWidth(OWNER, copy.id)).toBe(true);
  });
});
