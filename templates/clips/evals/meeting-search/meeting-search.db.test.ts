// guard:allow-unscoped — isolated PostgreSQL-compatible fixtures.
import { createHash } from "node:crypto";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { getDbExec } from "@agent-native/core/db";
import type { EmbeddingFamily } from "@agent-native/core/embeddings";
import { ensureReviewTables } from "@agent-native/core/review";
import {
  configureSemanticSearch,
  drainSemanticIndex,
  prepareSearchIndex,
} from "@agent-native/core/search";
import { runWithRequestContext } from "@agent-native/core/server";
import { createMemorySearchVectorStore } from "@agent-native/core/testing";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { CASES } from "./cases.js";
import { FILLER, MEETINGS, SEGMENT_MS } from "./corpus.js";

/*
 * Meeting search eval: judged questions over invented meetings, asked
 * through the real search-recordings and search-meetings actions with
 * OpenAI's text-embedding-3-small at 1,024 dimensions, the model and floor
 * meaning search uses on Builder's gateway. See README.md.
 */

const RUN = process.env.CLIPS_SEARCH_EVAL === "1";
const MODEL = "text-embedding-3-small";
const DIMENSIONS = 1024;
/** The gateway text model's similarity floor. */
const MIN_SIMILARITY = 0.22;
/** Cases whose meeting must be in the top three. */
const REQUIRED_TOP3 = 18;

const TEST_DB_PATH = join(
  tmpdir(),
  `clips-meeting-search-eval-${process.pid}-${Date.now()}.pglite`,
);
const ORG = "org-brightwater";
const OWNER = "owner@brightwater.example";

const textKey = (text: string) =>
  createHash("sha256").update(text).digest("hex");

/**
 * Vectors recorded elsewhere, so the machine running the eval needs no key:
 * `{ model, dimensions, vectors: { [sha256 of text]: number[] } }`.
 */
function recordedVectors(): Map<string, number[]> | null {
  const path = process.env.CLIPS_SEARCH_EVAL_VECTORS;
  if (!path) return null;
  const file = JSON.parse(readFileSync(path, "utf8")) as {
    model: string;
    dimensions: number;
    vectors: Record<string, number[]>;
  };
  if (file.model !== MODEL || file.dimensions !== DIMENSIONS) {
    throw new Error(
      `Recorded vectors are ${file.model} at ${file.dimensions}, not ${MODEL} at ${DIMENSIONS}.`,
    );
  }
  return new Map(Object.entries(file.vectors));
}

/** OpenAI with OPENAI_API_KEY, or OpenRouter with OPENROUTER_API_KEY. */
function liveProvider() {
  const openai = process.env.OPENAI_API_KEY?.trim();
  if (openai)
    return { url: "https://api.openai.com/v1", key: openai, model: MODEL };
  const openrouter = process.env.OPENROUTER_API_KEY?.trim();
  if (openrouter)
    return {
      url: "https://openrouter.ai/api/v1",
      key: openrouter,
      model: `openai/${MODEL}`,
    };
  return null;
}

const missing = new Set<string>();
let embedCalls = 0;

function evalFamily(): EmbeddingFamily {
  const recorded = recordedVectors();
  const provider = recorded ? null : liveProvider();
  if (!recorded && !provider) {
    throw new Error(
      "The meeting search eval needs CLIPS_SEARCH_EVAL_VECTORS, OPENAI_API_KEY or OPENROUTER_API_KEY.",
    );
  }
  return {
    id: `eval-${MODEL}-${DIMENSIONS}`,
    provider: "openai",
    model: MODEL,
    version: String(DIMENSIONS),
    dimensions: DIMENSIONS,
    minSimilarity: MIN_SIMILARITY,
    async embed(inputs) {
      const texts = inputs.map((input) => input.text ?? "");
      embedCalls += 1;
      if (recorded) {
        return texts.map((text) => {
          const vector = recorded.get(textKey(text));
          if (vector) return vector;
          missing.add(text);
          return Array.from({ length: DIMENSIONS }, (_, i) =>
            i === 0 ? 1 : 0,
          );
        });
      }
      if (!provider) throw new Error("No embedding provider.");
      const response = await fetch(`${provider.url}/embeddings`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${provider.key}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: provider.model,
          input: texts,
          dimensions: DIMENSIONS,
        }),
      });
      if (!response.ok) {
        throw new Error(`Embedding request failed with ${response.status}.`);
      }
      const data = (await response.json()) as {
        data: { index: number; embedding: number[] }[];
      };
      return [...data.data]
        .sort((a, b) => a.index - b.index)
        .map((row) => row.embedding);
    },
  };
}

type SearchResult = {
  results: { id: string }[];
  meetings: { id: string }[];
  semanticSearch: unknown;
};
type Runnable = {
  run: (args: Record<string, unknown>, ctx?: unknown) => Promise<SearchResult>;
};

/** A meeting's transcript segments, filler first for long calls. */
function meetingSegments(meeting: (typeof MEETINGS)[number]) {
  const said = [
    ...Array.from(
      { length: meeting.delay ?? 0 },
      (_, index) => FILLER.at(index % FILLER.length) ?? "",
    ),
    ...meeting.segments,
  ];
  return said.map((text, index) => ({
    startMs: index * SEGMENT_MS,
    endMs: (index + 1) * SEGMENT_MS,
    text,
  }));
}

// oracle-change: a manual eval, run by hand as the README says, never in CI
describe.skipIf(!RUN)("meeting search eval", () => {
  let searchRecordings: Runnable;
  let searchMeetings: Runnable;

  beforeAll(async () => {
    process.env.DATABASE_URL = `pglite:${TEST_DB_PATH}`;
    const { getDb, schema } = await import("../../server/db/index.js");
    const indexes = await import("../../server/db/search.js");
    searchRecordings = (await import("../../actions/search-recordings.js"))
      .default as never;
    searchMeetings = (await import("../../actions/search-meetings.js"))
      .default as never;
    const dbPlugin = (await import("../../server/plugins/db.js")).default;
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
      sql: `INSERT INTO organizations (id, name, created_by, created_at) VALUES (?, 'Brightwater', ?, 0)`,
      args: [ORG, OWNER],
    });
    await getDbExec().execute({
      sql: `INSERT INTO org_members (id, org_id, email, role, joined_at) VALUES ('m1', ?, ?, 'member', 0)`,
      args: [ORG, OWNER],
    });
    const family = evalFamily();
    configureSemanticSearch({
      vectorStore: createMemorySearchVectorStore(),
      resolveEmbeddingFamily: async () => family,
    });

    const at = "2026-11-02T15:00:00.000Z";
    for (const meeting of MEETINGS) {
      const segments = meetingSegments(meeting);
      await getDb()
        .insert(schema.recordings)
        .values({
          id: `rec-${meeting.key}`,
          organizationId: "workspace-brightwater",
          orgId: ORG,
          ownerEmail: OWNER,
          visibility: "org",
          title: meeting.title,
          description: "",
          kind: "video",
          createdAt: at,
          updatedAt: at,
        } as never);
      await getDb()
        .insert(schema.recordingTranscripts)
        .values({
          recordingId: `rec-${meeting.key}`,
          ownerEmail: OWNER,
          segmentsJson: JSON.stringify(segments),
          fullText: segments.map((segment) => segment.text).join(" "),
          status: "ready",
          createdAt: at,
          updatedAt: at,
        } as never);
      await getDb()
        .insert(schema.meetings)
        .values({
          id: meeting.key,
          title: meeting.title,
          summaryMd: meeting.summary,
          recordingId: `rec-${meeting.key}`,
          ownerEmail: OWNER,
          orgId: ORG,
          visibility: "org",
          scheduledStart: at,
          createdAt: at,
          updatedAt: at,
        } as never);
    }

    const registrations = [
      indexes.recordingSearchIndex,
      indexes.transcriptSearchIndex,
      indexes.meetingSearchIndex,
    ];
    for (const registration of registrations) {
      expect(
        await prepareSearchIndex(registration, { budgetMs: 60_000 }),
      ).toMatchObject({ ready: true });
    }
    for (let pass = 0; pass < 2; pass += 1) {
      for (const registration of registrations) {
        await drainSemanticIndex(registration, Date.now() + 120_000);
      }
      await getDbExec().execute(
        `UPDATE app_resource_changes SET changed_at = changed_at - interval '5 minutes', available_at = LEAST(available_at, now())
         WHERE consumer = 'search-embeddings'`,
      );
    }
  }, 600_000);

  afterAll(() => {
    rmSync(TEST_DB_PATH, { force: true, recursive: true });
  });

  it(`puts the meeting that answers each question in the top three for at least ${REQUIRED_TOP3} of ${CASES.length}`, async () => {
    const asOwner = <T>(run: () => Promise<T>) =>
      runWithRequestContext({ userEmail: OWNER, orgId: ORG }, run);
    const rows: Array<{
      question: string;
      deep: boolean;
      recordings: number | null;
      meetings: number | null;
    }> = [];
    for (const testCase of CASES) {
      const recordings = await asOwner(() =>
        searchRecordings.run(
          { query: testCase.question, limit: 10, mode: "hybrid" },
          { userEmail: OWNER, caller: "frontend" },
        ),
      );
      const meetings = await asOwner(() =>
        searchMeetings.run(
          {
            query: testCase.question,
            limit: 10,
            includeTrashed: false,
            mode: "hybrid",
          },
          { caller: "frontend" },
        ),
      );
      expect(recordings.semanticSearch).toEqual({ status: "used" });
      expect(meetings.semanticSearch).toEqual({ status: "used" });
      const rank = (ids: string[], id: string) => {
        const index = ids.indexOf(id);
        return index === -1 ? null : index + 1;
      };
      rows.push({
        question: testCase.question,
        deep: Boolean(testCase.deep),
        recordings: rank(
          recordings.results.map((row: { id: string }) => row.id),
          `rec-${testCase.expect}`,
        ),
        meetings: rank(
          meetings.meetings.map((row: { id: string }) => row.id),
          testCase.expect,
        ),
      });
    }

    if (missing.size) {
      const path = process.env.CLIPS_SEARCH_EVAL_MISSING;
      if (path) writeFileSync(path, JSON.stringify([...missing], null, 2));
      throw new Error(
        `${missing.size} texts have no recorded vector${path ? `; they're listed in ${path}` : ""}.`,
      );
    }

    const score = (key: "recordings" | "meetings") => {
      const ranks = rows.map((row) => row[key]);
      return {
        top1: ranks.filter((rank) => rank === 1).length,
        top3: ranks.filter((rank) => rank !== null && rank <= 3).length,
        mrr:
          ranks.reduce<number>((sum, rank) => sum + (rank ? 1 / rank : 0), 0) /
          ranks.length,
      };
    };
    const recordingScore = score("recordings");
    const meetingScore = score("meetings");
    const report = [
      `Meeting search eval: ${CASES.length} questions, ${MEETINGS.length} meetings, ${MODEL} at ${DIMENSIONS} dimensions, ${embedCalls} embedding calls`,
      "rank in search-recordings | rank in search-meetings | question",
      ...rows.map(
        (row) =>
          `${String(row.recordings ?? "-").padStart(2)} | ${String(row.meetings ?? "-").padStart(2)} | ${row.question}${row.deep ? " (said 45 minutes in)" : ""}`,
      ),
      `search-recordings: top 1 ${recordingScore.top1}, top 3 ${recordingScore.top3}, MRR ${recordingScore.mrr.toFixed(3)}`,
      `search-meetings: top 1 ${meetingScore.top1}, top 3 ${meetingScore.top3}, MRR ${meetingScore.mrr.toFixed(3)}`,
    ].join("\n");
    console.log(report);
    const reportPath = process.env.CLIPS_SEARCH_EVAL_REPORT;
    if (reportPath) writeFileSync(reportPath, report);

    expect(recordingScore.top3).toBeGreaterThanOrEqual(REQUIRED_TOP3);
    expect(meetingScore.top3).toBeGreaterThanOrEqual(REQUIRED_TOP3);
  }, 600_000);
});
