import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { eq } from "drizzle-orm";
import { pgTable, text } from "drizzle-orm/pg-core";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import {
  defineAction,
  runActionWithExecutionOutcome,
  type ActionExecutionOutcome,
  type ActionRunContext,
} from "../action.js";
import { closeDbExec, getDbExec, getPgliteClient } from "./client.js";
import { createGetDb } from "./create-get-db.js";

const probe = pgTable("cancelled_action_probe", {
  id: text("id").primaryKey(),
  note: text("note"),
});
const getDb = createGetDb({ probe });
const tool: ActionRunContext = {
  caller: "tool",
  actionName: "cancelled-action-probe",
};
let databaseDir: string;
let databaseUrl: string;

beforeAll(async () => {
  databaseDir = await mkdtemp(path.join(os.tmpdir(), "cancelled-action-db-"));
  databaseUrl = `pglite:${path.join(databaseDir, "db")}`;
  vi.stubEnv("DATABASE_URL", databaseUrl);
  await getDbExec().execute(
    "CREATE TABLE cancelled_action_probe (id TEXT PRIMARY KEY, note TEXT)",
  );
});

afterAll(async () => {
  await closeDbExec();
  vi.unstubAllEnvs();
  await rm(databaseDir, { recursive: true, force: true });
});

describe("action cancellation at database dispatch", () => {
  it.each(["getDbExec", "Drizzle"] as const)(
    "does not begin a %s update after a completed read is delivered post-cancellation",
    async (via) => {
      const id = `cancelled-${via}`;
      const exec = getDbExec();
      await exec.execute({
        sql: "INSERT INTO cancelled_action_probe (id, note) VALUES (?, ?)",
        args: [id, "before"],
      });

      let releaseRead!: () => void;
      const readReleased = new Promise<void>((resolve) => {
        releaseRead = resolve;
      });
      let readCompleted!: () => void;
      const readFinished = new Promise<void>((resolve) => {
        readCompleted = resolve;
      });
      const client = await getPgliteClient(databaseUrl);
      const clientQuery = vi.spyOn(client, "query");
      const executeOriginal = exec.execute.bind(exec);
      // raw-sql-ok: the test observes SQL generated from its fixed fixtures.
      const execute = vi
        .spyOn(exec, "execute")
        .mockImplementation(async (statement) => {
          const result = await executeOriginal(statement);
          const statementSql =
            typeof statement === "string"
              ? statement
              : "sql" in statement
                ? statement.sql
                : "";
          if (
            statementSql.includes("SELECT note FROM cancelled_action_probe")
          ) {
            readCompleted();
            await readReleased;
          }
          return result;
        });
      const controller = new AbortController();
      const action = defineAction({
        description: "Read before updating a probe row.",
        schema: z.object({}),
        run: async () => {
          await exec.execute({
            sql: "SELECT note FROM cancelled_action_probe WHERE id = ?",
            args: [id],
          });
          if (via === "getDbExec") {
            await exec.execute({
              sql: "UPDATE cancelled_action_probe SET note = ? WHERE id = ?",
              args: ["after", id],
            });
          } else {
            await (
              await getDb()
            )
              .update(probe)
              .set({ note: "after" })
              .where(eq(probe.id, id));
          }
        },
      });
      const outcome: ActionExecutionOutcome = { refused: false };
      const actionPromise = runActionWithExecutionOutcome(
        action.run,
        {},
        { ...tool, signal: controller.signal },
        outcome,
        action,
      );
      void actionPromise.catch(() => {});

      try {
        await readFinished;
        const interrupted = new Promise<never>((_resolve, reject) => {
          controller.signal.addEventListener(
            "abort",
            () => reject(controller.signal.reason),
            { once: true },
          );
        });
        controller.abort();
        await expect(
          Promise.race([actionPromise, interrupted]),
        ).rejects.toMatchObject({ name: "AbortError" });
        releaseRead();
        await expect(actionPromise).rejects.toBeDefined();
        expect(
          clientQuery.mock.calls.some(([query]) =>
            /^\s*UPDATE\s+(?:"cancelled_action_probe"|cancelled_action_probe)\b/i.test(
              String(query),
            ),
          ),
        ).toBe(false);

        clientQuery.mockRestore();
        execute.mockRestore();
        await closeDbExec();
        const persistedExec = getDbExec();
        const persistedNote = (
          await persistedExec.execute({
            sql: "SELECT note FROM cancelled_action_probe WHERE id = ?",
            args: [id],
          })
        ).rows[0]?.note;
        expect(persistedNote).toBe("before");
        await persistedExec.execute({
          sql: "UPDATE cancelled_action_probe SET note = ? WHERE id = ?",
          args: ["control", id],
        });
        const controlNote = (
          await persistedExec.execute({
            sql: "SELECT note FROM cancelled_action_probe WHERE id = ?",
            args: [id],
          })
        ).rows[0]?.note;
        expect(controlNote).toBe("control");
      } finally {
        releaseRead();
        clientQuery.mockRestore();
        execute.mockRestore();
      }
    },
  );
});
