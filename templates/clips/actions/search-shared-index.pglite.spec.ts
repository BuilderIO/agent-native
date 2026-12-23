// guard:allow-unscoped — isolated PostgreSQL-compatible fixtures.
import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { getDbExec } from "@agent-native/core/db";
import type { EmbeddingFamily } from "@agent-native/core/embeddings";
import { ensureReviewTables } from "@agent-native/core/review";
import {
  configureSemanticSearch,
  drainSemanticIndex,
  forgetSemanticSearchForOrg,
  prepareSearchIndex,
  requeueSemanticSearchForOrg,
  writeSemanticSearchSetting,
} from "@agent-native/core/search";
import { runWithRequestContext } from "@agent-native/core/server";
import { createMemorySearchVectorStore } from "@agent-native/core/testing";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const TEST_DB_PATH = join(
  tmpdir(),
  `clips-search-index-${process.pid}-${Date.now()}.pglite`,
);
const ORG = "org-search";
const READER = "reader@search.example";
const OWNER = "owner@search.example";

const CONCEPTS = [
  ["refund", "refunds", "money", "reimbursed", "reimburse"],
  ["vacation", "holiday", "holidays", "pto"],
  ["hiring", "recruiting", "candidates", "interview"],
  ["canoe", "canoes", "paddle", "kayak"],
];

const family: EmbeddingFamily = {
  id: "fake-concepts",
  provider: "fake",
  model: "fake-concepts-1",
  version: "1",
  dimensions: CONCEPTS.length + 2,
  minSimilarity: 0.3,
  async embed(inputs, purpose) {
    return inputs.map((input) => {
      const words = (input.text ?? "").toLowerCase().split(/[^a-z]+/);
      return [
        ...CONCEPTS.map(
          (group) => words.filter((word) => group.includes(word)).length,
        ),
        purpose === "query" ? 0 : 0.01,
        purpose === "query" ? 0.01 : 0,
      ];
    });
  },
};

const store = createMemorySearchVectorStore();

type SearchRow = { id: string } & Record<string, unknown>;
type SearchResult = {
  results: SearchRow[];
  meetings: SearchRow[];
  semanticSearch: unknown;
};
type Runnable = {
  run: (args: Record<string, unknown>, ctx?: unknown) => Promise<SearchResult>;
};
let searchRecordings: Runnable;
let searchMeetings: Runnable;
let dbModule: typeof import("../server/db/index.js");
let indexes: typeof import("../server/db/search.js");

const segment = (startMs: number, text: string) => ({
  startMs,
  endMs: startMs + 5_000,
  text,
});

async function addRecording(
  id: string,
  values: {
    title: string;
    description?: string;
    ownerEmail?: string;
    visibility?: "private" | "org" | "public";
    password?: string | null;
    trashedAt?: string | null;
    updatedAt?: string;
    transcript?: Array<{ startMs: number; endMs: number; text: string }>;
  },
) {
  const { getDb, schema } = dbModule;
  const owner = values.ownerEmail ?? READER;
  const updatedAt = values.updatedAt ?? "2026-12-01T12:00:00.000Z";
  await getDb()
    .insert(schema.recordings)
    .values({
      id,
      organizationId: "workspace-search",
      orgId: ORG,
      ownerEmail: owner,
      visibility: values.visibility ?? "org",
      title: values.title,
      description: values.description ?? "",
      kind: "video",
      password: values.password ?? null,
      trashedAt: values.trashedAt ?? null,
      createdAt: updatedAt,
      updatedAt,
    } as never);
  if (values.transcript) {
    await getDb()
      .insert(schema.recordingTranscripts)
      .values({
        recordingId: id,
        ownerEmail: owner,
        segmentsJson: JSON.stringify(values.transcript),
        fullText: values.transcript.map((s) => s.text).join(" "),
        status: "ready",
        createdAt: updatedAt,
        updatedAt,
      } as never);
  }
}

async function addMeeting(
  id: string,
  values: {
    title: string;
    summaryMd?: string;
    recordingId?: string;
    ownerEmail?: string;
    visibility?: "private" | "org";
    scheduledStart?: string;
  },
) {
  const { getDb, schema } = dbModule;
  await getDb()
    .insert(schema.meetings)
    .values({
      id,
      title: values.title,
      summaryMd: values.summaryMd ?? "",
      recordingId: values.recordingId ?? null,
      ownerEmail: values.ownerEmail ?? READER,
      orgId: ORG,
      visibility: values.visibility ?? "private",
      scheduledStart: values.scheduledStart ?? "2026-12-01T15:00:00.000Z",
      createdAt: "2026-12-01T15:00:00.000Z",
      updatedAt: "2026-12-01T15:00:00.000Z",
    } as never);
}

async function indexEverything() {
  for (const registration of [
    indexes.recordingSearchIndex,
    indexes.transcriptSearchIndex,
    indexes.meetingSearchIndex,
  ]) {
    expect(
      await prepareSearchIndex(registration, { budgetMs: 30_000 }),
    ).toMatchObject({ ready: true });
  }
  for (let pass = 0; pass < 2; pass += 1) {
    for (const registration of [
      indexes.recordingSearchIndex,
      indexes.transcriptSearchIndex,
      indexes.meetingSearchIndex,
    ]) {
      await drainSemanticIndex(registration, Date.now() + 30_000);
    }
    await getDbExec().execute(
      `UPDATE app_resource_changes SET changed_at = changed_at - interval '5 minutes', available_at = LEAST(available_at, now())
       WHERE consumer = 'search-embeddings'`,
    );
  }
}

function asUser<T>(userEmail: string, run: () => Promise<T>): Promise<T> {
  return runWithRequestContext({ userEmail, orgId: ORG }, run);
}

function findRecordings(
  userEmail: string,
  query: string,
  options: { mode?: "hybrid" | "words"; caller?: string; limit?: number } = {},
) {
  return asUser(userEmail, () =>
    searchRecordings.run(
      { query, limit: options.limit ?? 30, mode: options.mode ?? "hybrid" },
      { userEmail, caller: options.caller ?? "frontend" },
    ),
  );
}

function findMeetings(userEmail: string, query: string, limit = 30) {
  return asUser(userEmail, () =>
    searchMeetings.run(
      { query, limit, includeTrashed: false, mode: "hybrid" },
      { caller: "frontend" },
    ),
  );
}

const ids = (result: { results: Array<{ id: string }> }) =>
  result.results.map((row) => row.id);

beforeAll(async () => {
  process.env.DATABASE_URL = `pglite:${TEST_DB_PATH}`;
  dbModule = await import("../server/db/index.js");
  indexes = await import("../server/db/search.js");
  searchRecordings = (await import("./search-recordings.js")).default as never;
  searchMeetings = (await import("./search-meetings.js")).default as never;
  const dbPlugin = (await import("../server/plugins/db.js")).default;
  await dbPlugin(undefined as never);
  await ensureReviewTables();
  await getDbExec().execute(`CREATE TABLE IF NOT EXISTS organizations (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, created_by TEXT NOT NULL,
    created_at BIGINT NOT NULL, identity_authority TEXT, identity_id TEXT
  )`);
  await getDbExec().execute(`CREATE TABLE IF NOT EXISTS org_members (
    id TEXT PRIMARY KEY, org_id TEXT NOT NULL, email TEXT NOT NULL,
    role TEXT NOT NULL, joined_at BIGINT NOT NULL,
    federation_removal_pending_at BIGINT
  )`);
  await getDbExec().execute({
    sql: `INSERT INTO organizations (id, name, created_by, created_at)
      VALUES (?, 'Search org', ?, 0) ON CONFLICT DO NOTHING`,
    args: [ORG, OWNER],
  });
  for (const email of [READER, OWNER]) {
    await getDbExec().execute({
      sql: `INSERT INTO org_members (id, org_id, email, role, joined_at)
        VALUES (?, ?, ?, 'member', 0) ON CONFLICT DO NOTHING`,
      args: [`member-${email}`, ORG, email],
    });
  }
  configureSemanticSearch({
    vectorStore: store,
    resolveEmbeddingFamily: async () => family,
  });

  await addRecording("rec-zeppelin", {
    title: "Quarterly planning",
    transcript: [
      segment(0, "Hello everyone, thanks for joining."),
      segment(1_800_000, "The zeppelin budget needs another look."),
      segment(1_900_000, "Let's wrap up."),
    ],
  });
  await addRecording("rec-review-colleague", {
    title: "Design review notes",
    ownerEmail: OWNER,
    updatedAt: "2026-12-10T12:00:00.000Z",
  });
  await addRecording("rec-review-own", {
    title: "Design review notes",
    updatedAt: "2026-11-10T12:00:00.000Z",
  });
  await addRecording("rec-review-watched", {
    title: "Design review notes",
    ownerEmail: OWNER,
    updatedAt: "2026-10-10T12:00:00.000Z",
  });
  await addRecording("rec-review-private", {
    title: "Design review notes",
    ownerEmail: OWNER,
    visibility: "private",
    updatedAt: "2026-12-12T12:00:00.000Z",
  });
  await dbModule
    .getDb()
    .insert(dbModule.schema.recordingViewers)
    .values({
      id: "view-1",
      recordingId: "rec-review-watched",
      viewerEmail: READER,
      firstViewedAt: "2026-12-11T12:00:00.000Z",
      lastViewedAt: "2026-12-11T12:00:00.000Z",
    } as never);
  await addRecording("rec-refunds", {
    title: "Support sync",
    transcript: [segment(0, "Customers get reimbursed within a week.")],
  });
  await addRecording("rec-refunds-private", {
    title: "Finance sync",
    ownerEmail: OWNER,
    visibility: "private",
    transcript: [segment(0, "Refunds over the limit need approval.")],
  });
  const filler = Array.from({ length: 40 }, (_, index) =>
    segment(index * 60_000, `${"status ".repeat(200)}done.`),
  );
  await addRecording("rec-long-call", {
    title: "Team sync",
    transcript: [
      ...filler,
      segment(
        2_700_000,
        "Everyone agreed the holiday calendar moves to March.",
      ),
    ],
  });
  await addRecording("rec-protected", {
    title: "Public walkthrough",
    ownerEmail: OWNER,
    visibility: "public",
    password: "fake-password-digest",
    transcript: [segment(0, "The lighthouse launch is secret.")],
  });
  await dbModule
    .getDb()
    .insert(dbModule.schema.recordingViewers)
    .values({
      id: "view-2",
      recordingId: "rec-protected",
      viewerEmail: READER,
      lastViewedAt: "2026-12-11T12:00:00.000Z",
    } as never);
  await addRecording("rec-trashed-own", {
    title: "Old marmalade demo",
    trashedAt: "2026-12-01T00:00:00.000Z",
  });
  await addRecording("rec-trashed-colleague", {
    title: "Old marmalade pitch",
    ownerEmail: OWNER,
    trashedAt: "2026-12-01T00:00:00.000Z",
  });
  await addMeeting("meeting-zeppelin", {
    title: "Planning call",
    recordingId: "rec-zeppelin",
  });
  await addMeeting("meeting-refunds", {
    title: "Support weekly",
    summaryMd: "We agreed customers get reimbursed faster.",
  });
  await addMeeting("meeting-refunds-private", {
    title: "Finance weekly",
    summaryMd: "Refunds over the limit need approval.",
    ownerEmail: OWNER,
  });

  for (let n = 1; n <= 21; n += 1) {
    const day = String(n).padStart(2, "0");
    await addRecording(`rec-quokka-${n}`, {
      title: `Quokka sync ${n}`,
      updatedAt: `2026-10-${day}T12:00:00.000Z`,
      transcript: [
        segment(
          0,
          n === 1 ? "Nothing else to add." : "We will yodel at the offsite.",
        ),
      ],
    });
    await addMeeting(`meeting-quokka-${n}`, {
      title: `Quokka review ${n}`,
      recordingId: `rec-quokka-${n}`,
      scheduledStart: `2026-10-${day}T15:00:00.000Z`,
    });
    await addMeeting(`meeting-canoe-${n}`, {
      title: `Boathouse ${n}`,
      summaryMd: "We bought another canoe.",
    });
  }

  await indexEverything();
}, 180_000);

afterAll(() => {
  rmSync(TEST_DB_PATH, { force: true, recursive: true });
});

describe("recording search through the core index", () => {
  it("finds a word said mid-call and opens at the moment it was said", async () => {
    const result = await findRecordings(READER, "zeppelin");
    expect(result.semanticSearch).toEqual({ status: "used" });
    expect(result.results[0]).toMatchObject({
      id: "rec-zeppelin",
      matchType: "transcript",
      matchMs: 1_800_000,
      matchPanel: "transcript",
      snippet: expect.stringContaining("zeppelin"),
    });
  });

  it("matches every word anywhere in a transcript, not only side by side", async () => {
    const result = await findRecordings(READER, "budget zeppelin", {
      mode: "words",
    });
    expect(ids(result)).toEqual(["rec-zeppelin"]);
    expect(result.semanticSearch).toEqual({
      status: "skipped",
      reason: "words-mode",
    });
  });

  it("puts the reader's own and recently watched recordings first among equal matches", async () => {
    const result = await findRecordings(READER, "design review", {
      mode: "words",
    });
    expect(ids(result)).toEqual([
      "rec-review-watched",
      "rec-review-own",
      "rec-review-colleague",
    ]);
  });

  it("finds a recording by meaning, only where the reader may open it", async () => {
    const reader = await findRecordings(READER, "how do I get my money back");
    expect(reader.semanticSearch).toEqual({ status: "used" });
    expect(reader.results).toEqual([
      expect.objectContaining({
        id: "rec-refunds",
        matchType: "meaning",
        matchedBy: "meaning",
        matchMs: null,
      }),
    ]);

    const owner = await findRecordings(OWNER, "how do I get my money back");
    expect(ids(owner)).toContain("rec-refunds-private");
  });

  it("finds something said 45 minutes into a call by meaning", async () => {
    const result = await findRecordings(READER, "when is vacation");
    expect(ids(result)).toEqual(["rec-long-call"]);
    expect(result.results[0]).toMatchObject({ matchedBy: "meaning" });
  });

  it("keeps a protected public recording's transcript from everyone but its owner", async () => {
    const agent = await findRecordings(READER, "lighthouse", {
      caller: "mcp",
    });
    expect(ids(agent)).toEqual([]);
    expect(JSON.stringify(agent.results)).not.toContain("lighthouse launch");
    expect(
      ids(await findRecordings(READER, "walkthrough", { caller: "mcp" })),
    ).toEqual(["rec-protected"]);
    expect(ids(await findRecordings(OWNER, "lighthouse"))).toEqual([
      "rec-protected",
    ]);
  });

  it("searches the reader's own Trash but no one else's", async () => {
    expect(ids(await findRecordings(READER, "marmalade"))).toEqual([
      "rec-trashed-own",
    ]);
  });

  it("answers by words alone, saying why, when an operator asks for exact words", async () => {
    const result = await findRecordings(READER, '"zeppelin budget"');
    expect(ids(result)).toEqual(["rec-zeppelin"]);
    expect(result.semanticSearch).toEqual({
      status: "skipped",
      reason: "operators",
    });
  });

  it("leaves out a recording whose readable text holds an excluded word", async () => {
    expect(ids(await findRecordings(READER, "planning"))).toContain(
      "rec-zeppelin",
    );
    expect(
      ids(await findRecordings(READER, "planning -zeppelin")),
    ).not.toContain("rec-zeppelin");
    expect(
      ids(
        await findRecordings(READER, "walkthrough -lighthouse", {
          caller: "mcp",
        }),
      ),
    ).toEqual(["rec-protected"]);
    expect(ids(await findRecordings(OWNER, "walkthrough -lighthouse"))).toEqual(
      [],
    );
  });

  it("leaves out excluded recordings before choosing the best matches", async () => {
    expect(
      ids(await findRecordings(READER, "quokka -yodel", { limit: 5 })),
    ).toEqual(["rec-quokka-1"]);
  });

  it("answers by words alone, saying so, when the organization turns meaning off", async () => {
    await writeSemanticSearchSetting(ORG, { enabled: false, updatedBy: OWNER });
    await forgetSemanticSearchForOrg(ORG);
    try {
      const question = await findRecordings(READER, "when is vacation");
      expect(question.semanticSearch).toEqual({ status: "off" });
      expect(question.results).toEqual([]);
      expect(ids(await findRecordings(READER, "holiday"))).toEqual([
        "rec-long-call",
      ]);
    } finally {
      await writeSemanticSearchSetting(ORG, {
        enabled: true,
        updatedBy: OWNER,
      });
      await requeueSemanticSearchForOrg(ORG);
      await indexEverything();
    }
  });
});

describe("meeting search through the core index", () => {
  it("finds a meeting by a word in its recording's transcript", async () => {
    const result = await findMeetings(READER, "zeppelin");
    expect(result.meetings[0]).toMatchObject({
      id: "meeting-zeppelin",
      matchType: "transcript",
      snippet: expect.stringContaining("zeppelin"),
    });
  });

  it("leaves out a meeting whose readable transcript holds an excluded word", async () => {
    const found = async (query: string) =>
      (await findMeetings(READER, query)).meetings.map(
        (meeting: { id: string }) => meeting.id,
      );
    expect(await found("planning")).toContain("meeting-zeppelin");
    expect(await found("planning -zeppelin")).not.toContain("meeting-zeppelin");
  });

  it("leaves out excluded meetings before choosing the best matches", async () => {
    const result = await findMeetings(READER, "quokka -yodel", 5);
    expect(
      result.meetings.map((meeting: { id: string }) => meeting.id),
    ).toEqual(["meeting-quokka-1"]);
  });

  it("says there are more meetings when it leaves out weaker meaning matches", async () => {
    const result = (await findMeetings(
      READER,
      "where do we keep the paddle",
    )) as SearchResult & { hasMore: boolean };
    expect(result.semanticSearch).toEqual({ status: "used" });
    expect(result.meetings).toHaveLength(20);
    expect(result.hasMore).toBe(true);
  });

  it("finds a meeting by meaning, only where the reader may open it", async () => {
    const result = await findMeetings(READER, "how do I get my money back");
    expect(result.semanticSearch).toEqual({ status: "used" });
    const found = result.meetings.map((meeting: { id: string }) => meeting.id);
    expect(found).toContain("meeting-refunds");
    expect(found).not.toContain("meeting-refunds-private");
    expect(
      result.meetings.find(
        (meeting: { id: string }) => meeting.id === "meeting-refunds",
      ),
    ).toMatchObject({ matchType: "meaning", matchedBy: "meaning" });
  });
});
