import { afterEach, describe, expect, it, vi } from "vitest";

describe("transaction statement timeout recovery", () => {
  afterEach(async () => {
    const { closeDbExec } = await import("./client.js");
    await closeDbExec();
    vi.doUnmock("postgres");
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it.each([false, true])(
    "orders restoration after a late second SET acknowledgement (restore fails: %s)",
    async (restoreFails) => {
      vi.stubEnv("DATABASE_URL", "postgres://db.test/app");
      vi.stubEnv("DATABASE_URL_UNPOOLED", "");
      vi.stubEnv("NETLIFY_DATABASE_URL", "");
      vi.stubEnv("NETLIFY_DATABASE_URL_UNPOOLED", "");
      vi.stubGlobal("__env__", {});
      const events: string[] = [];
      const previous = "178ms";
      let cap = previous;
      const wait = (ms: number) =>
        new Promise<void>((resolve) => setTimeout(resolve, ms));
      // A driver queues statements on the same connection. The server has
      // applied the tighter setting before the driver receives its reply.
      let pending = Promise.resolve();
      const txSql = {
        unsafe(query: string, args: unknown[] = []) {
          const result = pending.then(async () => {
            if (query.includes("current_setting")) {
              // fixed-sleep-ok: Real setup time must consume the margin on the 178ms cap.
              await wait(5);
              return [{ previous, previous_ms: "178" }];
            }
            if (query.includes("set_config")) {
              const next = String(args[0]);
              if (next === previous) {
                events.push("restore");
                if (restoreFails) throw new Error("restore lost");
                cap = next;
              } else {
                cap = next;
                events.push("tightened");
                // fixed-sleep-ok: The real driver reply must lose the 200ms client timeout race.
                await wait(235);
                events.push("acknowledged");
              }
            } else {
              events.push(`${query} at ${cap}`);
            }
            return [];
          });
          pending = result.then(
            () => undefined,
            () => undefined,
          );
          return result;
        },
      };
      vi.doMock("postgres", () => ({
        default: () =>
          Object.assign(() => undefined, {
            unsafe: vi.fn(),
            async begin(fn: (tx: typeof txSql) => Promise<unknown>) {
              try {
                const result = await fn(txSql);
                events.push("commit");
                return result;
              } catch (error) {
                events.push("rollback");
                throw error;
              }
            },
            end: vi.fn(async () => {}),
          }),
      }));
      const [{ getDbExec }, { runWithRequestDbPoolScope }] = await Promise.all([
        import("./client.js"),
        import("./request-pool-context.js"),
      ]);
      const transaction = runWithRequestDbPoolScope(true, undefined, () => {
        const begin = getDbExec().transaction;
        if (!begin) throw new Error("Transactions are unavailable");
        return begin(async (tx) => {
          await expect(
            tx.execute({ sql: "SELECT 1", timeoutMs: 200, maxAttempts: 1 }),
          ).rejects.toMatchObject({ code: "CONNECT_TIMEOUT" });
          const nextError = await tx.execute("SELECT 2").then(
            () => undefined,
            (error: unknown) => error,
          );
          expect(nextError).toEqual(
            restoreFails ? new Error("restore lost") : undefined,
          );
        });
      });
      const transactionError = await transaction.catch(
        (error: unknown) => error,
      );
      expect(transactionError).toEqual(
        restoreFails ? new Error("restore lost") : undefined,
      );
      expect(events).toEqual([
        "tightened",
        "acknowledged",
        "restore",
        ...(restoreFails ? ["rollback"] : ["SELECT 2 at 178ms", "commit"]),
      ]);
    },
  );
});
