import crypto from "crypto";
import { AsyncLocalStorage } from "node:async_hooks";

import { getDbExec, type DbExec, type DbExecStatement } from "../db/client.js";
import {
  ensureColumnExists,
  ensureIndexExists,
  ensureTableExists,
} from "../db/ddl-guard.js";
import { isMigrationAuthorizedRuntime } from "../db/migration-runtime.js";
import { retainRequestDbPoolScope } from "../db/request-pool-context.js";
import { isRecordingStoreMigration } from "../db/runtime-facts.js";
import { sql } from "../db/sql.js";
import { defineStore } from "../db/store-registry.js";
import { widenIntColumnsToBigInt } from "../db/widen-columns.js";
import { noteJobFrontmatterWrite } from "../jobs/frontmatter-loss.js";
import {
  canUseLocalWorkspaceResourcePath,
  deleteLocalWorkspaceResource,
  deleteLocalWorkspaceResourceIfCurrent,
  isLocalWorkspaceResourceId,
  isLocalWorkspaceResourcesEnabled,
  isSameLocalWorkspaceFile,
  listLocalWorkspaceResources,
  localWorkspaceResourcePathFromId,
  normalizeLocalWorkspaceResourcePath,
  readLocalWorkspaceResource,
  writeLocalWorkspaceResourceIfAbsentAtPath,
  writeLocalWorkspaceResourceIfCurrent,
  writeLocalWorkspaceResource,
  type LocalWorkspaceResourceFile,
  type LocalWorkspaceResourceMeta,
} from "../local-artifacts/index.js";
import {
  getRequestContext,
  getRequestOrgId,
  getRequestUserEmail,
} from "../server/request-context.js";
import {
  getSetting,
  putSetting,
  type StoreWriteOptions,
} from "../settings/store.js";
import { isPersistableAttachmentUrl } from "../shared/attachments.js";
import { assertNoInlineImageBytes } from "../shared/inline-bytes.js";
import { emitResourceChange, emitResourceDelete } from "./emitter.js";
import { SKILL_TRASH_PREFIX, skillFolderFromPath } from "./metadata.js";
import { canonicalResourcePath, resourcePathNamedSql } from "./path-form.js";
import {
  deleteSharedPersonalMemory,
  removeTombstonedSharedFile,
  isPersonalMemoryResourcePath,
  listSharedPersonalMemories,
  MemoryDeleteFailedError,
  MemoryDeleteStateUnknownError,
  clearSharedMemoryTombstone,
  readAbandonedMemoryDelete,
  MemoryMirrorRepairError,
  MemoryMirrorStaleError,
  MemoryTombstoneError,
  MemoryWriteConflictError,
  readMemoryTombstone,
  readMemoryTombstoneFloor,
  withSharedMemoryLock,
  readMirroredMemory,
  writeSharedPersonalMemory,
} from "./shared-memory.js";

export const SHARED_OWNER = "__shared__";
export const WORKSPACE_OWNER = "__workspace__";
const ORGANIZATION_OWNER_PREFIX = "__organization__:";
const WORKSPACE_ORGANIZATION_OWNER_PREFIX = `${WORKSPACE_OWNER}:`;

export function organizationResourceOwner(orgId: string): string {
  const normalized = orgId.trim();
  if (!normalized) {
    throw new Error("organizationResourceOwner requires a non-empty orgId");
  }
  return `${ORGANIZATION_OWNER_PREFIX}${encodeURIComponent(normalized)}`;
}

export function organizationIdFromResourceOwner(owner: string): string | null {
  if (!owner.startsWith(ORGANIZATION_OWNER_PREFIX)) return null;
  const encoded = owner.slice(ORGANIZATION_OWNER_PREFIX.length);
  if (!encoded) return null;
  try {
    return decodeURIComponent(encoded);
  } catch {
    return null;
  }
}

export function sharedResourceOwner(orgId?: string | null): string {
  const activeOrgId = orgId === undefined ? (getRequestOrgId() ?? null) : orgId;
  return activeOrgId ? organizationResourceOwner(activeOrgId) : SHARED_OWNER;
}

export function isBinaryResourceMimeType(mimeType: string): boolean {
  const normalized = mimeType.toLowerCase().split(";")[0]?.trim() ?? "";
  return !(normalized.startsWith("text/") || normalized === "application/json");
}

export function packScopeFromOwner(
  owner: string,
  userEmail: string,
): "personal" | "organization" | "workspace" {
  if (owner === userEmail) return "personal";
  if (isWorkspaceResourceOwner(owner)) return "workspace";
  return "organization";
}

export function ownerForPackTarget(
  target: "personal" | "organization",
  userEmail: string,
  orgId?: string | null,
): string {
  return target === "personal" ? userEmail : sharedResourceOwner(orgId);
}

export function workspaceResourceOwner(orgId?: string | null): string {
  const activeOrgId = orgId === undefined ? (getRequestOrgId() ?? null) : orgId;
  return activeOrgId
    ? `${WORKSPACE_ORGANIZATION_OWNER_PREFIX}${organizationResourceOwner(activeOrgId)}`
    : WORKSPACE_OWNER;
}

export function isWorkspaceResourceOwner(owner: string): boolean {
  return (
    owner === WORKSPACE_OWNER ||
    owner.startsWith(WORKSPACE_ORGANIZATION_OWNER_PREFIX)
  );
}

function isBareWorkspaceResourceOwner(owner: string): boolean {
  return owner === WORKSPACE_OWNER;
}

export function organizationIdFromWorkspaceResourceOwner(
  owner: string,
): string | null {
  if (!owner.startsWith(WORKSPACE_ORGANIZATION_OWNER_PREFIX)) return null;
  return organizationIdFromResourceOwner(
    owner.slice(WORKSPACE_ORGANIZATION_OWNER_PREFIX.length),
  );
}

function isOrganizationWorkspaceResourceVisibleToOrganization(
  owner: string,
  orgId: string | null,
): boolean {
  if (!owner.startsWith(WORKSPACE_ORGANIZATION_OWNER_PREFIX)) return true;
  const ownerOrgId = organizationIdFromWorkspaceResourceOwner(owner);
  return ownerOrgId !== null && ownerOrgId === orgId;
}

function workspaceReadOwners(owner: string, orgId?: string | null): string[] {
  const resolved =
    owner === WORKSPACE_OWNER
      ? workspaceResourceOwner(resourceOrganizationId(orgId))
      : owner;
  return resolved === WORKSPACE_OWNER
    ? [resolved]
    : [resolved, WORKSPACE_OWNER];
}

export function isLegacySharedResourceVisibleToOrganization(
  resource: Pick<ResourceMeta, "owner" | "metadata">,
  orgId?: string | null,
): boolean {
  if (resource.owner !== SHARED_OWNER || resource.metadata === null)
    return true;

  const legacy = legacyOrganizationMetadata(resource.metadata);
  return legacy.kind !== "organization" || legacy.orgId === orgId;
}

type LegacyOrganizationMetadata =
  | { kind: "organization"; orgId: string }
  | { kind: "other" }
  | { kind: "malformed" };

function legacyOrganizationMetadata(
  metadata: string,
): LegacyOrganizationMetadata {
  let parsed: unknown;
  try {
    parsed = JSON.parse(metadata);
  } catch (error) {
    if (error instanceof SyntaxError) return { kind: "malformed" };
    throw error;
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { kind: "other" };
  }

  const candidate = parsed as Record<string, unknown>;
  if (
    candidate.source !== "workspace-files" ||
    candidate.scope !== "org" ||
    typeof candidate.scopeId !== "string" ||
    !candidate.scopeId
  ) {
    return { kind: "other" };
  }
  return { kind: "organization", orgId: candidate.scopeId };
}

export function isLegacyOrganizationWorkspaceFile(
  resource: Pick<ResourceMeta, "owner" | "metadata">,
  orgId?: string | null,
): boolean {
  if (resource.owner !== SHARED_OWNER || resource.metadata === null)
    return false;
  const legacy = legacyOrganizationMetadata(resource.metadata);
  return legacy.kind === "organization" && legacy.orgId === orgId;
}

function resourceOrganizationId(orgId?: string | null): string | null {
  return orgId === undefined ? (getRequestOrgId() ?? null) : orgId;
}

function legacyDispatchWorkspaceResourceId(
  resource: Pick<ResourceMeta, "owner" | "metadata">,
): string | null {
  if (resource.owner !== WORKSPACE_OWNER || resource.metadata === null) {
    return null;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(resource.metadata);
  } catch (error) {
    if (error instanceof SyntaxError) return null;
    throw error;
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return null;
  }
  const candidate = parsed as Record<string, unknown>;
  return candidate.source === DISPATCH_WORKSPACE_RESOURCE_METADATA_SOURCE &&
    typeof candidate.resourceId === "string" &&
    candidate.resourceId
    ? candidate.resourceId
    : null;
}

async function filterLegacyDispatchWorkspaceRows<
  T extends Pick<ResourceMeta, "owner" | "metadata">,
>(resources: T[], orgId: string | null): Promise<T[]> {
  const legacyIds = new Set<string>();
  for (const resource of resources) {
    const resourceId = legacyDispatchWorkspaceResourceId(resource);
    if (resourceId) legacyIds.add(resourceId);
  }
  if (legacyIds.size === 0) return resources;

  const ids = [...legacyIds];
  let rows: Awaited<ReturnType<DbExec["execute"]>>["rows"];
  try {
    ({ rows } = await getDbExec().execute({
      sql: `SELECT id, org_id FROM workspace_resources WHERE id IN (${ids.map(() => "?").join(", ")})`,
      args: ids,
    }));
  } catch (error) {
    if (!isMissingResourceSchemaError(error)) throw error;
    return resources.filter(
      (resource) => legacyDispatchWorkspaceResourceId(resource) === null,
    );
  }
  const organizationByResourceId = new Map(
    rows.map((row) => [String(row.id), nullableString(row.org_id)]),
  );
  return resources.filter((resource) => {
    const resourceId = legacyDispatchWorkspaceResourceId(resource);
    if (!resourceId) return true;
    return (
      organizationByResourceId.has(resourceId) &&
      organizationByResourceId.get(resourceId) === orgId
    );
  });
}

function escapeLike(value: string): string {
  return value.replace(/[!%_]/g, (char) => `!${char}`);
}

function prefixLike(value: string): string {
  return `${escapeLike(value)}%`;
}

function isMissingResourceSchemaError(error: unknown): boolean {
  const candidate = error as { code?: unknown; message?: unknown };
  if (candidate?.code === "42P01" || candidate?.code === "42703") return true;
  const message =
    typeof candidate?.message === "string"
      ? candidate.message.toLowerCase()
      : "";
  return (
    message.includes('relation "resources" does not exist') ||
    (message.includes("column") && message.includes("does not exist"))
  );
}

export interface Resource {
  id: string;
  path: string;
  owner: string;
  content: string;
  mimeType: string;
  size: number;
  createdAt: number;
  updatedAt: number;
  createdBy: ResourceCreatedBy;
  visibility: ResourceVisibility;
  threadId: string | null;
  runId: string | null;
  expiresAt: number | null;
  metadata: string | null;
}

export interface ResourceMeta {
  id: string;
  path: string;
  owner: string;
  mimeType: string;
  size: number;
  createdAt: number;
  updatedAt: number;
  createdBy: ResourceCreatedBy;
  visibility: ResourceVisibility;
  threadId: string | null;
  runId: string | null;
  expiresAt: number | null;
  metadata: string | null;
}

export interface ResourceContentProjection {
  id: string;
  path: string;
  owner: string;
  content: string;
}

export type ResourceCreatedBy = "user" | "agent" | "system";
export type ResourceVisibility = "workspace" | "agent_scratch";

export interface ResourceWriteOptions extends StoreWriteOptions {
  createdBy?: ResourceCreatedBy;
  visibility?: ResourceVisibility;
  threadId?: string | null;
  runId?: string | null;
  expiresAt?: number | null;
  metadata?: string | Record<string, unknown> | null;
}

/** Notify listeners after commit and await asynchronous post-commit work. */
export interface TransactionScopedResourceWrite<T> {
  value: T;
  notifyAfterCommit: () => void | Promise<void>;
  /** Call instead of notifyAfterCommit when the transaction rolls back. */
  onRollback?: () => Promise<void>;
}

export interface PreparedResourceMutation<
  T,
> extends TransactionScopedResourceWrite<T> {
  statements: DbExecStatement[];
}

export interface PrepareResourceCreateInput {
  id: string;
  owner: string;
  path: string;
  content: string;
  mimeType?: string;
  options?: ResourceWriteOptions;
  now?: number;
}

export interface ResourceConditionalWrite {
  owner: string;
  path: string;
  content: string;
  expectedId: string;
  expectedUpdatedAt: number;
  expectedContent: string;
  mimeType?: string;
  metadata?: ResourceWriteOptions["metadata"];
}

export interface ResourceSnapshotWrite {
  previous: Resource | null;
  owner: string;
  path: string;
  content: string;
  mimeType?: string;
  options?: Pick<
    ResourceWriteOptions,
    | "createdBy"
    | "metadata"
    | "requestSource"
    | "visibility"
    | "threadId"
    | "runId"
    | "expiresAt"
  >;
}

interface ResourceSnapshotWriteRecord {
  before: Resource | null;
  resource: Resource;
}

export interface ResourceSnapshotWriteResult extends ResourceSnapshotWriteRecord {
  /** "conflict": a newer shared-file edit was adopted and `resource` holds it; "stale": the SQL write committed but the shared file may be out of date. */
  mirror: "ok" | "stale" | "conflict";
}

function assertResourcePayloadIsSqlSafe(
  content: string,
  mimeType?: string,
  metadata?: ResourceWriteOptions["metadata"],
): void {
  assertNoInlineImageBytes({ content, metadata }, "resource");
  if (
    mimeType?.toLowerCase().startsWith("image/") &&
    !isPersistableAttachmentUrl(content)
  ) {
    assertNoInlineImageBytes(
      { type: "image", mimeType, data: content },
      "resource content",
    );
  }
}

export interface ResourceListOptions {
  includeAgentScratch?: boolean;
  limit?: number;
  workspaceAppId?: string | null;
  userEmail?: string | null;
  orgId?: string | null;
}

export interface ResourceResolutionOptions {
  workspaceAppId?: string | null;
  userEmail?: string | null;
  orgId?: string | null;
}

export type ResourceInheritanceScope = "workspace" | "shared" | "personal";

export interface EffectiveResourceLayer {
  scope: ResourceInheritanceScope;
  label: string;
  owner: string;
  resource: ResourceMeta | null;
  exists: boolean;
  effective: boolean;
  overridden: boolean;
  canWrite: boolean;
}

export interface EffectiveResourceContext {
  path: string;
  effectiveResource: ResourceMeta | null;
  effectiveScope: ResourceInheritanceScope | null;
  layers: EffectiveResourceLayer[];
}

let _lastScratchCleanupAt = 0;

const AGENT_SCRATCH_TTL_MS = 24 * 60 * 60 * 1000;
const SCRATCH_CLEANUP_INTERVAL_MS = 60 * 1000;
const RESOURCE_GET_MANY_BATCH = 200;
const RESOURCE_META_SELECT = sql`id, path, owner, mime_type, size, created_at, updated_at, created_by, visibility, thread_id, run_id, expires_at, metadata`;
const EXCLUDE_AGENT_SCRATCH = sql`AND (visibility IS NULL OR visibility != 'agent_scratch')`;
const DISPATCH_WORKSPACE_RESOURCE_ID_PREFIX = "dispatch-workspace-resource:";
const DISPATCH_WORKSPACE_RESOURCE_METADATA_SOURCE =
  "dispatch-workspace-resource";
export const LOCAL_WORKSPACE_RESOURCE_METADATA_SOURCE =
  "local-workspace-resource";

const DEFAULT_LEARNINGS_SHARED_MD = `# Learnings

User preferences, corrections, and patterns. The agent reads this at the start of every conversation.

Keep this file tidy — revise, consolidate, and remove outdated entries. Don't just append forever.

## Preferences

## Corrections

## Patterns
`;

async function readProjectRootLearningsSeed(): Promise<string | null> {
  try {
    const [fs, path] = await Promise.all([import("fs"), import("path")]);
    for (const name of ["learnings.md", "learnings.defaults.md"]) {
      const filePath = path.resolve(process.cwd(), name);
      if (!fs.existsSync(filePath)) continue;
      const content = fs.readFileSync(filePath, "utf-8");
      if (content.trim()) return content;
    }
    return null;
  } catch {
    return null;
  }
}

const DEFAULT_LEARNINGS_PERSONAL_MD = `# My Learnings

Personal preferences, corrections, and patterns — only visible to you.

## Preferences

## Corrections

## Patterns
`;

const DEFAULT_SKILL_LEARN_MD = `---
name: learn
description: >-
  Review the conversation and save structured memories for future sessions.
user-invocable: true
---

# Learn

Review the current conversation and save anything worth remembering using the structured memory system.

## Memory types

- **user** — Preferences, role, personal context, contacts
- **feedback** — Corrections ("don't do X, do Y instead"), confirmed approaches
- **project** — Ongoing work context, decisions, status
- **reference** — Pointers to external systems, URLs, API details

## Steps

1. Review the conversation for new insights
2. Check your memory index with the \`resources\` tool: \`action: "read"\`, \`path: "memory/MEMORY.md"\`
3. For each new insight, use \`save-memory\` with a descriptive name, type, and content
4. If updating an existing memory, read it first with the \`resources\` tool (\`action: "read"\`, \`path: "memory/<name>.md"\`), then save with merged content

## What NOT to capture

- Things obvious from reading the code
- Standard language/framework behavior
- Temporary debugging notes
- Anything already in AGENTS.md or other skills

Keep one memory per logical topic. Descriptions should be concise — the index is loaded every conversation.
`;

const DEFAULT_SKILL_LEARN_SHARED_MD = `---
name: learn-shared
description: >-
  Review and update shared LEARNINGS.md with explicitly approved organization-wide
  preferences, corrections, and patterns from this session.
user-invocable: true
---

# Learn (Shared)

Review the current conversation for findings that are useful across the organization. Keep setup-specific findings in personal memory or the current analysis. Before writing a finding to shared \`LEARNINGS.md\` or organization memory, confirm that the user intends it to be shared unless they directly requested that shared write. A generic request to remember something does not authorize sharing it.

## What to capture

- **Team conventions** — agreed-upon approaches, code style decisions
- **Technical learnings** — API quirks, library gotchas, surprising behavior
- **Architectural decisions** — why something is done a certain way
- **Corrections** — mistakes that any team member's agent should avoid

## What NOT to capture

- Personal preferences (use \`/learn\` for those)
- Things obvious from reading the code
- Standard language/framework behavior

## Steps

1. Read shared learnings with the \`resources\` tool: \`action: "read"\`, \`path: "LEARNINGS.md"\`, \`scope: "shared"\`
2. Review the conversation for team-relevant insights
3. Merge approved shared learnings with existing ones — don't duplicate, refine existing entries
4. Write back with the \`resources\` tool only after the user has approved the shared write: \`action: "write"\`, \`path: "LEARNINGS.md"\`, \`scope: "shared"\`, \`content: "..."\`

Keep entries concise — one line per learning, grouped by category (Conventions, Technical, Patterns).
`;

const PREVIOUS_DEFAULT_SKILL_LEARN_SHARED_MD = `---
name: learn-shared
description: >-
  Update the shared LEARNINGS.md with team-wide preferences, corrections, and
  patterns from this session.
user-invocable: true
---

# Learn (Shared)

Review the current conversation and update the shared \`LEARNINGS.md\` resource with anything the whole team should know.

## What to capture

- **Team conventions** — agreed-upon approaches, code style decisions
- **Technical learnings** — API quirks, library gotchas, surprising behavior
- **Architectural decisions** — why something is done a certain way
- **Corrections** — mistakes that any team member's agent should avoid

## What NOT to capture

- Personal preferences (use \`/learn\` for those)
- Things obvious from reading the code
- Standard language/framework behavior

## Steps

1. Read shared learnings with the \`resources\` tool: \`action: "read"\`, \`path: "LEARNINGS.md"\`, \`scope: "shared"\`
2. Review the conversation for team-relevant insights
3. Merge new learnings with existing ones — don't duplicate, refine existing entries
4. Write back with the \`resources\` tool: \`action: "write"\`, \`path: "LEARNINGS.md"\`, \`scope: "shared"\`, \`content: "..."\`

Keep entries concise — one line per learning, grouped by category (Conventions, Technical, Patterns).
`;

const DEFAULT_AGENTS_SHARED_MD = `# Agent Instructions

This file customizes how the AI agent behaves in this app. Edit it to add your own instructions, preferences, and context.

Workspace-level resources managed from Dispatch are inherited before this file.
Use this shared app/organization file to override or narrow those defaults for
this app or team.

## What to put here

- **Preferences** — Tone, style, verbosity, response format
- **Context** — Domain knowledge, terminology, team conventions
- **Rules** — Things the agent should always/never do
- **Skills** — Reference skill files for specialized tasks (create them in the \`skills/\` folder)

## Skills

You can create skill files to give the agent specialized knowledge for specific tasks. Create resources under \`skills/<name>/SKILL.md\` (e.g., \`skills/data-analysis/SKILL.md\`, \`skills/code-review/SKILL.md\`) and reference them here:

| Skill | Path | Description |
|-------|------|-------------|
| *(add your skills here)* | \`skills/example/SKILL.md\` | What this skill teaches the agent |

The agent will read the relevant skill file when performing that type of task.

## Global instructions

Put always-on guardrails in this shared \`AGENTS.md\`. For separate policy files that should also apply every turn, create shared resources under \`instructions/<name>.md\`. These are loaded automatically with this file.

## Shared reference resources

Put company, brand, positioning, persona, product, or messaging context in shared resources under paths like \`context/core-positioning.md\` or \`context/brand-guidelines.md\`. The agent sees an index of shared reference resources and reads the relevant files when a task may depend on them.

## Workspace files

Workspace resources are for files users intentionally add, edit, or manage. Agents may create hidden \`agent_scratch\` resources for temporary working notes, scripts, or intermediate results; only promote those files into workspace visibility when a user explicitly asks to keep them.

## Example

\`\`\`markdown
## Tone
Be concise. Lead with the answer. Skip filler.

## Code style
- Use TypeScript, never JavaScript
- Prefer named exports
- Use early returns

## Domain context
We sell B2B SaaS. Our customers are enterprise engineering teams.
\`\`\`
`;

const DEFAULT_AGENTS_PERSONAL_MD = `# My Agent Instructions

Personal agent instructions — only visible to you. Use this for your own contacts, preferences, and context.

## Contacts

Add people you frequently interact with so the agent can resolve names like "email my wife" or "message John":

| Name | Email | Notes |
|------|-------|-------|
| *(add your contacts here)* | | |

## Preferences

## Context

## Workspace files

Files you create here are user-facing. Temporary agent working files should stay hidden as \`agent_scratch\` unless you ask the agent to keep them.
`;

async function migrateDefaultResourcePath({
  client,
  owner,
  fromPath,
  toPath,
  defaultContent,
}: {
  client: DbExec;
  owner: string;
  fromPath: string;
  toPath: string;
  defaultContent: string;
}): Promise<void> {
  try {
    const existing = await client.execute({
      sql: `SELECT id, content FROM resources WHERE owner = ? AND path = ?`,
      args: [owner, fromPath],
    });
    const row = existing.rows?.[0] as
      | { id: string; content: string }
      | undefined;
    if (!row || row.content !== defaultContent) return;

    const destination = await client.execute({
      sql: `SELECT id FROM resources WHERE owner = ? AND path = ?`,
      args: [owner, toPath],
    });
    if ((destination.rows?.length ?? 0) > 0) return;

    await client.execute({
      sql: `UPDATE resources SET path = ?, updated_at = ? WHERE id = ?`,
      args: [toPath, Date.now(), row.id],
    });
  } catch {
    // Best-effort compatibility migration; seeding below still works if it fails.
  }
}

async function migrateDefaultResourceContent({
  client,
  owner,
  resourcePath,
  previousContent,
  content,
}: {
  client: DbExec;
  owner: string;
  resourcePath: string;
  previousContent: string;
  content: string;
}): Promise<void> {
  assertResourcePayloadIsSqlSafe(content, "text/markdown");
  await client.execute({
    sql: `UPDATE resources SET content = ?, size = ?, updated_at = ? WHERE owner = ? AND path = ? AND content = ?`,
    args: [
      content,
      Buffer.byteLength(content, "utf8"),
      Date.now(),
      owner,
      resourcePath,
      previousContent,
    ],
  });
}

function normalizeCreatedBy(value: unknown): ResourceCreatedBy {
  return value === "agent" || value === "system" || value === "user"
    ? value
    : "user";
}

function normalizeVisibility(value: unknown): ResourceVisibility {
  return value === "agent_scratch" ? "agent_scratch" : "workspace";
}

function nullableString(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function nullableNumber(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function hasOption<K extends keyof ResourceWriteOptions>(
  options: ResourceWriteOptions | undefined,
  key: K,
): boolean {
  return (
    Object.prototype.hasOwnProperty.call(options ?? {}, key) &&
    options?.[key] !== undefined
  );
}

function serializeMetadata(
  value: ResourceWriteOptions["metadata"] | undefined,
): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  return typeof value === "string" ? value : JSON.stringify(value);
}

function normalizeWorkspaceAppId(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const candidate = trimmed.replace(/^\/+/, "").split("/")[0] ?? "";
  if (!/^[a-z0-9][a-z0-9-]{0,127}$/.test(candidate)) return null;
  return candidate;
}

function workspaceAppIdFromBasePath(value: unknown): string | null {
  if (typeof value !== "string") return null;
  return normalizeWorkspaceAppId(value);
}

function currentWorkspaceAppId(explicit?: string | null): string | null {
  return (
    normalizeWorkspaceAppId(explicit) ??
    normalizeWorkspaceAppId(process.env.AGENT_NATIVE_WORKSPACE_APP_ID) ??
    normalizeWorkspaceAppId(process.env.APP_NAME) ??
    normalizeWorkspaceAppId(process.env.AGENT_APP) ??
    workspaceAppIdFromBasePath(process.env.APP_BASE_PATH) ??
    workspaceAppIdFromBasePath(process.env.VITE_APP_BASE_PATH)
  );
}

/** The app id Dispatch grants this app's workspace resources under, if any. */
export function resourceWorkspaceAppId(): string | null {
  return currentWorkspaceAppId();
}

function requestScopedResourceIdentity(options?: ResourceResolutionOptions): {
  userEmail: string | null;
  orgId: string | null;
} {
  const userEmail = options?.userEmail ?? getRequestUserEmail() ?? null;
  const orgId = resourceOrganizationId(options?.orgId);
  return { userEmail, orgId };
}

function workspaceResourceMimeType(path: string): string {
  return path.endsWith(".json") ? "application/json" : "text/markdown";
}

function syntheticWorkspaceResourceId(resourceId: string): string {
  return `${DISPATCH_WORKSPACE_RESOURCE_ID_PREFIX}${resourceId}`;
}

function physicalWorkspaceResourceId(id: string): string | null {
  return id.startsWith(DISPATCH_WORKSPACE_RESOURCE_ID_PREFIX)
    ? id.slice(DISPATCH_WORKSPACE_RESOURCE_ID_PREFIX.length)
    : null;
}

function rowToGrantedWorkspaceResource(row: any): Resource {
  const contentLoaded = Object.prototype.hasOwnProperty.call(row, "content");
  const content = String(row.content ?? "");
  const path = String(row.path ?? "");
  const size = contentLoaded
    ? Buffer.byteLength(content, "utf8")
    : Number(row.content_size ?? 0);
  return {
    id: syntheticWorkspaceResourceId(String(row.id)),
    path,
    owner: WORKSPACE_OWNER,
    content,
    mimeType: workspaceResourceMimeType(path),
    size: Number.isFinite(size) ? size : 0,
    createdAt: Number(row.created_at ?? Date.now()),
    updatedAt: Number(row.updated_at ?? Date.now()),
    createdBy: "system",
    visibility: "workspace",
    threadId: null,
    runId: null,
    expiresAt: null,
    metadata: JSON.stringify({
      source: DISPATCH_WORKSPACE_RESOURCE_METADATA_SOURCE,
      resourceId: String(row.id),
      grantId: row.grant_id ? String(row.grant_id) : null,
      kind: row.kind ?? null,
      name: row.name ?? null,
      description: row.description ?? null,
      scope: "selected",
      appId: row.app_id ?? null,
      updatedAt: Number(row.updated_at ?? Date.now()),
    }),
  };
}

function localResourceTimestamp(value: string): number {
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : Date.now();
}

function localWorkspaceResourceMetadata(
  resource: LocalWorkspaceResourceMeta,
): string {
  return JSON.stringify({
    source: LOCAL_WORKSPACE_RESOURCE_METADATA_SOURCE,
    absolutePath: resource.absolutePath,
    hash: resource.hash,
    mtimeMs: resource.mtimeMs,
  });
}

function localWorkspaceResourceMetadataFromResource(
  resource: Pick<Resource, "metadata">,
): { absolutePath: string; hash: string } | null {
  if (!resource.metadata) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(resource.metadata);
  } catch (error) {
    if (error instanceof SyntaxError) return null;
    throw error;
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return null;
  }
  const candidate = parsed as Record<string, unknown>;
  return candidate.source === LOCAL_WORKSPACE_RESOURCE_METADATA_SOURCE &&
    typeof candidate.absolutePath === "string" &&
    typeof candidate.hash === "string"
    ? { absolutePath: candidate.absolutePath, hash: candidate.hash }
    : null;
}

function localWorkspaceResourceToResource(
  resource: LocalWorkspaceResourceFile,
): Resource {
  return {
    id: resource.id,
    path: resource.path,
    owner: WORKSPACE_OWNER,
    content: resource.content,
    mimeType: resource.mimeType,
    size: resource.sizeBytes,
    createdAt: localResourceTimestamp(resource.createdAt),
    updatedAt: localResourceTimestamp(resource.updatedAt),
    createdBy: "system",
    visibility: "workspace",
    threadId: null,
    runId: null,
    expiresAt: null,
    metadata: localWorkspaceResourceMetadata(resource),
  };
}

function localWorkspaceResourceToMeta(
  resource: LocalWorkspaceResourceMeta,
): ResourceMeta {
  return {
    id: resource.id,
    path: resource.path,
    owner: WORKSPACE_OWNER,
    mimeType: resource.mimeType,
    size: resource.sizeBytes,
    createdAt: localResourceTimestamp(resource.createdAt),
    updatedAt: localResourceTimestamp(resource.updatedAt),
    createdBy: "system",
    visibility: "workspace",
    threadId: null,
    runId: null,
    expiresAt: null,
    metadata: localWorkspaceResourceMetadata(resource),
  };
}

async function localWorkspaceResourceById(
  id: string,
): Promise<Resource | null> {
  const resourcePath = localWorkspaceResourcePathFromId(id);
  if (!resourcePath) return null;
  const resource = await readLocalWorkspaceResource({ path: resourcePath });
  return resource ? localWorkspaceResourceToResource(resource) : null;
}

async function localWorkspaceResourceByPath(
  resourcePath: string,
): Promise<Resource | null> {
  if (!canUseLocalWorkspaceResourcePath(resourcePath)) return null;
  const resource = await readLocalWorkspaceResource({ path: resourcePath });
  return resource ? localWorkspaceResourceToResource(resource) : null;
}

/**
 * The local workspace file a new file at `resourcePath` would clash with. A
 * skill path names the skill, so its copy in either skill root counts,
 * whichever root the path spells.
 */
async function localWorkspaceResourceClash(resourcePath: string) {
  if (!canUseLocalWorkspaceResourcePath(resourcePath)) return null;
  return readLocalWorkspaceResource({
    path: normalizeLocalWorkspaceResourcePath(resourcePath),
  });
}

async function localWorkspaceResourceMetas(
  pathPrefix?: string,
  limit?: number,
): Promise<ResourceMeta[]> {
  return (
    await listLocalWorkspaceResources({
      ...(limit === undefined ? {} : { maxResults: limit }),
      ...(pathPrefix === undefined ? {} : { pathPrefix }),
    })
  ).map(localWorkspaceResourceToMeta);
}

export async function canWriteLocalWorkspaceResourcePath(
  resourcePath: string,
): Promise<boolean> {
  return (
    canUseLocalWorkspaceResourcePath(resourcePath) &&
    (await isLocalWorkspaceResourcesEnabled())
  );
}

async function shouldHandleWorkspaceResourceAsLocal(resourcePath: string) {
  return (
    (await isLocalWorkspaceResourcesEnabled()) &&
    canUseLocalWorkspaceResourcePath(resourcePath)
  );
}

async function assertWritableWorkspaceResourcePath(resourcePath: string) {
  if (
    (await isLocalWorkspaceResourcesEnabled()) &&
    !canUseLocalWorkspaceResourcePath(resourcePath)
  ) {
    throw new Error(
      "Workspace resources in local file mode must be AGENTS.md, agent-native.json, mcp.config.json, .mcp.json, or under skills/.",
    );
  }
}

export { isLocalWorkspaceResourceId, isSameLocalWorkspaceFile };

function mergeResourceMetas(
  primary: ResourceMeta[],
  inherited: ResourceMeta[],
): ResourceMeta[] {
  const seen = new Set(primary.map((resource) => resource.path));
  const merged = [...primary];
  for (const resource of inherited) {
    if (seen.has(resource.path)) continue;
    seen.add(resource.path);
    merged.push(resource);
  }
  return merged;
}

function limitResourceMetas(
  resources: ResourceMeta[],
  limit?: number,
): ResourceMeta[] {
  return limit === undefined
    ? resources
    : resources.slice(0, Math.max(0, Math.floor(limit)));
}

async function selectGrantedWorkspaceResourceRows(
  input: {
    resourceId?: string;
    path?: string;
    pathPrefix?: string;
    workspaceAppId?: string | null;
    userEmail?: string | null;
    orgId?: string | null;
  },
  options: { includeContent?: boolean; limit?: number } = {},
): Promise<any[]> {
  const appId = currentWorkspaceAppId(input.workspaceAppId);
  const { userEmail, orgId } = requestScopedResourceIdentity(input);
  if (!appId || (!userEmail && !orgId)) return [];

  const conditions = ["wr.scope = ?", "wg.status = ?", "wg.app_id = ?"];
  const args: unknown[] = ["selected", "active", appId];

  if (input.resourceId) {
    conditions.push("wr.id = ?");
    args.push(input.resourceId);
  }
  if (input.path) {
    conditions.push("wr.path = ?");
    args.push(input.path);
  }
  if (input.pathPrefix) {
    conditions.push("wr.path LIKE ? ESCAPE '!'");
    args.push(prefixLike(input.pathPrefix));
  }

  if (orgId) {
    conditions.push("wr.org_id = ?", "wg.org_id = ?");
    args.push(orgId, orgId);
  } else if (userEmail) {
    conditions.push(
      "wr.owner_email = ?",
      "wr.org_id IS NULL",
      "wg.owner_email = ?",
      "wg.org_id IS NULL",
    );
    args.push(userEmail, userEmail);
  }

  const contentSelect =
    options.includeContent === false
      ? `${"octet_length(wr.content)"} AS content_size`
      : "wr.content";
  const limited = options.limit !== undefined;
  const client = getDbExec();
  const { rows } = await client.execute({
    sql: `
      SELECT ${limited ? "DISTINCT ON (wr.path)" : ""}
        wr.id,
        wr.kind,
        wr.name,
        wr.description,
        wr.path,
        ${contentSelect},
        wr.created_at,
        wr.updated_at,
        wg.id AS grant_id,
        wg.app_id AS app_id
      FROM workspace_resources wr
      INNER JOIN workspace_resource_grants wg ON wg.resource_id = wr.id
      WHERE ${conditions.join(" AND ")}
      ORDER BY ${limited ? "wr.path, wr.updated_at DESC, wg.id" : "wr.updated_at DESC"}
      ${limited ? "LIMIT ?" : ""}
    `,
    args: limited ? [...args, options.limit] : args,
  });
  return rows;
}

async function grantedWorkspaceResources(input: {
  limit?: number;
  pathPrefix?: string;
  workspaceAppId?: string | null;
  userEmail?: string | null;
  orgId?: string | null;
}): Promise<Resource[]> {
  try {
    const rows = await selectGrantedWorkspaceResourceRows(input, {
      includeContent: false,
      ...(input.limit === undefined ? {} : { limit: input.limit }),
    });
    return rows.map(rowToGrantedWorkspaceResource);
  } catch {
    // Dispatch workspace-resource tables are optional for standalone apps.
    return [];
  }
}

async function grantedWorkspaceResourceById(
  id: string,
  options?: ResourceResolutionOptions,
): Promise<Resource | null> {
  const resourceId = physicalWorkspaceResourceId(id);
  if (!resourceId) return null;
  try {
    const rows = await selectGrantedWorkspaceResourceRows({
      resourceId,
      workspaceAppId: options?.workspaceAppId,
      userEmail: options?.userEmail,
      orgId: options?.orgId,
    });
    return rows[0] ? rowToGrantedWorkspaceResource(rows[0]) : null;
  } catch {
    return null;
  }
}

async function grantedWorkspaceResourceByPath(
  path: string,
  options?: ResourceResolutionOptions,
): Promise<Resource | null> {
  try {
    const rows = await selectGrantedWorkspaceResourceRows({
      path,
      workspaceAppId: options?.workspaceAppId,
      userEmail: options?.userEmail,
      orgId: options?.orgId,
    });
    return rows[0] ? rowToGrantedWorkspaceResource(rows[0]) : null;
  } catch {
    return null;
  }
}

/**
 * Expire agent scratch resources, WITHOUT blocking the read that triggered it.
 *
 * This is garbage collection, not part of any read's answer: a caller asking for
 * one resource does not need yesterday's expired scratch rows gone first. Awaiting
 * it made every read path issue a `DELETE` before its own `SELECT` — double the
 * round trips, unservable by a replica, taking row locks inside a request a user
 * is waiting on, and (since nothing caught it) able to fail the read outright.
 *
 * The throttle is a module-scope timestamp, so it starts at 0 in a fresh isolate
 * and the first resource read after every cold start still triggers one sweep.
 * That is why the index below exists, and why this must not be awaited.
 */
function scheduleExpiredAgentScratchCleanup(client: DbExec): void {
  const now = Date.now();
  if (now - _lastScratchCleanupAt < SCRATCH_CLEANUP_INTERVAL_MS) return;
  _lastScratchCleanupAt = now;
  void client
    .execute({
      sql: `DELETE FROM resources WHERE visibility = ? AND expires_at IS NOT NULL AND expires_at <= ?`,
      args: ["agent_scratch", now],
    })
    .catch((err) => {
      // Say so rather than swallowing: scratch rows accumulating forever is a
      // slow leak nobody would otherwise notice.
      // coercion-ok: failed GC degrades storage over time, never read correctness
      console.warn(
        "[resources] expired agent-scratch cleanup failed; will retry on a later read:",
        (err as Error)?.message ?? err,
      );
    });
}

const RESOURCES_CREATE_SQL = `
    CREATE TABLE IF NOT EXISTS resources (
      id TEXT PRIMARY KEY,
      path TEXT NOT NULL,
      owner TEXT NOT NULL,
      content TEXT NOT NULL DEFAULT '',
      mime_type TEXT NOT NULL DEFAULT 'text/markdown',
      size BIGINT NOT NULL DEFAULT 0,
      created_at BIGINT NOT NULL,
      updated_at BIGINT NOT NULL,
      -- guard:allow-identity-column - immutable resource creator snapshot
      created_by TEXT NOT NULL DEFAULT 'user',
      visibility TEXT NOT NULL DEFAULT 'workspace',
      thread_id TEXT,
      run_id TEXT,
      expires_at BIGINT,
      metadata TEXT,
      UNIQUE(path, owner)
    )
  `;

export const resourcesStore = defineStore({
  id: "resources",
  migrations: [
    {
      name: "baseline",
      run: async () => {
        await ensureTableExists("resources", RESOURCES_CREATE_SQL);
        const pgColumns: Array<[string, string]> = [
          ["created_by", "TEXT NOT NULL DEFAULT 'user'"],
          ["visibility", "TEXT NOT NULL DEFAULT 'workspace'"],
          ["thread_id", "TEXT"],
          ["run_id", "TEXT"],
          ["expires_at", "BIGINT"],
          ["metadata", "TEXT"],
        ];
        for (const [col, def] of pgColumns) {
          await ensureColumnExists(
            "resources",
            col,
            `ALTER TABLE resources ADD COLUMN IF NOT EXISTS ${col} ${def}`,
          );
        }
      },
    },
    {
      name: "widen-bigint",
      run: () =>
        widenIntColumnsToBigInt("resources", [
          "created_at",
          "updated_at",
          "expires_at",
        ]),
    },
    {
      name: "visibility-expires-index",
      run: async () => {
        await ensureIndexExists(
          "resources_visibility_expires_idx",
          `CREATE INDEX IF NOT EXISTS resources_visibility_expires_idx ON resources (visibility, expires_at)`,
        ).catch((err) => {
          // At release, fail so the ledger never records an index that was not built.
          if (isMigrationAuthorizedRuntime() || isRecordingStoreMigration()) {
            throw err;
          }
          // An index is an optimization, not a correctness requirement: a
          // concurrent creator or a permissions edge must not fail table init and
          // take the app down with it. The scan it avoids is slow, not wrong — but
          // say so, because "silently slow forever" is the outcome nobody notices.
          // coercion-ok: absence of an index degrades latency, never correctness
          console.warn(
            "[resources] could not ensure resources_visibility_expires_idx; scratch cleanup will full-scan:",
            (err as Error)?.message ?? err,
          );
        });
      },
    },
    {
      name: "path-pattern-index",
      run: async () => {
        // The (path, owner) unique index uses the default operator class, which a
        // prefix LIKE cannot use under a non-C collation; the trigger dispatcher
        // reads jobs/ by prefix every few seconds.
        //
        // NOT built CONCURRENTLY: this ensure path runs at release over the pooled
        // Neon endpoint, where a transaction-pooled connection returns from
        // `CREATE INDEX CONCURRENTLY` without creating anything (see the matching
        // note in chat-threads/store.ts). A plain build is the form that lands.
        await ensureIndexExists(
          "resources_path_pattern_idx",
          `CREATE INDEX IF NOT EXISTS resources_path_pattern_idx ON resources (path text_pattern_ops)`,
        ).catch((err) => {
          if (isMigrationAuthorizedRuntime() || isRecordingStoreMigration()) {
            throw err;
          }
          // coercion-ok: absence of an index degrades latency, never correctness
          console.warn(
            "[resources] could not ensure resources_path_pattern_idx; prefix reads such as the jobs/ fingerprint will full-scan:",
            (err as Error)?.message ?? err,
          );
        });
      },
    },
  ],
});

let _defaultResourcesSeed: Promise<void> | undefined;
let _sharedLearnSharedMigration: Promise<void> | undefined;

export async function ensureTable(): Promise<void> {
  await resourcesStore.ready();
  // Kept out of the store ledger: the seed's marker is versioned by
  // RESOURCE_SEED_VERSION so a bump re-seeds, which a one-time ledger entry
  // would never do.
  _defaultResourcesSeed ??= retainRequestDbPoolScope(
    seedDefaultResources(getDbExec()),
  ).catch((err) => {
    _defaultResourcesSeed = undefined;
    throw err;
  });
  await _defaultResourcesSeed;
  // Also kept out of the ledger: it has its own durable marker, and a failure
  // must leave resources usable and retry in a later process.
  _sharedLearnSharedMigration ??= retainRequestDbPoolScope(
    migrateSharedLearnSharedDefault(getDbExec()),
  );
  await _sharedLearnSharedMigration;
}

// Migrate both shipped paths without touching edited copies. The legacy
// path wins duplicate-name resolution in existing workspaces.
// This marker stays separate from the shared seed version so it cannot
// resurrect deleted defaults or rerun personal seeding.
async function migrateSharedLearnSharedDefault(client: DbExec): Promise<void> {
  try {
    if (!(await alreadySeeded(SHARED_LEARN_SHARED_APPROVAL_MIGRATION_KEY))) {
      let migrationComplete = true;
      for (const resourcePath of [
        "skills/learn-shared/SKILL.md",
        "skills/learn-shared.md",
      ]) {
        try {
          await migrateDefaultResourceContent({
            client,
            owner: SHARED_OWNER,
            resourcePath,
            previousContent: PREVIOUS_DEFAULT_SKILL_LEARN_SHARED_MD,
            content: DEFAULT_SKILL_LEARN_SHARED_MD,
          });
        } catch (err) {
          migrationComplete = false;
          console.warn(
            `[resources] could not migrate the shared learn-shared default at ${resourcePath}; it will retry on the next table ensure:`,
            (err as Error)?.message ?? err,
          );
        }
      }
      if (migrationComplete) {
        await markSeeded(SHARED_LEARN_SHARED_APPROVAL_MIGRATION_KEY, {
          global: true,
        });
      }
    }
  } catch (err) {
    console.warn(
      "[resources] could not check or mark the shared learn-shared migration; it will retry on the next table ensure:",
      (err as Error)?.message ?? err,
    );
  }
}

async function seedDefaultResources(client: DbExec): Promise<void> {
  // Seed default shared resources if they don't exist (INSERT OR IGNORE to avoid
  // race conditions).
  //
  // Guarded by a durable marker: this seed used to run once per PROCESS, which on
  // serverless is once per cold start, so this block was issuing ~10 writes and
  // 2 migration scans per container to insert rows that had existed since day
  // one (53,785 of them in one production sample). The marker makes it once per
  // database, matching what the comments here already assumed.
  //
  // Consequence worth knowing: a default resource the user DELETES is no longer
  // recreated on the next cold start. That silent resurrection was never
  // intended — see `RESOURCE_SEED_VERSION` to force a re-seed.
  if (await alreadySeeded(SHARED_SEED_KEY)) return;

  const now = Date.now();
  const seedSql = `INSERT INTO resources (id, path, owner, content, mime_type, size, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (path, owner) DO NOTHING`;

  const agentsSize = Buffer.byteLength(DEFAULT_AGENTS_SHARED_MD, "utf8");
  await client.execute({
    sql: seedSql,
    args: [
      crypto.randomUUID(),
      "AGENTS.md",
      SHARED_OWNER,
      DEFAULT_AGENTS_SHARED_MD,
      "text/markdown",
      agentsSize,
      now,
      now,
    ],
  });

  const learningsSeedContent =
    (await readProjectRootLearningsSeed()) ?? DEFAULT_LEARNINGS_SHARED_MD;
  assertResourcePayloadIsSqlSafe(learningsSeedContent, "text/markdown");
  const learningsSize = Buffer.byteLength(learningsSeedContent, "utf8");
  await client.execute({
    sql: seedSql,
    args: [
      crypto.randomUUID(),
      "LEARNINGS.md",
      SHARED_OWNER,
      learningsSeedContent,
      "text/markdown",
      learningsSize,
      now,
      now,
    ],
  });

  await migrateDefaultResourcePath({
    client,
    owner: SHARED_OWNER,
    fromPath: "skills/learn-shared.md",
    toPath: "skills/learn-shared/SKILL.md",
    defaultContent: DEFAULT_SKILL_LEARN_SHARED_MD,
  });

  const learnSharedSize = Buffer.byteLength(
    DEFAULT_SKILL_LEARN_SHARED_MD,
    "utf8",
  );
  await client.execute({
    sql: seedSql,
    args: [
      crypto.randomUUID(),
      "skills/learn-shared/SKILL.md",
      SHARED_OWNER,
      DEFAULT_SKILL_LEARN_SHARED_MD,
      "text/markdown",
      learnSharedSize,
      now,
      now,
    ],
  });

  const { getBuiltinAgentsForSeeding } =
    await import("../server/agent-discovery.js");
  const builtins = getBuiltinAgentsForSeeding();
  for (const agent of builtins) {
    const agentJson = JSON.stringify(
      {
        id: agent.id,
        name: agent.name,
        description: agent.description,
        url: agent.url, // always prod
        color: agent.color,
      },
      null,
      2,
    );
    assertResourcePayloadIsSqlSafe(agentJson, "application/json");
    const agentSize = Buffer.byteLength(agentJson, "utf8");
    await client.execute({
      sql: seedSql,
      args: [
        crypto.randomUUID(),
        `remote-agents/${agent.id}.json`,
        SHARED_OWNER,
        agentJson,
        "application/json",
        agentSize,
        now,
        now,
      ],
    });
  }

  try {
    const legacy = await client.execute({
      sql: `SELECT id, path FROM resources WHERE path LIKE ? AND path LIKE ?`,
      args: ["agents/%", "%.json"],
    });
    const rows = (legacy.rows ?? []) as Array<{ id: string; path: string }>;
    for (const row of rows) {
      const newPath = row.path.replace(/^agents\//, "remote-agents/");
      try {
        await client.execute({
          sql: `UPDATE resources SET path = ?, updated_at = ? WHERE id = ?`,
          args: [newPath, Date.now(), row.id],
        });
      } catch {
        // Skip if destination path already exists (unique constraint) —
        // we'll leave the old row in place; readers accept both paths and
        // canonical remote-agents/ entries win when both exist.
      }
    }
  } catch {
    // Migration best-effort
  }

  await markSeeded(SHARED_SEED_KEY, { global: true });
}

const RESOURCE_SEED_VERSION = 1;
const SHARED_LEARN_SHARED_APPROVAL_MIGRATION_KEY =
  "resources-migrated:shared:learn-shared-approval:v1";

const _personalSeeded = new Set<string>();

function personalSeedKey(owner: string): string {
  return `resources-seeded:personal:v${RESOURCE_SEED_VERSION}:${owner.toLowerCase()}`;
}

const SHARED_SEED_KEY = `resources-seeded:shared:v${RESOURCE_SEED_VERSION}`;

async function alreadySeeded(key: string): Promise<boolean> {
  try {
    const row = await getSetting(key);
    return row?.at !== undefined;
  } catch {
    // coercion-ok: "not seeded" is the SAFE answer, and it is not indistinguishable from success — it re-runs an idempotent ON CONFLICT DO NOTHING seed, exactly the pre-marker behaviour. Guessing "already seeded" would leave a fresh database permanently without its default AGENTS.md / LEARNINGS.md, which no retry recovers.
    return false;
  }
}

async function markSeeded(
  key: string,
  scope?: { owner?: string; global?: true },
): Promise<void> {
  try {
    await putSetting(key, { at: Date.now() }, scope);
  } catch {
    // coercion-ok: the marker is an optimization, not state anything reads for correctness. Failing to write it costs one repeat idempotent seed on the next cold start — the pre-marker behaviour — and the seed itself already succeeded, so there is no failure to report to the caller.
  }
}

export async function ensurePersonalDefaults(owner: string): Promise<void> {
  if (
    owner === SHARED_OWNER ||
    isWorkspaceResourceOwner(owner) ||
    _personalSeeded.has(owner)
  ) {
    return;
  }
  await ensureTable();

  const seedKey = personalSeedKey(owner);
  if (await alreadySeeded(seedKey)) {
    _personalSeeded.add(owner);
    return;
  }

  const client = getDbExec();
  const now = Date.now();
  const seedSql = `INSERT INTO resources (id, path, owner, content, mime_type, size, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (path, owner) DO NOTHING`;

  const agentsSize = Buffer.byteLength(DEFAULT_AGENTS_PERSONAL_MD, "utf8");
  await client.execute({
    sql: seedSql,
    args: [
      crypto.randomUUID(),
      "AGENTS.md",
      owner,
      DEFAULT_AGENTS_PERSONAL_MD,
      "text/markdown",
      agentsSize,
      now,
      now,
    ],
  });

  const learningsSize = Buffer.byteLength(
    DEFAULT_LEARNINGS_PERSONAL_MD,
    "utf8",
  );
  await client.execute({
    sql: seedSql,
    args: [
      crypto.randomUUID(),
      "LEARNINGS.md",
      owner,
      DEFAULT_LEARNINGS_PERSONAL_MD,
      "text/markdown",
      learningsSize,
      now,
      now,
    ],
  });

  const memoryIndexContent = "# Memory Index\n";
  const memoryIndexSize = Buffer.byteLength(memoryIndexContent, "utf8");
  await client.execute({
    sql: seedSql,
    args: [
      crypto.randomUUID(),
      "memory/MEMORY.md",
      owner,
      memoryIndexContent,
      "text/markdown",
      memoryIndexSize,
      now,
      now,
    ],
  });

  await migrateDefaultResourcePath({
    client,
    owner,
    fromPath: "skills/learn.md",
    toPath: "skills/learn/SKILL.md",
    defaultContent: DEFAULT_SKILL_LEARN_MD,
  });

  const learnSize = Buffer.byteLength(DEFAULT_SKILL_LEARN_MD, "utf8");
  await client.execute({
    sql: seedSql,
    args: [
      crypto.randomUUID(),
      "skills/learn/SKILL.md",
      owner,
      DEFAULT_SKILL_LEARN_MD,
      "text/markdown",
      learnSize,
      now,
      now,
    ],
  });

  _personalSeeded.add(owner);
  await markSeeded(seedKey, { owner });
}

function rowToResource(row: any): Resource {
  return {
    id: row.id as string,
    path: row.path as string,
    owner: row.owner as string,
    content: row.content as string,
    mimeType: row.mime_type as string,
    size: Number(row.size),
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
    createdBy: normalizeCreatedBy(row.created_by),
    visibility: normalizeVisibility(row.visibility),
    threadId: nullableString(row.thread_id),
    runId: nullableString(row.run_id),
    expiresAt: nullableNumber(row.expires_at),
    metadata: nullableString(row.metadata),
  };
}

function rowToMeta(row: any): ResourceMeta {
  return {
    id: row.id as string,
    path: row.path as string,
    owner: row.owner as string,
    mimeType: row.mime_type as string,
    size: Number(row.size),
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
    createdBy: normalizeCreatedBy(row.created_by),
    visibility: normalizeVisibility(row.visibility),
    threadId: nullableString(row.thread_id),
    runId: nullableString(row.run_id),
    expiresAt: nullableNumber(row.expires_at),
    metadata: nullableString(row.metadata),
  };
}

function resourceToMeta(resource: Resource): ResourceMeta {
  const { content: _content, ...meta } = resource;
  return meta;
}

export class McpResourceLookupError extends Error {
  constructor(
    readonly code:
      | "workspace_unavailable"
      | "skill_unavailable"
      | "shared_unavailable"
      | "resource_too_large"
      | "skill_denied",
    message: string,
  ) {
    super(message);
  }
}

/**
 * Read-only scoped lookup for a caller already verified by its MCP transport.
 * It intentionally does not initialize the store, seed defaults, or clean up.
 * Workspace inheritance needs a separate grant-aware reader and is refused.
 */
async function lookupScopedResourceForMcp(
  input: {
    scope: "personal" | "shared" | "workspace";
    path: string;
    signal?: AbortSignal | undefined;
  },
  allowSkill = false,
): Promise<Resource | null> {
  input.signal?.throwIfAborted();
  const context = getRequestContext();
  const email = context?.userEmail?.trim();
  if (!context || !email)
    throw new Error("An authenticated request context is required");
  if (input.scope === "workspace")
    throw new McpResourceLookupError(
      "workspace_unavailable",
      "Workspace resource lookup is unavailable",
    );
  const requestedScope: unknown = input.scope;
  if (requestedScope !== "personal" && requestedScope !== "shared")
    throw new Error("Invalid resource scope");
  const path: unknown = input.path;
  if (typeof path !== "string") throw new Error("Invalid resource path");
  const name = canonicalResourcePath(path);
  if (
    !name ||
    (allowSkill && path !== name) ||
    name.includes("\\") ||
    name.split("/").some((part) => !part || part === "." || part === "..") ||
    /[\x00-\x1f\x7f]/.test(name)
  ) {
    throw new Error("Invalid resource path");
  }
  if (!allowSkill && name.toLowerCase().split("/").includes("skills")) {
    throw new McpResourceLookupError(
      "skill_unavailable",
      "Skill lookup requires a Lab access check",
    );
  }
  const orgId =
    context.orgScope === "personal" ? null : (context.orgId ?? null);
  if (input.scope === "shared" && !orgId) {
    throw new McpResourceLookupError(
      "shared_unavailable",
      "Shared resource lookup requires an organization",
    );
  }
  const owner = input.scope === "personal" ? email : sharedResourceOwner(orgId);
  const owners = [owner];
  const { rows } = await getDbExec().execute(sql`SELECT
      ${RESOURCE_META_SELECT}, substr(content, 1, 65537) AS content,
      CASE WHEN content = substr(content, 1, 65537) THEN 1 ELSE 0 END AS content_complete
    FROM resources WHERE owner IN ${sql.in(owners)} AND ${allowSkill ? sql`path = ${sql.value(path)}` : resourcePathNamedSql(sql`path`, [name])}
    ${EXCLUDE_AGENT_SCRATCH}
  `);
  const spellingRank = (stored: string) =>
    stored === path ? 0 : stored === name ? 1 : 2;
  input.signal?.throwIfAborted();
  const candidates = rows
    .map((row) => ({
      resource: rowToResource(row),
      complete: row.content_complete,
    }))
    .filter(
      ({ resource }) =>
        owners.includes(resource.owner) &&
        (allowSkill
          ? resource.path === path
          : canonicalResourcePath(resource.path) === name) &&
        resource.visibility !== "agent_scratch" &&
        isLegacySharedResourceVisibleToOrganization(resource, orgId),
    )
    .sort(
      (a, b) => spellingRank(a.resource.path) - spellingRank(b.resource.path),
    );
  const selected = candidates.find(({ resource }) => resource.owner === owner);
  const resource = selected?.resource ?? null;
  if (
    resource &&
    ((selected?.complete !== 1 && selected?.complete !== "1") ||
      typeof resource.content !== "string" ||
      Buffer.byteLength(resource.content, "utf8") > 65_536)
  ) {
    throw new McpResourceLookupError(
      "resource_too_large",
      "Resource content is unavailable or exceeds the lookup limit",
    );
  }
  return resource;
}

export function readScopedResourceForMcp(input: {
  scope: "personal" | "shared" | "workspace";
  path: string;
  signal?: AbortSignal;
}): Promise<Resource | null> {
  return lookupScopedResourceForMcp(input);
}

export async function scopedResourceExistsForMcp(input: {
  scope: "personal" | "shared" | "workspace";
  path: string;
  signal?: AbortSignal;
}): Promise<boolean> {
  return (await lookupScopedResourceForMcp(input)) !== null;
}

type McpSkillIdentity = import("../mcp/build-server.js").MCPCallerIdentity;

function assertMcpSkillIdentity(
  identity: McpSkillIdentity | undefined,
): asserts identity is McpSkillIdentity & { userEmail: string } {
  const context = getRequestContext();
  if (
    !identity ||
    identity.identityAssurance !== "user" ||
    !identity.userEmail ||
    identity.userEmail !== context?.userEmail ||
    (identity.orgId === null
      ? context.orgScope !== "personal" || context.orgId != null
      : typeof identity.orgId !== "string" ||
        !identity.orgId.trim() ||
        context.orgScope === "personal" ||
        identity.orgId !== context.orgId)
  ) {
    throw new Error("Verified MCP user context required");
  }
}

/** Skill access is only for an already verified MCP caller; Lab policy is rechecked per read. */
export async function readScopedSkillForMcp(input: {
  identity: McpSkillIdentity | undefined;
  scope: "personal" | "shared";
  path: string;
  signal?: AbortSignal | undefined;
}): Promise<Resource> {
  input.signal?.throwIfAborted();
  assertMcpSkillIdentity(input.identity);
  const match = /^skills\/([a-zA-Z0-9_-]+)(?:\/(.+)|\.md)$/.exec(input.path);
  if (!match || !match[1]) throw new Error("Unsupported skill path");
  const manifestPath =
    input.path.endsWith(".md") && !match[2]
      ? input.path
      : `skills/${match[1]}/SKILL.md`;
  const manifest = await lookupScopedResourceForMcp(
    { scope: input.scope, path: manifestPath, signal: input.signal },
    true,
  );
  if (!manifest) throw new Error("Skill manifest unavailable");
  const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(
    manifest.content,
  );
  const frontmatterBody: string | undefined = frontmatter?.[1];
  if (frontmatterBody === undefined)
    throw new Error("Invalid skill frontmatter");
  const labLines = frontmatterBody
    .split("\n")
    .filter((line) => /requires-lab/i.test(line));
  if (
    labLines.length > 1 ||
    labLines.some(
      (line) => !/^requires-lab:\s*[a-zA-Z0-9_.-]+\s*\r?$/.test(line),
    )
  )
    throw new Error("Invalid skill frontmatter Lab requirement");
  const { parseSkillFrontmatter, isRuntimeVisibleScope } =
    await import("../server/agent-chat/skill-frontmatter.js");
  const meta = parseSkillFrontmatter(manifest.content);
  if (!meta.name?.trim() || !meta.description?.trim())
    throw new Error(
      "Invalid skill frontmatter: name and description are required",
    );
  if (meta.userInvocable === false || !isRuntimeVisibleScope(meta.scope))
    throw new McpResourceLookupError("skill_denied", "Skill not available");
  if (meta.requiresLab) {
    const { getMcpSkillLabEnabled } = await import("../labs/mcp-skill-lab.js");
    input.signal?.throwIfAborted();
    const enabled = await getMcpSkillLabEnabled(
      input.identity,
      meta.requiresLab,
    );
    input.signal?.throwIfAborted();
    if (!enabled)
      throw new McpResourceLookupError(
        "skill_denied",
        "Skill Lab access denied",
      );
  }
  if (input.path === manifestPath) return manifest;
  const resource = await lookupScopedResourceForMcp(
    { scope: input.scope, path: input.path, signal: input.signal },
    true,
  );
  if (!resource || resource.owner !== manifest.owner)
    throw new Error("Skill resource unavailable");
  const currentManifest = await lookupScopedResourceForMcp(
    { scope: input.scope, path: manifestPath, signal: input.signal },
    true,
  );
  if (
    !currentManifest ||
    currentManifest.id !== manifest.id ||
    currentManifest.owner !== manifest.owner ||
    currentManifest.content !== manifest.content
  )
    throw new Error("Skill manifest changed during read");
  if (meta.requiresLab) {
    const { getMcpSkillLabEnabled } = await import("../labs/mcp-skill-lab.js");
    input.signal?.throwIfAborted();
    const enabled = await getMcpSkillLabEnabled(
      input.identity,
      meta.requiresLab,
    );
    input.signal?.throwIfAborted();
    if (!enabled)
      throw new McpResourceLookupError(
        "skill_denied",
        "Skill Lab access denied",
      );
  }
  return resource;
}

/** Lists a bounded set of same-owner skills after the same read and Lab checks. */
export async function listScopedSkillsForMcp(input: {
  identity: McpSkillIdentity | undefined;
  scope: "personal" | "shared";
  signal?: AbortSignal;
}): Promise<Array<{ name: string; description: string; path: string }>> {
  input.signal?.throwIfAborted();
  assertMcpSkillIdentity(input.identity);
  const context = getRequestContext();
  if (!context) throw new Error("Verified MCP user context required");
  const orgId =
    context.orgScope === "personal" ? null : (context.orgId ?? null);
  if (input.scope === "shared" && !orgId)
    throw new McpResourceLookupError(
      "shared_unavailable",
      "Shared resource lookup requires an organization",
    );
  const requestedScope: unknown = input.scope;
  if (requestedScope !== "personal" && requestedScope !== "shared")
    throw new Error("Invalid resource scope");
  const owner =
    input.scope === "personal"
      ? input.identity.userEmail.trim()
      : sharedResourceOwner(orgId);
  const { rows } = await getDbExec().execute({
    sql: "SELECT owner, path FROM resources WHERE owner = ? AND ((path LIKE 'skills/%.md' AND path NOT LIKE 'skills/%/%') OR (path LIKE 'skills/%/SKILL.md' AND path NOT LIKE 'skills/%/%/%')) AND (visibility IS NULL OR visibility != 'agent_scratch') ORDER BY path LIMIT 25",
    args: [owner],
  });
  input.signal?.throwIfAborted();
  if (rows.length > 24)
    throw new McpResourceLookupError(
      "resource_too_large",
      "Skill discovery exceeds the lookup limit",
    );
  const { parseSkillFrontmatter } =
    await import("../server/agent-chat/skill-frontmatter.js");
  const results: Array<{ name: string; description: string; path: string }> =
    [];
  for (const row of rows) {
    input.signal?.throwIfAborted();
    if (
      row.owner !== owner ||
      typeof row.path !== "string" ||
      !/^skills\/(?:[a-zA-Z0-9_-]+\/SKILL\.md|[a-zA-Z0-9_-]+\.md)$/.test(
        row.path,
      )
    )
      continue;
    let resource: Resource;
    try {
      resource = await readScopedSkillForMcp({
        identity: input.identity,
        scope: input.scope,
        path: row.path,
        signal: input.signal,
      });
    } catch (error) {
      if (
        error instanceof McpResourceLookupError &&
        error.code === "skill_denied"
      )
        continue;
      throw error;
    }
    const meta = parseSkillFrontmatter(resource.content);
    if (!meta.name?.trim() || !meta.description?.trim()) continue;
    results.push({
      name: meta.name.slice(0, 160),
      description: meta.description.slice(0, 400),
      path: row.path,
    });
  }
  return results;
}

export async function resourceGet(
  id: string,
  options?: ResourceResolutionOptions,
): Promise<Resource | null> {
  const [resource] = await resourceGetMany([id], options);
  return resource ?? null;
}

/**
 * Reads several resources by id with one statement for the rows, applying
 * the same access and visibility rules as `resourceGet`. Results follow `ids`,
 * with `null` wherever `resourceGet` would return `null`; the first failed
 * read rejects the call.
 */
export async function resourceGetMany(
  ids: readonly string[],
  options?: ResourceResolutionOptions,
): Promise<Array<Resource | null>> {
  const settled = await resourceGetManySettled(ids, options);
  return settled.map((result) => {
    if (result.status === "rejected") throw result.reason;
    return result.value;
  });
}

/**
 * `resourceGetMany` with each id's outcome kept apart, so one unreadable
 * resource does not hide the others. A failed row read still rejects the call.
 */
export async function resourceGetManySettled(
  ids: readonly string[],
  options?: ResourceResolutionOptions,
): Promise<Array<PromiseSettledResult<Resource | null>>> {
  await ensureTable();
  const rowIds = [
    ...new Set(
      ids.filter(
        (id) => !isLocalWorkspaceResourceId(id) && !parseSharedMemoryId(id),
      ),
    ),
  ];
  const orgId = resourceOrganizationId(options?.orgId);
  const found = new Map<string, Resource>();
  if (rowIds.length > 0) {
    const client = getDbExec();
    scheduleExpiredAgentScratchCleanup(client);
    for (
      let start = 0;
      start < rowIds.length;
      start += RESOURCE_GET_MANY_BATCH
    ) {
      const batch = rowIds.slice(start, start + RESOURCE_GET_MANY_BATCH);
      // raw-sql-ok: the interpolation is only ? placeholders; every id is a bound arg.
      const { rows } = await client.execute({
        sql: `SELECT * FROM resources WHERE id IN (${batch.map(() => "?").join(", ")})`,
        args: batch,
      });
      for (const row of rows) {
        const resource = rowToResource(row);
        found.set(resource.id, resource);
      }
    }
  }
  const visible = new Map(
    (
      await filterLegacyDispatchWorkspaceRows(
        [...found.values()].filter(
          (resource) =>
            isOrganizationWorkspaceResourceVisibleToOrganization(
              resource.owner,
              orgId,
            ) && isLegacySharedResourceVisibleToOrganization(resource, orgId),
        ),
        orgId,
      )
    ).map((resource) => [resource.id, resource]),
  );
  return Promise.allSettled(
    ids.map(async (id): Promise<Resource | null> => {
      if (isLocalWorkspaceResourceId(id)) {
        return localWorkspaceResourceById(id);
      }
      const mirrored = parseSharedMemoryId(id);
      if (mirrored) {
        if (!isRequestingOwner(mirrored.owner, options)) return null;
        return resourceGetByPath(mirrored.owner, mirrored.path, options);
      }
      if (!found.has(id)) return grantedWorkspaceResourceById(id, options);
      const resource = visible.get(id);
      if (
        resource &&
        isPersonalMemoryResourcePath(resource.owner, resource.path)
      ) {
        return resourceGetByPath(resource.owner, resource.path, options);
      }
      return resource ?? null;
    }),
  );
}

async function selectResourceByPath(
  owner: string,
  path: string,
): Promise<Resource | undefined> {
  const { rows } = await getDbExec().execute({
    sql: `SELECT * FROM resources WHERE owner = ? AND path = ?`,
    args: [owner, path],
  });
  return rows[0] ? rowToResource(rows[0]) : undefined;
}

function isNewerSharedMemory(
  path: string,
  shared: { content: string; mtimeMs: number },
  dbResource: Resource | undefined,
): boolean {
  if (!dbResource) return true;
  const dbIsEmptyIndex =
    path === "memory/MEMORY.md" &&
    dbResource.content.trim() === "# Memory Index" &&
    shared.content.trim() !== "# Memory Index";
  return (
    shared.content !== dbResource.content &&
    (shared.mtimeMs > dbResource.updatedAt || dbIsEmptyIndex)
  );
}

async function adoptSharedMemory(
  owner: string,
  path: string,
  shared: { content: string; mtimeMs: number; size: number },
  dbResource: Resource | undefined,
): Promise<Resource | null> {
  const client = getDbExec();
  const adoptedAt = Math.max(
    Math.ceil(shared.mtimeMs),
    dbResource?.updatedAt ?? 0,
  );
  if (dbResource) {
    await client.execute({
      sql: `UPDATE resources SET content = ?, size = ?, updated_at = ? WHERE id = ? AND content = ? AND updated_at = ?`,
      args: [
        shared.content,
        shared.size,
        adoptedAt,
        dbResource.id,
        dbResource.content,
        dbResource.updatedAt,
      ],
    });
  } else {
    await client.execute({
      sql: `INSERT INTO resources (id, path, owner, content, mime_type, size, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (path, owner) DO NOTHING`,
      args: [
        crypto.randomUUID(),
        path,
        owner,
        shared.content,
        "text/markdown",
        shared.size,
        adoptedAt,
        adoptedAt,
      ],
    });
  }
  const { rows } = await client.execute({
    sql: `SELECT * FROM resources WHERE owner = ? AND path = ?`,
    args: [owner, path],
  });
  return rows[0] ? rowToResource(rows[0]) : null;
}

function handleMirrorFailure(error: unknown): void {
  console.error("[resources] Could not mirror personal memory:", error);
}

const memoryMirrorChains = new Map<string, Promise<unknown>>();
const heldMirrorKeys = new AsyncLocalStorage<ReadonlySet<string>>();

function underMemoryLock<T>(
  owner: string,
  path: string,
  work: () => Promise<T>,
): Promise<T> {
  return isPersonalMemoryResourcePath(owner, path)
    ? serializeMemoryMirror(owner, path, work)
    : work();
}

function serializeMemoryMirror<T>(
  owner: string,
  path: string,
  work: () => Promise<T>,
): Promise<T> {
  const key = `${owner}\0${path}`;
  const held = heldMirrorKeys.getStore();
  if (held?.has(key)) return work();
  const locked = () =>
    heldMirrorKeys.run(new Set(held).add(key), () =>
      withSharedMemoryLock(owner, path, work),
    );
  const run = (memoryMirrorChains.get(key) ?? Promise.resolve()).then(
    locked,
    locked,
  );
  const tail = run.catch(() => {});
  memoryMirrorChains.set(key, tail);
  void tail.then(() => {
    if (memoryMirrorChains.get(key) === tail) memoryMirrorChains.delete(key);
  });
  return run;
}

type MirrorTarget = {
  owner: string;
  path: string;
  content: string;
  updatedAt: number;
};

const MIRROR_REPAIR_ATTEMPTS = 3;

async function selectMirrorTarget(
  owner: string,
  path: string,
): Promise<MirrorTarget | null> {
  const { rows } = await getDbExec().execute({
    sql: `SELECT content, updated_at FROM resources WHERE owner = ? AND path = ?`,
    args: [owner, path],
  });
  const row = rows[0];
  return row
    ? {
        owner,
        path,
        content: String(row.content),
        updatedAt: Number(row.updated_at),
      }
    : null;
}

function sameMirrorTarget(a: MirrorTarget, b: MirrorTarget): boolean {
  return a.updatedAt === b.updatedAt && a.content === b.content;
}

type DeletedRow = { id: string; updatedAt: number };

async function publishDeleteTombstone(
  owner: string,
  path: string,
  revisionHint: number,
): Promise<{ marker: number; leftover?: MemoryMirrorStaleError }> {
  try {
    return {
      marker: await deleteSharedPersonalMemory(
        owner,
        path,
        revisionHint + 1,
        "pending",
      ),
    };
  } catch (error) {
    if (error instanceof MemoryMirrorStaleError) {
      return { marker: error.committed.updatedAt, leftover: error };
    }
    throw new MemoryTombstoneError(
      `Could not record the deletion of ${path}; it was not deleted`,
      { cause: error },
    );
  }
}

async function abandonDeleteTombstone(
  owner: string,
  path: string,
  marker: number,
): Promise<void> {
  let cleared: boolean;
  try {
    cleared = await clearSharedMemoryTombstone(owner, path, marker);
  } catch (clearError) {
    throw new MemoryDeleteStateUnknownError(
      `Could not delete ${path} or clear its deletion marker; whether it is hidden is unknown`,
      { cause: clearError },
    );
  }
  if (!cleared) return;
  try {
    const row = await selectMirrorTarget(owner, path);
    if (row) await mirrorMemoryUnlocked(row);
  } catch (repairError) {
    throw new MemoryDeleteStateUnknownError(
      `Could not delete ${path} and its shared copy could not be restored; it is still stored but other apps may not see it`,
      { cause: repairError },
    );
  }
}

function deleteMirroredMemory(
  owner: string,
  path: string,
  revisionHint: number,
  deleteRow: () => Promise<DeletedRow | null>,
  precheck?: () => Promise<boolean>,
): Promise<{
  deleted: DeletedRow | null;
  leftover?: MemoryMirrorStaleError | undefined;
}> {
  return serializeMemoryMirror(owner, path, async () => {
    if (precheck && !(await precheck())) return { deleted: null };
    const { marker, leftover: published } = await publishDeleteTombstone(
      owner,
      path,
      revisionHint,
    );
    let leftover = published;
    let deleted: DeletedRow | null;
    try {
      deleted = await deleteRow();
    } catch (error) {
      let row: MirrorTarget | null;
      try {
        row = await selectMirrorTarget(owner, path);
      } catch (readError) {
        throw new MemoryDeleteStateUnknownError(
          `Could not confirm whether ${path} was deleted`,
          { cause: new AggregateError([error, readError]) },
        );
      }
      if (row) {
        await abandonDeleteTombstone(owner, path, marker);
        throw new MemoryDeleteFailedError(
          `Could not delete ${path}; it is still stored`,
          { cause: error },
        );
      }
      deleted = {
        id: `shared-memory:${owner}:${path}`,
        updatedAt: revisionHint,
      };
    }
    if (!deleted && (await selectMirrorTarget(owner, path))) {
      await abandonDeleteTombstone(owner, path, marker);
      return { deleted: null };
    }
    try {
      if (deleted) {
        await deleteSharedPersonalMemory(owner, path, deleted.updatedAt + 1);
      }
      const row = await selectMirrorTarget(owner, path);
      if (row) await mirrorMemoryUnlocked(row);
    } catch (error) {
      leftover ??=
        error instanceof MemoryMirrorStaleError
          ? error
          : new MemoryMirrorStaleError(
              `${path} was deleted but its shared copy could not be brought up to date`,
              {
                path,
                content: "",
                updatedAt: (deleted?.updatedAt ?? revisionHint) + 1,
              },
              { cause: error },
            );
    }
    return { deleted, leftover };
  });
}

function deletedRowFrom(
  rows: Array<Record<string, unknown> | undefined>,
): DeletedRow | null {
  const row = rows[0];
  return row ? { id: String(row.id), updatedAt: Number(row.updated_at) } : null;
}

function mirrorMemoryIfCurrent(
  resource: MirrorTarget,
  base?: { content: string; updatedAt: number },
): Promise<void> {
  return serializeMemoryMirror(resource.owner, resource.path, async () => {
    if (base) await assertNoNewerSharedEdit(resource, base);
    await mirrorMemoryUnlocked(resource);
  });
}

async function assertNoNewerSharedEdit(
  resource: MirrorTarget,
  base: { content: string; updatedAt: number },
): Promise<void> {
  const current = await selectMirrorTarget(resource.owner, resource.path);
  if (!current || !sameMirrorTarget(current, resource)) return;
  const file = await readMirroredMemory(resource.owner, resource.path);
  if (
    file.state !== "present" ||
    file.content === base.content ||
    file.content === resource.content ||
    file.mtimeMs <= base.updatedAt
  ) {
    return;
  }
  const { rows } = await getDbExec().execute({
    sql: `SELECT * FROM resources WHERE owner = ? AND path = ?`,
    args: [resource.owner, resource.path],
  });
  const adopted = rows[0]
    ? await adoptSharedMemory(
        resource.owner,
        resource.path,
        file,
        rowToResource(rows[0]),
      )
    : null;
  throw new MemoryWriteConflictError(
    `${resource.path} was edited in the shared memory directory after this write's base revision; its content was kept and this write was not applied`,
    adopted ? { content: adopted.content, updatedAt: adopted.updatedAt } : null,
  );
}

async function mirrorMemoryUnlocked(resource: MirrorTarget): Promise<void> {
  for (let attempt = 0; attempt < MIRROR_REPAIR_ATTEMPTS; attempt++) {
    const row = await selectMirrorTarget(resource.owner, resource.path);
    if (!row) {
      if (attempt === 0) return;
      await deleteSharedPersonalMemory(resource.owner, resource.path);
      if (!(await selectMirrorTarget(resource.owner, resource.path))) return;
      continue;
    }
    if (attempt === 0 && !sameMirrorTarget(row, resource)) return;
    await writeSharedPersonalMemory(
      resource.owner,
      resource.path,
      row.content,
      row.updatedAt,
    );
    const after = await selectMirrorTarget(resource.owner, resource.path);
    if (after && sameMirrorTarget(after, row)) return;
  }
  throw new MemoryMirrorRepairError(
    `${resource.path} kept changing while it was mirrored to the shared memory directory; the shared copy may be out of date`,
  );
}

const ROWLESS_MEMORY_BASE = { content: "", updatedAt: 0 };

type MirrorOutcome =
  | { status: "ok" }
  | { status: "conflict"; error: MemoryWriteConflictError }
  | { status: "stale"; error: unknown };

async function mirrorWriteOutcome(
  resource: MirrorTarget,
  base: { content: string; updatedAt: number },
): Promise<MirrorOutcome> {
  try {
    await mirrorMemoryIfCurrent(resource, base);
    return { status: "ok" };
  } catch (error) {
    if (error instanceof MemoryWriteConflictError) {
      return { status: "conflict", error };
    }
    handleMirrorFailure(error);
    return { status: "stale", error };
  }
}

async function mirrorPutOrThrow(
  resource: Resource,
  base: { content: string; updatedAt: number },
  requestSource: ResourceWriteOptions["requestSource"],
): Promise<void> {
  const outcome = await mirrorWriteOutcome(resource, base);
  if (outcome.status === "ok") return;
  emitResourceChange(resource.id, resource.path, resource.owner, requestSource);
  if (outcome.status === "conflict") throw outcome.error;
  throw new MemoryMirrorStaleError(
    `${resource.path} was saved but could not be mirrored to the shared memory directory; other apps may read an older copy`,
    {
      path: resource.path,
      content: resource.content,
      updatedAt: resource.updatedAt,
    },
    { cause: outcome.error },
  );
}

async function recoverAbortedMemoryDelete(
  owner: string,
  path: string,
): Promise<void> {
  if (!isPersonalMemoryResourcePath(owner, path)) return;
  const marker = await readAbandonedMemoryDelete(owner, path);
  if (marker === null) return;
  await serializeMemoryMirror(owner, path, async () => {
    if (await selectMirrorTarget(owner, path)) {
      await abandonDeleteTombstone(owner, path, marker);
    }
  });
}

async function withoutTombstonedMemories(
  owner: string,
  workspace: boolean,
  metas: ResourceMeta[],
): Promise<ResourceMeta[]> {
  if (workspace) return metas;
  await Promise.all(
    metas.map((meta) => recoverAbortedMemoryDelete(owner, meta.path)),
  );
  const floors = await Promise.all(
    metas.map((meta) =>
      isPersonalMemoryResourcePath(owner, meta.path)
        ? readMemoryTombstoneFloor(owner, meta.path)
        : null,
    ),
  );
  return metas.filter((meta, index) => {
    const floor = floors[index] ?? null;
    return floor === null || meta.updatedAt > floor;
  });
}

async function postTombstoneFloor(
  owner: string,
  path: string,
): Promise<number> {
  if (!isPersonalMemoryResourcePath(owner, path)) return 0;
  const floor = await readMemoryTombstoneFloor(owner, path);
  return floor === null ? 0 : floor + 1;
}

const SHARED_MEMORY_ID_PREFIX = "shared-memory:";

function parseSharedMemoryId(
  id: string,
): { owner: string; path: string } | null {
  if (!id.startsWith(SHARED_MEMORY_ID_PREFIX)) return null;
  const rest = id.slice(SHARED_MEMORY_ID_PREFIX.length);
  const split = rest.indexOf(":memory/");
  if (split < 0) return null;
  return { owner: rest.slice(0, split), path: rest.slice(split + 1) };
}

function isRequestingOwner(
  owner: string,
  options?: ResourceResolutionOptions,
): boolean {
  const email = options?.userEmail ?? getRequestUserEmail() ?? null;
  return email !== null && email.toLowerCase() === owner.toLowerCase();
}

export async function resourceGetByPath(
  owner: string,
  path: string,
  options?: ResourceResolutionOptions,
): Promise<Resource | null> {
  await ensureTable();
  const orgId = resourceOrganizationId(options?.orgId);
  if (!isOrganizationWorkspaceResourceVisibleToOrganization(owner, orgId)) {
    return null;
  }
  const workspace = isWorkspaceResourceOwner(owner);
  const owners = workspace
    ? workspaceReadOwners(owner, options?.orgId)
    : [owner];
  if (isBareWorkspaceResourceOwner(owners[0])) {
    const local = await localWorkspaceResourceByPath(path);
    if (local) return local;
  }
  const client = getDbExec();
  scheduleExpiredAgentScratchCleanup(client);
  let rows = snapshotPathRows(owners, path);
  if (!rows) {
    // raw-sql-ok: the interpolation is only ? placeholders; every owner is a bound arg.
    const result = await client.execute({
      sql: `SELECT * FROM resources WHERE owner IN (${owners.map(() => "?").join(", ")}) AND path = ?`,
      args: [...owners, path],
    });
    rows = result.rows;
  }
  const ownerRank = new Map(
    owners.map((candidate, index) => [candidate, index]),
  );
  const resources = await filterLegacyDispatchWorkspaceRows(
    rows
      .map(rowToResource)
      .filter((candidate) =>
        isLegacySharedResourceVisibleToOrganization(candidate, orgId),
      )
      .sort(
        (a, b) =>
          (ownerRank.get(a.owner) ?? owners.length) -
          (ownerRank.get(b.owner) ?? owners.length),
      ),
    orgId,
  );
  if (!workspace || isBareWorkspaceResourceOwner(owners[0])) {
    if (!workspace && isPersonalMemoryResourcePath(owner, path)) {
      await recoverAbortedMemoryDelete(owner, path);
      const mirrored = await readMirroredMemory(owner, path);
      const dbResource = resources.at(0);
      if (
        mirrored.state === "deleted" &&
        dbResource &&
        dbResource.updatedAt <= mirrored.deletedAt
      ) {
        return null;
      }
      const shared = mirrored.state === "present" ? mirrored : null;
      if (shared && isNewerSharedMemory(path, shared, dbResource)) {
        return serializeMemoryMirror(owner, path, async () => {
          const current = await selectResourceByPath(owner, path);
          const fresh = await readMirroredMemory(owner, path);
          if (fresh.state === "present") {
            return isNewerSharedMemory(path, fresh, current)
              ? adoptSharedMemory(owner, path, fresh, current)
              : (current ?? null);
          }
          const hidden =
            fresh.state === "deleted" &&
            (!current || current.updatedAt <= fresh.deletedAt);
          return hidden ? null : (current ?? null);
        });
      }
    }
    if (resources[0]) return resources[0];
  } else {
    const organizationResource = resources.find(
      (resource) => resource.owner === owners[0],
    );
    if (organizationResource) return organizationResource;
    const local = await localWorkspaceResourceByPath(path);
    if (local) return local;
    if (resources[0]) return resources[0];
  }
  return workspace ? grantedWorkspaceResourceByPath(path, options) : null;
}

export async function ensureResourceStoreReady(): Promise<void> {
  await ensureTable();
}

/**
 * Write through an existing SQL transaction. The caller must initialize the
 * resource store before opening the transaction and invoke notifyAfterCommit
 * only after that transaction commits.
 */
export function prepareResourceCreate(
  input: PrepareResourceCreateInput,
): PreparedResourceMutation<Resource> {
  const now = input.now ?? Date.now();
  const mimeType = input.mimeType || "text/markdown";
  const size = Buffer.byteLength(input.content, "utf8");
  const createdBy = normalizeCreatedBy(input.options?.createdBy);
  const visibility = normalizeVisibility(input.options?.visibility);
  const threadId = input.options?.threadId ?? null;
  const runId = input.options?.runId ?? null;
  let expiresAt = input.options?.expiresAt ?? null;
  if (visibility === "agent_scratch" && expiresAt === null) {
    expiresAt = now + AGENT_SCRATCH_TTL_MS;
  }
  const metadata = serializeMetadata(input.options?.metadata) ?? null;
  const resource: Resource = {
    id: input.id,
    path: input.path,
    owner: input.owner,
    content: input.content,
    mimeType,
    size,
    createdAt: now,
    updatedAt: now,
    createdBy,
    visibility,
    threadId,
    runId,
    expiresAt,
    metadata,
  };
  return {
    value: resource,
    statements: [
      {
        sql: `INSERT INTO resources (id, path, owner, content, mime_type, size, created_at, updated_at, created_by, visibility, thread_id, run_id, expires_at, metadata) SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM resources WHERE owner = ? AND path = ?)`,
        args: [
          input.id,
          input.path,
          input.owner,
          input.content,
          mimeType,
          size,
          now,
          now,
          createdBy,
          visibility,
          threadId,
          runId,
          expiresAt,
          metadata,
          input.owner,
          input.path,
        ],
      },
    ],
    notifyAfterCommit: async () => {
      if (isPersonalMemoryResourcePath(input.owner, input.path)) {
        await mirrorPutOrThrow(
          resource,
          ROWLESS_MEMORY_BASE,
          input.options?.requestSource,
        );
      }
      emitResourceChange(
        input.id,
        input.path,
        input.owner,
        input.options?.requestSource,
      );
    },
  };
}

export function prepareResourceBatchAssertion(condition: {
  sql: string;
  args: readonly unknown[];
}): {
  statements: DbExecStatement[];
  cleanupStatement: DbExecStatement;
} {
  const guard = prepareResourceCreate({
    id: crypto.randomUUID(),
    owner: "__automation_atomic_guard__",
    path: `guards/${crypto.randomUUID()}`,
    content: "",
  });
  const resource = guard.value;
  return {
    statements: [
      ...guard.statements,
      {
        sql: `INSERT INTO resources (id, path, owner, content, mime_type, size, created_at, updated_at, created_by, visibility, thread_id, run_id, expires_at, metadata) SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ? WHERE NOT (${condition.sql})`,
        args: [
          resource.id,
          resource.path,
          resource.owner,
          resource.content,
          resource.mimeType,
          resource.size,
          resource.createdAt,
          resource.updatedAt,
          resource.createdBy,
          resource.visibility,
          resource.threadId,
          resource.runId,
          resource.expiresAt,
          resource.metadata,
          ...condition.args,
        ],
      },
    ],
    cleanupStatement: {
      sql: "DELETE FROM resources WHERE id = ?",
      args: [resource.id],
    },
  };
}

export function prepareResourceUpdate(input: {
  current: Resource;
  content: string;
  mimeType?: string;
  now?: number;
}): PreparedResourceMutation<Resource> {
  const now = Math.max(input.now ?? Date.now(), input.current.updatedAt + 1);
  const mimeType = input.mimeType || input.current.mimeType;
  const size = Buffer.byteLength(input.content, "utf8");
  const resource: Resource = {
    ...input.current,
    content: input.content,
    mimeType,
    size,
    updatedAt: now,
  };
  return {
    value: resource,
    statements: [
      {
        sql: `UPDATE resources SET content = ?, mime_type = ?, size = ?, updated_at = ? WHERE owner = ? AND path = ? AND id = ? AND updated_at = ? AND content = ?`,
        args: [
          input.content,
          mimeType,
          size,
          now,
          input.current.owner,
          input.current.path,
          input.current.id,
          input.current.updatedAt,
          input.current.content,
        ],
      },
    ],
    notifyAfterCommit: () =>
      emitResourceChange(
        input.current.id,
        input.current.path,
        input.current.owner,
      ),
  };
}

export function prepareResourceDelete(
  resource: Resource,
): PreparedResourceMutation<boolean> {
  return {
    value: true,
    statements: [
      {
        sql: `DELETE FROM resources WHERE id = ? AND owner = ? AND path = ? AND updated_at = ? AND content = ?`,
        args: [
          resource.id,
          resource.owner,
          resource.path,
          resource.updatedAt,
          resource.content,
        ],
      },
    ],
    notifyAfterCommit: () =>
      emitResourceDelete(resource.id, resource.path, resource.owner),
  };
}

export async function resourcePutWithDb(
  client: DbExec,
  owner: string,
  path: string,
  content: string,
  mimeType?: string,
  options?: ResourceWriteOptions,
): Promise<TransactionScopedResourceWrite<Resource>> {
  assertResourcePayloadIsSqlSafe(content, mimeType, options?.metadata);
  const tombstoneFloor = await postTombstoneFloor(owner, path);
  const size = Buffer.byteLength(content, "utf8");
  const mime = mimeType || "text/markdown";
  const isJobFile = path.startsWith("jobs/");
  // raw-sql-ok: the interpolated fragment is a fixed column name chosen by path kind; every value is a bound ? arg.
  const { rows: existing } = await client.execute({
    sql: `SELECT id, created_at, created_by, visibility, thread_id, run_id, expires_at, metadata, updated_at${isJobFile || isPersonalMemoryResourcePath(owner, path) ? ", content" : ""} FROM resources WHERE owner = ? AND path = ?`,
    args: [owner, path],
  });
  const existingRow = existing[0] as
    | {
        id: string;
        created_at: number;
        created_by?: string | null;
        visibility?: string | null;
        thread_id?: string | null;
        run_id?: string | null;
        expires_at?: number | null;
        metadata?: string | null;
        updated_at?: number | null;
        content?: string | null;
      }
    | undefined;

  const now = Math.max(
    Date.now(),
    tombstoneFloor,
    isPersonalMemoryResourcePath(owner, path) && existingRow
      ? Number(existingRow.updated_at) + 1
      : 0,
  );
  const id = existingRow?.id ?? crypto.randomUUID();
  const createdAt = existingRow ? Number(existingRow.created_at) : now;
  const createdBy = normalizeCreatedBy(
    hasOption(options, "createdBy")
      ? options?.createdBy
      : existingRow?.created_by,
  );
  const visibility = normalizeVisibility(
    hasOption(options, "visibility")
      ? options?.visibility
      : existingRow?.visibility,
  );
  const threadId = hasOption(options, "threadId")
    ? (options?.threadId ?? null)
    : nullableString(existingRow?.thread_id);
  const runId = hasOption(options, "runId")
    ? (options?.runId ?? null)
    : nullableString(existingRow?.run_id);
  let expiresAt = hasOption(options, "expiresAt")
    ? (options?.expiresAt ?? null)
    : nullableNumber(existingRow?.expires_at);
  if (visibility === "agent_scratch" && expiresAt === null) {
    expiresAt = now + AGENT_SCRATCH_TTL_MS;
  }
  if (visibility === "workspace" && !hasOption(options, "expiresAt")) {
    expiresAt = null;
  }
  const serializedMetadata = serializeMetadata(options?.metadata);
  const metadata =
    serializedMetadata !== undefined
      ? serializedMetadata
      : nullableString(existingRow?.metadata);

  await client.execute({
    sql: `INSERT INTO resources (id, path, owner, content, mime_type, size, created_at, updated_at, created_by, visibility, thread_id, run_id, expires_at, metadata) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (path, owner) DO UPDATE SET id=EXCLUDED.id, content=EXCLUDED.content, mime_type=EXCLUDED.mime_type, size=EXCLUDED.size, updated_at=EXCLUDED.updated_at, created_by=EXCLUDED.created_by, visibility=EXCLUDED.visibility, thread_id=EXCLUDED.thread_id, run_id=EXCLUDED.run_id, expires_at=EXCLUDED.expires_at, metadata=EXCLUDED.metadata`,
    args: [
      id,
      path,
      owner,
      content,
      mime,
      size,
      createdAt,
      now,
      createdBy,
      visibility,
      threadId,
      runId,
      expiresAt,
      metadata,
    ],
  });

  const resource: Resource = {
    id,
    path,
    owner,
    content,
    mimeType: mime,
    size,
    createdAt,
    updatedAt: now,
    createdBy,
    visibility,
    threadId,
    runId,
    expiresAt,
    metadata,
  };
  return {
    value: resource,
    notifyAfterCommit: async () => {
      if (isPersonalMemoryResourcePath(owner, path)) {
        await mirrorPutOrThrow(
          resource,
          typeof existingRow?.content === "string"
            ? {
                content: existingRow.content,
                updatedAt: Number(existingRow.updated_at),
              }
            : ROWLESS_MEMORY_BASE,
          options?.requestSource,
        );
      }
      if (typeof existingRow?.content === "string") {
        await noteJobFrontmatterWrite({
          owner,
          orgId: organizationIdFromResourceOwner(owner),
          path,
          before: existingRow.content,
          after: content,
          writer: "resourcePut",
        });
      }
      emitResourceChange(id, path, owner, options?.requestSource);
    },
  };
}

export async function resourcePut(
  owner: string,
  path: string,
  content: string,
  mimeType?: string,
  options?: ResourceWriteOptions,
): Promise<Resource> {
  await ensureTable();
  if (
    owner === WORKSPACE_OWNER &&
    (await shouldHandleWorkspaceResourceAsLocal(path))
  ) {
    const written = await writeLocalWorkspaceResource({ path, content });
    const resource = localWorkspaceResourceToResource({
      ...written,
      content,
    });
    emitResourceChange(
      resource.id,
      resource.path,
      resource.owner,
      options?.requestSource,
    );
    return resource;
  }
  if (owner === WORKSPACE_OWNER) {
    await assertWritableWorkspaceResourcePath(path);
  }
  return underMemoryLock(owner, path, async () => {
    const write = await resourcePutWithDb(
      getDbExec(),
      owner,
      path,
      content,
      mimeType,
      options,
    );
    await write.notifyAfterCommit();
    return write.value;
  });
}

export async function resourcePutIfAbsent(
  owner: string,
  path: string,
  content: string,
  mimeType?: string,
  options?: ResourceWriteOptions,
): Promise<Resource | null> {
  return underMemoryLock(owner, path, () =>
    resourcePutIfAbsentInternal(owner, path, content, mimeType, options, true),
  );
}

async function resourcePutIfAbsentInternal(
  owner: string,
  path: string,
  content: string,
  mimeType: string | undefined,
  options: ResourceWriteOptions | undefined,
  emitChange: boolean,
  clientOverride?: DbExec,
): Promise<Resource | null> {
  assertResourcePayloadIsSqlSafe(content, mimeType, options?.metadata);
  await ensureTable();
  if (
    isBareWorkspaceResourceOwner(owner) &&
    (await shouldHandleWorkspaceResourceAsLocal(path))
  ) {
    return null;
  }
  if (isBareWorkspaceResourceOwner(owner)) {
    await assertWritableWorkspaceResourcePath(path);
  }

  const client = clientOverride ?? getDbExec();
  const now = Math.max(Date.now(), await postTombstoneFloor(owner, path));
  const size = Buffer.byteLength(content, "utf8");
  const mime = mimeType || "text/markdown";
  const id = crypto.randomUUID();
  const createdBy = normalizeCreatedBy(options?.createdBy);
  const visibility = normalizeVisibility(options?.visibility);
  const threadId = hasOption(options, "threadId")
    ? (options?.threadId ?? null)
    : null;
  const runId = hasOption(options, "runId") ? (options?.runId ?? null) : null;
  let expiresAt = hasOption(options, "expiresAt")
    ? (options?.expiresAt ?? null)
    : null;
  if (visibility === "agent_scratch" && expiresAt === null) {
    expiresAt = now + AGENT_SCRATCH_TTL_MS;
  }
  if (visibility === "workspace" && !hasOption(options, "expiresAt")) {
    expiresAt = null;
  }
  const metadata = serializeMetadata(options?.metadata) ?? null;
  const values = [
    id,
    path,
    owner,
    content,
    mime,
    size,
    now,
    now,
    createdBy,
    visibility,
    threadId,
    runId,
    expiresAt,
    metadata,
  ].map((value) => sql`${sql.value(value)}`);
  const result = await client.execute(
    sql`INSERT INTO resources (id, path, owner, content, mime_type, size, created_at, updated_at, created_by, visibility, thread_id, run_id, expires_at, metadata) SELECT ${sql.join(values, sql`, `)} WHERE NOT EXISTS (SELECT 1 FROM resources WHERE owner = ${sql.value(owner)} AND ${resourcePathNamedSql(sql`path`, [path])}) ON CONFLICT (path, owner) DO NOTHING`,
  );
  if (result.rowsAffected !== 1) return null;

  const inserted: Resource = {
    id,
    path,
    owner,
    content,
    mimeType: mime,
    size,
    createdAt: now,
    updatedAt: now,
    createdBy,
    visibility,
    threadId,
    runId,
    expiresAt,
    metadata,
  };
  if (emitChange && isPersonalMemoryResourcePath(owner, path)) {
    await mirrorPutOrThrow(
      inserted,
      ROWLESS_MEMORY_BASE,
      options?.requestSource,
    );
  }
  if (emitChange) emitResourceChange(id, path, owner, options?.requestSource);
  return inserted;
}

export async function resourcePutIfCurrent(
  input: ResourceConditionalWrite,
): Promise<Resource | null> {
  return underMemoryLock(input.owner, input.path, async () => {
    const resource = await writeResourceIfCurrent(input, getDbExec());
    if (resource) await notifyResourceIfCurrent(input, resource);
    return resource;
  });
}

/** The caller must emit the returned notification only after its transaction commits. */
export async function resourcePutIfCurrentInTransaction(
  input: ResourceConditionalWrite,
  tx: DbExec,
): Promise<{ resource: Resource; notify: () => Promise<void> } | null> {
  const resource = await writeResourceIfCurrent(input, tx);
  return resource
    ? {
        resource,
        notify: () => notifyResourceIfCurrent(input, resource),
      }
    : null;
}

async function notifyResourceIfCurrent(
  input: ResourceConditionalWrite,
  resource: Resource,
): Promise<void> {
  if (isPersonalMemoryResourcePath(resource.owner, resource.path)) {
    await mirrorPutOrThrow(
      resource,
      { content: input.expectedContent, updatedAt: input.expectedUpdatedAt },
      undefined,
    );
  }
  await noteJobFrontmatterWrite({
    owner: resource.owner,
    orgId: organizationIdFromResourceOwner(resource.owner),
    path: resource.path,
    before: input.expectedContent,
    after: resource.content,
    writer: "resourcePutIfCurrent",
  });
  emitResourceChange(resource.id, resource.path, resource.owner);
}

async function writeResourceIfCurrent(
  input: ResourceConditionalWrite,
  client: DbExec,
): Promise<Resource | null> {
  assertResourcePayloadIsSqlSafe(input.content, input.mimeType);
  await ensureTable();
  if (
    isBareWorkspaceResourceOwner(input.owner) &&
    (await shouldHandleWorkspaceResourceAsLocal(input.path))
  ) {
    return null;
  }
  if (isBareWorkspaceResourceOwner(input.owner)) {
    await assertWritableWorkspaceResourcePath(input.path);
  }

  const now = Math.max(
    Date.now(),
    input.expectedUpdatedAt + 1,
    await postTombstoneFloor(input.owner, input.path),
  );
  const size = Buffer.byteLength(input.content, "utf8");
  const mime = input.mimeType || "text/markdown";
  const metadata = serializeMetadata(input.metadata);
  const result = await client.execute({
    sql: `UPDATE resources SET content = ?, mime_type = ?, size = ?, updated_at = ?${metadata !== undefined ? ", metadata = ?" : ""} WHERE owner = ? AND path = ? AND id = ? AND updated_at = ? AND content = ?`,
    args: [
      input.content,
      mime,
      size,
      now,
      ...(metadata !== undefined ? [metadata] : []),
      input.owner,
      input.path,
      input.expectedId,
      input.expectedUpdatedAt,
      input.expectedContent,
    ],
  });
  const rowsAffected = (result as unknown as { rowsAffected?: number })
    .rowsAffected;
  if (typeof rowsAffected !== "number" || rowsAffected !== 1) return null;

  const { rows } = await client.execute({
    sql: `SELECT * FROM resources WHERE owner = ? AND path = ? AND id = ?`,
    args: [input.owner, input.path, input.expectedId],
  });
  if (rows.length === 0) return null;
  const resource = rowToResource(rows[0]);
  return resource;
}

/**
 * Delete through an existing SQL transaction. The caller must await
 * notifyAfterCommit only after that transaction commits.
 */
export async function resourceDeleteWithDb(
  client: DbExec,
  id: string,
  options?: { autocommit?: boolean },
): Promise<TransactionScopedResourceWrite<boolean>> {
  if (isLocalWorkspaceResourceId(id)) {
    throw new Error(
      "Transaction-scoped deletes do not support workspace files.",
    );
  }
  const { rows } = await client.execute({
    sql: `SELECT path, owner, updated_at, content FROM resources WHERE id = ?`,
    args: [id],
  });
  if (rows.length === 0) {
    return { value: false, notifyAfterCommit: () => {} };
  }

  const path = String(rows[0].path);
  const owner = String(rows[0].owner);
  if (isPersonalMemoryResourcePath(owner, path)) {
    const deleteById = async () =>
      deletedRowFrom(
        (
          await client.execute({
            sql: `DELETE FROM resources WHERE id = ? RETURNING id, updated_at`,
            args: [id],
          })
        ).rows,
      );
    if (options?.autocommit) {
      const { deleted, leftover } = await deleteMirroredMemory(
        owner,
        path,
        Number(rows[0].updated_at),
        deleteById,
      );
      return {
        value: deleted !== null,
        notifyAfterCommit: () => {
          if (deleted) emitResourceDelete(id, path, owner);
          if (leftover) throw leftover;
        },
      };
    }
    let marker = 0;
    let leftover: MemoryMirrorStaleError | undefined;
    const deleted = await serializeMemoryMirror(owner, path, async () => {
      ({ marker, leftover } = await publishDeleteTombstone(
        owner,
        path,
        Number(rows[0].updated_at),
      ));
      let removed: DeletedRow | null;
      try {
        removed = await deleteById();
      } catch (error) {
        await abandonDeleteTombstone(owner, path, marker);
        throw new MemoryDeleteFailedError(
          `Could not delete ${path}; it is still stored`,
          { cause: error },
        );
      }
      if (removed) {
        try {
          marker = await deleteSharedPersonalMemory(
            owner,
            path,
            removed.updatedAt + 1,
            "pending",
          );
        } catch (error) {
          try {
            const written = await readMemoryTombstone(owner, path);
            if (
              written !== null &&
              !(await clearSharedMemoryTombstone(owner, path, written))
            ) {
              throw new Error("the deletion marker changed while clearing it");
            }
            await writeSharedPersonalMemory(
              owner,
              path,
              String(rows[0].content),
              Number(rows[0].updated_at),
            );
          } catch (cleanupError) {
            throw new MemoryDeleteStateUnknownError(
              `Could not delete ${path} and its deletion marker could not be removed; whether it is hidden is unknown`,
              { cause: new AggregateError([error, cleanupError]) },
            );
          }
          throw error;
        }
      }
      return removed;
    });
    const rollback = () =>
      serializeMemoryMirror(owner, path, () =>
        abandonDeleteTombstone(owner, path, marker),
      );
    if (!deleted) await rollback();
    return {
      value: deleted !== null,
      notifyAfterCommit: async () => {
        if (deleted) {
          emitResourceDelete(id, path, owner);
          try {
            await deleteSharedPersonalMemory(
              owner,
              path,
              deleted.updatedAt + 1,
            );
          } catch (error) {
            leftover ??=
              error instanceof MemoryMirrorStaleError
                ? error
                : new MemoryMirrorStaleError(
                    `${path} was deleted but its deletion marker could not be committed`,
                    { path, content: "", updatedAt: deleted.updatedAt + 1 },
                    { cause: error },
                  );
          }
        }
        if (leftover) throw leftover;
      },
      onRollback: rollback,
    };
  }
  const result = await client.execute({
    sql: `DELETE FROM resources WHERE id = ?`,
    args: [id],
  });
  const deleted = result.rowsAffected > 0;
  return {
    value: deleted,
    notifyAfterCommit: () => {
      if (deleted) emitResourceDelete(id, path, owner);
    },
  };
}

// Compares each column the way rowToResource reads it, so a row holding an
// empty string or an unknown creator or visibility still matches the resource
// read from it. Comparing raw columns would refuse every write over, or delete
// of, that row.
function resourceSnapshotMatch(resource: Resource) {
  return {
    sql: `owner = ? AND path = ? AND id = ? AND updated_at = ? AND content = ? AND mime_type = ? AND size = ? AND created_at = ? AND (CASE WHEN created_by IN ('agent', 'system', 'user') THEN created_by ELSE 'user' END) = ? AND (CASE WHEN visibility = 'agent_scratch' THEN 'agent_scratch' ELSE 'workspace' END) = ? AND NULLIF(thread_id, '') IS NOT DISTINCT FROM ? AND NULLIF(run_id, '') IS NOT DISTINCT FROM ? AND expires_at IS NOT DISTINCT FROM ? AND NULLIF(metadata, '') IS NOT DISTINCT FROM ?`,
    args: [
      resource.owner,
      resource.path,
      resource.id,
      resource.updatedAt,
      resource.content,
      resource.mimeType,
      resource.size,
      resource.createdAt,
      resource.createdBy,
      resource.visibility,
      resource.threadId,
      resource.runId,
      resource.expiresAt,
      resource.metadata,
    ],
  };
}

function isFileExistsError(error: unknown): boolean {
  return error instanceof Error && "code" in error && error.code === "EEXIST";
}

function localWorkspaceResourceSnapshot(resource: Resource) {
  return isLocalWorkspaceResourceId(resource.id)
    ? localWorkspaceResourceMetadataFromResource(resource)
    : null;
}

export async function resourcePutIfSnapshot(
  input: ResourceSnapshotWrite,
): Promise<ResourceSnapshotWriteRecord | null> {
  return underMemoryLock(input.owner, input.path, () =>
    resourcePutIfSnapshotInternal(input, true),
  );
}

async function resourcePutIfSnapshotInternal(
  input: ResourceSnapshotWrite,
  emitChange: boolean,
  clientOverride?: DbExec,
): Promise<ResourceSnapshotWriteRecord | null> {
  assertResourcePayloadIsSqlSafe(
    input.content,
    input.mimeType,
    input.options?.metadata,
  );
  await ensureTable();
  let previous = input.previous;
  if (
    previous &&
    (previous.owner !== input.owner || previous.path !== input.path)
  ) {
    return null;
  }
  const localPrevious = previous
    ? localWorkspaceResourceSnapshot(previous)
    : null;
  const localPath =
    isBareWorkspaceResourceOwner(input.owner) &&
    (await shouldHandleWorkspaceResourceAsLocal(input.path));
  if (localPath && previous && !localPrevious) {
    previous = null;
  }
  if (localPath && (!previous || localPrevious)) {
    const written = previous
      ? await writeLocalWorkspaceResourceIfCurrent({
          path: input.path,
          content: input.content,
          expectedHash: localPrevious!.hash,
          expectedAbsolutePath: localPrevious!.absolutePath,
        })
      : await (async () => {
          if (await localWorkspaceResourceClash(input.path)) return null;
          try {
            return await writeLocalWorkspaceResource({
              path: input.path,
              content: input.content,
              ifNotExists: true,
            });
          } catch (error) {
            // Another write created the file after the check above.
            if (isFileExistsError(error)) return null;
            throw error;
          }
        })();
    if (!written) return null;
    const resource = localWorkspaceResourceToResource({
      ...written,
      content: input.content,
    });
    emitResourceChange(
      resource.id,
      resource.path,
      resource.owner,
      input.options?.requestSource,
    );
    return {
      before: input.previous && localPrevious ? input.previous : null,
      resource,
    };
  }
  if (isBareWorkspaceResourceOwner(input.owner)) {
    await assertWritableWorkspaceResourcePath(input.path);
  }

  if (!previous) {
    const resource = await resourcePutIfAbsentInternal(
      input.owner,
      input.path,
      input.content,
      input.mimeType,
      input.options,
      emitChange,
      clientOverride,
    );
    return resource ? { before: null, resource } : null;
  }
  const serializedMetadata = serializeMetadata(input.options?.metadata);
  const metadata =
    serializedMetadata !== undefined ? serializedMetadata : previous.metadata;
  const createdBy = normalizeCreatedBy(
    hasOption(input.options, "createdBy")
      ? input.options?.createdBy
      : previous.createdBy,
  );
  const client = clientOverride ?? getDbExec();
  const updatedAt = Math.max(
    Date.now(),
    previous.updatedAt + 1,
    await postTombstoneFloor(input.owner, input.path),
  );
  let { visibility, threadId, runId, expiresAt } = previous;
  if (
    (["visibility", "threadId", "runId", "expiresAt"] as const).some((key) =>
      hasOption(input.options, key),
    )
  ) {
    visibility = normalizeVisibility(
      hasOption(input.options, "visibility")
        ? input.options?.visibility
        : previous.visibility,
    );
    if (hasOption(input.options, "threadId")) {
      threadId = input.options?.threadId ?? null;
    }
    if (hasOption(input.options, "runId")) runId = input.options?.runId ?? null;
    if (hasOption(input.options, "expiresAt")) {
      expiresAt = input.options?.expiresAt ?? null;
    }
    if (visibility === "agent_scratch" && expiresAt === null) {
      expiresAt = updatedAt + AGENT_SCRATCH_TTL_MS;
    }
    if (visibility === "workspace" && !hasOption(input.options, "expiresAt")) {
      expiresAt = null;
    }
  }
  const size = Buffer.byteLength(input.content, "utf8");
  const mimeType = input.mimeType || "text/markdown";
  const match = resourceSnapshotMatch(previous);
  // raw-sql-ok: resourceSnapshotMatch is fixed clause text; every value is a bound ? arg.
  const { rows } = await client.execute({
    sql: `UPDATE resources SET content = ?, mime_type = ?, size = ?, updated_at = ?, created_by = ?, visibility = ?, thread_id = ?, run_id = ?, expires_at = ?, metadata = ? WHERE ${match.sql} RETURNING *`,
    args: [
      input.content,
      mimeType,
      size,
      updatedAt,
      createdBy,
      visibility,
      threadId,
      runId,
      expiresAt,
      metadata,
      ...match.args,
    ],
  });
  if (rows.length !== 1) return null;
  const resource = rowToResource(rows[0]);
  if (emitChange) {
    if (isPersonalMemoryResourcePath(resource.owner, resource.path)) {
      await mirrorPutOrThrow(
        resource,
        { content: previous.content, updatedAt: previous.updatedAt },
        input.options?.requestSource,
      );
    }
    await noteJobFrontmatterWrite({
      owner: resource.owner,
      orgId: organizationIdFromResourceOwner(resource.owner),
      path: resource.path,
      before: previous.content,
      after: resource.content,
      writer: "resourcePutIfSnapshot",
    });
    emitResourceChange(
      resource.id,
      resource.path,
      resource.owner,
      input.options?.requestSource,
    );
  }
  return { before: previous, resource };
}

const SNAPSHOT_WRITE_CONFLICT = Symbol("resource snapshot write conflict");

export type ResourceSnapshotWriteOptions = {
  beforeWrite?: (tx: DbExec) => Promise<void>;
};
export type ResourceSnapshotPairOptions = ResourceSnapshotWriteOptions;

export async function resourcePutSnapshotBatchIfCurrent(
  writes: readonly ResourceSnapshotWrite[],
  options?: ResourceSnapshotWriteOptions,
): Promise<readonly ResourceSnapshotWriteResult[] | null> {
  const owner = writes[0]?.owner;
  if (
    writes.length < 2 ||
    writes.some((write) => write.owner !== owner) ||
    new Set(writes.map((write) => write.path)).size !== writes.length ||
    owner === WORKSPACE_OWNER
  ) {
    throw new Error(
      "Resource snapshot batches require one SQL-backed owner and distinct paths.",
    );
  }

  for (const write of writes) {
    assertResourcePayloadIsSqlSafe(
      write.content,
      write.mimeType,
      write.options?.metadata,
    );
  }

  await ensureTable();
  const client = getDbExec();
  if (!client.transaction) {
    throw new Error("Resource snapshot batches require database transactions.");
  }

  let result: readonly ResourceSnapshotWriteRecord[];
  try {
    result = await client.transaction(async (tx) => {
      await options?.beforeWrite?.(tx);
      const written: ResourceSnapshotWriteRecord[] = [];
      for (const write of writes) {
        const result = await resourcePutIfSnapshotInternal(write, false, tx);
        if (!result) throw SNAPSHOT_WRITE_CONFLICT;
        written.push(result);
      }
      return written;
    });
  } catch (error) {
    if (error === SNAPSHOT_WRITE_CONFLICT) return null;
    throw error;
  }

  const results: ResourceSnapshotWriteResult[] = [];
  for (const [index, entry] of result.entries()) {
    const { before } = entry;
    let { resource } = entry;
    let mirror: ResourceSnapshotWriteResult["mirror"] = "ok";
    if (isPersonalMemoryResourcePath(resource.owner, resource.path)) {
      const outcome = await mirrorWriteOutcome(
        resource,
        before
          ? { content: before.content, updatedAt: before.updatedAt }
          : ROWLESS_MEMORY_BASE,
      );
      mirror = outcome.status;
      if (outcome.status === "conflict" && outcome.error.adopted) {
        const { content, updatedAt } = outcome.error.adopted;
        resource = {
          ...resource,
          content,
          updatedAt,
          size: Buffer.byteLength(content, "utf8"),
        };
      }
    }
    results.push({ before, resource, mirror });
    if (before && mirror !== "conflict") {
      await noteJobFrontmatterWrite({
        owner: resource.owner,
        orgId: organizationIdFromResourceOwner(resource.owner),
        path: resource.path,
        before: before.content,
        after: resource.content,
        writer: "resourcePutSnapshotBatchIfCurrent",
      });
    }
    emitResourceChange(
      resource.id,
      resource.path,
      resource.owner,
      writes[index]?.options?.requestSource,
    );
  }
  return results;
}

export async function resourcePutSnapshotPairIfCurrent(
  writes: readonly [ResourceSnapshotWrite, ResourceSnapshotWrite],
  options?: ResourceSnapshotWriteOptions,
): Promise<
  readonly [ResourceSnapshotWriteResult, ResourceSnapshotWriteResult] | null
> {
  const result = await resourcePutSnapshotBatchIfCurrent(writes, options);
  return result as
    | readonly [ResourceSnapshotWriteResult, ResourceSnapshotWriteResult]
    | null;
}

export function resourceRestoreSnapshotIfCurrent(
  snapshot: Resource,
  current: Resource | null,
): Promise<boolean> {
  return underMemoryLock(snapshot.owner, snapshot.path, () =>
    restoreSnapshotIfCurrent(snapshot, current),
  );
}

async function restoreSnapshotIfCurrent(
  snapshot: Resource,
  current: Resource | null,
): Promise<boolean> {
  assertResourcePayloadIsSqlSafe(
    snapshot.content,
    snapshot.mimeType,
    snapshot.metadata,
  );
  await ensureTable();
  const snapshotLocal = localWorkspaceResourceSnapshot(snapshot);
  if (snapshotLocal) {
    if (current) {
      const currentLocal = localWorkspaceResourceSnapshot(current);
      if (
        !currentLocal ||
        current.owner !== snapshot.owner ||
        current.path !== snapshot.path ||
        currentLocal.absolutePath !== snapshotLocal.absolutePath
      ) {
        return false;
      }
      const restored = await writeLocalWorkspaceResourceIfCurrent({
        path: snapshot.path,
        content: snapshot.content,
        expectedHash: currentLocal.hash,
        expectedAbsolutePath: currentLocal.absolutePath,
      });
      if (!restored) return false;
      emitResourceChange(snapshot.id, snapshot.path, snapshot.owner);
      return true;
    }
    const restored = await writeLocalWorkspaceResourceIfAbsentAtPath({
      path: snapshot.path,
      content: snapshot.content,
      expectedAbsolutePath: snapshotLocal.absolutePath,
    });
    if (!restored) return false;
    emitResourceChange(snapshot.id, snapshot.path, snapshot.owner);
    return true;
  }
  if (
    current &&
    (current.owner !== snapshot.owner || current.path !== snapshot.path)
  ) {
    return false;
  }
  const client = getDbExec();
  const restoredAt = Math.max(
    Date.now(),
    (current?.updatedAt ?? snapshot.updatedAt) + 1,
    await postTombstoneFloor(snapshot.owner, snapshot.path),
  );
  if (!current) {
    const values = [
      snapshot.id,
      snapshot.path,
      snapshot.owner,
      snapshot.content,
      snapshot.mimeType,
      snapshot.size,
      snapshot.createdAt,
      restoredAt,
      snapshot.createdBy,
      snapshot.visibility,
      snapshot.threadId,
      snapshot.runId,
      snapshot.expiresAt,
      snapshot.metadata,
    ].map((value) => sql`${sql.value(value)}`);
    const { rows } = await client.execute(
      sql`INSERT INTO resources (id, path, owner, content, mime_type, size, created_at, updated_at, created_by, visibility, thread_id, run_id, expires_at, metadata) SELECT ${sql.join(values, sql`, `)} WHERE NOT EXISTS (SELECT 1 FROM resources WHERE owner = ${sql.value(snapshot.owner)} AND ${resourcePathNamedSql(sql`path`, [snapshot.path])}) ON CONFLICT (path, owner) DO NOTHING RETURNING *`,
    );
    if (rows.length !== 1) return false;
    if (isPersonalMemoryResourcePath(snapshot.owner, snapshot.path)) {
      await mirrorPutOrThrow(
        rowToResource(rows[0]),
        ROWLESS_MEMORY_BASE,
        undefined,
      );
    }
    emitResourceChange(snapshot.id, snapshot.path, snapshot.owner);
    return true;
  }
  const match = resourceSnapshotMatch(current);
  const { rows } = await client.execute({
    sql: `UPDATE resources SET content = ?, mime_type = ?, size = ?, created_at = ?, updated_at = ?, created_by = ?, visibility = ?, thread_id = ?, run_id = ?, expires_at = ?, metadata = ? WHERE ${match.sql} RETURNING *`,
    args: [
      snapshot.content,
      snapshot.mimeType,
      snapshot.size,
      snapshot.createdAt,
      restoredAt,
      snapshot.createdBy,
      snapshot.visibility,
      snapshot.threadId,
      snapshot.runId,
      snapshot.expiresAt,
      snapshot.metadata,
      ...match.args,
    ],
  });
  if (rows.length !== 1) return false;
  if (isPersonalMemoryResourcePath(snapshot.owner, snapshot.path)) {
    await mirrorPutOrThrow(
      rowToResource(rows[0]),
      { content: current.content, updatedAt: current.updatedAt },
      undefined,
    );
  }
  emitResourceChange(snapshot.id, snapshot.path, snapshot.owner);
  return true;
}

export async function resourceDeleteIfCurrent(
  resource: Resource,
): Promise<boolean> {
  await ensureTable();
  if (isLocalWorkspaceResourceId(resource.id)) {
    const resourcePath = localWorkspaceResourcePathFromId(resource.id);
    const metadata = localWorkspaceResourceMetadataFromResource(resource);
    if (!resourcePath || !metadata) return false;
    const deleted = await deleteLocalWorkspaceResourceIfCurrent({
      path: resourcePath,
      expectedHash: metadata.hash,
      expectedAbsolutePath: metadata.absolutePath,
    });
    if (deleted) {
      emitResourceDelete(resource.id, resource.path, resource.owner);
    }
    return deleted;
  }

  const client = getDbExec();
  const match = resourceSnapshotMatch(resource);
  const deleteRow = async () => {
    // raw-sql-ok: resourceSnapshotMatch is fixed clause text; every value is a bound ? arg.
    const result = await client.execute({
      sql: `DELETE FROM resources WHERE ${match.sql} RETURNING id, updated_at`,
      args: match.args,
    });
    return deletedRowFrom(result.rows);
  };
  const { deleted, leftover } = isPersonalMemoryResourcePath(
    resource.owner,
    resource.path,
  )
    ? await deleteMirroredMemory(
        resource.owner,
        resource.path,
        resource.updatedAt,
        deleteRow,
        async () => {
          // raw-sql-ok: resourceSnapshotMatch is fixed clause text; every value is a bound ? arg.
          const { rows } = await client.execute({
            sql: `SELECT 1 FROM resources WHERE ${match.sql}`,
            args: match.args,
          });
          return rows.length === 1;
        },
      )
    : { deleted: await deleteRow(), leftover: undefined };
  if (!deleted) return false;
  emitResourceDelete(resource.id, resource.path, resource.owner);
  if (leftover) throw leftover;
  return true;
}

/** Rolls back a skill folder change when the skill or a new path moved on. */
class SkillFolderConflictError extends Error {}

/**
 * The other files stored in the folder of the skill at `skill.path`, which may
 * sit in Trash. A skill nested in that folder keeps its own files. Shared rows
 * from before organizations count only when they belong to the same
 * organization as the skill's own row.
 */
async function skillFolderFiles(
  client: DbExec,
  skill: Resource,
  orgId?: string | null,
): Promise<Array<{ id: string; path: string }>> {
  const folder = skill.path.slice(0, -"SKILL.md".length);
  const { rows } = await client.execute(
    sql`SELECT id, path, owner, metadata FROM resources WHERE owner = ${sql.value(skill.owner)} AND id <> ${sql.value(skill.id)} AND path LIKE ${sql.value(prefixLike(folder))} ESCAPE '!' ORDER BY path`,
  );
  const skillIsLegacy = isLegacyOrganizationWorkspaceFile(skill, orgId);
  const files = rows
    .map((row) => ({
      id: String(row.id),
      path: String(row.path),
      owner: String(row.owner),
      metadata: nullableString(row.metadata),
    }))
    .filter(
      (file) =>
        isLegacySharedResourceVisibleToOrganization(file, orgId) &&
        isLegacyOrganizationWorkspaceFile(file, orgId) === skillIsLegacy,
    );
  const nested = files.flatMap((file) => skillFolderFromPath(file.path) ?? []);
  return files
    .filter((file) => !nested.some((prefix) => file.path.startsWith(prefix)))
    .map(({ id, path }) => ({ id, path }));
}

/**
 * Delete a skill with every file in its folder, while its `SKILL.md` still
 * matches `skill`. Either all of it goes or none of it does.
 */
export async function resourceDeleteSkillIfCurrent(
  skill: Resource,
  options: { orgId?: string | null } = {},
): Promise<boolean> {
  if (
    !skillFolderFromPath(skill.path) ||
    isWorkspaceResourceOwner(skill.owner)
  ) {
    return resourceDeleteIfCurrent(skill);
  }
  await ensureTable();
  const client = getDbExec();
  if ((await skillFolderFiles(client, skill, options.orgId)).length === 0) {
    return resourceDeleteIfCurrent(skill);
  }
  if (!client.transaction) {
    throw new Error("Deleting a skill folder requires database transactions.");
  }
  const match = resourceSnapshotMatch(skill);
  let files: Array<{ id: string; path: string }>;
  try {
    files = await client.transaction(async (tx) => {
      // raw-sql-ok: resourceSnapshotMatch is fixed clause text; every value is a bound ? arg.
      const deleted = await tx.execute({
        sql: `DELETE FROM resources WHERE ${match.sql} RETURNING id`,
        args: match.args,
      });
      if (deleted.rows.length !== 1) throw new SkillFolderConflictError();
      const others = await skillFolderFiles(tx, skill, options.orgId);
      if (others.length > 0) {
        await tx.execute(
          sql`DELETE FROM resources WHERE owner = ${sql.value(skill.owner)} AND id IN ${sql.in(others.map((file) => file.id))}`,
        );
      }
      return others;
    });
  } catch (error) {
    if (error instanceof SkillFolderConflictError) return false;
    throw error;
  }
  for (const file of [skill, ...files]) {
    emitResourceDelete(file.id, file.path, skill.owner);
  }
  return true;
}

export async function resourceDelete(id: string): Promise<boolean> {
  await ensureTable();
  if (isLocalWorkspaceResourceId(id)) {
    const resourcePath = localWorkspaceResourcePathFromId(id);
    if (!resourcePath) return false;
    const deleted = await deleteLocalWorkspaceResource({ path: resourcePath });
    if (deleted) {
      emitResourceDelete(id, resourcePath, WORKSPACE_OWNER);
    }
    return deleted;
  }

  const mirrored = parseSharedMemoryId(id);
  if (mirrored) {
    if (!isRequestingOwner(mirrored.owner)) return false;
    return resourceDeleteByPath(mirrored.owner, mirrored.path);
  }

  const write = await resourceDeleteWithDb(getDbExec(), id, {
    autocommit: true,
  });
  await write.notifyAfterCommit();
  return write.value;
}

export async function resourceDeleteByPath(
  owner: string,
  path: string,
): Promise<boolean> {
  await ensureTable();
  if (
    isBareWorkspaceResourceOwner(owner) &&
    (await shouldHandleWorkspaceResourceAsLocal(path))
  ) {
    const existing = await localWorkspaceResourceByPath(path);
    const deleted = await deleteLocalWorkspaceResource({ path });
    if (deleted) {
      emitResourceDelete(existing?.id ?? "", path, WORKSPACE_OWNER);
      return true;
    }
  }
  if (isBareWorkspaceResourceOwner(owner)) {
    await assertWritableWorkspaceResourcePath(path);
  }
  const client = getDbExec();
  const deleteRow = async () => {
    const result = await client.execute({
      sql: `DELETE FROM resources WHERE owner = ? AND path = ? RETURNING id, updated_at`,
      args: [owner, path],
    });
    return deletedRowFrom(result.rows);
  };
  if (!isPersonalMemoryResourcePath(owner, path)) {
    const deleted = await deleteRow();
    if (!deleted) return false;
    emitResourceDelete(deleted.id, path, owner);
    return true;
  }
  const existing = await selectMirrorTarget(owner, path);
  if (!existing) {
    const mirrored = await readMirroredMemory(owner, path);
    if (mirrored.state === "deleted") {
      if (!(await removeTombstonedSharedFile(owner, path))) return false;
      emitResourceDelete(`shared-memory:${owner}:${path}`, path, owner);
      return true;
    }
    if (mirrored.state !== "present") return false;
  }
  const { deleted, leftover } = await deleteMirroredMemory(
    owner,
    path,
    existing?.updatedAt ?? 0,
    deleteRow,
  );
  if (existing && !deleted) return false;
  emitResourceDelete(
    deleted?.id ?? `shared-memory:${owner}:${path}`,
    path,
    owner,
  );
  if (leftover) throw leftover;
  return true;
}

interface ResourceReadSnapshot {
  rowsByOwner: ReadonlyMap<string, ReadonlyArray<Record<string, unknown>>>;
  contentPaths: ReadonlySet<string>;
}

const resourceReadSnapshot = new AsyncLocalStorage<ResourceReadSnapshot>();

/**
 * Runs `read` with every resource row of `owners` loaded in one statement:
 * metadata for all rows, and content for rows at `contentPaths`. Inside
 * `read`, unlimited lists and by-path reads (at `contentPaths`) of those
 * owners use the loaded rows instead of querying; every other read and every
 * write still goes to the database. Use it only around a read-only phase,
 * such as building a prompt, because rows written inside `read` are not seen.
 */
export async function withResourceReadSnapshot<T>(
  owners: readonly string[],
  contentPaths: readonly string[],
  read: () => Promise<T>,
  options?: { orgId?: string | null },
): Promise<T> {
  await ensureTable();
  const candidates = [
    ...new Set(
      owners.flatMap((owner) =>
        isWorkspaceResourceOwner(owner)
          ? workspaceReadOwners(owner, options?.orgId)
          : [owner],
      ),
    ),
  ];
  if (candidates.length === 0 || resourceReadSnapshot.getStore()) {
    return read();
  }
  const paths = [...new Set(contentPaths)];
  const client = getDbExec();
  scheduleExpiredAgentScratchCleanup(client);
  const contentSql =
    paths.length > 0
      ? sql`CASE WHEN path IN ${sql.in(paths)} THEN content END`
      : sql`NULL`;
  const { rows } = await client.execute(sql`
    SELECT ${RESOURCE_META_SELECT}, ${contentSql} AS content
      FROM resources
     WHERE owner IN ${sql.in(candidates)}
  `);
  const rowsByOwner = new Map<string, Array<Record<string, unknown>>>(
    candidates.map((owner) => [owner, []]),
  );
  for (const row of rows) rowsByOwner.get(String(row.owner))?.push(row);
  return resourceReadSnapshot.run(
    { rowsByOwner, contentPaths: new Set(paths) },
    read,
  );
}

function snapshotListRows(
  owner: string,
  pathPrefix: string | undefined,
  includeAgentScratch: boolean,
): Array<Record<string, unknown>> | undefined {
  const rows = resourceReadSnapshot.getStore()?.rowsByOwner.get(owner);
  if (!rows) return undefined;
  return rows.filter((row) => {
    const path = String(row.path);
    if (pathPrefix && !path.startsWith(pathPrefix)) return false;
    if (!includeAgentScratch && row.visibility === "agent_scratch") {
      return false;
    }
    return (
      pathPrefix === SKILL_TRASH_PREFIX || !path.startsWith(SKILL_TRASH_PREFIX)
    );
  });
}

function snapshotPathRows(
  owners: readonly string[],
  path: string,
): Array<Record<string, unknown>> | undefined {
  const snapshot = resourceReadSnapshot.getStore();
  if (!snapshot?.contentPaths.has(path)) return undefined;
  const rows: Array<Record<string, unknown>> = [];
  for (const owner of owners) {
    const ownerRows = snapshot.rowsByOwner.get(owner);
    if (!ownerRows) return undefined;
    rows.push(...ownerRows.filter((row) => row.path === path));
  }
  return rows;
}

export async function resourceList(
  owner: string,
  pathPrefix?: string,
  options?: ResourceListOptions,
): Promise<ResourceMeta[]> {
  await ensureTable();
  const orgId = resourceOrganizationId(options?.orgId);
  if (!isOrganizationWorkspaceResourceVisibleToOrganization(owner, orgId)) {
    return [];
  }
  const client = getDbExec();
  scheduleExpiredAgentScratchCleanup(client);
  const visibilitySql =
    options?.includeAgentScratch === true ? sql`` : EXCLUDE_AGENT_SCRATCH;
  const workspace = isWorkspaceResourceOwner(owner);
  const owners = workspace
    ? workspaceReadOwners(owner, options?.orgId)
    : [owner];
  const listOwner = async (candidate: string): Promise<ResourceMeta[]> => {
    const prefixSql = pathPrefix
      ? sql`AND path LIKE ${sql.value(prefixLike(pathPrefix))} ESCAPE '!'`
      : sql``;
    const trashSql =
      pathPrefix === SKILL_TRASH_PREFIX
        ? sql``
        : sql`AND path NOT LIKE ${sql.value(prefixLike(SKILL_TRASH_PREFIX))} ESCAPE '!'`;
    const query = sql`
      SELECT ${RESOURCE_META_SELECT} FROM resources WHERE owner = ${sql.value(candidate)}
      ${prefixSql} ${visibilitySql} ${trashSql}
    `;
    const listRows = async (limit?: number, offset = 0) =>
      client.execute(
        limit === undefined
          ? query
          : sql`${query} ORDER BY path LIMIT ${sql.value(limit)} OFFSET ${sql.value(offset)}`,
      );
    const visibleMetas = async (rows: Array<Record<string, unknown>>) =>
      withoutTombstonedMemories(
        owner,
        workspace,
        await filterLegacyDispatchWorkspaceRows(
          rows
            .map(rowToMeta)
            .filter((resource) =>
              isLegacySharedResourceVisibleToOrganization(resource, orgId),
            ),
          orgId,
        ),
      );
    if (options?.limit === undefined) {
      const rows =
        snapshotListRows(
          candidate,
          pathPrefix,
          options?.includeAgentScratch === true,
        ) ?? (await listRows()).rows;
      return visibleMetas(rows);
    }

    const limit = Math.max(0, Math.floor(options.limit));
    const resources: ResourceMeta[] = [];
    let offset = 0;
    while (resources.length < limit) {
      const { rows } = await listRows(limit, offset);
      resources.push(...(await visibleMetas(rows)));
      offset += rows.length;
      if (rows.length < limit) break;
    }
    return mergeResourceMetas([], resources).slice(0, limit);
  };
  const ownerResources = await Promise.all(owners.map(listOwner));
  const resources = ownerResources.reduce((merged, candidate) =>
    mergeResourceMetas(merged, candidate),
  );
  if (!workspace) {
    if (
      !pathPrefix ||
      "memory/".startsWith(pathPrefix) ||
      pathPrefix.startsWith("memory/")
    ) {
      const sharedMemories = await listSharedPersonalMemories(owner);
      if (sharedMemories.length > 0) {
        const sharedMetas: ResourceMeta[] = sharedMemories
          .filter((item) => !pathPrefix || item.path.startsWith(pathPrefix))
          .map((item) => ({
            id: `shared-memory:${owner}:${item.path}`,
            path: item.path,
            owner,
            mimeType: "text/markdown",
            size: item.size,
            createdAt: item.mtimeMs,
            updatedAt: item.mtimeMs,
            createdBy: "user",
            visibility: "workspace",
            threadId: null,
            runId: null,
            expiresAt: null,
            metadata: null,
          }));
        return limitResourceMetas(
          mergeResourceMetas(sharedMetas, resources),
          options?.limit,
        );
      }
    }
    return limitResourceMetas(resources, options?.limit);
  }

  const local = await localWorkspaceResourceMetas(pathPrefix, options?.limit);
  const primaryResources = ownerResources[0] ?? [];
  const inheritedResources = ownerResources[1] ?? [];
  const workspaceResources = isBareWorkspaceResourceOwner(owners[0])
    ? mergeResourceMetas(local, resources)
    : mergeResourceMetas(
        primaryResources,
        mergeResourceMetas(local, inheritedResources),
      );
  const granted = await grantedWorkspaceResources({
    limit: options?.limit,
    pathPrefix,
    workspaceAppId: options?.workspaceAppId,
    userEmail: options?.userEmail,
    orgId: options?.orgId,
  });
  return limitResourceMetas(
    mergeResourceMetas(workspaceResources, granted.map(resourceToMeta)),
    options?.limit,
  );
}

export async function resourceListContentByOwnersAndPrefixes(
  owners: readonly string[],
  pathPrefixes: readonly string[],
  options?: Pick<ResourceListOptions, "orgId">,
): Promise<ResourceContentProjection[]> {
  const uniqueOwners = [...new Set(owners.filter(Boolean))];
  const uniquePrefixes = [...new Set(pathPrefixes.filter(Boolean))];
  if (uniqueOwners.length === 0 || uniquePrefixes.length === 0) return [];

  const orgId = resourceOrganizationId(options?.orgId);
  const visibleOwners = uniqueOwners.filter((owner) =>
    isOrganizationWorkspaceResourceVisibleToOrganization(owner, orgId),
  );
  if (visibleOwners.length === 0) return [];

  const client = getDbExec();
  const prefixSql = sql.join(
    uniquePrefixes.map(
      (prefix) => sql`path LIKE ${sql.value(prefixLike(prefix))} ESCAPE '!'`,
    ),
    sql` OR `,
  );
  const query = sql`
    SELECT id, path, owner, content, metadata FROM resources
    WHERE owner IN ${sql.in(visibleOwners)} AND (${prefixSql}) ${EXCLUDE_AGENT_SCRATCH}
  `;
  let rows: Awaited<ReturnType<DbExec["execute"]>>["rows"];
  try {
    ({ rows } = await client.execute(query));
  } catch (error) {
    if (!isMissingResourceSchemaError(error)) throw error;
    await ensureTable();
    ({ rows } = await client.execute(query));
  }
  scheduleExpiredAgentScratchCleanup(client);
  const visible = await filterLegacyDispatchWorkspaceRows(
    rows
      .map((row) => ({
        id: String(row.id),
        path: String(row.path),
        owner: String(row.owner),
        content: String(row.content),
        metadata: nullableString(row.metadata),
      }))
      .filter((resource) =>
        isLegacySharedResourceVisibleToOrganization(resource, orgId),
      ),
    orgId,
  );
  return visible.map(({ metadata: _metadata, ...resource }) => resource);
}

export async function resourceListAccessible(
  userEmail: string,
  pathPrefix?: string,
  options?: ResourceListOptions,
): Promise<ResourceMeta[]> {
  const { personal, organization, workspace } =
    await resourceListAccessibleLayers(userEmail, pathPrefix, options);
  return limitResourceMetas(
    mergeResourceMetas(personal, mergeResourceMetas(organization, workspace)),
    options?.limit,
  );
}

/**
 * The rows `resourceListAccessible` merges, before a personal row hides an
 * organization or workspace row at the same path, and an organization row a
 * workspace one. `organization` includes the legacy app-default rows.
 */
export async function resourceListAccessibleLayers(
  userEmail: string,
  pathPrefix?: string,
  options?: ResourceListOptions,
): Promise<{
  personal: ResourceMeta[];
  organization: ResourceMeta[];
  workspace: ResourceMeta[];
}> {
  const organizationOwner = sharedResourceOwner(options?.orgId);
  const [personal, organization, legacyShared, workspace] = await Promise.all([
    resourceList(userEmail, pathPrefix, options),
    organizationOwner === SHARED_OWNER
      ? Promise.resolve([])
      : resourceList(organizationOwner, pathPrefix, options),
    resourceList(SHARED_OWNER, pathPrefix, options),
    resourceList(WORKSPACE_OWNER, pathPrefix, {
      ...options,
      userEmail,
    }),
  ]);
  return {
    personal,
    organization: mergeResourceMetas(organization, legacyShared),
    workspace,
  };
}

const OWNERS_AT_PATHS_CHUNK = 400;

/**
 * Which of `owners` have a resource at each of `paths`, one entry per owner
 * and path, with owners compared and returned in lowercase. Reads no content.
 */
export async function resourceOwnersAtPaths(
  owners: readonly string[],
  paths: readonly string[],
): Promise<Array<{ owner: string; path: string }>> {
  const uniqueOwners = [
    ...new Set(owners.map((owner) => owner.trim().toLowerCase())),
  ].filter(Boolean);
  const uniquePaths = [...new Set(paths.filter(Boolean))];
  if (uniqueOwners.length === 0 || uniquePaths.length === 0) return [];

  const client = getDbExec();
  const found: Array<{ owner: string; path: string }> = [];
  for (
    let start = 0;
    start < uniqueOwners.length;
    start += OWNERS_AT_PATHS_CHUNK
  ) {
    const chunk = uniqueOwners.slice(start, start + OWNERS_AT_PATHS_CHUNK);
    const query = sql`SELECT DISTINCT LOWER(owner) AS owner, path
        FROM resources
       WHERE LOWER(owner) IN ${sql.in(chunk)}
         AND path IN ${sql.in(uniquePaths)}
         AND (visibility IS NULL OR visibility != 'agent_scratch')`;
    let rows: Awaited<ReturnType<DbExec["execute"]>>["rows"];
    try {
      ({ rows } = await client.execute(query));
    } catch (error) {
      if (!isMissingResourceSchemaError(error)) throw error;
      await ensureTable();
      ({ rows } = await client.execute(query));
    }
    for (const row of rows) {
      found.push({ owner: String(row.owner), path: String(row.path) });
    }
  }
  return found;
}

/** Organization/shared rows a caller can list, including the legacy app default. */
export async function resourceListOrganization(
  orgId: string | null,
  pathPrefix?: string,
  options?: ResourceListOptions,
): Promise<ResourceMeta[]> {
  const organizationOwner = sharedResourceOwner(orgId);
  const scopedOptions = { ...options, orgId };
  if (organizationOwner === SHARED_OWNER) {
    return resourceList(SHARED_OWNER, pathPrefix, scopedOptions);
  }
  const [organization, legacyAppDefaults] = await Promise.all([
    resourceList(organizationOwner, pathPrefix, scopedOptions),
    resourceList(SHARED_OWNER, pathPrefix, scopedOptions),
  ]);
  return limitResourceMetas(
    mergeResourceMetas(organization, legacyAppDefaults),
    options?.limit,
  );
}

export async function resourceEffectiveContext(
  userEmail: string,
  path: string,
  options?: ResourceResolutionOptions,
): Promise<EffectiveResourceContext> {
  await ensureTable();

  const organizationOwner = sharedResourceOwner(options?.orgId);
  const workspaceOwner = workspaceResourceOwner(options?.orgId);
  const [workspace, organization, legacyShared, personal] = await Promise.all([
    resourceGetByPath(workspaceOwner, path, { ...options, userEmail }),
    organizationOwner === SHARED_OWNER
      ? Promise.resolve(null)
      : resourceGetByPath(organizationOwner, path, { ...options, userEmail }),
    resourceGetByPath(SHARED_OWNER, path, options),
    resourceGetByPath(userEmail, path),
  ]);
  const shared = organization ?? legacyShared;
  const effective = personal ?? shared ?? workspace ?? null;
  const effectiveScope: ResourceInheritanceScope | null = personal
    ? "personal"
    : shared
      ? "shared"
      : workspace
        ? "workspace"
        : null;

  const layerDefs: Array<{
    scope: ResourceInheritanceScope;
    label: string;
    owner: string;
    resource: Resource | null;
    canWrite: boolean;
  }> = [
    {
      scope: "workspace",
      label: "Workspace default",
      owner: workspaceOwner,
      resource: workspace,
      canWrite: workspace ? isLocalWorkspaceResourceId(workspace.id) : false,
    },
    {
      scope: "shared",
      label: "Organization/app override",
      owner: organizationOwner,
      resource: shared,
      canWrite: true,
    },
    {
      scope: "personal",
      label: "Personal override",
      owner: userEmail,
      resource: personal,
      canWrite: true,
    },
  ];

  return {
    path,
    effectiveResource: effective ? resourceToMeta(effective) : null,
    effectiveScope,
    layers: layerDefs.map((layer) => ({
      scope: layer.scope,
      label: layer.label,
      owner: layer.owner,
      resource: layer.resource ? resourceToMeta(layer.resource) : null,
      exists: !!layer.resource,
      effective: !!layer.resource && layer.resource.id === effective?.id,
      overridden: !!layer.resource && layer.resource.id !== effective?.id,
      canWrite: layer.canWrite,
    })),
  };
}

function resourceFingerprint(
  rows: Array<{
    id: string;
    owner: string;
    path: string;
    updatedAt: number;
    contentMd5: string;
  }>,
  localResources: ResourceMeta[],
): string {
  const sqlPart = rows
    .map(
      (row) =>
        `${row.id}|${row.owner}|${row.path}|${row.updatedAt}|${row.contentMd5}`,
    )
    .sort()
    .join("\n");
  // Local metadata carries the file's content hash, not just its mtime.
  const localPart = localResources
    .map(
      (resource) =>
        `${resource.path}@${resource.updatedAt}@${resource.metadata ?? ""}`,
    )
    .sort()
    .join("\n");
  return crypto
    .createHash("sha256")
    .update(`${sqlPart}\n--\n${localPart}`)
    .digest("hex");
}

/**
 * A cheap change detector for everything `resourceListAllOwners(pathPrefix)`
 * reads: any insert, update, delete, move or snapshot restore of a SQL row
 * changes it, including a same-size edit in the same millisecond. Content is
 * hashed in the database, so only short per-row digests are transferred.
 * Local workspace files are tracked by path, modification time and content
 * hash. Equal to
 * the fingerprint `resourceListAllOwnersWithFingerprint` returns for the same
 * state.
 */
export async function resourceFingerprintAllOwners(
  pathPrefix: string,
  options: { timeoutMs?: number } = {},
): Promise<string> {
  await ensureTable();
  const { rows } = await getDbExec().execute({
    sql: `SELECT id, owner, path, updated_at, md5(COALESCE(content, '')) AS content_md5 FROM resources WHERE path LIKE ? ESCAPE '!'`,
    args: [prefixLike(pathPrefix)],
    ...(options.timeoutMs === undefined
      ? {}
      : { timeoutMs: options.timeoutMs, maxAttempts: 1 }),
  });
  return resourceFingerprint(
    rows.map((row) => ({
      id: row.id as string,
      owner: row.owner as string,
      path: row.path as string,
      updatedAt: Number(row.updated_at),
      contentMd5: row.content_md5 as string,
    })),
    await localWorkspaceResourceMetas(pathPrefix),
  );
}

async function readAllOwners(pathPrefix: string): Promise<{
  rows: Record<string, unknown>[];
  localMetas: ResourceMeta[];
  localResources: Resource[];
}> {
  await ensureTable();
  const { rows } = await getDbExec().execute({
    sql: `SELECT * FROM resources WHERE path LIKE ? ESCAPE '!'`,
    args: [prefixLike(pathPrefix)],
  });
  const localMetas = await localWorkspaceResourceMetas(pathPrefix);
  const localResources = (
    await Promise.all(localMetas.map((resource) => resourceGet(resource.id)))
  ).filter((resource): resource is Resource => !!resource);
  return { rows, localMetas, localResources };
}

function mergeAllOwners(
  rows: Record<string, unknown>[],
  localResources: Resource[],
  includeShadowedWorkspaceRows: boolean | undefined,
): Resource[] {
  const localPaths = new Set(localResources.map((resource) => resource.path));
  return [
    ...localResources,
    ...rows
      .map(rowToResource)
      .filter(
        (resource) =>
          includeShadowedWorkspaceRows ||
          resource.owner !== WORKSPACE_OWNER ||
          !localPaths.has(resource.path),
      ),
  ];
}

export async function resourceListAllOwners(
  pathPrefix: string,
  options: { includeShadowedWorkspaceRows?: boolean } = {},
): Promise<Resource[]> {
  const { rows, localResources } = await readAllOwners(pathPrefix);
  return mergeAllOwners(
    rows,
    localResources,
    options.includeShadowedWorkspaceRows,
  );
}

/**
 * `resourceListAllOwners` plus the fingerprint of exactly the rows that one
 * read returned, so a later `resourceFingerprintAllOwners` match proves the
 * list is unchanged.
 */
export async function resourceListAllOwnersWithFingerprint(
  pathPrefix: string,
): Promise<{ resources: Resource[]; fingerprint: string }> {
  const { rows, localMetas, localResources } = await readAllOwners(pathPrefix);
  const fingerprint = resourceFingerprint(
    rows.map((row) => ({
      id: row.id as string,
      owner: row.owner as string,
      path: row.path as string,
      updatedAt: Number(row.updated_at),
      contentMd5: crypto
        .createHash("md5")
        .update((row.content as string | null) ?? "", "utf8")
        .digest("hex"),
    })),
    localMetas,
  );
  return {
    resources: mergeAllOwners(rows, localResources, false),
    fingerprint,
  };
}

/** Thrown by `resourceMove` when another resource of that owner has the new path's name in any spelling. */
export class ResourcePathTakenError extends Error {
  constructor(readonly path: string) {
    super(`A resource named "${path}" already exists`);
    this.name = "ResourcePathTakenError";
  }
}

export async function resourceMove(
  id: string,
  newPath: string,
): Promise<boolean> {
  await ensureTable();
  const client = getDbExec();
  const now = Date.now();

  const { rows } = await client.execute({
    sql: `SELECT path, owner FROM resources WHERE id = ?`,
    args: [id],
  });
  if (rows.length === 0) return false;

  const result = await client.execute(
    sql`UPDATE resources SET path = ${sql.value(newPath)}, updated_at = ${sql.value(now)} WHERE id = ${sql.value(id)} AND NOT EXISTS (SELECT 1 FROM resources AS other WHERE other.owner = resources.owner AND other.id <> resources.id AND ${resourcePathNamedSql(sql`other.path`, [newPath])})`,
  );
  if (result.rowsAffected === 0) {
    const { rows: remaining } = await client.execute({
      sql: `SELECT 1 FROM resources WHERE id = ?`,
      args: [id],
    });
    if (remaining.length > 0) throw new ResourcePathTakenError(newPath);
    return false;
  }
  emitResourceChange(id, newPath, rows[0].owner as string);
  return true;
}

/**
 * Move a database-backed resource while its identity, version, content, and
 * metadata still match.
 */
export async function resourceMoveIfCurrent(
  current: Resource,
  newPath: string,
): Promise<Resource | null> {
  if (isWorkspaceResourceOwner(current.owner)) {
    throw new Error(
      "Workspace resources cannot be moved with resourceMoveIfCurrent",
    );
  }
  if (
    !newPath ||
    newPath.startsWith("/") ||
    newPath.includes("\\") ||
    newPath.split("/").some((part) => !part || part === "." || part === "..") ||
    /[\x00-\x1f\x7f]/.test(newPath)
  ) {
    throw new Error("Invalid resource path");
  }
  if (newPath === current.path) return null;

  await ensureTable();

  let moved: Resource | null;
  try {
    moved = await moveRowIfCurrent(getDbExec(), current, newPath);
  } catch (error) {
    if (isUniqueViolation(error)) return null;
    throw error;
  }
  if (!moved) return null;
  emitResourceChange(moved.id, moved.path, moved.owner);
  return moved;
}

// A concurrent insert can win a destination's unique (owner, path) key after
// the statement snapshot; PostgreSQL then rejects the whole update.
function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "23505"
  );
}

async function moveRowIfCurrent(
  client: DbExec,
  current: Resource,
  newPath: string,
): Promise<Resource | null> {
  const updatedAt = Math.max(Date.now(), current.updatedAt + 1);
  const { rows } = await client.execute(
    sql`UPDATE resources SET path = ${sql.value(newPath)}, updated_at = ${sql.value(updatedAt)} WHERE id = ${sql.value(current.id)} AND owner = ${sql.value(current.owner)} AND path = ${sql.value(current.path)} AND updated_at = ${sql.value(current.updatedAt)} AND content = ${sql.value(current.content)} AND metadata IS NOT DISTINCT FROM ${sql.value(current.metadata)} AND NOT EXISTS (SELECT 1 FROM resources AS destination WHERE destination.owner = resources.owner AND destination.id <> resources.id AND ${resourcePathNamedSql(sql`destination.path`, [newPath])}) RETURNING *`,
  );
  const row = rows[0];
  return row ? rowToResource(row) : null;
}

/**
 * Move a skill with every file in its folder, into Trash or back, while its
 * `SKILL.md` still matches `skill`. `newPath` is where the `SKILL.md` goes.
 * Either all of it moves or none of it does: a file already at any of the new
 * paths stops the move.
 */
export async function resourceMoveSkillIfCurrent(
  skill: Resource,
  newPath: string,
  options: { orgId?: string | null } = {},
): Promise<Resource | null> {
  if (
    !(skillFolderFromPath(skill.path) ?? skillFolderFromPath(newPath)) ||
    !skill.path.endsWith("/SKILL.md") ||
    !newPath.endsWith("/SKILL.md") ||
    isWorkspaceResourceOwner(skill.owner)
  ) {
    return resourceMoveIfCurrent(skill, newPath);
  }
  await ensureTable();
  const client = getDbExec();
  if ((await skillFolderFiles(client, skill, options.orgId)).length === 0) {
    return resourceMoveIfCurrent(skill, newPath);
  }
  if (!client.transaction) {
    throw new Error("Moving a skill folder requires database transactions.");
  }
  const from = skill.path.slice(0, -"SKILL.md".length);
  const to = newPath.slice(0, -"SKILL.md".length);
  let moved: { skill: Resource; files: Array<{ id: string; path: string }> };
  try {
    moved = await client.transaction(async (tx) => {
      const movedSkill = await moveRowIfCurrent(tx, skill, newPath);
      if (!movedSkill) throw new SkillFolderConflictError();
      const files = await skillFolderFiles(tx, skill, options.orgId);
      if (files.length === 0) return { skill: movedSkill, files };
      const targets = files.map((file) => to + file.path.slice(from.length));
      const { rows: taken } = await tx.execute(
        sql`SELECT 1 FROM resources WHERE owner = ${sql.value(skill.owner)} AND ${resourcePathNamedSql(sql`path`, targets)} LIMIT 1`,
      );
      if (taken.length > 0) throw new SkillFolderConflictError();
      const { rows } = await tx.execute(
        sql`UPDATE resources SET path = CAST(${sql.value(to)} AS text) || substr(path, char_length(CAST(${sql.value(from)} AS text)) + 1), updated_at = GREATEST(updated_at + 1, ${sql.value(movedSkill.updatedAt)}) WHERE owner = ${sql.value(skill.owner)} AND id IN ${sql.in(files.map((file) => file.id))} RETURNING id, path`,
      );
      return {
        skill: movedSkill,
        files: rows.map((row) => ({
          id: String(row.id),
          path: String(row.path),
        })),
      };
    });
  } catch (error) {
    if (error instanceof SkillFolderConflictError || isUniqueViolation(error)) {
      return null;
    }
    throw error;
  }
  for (const file of [moved.skill, ...moved.files]) {
    emitResourceChange(file.id, file.path, skill.owner);
  }
  return moved.skill;
}

/**
 * The paths stored for `owner` under any spelling of `path`'s name
 * ("notes.md", "/notes.md", "//notes.md"): the exact spelling first, then the
 * one without leading "/". With `orgId`, a shared row from before
 * organizations counts only when that organization can see it.
 */
export async function resourceStoredSpellings(
  owner: string,
  path: string,
  options?: { orgId?: string | null },
): Promise<string[]> {
  await ensureTable();
  const { rows } = await getDbExec().execute(
    sql`SELECT path, owner, metadata FROM resources WHERE owner = ${sql.value(owner)} AND ${resourcePathNamedSql(sql`path`, [path])}`,
  );
  const name = canonicalResourcePath(path);
  const rank = (stored: string) =>
    stored === path ? 0 : stored === name ? 1 : 2;
  return rows
    .filter(
      (row) =>
        options?.orgId === undefined ||
        isLegacySharedResourceVisibleToOrganization(
          { owner: String(row.owner), metadata: nullableString(row.metadata) },
          options.orgId,
        ),
    )
    .map((row) => String(row.path))
    .sort((a, b) => rank(a) - rank(b) || a.length - b.length);
}

/**
 * Which of `paths` already hold something a resource stored for `owner`
 * would land on if it moved there. For a local workspace file
 * (`localFiles`), that's a file on disk, found the way a write finds it, so
 * a case-insensitive disk counts "Notes.md" as "notes.md", and a skill counts
 * in either skill root, whichever one the path spells. Otherwise it's a
 * row stored for that owner under any spelling of the path's name ("notes.md",
 * "/notes.md"), whatever its visibility. Unlike `resourceGetByPath`, it
 * leaves out organization rows and grants, which a move never lands on.
 * With `orgId`, a shared row from before organizations counts only when that
 * organization can see it, as `resourceGetByPath` reads it. With `holding`,
 * only rows that hold exactly that content and type count.
 */
export async function resourceStoredPathsTaken(
  owner: string,
  paths: readonly string[],
  options: {
    localFiles?: boolean;
    orgId?: string | null;
    holding?: { content: string; mimeType: string };
  } = {},
): Promise<Set<string>> {
  const candidates = [...new Set(paths)];
  const taken = new Set<string>();
  if (candidates.length === 0) return taken;
  if (options.localFiles) {
    for (const resourcePath of candidates) {
      if (await localWorkspaceResourceClash(resourcePath)) {
        taken.add(resourcePath);
      }
    }
    return taken;
  }
  await ensureTable();
  const { holding } = options;
  const named = resourcePathNamedSql(sql`path`, candidates);
  const { rows } = await getDbExec().execute(
    holding
      ? sql`SELECT path, owner, metadata FROM resources WHERE owner = ${sql.value(owner)} AND ${named} AND mime_type = ${sql.value(holding.mimeType)} AND content = ${sql.value(holding.content)}`
      : sql`SELECT path, owner, metadata FROM resources WHERE owner = ${sql.value(owner)} AND ${named}`,
  );
  for (const row of rows) {
    if (
      options.orgId !== undefined &&
      !isLegacySharedResourceVisibleToOrganization(
        { owner: String(row.owner), metadata: nullableString(row.metadata) },
        options.orgId,
      )
    ) {
      continue;
    }
    const name = canonicalResourcePath(String(row.path));
    for (const candidate of candidates) {
      if (canonicalResourcePath(candidate) === name) taken.add(candidate);
    }
  }
  return taken;
}
