import assert from "node:assert/strict";
import {
  existsSync,
  mkdtempSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, it } from "node:test";

import { HISTORY_FILE, keepPreviousAssets } from "./keep-previous-assets.ts";

const HOUR = 60 * 60 * 1000;
let server: Server | undefined;

afterEach(() => server?.close());

async function liveSite(
  files: Partial<Record<string, string>>,
): Promise<string> {
  const live = createServer((request, response) => {
    const body =
      files[new URL(request.url ?? "/", "http://x").pathname.slice(1)];
    response.writeHead(body === undefined ? 404 : 200, {
      "content-type": "text/javascript",
    });
    response.end(body);
  });
  server = live;
  await new Promise<void>((resolve) => live.listen(0, resolve));
  return `http://127.0.0.1:${(live.address() as { port: number }).port}`;
}

function build(name: string): string {
  const directory = mkdtempSync(path.join(tmpdir(), "publish-"));
  mkdirSync(path.join(directory, "assets"));
  writeFileSync(path.join(directory, "assets", name), name);
  return directory;
}

const history = (directory: string) =>
  JSON.parse(readFileSync(path.join(directory, HISTORY_FILE), "utf8")).files;

describe("keepPreviousAssets", () => {
  it("keeps files across two publishes and drops them after a day", async () => {
    const now = Date.now();
    const origin = await liveSite({
      [HISTORY_FILE]: JSON.stringify({
        files: {
          "assets/a.js": now - 23 * HOUR,
          "assets/b.js": now - 1000,
          "assets/old.js": now - 25 * HOUR,
          "../outside.js": now,
        },
      }),
      "assets/a.js": "a",
      "assets/b.js": "b",
      "assets/old.js": "old",
    });
    const publishDirectory = build("c.js");

    const result = await keepPreviousAssets({ publishDirectory, origin, now });
    assert.equal(result.kept, 2);
    assert.equal(result.missing, 0);
    assert.equal(
      readFileSync(path.join(publishDirectory, "assets/a.js"), "utf8"),
      "a",
    );
    assert.deepEqual(history(publishDirectory), {
      "assets/a.js": now - 23 * HOUR,
      "assets/b.js": now - 1000,
      "assets/c.js": now,
    });
  });

  it("starts a history when the live site has none", async () => {
    const origin = await liveSite({});
    const publishDirectory = build("c.js");

    const result = await keepPreviousAssets({
      publishDirectory,
      origin,
      now: 5,
    });
    assert.equal(result.kept, 0);
    assert.deepEqual(history(publishDirectory), { "assets/c.js": 5 });
  });

  it("takes files from the last publish's cache instead of the live site", async () => {
    const now = Date.now();
    const origin = await liveSite({
      [HISTORY_FILE]: JSON.stringify({ files: { "assets/a.js": now - 1000 } }),
    });
    const cacheDirectory = build("a.js");
    writeFileSync(path.join(cacheDirectory, "assets/stale.js"), "stale");
    const publishDirectory = build("c.js");

    const result = await keepPreviousAssets({
      publishDirectory,
      origin,
      cacheDirectory,
      now,
    });
    assert.equal(result.kept, 1);
    assert.equal(result.downloaded, 0);
    // The next publish finds this build's files too, and nothing expired.
    for (const name of ["a.js", "c.js"])
      assert.equal(
        readFileSync(path.join(cacheDirectory, "assets", name), "utf8"),
        name,
      );
    assert.equal(
      existsSync(path.join(cacheDirectory, "assets/stale.js")),
      false,
    );
  });

  it("limits what it asks of the live site", async () => {
    const now = Date.now();
    const names = ["a.js", "b.js", "d.js"].map((name) => `assets/${name}`);
    const origin = await liveSite({
      [HISTORY_FILE]: JSON.stringify({
        files: Object.fromEntries(names.map((name, i) => [name, now - i])),
      }),
      ...Object.fromEntries(names.map((name) => [name, name])),
    });

    const result = await keepPreviousAssets({
      publishDirectory: build("c.js"),
      origin,
      now,
      maxDownloads: 2,
    });
    assert.deepEqual(
      [result.kept, result.downloaded, result.missing],
      [2, 2, 1],
    );
  });
});
