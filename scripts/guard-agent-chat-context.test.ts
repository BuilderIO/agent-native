import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, it } from "node:test";

import {
  MAX_AGENT_INSTRUCTION_CHARS,
  MAX_DECLARED_STARTER_TOOLS,
  analyzeAgentChatContextPolicy,
  checkAgentInstructionSizes,
  checkAgentChatContextPolicies,
} from "./guard-agent-chat-context";

describe("agent chat context policy guard", () => {
  it("requires an explicit compact first-request policy", () => {
    const policy = analyzeAgentChatContextPolicy({
      file: "templates/example/server/plugins/agent-chat.ts",
      source: "export default createAgentChatPlugin({ actions });",
    });

    assert.equal(policy?.errors.length, 1);
    assert.match(policy?.errors[0] ?? "", /initialToolNames or leanPrompt/);
  });

  it("accepts lean prompts without a starter array", () => {
    const policy = analyzeAgentChatContextPolicy({
      file: "templates/example/server/plugins/agent-chat.ts",
      source: "export default createAgentChatPlugin({ leanPrompt: true });",
    });

    assert.deepEqual(policy?.errors, []);
    assert.equal(policy?.leanPrompt, true);
  });

  it("counts a local static starter array", () => {
    const policy = analyzeAgentChatContextPolicy({
      file: "templates/example/server/plugins/agent-chat.ts",
      source: `
        const INITIAL_TOOL_NAMES = ["view-screen", "navigate"];
        export default createAgentChatPlugin({ initialToolNames: INITIAL_TOOL_NAMES });
      `,
    });

    assert.deepEqual(policy?.errors, []);
    assert.equal(policy?.starterToolCount, 2);
    assert.deepEqual(policy?.starterToolNames, ["view-screen", "navigate"]);
  });

  it("rejects dynamic or oversized starter catalogs", () => {
    const dynamic = analyzeAgentChatContextPolicy({
      file: "templates/dynamic/server/plugins/agent-chat.ts",
      source: `
        const INITIAL_TOOL_NAMES = ["view-screen", ...extraTools];
        export default createAgentChatPlugin({ initialToolNames: INITIAL_TOOL_NAMES });
      `,
    });
    assert.match(dynamic?.errors[0] ?? "", /static array/);

    const names = Array.from(
      { length: MAX_DECLARED_STARTER_TOOLS + 1 },
      (_, index) => `"tool-${index}"`,
    ).join(",");
    const oversized = analyzeAgentChatContextPolicy({
      file: "templates/large/server/plugins/agent-chat.ts",
      source: `
        const INITIAL_TOOL_NAMES = [${names}];
        export default createAgentChatPlugin({ initialToolNames: INITIAL_TOOL_NAMES });
      `,
    });
    assert.equal(oversized?.starterToolCount, MAX_DECLARED_STARTER_TOOLS + 1);
    assert.match(oversized?.errors[0] ?? "", /first-request ceiling/);
  });

  it("ignores re-export-only agent chat plugin files", () => {
    const policy = analyzeAgentChatContextPolicy({
      file: "templates/dispatch/server/plugins/agent-chat.ts",
      source:
        'export { dispatchAgentChatPlugin as default } from "@agent-native/dispatch/server";',
    });

    assert.equal(policy, null);
  });
});

describe("starter tool availability", () => {
  it("accepts the framework data widget and rejects unknown tools", () => {
    const root = mkdtempSync(path.join(tmpdir(), "agent-chat-context-"));
    try {
      const frameworkDir = path.join(root, "packages/core/src");
      const pluginDir = path.join(root, "templates/example/server/plugins");
      mkdirSync(frameworkDir, { recursive: true });
      mkdirSync(pluginDir, { recursive: true });
      writeFileSync(path.join(frameworkDir, "framework-tools.ts"), "");
      writeFileSync(
        path.join(pluginDir, "agent-chat.ts"),
        'createAgentChatPlugin({ initialToolNames: ["render-data-widget", "unknown-tool"] });',
      );

      const { errors } = checkAgentChatContextPolicies(root);
      assert.equal(errors.length, 1);
      assert.match(errors[0] ?? "", /unknown-tool/);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

void describe("namespaced action discovery", () => {
  void it("names actions in a subfolder with the folder as a prefix", () => {
    const root = mkdtempSync(path.join(tmpdir(), "agent-chat-context-"));
    try {
      const pluginDir = path.join(root, "templates/example/server/plugins");
      const nestedDir = path.join(root, "templates/example/actions/mods");
      mkdirSync(path.join(root, "packages/core/src"), { recursive: true });
      mkdirSync(pluginDir, { recursive: true });
      mkdirSync(nestedDir, { recursive: true });
      writeFileSync(
        path.join(root, "packages/core/src/framework-tools.ts"),
        "",
      );
      writeFileSync(
        path.join(nestedDir, "create-draft.ts"),
        "defineAction({})",
      );
      writeFileSync(
        path.join(pluginDir, "agent-chat.ts"),
        'createAgentChatPlugin({ initialToolNames: ["mods-create-draft", "create-draft"] });',
      );

      const { errors } = checkAgentChatContextPolicies(root);
      assert.equal(errors.length, 1);
      assert.match(errors[0] ?? "", /"create-draft"/);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

describe("agent instruction size guard", () => {
  const repoRoot = path.resolve(import.meta.dirname, "..");

  it("keeps the analytics guide inside the compact-prompt cap", () => {
    const { sizes } = checkAgentInstructionSizes(repoRoot);
    const analytics = sizes.find(
      (entry) => entry.file === "templates/analytics/AGENTS.md",
    );

    assert.ok(
      analytics,
      "expected templates/analytics/AGENTS.md to be checked",
    );
    assert.equal(
      analytics.overCap,
      false,
      `templates/analytics/AGENTS.md is ${analytics.chars} chars; anything past ${MAX_AGENT_INSTRUCTION_CHARS} is silently dropped before the model sees it`,
    );
  });

  it("fails any agent instruction file that overflows the compact-prompt cap", () => {
    const { errors } = checkAgentInstructionSizes(repoRoot);

    assert.equal(
      errors.length,
      0,
      `unexpected instruction-size failures:\n${errors.join("\n")}`,
    );
  });
});
