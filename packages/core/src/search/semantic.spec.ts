import { pgTable, text } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";

import { createMemorySearchVectorStore } from "./memory-vector-store.js";
import {
  MAX_SEMANTIC_CHUNK_LIMIT,
  registerSearchableResource,
  unregisterSearchableResource,
} from "./registry.js";
import {
  semanticAudienceId,
  semanticChunkLimitFor,
  semanticChunks,
  semanticSearcherAudienceIds,
  semanticVectorStoreMigration,
} from "./semantic.js";

const exec = {} as never;

describe("semanticChunks", () => {
  it("leads every chunk with the title and summary", () => {
    expect(
      semanticChunks({
        id: "a",
        title: "Refunds",
        summary: "How money comes back",
        body: "Ask support. They reply within a day.",
      }),
    ).toEqual([
      "Refunds\nHow money comes back\nAsk support. They reply within a day.",
    ]);
  });

  it("cuts long text at sentence ends into chunks of about 1,200 characters", () => {
    const sentence = `${"word ".repeat(59)}end.`;
    const chunks = semanticChunks({
      id: "a",
      title: "T",
      body: Array.from({ length: 10 }, () => sentence).join(" "),
    });
    expect(chunks.length).toBe(3);
    for (const chunk of chunks) {
      const text = chunk.slice("T\n".length);
      expect(text.length).toBeLessThanOrEqual(1_200);
      expect(text.endsWith("end.")).toBe(true);
    }
  });

  it("cuts a sentence longer than a chunk, and keeps at most 12 chunks", () => {
    const chunks = semanticChunks({
      id: "a",
      title: "T",
      body: "x".repeat(20_000),
    });
    expect(chunks.length).toBe(12);
    expect(chunks.every((chunk) => chunk.length <= "T\n".length + 1_200)).toBe(
      true,
    );
  });

  it("keeps as many chunks as a registration's limit asks for", () => {
    const document = { id: "a", title: "T", body: "x".repeat(60_000) };
    expect(semanticChunks(document, 40)).toHaveLength(40);
    expect(semanticChunks(document, 1)).toHaveLength(1);
    expect(semanticChunks(document)).toHaveLength(12);
  });

  it("cuts a long title and summary to 400 characters in every chunk", () => {
    const chunks = semanticChunks({
      id: "a",
      title: "Notes",
      summary: "s".repeat(50_000),
      body: "x".repeat(2_400),
    });
    expect(chunks).toEqual([
      `Notes\n${"s".repeat(394)}\n${"x".repeat(1_200)}`,
      `Notes\n${"s".repeat(394)}\n${"x".repeat(1_200)}`,
    ]);
    expect(
      semanticChunks({ id: "a", title: "t".repeat(5_000), body: "" }),
    ).toEqual(["t".repeat(400)]);
  });

  it("embeds a page with only a title, and nothing for an empty page", () => {
    expect(semanticChunks({ id: "a", title: "Roadmap", body: "  " })).toEqual([
      "Roadmap",
    ]);
    expect(semanticChunks({ id: "a", title: " ", body: "" })).toEqual([]);
  });
});

describe("audiences", () => {
  it("files a resource under its organization, else its owner", () => {
    expect(semanticAudienceId({ orgId: "o1", ownerEmail: "A@x.com" })).toBe(
      "org:o1",
    );
    expect(semanticAudienceId({ orgId: null, ownerEmail: " A@X.com " })).toBe(
      "user:a@x.com",
    );
    expect(semanticAudienceId({})).toBe(null);
    expect(semanticAudienceId(undefined)).toBe(null);
  });

  it("lets a searcher match their own pages and their organizations'", () => {
    expect(
      semanticSearcherAudienceIds({
        userEmail: "Me@X.com",
        orgIds: ["o1", " ", "o2", "o1"],
      }),
    ).toEqual(["user:me@x.com", "org:o1", "org:o2"]);
    expect(semanticSearcherAudienceIds({ orgIds: [] })).toEqual([]);
  });
});

describe("the in-memory vector store", () => {
  it("returns the closest vectors among the audiences given, closest first", async () => {
    const store = createMemorySearchVectorStore();
    await store.upsert(exec, {
      embeddingSetId: "set",
      dimensions: 2,
      audienceIds: ["org:a"],
      entries: [
        { key: "near", vector: [1, 0.1] },
        { key: "far", vector: [0, 1] },
      ],
    });
    await store.upsert(exec, {
      embeddingSetId: "set",
      dimensions: 2,
      audienceIds: ["org:b"],
      entries: [{ key: "other-org", vector: [1, 0] }],
    });
    const hits = await store.query(exec, {
      embeddingSetId: "set",
      dimensions: 2,
      vector: [1, 0],
      audienceIds: ["org:a"],
      limit: 10,
    });
    expect(hits.map((hit) => hit.key)).toEqual(["near", "far"]);

    await store.removeAudience(exec, { dimensions: 2, audienceId: "org:a" });
    expect(store.keys()).toEqual(["other-org"]);
  });
});

describe("semanticVectorStoreMigration", () => {
  it("makes the meaning lane's table at the built-in families' size", async () => {
    const sent: string[] = [];
    const release = {
      async execute(input: string | { sql: string }) {
        const sql = typeof input === "string" ? input : input.sql;
        sent.push(sql.trim());
        return {
          rows: sql.includes("pg_available_extensions") ? [{ present: 1 }] : [],
          rowsAffected: 0,
        };
      },
    };
    const migration = semanticVectorStoreMigration({
      version: 140,
      name: "search-vectors-1024",
    });
    expect(migration).toMatchObject({
      version: 140,
      name: "search-vectors-1024",
    });
    await migration.run?.(release as never);
    expect(sent).toContainEqual(
      expect.stringContaining(
        "CREATE TABLE IF NOT EXISTS search_vectors_1024 (",
      ),
    );
  });
});

describe("a registration's chunk limit", () => {
  const table = pgTable("chunk_limit_notes", { id: text("id").primaryKey() });
  const register = (semanticChunkLimit: number) =>
    registerSearchableResource({
      app: "chunk-limits",
      type: "note",
      table,
      idColumn: table.id,
      version: 1,
      semantic: true,
      semanticChunkLimit,
      load: async () => [],
    });

  it("takes a whole number from 1 to the most allowed", () => {
    try {
      expect(register(1).semanticChunkLimit).toBe(1);
      expect(register(MAX_SEMANTIC_CHUNK_LIMIT).semanticChunkLimit).toBe(
        MAX_SEMANTIC_CHUNK_LIMIT,
      );
    } finally {
      unregisterSearchableResource("chunk-limits", "note");
    }
  });

  it("refuses anything else", () => {
    for (const limit of [0, -3, 2.5, MAX_SEMANTIC_CHUNK_LIMIT + 1]) {
      expect(() => register(limit)).toThrow(/semanticChunkLimit/);
    }
  });
});

describe("how many chunks of a resource a model embeds", () => {
  const raised = { semanticChunkLimit: 160 };
  const budget = (capacity: number) => ({
    documentBudget: {
      scope: { providerId: "fake", tenantId: "space", connectionId: "key" },
      policy: { capacity, windowMs: 60_000 },
    },
  });

  it("keeps a registration's limit when it doesn't raise the default, whatever the model", () => {
    expect(semanticChunkLimitFor({}, { inputsPerRequest: 1 })).toBe(12);
    expect(semanticChunkLimitFor({ semanticChunkLimit: 5 }, budget(1))).toBe(5);
  });

  it("keeps a raised limit the model's budget has room for in one window", () => {
    // Builder's text model: 32 chunks a call, 20 calls a minute.
    expect(semanticChunkLimitFor(raised, budget(20))).toBe(160);
    expect(
      semanticChunkLimitFor(
        { semanticChunkLimit: MAX_SEMANTIC_CHUNK_LIMIT },
        {},
      ),
    ).toBe(MAX_SEMANTIC_CHUNK_LIMIT);
  });

  it("holds a raised limit to what one window of the budget sends", () => {
    // Two calls a minute, as Builder's image model allows.
    expect(semanticChunkLimitFor(raised, budget(2))).toBe(64);
  });

  it("embeds the default with a model that takes one input a call", () => {
    expect(semanticChunkLimitFor(raised, { inputsPerRequest: 1 })).toBe(12);
  });
});
