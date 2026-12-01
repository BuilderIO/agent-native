import type { ActionRunContext } from "@agent-native/core/action";
import { describe, expect, it } from "vitest";

const SERVED = [
  "add-clip-comment",
  "add-content-database-source-field-property",
  "bind-content-database-source-field",
  "cancel-prepared-builder-source-update",
  "check-builder-doc",
  "check-github-connection",
  "clone-creative-context-document",
  "create-content-space",
  "create-inline-content-database",
  "duplicate-database-item",
  "duplicate-database-items",
  "duplicate-document-property",
  "export-content-source",
  "export-document",
  "get-content-recent",
  "get-document-activity",
  "get-trashed-document",
  "list-builder-cms-models",
  "list-builder-docs",
  "list-clip-comments",
  "list-comment-ai-requests",
  "list-document-properties",
  "list-document-versions",
  "list-local-component-files",
  "list-notion-database-sources",
  "list-notion-links",
  "list-private-icon-assets",
  "list-trashed-documents",
  "move-database-item",
  "mutate-content-database-block",
  "prepare-builder-source-execution",
  "prepare-builder-source-review",
  "preview-builder-source-review",
  "preview-content-database-source-attach",
  "pull-notion-page",
  "refresh-content-database-source",
  "register-private-callout-icon",
  "reorder-document-property",
  "resolve-clip-comment",
  "restore-document-version",
  "review-content-database-source-change-set",
  "search-notion-pages",
  "set-builder-entry-status",
  "set-image-alt-text",
  "stage-builder-revision",
  "stage-builder-source-bulk-update",
  "submit-content-database-form",
  "suggest-source-join-key",
  "undo-comment-ai-request",
  "validate-builder-source-execution",
] as const;

const ASKS_EVERYONE = ["manage-content-database-migration"] as const;

const APPROVED_WHEN_OUTSIDE = [
  "create-and-link-notion-page",
  "delete-comment",
  "delete-content-space",
  "delete-document-property",
  "disconnect-content-database-source",
  "execute-builder-source-batch",
  "execute-builder-source-execution",
  "link-notion-page",
  "push-builder-doc",
  "push-notion-page",
  "remove-database-items",
  "set-content-database-source-write-mode",
  "set-document-discoverability",
  "sync-notion-comments",
  "transcribe-media",
  "unlink-notion-page",
  "write-local-component-file",
] as const;

const IN_APP_ONLY = [
  "apply-comment-ai-request",
  "backfill-content-files",
  "connect-local-folder-source",
  "connect-notion-status",
  "create-comment-ai-suggestion",
  "disconnect-local-folder-source",
  "disconnect-notion",
  "ensure-content-spaces",
  "execute-content-trash-purge",
  "get-comment-ai-context",
  "get-content-database-personal-view",
  "get-content-notification-prefs",
  "get-content-trash-operation",
  "get-content-trash-purge-plan",
  "permanently-delete-document",
  "plan-content-trash-purge",
  "reconcile-comment-ai-session",
  "refresh-list",
  "remove-content-recent",
  "remove-local-file-source",
  "reply-to-comment-ai-request",
  "resolve-content-landing",
  "resolve-local-folder-conflict",
  "rollback-created-slash-document",
  "start-comment-ai-request",
  "submit-comment-ai-classification",
  "sync-local-folder-source",
  "sync-manifest-local-folder-source",
  "update-content-database-personal-view",
  "update-content-notification-prefs",
] as const;

const ASKS_FIRST = [
  ["move-document", { id: "doc-1", spaceId: "space-2" }],
  ["duplicate-page", { documentId: "doc-1", spaceId: "space-2" }],
  ["resolve-notion-sync-conflict", { documentId: "doc-1", direction: "push" }],
  ["refresh-notion-sync-status", { documentId: "doc-1", autoSync: true }],
  ["import-content-source", { files: { "a.md": "# A" } }],
  ["pull-builder-doc", { entryId: "entry-1" }],
  ["attach-content-database-source", { documentId: "doc-1" }],
  [
    "change-content-database-source-role",
    { documentId: "doc-1", sourceId: "source-1", relationshipMode: "details" },
  ],
] as const;

const RUNS_WITHOUT_ASKING = [
  ["move-document", { id: "doc-1", parentId: "doc-2", position: 0 }],
  ["duplicate-page", { documentId: "doc-1" }],
  ["resolve-notion-sync-conflict", { documentId: "doc-1", direction: "pull" }],
  ["refresh-notion-sync-status", { documentId: "doc-1" }],
  ["import-content-source", { files: { "a.md": "# A" }, dryRun: true }],
  ["pull-builder-doc", { entryId: "entry-1", dryRun: true }],
  [
    "attach-content-database-source",
    { documentId: "doc-1", relationshipMode: "items" },
  ],
  [
    "change-content-database-source-role",
    { documentId: "doc-1", sourceId: "source-1", relationshipMode: "items" },
  ],
] as const;

type Exposure = {
  mcpTool?: boolean | "search";
  schema?: { parseAsync(input: unknown): Promise<unknown> };
  needsApproval?:
    | boolean
    | ((args: unknown, ctx?: ActionRunContext) => boolean | Promise<boolean>);
};

async function load(name: string): Promise<Exposure> {
  return ((await import(`./${name}.ts`)) as { default: Exposure }).default;
}

async function preparedApprovalRule(name: string) {
  const action = await load(name);
  expect(action.mcpTool).toBe("search");
  const approves = action.needsApproval;
  if (typeof approves !== "function" || !action.schema) {
    throw new Error(`${name} has no approval rule`);
  }
  const schema = action.schema;
  return async (args: unknown, ctx: ActionRunContext) =>
    approves(await schema.parseAsync(args), ctx);
}

const IN_APP_AGENT = { caller: "tool" } as ActionRunContext;
const APP_UI = { caller: "frontend" } as ActionRunContext;
const OUTSIDE_AGENT = { caller: "mcp" } as ActionRunContext;
const OTHER_OUTSIDE_CALLERS = [
  { caller: "http" },
  { caller: "a2a" },
  { caller: "cli" },
  { caller: "frontend", networkProtocol: "a2a" },
] as ActionRunContext[];

describe("Content actions over MCP", () => {
  it.each(SERVED)(
    "serves %s to outside agents through tool-search",
    async (name) => {
      const action = await load(name);
      expect(action.mcpTool).toBe("search");
      expect(action.needsApproval).toBeUndefined();
    },
  );

  it.each(ASKS_EVERYONE)(
    "serves %s through tool-search, and it still asks everyone",
    async (name) => {
      const action = await load(name);
      expect(action.mcpTool).toBe("search");
      expect(action.needsApproval).toBe(true);
    },
  );

  it.each(APPROVED_WHEN_OUTSIDE)(
    "serves %s through tool-search, and asks only outside agents to approve it",
    async (name) => {
      const action = await load(name);
      expect(action.mcpTool).toBe("search");
      const approves = action.needsApproval;
      if (typeof approves !== "function") {
        throw new Error(`${name} has no approval rule`);
      }
      expect(await approves({}, IN_APP_AGENT)).toBe(false);
      expect(await approves({}, APP_UI)).toBe(false);
      expect(await approves({}, OUTSIDE_AGENT)).toBe(true);
      for (const ctx of OTHER_OUTSIDE_CALLERS) {
        expect(await approves({}, ctx)).toBe(true);
      }
    },
  );

  it.each(ASKS_FIRST)(
    "asks an outside agent before %s with %o",
    async (name, args) => {
      const approves = await preparedApprovalRule(name);
      expect(await approves(args, OUTSIDE_AGENT)).toBe(true);
      for (const ctx of OTHER_OUTSIDE_CALLERS) {
        expect(await approves(args, ctx)).toBe(true);
      }
      expect(await approves(args, IN_APP_AGENT)).toBe(false);
      expect(await approves(args, APP_UI)).toBe(false);
    },
  );

  it.each(RUNS_WITHOUT_ASKING)(
    "lets an outside agent call %s with %o without asking",
    async (name, args) => {
      const approves = await preparedApprovalRule(name);
      expect(await approves(args, OUTSIDE_AGENT)).toBe(false);
    },
  );

  it.each(IN_APP_ONLY)("keeps %s in the app, off MCP", async (name) => {
    expect((await load(name)).mcpTool).toBe(false);
  });
});
