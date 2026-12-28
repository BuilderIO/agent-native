import type { ActionEntry } from "../../agent/production-agent.js";
import type { ActionTool } from "../../agent/types.js";
import {
  renameThread,
  resolveThreadAccess,
  setThreadArchived,
  setThreadPinned,
  setThreadHidden,
} from "../../chat-threads/store.js";
import { frameworkMcpTools } from "../../mcp/framework-tools.js";
import { assertCanManageSharedResource } from "../../resources/script-helpers.js";
import type { DatabaseToolsMode } from "../../scripts/db/tool-mode.js";
import { dbExecToolParameters } from "../../scripts/db/tool-schemas.js";
import { serializeCliArgs } from "../../scripts/parse-args.js";
import { captureCliOutput } from "../cli-capture.js";
import { guardPrivilegedRun } from "../privileged-operation.js";
import {
  getAmbientUserEmail,
  getRequestOrgId,
  getRequestRunContext,
  getRequestUserEmail,
} from "../request-context.js";
import {
  createResourceWriteEntry,
  RESOURCE_EXPECTED_REVISION_DESCRIPTION,
} from "./resource-write-tool.js";

type CliMain = (args: string[]) => Promise<void>;

/** A script whose module loads on its first call. */
interface LazyCliMain {
  load: () => Promise<CliMain>;
}

function wrapCliScript(
  tool: ActionTool,
  cliDefault: CliMain | LazyCliMain,
  opts?: {
    allowedArgs?: readonly string[];
    readOnly?: boolean;
    needsApproval?: ActionEntry["needsApproval"];
    allowPersistentApproval?: ActionEntry["allowPersistentApproval"];
    approvalLabel?: (args: Record<string, unknown>) => string;
  },
): ActionEntry {
  return {
    tool,
    ...(opts?.readOnly ? { readOnly: true as const } : {}),
    ...(opts?.needsApproval !== undefined
      ? { needsApproval: opts.needsApproval }
      : {}),
    ...(opts?.approvalLabel ? { approvalLabel: opts.approvalLabel } : {}),
    ...(opts?.allowPersistentApproval !== undefined
      ? { allowPersistentApproval: opts.allowPersistentApproval }
      : {}),
    run: async (args: Record<string, string>): Promise<string> => {
      for (const k of Object.keys(args)) {
        if (opts?.allowedArgs && !opts.allowedArgs.includes(k)) {
          throw new Error(`Unknown argument: ${k}`);
        }
      }
      // Loaded before output capture, which turns a thrown error into the
      // call's output: a module that fails to load fails the call.
      const main =
        typeof cliDefault === "function" ? cliDefault : await cliDefault.load();
      return captureCliOutput(() => main(serializeCliArgs(args)));
    },
  };
}

// Importing the scripts while the entries are built is mount-time work every
// cold instance pays on its first framework request, whether or not it ever
// queries the database. A failed load isn't kept, so the next call tries again.
// That recovers a module Node couldn't find or read, not one whose evaluation
// threw: Node keeps that error for the life of the process.
function lazyCliDefault(
  load: () => Promise<{ default: CliMain }>,
): LazyCliMain {
  let loaded: Promise<CliMain> | undefined;
  return {
    load: () =>
      (loaded ??= load().then(
        (mod) => mod.default,
        (error: unknown) => {
          loaded = undefined;
          throw error;
        },
      )),
  };
}

export async function createDbScriptEntries(
  mode: DatabaseToolsMode = "read",
  options: { extensionTools?: boolean } = {},
): Promise<Record<string, ActionEntry>> {
  try {
    if (mode === "off") return frameworkMcpTools({});
    const extensionQueryGuidance =
      options.extensionTools !== true
        ? "Extension management tools are disabled for this app; do not query or mutate the legacy tools table as a workaround."
        : "For extension management, use list-extensions, update-extension, hide-extension, or delete-extension instead of querying the legacy tools table.";

    const entries: Record<string, ActionEntry> = {
      "db-schema": wrapCliScript(
        {
          description:
            "Show the app's SQL schema — all tables, columns, types, indexes, and foreign keys. Use this to understand the data model before querying.",
          parameters: {
            type: "object",
            properties: {
              format: {
                type: "string",
                description: 'Output format: "json" or "text" (default: text)',
                enum: ["json", "text"],
              },
            },
          },
        },
        lazyCliDefault(() => import("../../scripts/db/schema.js")),
        {
          allowedArgs: ["format"],
          readOnly: true,
        },
      ),
      "db-query": wrapCliScript(
        {
          description: `Read from the app's own SQL database ONLY. Runs a SELECT against the app's internal tables (settings, application_state, template tables). Results are auto-scoped to the current user/org. IMPORTANT: This tool CANNOT access external data sources like data warehouses, CRMs, issue trackers, analytics platforms, calendars, mail, docs, or other third-party services. For those, use the relevant template/provider action, MCP connector, or provider-api-catalog/provider-api-docs/provider-api-request when available. If the user names a provider, that named provider wins; do not substitute a warehouse or app database copy unless they explicitly ask for it. If a table isn't in the app schema, don't try db-query — use the data-source-specific action. ${extensionQueryGuidance}`,
          parameters: {
            type: "object",
            properties: {
              sql: {
                type: "string",
                description:
                  "SELECT query to run, e.g. \"SELECT key, value FROM settings WHERE key LIKE 'sql-dashboard-%'\"",
              },
              args: {
                type: "string",
                description:
                  'Optional JSON array of positional bind args for parameterized placeholders. Example: \'["draft","form-123"]\'',
              },
              format: {
                type: "string",
                description: 'Output format: "json" or "text" (default: text)',
                enum: ["json", "text"],
              },
              limit: {
                type: "string",
                description:
                  "Append LIMIT N if the query doesn't already have one",
              },
            },
            required: ["sql"],
          },
        },
        lazyCliDefault(() => import("../../scripts/db/query.js")),
        {
          allowedArgs: ["sql", "args", "format", "limit"],
          readOnly: true,
        },
      ),
    };

    if (mode === "write") {
      entries["db-exec"] = wrapCliScript(
        {
          description:
            "Write to the app's own SQL database ONLY. Runs INSERT / UPDATE / DELETE / REPLACE against the app's internal tables. For multiple related writes, pass `statements` so they run sequentially in one transaction instead of issuing several db-exec calls. Writes are auto-scoped to the current user/org, and `owner_email` / `org_id` are auto-injected on INSERT. Schema changes (CREATE/ALTER/DROP) are blocked. Never use this to backfill missing data for a read/analysis request or to create/modify users, members, roles, permissions, admin flags, or ownership; use a dedicated app action or reviewed code. IMPORTANT: This tool CANNOT write to external data sources like BigQuery, HubSpot, etc. For external services, use the appropriate template action.",
          parameters: dbExecToolParameters(),
        },
        lazyCliDefault(() => import("../../scripts/db/exec.js")),
      );
      entries["db-patch"] = wrapCliScript(
        {
          description:
            "Surgical patch on a large text/JSON column in the app's SQL database. Two modes: (1) text find/replace via `find`/`replace`/`edits` — best for small edits to documents, slide HTML, etc. (2) structural JSON ops via `json-ops` — STRONGLY PREFERRED when the column is JSON (dashboard configs, form schemas, slide decks) because it avoids all the brace/quote/comma surgery that text find/replace requires. Use `json-ops` to set/remove values at a JSON Pointer path, or to move/insert array items — e.g. reorder dashboard panels, add a filter, rename a field. Targets exactly one row (narrow `where` by primary key). Same per-user/org scoping as db-exec.",
          parameters: {
            type: "object",
            properties: {
              table: {
                type: "string",
                description: "Table name (e.g. 'settings')",
              },
              column: {
                type: "string",
                description:
                  "Text/JSON column to patch (e.g. 'value' for settings)",
              },
              where: {
                type: "string",
                description:
                  "WHERE clause that matches exactly one row (e.g. \"key = 'o:org1:sql-dashboard-foo'\")",
              },
              find: {
                type: "string",
                description:
                  "Text mode: substring to find. Must match EXACTLY ONE occurrence by default (like Claude Code's Edit tool). If 0 matches, you get 'NOT FOUND'. If >1 matches, you get surrounding context for each match — widen `find` with unique context and retry. Use `all: \"true\"` to replace every occurrence.",
              },
              replace: {
                type: "string",
                description: "Text mode: replacement substring",
              },
              edits: {
                type: "string",
                description:
                  'Text mode batch: JSON array of {find, replace} pairs. Same uniqueness rule applies to each `find`. Example: \'[{"find":"a","replace":"b"}]\'',
              },
              "json-ops": {
                type: "string",
                description:
                  'JSON mode: JSON array of structural ops. Each op is {op, path, value?, from?}. `op` is one of "set", "remove", "insert", "move", "move-before". `path` / `from` use JSON Pointer ("/panels/3/title"). Examples — reorder: \'[{"op":"move","from":"/panels/7","path":"/panels/1"}]\'; edit field: \'[{"op":"set","path":"/panels/0/title","value":"New"}]\'; delete filter: \'[{"op":"remove","path":"/filters/2"}]\'; add panel: \'[{"op":"insert","path":"/panels/0","value":{"id":"p","title":"..."}}]\'. Much safer than text find/replace for JSON columns.',
              },
              all: {
                type: "string",
                description:
                  'Text mode: set to "true" to replace every occurrence of each `find` (default requires exactly one match)',
                enum: ["true"],
              },
            },
            required: ["table", "column", "where"],
          },
        },
        lazyCliDefault(() => import("../../scripts/db/patch.js")),
      );
    }

    return frameworkMcpTools(entries);
  } catch {
    return frameworkMcpTools({});
  }
}

export async function createDocsScriptEntries(): Promise<
  Record<string, ActionEntry>
> {
  const entries: Record<string, ActionEntry> = {};

  try {
    const mod = await import("../../scripts/docs/framework-search.js");
    entries["framework-search"] = wrapCliScript(
      {
        description:
          "Search the version-matched Agent-Native docs and readable Core, Toolkit, and first-party template source in one bounded read-only call. Use this first when a docs answer may require implementation evidence.",
        parameters: {
          type: "object",
          properties: {
            pattern: {
              type: "string",
              description:
                "Text pattern to search across docs and source. Use normal text by default, or use glob (* and ?) / SQL-like (% and _) / regex mode for broader or more precise matching.",
            },
            scope: {
              type: "string",
              description:
                "Search corpus: all, docs, or source (default: all).",
              enum: ["all", "docs", "source"],
            },
            mode: {
              type: "string",
              description:
                "Match mode: substring, glob, sql-like, or safe regex (default: substring).",
              enum: ["substring", "glob", "sql-like", "regex"],
            },
            path: {
              type: "string",
              description:
                "Optional glob path filter such as templates/*/actions/*.ts or core/src/server/*.",
            },
            limit: {
              type: "string",
              description: "Maximum matching files to return, from 1 to 50.",
            },
            list: {
              type: "string",
              description:
                'Set to "true" to list searchable docs and source roots.',
              enum: ["true"],
            },
          },
        },
      },
      mod.default,
      { readOnly: true },
    );
  } catch (error) {
    console.warn(
      "[agent-chat] framework-search unavailable; keeping the older lookup tools:",
      error instanceof Error ? error.message : String(error),
    );
  }

  try {
    const mod = await import("../../scripts/docs/search.js");
    entries["docs-search"] = wrapCliScript(
      {
        description:
          "Read bundled framework/app instructions, framework docs, and codebase skills. Use --slug for a known page; for a skill, use the exact skill-<name> slug shown in the prompt. Use --query only when the page or slug is unknown; --list lists pages. This is not tool discovery; use tool-search to find tools.",
        parameters: {
          type: "object",
          properties: {
            query: {
              type: "string",
              description:
                "Search docs only when you do not know the page or slug to read",
            },
            slug: {
              type: "string",
              description:
                "Read a known page by slug; use the exact skill-<name> slug from the prompt for a codebase skill",
            },
            list: {
              type: "string",
              description: 'Set to "true" to list all available doc pages',
              enum: ["true"],
            },
          },
        },
      },
      mod.default,
      { readOnly: true },
    );
  } catch {
    // Keep source-search available if docs-search fails during a partial build.
  }

  try {
    const mod = await import("../../scripts/docs/source-search.js");
    entries["source-search"] = wrapCliScript(
      {
        description:
          "Search and read readable version-matched Core and Toolkit source, plus first-party template source when its opt-in corpus is installed. Use framework-search for one combined docs/source search with glob, SQL-like, or regex matching; use --list, --query, or --path for focused source lookup.",
        parameters: {
          type: "object",
          properties: {
            query: {
              type: "string",
              description:
                "Search term to find relevant template source (e.g. 'defineAction', 'useActionQuery', 'view-screen').",
            },
            path: {
              type: "string",
              description:
                "Read a specific corpus file or list a directory (e.g. 'templates/plan/AGENTS.md' or 'templates/chat/actions/hello.ts').",
            },
            list: {
              type: "string",
              description: 'Set to "true" to list corpus sections',
              enum: ["true"],
            },
          },
        },
      },
      mod.default,
      { readOnly: true },
    );
  } catch {
    // Older package installs may not have the corpus/search script yet.
  }

  return frameworkMcpTools(entries);
}

export function shouldDefaultResourceWriteToWorkspace(path: string): boolean {
  const normalized = path.replace(/^\/+/, "");
  return (
    normalized === "AGENTS.md" ||
    normalized === "LEARNINGS.md" ||
    normalized.startsWith("memory/") ||
    normalized.startsWith("skills/") ||
    normalized.startsWith("jobs/") ||
    normalized.startsWith("agents/") ||
    normalized.startsWith("remote-agents/")
  );
}

export function shouldDefaultResourceWriteToShared(path: string): boolean {
  return path.replace(/^\/+/, "") === "LEARNINGS.md";
}

function isJobsResourcePath(path: unknown): boolean {
  if (typeof path !== "string") return false;
  const segments: string[] = [];
  for (const segment of path.trim().replace(/\\/g, "/").split("/")) {
    if (!segment || segment === ".") continue;
    if (segment === "..") segments.pop();
    else segments.push(segment);
  }
  return segments.length > 1 && segments[0] === "jobs";
}

function requiresSharedResourceApproval(
  args: Record<string, unknown>,
): boolean {
  const action = String(args.action);
  return (
    (["write", "promote", "delete"].includes(action) &&
      (args.scope === "shared" ||
        (action === "write" &&
          args.scope == null &&
          typeof args.path === "string" &&
          shouldDefaultResourceWriteToShared(args.path)))) ||
    ((action === "write" || action === "delete") &&
      isJobsResourcePath(args.path))
  );
}

function sharedAudienceLabel(orgId = getRequestOrgId()): string {
  return orgId
    ? "Audience: the active organization. Every member of the active organization can see this."
    : "Audience: deployment-wide shared resources. Agent contexts across this deployment can read this shared fallback.";
}

function sharedResourceWriteApprovalLabel(
  args: Record<string, unknown>,
): string {
  const { path, content } = args;
  if (args.action !== "write") return "";
  if (typeof path !== "string" || typeof content !== "string") return "";
  const shared =
    args.scope === "shared" ||
    (args.scope == null && shouldDefaultResourceWriteToShared(path));
  if (!shared) return "";
  const organizationScoped = Boolean(getRequestOrgId());
  const target = organizationScoped
    ? `the shared organization file ${path}`
    : `the deployment-wide shared file ${path}`;
  const visibility =
    args.visibility === "workspace" ||
    (args.visibility !== "agent_scratch" &&
      shouldDefaultResourceWriteToWorkspace(path))
      ? "workspace"
      : "agent_scratch";
  const audience =
    visibility === "agent_scratch"
      ? `Audience: stored in the ${organizationScoped ? "active organization's" : "deployment-wide"} shared resource scope, but hidden from normal workspace listings.`
      : organizationScoped
        ? "Audience: active-organization shared scope. Workspace-visible files are readable by every organization member."
        : "Audience: deployment-wide shared scope. Workspace-visible files can be read by agent contexts across this deployment.";
  const visibilityDetails =
    visibility === "agent_scratch"
      ? "Visibility: temporary agent scratch, hidden from normal workspace listings. New files and existing workspace files expire after 24 hours; an existing scratch file keeps its current expiry."
      : "Visibility: workspace-visible with no expiry. Replacing an existing hidden scratch file makes it workspace-visible and clears its expiry.";
  return [
    `Write this to ${target}?`,
    audience,
    visibilityDetails,
    "",
    "Exact content that will be stored:",
    content === "" ? "(empty: this clears the file)" : content,
    "",
    "(End of content.)",
  ].join("\n");
}

function sharedMemoryApprovalLabel(
  args: Record<string, unknown>,
  memory: Pick<
    typeof import("../../scripts/resources/save-memory.js"),
    "memoryFileContent" | "memoryIndexLine"
  >,
): string {
  const { name, type, description, content } = args;
  if (args.scope !== "current-org") return "";
  if (!getRequestOrgId()) {
    return "This memory requires an active organization and cannot be saved in the current context.";
  }
  if (
    typeof name !== "string" ||
    typeof type !== "string" ||
    typeof description !== "string" ||
    typeof content !== "string"
  ) {
    return "";
  }
  const entry = {
    name,
    type: type as "user" | "feedback" | "project" | "reference",
    description,
    content,
  };
  return [
    `Save this memory for the active organization as memory/${name}.md?`,
    sharedAudienceLabel(),
    "",
    "File preview (the updated date is set when saved):",
    memory.memoryFileContent(entry, "[set when saved]"),
    "",
    "It is also listed in the organization memory index (memory/MEMORY.md) as:",
    memory.memoryIndexLine(entry),
    "Only this entry is added or replaced; other existing index entries are preserved.",
  ].join("\n");
}

export async function createResourceScriptEntries(): Promise<
  Record<string, ActionEntry>
> {
  try {
    const [list, read, effective, write, del, saveMem, delMem, store] =
      await Promise.all([
        import("../../scripts/resources/list.js"),
        import("../../scripts/resources/read.js"),
        import("../../scripts/resources/effective.js"),
        import("../../scripts/resources/write.js"),
        import("../../scripts/resources/delete.js"),
        import("../../scripts/resources/save-memory.js"),
        import("../../scripts/resources/delete-memory.js"),
        import("../../resources/store.js"),
      ]);

    const listEntry = wrapCliScript(
      {
        description: "",
        parameters: { type: "object" as const, properties: {} },
      },
      list.default,
      { readOnly: true },
    );
    const writeEntry = wrapCliScript(
      {
        description: "",
        parameters: { type: "object" as const, properties: {} },
      },
      write.default,
    );
    const effectiveEntry = wrapCliScript(
      {
        description: "",
        parameters: { type: "object" as const, properties: {} },
      },
      effective.default,
      { readOnly: true },
    );
    const deleteEntry = wrapCliScript(
      {
        description: "",
        parameters: { type: "object" as const, properties: {} },
      },
      del.default,
    );

    const entries = frameworkMcpTools({
      resources: {
        tool: {
          description:
            'Manage workspace resources: list/read files; inspect workspace -> org/app -> personal inheritance; write personal/shared resources (workspace only for local file mode controls); promote scratch; delete personal/shared resources (workspace controls only). Agent scratch stays hidden in Workspace; use visibility="workspace" only for files the user wants to keep/manage. Shared writes, promotions, and deletions require per-action approval. For creating or replacing file content, prefer write-resource; load write-resource with tool-search if it is not available.',
          parameters: {
            type: "object",
            properties: {
              action: {
                type: "string",
                description: "The operation to perform",
                enum: [
                  "list",
                  "read",
                  "effective",
                  "write",
                  "promote",
                  "delete",
                ],
              },
              path: {
                type: "string",
                description:
                  "Resource path (e.g. 'notes/ideas.md'). Required for read/write/delete.",
              },
              content: {
                type: "string",
                description: "Content to write. Required for write.",
              },
              offset: {
                type: "string",
                description:
                  "read: start character; list: start entry. Use the next offset given.",
              },
              length: {
                type: "string",
                description: "read: max chars (default/max 40000).",
              },
              scope: {
                type: "string",
                description:
                  "personal, shared, workspace, or all (default varies by action). Workspace is read-only when inherited from Dispatch; in local file mode AGENTS.md, agent-native.json, mcp.config.json, .mcp.json, and skills/ are writable.",
                enum: ["personal", "shared", "workspace", "all"],
              },
              prefix: {
                type: "string",
                description: "list: path prefix filter (e.g. 'notes/')",
              },
              mime: {
                type: "string",
                description: "write: MIME type (default: from extension)",
              },
              expectedRevision: {
                type: "string",
                description: RESOURCE_EXPECTED_REVISION_DESCRIPTION,
              },
              format: {
                type: "string",
                description: "list output format (default: text)",
                enum: ["json", "text"],
              },
              limit: {
                type: "number",
                description: "list: page size, 1-100.",
              },
              visibility: {
                type: "string",
                description:
                  'Visibility for write: "agent_scratch" for internal working files, "workspace" for user-requested files. Defaults to agent_scratch except durable instruction/skill/job/memory paths.',
                enum: ["workspace", "agent_scratch"],
              },
              includeAgentScratch: {
                type: "boolean",
                description: "list: include hidden agent scratch files.",
              },
            },
            required: ["action"],
          },
        },
        planMode: {
          effect: (args) =>
            args.action === "list" ||
            args.action === "read" ||
            args.action === "effective"
              ? "read"
              : "write",
          allowedValues: { action: ["list", "read", "effective"] },
          description:
            "Plan mode allows listing and reading workspace resources.",
        },
        needsApproval: requiresSharedResourceApproval,
        approvalLabel: sharedResourceWriteApprovalLabel,
        allowPersistentApproval: false,
        run: async (args: Record<string, string>, context) => {
          const { action: a, ...rest } = args;
          if (a === "list") {
            // The CLI keeps unpaged json as a bare array; the agent always pages.
            const noPageArgs = !rest.limit && !rest.offset;
            return listEntry.run(noPageArgs ? { ...rest, offset: "0" } : rest);
          }
          if (a === "read") {
            if (!rest.path) return "Error: path is required for read";
            let limitError:
              | InstanceType<typeof read.ResourceReadResultLimitError>
              | undefined;
            const result = await captureCliOutput(async () => {
              try {
                await read.default(serializeCliArgs(rest), {
                  withRevision: true,
                  ...(context?.maxResultChars !== undefined && {
                    maxResultChars: context.maxResultChars,
                  }),
                });
              } catch (error) {
                if (!(error instanceof read.ResourceReadResultLimitError))
                  throw error;
                limitError = error;
              }
            });
            if (limitError) throw limitError;
            return result;
          }
          if (a === "effective") {
            if (!rest.path) return "Error: path is required for effective";
            return effectiveEntry.run(rest);
          }
          if (a === "write") {
            if (
              !rest.path ||
              rest.content === undefined ||
              rest.content === null
            )
              return "Error: path and content are required for write";
            rest.createdBy = "agent";
            rest.scope =
              rest.scope ??
              (shouldDefaultResourceWriteToShared(String(rest.path))
                ? "shared"
                : undefined);
            rest.visibility =
              rest.visibility ??
              (shouldDefaultResourceWriteToWorkspace(String(rest.path))
                ? "workspace"
                : "agent_scratch");
            const runCtx = getRequestRunContext();
            if (runCtx?.threadId) rest.threadId = runCtx.threadId;
            return writeEntry.run(rest);
          }
          if (a === "promote") {
            if (!rest.path) return "Error: path is required for promote";
            const scope = rest.scope ?? "personal";
            if (scope === "workspace" || scope === "all") {
              return "Error: promote supports personal or shared scope only";
            }
            if (scope === "shared") await assertCanManageSharedResource();
            const owner =
              scope === "shared"
                ? store.sharedResourceOwner(getRequestOrgId())
                : (getRequestRunContext()?.owner ??
                  getRequestUserEmail() ??
                  getAmbientUserEmail());
            if (!owner) {
              return "Error: promote requires an authenticated user";
            }
            const resource = await store.resourceGetByPath(
              owner,
              String(rest.path),
            );
            if (!resource) {
              return `Resource not found: ${rest.path}`;
            }
            const promoted = await store.resourcePut(
              owner,
              resource.path,
              resource.content,
              resource.mimeType,
              {
                createdBy: resource.createdBy,
                visibility: "workspace",
                threadId: resource.threadId,
                runId: resource.runId,
                expiresAt: null,
                metadata: resource.metadata,
              },
            );
            return `Promoted resource: ${promoted.path}`;
          }
          if (a === "delete") {
            if (!rest.path) return "Error: path is required for delete";
            return deleteEntry.run(rest);
          }
          return `Error: unknown action "${a}". Use: list, read, write, promote, delete`;
        },
      },
      "save-memory": wrapCliScript(
        {
          description:
            "Save a memory for future conversations. Creates or updates a memory file and its index entry. Use proactively when you learn preferences, corrections, project context, or references. Organization-wide saves require approval for each write; personal is the default.",
          parameters: {
            type: "object",
            properties: {
              scope: {
                type: "string",
                description:
                  'Where to save the memory: "personal" (default) or "current-org" (organization-wide; requires approval).',
                enum: ["personal", "current-org"],
              },
              name: {
                type: "string",
                description:
                  "Short kebab-case identifier (e.g. 'coding-style', 'deploy-process'). Used as the filename.",
              },
              type: {
                type: "string",
                description: "Memory category",
                enum: ["user", "feedback", "project", "reference"],
              },
              description: {
                type: "string",
                description:
                  "One-line summary shown in the memory index (keep under 80 chars)",
              },
              content: {
                type: "string",
                description:
                  "The memory content in markdown. For updates, read first and provide full updated content.",
              },
            },
            required: ["name", "type", "description", "content"],
          },
        },
        saveMem.default,
        {
          needsApproval: (args: Record<string, unknown>) =>
            args.scope === "current-org",
          approvalLabel: (args) => sharedMemoryApprovalLabel(args, saveMem),
          allowPersistentApproval: false,
        },
      ),
      "delete-memory": wrapCliScript(
        {
          description:
            "Delete a memory entry and remove it from the memory index.",
          parameters: {
            type: "object",
            properties: {
              name: {
                type: "string",
                description: "The memory name to delete (e.g. 'coding-style')",
              },
            },
            required: ["name"],
          },
        },
        delMem.default,
      ),
    });
    return {
      ...entries,
      ...frameworkMcpTools({
        "write-resource": createResourceWriteEntry(entries.resources),
      }),
    };
  } catch {
    // Resources not available — skip silently
    return frameworkMcpTools({});
  }
}

export async function createChatScriptEntries(): Promise<
  Record<string, ActionEntry>
> {
  try {
    const [searchMod, openMod] = await Promise.all([
      import("../../scripts/chat/search-chats.js"),
      import("../../scripts/chat/open-chat.js"),
    ]);

    const searchEntry = wrapCliScript(
      {
        description: "Search or list past agent chat threads.",
        parameters: {
          type: "object",
          properties: {
            query: {
              type: "string",
              description:
                "Search term to find chats by title, preview, or content",
            },
            limit: {
              type: "string",
              description: "Max number of results (default: 20)",
            },
            format: {
              type: "string",
              description: "Output format",
              enum: ["json", "text"],
            },
            includeHidden: {
              type: "boolean",
              description:
                "Also include chats hidden by you. Hidden chats are excluded by default.",
            },
            includeArchived: {
              type: "boolean",
              description:
                "Also include archived chats in the results. Archived chats are excluded by default.",
            },
          },
        },
      },
      searchMod.default,
    );

    const openEntry = wrapCliScript(
      {
        description: "Open a chat thread in the UI.",
        parameters: {
          type: "object",
          properties: {
            id: {
              type: "string",
              description: "The chat thread ID to open",
            },
          },
          required: ["id"],
        },
      },
      openMod.default,
    );

    return frameworkMcpTools({
      "chat-history": {
        tool: {
          description:
            "Manage past agent chat threads. Use action 'search' to find previous conversations by keyword, 'open' to open a thread in the UI, or 'pin'/'unpin' to pin for yourself, 'hide'/'unhide' to remove or restore shared chats in your lists. Only owners can rename or archive; owners archive instead of hiding.",
          parameters: {
            type: "object",
            properties: {
              action: {
                type: "string",
                description: "The operation to perform",
                enum: [
                  "search",
                  "open",
                  "rename",
                  "pin",
                  "unpin",
                  "archive",
                  "hide",
                  "unhide",
                ],
              },
              query: {
                type: "string",
                description:
                  "(search) Search term to find chats by title, preview, or content",
              },
              limit: {
                type: "string",
                description: "(search) Max number of results (default: 20)",
              },
              format: {
                type: "string",
                description: "(search) Output format",
                enum: ["json", "text"],
              },
              includeHidden: {
                type: "boolean",
                description:
                  "(search) Include chats hidden by you, with your hiddenAt timestamp.",
              },
              includeArchived: {
                type: "boolean",
                description:
                  "(search) Also include archived chats in the results. Archived chats are excluded by default, matching the 'archive' action's effect on the chat list.",
              },
              id: {
                type: "string",
                description:
                  "(open, rename, pin, unpin, archive, hide, unhide) The chat thread ID to manage",
              },
              title: {
                type: "string",
                description: "(rename) New chat title",
              },
            },
            required: ["action"],
          },
        },
        planMode: {
          effect: (args) => (args.action === "search" ? "read" : "write"),
          allowedValues: { action: ["search"] },
          description: "Plan mode allows searching chat history.",
        },
        run: async (args) => {
          if (args?.action === "open") {
            return openEntry.run(args);
          }
          if (
            args?.action === "rename" ||
            args?.action === "pin" ||
            args?.action === "unpin" ||
            args?.action === "archive" ||
            args?.action === "hide" ||
            args?.action === "unhide"
          ) {
            const id = typeof args?.id === "string" ? args.id : "";
            if (!id) return "Missing required id.";
            const owner =
              getRequestRunContext()?.owner ?? getRequestUserEmail() ?? "";
            if (!owner) return "No authenticated user is available.";
            const thread = await resolveThreadAccess(owner, id, "viewer", {
              orgId: getRequestOrgId(),
            });
            if (!thread) {
              return `Chat thread "${id}" not found.`;
            }
            const title = thread.title || thread.preview || "(untitled)";
            if (args.action === "rename") {
              const nextTitle =
                typeof args?.title === "string"
                  ? args.title.replace(/\s+/g, " ").trim().slice(0, 160)
                  : "";
              if (!nextTitle) return "Missing required title.";
              const renamed = await renameThread(id, nextTitle, {
                ownerEmail: owner,
              });
              if (!renamed) return `Chat thread "${id}" could not be renamed.`;
              return `Renamed chat "${title}" to "${nextTitle}".`;
            }
            if (args.action === "archive") {
              const archived = await setThreadArchived(id, true, {
                ownerEmail: owner,
              });
              if (!archived)
                return `Chat thread "${id}" could not be archived.`;
              return `Archived chat: ${title}`;
            }
            if (args.action === "hide" || args.action === "unhide") {
              const hidden = await setThreadHidden(id, args.action === "hide", {
                ownerEmail: owner,
                orgId: getRequestOrgId(),
              });
              if (!hidden) return `Chat thread "${id}" could not be updated.`;
              return `${args.action === "hide" ? "Hidden" : "Unhidden"} chat: ${title}`;
            }
            const pinned = await setThreadPinned(id, args.action === "pin", {
              ownerEmail: owner,
              orgId: getRequestOrgId(),
            });
            if (!pinned) return `Chat thread "${id}" could not be updated.`;
            return `${args.action === "pin" ? "Pinned" : "Unpinned"} chat: ${title}`;
          }
          return searchEntry.run(args);
        },
      },
    });
  } catch {
    return frameworkMcpTools({});
  }
}

export async function createAgentEngineScriptEntries(
  appId?: string,
): Promise<Record<string, ActionEntry>> {
  try {
    const mod =
      await import("../../scripts/agent-engines/manage-agent-engine.js");

    return frameworkMcpTools({
      "manage-agent-engine": {
        tool: mod.tool,
        planMode: {
          effect: (args) =>
            args.action === "list" ||
            args.action === "test" ||
            args.action === "get-app-default"
              ? "read"
              : "write",
          allowedValues: { action: ["list"] },
          description: "Plan mode allows listing available agent engines.",
        },
        // The context carries the caller the owner/admin check audits; the
        // check itself lives in the action so HTTP and agent calls share it.
        run: guardPrivilegedRun(
          (args, context) =>
            mod.run(
              {
                ...args,
                appId:
                  typeof args.appId === "string" && args.appId.trim()
                    ? args.appId
                    : (appId ?? ""),
              },
              context,
            ),
          (args) =>
            args?.action !== "list" && args?.action !== "get-app-default",
        ),
      },
    });
  } catch {
    return frameworkMcpTools({});
  }
}

export async function createAgentLoopSettingsScriptEntries(): Promise<
  Record<string, ActionEntry>
> {
  try {
    const mod = await import("../../scripts/manage-agent-loop-settings.js");

    return frameworkMcpTools({
      "manage-agent-loop-settings": { tool: mod.tool, run: mod.run },
    });
  } catch {
    return frameworkMcpTools({});
  }
}

export async function createCallAgentScriptEntry(
  selfAppId?: string,
): Promise<Record<string, ActionEntry>> {
  const entries: Record<string, ActionEntry> = {};

  try {
    const mod = await import("../../scripts/call-agent.js");
    entries["call-agent"] = {
      tool: mod.tool,
      planMode: {
        effect: (args) => {
          const keys = Object.keys(args);
          if (
            keys.some(
              (key) => key !== "agent" && key !== "action" && key !== "input",
            )
          ) {
            return "write";
          }
          if (
            typeof args.agent !== "string" ||
            !args.agent.trim() ||
            typeof args.action !== "string" ||
            !args.action.trim() ||
            !Object.hasOwn(args, "input") ||
            args.input === null ||
            typeof args.input !== "object" ||
            Array.isArray(args.input)
          ) {
            return "unknown";
          }
          return "read";
        },
        allowedProperties: ["agent", "action", "input"],
        requiredProperties: ["agent", "action"],
        description:
          "Plan mode allows only exact read-only cross-app action calls with agent, action, and input.",
      },
      run: (args, context) => mod.run(args, context, selfAppId),
    };
  } catch {
    // A missing built-in leaves the rest of the toolset usable.
  }

  try {
    const mod = await import("../../scripts/describe-workspace-apps.js");
    entries["describe-workspace-apps"] = {
      tool: mod.tool,
      run: (args, context) => mod.run(args, context, selfAppId),
      readOnly: true,
    };
  } catch {
    // A missing built-in leaves the rest of the toolset usable.
  }

  return frameworkMcpTools(entries);
}
