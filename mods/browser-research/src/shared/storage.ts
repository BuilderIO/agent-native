import { normalizeHttpUrl, sanitizeSingleLine } from "./privacy.ts";
import { required } from "./required.ts";
import type {
  AnnotationReply,
  PageAnnotation,
  ReplyAuthorRole,
  ResearchStoreState,
  ResearchWorkspace,
  WorkspaceItem,
  WorkspaceItemKind,
  WorkspaceSummary,
} from "./types.ts";

export const STORAGE_KEY = "browserResearchStateV1" as const;

export interface KeyValueStorageArea {
  get(key: string): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
}

const DEFAULT_WORKSPACE_ID = "ws-default";

export function createInitialStoreState(
  now = new Date().toISOString(),
): ResearchStoreState {
  return {
    schemaVersion: 1,
    activeWorkspaceId: DEFAULT_WORKSPACE_ID,
    workspaces: [
      {
        id: DEFAULT_WORKSPACE_ID,
        name: "General Research",
        description: "Explicitly saved notes, selections, and pages.",
        createdAt: now,
        updatedAt: now,
      },
    ],
    annotations: [],
    workspaceItems: [],
    workspaceSummaries: [],
    nativeConnectOptIn: false,
  };
}

function makeId(prefix: string): string {
  const rand =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().slice(0, 12)
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  return `${prefix}-${rand}`;
}

export function coerceStoreState(raw: unknown): ResearchStoreState {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return createInitialStoreState();
  }
  const obj = raw as Record<string, unknown>;
  const fallback = createInitialStoreState();
  const workspaces =
    Array.isArray(obj.workspaces) && obj.workspaces.length > 0
      ? (obj.workspaces as ResearchWorkspace[])
      : fallback.workspaces;
  const activeId =
    typeof obj.activeWorkspaceId === "string" &&
    workspaces.some((w) => w.id === obj.activeWorkspaceId)
      ? obj.activeWorkspaceId
      : required(workspaces[0]).id;

  return {
    schemaVersion: 1,
    activeWorkspaceId: activeId,
    workspaces,
    annotations: Array.isArray(obj.annotations)
      ? (obj.annotations as PageAnnotation[])
      : [],
    workspaceItems: Array.isArray(obj.workspaceItems)
      ? (obj.workspaceItems as WorkspaceItem[])
      : [],
    workspaceSummaries: Array.isArray(obj.workspaceSummaries)
      ? (obj.workspaceSummaries as WorkspaceSummary[])
      : [],
    nativeConnectOptIn: Boolean(obj.nativeConnectOptIn),
  };
}

export class ResearchRepository {
  readonly #storage: KeyValueStorageArea;

  constructor(storage: KeyValueStorageArea) {
    this.#storage = storage;
  }

  async load(): Promise<ResearchStoreState> {
    const result = await this.#storage.get(STORAGE_KEY);
    return coerceStoreState(result[STORAGE_KEY]);
  }

  async save(state: ResearchStoreState): Promise<ResearchStoreState> {
    await this.#storage.set({ [STORAGE_KEY]: state });
    return state;
  }

  async setNativeConnectOptIn(enabled: boolean): Promise<ResearchStoreState> {
    const state = await this.load();
    return this.save({ ...state, nativeConnectOptIn: enabled });
  }

  async createWorkspace(
    name: string,
    description = "",
  ): Promise<{
    readonly state: ResearchStoreState;
    readonly workspace: ResearchWorkspace;
  }> {
    const cleanName = sanitizeSingleLine(name, 64);
    if (!cleanName) {
      throw new Error("Workspace name cannot be empty.");
    }
    const state = await this.load();
    const now = new Date().toISOString();
    const workspace: ResearchWorkspace = {
      id: makeId("ws"),
      name: cleanName,
      description: sanitizeSingleLine(description, 200),
      createdAt: now,
      updatedAt: now,
    };
    const next = await this.save({
      ...state,
      activeWorkspaceId: workspace.id,
      workspaces: [...state.workspaces, workspace],
    });
    return { state: next, workspace };
  }

  async setActiveWorkspace(workspaceId: string): Promise<ResearchStoreState> {
    const state = await this.load();
    if (!state.workspaces.some((w) => w.id === workspaceId)) {
      throw new Error(`Unknown workspace "${workspaceId}".`);
    }
    return this.save({ ...state, activeWorkspaceId: workspaceId });
  }

  async renameWorkspace(
    workspaceId: string,
    newName: string,
  ): Promise<ResearchStoreState> {
    const cleanName = sanitizeSingleLine(newName, 64);
    if (!cleanName) {
      throw new Error("Workspace name cannot be empty.");
    }
    const state = await this.load();
    const now = new Date().toISOString();
    return this.save({
      ...state,
      workspaces: state.workspaces.map((w) =>
        w.id === workspaceId ? { ...w, name: cleanName, updatedAt: now } : w,
      ),
    });
  }

  async deleteWorkspace(workspaceId: string): Promise<ResearchStoreState> {
    const state = await this.load();
    if (state.workspaces.length <= 1) {
      throw new Error("Cannot delete the last remaining workspace.");
    }
    const remaining = state.workspaces.filter((w) => w.id !== workspaceId);
    const activeWorkspaceId =
      state.activeWorkspaceId === workspaceId
        ? required(remaining[0]).id
        : state.activeWorkspaceId;
    return this.save({
      ...state,
      activeWorkspaceId,
      workspaces: remaining,
      workspaceItems: state.workspaceItems.filter(
        (item) => item.workspaceId !== workspaceId,
      ),
      workspaceSummaries: state.workspaceSummaries.filter(
        (sum) => sum.workspaceId !== workspaceId,
      ),
      annotations: state.annotations.map((ann) =>
        ann.workspaceId === workspaceId ? { ...ann, workspaceId: null } : ann,
      ),
    });
  }

  async addAnnotation(input: {
    readonly pageUrl: string;
    readonly pageTitle: string;
    readonly quote: string;
    readonly prefix?: string;
    readonly suffix?: string;
    readonly heading?: string;
    readonly note: string;
    readonly workspaceId: string | null;
  }): Promise<{
    readonly state: ResearchStoreState;
    readonly annotation: PageAnnotation;
  }> {
    const quote = input.quote.trim();
    const note = input.note.trim();
    if (!quote && !note) {
      throw new Error(
        "Add selected text or a note before saving an annotation.",
      );
    }
    const normalizedUrl =
      normalizeHttpUrl(input.pageUrl) ?? input.pageUrl.trim();
    if (!normalizedUrl) {
      throw new Error("A page URL is required for page annotations.");
    }
    const state = await this.load();
    const now = new Date().toISOString();
    const annotation: PageAnnotation = {
      id: makeId("ann"),
      pageUrl: input.pageUrl.trim(),
      normalizedUrl,
      pageTitle: sanitizeSingleLine(input.pageTitle || normalizedUrl, 180),
      quote,
      prefix: (input.prefix ?? "").slice(0, 80),
      suffix: (input.suffix ?? "").slice(0, 80),
      heading: sanitizeSingleLine(input.heading ?? "", 120),
      note,
      workspaceId: input.workspaceId,
      resolved: false,
      createdAt: now,
      updatedAt: now,
      replies: [],
    };
    const next = await this.save({
      ...state,
      annotations: [annotation, ...state.annotations],
    });
    return { state: next, annotation };
  }

  async addAnnotationReply(
    annotationId: string,
    input: {
      readonly role: ReplyAuthorRole;
      readonly text: string;
      readonly sourceLabel?: string;
    },
  ): Promise<{
    readonly state: ResearchStoreState;
    readonly reply: AnnotationReply;
  }> {
    const text = input.text.trim();
    if (!text) {
      throw new Error("Reply text cannot be empty.");
    }
    const state = await this.load();
    const target = state.annotations.find((a) => a.id === annotationId);
    if (!target) {
      throw new Error(`Annotation "${annotationId}" not found.`);
    }
    const now = new Date().toISOString();
    const reply: AnnotationReply = {
      id: makeId("rep"),
      role: input.role,
      text,
      createdAt: now,
      ...(input.sourceLabel ? { sourceLabel: input.sourceLabel } : {}),
    };
    const next = await this.save({
      ...state,
      annotations: state.annotations.map((ann) =>
        ann.id === annotationId
          ? { ...ann, updatedAt: now, replies: [...ann.replies, reply] }
          : ann,
      ),
    });
    return { state: next, reply };
  }

  async toggleAnnotationResolved(
    annotationId: string,
  ): Promise<ResearchStoreState> {
    const state = await this.load();
    const now = new Date().toISOString();
    return this.save({
      ...state,
      annotations: state.annotations.map((ann) =>
        ann.id === annotationId
          ? { ...ann, resolved: !ann.resolved, updatedAt: now }
          : ann,
      ),
    });
  }

  async deleteAnnotation(annotationId: string): Promise<ResearchStoreState> {
    const state = await this.load();
    return this.save({
      ...state,
      annotations: state.annotations.filter((ann) => ann.id !== annotationId),
    });
  }

  async deleteAnnotationReply(
    annotationId: string,
    replyId: string,
  ): Promise<ResearchStoreState> {
    const state = await this.load();
    const now = new Date().toISOString();
    return this.save({
      ...state,
      annotations: state.annotations.map((ann) =>
        ann.id === annotationId
          ? {
              ...ann,
              updatedAt: now,
              replies: ann.replies.filter((rep) => rep.id !== replyId),
            }
          : ann,
      ),
    });
  }

  async addWorkspaceItem(input: {
    readonly workspaceId: string;
    readonly kind: WorkspaceItemKind;
    readonly title: string;
    readonly quote?: string;
    readonly url?: string;
    readonly text: string;
    readonly answer?: string;
  }): Promise<{
    readonly state: ResearchStoreState;
    readonly item: WorkspaceItem;
  }> {
    const state = await this.load();
    if (!state.workspaces.some((w) => w.id === input.workspaceId)) {
      throw new Error(`Unknown workspace "${input.workspaceId}".`);
    }
    const title = sanitizeSingleLine(input.title, 160);
    const text = input.text.trim();
    if (!title && !text) {
      throw new Error(
        "Provide a title or note before saving to the workspace.",
      );
    }
    const safeUrl = input.url
      ? (normalizeHttpUrl(input.url) ?? undefined)
      : undefined;
    const item: WorkspaceItem = {
      id: makeId("item"),
      workspaceId: input.workspaceId,
      kind: input.kind,
      title: title || "Saved item",
      ...(input.quote?.trim() ? { quote: input.quote.trim() } : {}),
      ...(safeUrl ? { url: safeUrl } : {}),
      text,
      ...(input.answer?.trim() ? { answer: input.answer.trim() } : {}),
      createdAt: new Date().toISOString(),
    };
    const next = await this.save({
      ...state,
      workspaceItems: [item, ...state.workspaceItems],
    });
    return { state: next, item };
  }

  async deleteWorkspaceItem(itemId: string): Promise<ResearchStoreState> {
    const state = await this.load();
    return this.save({
      ...state,
      workspaceItems: state.workspaceItems.filter((item) => item.id !== itemId),
    });
  }

  async addWorkspaceSummary(input: {
    readonly workspaceId: string;
    readonly prompt: string;
    readonly text: string;
    readonly includedItemIds: readonly string[];
    readonly sourceLabel: string;
  }): Promise<{
    readonly state: ResearchStoreState;
    readonly summary: WorkspaceSummary;
  }> {
    const text = input.text.trim();
    if (!text) {
      throw new Error("Summary text cannot be empty.");
    }
    const state = await this.load();
    const summary: WorkspaceSummary = {
      id: makeId("sum"),
      workspaceId: input.workspaceId,
      prompt: input.prompt.trim(),
      text,
      includedItemIds: [...input.includedItemIds],
      sourceLabel: sanitizeSingleLine(input.sourceLabel, 64) || "Local",
      createdAt: new Date().toISOString(),
    };
    const next = await this.save({
      ...state,
      workspaceSummaries: [summary, ...state.workspaceSummaries],
    });
    return { state: next, summary };
  }

  async deleteWorkspaceSummary(summaryId: string): Promise<ResearchStoreState> {
    const state = await this.load();
    return this.save({
      ...state,
      workspaceSummaries: state.workspaceSummaries.filter(
        (sum) => sum.id !== summaryId,
      ),
    });
  }
}

export function exportWorkspaceMarkdown(
  workspace: ResearchWorkspace,
  items: readonly WorkspaceItem[],
  annotations: readonly PageAnnotation[],
  summaries: readonly WorkspaceSummary[],
): string {
  const lines: string[] = [`# ${workspace.name}`];
  if (workspace.description) {
    lines.push("", workspace.description);
  }

  if (summaries.length > 0) {
    lines.push("", "## Summaries");
    for (const summary of summaries) {
      lines.push(
        "",
        `### ${summary.sourceLabel} (${summary.createdAt})`,
        summary.text,
      );
    }
  }

  if (annotations.length > 0) {
    lines.push("", "## Page Annotations");
    for (const ann of annotations) {
      lines.push("", `### ${ann.pageTitle}`, `URL: ${ann.pageUrl}`);
      if (ann.quote) lines.push(`> ${ann.quote}`);
      if (ann.note) lines.push("", ann.note);
      for (const reply of ann.replies) {
        lines.push(`- **${reply.role}**: ${reply.text}`);
      }
    }
  }

  if (items.length > 0) {
    lines.push("", "## Saved Items");
    for (const item of items) {
      lines.push("", `### [${item.kind}] ${item.title}`);
      if (item.url) lines.push(`URL: ${item.url}`);
      if (item.quote) lines.push(`> ${item.quote}`);
      if (item.text) lines.push("", item.text);
      if (item.answer) lines.push("", `**Reply:** ${item.answer}`);
    }
  }

  return lines.join("\n").trim() + "\n";
}
