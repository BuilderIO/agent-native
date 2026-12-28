import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";

import {
  ActionError,
  defineAction as definePortableAction,
  fail as portableFail,
  isActionError,
} from "@agent-native/actions/contract";
import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { workspaceRoot } from "../../vitest.workspace-root.js";
import {
  ActionContractError,
  isActionContractError,
  isActionDefinitionError,
} from "../action.js";
import { wireChatStarterContract } from "../cli/app-quality-scaffold.js";
import {
  filterFrameworkToolGroups,
  resolveFrameworkTools,
} from "../framework-tools.js";
import {
  ALWAYS_ON_CORE_ACTIONS,
  autoDiscoverActions,
  CORE_ACTION_GROUPS,
  listDevActionFiles,
  loadActionsFromStaticRegistry,
  mergeCoreSharingActions,
} from "./action-discovery.js";
import * as runtimeSource from "./runtime-source-module.js";

const CORE_ACTION_DISCOVERY_TIMEOUT_MS = 15_000;
const tmpDirs: string[] = [];

afterEach(() => {
  for (const dir of tmpDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

const plainAction = (msg: string) =>
  [
    "export default {",
    '  tool: { description: "x", parameters: { type: "object", properties: {} } },',
    "  readOnly: true,",
    `  run: async () => ({ message: "${msg}" }),`,
    "};",
  ].join("\n");

describe("action discovery in subfolders", () => {
  const makeDir = () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "agent-native-nested-"));
    tmpDirs.push(dir);
    const actionsDir = path.join(dir, "actions");
    fs.mkdirSync(path.join(actionsDir, "billing"), { recursive: true });
    fs.mkdirSync(path.join(actionsDir, "_shared"), { recursive: true });
    return { dir, actionsDir };
  };

  it("discovers the chat starter screen actions alongside other actions and reports broken imports", async () => {
    const { dir, actionsDir } = makeDir();
    fs.mkdirSync(path.join(dir, "app"));
    fs.copyFileSync(
      path.join(workspaceRoot, "templates/chat/app/root.tsx"),
      path.join(dir, "app/root.tsx"),
    );
    wireChatStarterContract(dir, "inbox", "Inbox");
    fs.writeFileSync(
      path.join(dir, "package.json"),
      JSON.stringify({ type: "module" }),
    );
    const modules = path.join(dir, "node_modules");
    fs.mkdirSync(path.join(modules, "@agent-native"), { recursive: true });
    const core = path.resolve(import.meta.dirname, "../..");
    fs.symlinkSync(core, path.join(modules, "@agent-native/core"), "junction");
    fs.symlinkSync(
      path.join(core, "node_modules/zod"),
      path.join(modules, "zod"),
      "junction",
    );
    fs.writeFileSync(path.join(actionsDir, "ping.ts"), plainAction("pong"));
    fs.writeFileSync(
      path.join(actionsDir, "broken.ts"),
      'import "./missing.js";',
    );
    const nodeLoader: typeof runtimeSource = createRequire(import.meta.url)(
      "./runtime-source-module.ts",
    );
    const loader = vi
      .spyOn(runtimeSource, "importRuntimeSourceModule")
      .mockImplementation(nodeLoader.importRuntimeSourceModule);
    const warn = vi.spyOn(console, "warn");
    try {
      const registry = await autoDiscoverActions(actionsDir);
      expect(registry.navigate).toHaveProperty("run", expect.any(Function));
      expect(registry["view-screen"]).toHaveProperty(
        "run",
        expect.any(Function),
      );
      expect(registry).not.toHaveProperty("broken");
      await expect(registry.ping.run({})).resolves.toEqual({ message: "pong" });
      expect(warn).toHaveBeenCalledWith(
        expect.stringMatching(/broken\.ts[\s\S]*missing\.js/),
      );
    } finally {
      loader.mockRestore();
      warn.mockRestore();
    }
  });

  it("registers subfolder actions under a hyphen-joined name", async () => {
    const { dir, actionsDir } = makeDir();
    fs.writeFileSync(path.join(actionsDir, "ping.ts"), plainAction("ping"));
    fs.writeFileSync(
      path.join(actionsDir, "billing", "create-invoice.ts"),
      plainAction("invoice"),
    );
    fs.writeFileSync(
      path.join(actionsDir, "_shared", "hidden.ts"),
      plainAction("hidden"),
    );
    const registry = await autoDiscoverActions(actionsDir);
    expect(Object.keys(registry)).toEqual(
      expect.arrayContaining(["ping", "billing-create-invoice"]),
    );
    expect(registry["_shared-hidden"]).toBeUndefined();
    expect(registry["hidden"]).toBeUndefined();
    const files = await listDevActionFiles(dir);
    expect(files.map((f) => path.relative(actionsDir, f)).sort()).toEqual([
      path.join("billing", "create-invoice.ts"),
      "ping.ts",
    ]);
  });

  it("fails boot when two files resolve to the same action name", async () => {
    const { actionsDir } = makeDir();
    fs.writeFileSync(
      path.join(actionsDir, "billing-create-invoice.ts"),
      plainAction("flat"),
    );
    fs.writeFileSync(
      path.join(actionsDir, "billing", "create-invoice.ts"),
      plainAction("nested"),
    );
    await expect(autoDiscoverActions(actionsDir)).rejects.toSatisfy(
      (err: unknown) =>
        isActionDefinitionError(err) &&
        String((err as Error).message).includes("billing-create-invoice"),
    );
  });
});

describe("action discovery", () => {
  it("excludes the Design test fixture from dev action discovery", async () => {
    const files = await listDevActionFiles(
      path.join(workspaceRoot, "templates/design"),
    );
    expect(
      files.some((file) => path.basename(file) === "generate-design.ts"),
    ).toBe(true);
    expect(
      files.some((file) =>
        path.basename(file).includes("generate-design.test-fixtures"),
      ),
    ).toBe(false);
  });

  it(
    "loads TypeScript action files from plain source directories",
    async () => {
      const actionsDir = fs.mkdtempSync(
        path.join(os.tmpdir(), "agent-native-actions-"),
      );
      tmpDirs.push(actionsDir);
      fs.writeFileSync(
        path.join(actionsDir, "hello.ts"),
        [
          "export default {",
          '  tool: { description: "Greet", parameters: { type: "object", properties: {} } },',
          "  readOnly: true,",
          '  run: async () => ({ message: "Hello from TS" }),',
          "};",
          "",
        ].join("\n"),
      );

      const registry = await autoDiscoverActions(actionsDir);

      expect(registry.hello).toBeDefined();
      expect(registry.hello.readOnly).toBe(true);
      await expect(registry.hello.run({})).resolves.toEqual({
        message: "Hello from TS",
      });
    },
    CORE_ACTION_DISCOVERY_TIMEOUT_MS,
  );

  it(
    "fails discovery on malformed searchHints but still skips a module that cannot import",
    async () => {
      const actionsDir = fs.mkdtempSync(
        path.join(os.tmpdir(), "agent-native-actions-"),
      );
      tmpDirs.push(actionsDir);
      fs.writeFileSync(
        path.join(actionsDir, "cli-script.ts"),
        'throw new Error("CLI scripts run at import");\n',
      );
      fs.writeFileSync(
        path.join(actionsDir, "manage-rules.ts"),
        [
          "export default {",
          '  tool: { description: "Rules", parameters: { type: "object", properties: {} } },',
          '  searchHints: ["inbox rule", 7],',
          "  run: async () => ({}),",
          "};",
          "",
        ].join("\n"),
      );

      await expect(autoDiscoverActions(actionsDir)).rejects.toSatisfy(
        (error) =>
          isActionDefinitionError(error) &&
          error.actionName === "manage-rules" &&
          /Action "manage-rules": searchHints/.test(error.message),
      );

      fs.rmSync(path.join(actionsDir, "manage-rules.ts"));
      const registry = await autoDiscoverActions(actionsDir);
      expect(registry).not.toHaveProperty("cli-script");
      expect(registry).not.toHaveProperty("manage-rules");
    },
    CORE_ACTION_DISCOVERY_TIMEOUT_MS,
  );

  it(
    "fails merging core actions when one defines itself wrongly",
    async () => {
      vi.resetModules();
      vi.doMock("../sharing/actions/share-resource.js", () => ({
        get default() {
          throw Object.assign(new TypeError("searchHints must be valid."), {
            name: "ActionDefinitionError",
            actionDefinitionError: true,
          });
        },
      }));
      try {
        const discovery = await import("./action-discovery.js");
        await expect(discovery.mergeCoreSharingActions({})).rejects.toSatisfy(
          (error) =>
            isActionDefinitionError(error) &&
            error.actionName === "share-resource",
        );
      } finally {
        vi.doUnmock("../sharing/actions/share-resource.js");
        vi.resetModules();
      }
    },
    CORE_ACTION_DISCOVERY_TIMEOUT_MS,
  );

  it(
    "fails discovery on a bad definition in workspace-core or the core actions",
    async () => {
      const appActions = fs.mkdtempSync(
        path.join(os.tmpdir(), "agent-native-actions-"),
      );
      const workspaceActions = fs.mkdtempSync(
        path.join(os.tmpdir(), "agent-native-workspace-actions-"),
      );
      tmpDirs.push(appActions, workspaceActions);
      fs.writeFileSync(
        path.join(workspaceActions, "shared-rules.ts"),
        [
          "export default {",
          '  tool: { description: "Rules", parameters: { type: "object", properties: {} } },',
          '  searchHints: "inbox rule",',
          "  run: async () => ({}),",
          "};",
          "",
        ].join("\n"),
      );
      const rejectsNamed = async (actionName: string) => {
        const discovery = await import("./action-discovery.js");
        await expect(
          discovery.autoDiscoverActions(appActions),
        ).rejects.toSatisfy(
          (error) =>
            isActionDefinitionError(error) && error.actionName === actionName,
        );
      };

      try {
        vi.resetModules();
        vi.doMock("../deploy/workspace-core.js", () => ({
          getWorkspaceCoreExports: async () => ({
            actionsDir: workspaceActions,
          }),
        }));
        await rejectsNamed("shared-rules");

        vi.doUnmock("../deploy/workspace-core.js");
        vi.resetModules();
        vi.doMock("../sharing/actions/share-resource.js", () => ({
          get default() {
            throw Object.assign(new TypeError("searchHints must be valid."), {
              name: "ActionDefinitionError",
              actionDefinitionError: true,
            });
          },
        }));
        await rejectsNamed("share-resource");
      } finally {
        vi.doUnmock("../deploy/workspace-core.js");
        vi.doUnmock("../sharing/actions/share-resource.js");
        vi.resetModules();
      }
    },
    CORE_ACTION_DISCOVERY_TIMEOUT_MS,
  );

  it(
    "fails on malformed searchHints in the generated registry a bundle falls back to",
    async () => {
      const root = fs.mkdtempSync(
        path.join(os.tmpdir(), "agent-native-bundle-"),
      );
      tmpDirs.push(root);
      fs.mkdirSync(path.join(root, "actions"));
      fs.mkdirSync(path.join(root, ".generated"));
      const writeRegistry = (searchHints: string) =>
        fs.writeFileSync(
          path.join(root, ".generated", `actions-registry.js`),
          [
            "export default {",
            '  "manage-rules": { default: {',
            '    tool: { description: "Rules", parameters: { type: "object", properties: {} } },',
            `    searchHints: ${searchHints},`,
            "    run: async () => ({}),",
            "  } },",
            "};",
            "",
          ].join("\n"),
        );

      writeRegistry('["inbox rule", 7]');
      await expect(
        autoDiscoverActions(path.join(root, "actions")),
      ).rejects.toSatisfy(
        (error) =>
          isActionDefinitionError(error) && error.actionName === "manage-rules",
      );
    },
    CORE_ACTION_DISCOVERY_TIMEOUT_MS,
  );

  it("preserves explicit readOnly false from static defineAction entries", () => {
    const registry = loadActionsFromStaticRegistry({
      "mutating-read": {
        default: {
          tool: { description: "Mutating read", parameters: {} },
          http: { method: "GET" },
          readOnly: false,
          run: async () => ({ ok: true }),
        },
      },
    });

    expect(registry["mutating-read"].readOnly).toBe(false);
  });

  it("preserves Standard Schema metadata from static action entries", () => {
    const schema = {
      "~standard": { validate: async () => ({ value: {} }) },
    };
    const registry = loadActionsFromStaticRegistry({
      "schema-read": {
        default: {
          tool: { description: "Schema read", parameters: {} },
          schema,
          readOnly: true,
          run: async () => ({ ok: true }),
        },
      },
    });

    expect(registry["schema-read"].schema).toBe(schema);
  });

  it("preserves explicit MCP annotations from static action entries", () => {
    const mcpAnnotations = {
      readOnlyHint: false,
      destructiveHint: true,
      openWorldHint: false,
    };
    const registry = loadActionsFromStaticRegistry({
      "update-design": {
        default: {
          tool: { description: "Update a design", parameters: {} },
          mcpAnnotations,
          run: async () => ({ ok: true }),
        },
      },
    });

    expect(registry["update-design"].mcpAnnotations).toEqual(mcpAnnotations);
  });

  it(
    "makes audit reads available with a static registry while respecting disabled groups",
    async () => {
      const registry = loadActionsFromStaticRegistry({});
      await mergeCoreSharingActions(registry);
      const enabled = filterFrameworkToolGroups(
        registry,
        resolveFrameworkTools({}).disabledGroups,
      );
      const disabled = filterFrameworkToolGroups(
        registry,
        resolveFrameworkTools({ frameworkTools: { audit: false } })
          .disabledGroups,
      );
      for (const name of ["list-audit-events", "get-audit-event"]) {
        expect(enabled[name]?.readOnly).toBe(true);
        expect(disabled[name]).toBeUndefined();
        expect(registry[name]).toBeDefined();
      }
    },
    CORE_ACTION_DISCOVERY_TIMEOUT_MS,
  );

  it(
    "keeps the visibility action's approval question when an app mounts the core sharing actions",
    async () => {
      const registry = loadActionsFromStaticRegistry({});
      await mergeCoreSharingActions(registry);
      const { default: setResourceVisibility } =
        await import("../sharing/actions/set-resource-visibility.js");

      expect(setResourceVisibility.approvalLabel).toBeTypeOf("function");
      expect(registry["set-resource-visibility"]?.approvalLabel).toBe(
        setResourceVisibility.approvalLabel,
      );
    },
    CORE_ACTION_DISCOVERY_TIMEOUT_MS,
  );

  it("preserves grounding metadata from static action entries", () => {
    const registry = loadActionsFromStaticRegistry({
      "grounded-query": {
        default: {
          tool: { description: "Grounded query", parameters: {} },
          grounding: true,
          run: async () => ({ ok: true }),
        },
      },
      "metadata-read": {
        tool: { description: "Metadata read", parameters: {} },
        grounding: false,
        run: async () => ({ ok: true }),
      },
    });

    expect(registry["grounded-query"].grounding).toBe(true);
    expect(registry["metadata-read"].grounding).toBe(false);
  });

  it("preserves explicit readOnly false from named action entries", () => {
    const registry = loadActionsFromStaticRegistry({
      "named-mutating-read": {
        tool: { description: "Named mutating read", parameters: {} },
        http: { method: "GET" },
        readOnly: false,
        run: async () => ({ ok: true }),
      },
    });

    expect(registry["named-mutating-read"].readOnly).toBe(false);
  });

  it("preserves explicit parallelSafe metadata", () => {
    const registry = loadActionsFromStaticRegistry({
      "safe-write": {
        default: {
          tool: { description: "Safe write", parameters: {} },
          parallelSafe: true,
          run: async () => ({ ok: true }),
        },
      },
    });

    expect(registry["safe-write"].parallelSafe).toBe(true);
  });

  it("preserves the explicit changeEvents opt-out", () => {
    const registry = loadActionsFromStaticRegistry({
      "save-position": {
        default: {
          tool: { description: "Save position", parameters: {} },
          changeEvents: false,
          run: async () => ({ ok: true }),
        },
      },
    });

    expect(registry["save-position"].changeEvents).toBe(false);
  });

  it("preserves the declared changeResource", () => {
    const changeResource = (input: { id: string }) => ({
      resourceType: "document",
      resourceId: input.id,
    });
    const registry = loadActionsFromStaticRegistry({
      "update-doc": {
        default: {
          tool: { description: "Update doc", parameters: {} },
          changeResource,
          run: async () => ({ ok: true }),
        },
      },
    });

    expect(registry["update-doc"].changeResource).toBe(changeResource);
  });

  it("preserves request-scoped action discovery predicates", () => {
    const available = vi.fn(() => true);
    const registry = loadActionsFromStaticRegistry({
      "feature-action": {
        default: {
          tool: { description: "Feature action", parameters: {} },
          agentDiscoveryAvailable: available,
          run: async () => ({ ok: true }),
        },
      },
    });

    expect(registry["feature-action"].agentDiscoveryAvailable).toBe(available);
  });

  it("preserves explicit endsTurn metadata", () => {
    const registry = loadActionsFromStaticRegistry({
      "show-questions": {
        default: {
          tool: { description: "Show questions", parameters: {} },
          endsTurn: true,
          run: async () => ({ ok: true }),
        },
      },
    });

    expect(registry["show-questions"].endsTurn).toBe(true);
  });

  it("preserves explicit duplicate-read opt-out metadata", () => {
    const registry = loadActionsFromStaticRegistry({
      "poll-run": {
        default: {
          tool: { description: "Poll run status", parameters: {} },
          readOnly: true,
          dedupe: false,
          run: async () => ({ status: "running" }),
        },
      },
    });

    expect(registry["poll-run"].dedupe).toBe(false);
  });

  it("preserves explicit allowInPlanMode false metadata", () => {
    const registry = loadActionsFromStaticRegistry({
      "act-only-read": {
        default: {
          tool: { description: "Act-only read", parameters: {} },
          readOnly: true,
          allowInPlanMode: false,
          run: async () => ({ ok: true }),
        },
      },
    });

    expect(registry["act-only-read"].allowInPlanMode).toBe(false);
  });

  it("preserves Plan-mode effect metadata", () => {
    const classify = (args: any) =>
      args.action === "list" ? ("read" as const) : ("write" as const);
    const registry = loadActionsFromStaticRegistry({
      "mixed-records": {
        default: {
          tool: { description: "Manage records", parameters: {} },
          planMode: {
            effect: classify,
            allowedValues: { action: ["list"] },
            allowedProperties: ["action"],
            requiredProperties: ["action"],
          },
          run: async () => ({ ok: true }),
        },
      },
    });

    expect(registry["mixed-records"].planMode).toEqual({
      effect: classify,
      allowedValues: { action: ["list"] },
      allowedProperties: ["action"],
      requiredProperties: ["action"],
    });
  });

  it("preserves per-tool timeout and result limits", () => {
    const registry = loadActionsFromStaticRegistry({
      "slow-provider": {
        default: {
          tool: { description: "Slow provider", parameters: {} },
          timeoutMs: 120_000,
          maxResultChars: 10_000,
          maxBodyBytes: 2_048,
          run: async () => ({ ok: true }),
        },
      },
    });

    expect(registry["slow-provider"].timeoutMs).toBe(120_000);
    expect(registry["slow-provider"].maxResultChars).toBe(10_000);
    expect(registry["slow-provider"].maxBodyBytes).toBe(2_048);
  });

  it("preserves agentTool:false so discovery keeps it hidden from the agent", () => {
    const registry = loadActionsFromStaticRegistry({
      "ui-sync": {
        default: {
          tool: { description: "Sync UI selection", parameters: {} },
          agentTool: false,
          run: async () => ({ ok: true }),
        },
      },
    });

    expect(registry["ui-sync"].agentTool).toBe(false);
  });

  it.each([false, true])(
    "preserves persistInChatHistory:%s from static entries",
    (persistInChatHistory) => {
      const registry = loadActionsFromStaticRegistry({
        "read-sensitive-record": {
          default: {
            tool: { description: "Read a synthetic record", parameters: {} },
            persistInChatHistory,
            run: async () => ({ ok: true }),
          },
        },
      });

      expect(registry["read-sensitive-record"].persistInChatHistory).toBe(
        persistInChatHistory,
      );
    },
  );

  it("preserves requiresAuth:false from static defineAction entries", () => {
    const registry = loadActionsFromStaticRegistry({
      "public-metadata": {
        default: {
          tool: { description: "Public metadata", parameters: {} },
          http: { method: "GET" },
          readOnly: true,
          requiresAuth: false,
          run: async () => ({ ok: true }),
        },
      },
    });

    expect(registry["public-metadata"].requiresAuth).toBe(false);
  });

  it("preserves publicAgent metadata from static defineAction entries", () => {
    const registry = loadActionsFromStaticRegistry({
      "public-search": {
        default: {
          tool: { description: "Public search", parameters: {} },
          publicAgent: {
            expose: true,
            readOnly: true,
            requiresAuth: false,
            isConsequential: false,
          },
          run: async () => ({ ok: true }),
        },
      },
    });

    expect(registry["public-search"].publicAgent).toEqual({
      expose: true,
      readOnly: true,
      requiresAuth: false,
      isConsequential: false,
    });
  });

  it("preserves MCP Apps metadata from static defineAction entries", () => {
    const mcpApp = {
      resource: {
        title: "Preview",
        html: "<!doctype html><p>Preview</p>",
        csp: { connectDomains: ["https://example.com"] },
      },
      visibility: ["model", "app"],
    };
    const registry = loadActionsFromStaticRegistry({
      "preview-thing": {
        default: {
          tool: { description: "Preview thing", parameters: {} },
          mcpApp,
          run: async () => ({ ok: true }),
        },
      },
    });

    expect(registry["preview-thing"].mcpApp).toBe(mcpApp);
  });

  it("preserves a boolean needsApproval gate through discovery", () => {
    const registry = loadActionsFromStaticRegistry({
      "send-email": {
        default: {
          tool: { description: "Send email", parameters: {} },
          needsApproval: true,
          run: async () => ({ ok: true }),
        },
      },
    });

    expect(registry["send-email"].needsApproval).toBe(true);
  });

  it("preserves a predicate needsApproval gate through discovery", () => {
    const gate = (args: { to?: string }) =>
      Boolean(args.to?.endsWith("@external.com"));
    const registry = loadActionsFromStaticRegistry({
      "send-email-named": {
        tool: { description: "Send email", parameters: {} },
        needsApproval: gate,
        run: async () => ({ ok: true }),
      },
    });

    expect(registry["send-email-named"].needsApproval).toBe(gate);
  });

  it("preserves a per-call-only approval policy through discovery", () => {
    const registry = loadActionsFromStaticRegistry({
      "send-email": {
        default: {
          tool: { description: "Send email", parameters: {} },
          needsApproval: true,
          allowPersistentApproval: false,
          run: async () => ({ ok: true }),
        },
      },
    });

    expect(registry["send-email"].allowPersistentApproval).toBe(false);
  });

  it("preserves the zone an approval summary gives zoneless times", () => {
    const registry = loadActionsFromStaticRegistry({
      "create-event": {
        default: {
          tool: { description: "Create an event", parameters: {} },
          needsApproval: true,
          zonelessTimes: "calendar",
          run: async () => ({ ok: true }),
        },
      },
    });

    expect(registry["create-event"].zonelessTimes).toBe("calendar");
  });

  it("threads the http config through named and default static entries", () => {
    const registry = loadActionsFromStaticRegistry({
      "named-get": {
        tool: { description: "Named GET", parameters: {} },
        http: { method: "GET", path: "/custom" },
        run: async () => ({ ok: true }),
      },
      "default-post": {
        default: {
          tool: { description: "Default POST", parameters: {} },
          http: { method: "POST" },
          run: async () => ({ ok: true }),
        },
      },
    });
    expect(registry["named-get"].http).toEqual({
      method: "GET",
      path: "/custom",
    });
    expect(registry["default-post"].http).toEqual({ method: "POST" });
  });

  it("skips null/undefined and shape-less modules without throwing", () => {
    const registry = loadActionsFromStaticRegistry({
      "is-null": null as any,
      "is-undefined": undefined as any,
      "no-tool": { run: async () => "x" } as any,
      "no-run": { tool: { description: "d", parameters: {} } } as any,
      "default-not-callable": { default: { tool: {}, run: 42 } } as any,
      "valid-one": {
        tool: { description: "valid", parameters: {} },
        run: async () => "ok",
      },
    });
    expect(Object.keys(registry)).toEqual(["valid-one"]);
  });

  it("wraps a bare default function as a CLI-style action and captures its output", async () => {
    const seenArgs: string[][] = [];
    const registry = loadActionsFromStaticRegistry({
      greet: {
        default: async (args: string[]) => {
          seenArgs.push(args);
          console.log(`hello ${args[1] ?? ""}`.trim());
        },
      },
    });

    const entry = registry["greet"];
    expect(entry).toBeDefined();
    expect(entry.tool.parameters?.properties).toHaveProperty("args");

    const out = await entry.run({ args: '--name "Ada Lovelace"' });
    expect(seenArgs[0]).toEqual(["--name", "Ada Lovelace"]);
    expect(out).toContain("hello Ada Lovelace");
  });

  it("preserves a quoted option-like value in string CLI args", async () => {
    const seenArgs: string[][] = [];
    const registry = loadActionsFromStaticRegistry({
      content: {
        default: async (args: string[]) => {
          seenArgs.push(args);
        },
      },
    });
    const content = "---\nname: spell-check\n---\n# Spell check";

    await registry["content"].run({
      args: `--content '${content}' --verbose`,
    });

    expect(seenArgs[0]).toEqual([`--content=${content}`, "--verbose"]);
  });

  it("preserves arbitrary key/value params in CLI tokens", async () => {
    const seenArgs: string[][] = [];
    const content = "---\nname: spell-check\n---\n# Spell check";
    const registry = loadActionsFromStaticRegistry({
      "kv-action": {
        default: async (args: string[]) => {
          seenArgs.push(args);
        },
      },
    });

    await registry["kv-action"].run({
      id: "abc",
      title: "Hi there",
      content,
    });
    expect(seenArgs[0]).toEqual([
      "--id",
      "abc",
      "--title",
      "Hi there",
      `--content=${content}`,
    ]);
  });

  it(
    "preserves toolCallable:false on merged core sharing actions (audit-H5)",
    async () => {
      // Regression guard: mergeCoreSharingActions must carry the security-relevant
      // toolCallable:false flag from the action defs into the registry, otherwise
      // the tools-iframe bridge 403 in action-routes.ts never fires and a
      // sandboxed extension could change resource visibility / revoke shares.
      const registry: Record<string, any> = {};
      await mergeCoreSharingActions(registry);

      for (const name of [
        "share-resource",
        "unshare-resource",
        "set-resource-visibility",
        "offboard-member",
      ]) {
        expect(registry[name], `${name} should be merged`).toBeDefined();
        expect(
          registry[name].toolCallable,
          `${name} must keep toolCallable:false`,
        ).toBe(false);
      }
      expect(registry["offboard-member"].agentTool).toBe(false);
      expect(registry["offboard-member"].mcpTool).toBe(false);
      await expect(
        registry["offboard-member"].run(
          { email: "alice@example.com", transferTo: "bob@example.com" },
          { caller: "tool", userEmail: "alice@example.com" },
        ),
      ).rejects.toThrow(
        "This action can only be called from the signed-in app UI.",
      );
    },
    CORE_ACTION_DISCOVERY_TIMEOUT_MS,
  );

  it(
    "keeps persistInBrowser:false on merged core actions that read private data",
    async () => {
      // action-routes.ts reads the flag from the registry entry; without it
      // these reads are let into the browser's persisted query cache.
      const registry: Record<string, any> = {};
      await mergeCoreSharingActions(registry);

      for (const name of [
        "list-api-keys",
        "get-email-log-body",
        "get-infrastructure-status",
        "list-chatgpt-subscription-accounts",
        "list-workspace-user-groups",
        "list-workspace-connection-scopes",
      ]) {
        expect(registry[name], `${name} should be merged`).toBeDefined();
        expect(registry[name].persistInBrowser, name).toBe(false);
      }
    },
    CORE_ACTION_DISCOVERY_TIMEOUT_MS,
  );

  it(
    "merges invite-organization-member as an approval-gated agent and MCP tool",
    async () => {
      const registry: Record<string, any> = {};
      await mergeCoreSharingActions(registry);

      const invite = registry["invite-organization-member"];
      expect(invite).toBeDefined();
      expect(invite.needsApproval).toBe(true);
      expect(invite.allowPersistentApproval).toBe(false);
      expect(invite.toolCallable).toBe(false);
      expect(invite.agentTool).not.toBe(false);
      expect(invite.mcpTool).not.toBe(false);
      expect(registry["list-organization-members"].http).toEqual({
        method: "GET",
      });
    },
    CORE_ACTION_DISCOVERY_TIMEOUT_MS,
  );

  it("preserves WebMCP capability scopes in the action registry", () => {
    const registry = loadActionsFromStaticRegistry({
      "visual-edit": {
        default: {
          tool: { description: "Visual edit", parameters: {} },
          capabilityScopes: ["visual-edit"],
          run: async () => ({}),
        },
      },
    });

    expect(registry["visual-edit"].capabilityScopes).toEqual(["visual-edit"]);
  });

  it(
    "merges app-facing MCP actions without exposing them as agent tools",
    async () => {
      const registry: Record<string, any> = {};
      await mergeCoreSharingActions(registry);

      for (const name of ["list-mcp-tools", "call-mcp-tool"]) {
        expect(registry[name], `${name} should be merged`).toBeDefined();
        expect(registry[name].agentTool).toBe(false);
        expect(registry[name].requiresAuth).toBe(true);
      }
      expect(registry["list-mcp-tools"].http).toEqual({ method: "GET" });
      expect(registry["call-mcp-tool"].http).toBeUndefined();
      expect(registry["call-mcp-tool"].toolCallable).toBe(false);
    },
    CORE_ACTION_DISCOVERY_TIMEOUT_MS,
  );

  it("does not overwrite a template-provided action of the same name (template wins)", async () => {
    const templateRun = async () => "template-share";
    const registry: Record<string, any> = {
      "share-resource": {
        tool: { description: "Template share override", parameters: {} },
        run: templateRun,
      },
    };
    await mergeCoreSharingActions(registry);

    expect(registry["share-resource"].run).toBe(templateRun);
    expect(registry["share-resource"].tool.description).toBe(
      "Template share override",
    );
    expect(registry["unshare-resource"]).toBeDefined();
  });

  it("merges automation editor actions without exposing them as agent tools", async () => {
    const registry: Record<string, any> = {};
    await mergeCoreSharingActions(registry);

    for (const name of [
      "list-recurring-jobs",
      "manage-recurring-job",
      "run-automation-now",
      "list-automation-runs",
      "list-automations",
      "list-automation-events",
      "manage-automation",
      "search-automation-accounts",
    ]) {
      expect(registry[name], `${name} should be merged`).toBeDefined();
      expect(registry[name].agentTool).toBe(false);
    }
    expect(registry["list-automation-events"].http).toEqual({ method: "GET" });
    expect(registry["list-automation-events"].readOnly).toBe(true);
    expect(registry["search-automation-accounts"].http).toEqual({
      method: "GET",
    });
    expect(registry["search-automation-accounts"].readOnly).toBe(true);
  });

  it("merges localization preference actions", async () => {
    const registry: Record<string, any> = {};
    await mergeCoreSharingActions(registry);

    expect(registry["get-localization-preference"]).toBeDefined();
    expect(registry["get-localization-preference"].http).toEqual({
      method: "GET",
    });
    expect(registry["set-localization-preference"]).toBeDefined();
  });

  it("merges Labs actions and their legacy experiment aliases", async () => {
    const registry: Record<string, any> = {};
    await mergeCoreSharingActions(registry);

    for (const name of [
      "get-labs",
      "get-lab-states",
      "set-lab",
      "get-experiments",
      "set-experiment",
    ]) {
      expect(registry[name], `${name} should be merged`).toBeDefined();
      expect(registry[name].frameworkGroup).toBe("labs");
    }
    expect(registry["get-experiments"].http).toEqual({ method: "GET" });
  });

  it("merges resource pack actions into the resources group", async () => {
    const registry: Record<string, any> = {};
    await mergeCoreSharingActions(registry);

    expect(registry["export-resource-pack"]).toBeDefined();
    expect(registry["export-resource-pack"].http).toEqual({ method: "GET" });
    expect(registry["export-resource-pack"].readOnly).toBe(true);
    expect(registry["import-resource-pack"]).toBeDefined();
    expect(CORE_ACTION_GROUPS["export-resource-pack"]).toBe("resources");
    expect(CORE_ACTION_GROUPS["import-resource-pack"]).toBe("resources");
  });

  it("merges the member role and invitation cancel actions into org administration", async () => {
    const registry: Parameters<typeof mergeCoreSharingActions>[0] = {};
    await mergeCoreSharingActions(registry);

    for (const name of [
      "change-organization-member-role",
      "cancel-organization-invitation",
    ]) {
      expect(registry[name]).toBeDefined();
      expect(typeof registry[name].run).toBe("function");
      expect(registry[name].needsApproval).toBe(true);
      expect(CORE_ACTION_GROUPS[name]).toBe("orgAdministration");
    }
  });

  it("merges toolkit history and review actions", async () => {
    const registry: Record<string, any> = {};
    await mergeCoreSharingActions(registry);

    for (const name of [
      "create-resource-version",
      "list-resource-versions",
      "get-resource-version",
      "restore-resource-version",
      "list-resource-history",
      "list-review-comments",
      "create-review-comment",
      "reply-review-comment",
      "resolve-review-thread",
      "delete-review-comment",
      "update-review-comment",
      "consume-review-feedback",
      "get-review-feedback",
      "set-review-status",
      "send-review-thread-to-agent",
      "set-review-threads-unread",
    ]) {
      expect(registry[name], `${name} should be merged`).toBeDefined();
    }
    expect(registry["list-resource-history"].readOnly).toBe(true);
    expect(registry["list-review-comments"].readOnly).toBe(true);
  });

  it("merges the Leave out actions, which only the person can call", async () => {
    const registry: Parameters<typeof mergeCoreSharingActions>[0] = {};
    await mergeCoreSharingActions(registry);

    expect(registry["context-leave-out-list"]).toMatchObject({
      readOnly: true,
      toolCallable: false,
    });
    expect(registry["context-leave-out-set"]).toMatchObject({
      toolCallable: false,
    });
  });

  it("classifies every merged core action as grouped or explicitly always-on", async () => {
    const registry: Record<string, any> = {};
    await mergeCoreSharingActions(registry);

    const unclassified = Object.keys(registry).filter(
      (name) =>
        CORE_ACTION_GROUPS[name] === undefined &&
        !ALWAYS_ON_CORE_ACTIONS.has(name),
    );
    expect(
      unclassified,
      `Add these to CORE_ACTION_GROUPS (gateable via frameworkTools) or ` +
        `ALWAYS_ON_CORE_ACTIONS (deliberately always-on): ${unclassified.join(", ")}`,
    ).toEqual([]);
  });

  it("stamps frameworkGroup on grouped kits and leaves always-on actions untagged", async () => {
    const registry: Record<string, any> = {};
    await mergeCoreSharingActions(registry);

    expect(registry["share-resource"].frameworkGroup).toBe("sharing");
    expect(registry["list-review-comments"].frameworkGroup).toBe("review");
    expect(registry["restore-resource-version"].frameworkGroup).toBe("history");
    expect(registry["set-feature-flag"].frameworkGroup).toBe("featureFlags");
    expect(registry["change-password"].frameworkGroup).toBe("userProfile");
    expect(registry["search-automation-accounts"].frameworkGroup).toBe(
      "automation",
    );
    expect(registry.decide?.readOnly).toBe(true);
    expect(registry["decisions-status"]?.readOnly).toBe(true);
    expect(registry["upload-image"].frameworkGroup).toBeUndefined();
    expect(registry["call-mcp-tool"].frameworkGroup).toBeUndefined();
  });

  it("gives the formerly always-on kits a switch without changing the default", async () => {
    const registry: Record<string, any> = {};
    await mergeCoreSharingActions(registry);

    const owned: Record<string, string[]> = {
      workspaceUserGroups: [
        "list-workspace-user-groups",
        "upsert-workspace-user-group",
        "bulk-update-workspace-user-groups",
        "delete-workspace-user-group",
      ],
      emailCatalog: [
        "list-transactional-emails",
        "render-transactional-email-preview",
        "list-email-log",
        "get-email-log-body",
        "list-email-activity",
        "list-email-engagement",
      ],
      orgServiceTokens: [
        "create-org-service-token",
        "list-org-service-tokens",
        "revoke-org-service-token",
        "set-service-principal-policy",
        "set-service-principal-lifecycle",
      ],
    };

    for (const [group, names] of Object.entries(owned)) {
      for (const name of names) {
        expect(registry[name]?.frameworkGroup, name).toBe(group);
        expect(ALWAYS_ON_CORE_ACTIONS.has(name), name).toBe(false);
      }
      expect(resolveFrameworkTools({}).isEnabled(group as any), group).toBe(
        true,
      );
      expect(
        resolveFrameworkTools({
          frameworkTools: { [group]: false },
        }).isEnabled(group as any),
        group,
      ).toBe(false);
    }
  });
});

describe("listDevActionFiles", () => {
  it("lists runnable action files from actions/ and never from scripts/", async () => {
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "an-dev-actions-"));
    tmpDirs.push(cwd);
    fs.mkdirSync(path.join(cwd, "actions"));
    fs.mkdirSync(path.join(cwd, "scripts"));
    for (const name of [
      "actions/list-things.ts",
      "actions/_private.ts",
      "actions/_utils.ts",
      "actions/run.ts",
      "actions/migrate-production.ts",
      "actions/list-things.spec.ts",
      "actions/list-things.test.ts",
      "actions/helpers.ts",
      "actions/list-things.ts.bak",
      "actions/notes.md",
      "scripts/takedown.ts",
    ]) {
      fs.writeFileSync(path.join(cwd, name), "export {};\n");
    }

    expect(await listDevActionFiles(cwd)).toEqual([
      path.join(cwd, "actions", "list-things.ts"),
    ]);
  });

  it("returns nothing for an app without an actions directory", async () => {
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "an-dev-actions-"));
    tmpDirs.push(cwd);
    fs.mkdirSync(path.join(cwd, "scripts"));
    fs.writeFileSync(path.join(cwd, "scripts", "takedown.ts"), "export {};\n");

    expect(await listDevActionFiles(cwd)).toEqual([]);
  });
});

describe("@agent-native/actions contract interop", () => {
  it("discovers and runs portable @agent-native/actions definitions with shared error identity", async () => {
    const portableGet = definePortableAction({
      description: "Fetch a portable item",
      schema: z.object({ id: z.string() }),
      http: { method: "GET" },
      readOnly: true,
      run: async ({ id }) => {
        if (id === "missing") {
          portableFail("Item not found", {
            statusCode: 404,
            errorCode: "not_found",
          });
        }
        return { id, ok: true };
      },
    });

    const registry = loadActionsFromStaticRegistry({
      "get-item": { default: portableGet },
    });

    const entry = registry["get-item"];
    expect(entry).toBeDefined();
    expect(entry.readOnly).toBe(true);
    expect(entry.http).toEqual({ method: "GET" });

    const okResult = await entry.run({ id: "abc" }, { caller: "tool" });
    expect(okResult).toEqual({ id: "abc", ok: true });

    const caught = await entry.run({ id: "missing" }, { caller: "tool" }).then(
      () => undefined,
      (err: unknown) => err,
    );
    expect(isActionContractError(caught)).toBe(true);
    expect(isActionError(caught)).toBe(true);

    const coreErr = new ActionContractError("Conflict", {
      errorCode: "conflict",
      statusCode: 409,
    });
    expect(coreErr).toBeInstanceOf(ActionError);
    expect(isActionError(coreErr)).toBe(true);
  });

  it("preserves destructive MCP annotations, toolSchema fallback, authorize, and needsApproval", async () => {
    const portableDelete = definePortableAction({
      description: "Delete a portable item",
      toolSchema: {
        type: "object",
        properties: { id: { type: "string" } },
        required: ["id"],
      },
      destructive: true,
      retrySafe: false,
      needsApproval: true,
      authorize: (_input, ctx) => Boolean(ctx),
      run: async (input) => ({ deleted: (input as { id: string }).id }),
    });

    const registry = loadActionsFromStaticRegistry({
      "delete-item": { default: portableDelete },
    });

    const entry = registry["delete-item"];
    expect(entry).toBeDefined();
    expect(entry.mcpAnnotations).toEqual({
      readOnlyHint: false,
      destructiveHint: true,
      openWorldHint: false,
      idempotentHint: false,
    });
    expect(entry.tool.parameters).toEqual({
      type: "object",
      properties: { id: { type: "string" } },
      required: ["id"],
    });
    expect(entry.needsApproval).toBe(true);
    await expect(entry.run({ id: "x1" })).rejects.toThrow();
    expect(await entry.run({ id: "x1" }, { caller: "tool" })).toEqual({
      deleted: "x1",
    });
  });
});
