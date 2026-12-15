import {
  keepPreviousData,
  useQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";

import type {
  CustomAgentProfile,
  RemoteAgentManifest,
  ResourceKind as StoredResourceKind,
  SkillMetadata,
} from "../../resources/metadata.js";
import type {
  SkillImportAdded,
  SkillImportPreview,
  SkillImportRequest,
  SkillImportSource,
} from "../../resources/skill-import.js";
import { agentNativePath } from "../api-path.js";
import { callActionWithRetry, useActionMutation } from "../use-action.js";
import { useChangeVersion } from "../use-change-version.js";
import {
  mcpBuiltinVirtualId,
  type BuiltinCapability,
} from "./use-builtin-capabilities.js";
import type { McpServer } from "./use-mcp-servers.js";

export type { SkillImportAdded, SkillImportPreview, SkillImportSource };

export type ResourceKind = StoredResourceKind | "mcp-server" | "mcp-builtin";

export interface Resource {
  id: string;
  path: string;
  owner: string;
  inheritedFromAppDefault?: true;
  content: string;
  mimeType: string;
  size: number;
  createdAt: number;
  updatedAt: number;
  createdBy: "user" | "agent" | "system";
  visibility: "workspace" | "agent_scratch";
  threadId: string | null;
  runId: string | null;
  expiresAt: number | null;
  metadata: string | null;
  /**
   * The content's revision, from a read or save of this resource. Send it back
   * as `expectedRevision` so the save can't write over newer content. Binary
   * resources have none.
   */
  revision?: string;
}

export interface ResourceMeta {
  id: string;
  path: string;
  owner: string;
  inheritedFromAppDefault?: true;
  mimeType: string;
  size: number;
  createdAt: number;
  updatedAt: number;
  createdBy: "user" | "agent" | "system";
  visibility: "workspace" | "agent_scratch";
  threadId: string | null;
  runId: string | null;
  expiresAt: number | null;
  metadata: string | null;
}

export interface JobMetadata {
  schedule?: string;
  scheduleDescription?: string;
  enabled?: boolean;
  lastStatus?: "success" | "error" | "running" | "skipped";
  lastRun?: string;
  nextRun?: string;
}

export interface TreeNode {
  name: string;
  path: string;
  type: "file" | "folder";
  kind?: ResourceKind;
  children?: TreeNode[];
  resource?: ResourceMeta;
  jobMeta?: JobMetadata;
  skillMeta?: SkillMetadata;
  agentMeta?: CustomAgentProfile;
  remoteAgentMeta?: RemoteAgentManifest;
  mcpServerMeta?: McpServer;
  mcpBuiltinMeta?: BuiltinCapability & {
    scope: "user" | "org";
    scopeEnabled: boolean;
  };
}

export type ResourceScope = "personal" | "shared" | "workspace" | "all";
export type EffectiveResourceScope = "workspace" | "shared" | "personal";

export interface EffectiveResourceLayer {
  scope: EffectiveResourceScope;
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
  effectiveScope: EffectiveResourceScope | null;
  layers: EffectiveResourceLayer[];
}

export function withMcpServersFolder(
  tree: TreeNode[],
  servers: McpServer[],
  opts?: {
    alwaysShow?: boolean;
    builtins?: Array<{
      capability: BuiltinCapability;
      scope: "user" | "org";
    }>;
  },
): TreeNode[] {
  const alwaysShow = opts?.alwaysShow ?? false;
  const builtins = opts?.builtins ?? [];
  if (servers.length === 0 && builtins.length === 0 && !alwaysShow) {
    return tree;
  }

  const filtered = tree.filter(
    (n) => !(n.type === "folder" && n.name === "mcp-servers"),
  );

  const children: TreeNode[] = servers.map((s) => {
    const virtualId = `mcp:${s.scope}:${s.id}`;
    const path = `mcp-servers/${s.name}.json`;
    return {
      name: `${s.name}.json`,
      path,
      type: "file",
      kind: "mcp-server",
      mcpServerMeta: s,
      resource: {
        id: virtualId,
        path,
        owner: s.scope,
        mimeType: "application/json",
        size: 0,
        createdAt: s.createdAt,
        updatedAt: s.createdAt,
        createdBy: "system",
        visibility: "workspace",
        threadId: null,
        runId: null,
        expiresAt: null,
        metadata: null,
      },
    };
  });

  const now = Date.now();
  for (const { capability, scope } of builtins) {
    const scopeEnabled = capability.enabled[scope];
    const virtualId = mcpBuiltinVirtualId(scope, capability.id);
    const path = `mcp-servers/${capability.id}.json`;
    children.push({
      name: `${capability.name}.json`,
      path,
      type: "file",
      kind: "mcp-builtin",
      mcpBuiltinMeta: { ...capability, scope, scopeEnabled },
      resource: {
        id: virtualId,
        path,
        owner: scope,
        mimeType: "application/json",
        size: 0,
        createdAt: 0,
        updatedAt: scopeEnabled ? now : 0,
        createdBy: "system",
        visibility: "workspace",
        threadId: null,
        runId: null,
        expiresAt: null,
        metadata: null,
      },
    });
  }

  children.sort((a, b) => a.name.localeCompare(b.name));

  const folder: TreeNode = {
    name: "mcp-servers",
    path: "mcp-servers",
    type: "folder",
    children,
  };

  const foldersFirst: TreeNode[] = [];
  const files: TreeNode[] = [];
  for (const n of filtered) {
    (n.type === "folder" ? foldersFirst : files).push(n);
  }
  foldersFirst.push(folder);
  foldersFirst.sort((a, b) => a.name.localeCompare(b.name));
  return [...foldersFirst, ...files];
}

function isTopLevelAgentScratchNode(node: TreeNode): boolean {
  return (
    node.resource?.visibility === "agent_scratch" ||
    (node.type === "folder" &&
      (node.name === "scratch" ||
        node.name === "scripts" ||
        node.name === "tasks"))
  );
}

export function withAgentScratchFolder(
  tree: TreeNode[],
  opts?: { show?: boolean },
): TreeNode[] {
  const show = opts?.show ?? true;
  const scratch: TreeNode[] = [];
  const rest: TreeNode[] = [];
  for (const n of tree) {
    if (isTopLevelAgentScratchNode(n)) {
      scratch.push(n);
    } else {
      rest.push(n);
    }
  }
  if (!show) return rest;
  if (scratch.length === 0) return tree;
  const folder: TreeNode = {
    name: "agent-scratch",
    path: "agent-scratch",
    type: "folder",
    children: scratch,
  };
  const folders: TreeNode[] = [];
  const files: TreeNode[] = [];
  for (const n of rest) {
    (n.type === "folder" ? folders : files).push(n);
  }
  folders.push(folder);
  folders.sort((a, b) => a.name.localeCompare(b.name));
  return [...folders, ...files];
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch ${url}: ${res.statusText}`);
  return res.json();
}

export function resourceDownloadUrl(id: string, format?: "skill-zip"): string {
  return agentNativePath(
    `/_agent-native/resources/${encodeURIComponent(id)}?download=${format ?? "1"}`,
  );
}

// Agent resource tools (save-memory, resources write) reach the client only as
// `action` change events; folding that counter into the key is what makes an
// agent's write show up without a reload.
export function useResources(
  scope: ResourceScope = "personal",
  opts?: { prefix?: string; enabled?: boolean; cacheScope?: string },
) {
  const query = new URLSearchParams({ scope });
  if (opts?.prefix) query.set("prefix", opts.prefix);
  const agentWrites = useChangeVersion("action");
  return useQuery<ResourceMeta[]>({
    queryKey: [
      "resources",
      "list",
      scope,
      agentWrites,
      opts?.prefix,
      opts?.cacheScope,
    ],
    enabled: opts?.enabled,
    placeholderData:
      opts?.cacheScope === undefined ? keepPreviousData : undefined,
    queryFn: async () => {
      const data = await fetchJson<{ resources: ResourceMeta[] }>(
        agentNativePath(`/_agent-native/resources?${query.toString()}`),
      );
      return data.resources ?? [];
    },
  });
}

export function useResourceTree(
  scope: ResourceScope = "personal",
  opts?: { includeAgentScratch?: boolean; seedDefaults?: boolean },
) {
  const agentWrites = useChangeVersion("action");
  return useQuery<TreeNode[]>({
    queryKey: [
      "resources",
      "tree",
      scope,
      opts?.includeAgentScratch ?? false,
      agentWrites,
      opts?.seedDefaults ?? true,
    ],
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const query = new URLSearchParams({ scope });
      if (opts?.includeAgentScratch) query.set("includeAgentScratch", "true");
      if (opts?.seedDefaults === false) query.set("seedDefaults", "false");
      const data = await fetchJson<{ tree: TreeNode[] }>(
        agentNativePath(`/_agent-native/resources/tree?${query.toString()}`),
      );
      return data.tree ?? [];
    },
  });
}

export function useResource(id: string | null) {
  return useQuery<Resource>({
    queryKey: ["resource", id],
    queryFn: () => fetchJson(agentNativePath(`/_agent-native/resources/${id}`)),
    enabled: !!id,
  });
}

export function useEffectiveResourceContext(path: string | null) {
  return useQuery<EffectiveResourceContext>({
    queryKey: ["resources", "effective", path],
    queryFn: async () => {
      const query = new URLSearchParams({ path: path ?? "" });
      return fetchJson<EffectiveResourceContext>(
        agentNativePath(`/_agent-native/resources/effective?${query}`),
      );
    },
    enabled: !!path,
  });
}

export function useCreateResource() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: {
      path: string;
      content?: string;
      mimeType?: string;
      shared?: boolean;
      uniqueSkillPath?: boolean;
      uniquePath?: boolean;
      ifNotExists?: boolean;
    }) => {
      const res = await fetch(agentNativePath("/_agent-native/resources"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        throw await resourceWriteError(res, `Create failed: ${res.statusText}`);
      }
      return res.json() as Promise<Resource>;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["resources"] });
    },
  });
}

/**
 * The error for a resource write that came back not ok. It keeps the status
 * and, when the server explains a refusal (a rename onto a taken name, say),
 * its message, `errorCode` and `details`, so the write-failure toast shows the
 * message and `isNameTaken` finds the free name.
 */
export async function resourceWriteError(
  res: Response,
  fallback: string,
): Promise<Error> {
  // coercion-ok: a body that isn't JSON has no message to keep; the error still says what failed through `fallback` and the status.
  const body = (await res.json().catch(() => null)) as {
    error?: unknown;
    message?: unknown;
    unhandled?: unknown;
    errorCode?: unknown;
    details?: unknown;
  } | null;
  const message =
    typeof body?.error === "string"
      ? body.error
      : body?.unhandled !== true && typeof body?.message === "string"
        ? body.message
        : undefined;
  return Object.assign(new Error(message ?? fallback), {
    status: res.status,
    ...(message !== undefined && res.status < 500
      ? { actionMessage: message }
      : {}),
    ...(typeof body?.errorCode === "string"
      ? { errorCode: body.errorCode }
      : {}),
    ...(body?.details !== undefined ? { details: body.details } : {}),
  });
}

export function useUpdateResource() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      ...body
    }: {
      id: string;
      content?: string;
      path?: string;
      restoreSkill?: boolean;
      mimeType?: string;
      /**
       * The `revision` the new content was edited from. If someone saved other
       * content since, the update throws a save conflict (`isSaveConflict`)
       * with what's there now, and nothing is written.
       */
      expectedRevision?: string | undefined;
    }) => {
      const res = await fetch(
        agentNativePath(`/_agent-native/resources/${id}`),
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
      );
      if (!res.ok) {
        throw await resourceWriteError(res, `Update failed: ${res.statusText}`);
      }
      return res.json() as Promise<Resource>;
    },
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: ["resources"] });
      void queryClient.invalidateQueries({
        queryKey: ["resource", variables.id],
      });
    },
  });
}

/**
 * Deletes one resource by id. `skillFolder` deletes a skill with every file in
 * its folder when the id is its `SKILL.md`, and `trashSkill` moves the same
 * files to Trash instead.
 */
export function useDeleteResource(opts?: {
  trashSkill?: boolean;
  skillFolder?: boolean;
}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(
        agentNativePath(
          `/_agent-native/resources/${id}${
            opts?.trashSkill
              ? "?trashSkill=true"
              : opts?.skillFolder
                ? "?skillFolder=true"
                : ""
          }`,
        ),
        {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
        },
      );
      if (!res.ok) {
        throw await resourceWriteError(res, `Delete failed: ${res.statusText}`);
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["resources"] });
    },
  });
}

export type ResourcePackExportScope =
  | "personal"
  | "organization"
  | "workspace"
  | "accessible";

export function resourcePackScopeFromPanel(
  scope: ResourceScope,
): ResourcePackExportScope {
  if (scope === "shared") return "organization";
  if (scope === "all") return "accessible";
  return scope;
}

export function resourcePackDownloadFilename(exportedAt = Date.now()): string {
  return `agent-resource-pack-${exportedAt}.json`;
}

export function downloadResourcePackJson(
  pack: unknown,
  filename = resourcePackDownloadFilename(),
): void {
  const blob = new Blob([JSON.stringify(pack, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function useExportResourcePack() {
  return useMutation({
    mutationFn: (params: {
      scope?: ResourcePackExportScope;
      prefix?: string;
    }) =>
      callActionWithRetry<{ pack: unknown }>("export-resource-pack", params, {
        method: "GET",
      }),
  });
}

// A gateway's own error page carries no message, and HTTP/2 sends no status
// text, so name the status. The Add skill box words a 504 itself.
export function skillImportFailure(
  res: Pick<Response, "status" | "statusText">,
): string {
  return `Skill import failed (HTTP ${res.status}${res.statusText ? ` ${res.statusText}` : ""}).`;
}

async function postSkillImport<T>(body: SkillImportRequest): Promise<T> {
  const res = await fetch(
    agentNativePath("/_agent-native/resources/skills-import"),
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
  );
  if (!res.ok) {
    throw await resourceWriteError(res, skillImportFailure(res));
  }
  return res.json() as Promise<T>;
}

export function useSkillImport() {
  const queryClient = useQueryClient();
  const preview = useMutation({
    mutationFn: (source: SkillImportSource) =>
      postSkillImport<SkillImportPreview>({ mode: "preview", source }),
  });
  const add = useMutation({
    mutationFn: (input: Omit<SkillImportRequest, "mode">) =>
      postSkillImport<{ added: SkillImportAdded[] }>({
        mode: "add",
        ...input,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["resources"] });
    },
  });
  return { preview, add };
}

export function useImportResourcePack() {
  const queryClient = useQueryClient();
  return useActionMutation("import-resource-pack", {
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["resources"] });
    },
  });
}
