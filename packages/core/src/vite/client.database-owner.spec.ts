import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import { afterEach, beforeEach, expect, it, vi } from "vitest";

import * as db from "../db/client.js";
import {
  closePgliteClients,
  getPgliteClient,
  pgliteProcessLockPath,
} from "../db/client.js";
import {
  hashDatabaseKey,
  readDevActionDiscoveryFile,
  writeDevActionDiscoveryFile,
  removeDevActionDiscoveryFile,
} from "../server/dev-action-bridge.js";
import { _devActionBridgePlugin } from "./client.js";

let home: string;
let database: string;

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "dev-owner-"));
  database = "pglite:" + join(home, "db");
  vi.stubEnv("HOME", home);
  vi.stubEnv("USERPROFILE", home);
  vi.stubEnv("DATABASE_URL", database);
});

afterEach(async () => {
  await closePgliteClients();
  removeDevActionDiscoveryFile(home);
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  rmSync(home, { recursive: true, force: true });
});

function configure(listen = vi.fn()) {
  const hook = _devActionBridgePlugin().configureServer;
  if (typeof hook !== "function") throw new Error("Missing dev hook");
  const cwd = vi.spyOn(process, "cwd").mockReturnValue(home);
  const exitListeners = process.listeners("exit");
  try {
    Reflect.apply(hook, {}, [{ httpServer: { once: listen } }]);
  } finally {
    cwd.mockRestore();
    for (const listener of process.listeners("exit")) {
      if (!exitListeners.includes(listener)) process.off("exit", listener);
    }
  }
}

it("refuses a second server before listening and keeps the first server's address", async () => {
  const source = (file: string) =>
    pathToFileURL(join(import.meta.dirname, "..", file)).href;
  const child = spawn(
    process.execPath,
    [
      "--import",
      import.meta.resolve("tsx"),
      "--input-type=module",
      "-e",
      `
      import { getPgliteClient } from ${JSON.stringify(source("db/client.ts"))};
      import { writeDevActionDiscoveryFile, hashDatabaseKey } from ${JSON.stringify(source("server/dev-action-bridge.ts"))};
      const url = process.env.DATABASE_URL;
      await getPgliteClient(url);
      writeDevActionDiscoveryFile(process.cwd(), "http://localhost:5187", hashDatabaseKey(url));
      process.send("ready");
      process.on("message", origin => {
        writeDevActionDiscoveryFile(process.cwd(), origin, hashDatabaseKey(url));
        process.send("ready");
      });
    `,
    ],
    {
      cwd: home,
      env: {
        ...process.env,
        HOME: home,
        USERPROFILE: home,
        DATABASE_URL: database,
      },
      stdio: ["ignore", "ignore", "inherit", "ipc"],
    },
  );
  const exited = once(child, "exit");
  try {
    await Promise.race([
      once(child, "message"),
      exited.then(() => {
        throw new Error("PGlite owner exited early");
      }),
    ]);
    const listen = vi.fn();
    expect(() => configure(listen)).toThrow(
      /already running at http:\/\/localhost:5187.*Ctrl\+C.*DATABASE_URL/,
    );
    expect(listen).not.toHaveBeenCalled();
    expect(readDevActionDiscoveryFile(home)?.pid).toBe(child.pid);
    expect(readDevActionDiscoveryFile(home)?.origin).toBe(
      "http://localhost:5187",
    );
    child.send("https://example.invalid");
    await once(child, "message");
    expect(configure).toThrow("This app is already running. Press Ctrl+C");
    vi.stubEnv("DATABASE_URL", "pglite:" + home + "/./db");
    expect(configure).toThrow(
      `Process ${child.pid} is using this app's local database`,
    );
    vi.stubEnv("DATABASE_URL", database);
    writeDevActionDiscoveryFile(
      home,
      "http://localhost:5188",
      hashDatabaseKey(database),
    );
    expect(configure).toThrow(
      `Process ${child.pid} is using this app's local database`,
    );
    removeDevActionDiscoveryFile(home);
    expect(configure).toThrow(/Stop that process or set DATABASE_URL/);

    vi.stubEnv("DATABASE_URL", "pglite:" + join(home, "another"));
    expect(configure).not.toThrow();
  } finally {
    child.kill("SIGKILL");
    await exited;
  }
  vi.stubEnv("DATABASE_URL", database);
  expect(existsSync(pgliteProcessLockPath(join(home, "db")))).toBe(true);
  expect(configure).not.toThrow();
  await getPgliteClient(database);
  writeDevActionDiscoveryFile(
    home,
    "http://localhost:5187",
    hashDatabaseKey(database),
  );
  expect(configure).not.toThrow();
}, 60000);

it.each(["pglite:memory", "postgres://db.invalid/test"])(
  "skips the file lock for %s",
  (url) => {
    vi.stubEnv("DATABASE_URL", url);
    const lock = vi.spyOn(db, "pgliteProcessLockPath");
    const listen = vi.fn();
    configure(listen);
    expect(lock).not.toHaveBeenCalled();
    expect(listen).toHaveBeenCalledWith("listening", expect.any(Function));
  },
);
