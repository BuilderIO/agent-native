import { spawn } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { describe, expect, it } from "vitest";

const repoRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../..",
);
const clientModule = pathToFileURL(
  path.join(path.dirname(fileURLToPath(import.meta.url)), "client.ts"),
).href;
const devDatabaseLifecycleModule = pathToFileURL(
  path.join(
    path.dirname(fileURLToPath(import.meta.url)),
    "../server/dev-database-lifecycle.ts",
  ),
).href;
const childSource = `
  import fs from "node:fs";
  import path from "node:path";
  import { setTimeout as sleep } from "node:timers/promises";
  const dir = process.env.PGLITE_LOCK_DIR;
  const marker = (name) => path.join(dir, name);
  const { closePgliteClients, getPgliteClient } = await import(${JSON.stringify(clientModule)});
  try {
    if (process.env.PGLITE_LOCK_MODE === "close-hook") {
      const { installDevDatabaseCloseHook } = await import(${JSON.stringify(devDatabaseLifecycleModule)});
      let close;
      installDevDatabaseCloseHook({ hooks: { hook(name, handler) { if (name === "close") close = handler; } } });
      const client = await getPgliteClient("pglite:" + path.join(dir, "db"));
      await client.exec("CREATE TABLE probe_rows (id integer primary key, who text not null)");
      await client.exec("INSERT INTO probe_rows (id, who) VALUES (1, CHR(65))");
      fs.writeFileSync(marker("owner-ready"), "ready");
      while (!fs.existsSync(marker("close-now"))) await sleep(25);
      await close();
      fs.writeFileSync(marker("owner-closed"), "closed");
    } else if (process.env.PGLITE_LOCK_MODE === "owner") {
      const client = await getPgliteClient("pglite:" + path.join(dir, "db"));
      await client.exec("CREATE TABLE probe_rows (id integer primary key, who text not null)");
      await client.exec("INSERT INTO probe_rows (id, who) VALUES (1, CHR(65))");
      fs.writeFileSync(marker("owner-ready"), "ready");
      while (!fs.existsSync(marker("competitor-done"))) await sleep(25);
      await closePgliteClients();
      fs.writeFileSync(marker("owner-closed"), "closed");
    } else if (process.env.PGLITE_LOCK_MODE === "competitor") {
      try {
        await getPgliteClient("pglite:" + path.join(dir, "db"));
        fs.writeFileSync(marker("competitor-opened"), "opened");
      } catch (error) {
        fs.writeFileSync(marker("competitor-error"), error instanceof Error ? error.message : String(error));
      }
    } else if (process.env.PGLITE_LOCK_MODE === "threads") {
      const { Worker } = await import("node:worker_threads");
      const threadSource = \`
        const { parentPort, workerData } = require("node:worker_threads");
        require("tsx/esm/api").register();
        import(\${JSON.stringify(${JSON.stringify(clientModule)})}).then(async ({ getPgliteClient }) => {
          try {
            const client = await getPgliteClient(workerData);
            if (process.env.PGLITE_LOCK_SEED) {
              await client.exec("CREATE TABLE probe_rows (id integer primary key, who text not null)");
              await client.exec("INSERT INTO probe_rows (id, who) VALUES (1, CHR(65))");
            }
            const result = await client.query("SELECT who FROM probe_rows");
            parentPort.postMessage(result.rows[0].who);
          } catch (error) {
            parentPort.postMessage(error instanceof Error ? error.message : String(error));
          }
        });
      \`;
      const openInThread = (seed) => {
        const worker = new Worker(threadSource, {
          eval: true,
          execArgv: [],
          env: { ...process.env, PGLITE_LOCK_SEED: seed ? "1" : "" },
          workerData: "pglite:" + path.join(dir, "db"),
        });
        return new Promise((resolve) => worker.once("message", (result) => resolve({ worker, result })));
      };
      const first = await openInThread(true);
      const sibling = await openInThread(false);
      await sibling.worker.terminate();
      await first.worker.terminate();
      const restarted = await openInThread(false);
      await restarted.worker.terminate();
      console.log(JSON.stringify([first.result, sibling.result, restarted.result]));
    } else if (process.env.PGLITE_LOCK_MODE === "listener-restarts") {
      const listenerCounts = [];
      for (let restart = 0; restart < 10; restart++) {
        await getPgliteClient("pglite:" + path.join(dir, "db"));
        listenerCounts.push(process.listenerCount("exit"));
        await closePgliteClients();
      }
      console.log(JSON.stringify(listenerCounts));
    } else {
      const client = await getPgliteClient("pglite:" + path.join(dir, "db"));
      const result = await client.query("SELECT id, who FROM probe_rows ORDER BY id");
      console.log(JSON.stringify(result.rows));
      await closePgliteClients();
    }
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  }
`;

function spawnChild(dir: string, mode: string, stdout: "ignore" | "pipe") {
  const child = spawn(
    process.execPath,
    ["--import", "tsx", "--input-type=module", "--eval", childSource],
    {
      cwd: repoRoot,
      env: {
        ...process.env,
        NODE_ENV: mode === "close-hook" ? "development" : process.env.NODE_ENV,
        PGLITE_LOCK_DIR: dir,
        PGLITE_LOCK_MODE: mode,
      },
      stdio: ["ignore", stdout, "inherit"],
    },
  );
  const exited = new Promise<number>((resolve, reject) =>
    child.once("exit", (code, signal) => {
      if (code === 0) resolve(0);
      else reject(new Error(`${mode} exited with ${code ?? signal}`));
    }),
  );
  return { child, exited };
}

async function waitFor(pathname: string): Promise<void> {
  for (let attempt = 0; attempt < 2400; attempt++) {
    if (existsSync(pathname)) return;
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  throw new Error(`Timed out waiting for ${pathname}`);
}

describe("PGlite persistent process ownership", () => {
  it("releases database clients when Nitro closes the dev runtime", async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "pglite-worker-close-"));
    const dbDir = path.join(dir, "db");
    const lockPath = `${dbDir}.agent-native-pglite.lock`;
    const owner = spawnChild(dir, "close-hook", "pipe");
    try {
      await waitFor(path.join(dir, "owner-ready"));
      expect(JSON.parse(readFileSync(lockPath, "utf8")).pid).toBe(
        owner.child.pid,
      );
      writeFileSync(path.join(dir, "close-now"), "close");
      await owner.exited;
      expect(existsSync(path.join(dir, "owner-closed"))).toBe(true);
      expect(existsSync(lockPath)).toBe(false);

      const { closePgliteClients, getPgliteClient } =
        await import("./client.js");
      const reopened = await getPgliteClient(`pglite:${dbDir}`);
      const result = await reopened.query(
        "SELECT id, who FROM probe_rows ORDER BY id",
      );
      expect(result.rows).toEqual([{ id: 1, who: "A" }]);
      await closePgliteClients();
    } finally {
      if (owner.child.exitCode === null && owner.child.signalCode === null) {
        owner.child.kill("SIGKILL");
      }
      await owner.exited.catch(() => {});
      await rm(dir, { recursive: true, force: true });
    }
  }, 90_000);

  it("keeps exit listeners bounded across repeated PGlite restarts", async () => {
    const dir = await mkdtemp(
      path.join(os.tmpdir(), "pglite-listener-restarts-"),
    );
    const restarted = spawnChild(dir, "listener-restarts", "pipe");
    let output = "";
    restarted.child.stdout?.on("data", (chunk: Buffer) => {
      output += chunk.toString();
    });
    try {
      await restarted.exited;
      const counts = JSON.parse(output.trim()) as number[];

      expect(counts).toHaveLength(10);
      expect(counts[0]).toBe(1);
      expect(new Set(counts).size).toBe(1);
      console.info(
        `PGlite exit listener counts across 10 restarts: ${counts.join(", ")}`,
      );
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }, 90_000);

  it("reclaims a lock left by a terminated worker thread but not a live one", async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "pglite-thread-lock-"));
    const threads = spawnChild(dir, "threads", "pipe");
    let output = "";
    threads.child.stdout?.on("data", (chunk: Buffer) => {
      output += chunk.toString();
    });
    try {
      await threads.exited;
      const [first, sibling, restarted] = JSON.parse(output.trim());
      expect(first).toBe("A");
      expect(sibling).toMatch(/already owned by process/);
      expect(restarted).toBe("A");
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }, 90_000);

  it("rejects a competing process without losing the owner's write", async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "pglite-process-lock-"));
    const dbDir = path.join(dir, "db");
    let owner: ReturnType<typeof spawnChild> | undefined;
    try {
      owner = spawnChild(dir, "owner", "ignore");
      await waitFor(path.join(dir, "owner-ready"));

      const competitor = spawnChild(dir, "competitor", "ignore");
      await competitor.exited;
      expect(existsSync(path.join(dir, "competitor-error"))).toBe(true);
      expect(readFileSync(path.join(dir, "competitor-error"), "utf8")).toMatch(
        /already owned by process/,
      );

      writeFileSync(path.join(dir, "competitor-done"), "done");
      await waitFor(path.join(dir, "owner-closed"));
      await owner.exited;

      const reader = spawnChild(dir, "reader", "pipe");
      let output = "";
      reader.child.stdout?.on("data", (chunk: Buffer) => {
        output += chunk.toString();
      });
      await reader.exited;

      expect(output.trim()).toBe('[{"id":1,"who":"A"}]');
      expect(existsSync(`${dbDir}.agent-native-pglite.lock`)).toBe(false);
    } finally {
      if (owner?.child.exitCode === null && owner.child.signalCode === null) {
        owner.child.kill("SIGKILL");
      }
      await owner?.exited.catch(() => {});
      await rm(dir, { recursive: true, force: true });
    }
  }, 90_000);
});
