import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, it } from "node:test";

import { HISTORY_FILE, keepPreviousAssets } from "./keep-previous-assets.ts";

const DAY = 24 * 60 * 60 * 1000;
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
  it("keeps files across two publishes and drops them after three days", async () => {
    const now = Date.now();
    const origin = await liveSite({
      [HISTORY_FILE]: JSON.stringify({
        files: {
          "assets/a.js": now - DAY,
          "assets/b.js": now - 1000,
          "assets/old.js": now - 4 * DAY,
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
      "assets/a.js": now - DAY,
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
});
