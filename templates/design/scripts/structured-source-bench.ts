import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { request as httpRequest } from "node:http";

import { chromium, request, type APIRequestContext } from "@playwright/test";

import {
  buildCodeLayerProjection,
  clearCodeLayerProjectionCache,
} from "../shared/code-layer.js";
import { compileStructuredEdit } from "../shared/structured-source.js";

const origins = process.argv.slice(2, 4);
assert(
  origins.length === 2 &&
    origins.every((origin) =>
      ["127.0.0.1", "localhost"].includes(new URL(origin).hostname),
    ),
  "Pass two independent local Design origins attached to the same disposable database.",
);
const [first, second] = origins;
assert(first && second);
const credentials = {
  email: randomUUID() + "@example.test",
  password: randomUUID(),
};
const contexts: APIRequestContext[] = [];
async function session(origin: string, register = false) {
  const ctx = await request.newContext({
    baseURL: origin,
    extraHTTPHeaders: {
      Origin: origin,
      Referer: origin + "/sign-in",
      "X-Agent-Native-CSRF": "1",
    },
  });
  contexts.push(ctx);
  for (const name of register ? ["register", "login"] : ["login"]) {
    const resp = await ctx.post("/_agent-native/auth/" + name, {
      data: credentials,
    });
    assert(resp.ok(), name + " " + resp.status());
  }
  return ctx;
}
const path = (name: string) => "/_agent-native/actions/" + name;
const browser = await chromium.launch({
  ...(process.env.CHROMIUM_PATH
    ? { executablePath: process.env.CHROMIUM_PATH }
    : {}),
});
const a = await session(first, true);
const b = await session(second);
const reader = await session(second);
const design = await a.post(path("create-design"), {
  data: { title: "Structured HTML benchmark", projectType: "prototype" },
});
assert(design.ok(), await design.text());
const designId = (await design.json()).id;
const designs = [designId];
try {
  const rows = Array.from(
    { length: 128 },
    (_, i) => '<p data-agent-native-node-id="row-' + i + '">Row ' + i + "</p>",
  ).join("\n");
  const fixture =
    '<!doctype html><html><head><style>:root { --ink: red; } @media (max-width: 400px){main{padding:1px}}</style></head><body><!-- preserve me -->\n<main data-agent-native-node-id="root" style="color:var(--ink)"><aside data-agent-native-node-id="locked" data-agent-native-locked="true"><p data-agent-native-node-id="protected">Locked</p></aside><section data-agent-native-node-id="dest"></section>' +
    rows +
    '</main><script>document.body.dataset.ready="yes"</script></body></html>';
  const file = await a.post(path("create-file"), {
    data: {
      designId,
      filename: "index.html",
      fileType: "html",
      content: fixture,
    },
  });
  assert(file.ok(), await file.text());
  let ref = { designId, fileId: (await file.json()).id };
  const read = async (extra: Record<string, string> = {}) => {
    const resp = await reader.get(path("read-source-file"), {
      params: { ...ref, ...extra },
    });
    assert(resp.ok(), await resp.text());
    return resp.json();
  };
  const write = (
    client: APIRequestContext,
    versionHash: string,
    edit: Record<string, unknown>,
    rebaseDisjoint = true,
  ) =>
    client.post(path("apply-source-edit"), {
      data: { ...ref, expectedVersionHash: versionHash, edit, rebaseDisjoint },
    });
  const initial = await read();
  let snapshot = initial;
  let expected = initial.content as string;
  const insert = {
    kind: "insert-node",
    parentId: "root",
    tag: "p",
    text: "<new>&",
  };
  const ack = await write(a, snapshot.versionHash, insert);
  assert(ack.ok(), await ack.text());
  const receipt = await ack.json();
  const nodeId = receipt.nodeId;
  let fragment =
    '<p data-agent-native-node-id="' + nodeId + '">&lt;new&gt;&amp;</p>';
  expected = expected.replace("</main>", fragment + "</main>");
  snapshot = await read();
  assert.equal(snapshot.content, expected);
  assert.equal(snapshot.versionHash, receipt.versionHash);
  assert.equal((await read({ nodeId })).node.sourceText, "&lt;new&gt;&amp;");
  const changed = await write(b, snapshot.versionHash, {
    kind: "update-text",
    nodeId,
    expectedSourceText: "&lt;new&gt;&amp;",
    text: "Edited & moved",
  });
  assert(changed.ok(), await changed.text());
  const editedFragment = fragment.replace(
    "&lt;new&gt;&amp;",
    "Edited &amp; moved",
  );
  expected = expected.replace(fragment, editedFragment);
  fragment = editedFragment;
  snapshot = await read();
  assert.equal(snapshot.content, expected);
  const moved = await write(b, snapshot.versionHash, {
    kind: "move-node",
    nodeId,
    expectedParentId: "root",
    parentId: "dest",
  });
  assert(moved.ok(), await moved.text());
  expected = expected
    .replace(fragment, "")
    .replace("</section>", fragment + "</section>");
  assert.equal((await read()).content, expected);
  const start = await read({ nodeId: "dest", depth: "1" });
  assert.equal(start.node.children[0].id, nodeId);
  const browserContext = await browser.newContext({
    storageState: await (await session(first)).storageState(),
    viewport: { width: 1024, height: 768 },
  });
  const page = await browserContext.newPage();
  await page.goto(first + "/present/" + designId);
  const renderedMove = page
    .frameLocator("iframe[data-design-preview-iframe]")
    .locator(
      '[data-agent-native-node-id="dest"] > [data-agent-native-node-id="' +
        nodeId +
        '"]',
    );
  assert.equal(await renderedMove.textContent(), "Edited & moved");
  console.log(
    JSON.stringify({
      phase: "identity",
      rows: 128,
      fixtureBytes: Buffer.byteLength(expected),
      nodeId,
    }),
  );
  for (let trial = 0; trial < 10; trial++) {
    snapshot = await read();
    const row = "row-" + trial,
      text = "Updated " + trial;
    const update = {
      kind: "update-text",
      nodeId: row,
      expectedSourceText: "Row " + trial,
      text,
    };
    const calls = [
      () =>
        write(a, snapshot.versionHash, { ...insert, text: "Added " + trial }),
      () => write(b, snapshot.versionHash, update),
    ];
    if (trial % 2) calls.reverse();
    const responses = await Promise.all(calls.map((call) => call()));
    for (const response of responses)
      assert(
        response.ok(),
        "disjoint trial " + trial + " " + (await response.text()),
      );
    const insertion = responses.at(trial % 2);
    assert(insertion);
    const inserted = await insertion.json();
    const added =
      '<p data-agent-native-node-id="' +
      inserted.nodeId +
      '">Added ' +
      trial +
      "</p>";
    expected = expected
      .replace("</main>", added + "</main>")
      .replace(">Row " + trial + "</p>", ">" + text + "</p>");
    assert.equal((await read()).content, expected);
    console.log(
      JSON.stringify({
        phase: "disjoint",
        trial,
        first: trial % 2 ? "text" : "insert",
        verified: true,
      }),
    );
  }
  snapshot = await read();
  const style = {
    kind: "update-inline-style",
    nodeId: "row-0",
    property: "color",
    expectedValue: null,
  };
  const race = await Promise.all([
    write(a, snapshot.versionHash, { ...style, value: "green" }),
    write(b, snapshot.versionHash, { ...style, value: "blue" }),
  ]);
  assert.deepEqual(race.map((r) => r.status()).sort(), [200, 409]);
  const winner = race[0].ok() ? "green" : "blue";
  expected = (await read()).content;
  assert.equal((await read({ nodeId: "row-0" })).node.style.color, winner);
  const missing = await write(a, snapshot.versionHash, {
    ...insert,
    parentId: "missing",
  });
  assert.equal(missing.status(), 409);
  const beforeRemove = await read();
  const parent = expected.match(/<section [^>]*>[\s\S]*?<\/section>/)?.[0];
  assert(parent);
  assert(
    (
      await write(a, beforeRemove.versionHash, {
        kind: "exact-replace",
        search: parent,
        replace: "",
      })
    ).ok(),
  );
  expected = expected.replace(parent, "");
  const rejected = await write(b, beforeRemove.versionHash, {
    ...insert,
    parentId: "dest",
  });
  assert.equal(rejected.status(), 409);
  assert.equal((await read()).content, expected);
  const locked = await read();
  const blocked = await write(b, locked.versionHash, {
    kind: "update-text",
    nodeId: "protected",
    expectedSourceText: "Locked",
    text: "Unsafe",
  });
  assert.equal(blocked.status(), 409);
  assert.deepEqual(await read(), locked);
  console.log(
    JSON.stringify({
      phase: "conflict",
      sameProperty: race.map((r) => r.status()),
      removedParent: rejected.status(),
      lockedAncestor: blocked.status(),
    }),
  );
  const fresh = await session(first);
  const beforeDisconnect = await read();
  const cookies = (await fresh.storageState()).cookies
    .map((cookie) => cookie.name + "=" + cookie.value)
    .join("; ");
  // Simulate a client losing its receipt body after the server has acknowledged the write.
  await new Promise<void>((resolve, reject) => {
    const client = httpRequest(
      first + path("apply-source-edit"),
      {
        method: "POST",
        headers: {
          Origin: first,
          Cookie: cookies,
          "Content-Type": "application/json",
          "X-Agent-Native-CSRF": "1",
        },
      },
      (response) => {
        if (response.statusCode !== 200) {
          reject(new Error("Interrupted request HTTP " + response.statusCode));
          return;
        }
        response.destroy();
        resolve();
      },
    );
    client.on("error", reject);
    client.end(
      JSON.stringify({
        ...ref,
        expectedVersionHash: beforeDisconnect.versionHash,
        edit: {
          kind: "update-text",
          nodeId: "row-120",
          expectedSourceText: "Row 120",
          text: "Recovered",
        },
      }),
    );
  });
  const recovered = await read();
  assert.equal(
    recovered.content,
    beforeDisconnect.content.replace(">Row 120</p>", ">Recovered</p>"),
  );
  assert.equal(
    (await read({ nodeId: "row-120" })).node.sourceText,
    "Recovered",
  );
  console.log(
    JSON.stringify({
      phase: "interrupted-receipt",
      status: 200,
      freshRead: true,
    }),
  );
  const metrics = [];
  // Compare equivalent one-leaf edits. Each row begins unstyled and unused.
  for (let trial = 0; trial < 10; trial++) {
    const order = trial % 2 ? ["structured", "exact"] : ["exact", "structured"];
    for (const mode of order) {
      const row = 20 + trial,
        nodeId = "row-" + row;
      const t0 = performance.now();
      const source = mode === "exact" ? await read() : await read({ nodeId });
      const readMs = performance.now() - t0;
      const before = "Row " + row,
        after = "Bench " + row;
      const edit =
        mode === "exact"
          ? {
              kind: "exact-replace",
              search: ">" + before + "</p>",
              replace: ">" + after + "</p>",
            }
          : {
              kind: "update-text",
              nodeId,
              expectedSourceText: before,
              text: after,
            };
      const started = performance.now();
      const result = await write(
        mode === "exact" ? a : b,
        source.versionHash,
        edit,
        false,
      );
      assert(result.ok(), await result.text());
      const mutationMs = performance.now() - started;
      await page.goto(first + "/present/" + designId, {
        waitUntil: "domcontentloaded",
      });
      const frame = page.frameLocator("iframe[data-design-preview-iframe]");
      await frame
        .locator('[data-agent-native-node-id="' + nodeId + '"]')
        .filter({ hasText: after })
        .waitFor({ timeout: 20000 });
      assert.equal(
        await frame.locator("body").getAttribute("data-ready"),
        "yes",
      );
      const verifyRenderMs = performance.now() - started;
      const saved = await read();
      clearCodeLayerProjectionCache();
      const indexStart = performance.now();
      buildCodeLayerProjection(saved.content);
      const indexMs = performance.now() - indexStart;
      const updateStart = performance.now();
      compileStructuredEdit(
        saved.content,
        {
          kind: "update-text",
          nodeId,
          expectedSourceText: after,
          text: before,
        },
        nodeId,
      );
      const compileMs = performance.now() - updateStart;
      const sample = {
        phase: "perf",
        trial,
        mode,
        readBytes: Buffer.byteLength(JSON.stringify(source)),
        readMs,
        mutationMs,
        verifyRenderMs,
        indexMs,
        compileMs,
      };
      const reset = await write(
        a,
        saved.versionHash,
        {
          kind: "update-text",
          nodeId,
          expectedSourceText: after,
          text: before,
        },
        false,
      );
      assert(reset.ok(), await reset.text());
      metrics.push(sample);
      console.log(JSON.stringify(sample));
    }
  }
  const smallDesign = await a.post(path("create-design"), {
    data: { title: "Structured style fixture", projectType: "prototype" },
  });
  assert(smallDesign.ok(), await smallDesign.text());
  const smallId = (await smallDesign.json()).id;
  designs.push(smallId);
  const small = await a.post(path("create-file"), {
    data: {
      designId: smallId,
      fileType: "html",
      filename: "index.html",
      content: fixture.replace(
        rows,
        '<p data-agent-native-node-id="small">Small</p>',
      ),
    },
  });
  assert(small.ok(), await small.text());
  ref = { designId: smallId, fileId: (await small.json()).id };
  const tokenBefore = await read();
  assert(
    (
      await write(a, tokenBefore.versionHash, {
        kind: "exact-replace",
        search: ":root { --ink: red; }",
        replace: ":root { --ink: purple; }",
      })
    ).ok(),
  );
  await page.goto(first + "/present/" + smallId, {
    waitUntil: "domcontentloaded",
  });
  const frame = page.frameLocator("iframe[data-design-preview-iframe]");
  await frame.locator("main").waitFor();
  const computed = await frame
    .locator("main")
    .evaluate((el) => getComputedStyle(el).color);
  assert.equal(computed, "rgb(128, 0, 128)");
  assert.equal(
    (await read()).content,
    tokenBefore.content.replace(
      ":root { --ink: red; }",
      ":root { --ink: purple; }",
    ),
  );
  console.log(
    JSON.stringify({
      phase: "authored-and-computed",
      scope: ":root",
      authored: "purple",
      computed,
    }),
  );
  for (const mode of ["exact", "structured"]) {
    for (const metric of [
      "readBytes",
      "readMs",
      "mutationMs",
      "verifyRenderMs",
      "indexMs",
      "compileMs",
    ] as const) {
      const values = metrics
        .filter((m) => m.mode === mode)
        .map((m) => m[metric])
        .sort((a, b) => a - b);
      const low = values.at(4),
        high = values.at(5);
      assert(low !== undefined && high !== undefined && values.length === 10);
      console.log(
        JSON.stringify({
          phase: "summary",
          mode,
          metric,
          n: values.length,
          min: values[0],
          median: (low + high) / 2,
          max: values[9],
        }),
      );
    }
  }
  await browserContext.close();
} finally {
  try {
    for (const id of designs) {
      const deleted = await a.post(path("delete-design"), { data: { id } });
      assert(deleted.ok(), await deleted.text());
    }
  } finally {
    await Promise.all(contexts.map((ctx) => ctx.dispose()));
    await browser.close();
  }
}
