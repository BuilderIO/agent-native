import {
  useActionQuery,
  useActionMutation,
} from "@agent-native/core/client/hooks";
import type {
  ContentDatabaseItem,
  ContentDatabaseItemComments,
} from "@shared/api";
import type { CommentAnchorBlockType } from "@shared/comment-block-anchor";
import type { CommentImage } from "@shared/comment-images";
import {
  isT3AgentMention,
  parseCommentMentions,
  type CommentMention,
} from "@shared/comment-mentions";
import { useQueryClient, type Query } from "@tanstack/react-query";

import { useContentActionMutation } from "./use-content-action-mutation";

export type { CommentMention };

export interface CommentMutationState {
  operationId: string;
  kind: "create" | "edit" | "resolve";
  status: "pending" | "error";
  error?: Error;
  ambiguous?: boolean;
}

export interface CommentReaction {
  reaction: string;
  count: number;
  reactedByMe: boolean;
}

export interface Comment {
  id: string;
  document_id: string;
  thread_id: string;
  parent_id: string | null;
  content: string;
  quoted_text: string | null;
  anchor_prefix: string | null;
  anchor_suffix: string | null;
  anchor_start_offset: number | null;
  /** Set on the root of a thread about one Property value. */
  property_id?: string | null;
  /** The Property's name and value when the thread started. */
  property_name?: string | null;
  property_value?: string | null;
  /**
   * The Collection that owns property_id, on a comment not yet saved, so
   * retrying it targets the same Collection's Property. Saved rows omit it.
   */
  property_database_id?: string | null;
  /**
   * The Blocks field tab the thread sits in; null or absent is the page body.
   * Replies carry their root's field.
   */
  field_id?: string | null;
  /** The field's name when the thread started. */
  field_name?: string | null;
  /** Set on the root of a thread about a whole block, such as a video. */
  block_id?: string | null;
  block_type?: string | null;
  mentions: CommentMention[];
  attachments?: CommentImage[];
  author_email: string;
  author_name: string | null;
  actorKind?: "human" | "agent" | null;
  resolved: number;
  created_at: string;
  updated_at: string;
  notion_comment_id: string | null;
  submission_source?: string | null;
  submission_run_id?: string | null;
  /** The agent conversation whose run wrote this comment. */
  submission_thread_id?: string | null;
  /** Emoji reactions in first-reacted order. */
  reactions?: CommentReaction[];
  author_model?: string | null;
  /** The thinking effort the writing run resolved, when one was recorded. */
  author_effort?: string | null;
  /** The MCP host, such as `claude-code`, an outside agent posted it from. */
  author_client?: string | null;
  mutation?: CommentMutationState;
}

/** What a Property thread targets, as it was when the thread started. */
export interface CommentThreadProperty {
  propertyId: string;
  propertyName: string | null;
  propertyValue: string | null;
}

/** The Blocks field tab a thread sits in, when it isn't the page body. */
export interface CommentThreadField {
  fieldId: string;
  /** The field's name when the thread started; null until the save lands. */
  fieldName: string | null;
}

/** The block a thread is about as a whole, in place of quoted text. */
export interface CommentThreadBlock {
  blockId: string;
  blockType: string;
}

/**
 * A thread on a Clip placed in the page, saved in Clips rather than with the
 * page's own comments.
 */
export interface CommentThreadClip {
  recordingId: string;
  /** The thread's id in Clips. */
  threadId: string;
  /** The moment of the Clip's video the thread is at. */
  videoTimestampMs: number;
  /** Clips takes replies on this Clip from the reader. */
  canComment: boolean;
  /** Clips lets the reader resolve it: they wrote it, or own the Clip. */
  canResolve: boolean;
  /** Its replies in Clips, which can be more than the list brought. */
  replyCount: number;
}

export interface CommentThread {
  threadId: string;
  quotedText: string | null;
  prefix: string | null;
  suffix: string | null;
  startOffset: number | null;
  /** Set when the thread is about one Property value, not body text. */
  property?: CommentThreadProperty | null;
  /** Set when the thread is in a Blocks field tab other than the body. */
  field?: CommentThreadField | null;
  block?: CommentThreadBlock | null;
  clip?: CommentThreadClip | null;
  resolved: boolean;
  comments: Comment[];
}

type CommentListResponse = { comments: Comment[] } | Comment[];
type CommentQueryKey = readonly [
  "action",
  "list-comments",
  { documentId: string },
];

interface MutationContext {
  operationId: string;
  queryKey: CommentQueryKey;
}

interface CreateMutationContext extends MutationContext {
  temporaryId: string;
  rowCommentCounts: RowCommentCounts | null;
}

interface UpdateMutationContext extends MutationContext {
  before: Map<string, Comment>;
  rowCommentCounts: RowCommentCounts | null;
}

export interface CreateCommentVariables {
  clientOperationId?: string;
  documentId: string;
  content: string;
  threadId?: string;
  parentId?: string | undefined;
  quotedText?: string | undefined;
  anchorPrefix?: string | undefined;
  anchorSuffix?: string | undefined;
  anchorStartOffset?: number | undefined;
  /** Starts a thread on this Property instead of on quoted text. */
  propertyId?: string;
  /** The Collection that owns propertyId. */
  databaseId?: string | undefined;
  /** Starts a thread in this Blocks field's tab instead of the body. */
  fieldId?: string;
  /** Starts a thread on this whole block instead of on quoted text. */
  blockId?: string;
  blockType?: CommentAnchorBlockType;
  mentions?: string | undefined;
  attachments?: CommentImage[] | undefined;
}

export interface EditCommentVariables {
  id: string;
  documentId: string;
  content: string;
  mentions?: string;
  attachments?: CommentImage[];
}

export interface ResolveCommentVariables {
  id: string;
  documentId: string;
  resolved?: boolean;
}

export interface CommentAuthor {
  email?: string | null;
  name?: string | null;
}

type ActiveCommentOperation =
  | {
      operationId: string;
      sequence: number;
      kind: "create";
      status: "pending" | "error";
      error?: Error;
      ambiguous?: boolean;
      comment: Comment;
    }
  | {
      operationId: string;
      sequence: number;
      kind: "edit";
      status: "pending" | "error";
      error?: Error;
      targetId: string;
      content: string;
      mentions?: CommentMention[];
      attachments?: CommentImage[];
    }
  | {
      operationId: string;
      sequence: number;
      kind: "resolve";
      status: "pending" | "error";
      error?: Error;
      targetIds: string[];
      resolved: number;
    };

const operationsByClient = new WeakMap<
  object,
  Map<string, Map<string, ActiveCommentOperation>>
>();
let nextOperationSequence = 1;

function documentOperations(
  queryClient: ReturnType<typeof useQueryClient>,
  documentId: string,
): Map<string, ActiveCommentOperation> {
  let byDocument = operationsByClient.get(queryClient);
  if (!byDocument) {
    byDocument = new Map();
    operationsByClient.set(queryClient, byDocument);
  }
  let operations = byDocument.get(documentId);
  if (!operations) {
    operations = new Map();
    byDocument.set(documentId, operations);
  }
  return operations;
}

/**
 * A new comment whose save went unanswered, kept in this browser so that a
 * reload still shows it, with its check, until the check or a retry settles
 * it. A reply isn't kept here: its draft comes back holding the same key.
 */
interface StoredUnconfirmedComment {
  operationId: string;
  /** Who sent it, lowercased: only they get it back. */
  email: string;
  comment: Comment;
}

interface StoredUnconfirmedComments {
  version: 1;
  comments: StoredUnconfirmedComment[];
}

const UNCONFIRMED_COMMENTS_VERSION = 1;
const MAX_UNCONFIRMED_COMMENTS = 20;

export function unconfirmedCommentsStorageKey(documentId: string) {
  return `content-unconfirmed-comments:${JSON.stringify({ version: UNCONFIRMED_COMMENTS_VERSION, documentId })}`;
}

function browserStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function isStoredUnconfirmedComment(
  value: unknown,
  documentId: string,
): value is StoredUnconfirmedComment {
  if (!value || typeof value !== "object") return false;
  const entry = value as Partial<StoredUnconfirmedComment>;
  const comment = entry.comment as Partial<Comment> | undefined;
  return (
    typeof entry.operationId === "string" &&
    typeof entry.email === "string" &&
    !!comment &&
    typeof comment === "object" &&
    comment.id === `optimistic-${entry.operationId}` &&
    comment.thread_id === comment.id &&
    comment.document_id === documentId &&
    comment.parent_id === null &&
    typeof comment.content === "string" &&
    Array.isArray(comment.mentions)
  );
}

function readUnconfirmedComments(
  documentId: string,
): StoredUnconfirmedComment[] {
  const storage = browserStorage();
  if (!storage) return [];
  try {
    const raw = storage.getItem(unconfirmedCommentsStorageKey(documentId));
    if (raw === null) return [];
    const parsed = JSON.parse(raw) as Partial<StoredUnconfirmedComments>;
    if (
      parsed.version !== UNCONFIRMED_COMMENTS_VERSION ||
      !Array.isArray(parsed.comments)
    ) {
      return [];
    }
    return parsed.comments.filter((entry) =>
      isStoredUnconfirmedComment(entry, documentId),
    );
  } catch {
    return [];
  }
}

function writeUnconfirmedComments(
  documentId: string,
  comments: StoredUnconfirmedComment[],
) {
  const storage = browserStorage();
  if (!storage) return;
  const key = unconfirmedCommentsStorageKey(documentId);
  try {
    if (comments.length === 0) {
      storage.removeItem(key);
      return;
    }
    const record: StoredUnconfirmedComments = {
      version: UNCONFIRMED_COMMENTS_VERSION,
      comments: comments.slice(-MAX_UNCONFIRMED_COMMENTS),
    };
    storage.setItem(key, JSON.stringify(record));
  } catch {
    // Storage that is full or blocked keeps the comment for this visit only.
  }
}

function rememberUnconfirmedComment(
  operation: Extract<ActiveCommentOperation, { kind: "create" }>,
  email: string | null | undefined,
) {
  const author = email?.trim().toLowerCase();
  const { mutation: _mutation, ...comment } = operation.comment;
  if (!author || comment.parent_id !== null) return;
  writeUnconfirmedComments(comment.document_id, [
    ...readUnconfirmedComments(comment.document_id).filter(
      (entry) => entry.operationId !== operation.operationId,
    ),
    { operationId: operation.operationId, email: author, comment },
  ]);
}

function forgetUnconfirmedComment(documentId: string, operationId: string) {
  const stored = readUnconfirmedComments(documentId);
  if (!stored.some((entry) => entry.operationId === operationId)) return;
  writeUnconfirmedComments(
    documentId,
    stored.filter((entry) => entry.operationId !== operationId),
  );
}

const recoveredByClient = new WeakMap<object, Set<string>>();

/**
 * Puts back the new comments this person sent from this browser whose save
 * was still unanswered when the page last closed, each waiting on its check
 * as it was. Runs once per document and person for a query client.
 */
function recoverUnconfirmedComments(
  queryClient: ReturnType<typeof useQueryClient>,
  documentId: string,
  email: string | null | undefined,
) {
  const author = email?.trim().toLowerCase();
  if (!author) return;
  let recovered = recoveredByClient.get(queryClient);
  if (!recovered) {
    recovered = new Set();
    recoveredByClient.set(queryClient, recovered);
  }
  const key = JSON.stringify([author, documentId]);
  if (recovered.has(key)) return;
  recovered.add(key);
  const operations = documentOperations(queryClient, documentId);
  for (const entry of readUnconfirmedComments(documentId)) {
    if (entry.email !== author || operations.has(entry.operationId)) continue;
    operations.set(entry.operationId, {
      operationId: entry.operationId,
      sequence: nextOperationSequence++,
      kind: "create",
      status: "error",
      ambiguous: true,
      comment: entry.comment,
    });
  }
}

function mutationState(
  operation: ActiveCommentOperation,
): CommentMutationState {
  return {
    operationId: operation.operationId,
    kind: operation.kind,
    status: operation.status,
    error: operation.error,
    ambiguous: operation.kind === "create" ? operation.ambiguous : undefined,
  };
}

function operationTargetIds(operation: ActiveCommentOperation): string[] {
  if (operation.kind === "create") return [operation.comment.id];
  return operation.kind === "edit" ? [operation.targetId] : operation.targetIds;
}

function pruneSupersededOperations(
  operations: Map<string, ActiveCommentOperation>,
  settled: ActiveCommentOperation,
) {
  if (settled.kind === "create") return;
  const settledTargets = new Set(operationTargetIds(settled));
  for (const [operationId, candidate] of operations) {
    if (
      candidate.operationId === settled.operationId ||
      candidate.kind !== settled.kind ||
      candidate.sequence >= settled.sequence
    ) {
      continue;
    }
    if (
      operationTargetIds(candidate).some((targetId) =>
        settledTargets.has(targetId),
      )
    ) {
      operations.delete(operationId);
    }
  }
}

function matchesCreatedComment(
  comment: Comment,
  operation: Extract<ActiveCommentOperation, { kind: "create" }>,
): boolean {
  return (
    comment.id === operation.operationId &&
    comment.document_id === operation.comment.document_id
  );
}

function applyOperationOverlays(
  response: CommentListResponse | undefined,
  operations: Iterable<ActiveCommentOperation>,
): CommentListResponse {
  let comments = commentsFrom(response);
  for (const operation of operations) {
    if (operation.kind === "create") {
      const authoritativeMatches = comments.filter((comment) =>
        matchesCreatedComment(comment, operation),
      );
      if (authoritativeMatches.length === 1) {
        const authoritativeId = authoritativeMatches[0].id;
        comments = comments
          .filter(({ id }) => id !== operation.comment.id)
          .map((comment) =>
            comment.id === authoritativeId
              ? { ...comment, mutation: mutationState(operation) }
              : comment,
          );
        continue;
      }
      const withoutStaleCopy = comments.filter(
        ({ id }) => id !== operation.comment.id,
      );
      comments = [
        ...withoutStaleCopy,
        {
          ...operation.comment,
          mutation: mutationState(operation),
        },
      ];
      continue;
    }
    comments = comments.map((comment) => {
      const targeted =
        operation.kind === "edit"
          ? comment.id === operation.targetId
          : operation.targetIds.includes(comment.id);
      if (!targeted) return comment;
      if (operation.status === "error") {
        return { ...comment, mutation: mutationState(operation) };
      }
      return operation.kind === "edit"
        ? {
            ...comment,
            content: operation.content,
            mentions: operation.mentions ?? comment.mentions,
            attachments: operation.attachments ?? comment.attachments,
            mutation: mutationState(operation),
          }
        : {
            ...comment,
            resolved: operation.resolved,
            mutation: mutationState(operation),
          };
    });
  }
  return withComments(response, comments);
}

function commentQueryKey(documentId: string): CommentQueryKey {
  return ["action", "list-comments", { documentId }];
}

function mutationId(): string {
  return globalThis.crypto.randomUUID();
}

function commentsFrom(response: CommentListResponse | undefined): Comment[] {
  if (Array.isArray(response)) return response;
  return response?.comments ?? [];
}

function withComments(
  response: CommentListResponse | undefined,
  comments: Comment[],
): CommentListResponse {
  return Array.isArray(response) ? comments : { ...(response ?? {}), comments };
}

function updateComments(
  response: CommentListResponse | undefined,
  update: (comments: Comment[]) => Comment[],
): CommentListResponse {
  return withComments(response, update(commentsFrom(response)));
}

function authorName(author: CommentAuthor): string | null {
  const explicit = author.name?.trim();
  if (explicit) return explicit;
  const localPart = author.email?.split("@")[0]?.trim();
  if (!localPart) return null;
  const words = localPart.split(/[._-]+/).filter(Boolean);
  return words.length
    ? words.map((word) => word[0].toUpperCase() + word.slice(1)).join(" ")
    : null;
}

function isAmbiguousCreateError(error: Error): boolean {
  const status = (error as Error & { status?: unknown }).status;
  const timedOut = (error as Error & { timedOut?: unknown }).timedOut;
  return (
    timedOut === true ||
    (typeof status === "number"
      ? status < 400 || status === 408 || status >= 500
      : error.message.startsWith("Action add-comment failed:") ||
        error.name === "AbortError")
  );
}

function invalidateDocumentComments(
  queryClient: ReturnType<typeof useQueryClient>,
  queryKey: CommentQueryKey,
) {
  return queryClient.invalidateQueries({
    queryKey,
    exact: true,
    refetchType: "active",
  });
}

/**
 * Collection reads whose loaded rows include this Page, so a change to its
 * Comments can refresh the row's comment count.
 */
export function collectionRowsShowingDocumentFilter(documentId: string) {
  return {
    queryKey: ["action"],
    predicate: (query: Query) => {
      const name = query.queryKey[1];
      if (
        name !== "get-content-database" &&
        name !== "query-content-database-items"
      ) {
        return false;
      }
      const items = (query.state.data as { items?: unknown } | undefined)
        ?.items;
      return (
        Array.isArray(items) &&
        items.some(
          (item: { document?: { id?: unknown } } | null) =>
            item?.document?.id === documentId,
        )
      );
    },
  };
}

function invalidateCollectionRowsShowingDocument(
  queryClient: ReturnType<typeof useQueryClient>,
  documentId: string,
) {
  return queryClient.invalidateQueries({
    ...collectionRowsShowingDocumentFilter(documentId),
    refetchType: "active",
  });
}

interface RowCommentCountChange {
  documentId: string;
  propertyId: string | null;
  threadId: string;
  delta: 1 | -1;
}

interface ChangedCollectionRead {
  queryHash: string;
  dataUpdatedAt: number;
}

interface RowCommentCounts {
  change: RowCommentCountChange;
  reads: ChangedCollectionRead[];
}

function shiftedRowComments(
  comments: ContentDatabaseItemComments | undefined,
  { propertyId, threadId, delta }: RowCommentCountChange,
): ContentDatabaseItemComments | undefined {
  const open = Math.max(0, (comments?.open ?? 0) + delta);
  if (open === 0) return undefined;
  if (!propertyId) return { open, properties: { ...comments?.properties } };
  const property = comments?.properties[propertyId];
  const otherProperties = Object.fromEntries(
    Object.entries(comments?.properties ?? {}).filter(
      ([id]) => id !== propertyId,
    ),
  );
  const propertyOpen = Math.max(0, (property?.open ?? 0) + delta);
  if (propertyOpen === 0) return { open, properties: otherProperties };
  return {
    open,
    properties: {
      ...otherProperties,
      [propertyId]: {
        open: propertyOpen,
        latestThreadId:
          delta > 0 ? threadId : (property?.latestThreadId ?? threadId),
      },
    },
  };
}

function withShiftedRowComments(
  item: ContentDatabaseItem,
  change: RowCommentCountChange,
): ContentDatabaseItem {
  const { comments: _comments, ...row } = item;
  const comments = shiftedRowComments(item.comments, change);
  return comments ? { ...row, comments } : row;
}

function shiftRowCommentCounts(
  queryClient: ReturnType<typeof useQueryClient>,
  change: RowCommentCountChange,
  unreadSince?: readonly ChangedCollectionRead[],
): ChangedCollectionRead[] {
  const queryCache = queryClient.getQueryCache();
  const queries = unreadSince
    ? unreadSince.flatMap(({ queryHash, dataUpdatedAt }) => {
        const query = queryCache.get(queryHash);
        return query?.state.dataUpdatedAt === dataUpdatedAt ? [query] : [];
      })
    : queryCache.findAll(
        collectionRowsShowingDocumentFilter(change.documentId),
      );
  const reads: ChangedCollectionRead[] = [];
  for (const query of queries) {
    const current = query.state.data as
      | { items?: ContentDatabaseItem[] }
      | undefined;
    if (!current?.items) continue;
    const items = current.items.map((item) =>
      item.document.id === change.documentId
        ? withShiftedRowComments(item, change)
        : item,
    );
    const stale = query.state.isInvalidated;
    const { dataUpdatedAt } = query.state;
    queryClient.setQueryData(
      query.queryKey,
      { ...current, items },
      { updatedAt: dataUpdatedAt },
    );
    if (stale) query.invalidate();
    reads.push({ queryHash: query.queryHash, dataUpdatedAt });
  }
  return reads;
}

async function changeRowCommentCounts(
  queryClient: ReturnType<typeof useQueryClient>,
  change: RowCommentCountChange,
): Promise<RowCommentCounts> {
  await queryClient.cancelQueries(
    collectionRowsShowingDocumentFilter(change.documentId),
  );
  return { change, reads: shiftRowCommentCounts(queryClient, change) };
}

function undoRowCommentCounts(
  queryClient: ReturnType<typeof useQueryClient>,
  { change, reads }: RowCommentCounts,
) {
  shiftRowCommentCounts(
    queryClient,
    { ...change, delta: change.delta > 0 ? -1 : 1 },
    reads,
  );
  void invalidateCollectionRowsShowingDocument(queryClient, change.documentId);
}

function groupCommentThreads(data: unknown): CommentThread[] {
  const raw =
    data && typeof data === "object" && "comments" in data
      ? (data as { comments?: unknown }).comments
      : data;
  const comments: Comment[] = Array.isArray(raw)
    ? raw.map((value) => {
        const comment = value as Comment & { actor_kind?: unknown };
        const actorKind = comment.actorKind ?? comment.actor_kind;
        return actorKind === "human" || actorKind === "agent"
          ? { ...comment, actorKind }
          : comment;
      })
    : [];
  const threadMap = new Map<string, CommentThread>();
  for (const comment of comments) {
    if (!threadMap.has(comment.thread_id)) {
      threadMap.set(comment.thread_id, {
        threadId: comment.thread_id,
        quotedText: comment.quoted_text,
        prefix: comment.anchor_prefix ?? null,
        suffix: comment.anchor_suffix ?? null,
        startOffset:
          typeof comment.anchor_start_offset === "number"
            ? comment.anchor_start_offset
            : null,
        property: comment.property_id
          ? {
              propertyId: comment.property_id,
              propertyName: comment.property_name ?? null,
              propertyValue: comment.property_value ?? null,
            }
          : null,
        field: comment.field_id
          ? {
              fieldId: comment.field_id,
              fieldName: comment.field_name ?? null,
            }
          : null,
        block: comment.block_id
          ? { blockId: comment.block_id, blockType: comment.block_type ?? "" }
          : null,
        resolved: !!comment.resolved,
        comments: [],
      });
    }
    const thread = threadMap.get(comment.thread_id)!;
    thread.comments.push(comment);
    thread.resolved = thread.resolved || !!comment.resolved;
  }
  return Array.from(threadMap.values());
}

/**
 * The page's comment threads. With the reader's email, a new comment they sent
 * from this browser whose save was unanswered when the page last closed comes
 * back too, waiting on its check.
 */
export function useComments(
  documentId: string | null,
  currentUserEmail?: string | null,
) {
  const queryClient = useQueryClient();
  if (documentId) {
    recoverUnconfirmedComments(queryClient, documentId, currentUserEmail);
  }
  return useActionQuery<CommentThread[]>(
    "list-comments",
    documentId ? { documentId } : undefined,
    {
      enabled: !!documentId,
      structuralSharing: false,
      select: (data) =>
        groupCommentThreads(
          documentId
            ? applyOperationOverlays(
                data as unknown as CommentListResponse,
                documentOperations(queryClient, documentId).values(),
              )
            : data,
        ),
    },
  );
}

export function useCreateComment(author: CommentAuthor = {}) {
  const queryClient = useQueryClient();
  const mutation = useActionMutation<
    { id: string; threadId: string },
    CreateCommentVariables
  >("add-comment", {
    skipActionQueryInvalidation: true,
    onMutate: async (variables) => {
      const queryKey = commentQueryKey(variables.documentId);
      await queryClient.cancelQueries({ queryKey, exact: true });
      const operationId = (variables.clientOperationId ??= mutationId());
      const temporaryId = `optimistic-${operationId}`;
      const now = new Date().toISOString();
      const optimistic: Comment = {
        id: temporaryId,
        document_id: variables.documentId,
        thread_id: variables.threadId ?? temporaryId,
        parent_id: variables.parentId ?? null,
        content: variables.content,
        quoted_text: variables.quotedText ?? null,
        anchor_prefix: variables.anchorPrefix ?? null,
        anchor_suffix: variables.anchorSuffix ?? null,
        anchor_start_offset: variables.anchorStartOffset ?? null,
        property_id: variables.propertyId ?? null,
        property_name: null,
        property_value: null,
        property_database_id: variables.databaseId ?? null,
        field_id: variables.fieldId ?? null,
        field_name: null,
        block_id: variables.blockId ?? null,
        block_type: variables.blockType ?? null,
        mentions:
          variables.mentions === undefined
            ? []
            : parseCommentMentions(variables.mentions),
        attachments: variables.attachments ?? [],
        author_email: author.email?.trim() ?? "",
        author_name: authorName(author),
        actorKind: "human",
        resolved: 0,
        created_at: now,
        updated_at: now,
        notion_comment_id: null,
        submission_source: "frontend",
        submission_run_id: null,
        mutation: { operationId, kind: "create", status: "pending" },
      };
      documentOperations(queryClient, variables.documentId).set(operationId, {
        operationId,
        sequence: nextOperationSequence++,
        kind: "create",
        status: "pending",
        comment: optimistic,
      });
      queryClient.setQueryData<CommentListResponse>(queryKey, (response) =>
        updateComments(response, (comments) => [
          ...comments.filter(({ id }) => id !== temporaryId),
          optimistic,
        ]),
      );
      const rowCommentCounts = variables.parentId
        ? null
        : await changeRowCommentCounts(queryClient, {
            documentId: variables.documentId,
            propertyId: variables.propertyId ?? null,
            threadId: optimistic.thread_id,
            delta: 1,
          });
      return {
        operationId,
        queryKey,
        temporaryId,
        rowCommentCounts,
      } satisfies CreateMutationContext;
    },
    onSuccess: (result, variables, rawContext) => {
      const context = rawContext as CreateMutationContext | undefined;
      if (!context) return;
      const operations = documentOperations(
        queryClient,
        context.queryKey[2].documentId,
      );
      const operation = operations.get(context.operationId);
      operations.delete(context.operationId);
      forgetUnconfirmedComment(
        context.queryKey[2].documentId,
        context.operationId,
      );
      queryClient.setQueryData<CommentListResponse>(
        context.queryKey,
        (response) =>
          updateComments(response, (comments) => {
            const withoutTemporary = comments.filter(
              ({ id }) => id !== context.temporaryId,
            );
            if (withoutTemporary.some(({ id }) => id === result.id)) {
              return withoutTemporary;
            }
            const optimistic =
              operation?.kind === "create" ? operation.comment : undefined;
            return optimistic
              ? [
                  ...withoutTemporary,
                  {
                    ...optimistic,
                    id: result.id,
                    thread_id: result.threadId,
                    mutation: undefined,
                  },
                ]
              : withoutTemporary;
          }),
      );
      void invalidateDocumentComments(queryClient, context.queryKey);
      if (
        variables.mentions !== undefined &&
        parseCommentMentions(variables.mentions).some(isT3AgentMention)
      ) {
        void queryClient.invalidateQueries({
          queryKey: [
            "action",
            "list-t3-agent-requests",
            { documentId: context.queryKey[2].documentId },
          ],
          exact: true,
        });
      }
      if (!variables.parentId) {
        void invalidateCollectionRowsShowingDocument(
          queryClient,
          context.queryKey[2].documentId,
        );
      }
    },
    onError: (error, _variables, rawContext) => {
      const context = rawContext as CreateMutationContext | undefined;
      if (!context) return;
      const ambiguous = isAmbiguousCreateError(error);
      const operations = documentOperations(
        queryClient,
        context.queryKey[2].documentId,
      );
      const operation = operations.get(context.operationId);
      if (ambiguous && operation?.kind === "create") {
        const unconfirmed = {
          ...operation,
          status: "error" as const,
          error,
          ambiguous: true,
        };
        operations.set(context.operationId, unconfirmed);
        rememberUnconfirmedComment(unconfirmed, author.email);
      } else {
        operations.delete(context.operationId);
        forgetUnconfirmedComment(
          context.queryKey[2].documentId,
          context.operationId,
        );
      }
      queryClient.setQueryData<CommentListResponse>(
        context.queryKey,
        (response) =>
          updateComments(response, (comments) =>
            ambiguous
              ? comments.map((comment) =>
                  comment.id === context.temporaryId &&
                  comment.mutation?.operationId === context.operationId
                    ? {
                        ...comment,
                        mutation: {
                          ...comment.mutation,
                          status: "error",
                          error,
                          ambiguous: true,
                        },
                      }
                    : comment,
                )
              : comments.filter(
                  (comment) =>
                    comment.id !== context.temporaryId ||
                    comment.mutation?.operationId !== context.operationId,
                ),
          ),
      );
      void invalidateDocumentComments(queryClient, context.queryKey);
      if (context.rowCommentCounts) {
        undoRowCommentCounts(queryClient, context.rowCommentCounts);
      }
    },
  });

  const reconcileAmbiguous = async (
    documentId: string,
    operationId: string,
  ): Promise<"confirmed" | "unresolved"> => {
    const queryKey = commentQueryKey(documentId);
    const operations = documentOperations(queryClient, documentId);
    const operation = operations.get(operationId);
    if (
      operation?.kind !== "create" ||
      operation.status !== "error" ||
      !operation.ambiguous
    ) {
      return "confirmed";
    }
    const optimistic = operation.comment;
    await queryClient.refetchQueries({ queryKey, exact: true, type: "all" });
    const authoritative =
      queryClient.getQueryData<CommentListResponse>(queryKey);
    const matches = commentsFrom(authoritative).filter((comment) =>
      matchesCreatedComment(comment, operation),
    );
    if (matches.length === 1) {
      operations.delete(operationId);
      forgetUnconfirmedComment(documentId, operationId);
      queryClient.setQueryData<CommentListResponse>(queryKey, (response) =>
        updateComments(response, (comments) =>
          comments.filter(({ id }) => id !== optimistic.id),
        ),
      );
      return "confirmed";
    }
    queryClient.setQueryData<CommentListResponse>(queryKey, (response) =>
      updateComments(response, (comments) => [
        ...comments.filter(
          (comment) => comment.mutation?.operationId !== operationId,
        ),
        { ...optimistic, mutation: mutationState(operation) },
      ]),
    );
    return "unresolved";
  };

  return Object.assign(mutation, { reconcileAmbiguous });
}

function useOptimisticCommentUpdate<
  TVariables extends EditCommentVariables | ResolveCommentVariables,
>(
  kind: "edit" | "resolve",
  update: (comment: Comment, variables: TVariables) => Comment,
) {
  const queryClient = useQueryClient();
  return useActionMutation<{ ok: boolean; resolved?: boolean }, TVariables>(
    "update-comment",
    {
      skipActionQueryInvalidation: true,
      onMutate: async (variables) => {
        const queryKey = commentQueryKey(variables.documentId);
        await queryClient.cancelQueries({ queryKey, exact: true });
        const operationId = mutationId();
        const current = queryClient.getQueryData<CommentListResponse>(queryKey);
        const target = commentsFrom(current).find(
          ({ id }) => id === variables.id,
        );
        const affectedIds =
          kind === "resolve" && target
            ? commentsFrom(current)
                .filter(({ thread_id }) => thread_id === target.thread_id)
                .map(({ id }) => id)
            : [variables.id];
        const before = new Map(
          commentsFrom(current)
            .filter(({ id }) => affectedIds.includes(id))
            .map((comment) => [comment.id, comment]),
        );
        const operations = documentOperations(
          queryClient,
          variables.documentId,
        );
        for (const [id, operation] of operations) {
          if (operation.status !== "error" || operation.kind === "create") {
            continue;
          }
          const overlaps =
            operation.kind === "edit"
              ? affectedIds.includes(operation.targetId)
              : operation.targetIds.some((targetId) =>
                  affectedIds.includes(targetId),
                );
          if (overlaps && operation.kind === kind) operations.delete(id);
        }
        if (kind === "edit") {
          const editVariables = variables as EditCommentVariables;
          operations.set(operationId, {
            operationId,
            sequence: nextOperationSequence++,
            kind,
            status: "pending",
            targetId: editVariables.id,
            content: editVariables.content,
            mentions:
              editVariables.mentions === undefined
                ? undefined
                : parseCommentMentions(editVariables.mentions),
            attachments: editVariables.attachments,
          });
        } else {
          const resolveVariables = variables as ResolveCommentVariables;
          operations.set(operationId, {
            operationId,
            sequence: nextOperationSequence++,
            kind,
            status: "pending",
            targetIds: affectedIds,
            resolved: Number(resolveVariables.resolved),
          });
        }
        queryClient.setQueryData<CommentListResponse>(queryKey, (response) =>
          updateComments(response, (comments) =>
            comments.map((comment) =>
              affectedIds.includes(comment.id)
                ? {
                    ...update(comment, variables as TVariables),
                    mutation: { operationId, kind, status: "pending" },
                  }
                : comment,
            ),
          ),
        );
        const root = [...before.values()].find(({ parent_id }) => !parent_id);
        const resolved =
          kind === "resolve"
            ? (variables as ResolveCommentVariables).resolved
            : undefined;
        const rowCommentCounts =
          root && resolved !== undefined && Boolean(root.resolved) !== resolved
            ? await changeRowCommentCounts(queryClient, {
                documentId: variables.documentId,
                propertyId: root.property_id ?? null,
                threadId: root.thread_id,
                delta: resolved ? -1 : 1,
              })
            : null;
        return {
          operationId,
          queryKey,
          before,
          rowCommentCounts,
        } satisfies UpdateMutationContext;
      },
      onSuccess: (_result, _variables, rawContext) => {
        const context = rawContext as UpdateMutationContext | undefined;
        if (!context) return;
        const operations = documentOperations(
          queryClient,
          context.queryKey[2].documentId,
        );
        const operation = operations.get(context.operationId);
        if (operation) pruneSupersededOperations(operations, operation);
        operations.delete(context.operationId);
        queryClient.setQueryData<CommentListResponse>(
          context.queryKey,
          (response) =>
            updateComments(response, (comments) =>
              comments.map((comment) => {
                if (!operation || operation.kind === "create") return comment;
                const targeted =
                  operation.kind === "edit"
                    ? comment.id === operation.targetId
                    : operation.targetIds.includes(comment.id);
                if (!targeted) return comment;
                const newerOperation = [...operations.values()].some(
                  (candidate) =>
                    candidate.kind === operation.kind &&
                    candidate.sequence > operation.sequence &&
                    operationTargetIds(candidate).includes(comment.id),
                );
                const otherSameKindMarker =
                  comment.mutation?.kind === operation.kind &&
                  comment.mutation.operationId !== operation.operationId;
                if (newerOperation || otherSameKindMarker) return comment;
                const updated =
                  operation.kind === "edit"
                    ? {
                        ...comment,
                        content: operation.content,
                        mentions: operation.mentions ?? comment.mentions,
                        attachments:
                          operation.attachments ?? comment.attachments,
                      }
                    : { ...comment, resolved: operation.resolved };
                return comment.mutation?.operationId === context.operationId
                  ? { ...updated, mutation: undefined }
                  : updated;
              }),
            ),
        );
        void invalidateDocumentComments(queryClient, context.queryKey);
        if (kind === "resolve") {
          void invalidateCollectionRowsShowingDocument(
            queryClient,
            context.queryKey[2].documentId,
          );
        }
      },
      onError: (error, _variables, rawContext) => {
        const context = rawContext as UpdateMutationContext | undefined;
        if (!context) return;
        const operations = documentOperations(
          queryClient,
          context.queryKey[2].documentId,
        );
        const operation = operations.get(context.operationId);
        if (operation) {
          pruneSupersededOperations(operations, operation);
          operations.set(context.operationId, {
            ...operation,
            status: "error",
            error,
          });
        }
        const { rowCommentCounts } = context;
        const rootResolved = () =>
          rowCommentCounts &&
          commentsFrom(
            queryClient.getQueryData<CommentListResponse>(context.queryKey),
          ).find(
            (comment) =>
              comment.thread_id === rowCommentCounts.change.threadId &&
              !comment.parent_id,
          )?.resolved;
        const resolvedBeforeRestore = rootResolved();
        queryClient.setQueryData<CommentListResponse>(
          context.queryKey,
          (response) =>
            updateComments(response, (comments) =>
              comments.map((comment) => {
                const prior = context.before.get(comment.id);
                if (!prior || !operation || operation.kind === "create") {
                  return comment;
                }
                const marker = comment.mutation;
                const newerSameKind =
                  marker &&
                  marker.operationId !== context.operationId &&
                  marker.kind === kind;
                const stillOwnsFields =
                  operation.kind === "edit"
                    ? comment.content === operation.content &&
                      (operation.mentions === undefined ||
                        JSON.stringify(comment.mentions) ===
                          JSON.stringify(operation.mentions)) &&
                      (operation.attachments === undefined ||
                        JSON.stringify(comment.attachments) ===
                          JSON.stringify(operation.attachments))
                    : comment.resolved === operation.resolved;
                if (newerSameKind || !stillOwnsFields) return comment;
                const restored =
                  operation.kind === "edit"
                    ? {
                        ...comment,
                        content: prior.content,
                        mentions: prior.mentions,
                        attachments: prior.attachments,
                      }
                    : { ...comment, resolved: prior.resolved };
                return {
                  ...restored,
                  mutation:
                    marker && marker.operationId !== context.operationId
                      ? marker
                      : {
                          operationId: context.operationId,
                          kind,
                          status: "error",
                          error,
                        },
                };
              }),
            ),
        );
        void invalidateDocumentComments(queryClient, context.queryKey);
        if (!rowCommentCounts) return;
        if (rootResolved() !== resolvedBeforeRestore) {
          undoRowCommentCounts(queryClient, rowCommentCounts);
        } else {
          void invalidateCollectionRowsShowingDocument(
            queryClient,
            rowCommentCounts.change.documentId,
          );
        }
      },
    },
  );
}

export function useEditComment() {
  return useOptimisticCommentUpdate<EditCommentVariables>(
    "edit",
    (comment, variables) => ({
      ...comment,
      content: variables.content,
      mentions:
        variables.mentions === undefined
          ? comment.mentions
          : parseCommentMentions(variables.mentions),
      attachments: variables.attachments ?? comment.attachments,
      updated_at: new Date().toISOString(),
    }),
  );
}

export function useResolveComment() {
  return useOptimisticCommentUpdate<ResolveCommentVariables>(
    "resolve",
    (comment, variables) => ({
      ...comment,
      resolved:
        variables.resolved !== undefined
          ? Number(variables.resolved)
          : comment.resolved,
      updated_at: new Date().toISOString(),
    }),
  );
}

/** Deleting a thread's first comment deletes the thread. */
export function useDeleteComment() {
  const queryClient = useQueryClient();
  return useContentActionMutation<
    { ok: boolean; deletedIds?: string[] },
    { id: string; documentId: string }
  >("delete-comment", {
    // Gone at once rather than after the refetch the invalidation starts.
    onSuccess: (data, { id, documentId }) => {
      const deleted = new Set(data.deletedIds ?? [id]);
      queryClient.setQueryData<CommentListResponse>(
        commentQueryKey(documentId),
        (response) =>
          response === undefined
            ? response
            : updateComments(response, (comments) =>
                comments.filter((comment) => !deleted.has(comment.id)),
              ),
      );
    },
    invalidates: (_data, { documentId }) => [
      commentQueryKey(documentId),
      ["action", "list-comment-ai-requests", { documentId }],
      collectionRowsShowingDocumentFilter(documentId),
    ],
  });
}

export interface ReactToCommentVariables {
  documentId: string;
  commentId: string;
  reaction: string;
  active: boolean;
}

/** Apply one person's reaction toggle to a comment's reaction summary. */
export function toggleCommentReaction(
  reactions: CommentReaction[] | undefined,
  reaction: string,
  active: boolean,
): CommentReaction[] {
  const current = reactions ?? [];
  const existing = current.find((entry) => entry.reaction === reaction);
  if (active) {
    if (existing?.reactedByMe) return current;
    return existing
      ? current.map((entry) =>
          entry.reaction === reaction
            ? { ...entry, count: entry.count + 1, reactedByMe: true }
            : entry,
        )
      : [...current, { reaction, count: 1, reactedByMe: true }];
  }
  if (!existing?.reactedByMe) return current;
  return current
    .map((entry) =>
      entry.reaction === reaction
        ? { ...entry, count: entry.count - 1, reactedByMe: false }
        : entry,
    )
    .filter((entry) => entry.count > 0);
}

export function useReactToComment() {
  const queryClient = useQueryClient();
  return useActionMutation<
    { commentId: string; reaction: string; active: boolean },
    ReactToCommentVariables
  >("react-to-comment", {
    skipActionQueryInvalidation: true,
    onMutate: async (variables) => {
      const queryKey = commentQueryKey(variables.documentId);
      await queryClient.cancelQueries({ queryKey, exact: true });
      const previous = queryClient.getQueryData<CommentListResponse>(queryKey);
      queryClient.setQueryData<CommentListResponse>(queryKey, (response) =>
        updateComments(response, (comments) =>
          comments.map((comment) =>
            comment.id === variables.commentId
              ? {
                  ...comment,
                  reactions: toggleCommentReaction(
                    comment.reactions,
                    variables.reaction,
                    variables.active,
                  ),
                }
              : comment,
          ),
        ),
      );
      return { previous };
    },
    onError: (_error, variables, context) => {
      const previous = (
        context as { previous?: CommentListResponse } | undefined
      )?.previous;
      if (previous !== undefined)
        queryClient.setQueryData(
          commentQueryKey(variables.documentId),
          previous,
        );
    },
    onSettled: (_data, _error, variables) =>
      queryClient.invalidateQueries({
        queryKey: commentQueryKey(variables.documentId),
        exact: true,
      }),
  });
}
