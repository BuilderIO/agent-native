import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const cli = path.resolve(import.meta.dirname, "../dist/cli.js");
await test("onboarding creates local configuration once and preserves existing instructions", () => {
  const cwd = mkdtempSync(path.join(tmpdir(), "an-design-"));
  try {
    const init = () =>
      execFileSync(process.execPath, [cli, "init", "--mcp"], {
        cwd,
        stdio: "pipe",
      });
    init();
    init();
    const config = JSON.parse(
      readFileSync(path.join(cwd, ".mcp.json"), "utf8"),
    );
    assert.deepEqual(config.mcpServers["design-system"].args, [
      "--no-install",
      "an-design",
      "mcp",
    ]);
    const file = path.join(
      cwd,
      ".agents/skills/agent-native-design-system/SKILL.md",
    );
    writeFileSync(file, "custom guidance");
    assert.throws(init, /differs/);
    assert.equal(readFileSync(file, "utf8"), "custom guidance");
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});
await test("MCP discovers, compares, validates and repairs through the installed CLI", async () => {
  const client = new Client({ name: "consumer", version: "1" });
  await client.connect(
    new StdioClientTransport({ command: process.execPath, args: [cli, "mcp"] }),
  );
  try {
    const invoke = async (name: string, query: string) => {
      const answer = await client.callTool({ name, arguments: { query } });
      assert.ok(Array.isArray(answer.content));
      const first = answer.content[0];
      assert.equal(first.type, "text");
      assert.ok(!answer.isError, first.text);
      return JSON.parse(first.text);
    };
    assert.equal((await client.listTools()).tools.length, 9);
    assert.match(
      (await invoke("search_components", "PropertyNumber"))[0].path,
      /layout-properties$/,
    );
    assert.match(
      (await invoke("get_component", "Button")).declarations,
      /ButtonProps/,
    );
    for (const [request, id] of [
      ["Adjust the duration of multiple clips with one undo", "clip-editor"],
      ["Lock aspect ratio to resize frame width", "resize-frame"],
      ["Adjust mixed opacity values", "mixed-opacity"],
    ] as const) {
      const [match] = await invoke("search_components", request);
      assert.match(match.path, /layout-properties$/);
      assert.equal(match.recipes[0], id);
      const recipe = await invoke("get_recipe", id);
      assert.equal(match.examples[0].task, recipe.task);
      assert.ok(recipe.modules.includes(match.path));
    }
    const paint = await invoke("get_component", "Paint");
    assert.match(paint.path, /\/paint-editor$/);
    assert.match(paint.definition, /type Paint =/);
    assert.match(paint.definition, /interface PaintBase/);
    assert.match(paint.definition, /interface PaintStop/);
    assert.match(paint.definition, /interface PropertyBinding/);
    const layer = await invoke("get_component", "LayerRecord");
    assert.match(layer.declarations, /interface LayerRecord/);
    assert.match(layer.example, /parentId: null/);
    assert.match(
      (await invoke("get_component", "GridSize")).declarations,
      /rows: number \| "auto"/,
    );
    assert.equal(
      (await invoke("compare_components", "button,input")).length,
      2,
    );
    assert.match(
      (await invoke("get_recipe", "mixed-opacity")).source,
      /evaluateRelativeEdit/,
    );
    assert.ok(
      (await invoke("get_tokens", "line-focus")).includes("--line-focus"),
    );
    assert.match(
      (await invoke("get_composition", "input")).composition,
      /InputSlot/,
    );
    assert.match(
      (await invoke("resolve_design", "input-slot"))[0].path,
      /\/input$/,
    );
    assert.ok(
      (
        await invoke(
          "validate_usage",
          'import {MadeUp} from "@agent-native/design-system-react/button"',
        )
      ).some((d: { severity: string }) => d.severity === "error"),
    );
    assert.deepEqual(
      await invoke(
        "validate_usage",
        'import {Button} from "@agent-native/design-system-react/button"; const action=<Button>Save</Button>;',
      ),
      [],
    );
    const field = { field: 0, start: 8, end: 8, rings: 1, clipped: false };
    assert.ok(
      (
        await invoke(
          "audit_interface",
          JSON.stringify([{ ...field, rings: 2 }]),
        )
      ).length,
    );
    assert.deepEqual(
      await invoke("audit_interface", JSON.stringify([field])),
      [],
    );
    const bad = await client.callTool({
      name: "get_recipe",
      arguments: { query: "../../package.json" },
    });
    assert.equal(bad.isError, true);
  } finally {
    await client.close();
  }
});
