import { execFile } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

import { H3 } from "h3";
import { toNodeHandler } from "h3/node";
import { expect, it, vi } from "vitest";

import { closePgliteClients, getPgliteClient } from "../db/client.js";
import * as schema from "../scripts/db/schema.js";
import {
  hashDatabaseKey,
  mountDevActionForwardRoute,
  removeDevActionDiscoveryFile,
  writeDevActionDiscoveryFile,
} from "./dev-action-bridge.js";

vi.mock("./framework-request-handler.js", () => ({
  getH3App: (app: H3) => app,
}));

it("reads the schema through the process holding PGlite, while --db stays local", async () => {
  const root = await mkdtemp(join(tmpdir(), "dev-schema-"));
  const url = "pglite:" + join(root, "db");
  vi.stubEnv("HOME", root);
  vi.stubEnv("USERPROFILE", root);
  vi.stubEnv("DATABASE_URL", url);
  vi.stubEnv("AGENT_NATIVE_DEPLOYMENT_ENVIRONMENT", "local");
  const app = new H3();
  const server = createServer(toNodeHandler(app));
  const runner = new URL("../scripts/runner.ts", import.meta.url);
  const run = (...args: string[]) =>
    promisify(execFile)(
      process.execPath,
      [
        "--import",
        import.meta.resolve("tsx"),
        "--input-type=module",
        "-e",
        `import { runScript } from ${JSON.stringify(runner.href)}; await runScript();`,
        "run.ts",
        "db-schema",
        ...args,
      ],
      {
        cwd: root,
        env: {
          ...process.env,
          HOME: root,
          USERPROFILE: root,
          DATABASE_URL: url,
          AGENT_ORG_SCOPE: "personal",
          AGENT_USER_EMAIL: "reader@example.invalid",
        },
      },
    );
  try {
    const db = await getPgliteClient(url);
    await db.exec("CREATE TABLE tasks (title text NOT NULL)");
    mountDevActionForwardRoute(app, {});
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const address = server.address();
    if (!address || typeof address === "string")
      throw new Error("Missing port");
    writeDevActionDiscoveryFile(
      root,
      "http://127.0.0.1:" + address.port,
      hashDatabaseKey(url),
    );
    const text = await run();
    expect(text.stdout).toContain("Table: tasks (1 columns)");
    const json = await run("--format", "json");
    expect(JSON.parse(json.stdout)).toMatchObject({
      database: url,
      tables: [{ name: "tasks" }],
    });
    const other = join(root, "other");
    const local = await run("--db", other, "--format", "json");
    expect(JSON.parse(local.stdout)).toEqual({
      database: "pglite:" + other,
      tables: [],
    });
    const failure = vi
      .spyOn(schema, "default")
      .mockRejectedValueOnce(new Error("Schema unavailable"));
    await expect(run()).rejects.toMatchObject({
      code: 1,
      stderr: expect.stringContaining("Schema unavailable"),
    });
    failure.mockRestore();
    removeDevActionDiscoveryFile(root);
    await closePgliteClients();
    expect((await run()).stdout).toBe(text.stdout);
  } finally {
    server.closeAllConnections();
    if (server.listening)
      await new Promise<void>((resolve) => server.close(() => resolve()));
    removeDevActionDiscoveryFile(root);
    await closePgliteClients();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    await rm(root, { recursive: true, force: true });
  }
}, 60000);
