import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { ActionRunContext } from "@agent-native/core/action";
import { runWithRequestContext } from "@agent-native/core/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const TEST_DB_PATH = join(
  tmpdir(),
  `content-get-document-paging-${process.pid}-${Date.now()}.pglite`,
);
const OWNER = "paging-owner@example.com";

let getDb: typeof import("../server/db/index.js").getDb;
let schema: typeof import("../server/db/schema.js");
let getDocumentAction: typeof import("./get-document.js").default;

beforeAll(async () => {
  process.env.DATABASE_URL = `pglite:${TEST_DB_PATH}`;
  const dbModule = await import("../server/db/index.js");
  getDb = dbModule.getDb;
  schema = dbModule.schema;
  getDocumentAction = (await import("./get-document.js")).default;
  await (await import("../server/plugins/db.js")).default(undefined as never);
}, 60000);

afterAll(() => {
  rmSync(TEST_DB_PATH, { force: true, recursive: true });
});

function longBody(sections: number): string {
  const lines: string[] = ["# Handbook"];
  for (let section = 1; section <= sections; section++) {
    lines.push(`## Chapter ${section}`);
    for (let paragraph = 1; paragraph <= 4; paragraph++) {
      lines.push(
        `Paragraph ${paragraph} of chapter ${section}. ${"Sentences that fill the page. ".repeat(40)}`,
      );
    }
  }
  return lines.join("\n");
}

async function addPage(id: string, content: string) {
  const timestamp = new Date().toISOString();
  await getDb().insert(schema.documents).values({
    id,
    parentId: null,
    ownerEmail: OWNER,
    orgId: null,
    title: id,
    description: "",
    content,
    visibility: "private",
    createdAt: timestamp,
    updatedAt: timestamp,
  });
}

function read(
  id: string,
  caller: ActionRunContext["caller"],
  options: { offset?: number; maxResultChars?: number } = {},
) {
  return runWithRequestContext({ userEmail: OWNER }, () =>
    getDocumentAction.run(
      {
        id,
        ...(options.offset !== undefined ? { offset: options.offset } : {}),
      },
      {
        caller,
        userEmail: OWNER,
        ...(options.maxResultChars !== undefined
          ? { maxResultChars: options.maxResultChars }
          : {}),
      },
    ),
  );
}

const size = (value: unknown) => JSON.stringify(value, null, 2).length;

describe("get-document paging", () => {
  it("gives an agent a long body in pages within 50,000 characters, and the editor the whole body", async () => {
    const body = longBody(100);
    expect(body.length).toBeGreaterThan(300_000);
    await addPage("paging-long", body);

    const editor = await read("paging-long", "frontend");
    expect(editor.content).toBe(body);
    expect(editor).not.toHaveProperty("contentPage");
    expect(editor).not.toHaveProperty("headings");

    const first = await read("paging-long", "mcp");
    expect(size(first)).toBeLessThanOrEqual(50_000);
    expect(body.startsWith(first.content)).toBe(true);
    expect(first.content.length).toBeLessThan(body.length);
    expect(first.headings?.[0]).toEqual({
      level: 1,
      text: "Handbook",
      offset: 0,
    });
    expect(first.headings).toHaveLength(101);
    expect(first.revision).toBe(editor.revision);
    expect(first.contentHash).toBe(editor.contentHash);

    let text = first.content;
    let page = first;
    while (page.contentPage?.nextOffset !== undefined) {
      page = await read("paging-long", "mcp", {
        offset: page.contentPage.nextOffset,
      });
      expect(size(page)).toBeLessThanOrEqual(50_000);
      expect(page.revision).toBe(editor.revision);
      expect(page).not.toHaveProperty("headings");
      text += page.content;
    }
    expect(text).toBe(body);
  });

  it("reads from a heading's offset", async () => {
    const body = longBody(100);
    await addPage("paging-heading", body);
    const first = await read("paging-heading", "mcp");
    const chapter = first.headings?.find(({ text }) => text === "Chapter 90");
    if (!chapter) throw new Error("No Chapter 90 heading.");

    const page = await read("paging-heading", "mcp", {
      offset: chapter.offset,
    });
    expect(page.content.startsWith("## Chapter 90\n")).toBe(true);
    expect(page.contentPage?.offset).toBe(chapter.offset);
  });

  it("pages every caller whose reader is a model, within the agent loop's own limit", async () => {
    const body = longBody(30);
    await addPage("paging-callers", body);
    for (const caller of ["mcp", "tool", "webmcp", "a2a"] as const) {
      const page = await read("paging-callers", caller);
      expect(page.contentPage?.nextOffset).toBeGreaterThan(0);
    }
    for (const caller of ["frontend", "cli", "automation"] as const) {
      expect((await read("paging-callers", caller)).content).toBe(body);
    }

    const small = await read("paging-callers", "tool", {
      maxResultChars: 20_000,
    });
    expect(size(small)).toBeLessThanOrEqual(20_000);
    expect(small.contentPage?.note).toContain("within 20000 characters");
  });

  it("returns a body that fits as before, with no paging fields", async () => {
    await addPage("paging-short", "# Short\nOne line.");
    const page = await read("paging-short", "mcp");
    expect(page.content).toBe("# Short\nOne line.");
    expect(page).not.toHaveProperty("contentPage");
    expect(page).not.toHaveProperty("headings");
  });

  it("refuses an offset past the end of the body", async () => {
    await addPage("paging-offset", "# Short\nOne line.");
    await expect(read("paging-offset", "mcp", { offset: 500 })).rejects.toThrow(
      /past the end of the body/,
    );
  });
});
