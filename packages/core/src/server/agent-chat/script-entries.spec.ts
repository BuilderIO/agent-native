import { describe, expect, it } from "vitest";

import { runWithRequestContext } from "../request-context.js";
import { createResourceWriteEntry } from "./resource-write-tool.js";
import {
  createAgentEngineScriptEntries,
  createCallAgentScriptEntry,
  createChatScriptEntries,
  createDocsScriptEntries,
  createResourceScriptEntries,
} from "./script-entries.js";

function classify(
  entry: { planMode?: { effect?: unknown } },
  args: Record<string, unknown>,
) {
  const effect = entry.planMode?.effect;
  expect(typeof effect).toBe("function");
  if (typeof effect !== "function") throw new Error("Missing classifier");
  return effect(args);
}

describe("cross-app script entries", () => {
  it("describes docs-search as an instruction and documentation reader", async () => {
    const entries = await createDocsScriptEntries();

    expect(entries["framework-search"]?.readOnly).toBe(true);
    expect(entries["framework-search"]?.tool.description).toContain(
      "Core, Toolkit",
    );
    expect(entries["source-search"]?.readOnly).toBe(true);
    expect(entries["source-search"]?.tool.description).toContain(
      "opt-in corpus",
    );
    const docsSearch = entries["docs-search"]?.tool;
    expect(docsSearch?.description).toContain(
      "Read bundled framework/app instructions, framework docs, and codebase skills",
    );
    expect(docsSearch?.description).toContain(
      "exact skill-<name> slug shown in the prompt",
    );
    expect(docsSearch?.description).toContain(
      "Use --query only when the page or slug is unknown",
    );
    expect(docsSearch?.description).toContain(
      "not tool discovery; use tool-search",
    );
    expect(Object.keys(docsSearch?.parameters.properties ?? {})).toEqual([
      "query",
      "slug",
      "list",
    ]);
  });

  it("keeps discovery read-only without treating delegation as read-only", async () => {
    const entries = await createCallAgentScriptEntry("analytics");

    expect(entries["describe-workspace-apps"]?.readOnly).toBe(true);
    expect(entries["call-agent"]?.readOnly).not.toBe(true);
  });

  it("allows only exact direct cross-app action reads in Plan mode", async () => {
    const entry = (await createCallAgentScriptEntry("analytics"))["call-agent"];

    expect(
      classify(entry, {
        agent: "clips",
        action: "get-recording",
        input: { id: "clip-1" },
      }),
    ).toBe("read");
    expect(
      classify(entry, {
        agent: "clips",
        action: "get-recording",
        input: {},
        message: "also summarize it",
      }),
    ).toBe("write");
    expect(
      classify(entry, {
        agent: "clips",
        action: "get-recording",
      }),
    ).toBe("unknown");
    expect(
      classify(entry, {
        agent: "clips",
        message: "summarize this clip",
      }),
    ).toBe("write");
    expect(entry.planMode?.allowedProperties).toEqual([
      "agent",
      "action",
      "input",
    ]);
    expect(entry.planMode?.requiredProperties).toEqual(["agent", "action"]);
  });
});

describe("mixed script entry Plan-mode effects", () => {
  it("limits resources, chat history, and engine management to reads", async () => {
    const resources = (await createResourceScriptEntries()).resources;
    const chats = (await createChatScriptEntries())["chat-history"];
    const engines = (await createAgentEngineScriptEntries("analytics"))[
      "manage-agent-engine"
    ];

    expect(classify(resources, { action: "list" })).toBe("read");
    expect(classify(resources, { action: "read", path: "AGENTS.md" })).toBe(
      "read",
    );
    expect(classify(resources, { action: "write" })).toBe("write");
    expect(resources.tool.description).toContain(
      "Shared writes, promotions, and deletions require per-action approval",
    );
    expect(classify(chats, { action: "search" })).toBe("read");
    expect(classify(chats, { action: "open" })).toBe("write");
    expect(classify(engines, { action: "list" })).toBe("read");
    expect(classify(engines, { action: "set" })).toBe("write");
  });

  it("requires fresh approval for shared resource mutations", async () => {
    const resources = (await createResourceScriptEntries()).resources;
    const requiresApproval = resources.needsApproval;
    expect(typeof requiresApproval).toBe("function");
    if (typeof requiresApproval !== "function") {
      throw new Error("Missing shared-resource approval gate");
    }

    expect(
      await requiresApproval({ action: "write", path: "LEARNINGS.md" }),
    ).toBe(true);
    expect(
      await requiresApproval({
        action: "write",
        path: "memory/project.md",
        scope: "shared",
      }),
    ).toBe(true);
    expect(
      await requiresApproval({
        action: "delete",
        path: "memory/project.md",
        scope: "shared",
      }),
    ).toBe(true);
    expect(
      await requiresApproval({
        action: "promote",
        path: "memory/project.md",
        scope: "shared",
      }),
    ).toBe(true);
    expect(
      await requiresApproval({
        action: "write",
        path: "LEARNINGS.md",
        scope: "personal",
      }),
    ).toBe(false);
    expect(
      await requiresApproval({
        action: "read",
        path: "LEARNINGS.md",
        scope: "shared",
      }),
    ).toBe(false);
    expect(resources.allowPersistentApproval).toBe(false);
  });

  it("describes orgless shared resource writes as deployment-wide", async () => {
    const entry = (await createResourceScriptEntries()).resources;
    const label = await runWithRequestContext({}, () =>
      entry.approvalLabel?.({
        action: "write",
        path: "LEARNINGS.md",
        content: "Shared learning proposal",
      }),
    );

    expect(label).toContain("deployment-wide shared scope");
    expect(label).toContain("agent contexts across this deployment");
    expect(label).toContain("Visibility: workspace-visible with no expiry.");
    expect(label).not.toContain("active organization");
  });

  it("discloses visibility and expiry for shared resource writes", async () => {
    const entry = (await createResourceScriptEntries()).resources;
    const label = await runWithRequestContext({ orgId: "test-org" }, () =>
      entry.approvalLabel?.({
        action: "write",
        path: "LEARNINGS.md",
        content: "Shared learning proposal",
        visibility: "agent_scratch",
      }),
    );

    expect(label).toContain("active organization's shared resource scope");
    expect(label).toContain("hidden from normal workspace listings");
    expect(label).toContain(
      "New files and existing workspace files expire after 24 hours",
    );
    expect(label).toContain(
      "an existing scratch file keeps its current expiry",
    );
    expect(label).not.toContain(
      "Every member of the active organization can see this.",
    );
  });

  it("resolves shared-write visibility defaults from the target path", async () => {
    const entry = (await createResourceScriptEntries()).resources;
    const labels = await runWithRequestContext(
      { orgId: "test-org" },
      async () => ({
        scratch: await entry.approvalLabel?.({
          action: "write",
          path: "context/notes.md",
          content: "Temporary working note",
          scope: "shared",
        }),
        durable: await entry.approvalLabel?.({
          action: "write",
          path: "LEARNINGS.md",
          content: "Durable organization learning",
          scope: "shared",
        }),
      }),
    );

    expect(labels.scratch).toContain(
      "active organization's shared resource scope",
    );
    expect(labels.scratch).toContain("hidden from normal workspace listings");
    expect(labels.scratch).toContain("expire after 24 hours");
    expect(labels.durable).toContain("every organization member");
    expect(labels.durable).toContain("workspace-visible with no expiry");
    expect(labels.durable).toContain(
      "Replacing an existing hidden scratch file makes it workspace-visible and clears its expiry.",
    );
  });

  it("shows the exact proposed file and index entry only for valid organization memory", async () => {
    const memory = (await createResourceScriptEntries())["save-memory"];
    const input = {
      name: "onboarding",
      type: "project",
      description: "First steps",
      content: "One\n  Two",
      scope: "current-org",
    };
    await runWithRequestContext({ orgId: "test-org" }, async () => {
      expect(await memory.approvalLabel?.(input)).toBe(
        [
          "Save this memory for the active organization as memory/onboarding.md?",
          "Audience: the active organization. Every member of the active organization can see this.",
          "",
          "File preview (the updated date is set when saved):",
          "---\ntype: project\ndescription: First steps\nupdated: [set when saved]\n---\n\nOne\n  Two",
          "",
          "It is also listed in the organization memory index (memory/MEMORY.md) as:",
          "- [onboarding](onboarding.md) \u2014 First steps",
          "Only this entry is added or replaced; other existing index entries are preserved.",
        ].join("\n"),
      );
      for (const field of ["name", "type", "description", "content"]) {
        expect(await memory.approvalLabel?.({ ...input, [field]: null })).toBe(
          "",
        );
      }
      expect(
        await memory.approvalLabel?.({ ...input, scope: "personal" }),
      ).toBe("");
    });
    expect(
      await runWithRequestContext({}, () => memory.approvalLabel?.(input)),
    ).toBe(
      "This memory requires an active organization and cannot be saved in the current context.",
    );
  });

  it("distinguishes clearing a shared file from invalid, personal and non-write requests", async () => {
    const { resources } = await createResourceScriptEntries();
    const write = createResourceWriteEntry(resources);
    const input = {
      path: "notes.md",
      scope: "shared",
      content: "",
      visibility: "workspace",
    };
    await runWithRequestContext({}, async () => {
      const label = await write.approvalLabel?.(input);
      expect(label).toBe(
        [
          "Write this to the deployment-wide shared file notes.md?",
          "Audience: deployment-wide shared scope. Workspace-visible files can be read by agent contexts across this deployment.",
          "Visibility: workspace-visible with no expiry. Replacing an existing hidden scratch file makes it workspace-visible and clears its expiry.",
          "",
          "Exact content that will be stored:",
          "(empty: this clears the file)",
          "",
          "(End of content.)",
        ].join("\n"),
      );
      expect(await write.approvalLabel?.({ ...input, content: null })).toBe("");
      expect(
        await resources.approvalLabel?.({ ...input, action: "read" }),
      ).toBe("");
      for (const patch of [
        { path: null },
        { content: null },
        { scope: "personal" },
        { scope: null },
      ]) {
        expect(
          await resources.approvalLabel?.({
            ...input,
            action: "write",
            ...patch,
          }),
        ).toBe("");
      }
    });
  });

  it("requires fresh approval for organization-wide save-memory writes", async () => {
    const entries = await createResourceScriptEntries();
    const saveMemory = entries["save-memory"];
    const requiresApproval = saveMemory.needsApproval;
    expect(typeof requiresApproval).toBe("function");
    if (typeof requiresApproval !== "function") {
      throw new Error("Missing organization-memory approval gate");
    }

    expect(await requiresApproval({ scope: "current-org" })).toBe(true);
    expect(await requiresApproval({ scope: "personal" })).toBe(false);
    expect(await requiresApproval({})).toBe(false);
    expect(saveMemory.allowPersistentApproval).toBe(false);
    expect(saveMemory.tool.parameters.properties.scope.enum).toEqual([
      "personal",
      "current-org",
    ]);
  });
});

describe("resources approval for jobs paths", () => {
  it.each([
    "jobs/foo.md",
    "/jobs/foo.md",
    "./jobs/foo.md",
    "notes/../jobs/foo.md",
    "jobs//nested/foo.md",
  ])("asks to write or delete %s", async (path) => {
    const gate = (await createResourceScriptEntries()).resources.needsApproval;
    if (typeof gate !== "function") throw new Error("no gate");
    expect(await gate({ action: "write", path, scope: "personal" })).toBe(true);
    expect(await gate({ action: "delete", path })).toBe(true);
  });

  it.each(["notes/foo.md", "jobsheet/foo.md", "notes/jobs/foo.md", "jobs"])(
    "does not ask for personal %s",
    async (path) => {
      const gate = (await createResourceScriptEntries()).resources
        .needsApproval;
      if (typeof gate !== "function") throw new Error("no gate");
      expect(await gate({ action: "write", path, scope: "personal" })).toBe(
        false,
      );
      expect(await gate({ action: "delete", path })).toBe(false);
    },
  );

  it("does not ask to read or list jobs", async () => {
    const gate = (await createResourceScriptEntries()).resources.needsApproval;
    if (typeof gate !== "function") throw new Error("no gate");
    expect(await gate({ action: "read", path: "jobs/foo.md" })).toBe(false);
    expect(await gate({ action: "list", prefix: "jobs/" })).toBe(false);
  });

  it("applies to write-resource", async () => {
    const gate = (await createResourceScriptEntries())["write-resource"]
      .needsApproval;
    if (typeof gate !== "function") throw new Error("no gate");
    expect(await gate({ path: "jobs/foo.md", content: "x" })).toBe(true);
    expect(await gate({ path: "notes/foo.md", content: "x" })).toBe(false);
  });
});
