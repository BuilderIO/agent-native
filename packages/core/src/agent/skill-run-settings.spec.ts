import { describe, expect, it, vi } from "vitest";

vi.mock("./tool-search.js", () => ({
  TOOL_SEARCH_ACTION_NAME: "tool-search",
  createToolSearchEntry: (getRegistry: () => Record<string, unknown>) => ({
    getRegistry,
  }),
}));

import {
  canApproveSkillRead,
  requestedSkillToolScopes,
  matchesSkillToolRule,
  mergeSkillRunSettings,
  resolveSkillModelForEngine,
  withoutSkillDisallowedActions,
} from "./skill-run-settings.js";

const anthropic = {
  name: "anthropic",
  defaultModel: "claude-sonnet-5-5",
  supportedModels: [
    "claude-opus-4-8",
    "claude-opus-5-5",
    "claude-sonnet-5-5",
    "claude-haiku-5-5",
  ],
};

describe("mergeSkillRunSettings", () => {
  it("takes the first model and effort and adds up blocked tools", () => {
    expect(
      mergeSkillRunSettings([
        { disallowedTools: ["send-email"] },
        { model: "opus", effort: "high", disallowedTools: ["send-email"] },
        { model: "haiku", effort: "low", disallowedTools: ["delete-*"] },
      ]),
    ).toEqual({
      model: "opus",
      effort: "high",
      disallowedTools: ["send-email", "delete-*"],
    });
  });
});

describe("resolveSkillModelForEngine", () => {
  it("picks the newest supported model for a family alias", () => {
    expect(resolveSkillModelForEngine(anthropic, "opus")).toBe(
      "claude-opus-5-5",
    );
    expect(resolveSkillModelForEngine(anthropic, "Haiku")).toBe(
      "claude-haiku-5-5",
    );
    expect(resolveSkillModelForEngine(anthropic, "best")).toBe(
      "claude-opus-5-5",
    );
    expect(resolveSkillModelForEngine(anthropic, "sonnet[1m]")).toBe(
      "claude-sonnet-5-5",
    );
  });

  it("keeps a supported model id", () => {
    expect(resolveSkillModelForEngine(anthropic, "claude-opus-4-8")).toBe(
      "claude-opus-4-8",
    );
    expect(resolveSkillModelForEngine(anthropic, "claude-sonnet-5-5")).toBe(
      "claude-sonnet-5-5",
    );
  });

  it("keeps the chat's model for inherit, unknown models and missing families", () => {
    expect(resolveSkillModelForEngine(anthropic, undefined)).toBeUndefined();
    expect(resolveSkillModelForEngine(anthropic, "inherit")).toBeUndefined();
    expect(resolveSkillModelForEngine(anthropic, "default")).toBeUndefined();
    expect(resolveSkillModelForEngine(anthropic, "gpt-6-luna")).toBeUndefined();
    expect(resolveSkillModelForEngine(anthropic, "fable")).toBeUndefined();
  });

  it("passes a model through on an engine that takes custom ids", () => {
    expect(
      resolveSkillModelForEngine(
        { ...anthropic, name: "openrouter", acceptsCustomModels: true },
        "x-ai/grok-4.7",
      ),
    ).toBe("x-ai/grok-4.7");
  });

  it("keeps the chat's model when a custom-id engine has nothing in the family", () => {
    const ollama = {
      ...anthropic,
      name: "ollama",
      supportedModels: [],
      acceptsCustomModels: true,
    };
    expect(resolveSkillModelForEngine(ollama, "haiku")).toBeUndefined();
    expect(resolveSkillModelForEngine(ollama, "best")).toBeUndefined();
    expect(resolveSkillModelForEngine(ollama, "llama3.2")).toBe("llama3.2");
  });
});

describe("matchesSkillToolRule", () => {
  it("matches exact names and * patterns in any case", () => {
    expect(matchesSkillToolRule("send-email", "send-email")).toBe(true);
    expect(matchesSkillToolRule("Send-Email", "send-email")).toBe(true);
    expect(matchesSkillToolRule("delete-document", "delete-*")).toBe(true);
    expect(matchesSkillToolRule("mcp__slack__post", "mcp__*__post")).toBe(true);
    expect(matchesSkillToolRule("send-email-draft", "send-email")).toBe(false);
  });

  it("matches nothing for a rule that limits a tool's input", () => {
    expect(matchesSkillToolRule("bash", "Bash(rm *)")).toBe(false);
  });
});

describe("withoutSkillDisallowedActions", () => {
  const entry = {} as never;

  it("removes blocked actions and points tool search at what's left", () => {
    const actions = {
      "tool-search": entry,
      "send-email": entry,
      "delete-document": entry,
      "read-document": entry,
    };
    const kept = withoutSkillDisallowedActions(actions, [
      "send-email",
      "delete-*",
    ]);
    expect(Object.keys(kept)).toEqual(["tool-search", "read-document"]);
    const search = kept["tool-search"] as unknown as {
      getRegistry: () => Record<string, unknown>;
    };
    expect(Object.keys(search.getRegistry())).toEqual([
      "tool-search",
      "read-document",
    ]);
  });

  it("returns the same registry when nothing is blocked", () => {
    const actions = { "read-document": entry };
    expect(withoutSkillDisallowedActions(actions, [])).toBe(actions);
    expect(withoutSkillDisallowedActions(actions, ["Bash(rm *)"])).toBe(
      actions,
    );
  });
});

describe("skill read scopes", () => {
  const ref = {
    type: "skill",
    source: "resource",
    path: "skills/notes/SKILL.md",
  };
  const content =
    "---\nname: notes\nallowed-tools: [read-page, read-secret, 'read-*', 'Bash(foo)']\ndisallowed-tools: [read-sec*]\n---\nRead notes";
  const resource = { id: "resource-a", path: ref.path };
  const scopesFor = (refs: Map<typeof ref, string | null>) =>
    requestedSkillToolScopes(refs, resource);
  it("only trusts selected skill resources and separates same-content replacements", () => {
    const refs = new Map([[ref, content]]);
    const notes = { ...resource, path: "skills/notes/ref/other.md" };
    expect(requestedSkillToolScopes(refs, notes).size).toBe(0);
    expect(requestedSkillToolScopes(refs, undefined).size).toBe(0);
    expect(
      scopesFor(new Map([[{ ...ref, path: notes.path }, content]])).size,
    ).toBe(0);
    const selected = scopesFor(refs).get("read-page");
    expect(
      requestedSkillToolScopes(refs, { ...resource, id: "required" }).get(
        "read-page",
      ),
    ).not.toBe(selected);
    expect(
      requestedSkillToolScopes(refs, {
        ...resource,
        path: "skills/renamed.md",
      }).get("read-page"),
    ).not.toBe(selected);
  });
  it("accepts only exact names in one explicitly applied imported skill", () => {
    const scopes = scopesFor(new Map([[ref, content]]));
    expect([...scopes.keys()]).toEqual(["read-page"]);
    expect(
      scopesFor(new Map([[ref, content + "!"]])).get("read-page"),
    ).not.toBe(scopes.get("read-page"));
    expect(scopesFor(new Map([[ref, null]])).size).toBe(0);
    expect(
      scopesFor(
        new Map([
          [ref, content],
          [{ ...ref }, content],
        ]),
      ).size,
    ).toBe(0);
    expect(
      scopesFor(new Map([[{ ...ref, source: "codebase" }, content]])).size,
    ).toBe(0);
    expect(
      scopesFor(
        new Map([
          [ref, content.replace("name: notes", "user-invocable: false")],
        ]),
      ).size,
    ).toBe(0);
  });
  it("keeps writes, mixed tools and mandatory prompts out of the offer", () => {
    expect(canApproveSkillRead({ readOnly: true }, true)).toBe(true);
    expect(canApproveSkillRead({ readOnly: true }, false)).toBe(false);
    expect(canApproveSkillRead({}, true)).toBe(false);
    expect(
      canApproveSkillRead(
        { readOnly: true, allowPersistentApproval: false },
        true,
      ),
    ).toBe(false);
    expect(
      canApproveSkillRead(
        { readOnly: true, approvalProof: "review-page" },
        true,
      ),
    ).toBe(false);
  });
});
