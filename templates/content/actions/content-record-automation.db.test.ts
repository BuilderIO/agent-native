import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { EngineEvent } from "@agent-native/core/agent/engine";
import { runWithRequestContext } from "@agent-native/core/server";
import {
  defineAutomation,
  initTriggerDispatcher,
} from "@agent-native/core/triggers";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { CONTENT_RECORD_CREATED_EVENT } from "../server/lib/content-record-events.js";

const TEST_DB_PATH = join(
  tmpdir(),
  `content-record-automation-${process.pid}-${Date.now()}.pglite`,
);
const OWNER = "dana@sleep-lab.example";

let createDatabase: typeof import("./create-content-database.js").default;
let getDatabase: typeof import("./get-content-database.js").default;
let addRow: typeof import("./add-database-item.js").default;

const requests: string[] = [];
let finished: () => void = () => {};
const ran = new Promise<void>((resolve) => {
  finished = resolve;
});

const noOpEngine = {
  name: "content-record-test-engine",
  label: "Content record test engine",
  defaultModel: "test-model",
  supportedModels: ["test-model"],
  acceptsCustomModels: true,
  capabilities: {
    thinking: false,
    promptCaching: false,
    vision: false,
    computerUse: false,
    parallelToolCalls: false,
  },
  async *stream(opts: { messages: unknown }): AsyncIterable<EngineEvent> {
    requests.push(JSON.stringify(opts.messages));
    if (requests.length % 2 === 1) {
      yield {
        type: "assistant-content",
        parts: [
          {
            type: "tool-call",
            id: `no-op-${requests.length}`,
            name: "automation-no-op",
            input: { reason: "This test record needs no enrichment." },
          },
        ],
      };
      yield { type: "stop", reason: "tool_use" };
      return;
    }
    yield {
      type: "assistant-content",
      parts: [{ type: "text", text: "Nothing to enrich." }],
    };
    yield { type: "stop", reason: "end_turn" };
    finished();
  },
};

beforeAll(async () => {
  process.env.DATABASE_URL = `pglite:${TEST_DB_PATH}`;
  createDatabase = (await import("./create-content-database.js")).default;
  getDatabase = (await import("./get-content-database.js")).default;
  addRow = (await import("./add-database-item.js")).default;
  const plugin = (await import("../server/plugins/db.js")).default;
  await plugin(undefined as never);
  await initTriggerDispatcher({
    appId: "content",
    getActions: () => ({}),
    getSystemPrompt: async () => "You keep a sleep study's records.",
    engine: noOpEngine as never,
    model: "test-model",
  });
}, 60_000);

afterAll(() => {
  rmSync(TEST_DB_PATH, { force: true, recursive: true });
});

describe("an Automation triggered by content.record.created", () => {
  it("runs once for a new record in the owner's collection", async () => {
    await defineAutomation(
      { userEmail: OWNER },
      {
        name: "Enrich new participants",
        scope: "personal",
        triggerType: "event",
        event: CONTENT_RECORD_CREATED_EVENT,
        body: "Look up the new participant and fill in what's missing.",
      },
    );
    const created = await runWithRequestContext({ userEmail: OWNER }, () =>
      createDatabase.run({ title: "Sleep study participants" }),
    );
    const response = await runWithRequestContext({ userEmail: OWNER }, () =>
      getDatabase.run({ databaseId: created.database.id }),
    );
    if (!("database" in response) || !response.mutationContract) {
      throw new Error("The collection has no mutation contract.");
    }
    const { target, schemaRevision } = response.mutationContract;
    const added = await runWithRequestContext({ userEmail: OWNER }, () =>
      addRow.run(
        {
          target: {
            spaceId: target.spaceId,
            databaseId: target.databaseId,
            databaseDocumentId: target.databaseDocumentId,
          },
          expectedSchemaRevision: schemaRevision,
          idempotencyKey: "automation-row-1",
          title: "Ada",
        },
        { caller: "http" },
      ),
    );

    await ran;
    expect(requests).toHaveLength(2);
    expect(requests[0]).toContain(CONTENT_RECORD_CREATED_EVENT);
    expect(requests[0]).toContain(added.receipt.row.itemId);
  });
});
