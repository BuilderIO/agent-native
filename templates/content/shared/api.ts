import type { IconValue } from "@agent-native/core/icons";

import type { AgentLevel } from "./agent-level";
import type { BlocksFieldIdentity } from "./blocks-field-identity";
import type { BuilderBodyDiff } from "./builder-body-diff";
import type { GitHubPullRequestsProblemCode } from "./github-pull-requests";
import type {
  GitHubSourceMode,
  GitHubSourceProblemCode,
  GitHubSourceSkipReason,
} from "./github-source";
import type { NfmFidelityReport } from "./nfm";
import type {
  DocumentPropertyOption,
  DocumentPropertyOptions,
  DocumentPropertyType,
  DocumentPropertyValue,
  DocumentPropertyVisibility,
} from "./properties";
import type { TableCollectionSeed } from "./table-collection-seed";

export type DocumentAccessRole =
  | "owner"
  | "viewer"
  | "commenter"
  | "editor"
  | "admin";

export interface ContentContextPathEntry {
  id: string;
  kind: "page" | "database";
  title: string;
  description: string;
}

export interface Document {
  id: string;
  spaceId?: string | null;
  parentId: string | null;
  title: string;
  content: string;
  description?: string;
  icon: IconValue | string | null;
  position: number;
  isFavorite: boolean;
  hideFromSearch: boolean;
  /** A person has set agents to Can comment or Can view on this page. */
  agentTextLocked?: boolean;
  /** What agents can do on this page. */
  agentLevel?: AgentLevel;
  fullWidth?: boolean;
  notionPageId?: string | null;
  notionPageUrl?: string | null;
  visibility?: "private" | "org" | "public";
  accessRole?: DocumentAccessRole;
  canView?: boolean;
  canComment?: boolean;
  canSuggest?: boolean;
  canEdit?: boolean;
  canManage?: boolean;
  mcpDirectoryWidgetReadOnly?: true;
  mcpDirectoryWidgetCanEditDocument?: true;
  mcpDirectoryWidgetCanEditDatabaseRows?: true;
  source?: DocumentSourceInfo;
  properties?: DocumentProperty[];
  database?: ContentDatabase;
  databaseMembership?: ContentDatabaseMembership;
  bodyHydration?: ContentDocumentBodyHydration;
  contextPath?: ContentContextPathEntry[];
  parentNotShared?: boolean;
  createdAt: string;
  updatedAt: string;
  revision?: string;
  bodyRevision?: number;
  collabContentRevision?: string | null;
  /**
   * How the page's body is written. On `live_copy` the server derives it from
   * the collab doc, so the browser sends the body only as collab updates.
   */
  writePath?: "live_copy" | "legacy";
  contentHash?: string;
  contentFidelity?: NfmFidelityReport;
}

export interface DocumentSourceInfo {
  mode: "database" | "local-files" | "github";
  kind?: "file" | "folder" | (string & {});
  path?: string;
  absolutePath?: string;
  rootName?: string;
  rootPath?: string;
  profile?: string;
  hash?: string;
  contentType?: string;
  sizeBytes?: number;
  updatedAt?: string;
  /** For GitHub-linked pages, the file on GitHub. */
  url?: string;
  writeMode?: "review";
  syncState?: "conflicted" | "taking-file";
  githubWriteBack?: {
    pullRequest?: { number: number; url: string };
    note?: { reason: "waiting" | "refused"; message: string; line?: number };
  };
}

export type SyncState = "idle" | "linked" | "syncing" | "error" | "conflict";

export interface DocumentSyncStatus {
  provider: "notion";
  connected: boolean;
  documentId: string;
  pageId: string | null;
  pageUrl: string | null;
  state: SyncState;
  lastSyncedAt: string | null;
  lastKnownRemoteUpdatedAt: string | null;
  lastPushedLocalUpdatedAt: string | null;
  hasConflict: boolean;
  remoteChanged: boolean;
  localChanged: boolean;
  lastError: string | null;
  warnings: string[];
}

export interface NotionMcpConnectionStatus {
  connected: boolean;
  servers: Array<{ id: string; name: string; url: string; scope: string }>;
  unreadableScopes: string[];
}

export interface NotionConnectionStatus {
  connected: boolean;
  workspaceName: string | null;
  workspaceId: string | null;
  authUrl: string | null;
  error?: "missing_credentials";
  mode?: "oauth" | null;
  mcp?: NotionMcpConnectionStatus;
  statusSummary?: string;
}

export interface LinkNotionPageRequest {
  pageIdOrUrl: string;
}

export interface CreateNotionPageRequest {
  parentPageIdOrUrl?: string;
}

export interface ResolveDocumentSyncConflictRequest {
  direction: "pull" | "push";
}

export interface DocumentCreateResult extends Document {
  spaceId: string;
  creativeContextProjectionStatus?: "pending";
}

export interface DocumentCreateRequest {
  id?: string;
  spaceId?: string;
  spaceName?: string;
  title?: string;
  parentId?: string | null;
  content?: string;
  description?: string;
  icon?: IconValue | string;
}

export interface DocumentUpdateRequest {
  title?: string;
  content?: string;
  historySessionId?: string;
  editorSessionId?: string | undefined;
  editorEditGeneration?: number | undefined;
  editorSnapshotTitle?: string | undefined;
  editorSnapshotTitleBase?: string | undefined;
  editorSnapshotContent?: string | undefined;
  editorBlockIds?: { shape: string; idsByPath: Record<string, string> };
  description?: string;
  icon?: IconValue | string | null;
  isFavorite?: boolean;
  loadedUpdatedAt?: string | undefined;
  loadedContentWasEmpty?: boolean | undefined;
}

/**
 * The body part of a browser save on a page whose body is its live copy. The
 * body was not written: the editor's updates reach the live copy over collab.
 * `matchesLiveCopy` says whether every submitted, authored and snapshot body
 * equals the body derived from the live copy at `collabVersion`.
 */
export interface LiveCopyBodySave {
  status: "live_copy";
  matchesLiveCopy: boolean;
  bodyRevision: number;
  collabVersion: number;
}

/**
 * What a browser save's body came to when another writer had changed the page
 * since the body was typed: merged in, or set aside where both changed the
 * same block, the page keeping the other writer's version and History
 * keeping the save's body as `displacedCheckpointId`. `setAsideCheckpointId`
 * is the other way round: the save landed, and History keeps the version of the
 * page with the other writer's change that had no place in it.
 */
export interface DocumentBodyIntentOutcome {
  status: "applied" | "displaced-preserved";
  displacedCheckpointId?: string | undefined;
  setAsideCheckpointId?: string | undefined;
}

export interface DocumentUpdateResponse extends Document {
  urlPath: string;
  softDeletedDatabaseIds: string[];
  bodySave?: LiveCopyBodySave;
  bodyIntentOutcome?: DocumentBodyIntentOutcome;
}

export interface DocumentMoveRequest {
  parentId?: string | null;
  position?: number;
  spaceId?: string;
}

export interface DocumentListResponse {
  documents: Document[];
  pagination: DocumentDiscoveryPagination;
}

export interface ContentNavigationPathEntry {
  id: string;
  parentId: string | null;
  title: string;
  icon: string | null;
  databaseId: string | null;
  databaseDocumentId: string | null;
  isFavorite: boolean;
  canMove?: boolean;
  /**
   * Whether the Files tree draws children under this page, by the rule its
   * own navigation row follows. Absent outside a Files database.
   */
  hasChildren?: boolean;
  visibility?: "private" | "org" | "public";
  accessRole?: DocumentAccessRole;
  canView?: boolean;
  canComment?: boolean;
  canEdit?: boolean;
  canManage?: boolean;
  source?: DocumentSourceInfo;
  createdAt: string;
  updatedAt: string;
}

export interface ContentNavigationContext {
  mode: "database" | "local-files";
  document: Document;
  path: ContentNavigationPathEntry[];
  workspaceFilesDatabaseId: string | null;
}

export interface ContentLinkTarget {
  documentId: string;
  title: string;
  icon: string | null;
}

export interface ContentLinkTargetsResponse {
  links: Array<ContentLinkTarget & { id: string }>;
  sources: Array<ContentLinkTarget & { sourcePath: string }>;
}

export interface DocumentDiscoveryPagination {
  offset: number;
  limit: number;
  totalItems: number;
  returnedItems: number;
  hasMore: boolean;
  nextOffset: number | null;
}

export interface DocumentTreeNode extends Document {
  children: DocumentTreeNode[];
}

export interface NotionSearchResult {
  id: string;
  title: string;
  icon: IconValue | string | null;
  url: string;
  lastEditedTime: string | null;
}

export interface NotionSearchResponse {
  results: NotionSearchResult[];
  hasMore: boolean;
}

export interface DocumentVersion {
  id: string;
  documentId: string;
  title: string;
  content: string;
  createdAt: string;
}

export interface DocumentVersionListResponse {
  versions: DocumentVersion[];
}

export type {
  DocumentPropertyOptions,
  DocumentPropertyOption,
  DocumentPropertyType,
  DocumentPropertyValue,
  DocumentPropertyVisibility,
} from "./properties";

export interface DocumentPropertyDefinition {
  id: string;
  databaseId: string | null;
  systemRole?: DocumentPropertySystemRole | null;
  name: string;
  type: DocumentPropertyType;
  description?: string;
  icon?: IconValue | null;
  visibility: DocumentPropertyVisibility;
  options: DocumentPropertyOptions;
  position: number;
  createdAt: string;
  updatedAt: string;
}

export type DocumentPropertySystemRole =
  | "files_kind"
  | "files_parent"
  | "files_source"
  | "builder_status";

/** A linked row of a relation property, resolved for the current viewer. */
export interface DocumentPropertyRelationTarget {
  documentId: string;
  title: string;
  icon: string | null;
  /** Set only when the viewer can read the target database. */
  databaseId: string | null;
  databaseDocumentId: string | null;
}

export interface DocumentProperty {
  definition: DocumentPropertyDefinition;
  value: DocumentPropertyValue;
  editable: boolean;
  sourceWriteback?: boolean;
  blocksField?: BlocksFieldIdentity;
  /**
   * Relation properties only: the linked rows this viewer may see, in value
   * order. IDs in `value` without a target here are unavailable (restricted or
   * trashed — deliberately indistinguishable).
   */
  relationTargets?: DocumentPropertyRelationTarget[];
  subItems?: DocumentPropertyRelationTarget[];
  subItemParentInTrash?: { parentId: string; nearestAncestorId: string | null };
  dependencyLinksInTrash?: string[];
  /**
   * Builder status only: the statuses this viewer can give the page's Builder
   * entry. Absent while the status is read-only.
   */
  builderStatusChoices?: BuilderEntryStatusChoice[];
}

/**
 * A status that can be picked for a Builder entry from Content. Unpublished
 * changes can be picked only while Builder reports it, to clear a staged change.
 */
export type BuilderEntryStatusPick =
  | "published"
  | "draft"
  | "unpublished_changes";

export interface BuilderEntryStatusChoice {
  status: BuilderEntryStatusPick;
  /**
   * False for Published while Builder's editor holds changes Content can't
   * see, and for Unpublished changes while Builder doesn't report them.
   */
  available: boolean;
}

export interface SetBuilderEntryStatusRequest {
  databaseId: string;
  documentId: string;
  status: BuilderEntryStatusPick;
  sourceId?: string;
}

export interface SetBuilderEntryStatusResponse {
  documentId: string;
  sourceId: string;
  /** The publish or unpublish now waiting for review and push, if any. */
  stagedPublicationTransition: BuilderCmsPublicationTransitionIntent | null;
}

export interface DocumentPropertiesResponse {
  documentId: string;
  databaseId: string | null;
  canEditValues?: boolean;
  canManageSchema?: boolean;
  /** Full access to the collection: column rules, such as a tab's freeze, are theirs to set. */
  canManageColumnRules?: boolean;
  canAddProperties?: boolean;
  addablePropertyTypes?: DocumentPropertyType[];
  properties: DocumentProperty[];
}

export interface ConfigureDocumentPropertyResponse extends DocumentPropertiesResponse {
  /** The property the request created or updated. */
  propertyId: string;
}

export interface ConfigureDocumentPropertyRequest {
  id?: string;
  documentId: string;
  databaseId: string;
  name: string;
  type: DocumentPropertyType;
  expectedType?: DocumentPropertyType;
  expectedOptions?: Array<Pick<DocumentPropertyOption, "id" | "name">>;
  expectedName?: string;
  description?: string;
  icon?: IconValue | null;
  visibility?: DocumentPropertyVisibility;
  options?: DocumentPropertyOptions;
  naturalKey?: boolean;
}

export interface SetDocumentPropertyRequest {
  documentId: string;
  databaseId: string;
  propertyId: string;
  value: DocumentPropertyValue;
  expectedBlocksFieldRevision?: number;
  expectedGeneration?: number;
  /**
   * Client-only hint: titles for relation IDs, shown until the server's
   * resolved targets arrive. The action ignores it.
   */
  relationTargets?: DocumentPropertyRelationTarget[];
}

export interface SetDocumentPropertyResponse extends DocumentPropertiesResponse {
  generation?: number;
}

export interface DuplicateDocumentPropertyRequest {
  documentId: string;
  databaseId: string;
  propertyId: string;
}

export interface DeleteDocumentPropertyRequest {
  documentId: string;
  databaseId: string;
  propertyId: string;
}

export interface ReorderDocumentPropertyRequest {
  documentId: string;
  databaseId: string;
  propertyId: string;
  targetPropertyId: string;
  position?: "before" | "after";
}

export interface ContentDatabase {
  id: string;
  documentId: string;
  spaceId?: string | null;
  title: string;
  systemRole?: string | null;
  naturalKeyPropertyId?: string | null;
  description?: string;
  viewConfig: ContentDatabaseViewConfig;
  createdAt: string;
  updatedAt: string;
}

export type ContentDatabaseSortDirection = "asc" | "desc";

export interface ContentDatabaseSort {
  key: "name" | (string & {});
  label: string;
  direction: ContentDatabaseSortDirection;
}

export const CONTENT_DATABASE_FILTER_OPERATORS = [
  "contains",
  "does_not_contain",
  "starts_with",
  "ends_with",
  "equals",
  "does_not_equal",
  "greater_than",
  "less_than",
  "greater_than_or_equal",
  "less_than_or_equal",
  "before",
  "after",
  "on_or_before",
  "on_or_after",
  "between",
  "is_within",
  "is_checked",
  "is_unchecked",
  "is_empty",
  "is_not_empty",
] as const;

export type ContentDatabaseFilterOperator =
  (typeof CONTENT_DATABASE_FILTER_OPERATORS)[number];

export interface ContentDatabaseFilter {
  key: "name" | (string & {});
  label: string;
  operator: ContentDatabaseFilterOperator;
  value: string;
  filterGroupId?: string;
  parentFilterGroupId?: string;
  filterGroupMode?: ContentDatabaseFilterMode;
  parentFilterGroupMode?: ContentDatabaseFilterMode;
}

export interface ContentDatabaseTableQuery {
  search: string;
  filters: ContentDatabaseFilter[];
  sorts: ContentDatabaseSort[];
  filterMode: ContentDatabaseFilterMode;
}

export type ContentDatabaseColumnCalculation =
  | "count_all"
  | "count_values"
  | "count_empty"
  | "count_unique"
  | "percent_filled"
  | "percent_empty"
  | "count_checked"
  | "count_unchecked"
  | "percent_checked"
  | "percent_unchecked"
  | "sum"
  | "average"
  | "median"
  | "min"
  | "max"
  | "range"
  | "date_range";

export type ContentDatabaseViewType =
  | "table"
  | "board"
  | "list"
  | "gallery"
  | "calendar"
  | "timeline"
  | "form"
  | "sidebar";

export type ContentDatabaseRowDensity = "compact" | "default" | "comfortable";
export type ContentDatabaseFilterMode = "and" | "or";
export type ContentDatabaseOpenPagesIn = "preview" | "full_page";

export interface ContentDatabaseFormQuestion {
  key: string;
  enabled: boolean;
  required: boolean;
}

export type ContentDatabaseItemLeadingKind =
  | "none"
  | "page_icon"
  | "checkbox"
  | "status";
export type ContentDatabaseItemTitleWeight = "regular" | "medium" | "bold";
/** What line 2 shows: a property, or the first lines of each row's page. */
export type ContentDatabaseItemLine2Source = "property" | "page";

/** Which property fills each part of a list row. */
export interface ContentDatabaseItemLayout {
  leading: { kind: ContentDatabaseItemLeadingKind; propertyId: string | null };
  titleWeight: ContentDatabaseItemTitleWeight;
  /** A saved layout leaves `source` out when line 2 shows a property. */
  line2: {
    source?: ContentDatabaseItemLine2Source;
    propertyId: string | null;
    lines: 1 | 2 | 3;
  };
  line3: string[];
  trailing: string[];
}

export interface ContentDatabaseView {
  id: string;
  name: string;
  type: ContentDatabaseViewType;
  icon?: IconValue | null;
  sorts: ContentDatabaseSort[];
  filters: ContentDatabaseFilter[];
  filterMode?: ContentDatabaseFilterMode;
  columnWidths: Record<string, number>;
  groupByPropertyId?: string | null;
  datePropertyId?: string | null;
  endDatePropertyId?: string | null;
  hiddenPropertyIds?: string[];
  propertyOrderIds?: string[];
  tableColumnOrderIds?: string[];
  collapsedGroupIds?: string[];
  hideEmptyGroups?: boolean;
  nestSubItems?: boolean;
  collapsedSubItemIds?: string[];
  calculations?: Record<string, ContentDatabaseColumnCalculation>;
  wrapCells?: boolean;
  columnWrapOverrides?: Record<string, boolean>;
  frozenThroughColumnId?: string | null;
  rowDensity?: ContentDatabaseRowDensity;
  openPagesIn?: ContentDatabaseOpenPagesIn;
  formQuestions?: ContentDatabaseFormQuestion[];
  /** List rows only. Null or absent keeps the default rows. */
  itemLayout?: ContentDatabaseItemLayout | null;
}

export interface ContentDatabaseViewConfig {
  activeViewId: string;
  views: ContentDatabaseView[];
  sorts: ContentDatabaseSort[];
  filters: ContentDatabaseFilter[];
  columnWidths: Record<string, number>;
}

export const CONTENT_DATABASE_PERSONAL_VIEW_OVERRIDES_VERSION = 2;

export type ContentSidebarOrderMode =
  | "custom"
  | "last_edited"
  | "name"
  | "created";

export interface OrderedMembershipRef {
  databaseId: string;
  itemId: string;
  documentId: string;
  position: number;
}

export interface ContentSidebarViewOrder {
  mode: ContentSidebarOrderMode;
  itemIds: string[];
}

export interface ContentDatabasePersonalViewOverrides {
  version: number;
  activeViewId?: string;
  views: Array<{
    id: string;
    sorts: ContentDatabaseSort[];
    filters: ContentDatabaseFilter[];
    filterMode: ContentDatabaseFilterMode;
    sidebarOrder?: ContentSidebarViewOrder;
  }>;
}

export interface ContentDatabasePersonalViewResponse {
  databaseId: string;
  overrides: ContentDatabasePersonalViewOverrides | null;
}

export interface UpdateContentDatabasePersonalViewRequest {
  databaseId: string;
  overrides: ContentDatabasePersonalViewOverrides | null;
}

export interface ContentDatabaseMembership {
  databaseId: string | null;
  databaseDocumentId: string | null;
  databaseTitle: string | null;
  systemRole?: string | null;
  position: number | null;
  sourceId?: string | null;
  bodyHydration?: ContentDatabaseBodyHydration;
}

export interface ContentDocumentBodyHydration {
  provider?: "builder";
  hydration?: ContentDatabaseBodyHydration;
  sourceId?: string;
  databaseDocumentId?: string;
}

export type ContentDatabaseBodyHydrationState =
  | "pending"
  | "hydrating"
  | "hydrated"
  | "unavailable"
  | "error";

export interface ContentDatabaseBodyHydration {
  status: ContentDatabaseBodyHydrationState;
  attemptedAt: string | null;
  error: string | null;
  version: string | null;
  reason?: ContentDatabaseBodyHydrationReason | null;
  providerStatus?: string | null;
  attemptCount?: number;
  retryable?: boolean | null;
}

export type ContentDatabaseBodyHydrationReason =
  | "empty_body"
  | "not_found"
  | "auth_failed"
  | "access_denied"
  | "transient_read_failure"
  | "malformed_body"
  | "unsupported_content"
  | "conversion_failed";

export interface ContentDatabaseBodyHydrationSummary {
  pending: number;
  hydrating: number;
  hydrated: number;
  unavailable?: number;
  error: number;
  retryableErrors?: number;
  total: number;
}

export interface ContentDatabaseItem {
  id: string;
  databaseId: string;
  document: Document;
  position: number;
  properties: DocumentProperty[];
  workspaceFilesDatabaseId?: string | null;
  bodyHydration?: ContentDatabaseBodyHydration;
  /**
   * The first lines of the row's page as plain text. List reads include it
   * only when a List view of the collection shows page text in line 2.
   */
  excerpt?: string;
  sourceRecord?: ContentDatabaseSourceRow;
  canonicalKey?: string | null;
  sourceOverlays?: ContentDatabaseSourceOverlay[];
  ambiguousSourceIds?: string[];
  rowRevision?: string;
  /**
   * Generation of each property, by property ID. It goes up on every change,
   * A to B to A included; compare for equality only. Pass it back as
   * expectedPropertyGenerations to write only while the value is unchanged.
   */
  propertyGenerations?: Record<string, number>;
  /**
   * Change ID of each property's current value, by property ID: it changes
   * only when that value is written anew, so it identifies one change. Null
   * when the property has no stored value. Not for guarding writes; use
   * propertyGenerations for that.
   */
  propertyChangeIds?: Record<string, number | null>;
  /** Open Comment threads on this row, when it has any the viewer can read. */
  comments?: ContentDatabaseItemComments;
}

/**
 * One row's value for one Property in a compact Collection read. The
 * Property's definition is the read's top-level `properties` entry with this
 * `propertyId`: a select's options can run to hundreds of kilobytes, so they
 * go once per read, not once per row.
 */
export type ContentDatabaseItemPropertyValue = Omit<
  DocumentProperty,
  "definition"
> & { propertyId: string };

/** A row in a compact Collection read; see `ContentDatabaseItemPropertyValue`. */
export type ContentDatabaseCompactItem = Omit<
  ContentDatabaseItem,
  "properties"
> & { properties: ContentDatabaseItemPropertyValue[] };

/**
 * A row as a Collection read sends it. Content's own frontend, and callers
 * that pass `compactRows`, get compact rows; every other caller gets rows that
 * carry their definitions.
 */
export type ContentDatabaseItemPayload =
  | ContentDatabaseItem
  | ContentDatabaseCompactItem;

export interface ContentDatabaseItemComments {
  /** Open threads on the row's Page, whatever each one targets. */
  open: number;
  /** Open threads on each Property, keyed by Property ID. */
  properties: Record<
    string,
    {
      open: number;
      /** The most recently started open thread on that Property. */
      latestThreadId: string;
    }
  >;
}

export interface ContentDatabaseMutationTarget {
  authorityScope:
    | { kind: "personal"; id: string }
    | { kind: "organization"; id: string };
  spaceId: string;
  databaseId: string;
  databaseDocumentId: string;
}

export interface ContentDatabaseMutationContract {
  target: ContentDatabaseMutationTarget;
  schemaRevision: string;
  naturalKeyPropertyId: string | null;
  properties: Array<{
    id: string;
    name: string;
    type: DocumentPropertyType;
    writable: boolean;
    sourceManaged: boolean;
    /** Set on properties Content maintains itself, such as the Builder status. */
    systemRole: string | null;
    acceptedShape: string | null;
    options: DocumentPropertyOptions;
  }>;
}

export interface ContentDatabaseRowMutationReceipt {
  receiptId: string;
  operation: "create" | "update" | "upsert";
  outcome: "created" | "updated" | "unchanged";
  target: ContentDatabaseMutationTarget;
  schemaRevision: string;
  row: {
    itemId: string;
    documentId: string;
    urlPath: string;
    rowRevision: string;
  };
  affected: { title: boolean; propertyIds: string[] };
  idempotency: {
    key: string;
    result: "applied" | "replayed";
    payloadDigest: string;
  };
  replay?: ContentDatabaseReceiptReplay;
  revisions: { before: string | null; after: string };
  readback: {
    verified: true;
    title: string;
    propertyValues: Record<string, DocumentPropertyValue>;
    /** Absent on receipts stored before property generations existed. */
    propertyGenerations?: Record<string, number>;
    /** Absent on receipts stored before change IDs existed. */
    propertyChangeIds?: Record<string, number | null>;
  };
}

export interface ContentDatabaseReceiptReplay {
  readback: "historical";
  recordedAt: string;
  freshRead: { action: "get-content-database"; databaseId: string };
}

export interface ContentDatabaseRowMutationResult {
  receipt: ContentDatabaseRowMutationReceipt;
  createdItem?: ContentDatabaseItem;
}

export interface ContentDatabaseRowPatchReceipt {
  itemId: string;
  documentId: string;
  outcome: "updated" | "unchanged";
  affected: { title: boolean; propertyIds: string[] };
  revisions: { before: string; after: string };
  readback: {
    verified: true;
    title?: string;
    propertyValues: Record<string, DocumentPropertyValue>;
    /** Absent on receipts stored before property generations existed. */
    propertyGenerations?: Record<string, number>;
    /** Absent on receipts stored before change IDs existed. */
    propertyChangeIds?: Record<string, number | null>;
  };
}

export interface ContentDatabaseRowPatchBatchResult {
  receipt: {
    receiptId: string;
    target: ContentDatabaseMutationTarget;
    schemaRevision: string;
    idempotency: {
      key: string;
      result: "applied" | "replayed";
      payloadDigest: string;
    };
    replay?: ContentDatabaseReceiptReplay;
    counts: { requested: number; updated: number; unchanged: number };
    rows: ContentDatabaseRowPatchReceipt[];
  };
}

export interface ContentDatabaseSourceOverlay {
  sourceId: string;
  sourceName: string;
  sourceRowId: string;
  values: Record<string, DocumentPropertyValue>;
  fields: ContentDatabaseSourceFieldMapping[];
}

export type ContentDatabaseSourceType =
  | "mock-local"
  | "builder-cms"
  | "local-table"
  | "notion-database"
  | "local-folder"
  | "github"
  | "github-pull-requests";
export type ContentDatabaseSourceTruthPolicy =
  | "database_primary"
  | "source_primary"
  | "reviewed_bidirectional";
export type ContentDatabaseSourceSyncState =
  | "idle"
  | "linked"
  | "refreshing"
  | "error";
export type ContentDatabaseSourceFreshness = "unknown" | "fresh" | "stale";
export type ContentDatabaseSourceWriteOwner = "local" | "source" | "derived";
export type ContentDatabaseSourcePushMode =
  | "none"
  | "autosave"
  | "draft"
  | "publish";
export type ContentDatabaseSourceWriteMode =
  | "read_only"
  | "stage_only"
  | "publish_updates";
export type BuilderCmsPublicationTransitionIntent = "publish" | "unpublish";
export const BUILDER_CMS_SAFE_WRITE_MODEL = "agent-native-blog-article-test";
export const BUILDER_CMS_BLOG_ARTICLE_MODEL = "blog-article";
export const BUILDER_CMS_WRITABLE_MODELS: readonly string[] = [
  BUILDER_CMS_SAFE_WRITE_MODEL,
  BUILDER_CMS_BLOG_ARTICLE_MODEL,
];
export const BUILDER_CMS_WRITABLE_MODELS_LABEL =
  BUILDER_CMS_WRITABLE_MODELS.join(" and ");
export function isBuilderCmsWritableModel(model: unknown): boolean {
  return (
    typeof model === "string" && BUILDER_CMS_WRITABLE_MODELS.includes(model)
  );
}
export type ContentDatabaseSourceChangeDirection = "incoming" | "outbound";
export type ContentDatabaseSourceChangeState =
  | "proposed"
  | "pending_push"
  | "staged_revision"
  | "approved"
  | "applied"
  | "rejected";
export type ContentDatabaseSourceChangeKind =
  | "field_update"
  | "body_update"
  | "metadata_update"
  | "revision_save";
export type ContentDatabaseSourceReviewDecision = "approved" | "rejected";
export type ContentDatabaseSourceRiskLevel = "low" | "medium" | "high";
export type ContentDatabaseSourceConflictState = "none" | "source_changed";
export type ContentDatabaseSourceExecutionState =
  | "ready"
  | "write_disabled"
  | "blocked"
  | "running"
  | "response_received"
  | "reconciliation_required"
  | "succeeded"
  | "failed";

export interface ContentDatabaseSourceCapabilities {
  canRefresh: boolean;
  canCreateChangeSets: boolean;
  canWriteFields: boolean;
  canWriteBody: boolean;
  canPush: boolean;
  canPull: boolean;
  canPublish: boolean;
  canDelete: boolean;
  canStageLocalRevision: boolean;
  liveWritesEnabled: boolean;
  readOnlyRefresh: boolean;
  canRename?: boolean;
  canReveal?: boolean;
  canUseLocalComponents?: boolean;
}

export interface ContentRepositoryIdentity {
  localId: string;
  providerBinding?: { provider: "github"; repositoryId: string };
}

export interface ContentWorkingCopyIdentity {
  id: string;
  repositoryId?: string;
  kind: "persistent" | "temporary";
  name: string;
  branch?: string;
  commit?: string;
  deviceId: string;
  localOnly: boolean;
  shareable: boolean;
}

export interface ContentLocalSourceIdentity {
  repository?: ContentRepositoryIdentity;
  workingCopy: ContentWorkingCopyIdentity;
}

export interface ContentDatabaseSourceFieldMapping {
  id: string;
  propertyId: string | null;
  propertyName: string | null;
  localFieldKey: string;
  sourceFieldKey: string;
  sourceFieldLabel: string;
  sourceFieldType: string;
  mappingType: "title" | "property" | "system";
  writeOwner: ContentDatabaseSourceWriteOwner;
  readOnly: boolean;
  provenance: string;
  freshness: ContentDatabaseSourceFreshness;
  lastSyncedAt: string | null;
}

export interface ContentDatabaseSourceRow {
  id: string;
  databaseItemId: string;
  documentId: string;
  sourceRowId: string;
  sourceQualifiedId: string;
  sourceDisplayKey: string;
  sourceValues?: Record<string, DocumentPropertyValue>;
  provenance: string;
  syncState: ContentDatabaseSourceSyncState;
  freshness: ContentDatabaseSourceFreshness;
  lastSyncedAt: string | null;
  lastSourceUpdatedAt: string | null;
}

export interface ContentDatabaseSourceFieldChange {
  propertyId: string | null;
  propertyName: string | null;
  localFieldKey: string;
  sourceFieldKey: string;
  currentValue: DocumentPropertyValue;
  proposedValue: DocumentPropertyValue;
  builderValueJson?: string;
}

export interface ContentDatabaseSourceBodyChange {
  summary: string;
  currentExcerpt: string | null;
  proposedExcerpt: string | null;
  currentHash?: string | null;
  proposedHash?: string | null;
  proposedContent?: string | null;
  proposedBlocksJson?: string | null;
  sidecarsJson?: string | null;
  warnings?: string[];
  textOnly?: boolean;
  currentEmpty?: true;
}

export interface ContentDatabaseSourceReviewEvent {
  id: string;
  reviewerEmail: string;
  decision: ContentDatabaseSourceReviewDecision;
  stateFrom: ContentDatabaseSourceChangeState;
  stateTo: ContentDatabaseSourceChangeState;
  note: string | null;
  createdAt: string;
}

export interface ContentDatabaseSourceExecution {
  id: string;
  changeSetId: string;
  adapter: string;
  pushMode: ContentDatabaseSourcePushMode;
  state: ContentDatabaseSourceExecutionState;
  idempotencyKey: string;
  summary: string;
  payload: Record<string, unknown>;
  payloadUnavailable?: true;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ContentDatabaseSourceChangeSet {
  id: string;
  databaseItemId: string | null;
  documentId: string | null;
  kind: ContentDatabaseSourceChangeKind;
  direction: ContentDatabaseSourceChangeDirection;
  state: ContentDatabaseSourceChangeState;
  pushMode: ContentDatabaseSourcePushMode | null;
  localOnly: boolean;
  summary: string;
  fieldChanges: ContentDatabaseSourceFieldChange[];
  bodyChange: ContentDatabaseSourceBodyChange | null;
  riskLevel: ContentDatabaseSourceRiskLevel;
  riskReasons: string[];
  conflictState: ContentDatabaseSourceConflictState;
  /**
   * A publish or unpublish picked for this row's Builder entry. The review
   * preselects it; the push still has to send it.
   */
  stagedPublicationTransition?: BuilderCmsPublicationTransitionIntent;
  reviewEvents: ContentDatabaseSourceReviewEvent[];
  executions: ContentDatabaseSourceExecution[];
  createdAt: string;
  updatedAt: string;
}

export type ContentDatabaseSourceJoinKind = "identity" | "reference";

export interface ContentDatabaseSourceJoin {
  kind: ContentDatabaseSourceJoinKind;
  collection: string | null;
  localExpr: string;
  remoteKeyField: string;
  normalizationFormula: string;
}

export type ContentDatabaseSourceRole = "primary" | "secondary";

export interface ContentDatabaseColumnBinding {
  propertyId: string | null;
  localFieldKey: string | null;
  role: "primary" | "mirror";
  primarySourceId: string | null;
  sourceFieldKey: string;
}

export interface ContentDatabaseCanonicalKey {
  propertyId: string | null;
  label: string;
  type: string;
}

export interface ContentDatabaseSourceFederation {
  role: ContentDatabaseSourceRole;
  keyField: string;
  normalizationFormula: string;
  join: ContentDatabaseSourceJoin;
  canonicalKey?: ContentDatabaseCanonicalKey;
  columnBindings?: ContentDatabaseColumnBinding[];
}

export interface ContentDatabaseSource {
  id: string;
  databaseId: string;
  sourceType: ContentDatabaseSourceType;
  sourceName: string;
  sourceTable: string;
  syncState: ContentDatabaseSourceSyncState;
  freshness: ContentDatabaseSourceFreshness;
  lastRefreshedAt: string | null;
  lastSourceUpdatedAt: string | null;
  lastError: string | null;
  capabilities: ContentDatabaseSourceCapabilities;
  metadata: {
    primaryKey: string;
    titleField: string;
    naturalKeyField?: string | null;
    pushMode?: ContentDatabaseSourcePushMode;
    pushModeLabel?: string | null;
    pushModeDescription?: string | null;
    writeMode?: ContentDatabaseSourceWriteMode;
    allowPublicationTransitions?: boolean;
    notes?: string | null;
    readMode?: "fixture" | "builder-api" | (string & {}) | null;
    connectionId?: string | null;
    connectionLabel?: string | null;
    builderSpacePublicKey?: string | null;
    truthPolicy?: ContentDatabaseSourceTruthPolicy;
    syncPolicy?: "manual" | "keep_in_sync";
    liveBridgeEnabled?: boolean;
    localIdentity?: ContentLocalSourceIdentity;
    liveReadConfigured?: boolean;
    lastReadEntryCount?: number;
    lastReadMatchedRowCount?: number;
    lastReadLimit?: number;
    lastReadFetchedEntryCount?: number;
    lastReadCollectionCount?: number;
    lastReadPartial?: boolean;
    lastReadHasMore?: boolean;
    lastReadNextOffset?: number;
    activeReadStartedAt?: string;
    lastReadSuspiciousEmpty?: boolean;
    sourceFetchState?: "idle" | "fetching" | "error";
    allowDraftWrites?: boolean;
    allowPublishWrites?: boolean;
    allowedWriteModes?: ContentDatabaseSourcePushMode[];
    builderModelFields?: BuilderCmsModelFieldSummary[];
    federation?: ContentDatabaseSourceFederation;
    github?: ContentGitHubSourceStatus;
    githubPullRequests?: ContentGitHubPullRequestsSourceStatus;
  };
  fields: ContentDatabaseSourceFieldMapping[];
  rows: ContentDatabaseSourceRow[];
  changeSets: ContentDatabaseSourceChangeSet[];
  projection?: {
    rows: "complete" | "page" | "omitted";
    changeSets: "complete" | "page" | "omitted";
  };
  bodyHydration?: ContentDatabaseBodyHydrationSummary;
}

/** Where a GitHub folder link stands, for its status line and agents. */
export interface ContentGitHubSourceStatus {
  owner: string;
  repo: string;
  branch: string;
  path: string;
  folderUrl: string;
  mode: GitHubSourceMode;
  /** The commit every row matches, once a sync has finished. */
  syncedCommitSha: string | null;
  syncedAt: string | null;
  /** Last time Content asked GitHub whether the branch moved. */
  checkedAt: string | null;
  /** A newer commit that's partly applied; refresh again to finish it. */
  pendingCommitSha: string | null;
  progress: { done: number; total: number } | null;
  files: number;
  /** Up to 50 of the skipped files, with why each was skipped. */
  skipped: Array<{ path: string; reason: GitHubSourceSkipReason }>;
  /** How many files were skipped in all. */
  skippedCount: number;
  /** Images not shown yet because file storage isn't set up or failed. */
  imagesWaiting: number;
  /** Whether file storage is set up but couldn't save some of those images. */
  imagesFailed: boolean;
  /** Whether the last sync found file storage set up while images waited. */
  storageReady: boolean;
  problem: {
    code: GitHubSourceProblemCode;
    message: string;
    at: string;
  } | null;
}

/** Where a GitHub pull requests link stands, for the Sources panel and agents. */
export interface ContentGitHubPullRequestsSourceStatus {
  /** The GitHub search the rows follow, or null to keep only added ones. */
  search: string | null;
  /** The search on github.com. */
  searchUrl: string | null;
  /** Pull requests added by link, which stay after they merge or close. */
  added: number;
  mode: "view_only";
  /** Last time Content asked GitHub. */
  checkedAt: string | null;
  /** Last time every row matched GitHub. */
  syncedAt: string | null;
  rows: number;
  /** How many pull requests the search found in all. */
  searchTotal: number | null;
  problem: {
    code: GitHubPullRequestsProblemCode;
    message: string;
    at: string;
  } | null;
}

export interface ContentDatabaseSourceStatusResponse {
  database: ContentDatabase;
  mode: "local" | "source-backed";
  summary: string;
  source: ContentDatabaseSource | null;
}

export interface BuilderCmsModelFieldSummary {
  name: string;
  label?: string;
  type: string;
  inputType?: string;
  model?: string;
  enum?: string[];
  options?: string[];
  required: boolean;
}

export interface BuilderCmsModelSummary {
  id: string;
  name: string;
  displayName: string;
  kind: string;
  fields: BuilderCmsModelFieldSummary[];
}

export interface BuilderCmsModelsResponse {
  state: "live" | "unconfigured" | "error";
  models: BuilderCmsModelSummary[];
  fetchedAt: string;
  message: string | null;
}

export interface NotionDatabaseSourceSummary {
  id: string;
  name: string;
  url: string | null;
}

export interface NotionDatabaseSourcesResponse {
  connected: boolean;
  workspaceName: string | null;
  sources: NotionDatabaseSourceSummary[];
  hasMore: boolean;
  nextCursor: string | null;
}

export interface ContentDatabaseResponse {
  configurationRevision?: string;
  setupContract?: ContentDatabaseSetupContract;
  database: ContentDatabase;
  properties: DocumentProperty[];
  items: ContentDatabaseItem[];
  source: ContentDatabaseSource | null;
  contextPath?: ContentContextPathEntry[];
  sources?: ContentDatabaseSource[];
  pagination?: {
    offset: number;
    limit: number;
    totalItems: number;
    returnedItems: number;
    hasMore: boolean;
  };
  createdItemId?: string;
  createdItem?: ContentDatabaseItem;
  createdDocumentId?: string;
  createdDocumentUpdatedAt?: string;
  duplicatedItemId?: string;
  duplicatedDocumentId?: string;
  duplicatedItemIds?: string[];
  duplicatedItems?: ContentDatabaseItem[];
  duplicatedDocumentIds?: string[];
  deletedItemIds?: string[];
  deletedDocumentIds?: string[];
  removedItemIds?: string[];
  removedDocumentIds?: string[];
  removedCount?: number;
  timings?: BuilderActionTiming[];
  tableQueryMode?: "server" | "client-required";
  mutationContract?: ContentDatabaseMutationContract;
  attachPreview?: {
    sourceTable: string;
    fetchedAt: string;
    importedItemCount?: number;
    complete?: boolean;
  };
}

/**
 * A Collection read as sent, with rows in either shape (see
 * `ContentDatabaseItemPayload`). `hydrateContentDatabaseResponse` attaches
 * the definitions from `properties` to compact rows.
 */
export type ContentDatabaseResponsePayload = Omit<
  ContentDatabaseResponse,
  "items" | "createdItem" | "duplicatedItems"
> & {
  items: ContentDatabaseItemPayload[];
  createdItem?: ContentDatabaseItemPayload;
  duplicatedItems?: ContentDatabaseItemPayload[];
};

export type ContentDatabaseItemsPageResponse = Pick<
  ContentDatabaseResponse,
  | "items"
  | "properties"
  | "source"
  | "sources"
  | "pagination"
  | "tableQueryMode"
>;

/**
 * One page of rows as sent. A compact page carries the definitions its rows
 * name in `properties`; a page whose rows carry their own has none.
 */
export type ContentDatabaseItemsPagePayload = Pick<
  ContentDatabaseResponsePayload,
  "items" | "source" | "sources" | "pagination" | "tableQueryMode"
> &
  Partial<Pick<ContentDatabaseResponsePayload, "properties">>;

export type ContentDatabaseNavigationSort =
  | "custom"
  | "name"
  | "created"
  | "last_edited";

export interface ContentDatabaseNavigationItem {
  membershipId: string;
  membershipPosition: number;
  documentId: string;
  parentId: string | null;
  title: string;
  icon: string | null;
  type: "page" | "database" | "folder";
  hasChildren: boolean;
  spaceId: string | null;
  sourceKind: string | null;
  canMove?: boolean;
  isFavorite: boolean;
  canEdit: boolean;
  canManage: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ContentDatabaseNavigationPageResponse {
  items: ContentDatabaseNavigationItem[];
  pagination: {
    limit: number;
    hasMore: boolean;
    nextCursor: string | null;
  };
  /**
   * First pages of the requested expanded folders, by parent document ID. A
   * folder with no children the caller can see is left out.
   */
  branches?: Record<string, ContentDatabaseNavigationPage>;
  /**
   * Present when the read asked for expanded folders: true when the cap on
   * branches per read left out folders it could have opened, which then read
   * their own pages.
   */
  branchesTruncated?: boolean;
  groups?: ContentDatabaseNavigationGroup[];
  locatedGroupIds?: string[];
}

/** One Files navigation page on its own, without expanded folders. */
export type ContentDatabaseNavigationPage = Omit<
  ContentDatabaseNavigationPageResponse,
  "branches" | "branchesTruncated" | "groups" | "locatedGroupIds"
>;

export interface ContentDatabaseNavigationGroup {
  id: string;
  label: string;
  unset: boolean;
  count: number;
  page: ContentDatabaseNavigationPage;
}

export interface BuilderActionTiming {
  name: string;
  durationMs: number;
}

export interface ContentDatabaseUnavailableResponse {
  available: false;
  reason: "deleted" | "not_found";
  databaseId: string;
  documentId?: string | null;
  deletedAt?: string | null;
  message: string;
}

export interface ContentDatabaseSourceFieldPropertyResponse {
  databaseId: string;
  documentId: string;
  property: DocumentProperty;
  sourceField: ContentDatabaseSourceFieldMapping;
  itemValues?: Array<{
    itemId: string;
    documentId: string;
    value: DocumentPropertyValue;
  }>;
}

export interface CreateDatabaseRequest {
  idempotencyKey?: string;
  documentId?: string;
  newDocumentId?: string;
  spaceId?: string;
  parentId?: string | null;
  title?: string;
  description?: string;
}

export interface CreateInlineDatabaseRequest {
  hostDocumentId: string;
  title?: string;
  description?: string;
  newDocumentId?: string;
  ownerBlockId?: string;
  table?: TableCollectionSeed;
}

export interface CreateInlineDatabaseResponse {
  database: ContentDatabase;
  block: {
    databaseId: string;
    databaseDocumentId: string;
    ownerBlockId: string;
  };
}

export interface AddDatabaseItemRequest {
  target: ContentDatabaseMutationTarget;
  expectedSchemaRevision: string;
  idempotencyKey: string;
  title?: string;
  propertyValues?: Record<string, unknown>;
}

export interface UpdateDatabaseItemRequest extends AddDatabaseItemRequest {
  itemId: string;
  documentId: string;
  expectedRowRevision: string;
}

export interface UpsertDatabaseItemByKeyRequest extends AddDatabaseItemRequest {
  keyValue: string;
  expectedRowRevision: string | null;
}

export interface SubmitContentDatabaseFormRequest {
  databaseId: string;
  viewId?: string;
  title?: string;
  content?: string;
  propertyEntries?: Array<{ property: string; value: unknown }>;
  propertyValues?: Record<string, unknown>;
  idempotencyKey?: string;
}

export interface SubmitContentDatabaseFormResponse {
  databaseId: string;
  viewId: string;
  createdItemId: string;
  createdDocumentId: string;
  urlPath: string;
  deepLink: string;
  submittedProperties: Array<{ propertyId: string; name: string }>;
  submittedContent: boolean;
  verified: true;
}

export interface DuplicateDatabaseItemRequest {
  itemId?: string;
  documentId?: string;
  title?: string;
}

export const DATABASE_ROW_BATCH_LIMIT = 100;

export interface DatabaseItemsBatchRequest {
  databaseId?: string;
  documentId?: string;
  itemIds?: string[];
  documentIds?: string[];
}

export interface UpdateDatabaseItemsRequest extends DatabaseItemsBatchRequest {
  propertyId: string;
  value: DocumentPropertyValue;
}

export interface UpdateDatabaseItemsResponse {
  databaseId: string;
  /** The page backing the collection. */
  databaseDocumentId: string;
  propertyId: string;
  updated: number;
  failed: number;
  results: Array<{
    itemId: string;
    documentId: string;
    success: boolean;
    generation?: number;
    error?: string;
    errorCode?: string;
  }>;
}

export interface MoveDatabaseItemRequest {
  databaseId?: string;
  itemId?: string;
  documentId?: string;
  position: number;
}

export interface UpdateContentDatabaseViewRequest {
  databaseId: string;
  viewConfig: ContentDatabaseViewConfig;
}

export interface ContentDatabaseSourceJoinRequest {
  canonicalKey: { propertyId?: string | null; label: string; type?: string };
  primary: { keyField: string; normalizationFormula: string };
  secondary: { keyField: string; normalizationFormula: string };
  columnBindings?: ContentDatabaseColumnBinding[];
}

export interface AttachContentDatabaseSourceRequest {
  databaseId?: string;
  documentId?: string;
  sourceType?: ContentDatabaseSourceType;
  sourceName?: string;
  sourceTable?: string;
  builderFieldPaths?: string[];
  relationshipMode?: "items" | "details";
  join?: ContentDatabaseSourceJoinRequest;
  mode?: "replace" | "add";
  limit?: number;
  offset?: number;
}

export interface ContentDatabaseSourceAttachmentAck {
  responseProjection: "ack";
  databaseId: string;
  documentId: string;
  sourceId: string;
  sourceType: ContentDatabaseSourceType;
  sourceTable: string;
  importedItemCount: number;
  fetchedAt: string;
}

export type ContentDatabaseSourceAttachmentResult =
  | ContentDatabaseResponsePayload
  | ContentDatabaseSourceAttachmentAck;

export interface BuilderCmsAttachPreviewResponse {
  databaseId: string;
  documentId: string;
  sourceTable: string;
  base: ContentDatabaseResponsePayload;
  items: ContentDatabaseItem[];
  fetchedAt: string;
  hasMore: boolean;
}

export interface ChangeContentDatabaseSourceRoleRequest {
  databaseId?: string;
  documentId?: string;
  sourceId: string;
  relationshipMode: "items" | "details";
  join?: ContentDatabaseSourceJoinRequest;
  limit?: number;
  offset?: number;
}

export interface ContentDatabaseSummary {
  databaseId: string;
  documentId: string;
  spaceId: string | null;
  title: string;
  description: string;
}

export interface ContentSystemCollectionSummary {
  databaseId: string;
  documentId: string;
  title: string;
  spaceId: string | null;
  spaceName: string | null;
  spaceKind: string | null;
  systemRole: string;
}

export interface ContentDatabaseDescriptionResponse {
  configurationRevision?: string;
  mutationContract?: ContentDatabaseMutationContract;
  setupContract?: ContentDatabaseSetupContract;
  database: ContentDatabase;
  contextPath: ContentContextPathEntry[];
  properties: DocumentProperty[];
}

export interface ContentDatabaseSetupContract {
  target: { spaceId: string; databaseId: string; databaseDocumentId: string };
  databaseUrl: string;
  viewUrls: Array<{ viewId: string; url: string }>;
  supportedPropertyTypes: string[];
  canEditSchema: boolean;
  canEditViews: boolean;
  canManageLifecycle: boolean;
  sourceComposition: "unsupported";
  properties: Array<{
    propertyId: string;
    editable: boolean;
    reason: string | null;
  }>;
}

export interface ListContentDatabasesResponse {
  databases: ContentDatabaseSummary[];
  pagination: DocumentDiscoveryPagination;
  systemCollections?: ContentSystemCollectionSummary[];
}

export interface ContentDatabaseRowSearchResponse {
  databaseId: string;
  databaseDocumentId: string;
  rowCreation: {
    target: ContentDatabaseMutationTarget;
    schemaRevision: string;
  } | null;
  rows: Array<{ documentId: string; title: string; icon: string | null }>;
  pagination: DocumentDiscoveryPagination;
}

export interface TrashedContentDatabaseSummary {
  spaceId?: string | null;
  configurationRevision?: string;
  databaseId: string;
  title: string;
  documentId: string;
  ownerDocumentId: string | null;
  deletedAt: string;
  canPermanentlyDelete: boolean;
}

export interface ListTrashedContentDatabasesResponse {
  databases: TrashedContentDatabaseSummary[];
  hasMore?: boolean;
  nextOffset?: number | null;
}

export interface TrashedDocumentSummary {
  documentId: string;
  title: string;
  trashedAt: string;
}

export interface ListTrashedDocumentsResponse {
  documents: TrashedDocumentSummary[];
}

export interface SuggestSourceJoinKeyRequest {
  databaseId?: string;
  documentId?: string;
  candidateSourceType: ContentDatabaseSourceType;
  candidateSourceTable: string;
  sampleLimit?: number;
}

export interface SourceJoinSampleMatch {
  primaryRaw: string;
  secondaryRaw: string;
  ambiguous?: boolean;
  normalized: string;
  matched: boolean;
}

export interface SourceJoinSuggestion {
  source: "heuristic";
  canonicalKey: { propertyId: string | null; label: string; type: string };
  primary: { keyField: string; normalizationFormula: string };
  secondary: { keyField: string; normalizationFormula: string };
  sampleMatches: SourceJoinSampleMatch[];
  confidence: number;
}

export interface SuggestSourceJoinKeyResponse {
  state: "ok" | "no-primary" | "no-overlap";
  suggestion: SourceJoinSuggestion | null;
  message: string | null;
}

export interface RefreshContentDatabaseSourceRequest {
  databaseId?: string;
  documentId?: string;
  sourceId?: string;
  fullRefresh?: boolean;
  finishBuilderPagination?: boolean;
  builderContinuationRetry?: boolean;
  expectedBuilderContinuationOffset?: number;
}

export interface DisconnectContentDatabaseSourceRequest {
  databaseId?: string;
  documentId?: string;
  sourceId?: string;
}

export interface AddContentDatabaseSourceFieldPropertyRequest {
  databaseId?: string;
  documentId?: string;
  sourceFieldId: string;
  sourceId?: string;
  sourceFieldKey?: string;
}

export interface BindContentDatabaseSourceFieldRequest {
  databaseId?: string;
  documentId?: string;
  sourceFieldId: string;
  propertyId: string | null;
}

export interface StageBuilderRevisionRequest {
  databaseId?: string;
  documentId?: string;
  sourceId?: string;
}

export interface ReviewContentDatabaseSourceChangeSetRequest {
  databaseId?: string;
  documentId?: string;
  sourceId?: string;
  changeSetId: string;
  decision: "approve" | "reject";
  note?: string;
}

export interface PrepareBuilderSourceExecutionRequest {
  databaseId?: string;
  documentId?: string;
  sourceId?: string;
  changeSetId: string;
  pushModeConfirmation?: ContentDatabaseSourcePushMode;
  publicationTransition?: BuilderCmsPublicationTransitionIntent;
  confirmUnpublish?: boolean;
}

export interface CancelPreparedBuilderSourceUpdateRequest {
  databaseId?: string;
  documentId?: string;
  sourceId: string;
  changeSetId: string;
  note?: string;
}

export interface CancelPreparedBuilderSourceUpdateResponse extends ContentDatabaseResponsePayload {
  cancellation: {
    sourceId: string;
    changeSetId: string;
    executionIds: string[];
    status: "cancelled" | "already_cancelled";
    cancelledAt: string;
    cancelledBy: string;
  };
}

export interface ValidateBuilderSourceExecutionRequest {
  databaseId?: string;
  documentId?: string;
  sourceId?: string;
  changeSetId: string;
  idempotencyKey?: string;
  pushModeConfirmation?: ContentDatabaseSourcePushMode;
  publicationTransition?: BuilderCmsPublicationTransitionIntent;
  confirmUnpublish?: boolean;
}

export interface ExecuteBuilderSourceExecutionRequest {
  databaseId?: string;
  documentId?: string;
  sourceId?: string;
  changeSetId: string;
  idempotencyKey?: string;
  pushModeConfirmation?: ContentDatabaseSourcePushMode;
  publicationTransition?: BuilderCmsPublicationTransitionIntent;
  confirmUnpublish?: boolean;
}

export interface PrepareBuilderSourceReviewRequest {
  databaseId?: string;
  documentId?: string;
  sourceId?: string;
  changeSetIds?: string[];
  documentIds?: string[];
  pushModeConfirmation?: ContentDatabaseSourcePushMode;
  publicationTransition?: BuilderCmsPublicationTransitionIntent;
  confirmUnpublish?: boolean;
  transitions?: Record<string, ExecuteBuilderSourceBatchTransition>;
}

export interface ExecuteBuilderSourceBatchTransition {
  publicationTransition?: BuilderCmsPublicationTransitionIntent;
  confirmUnpublish?: boolean;
}

export interface ExecuteBuilderSourceBatchRequest {
  databaseId?: string;
  documentId?: string;
  sourceId?: string;
  changeSetIds?: string[];
  maxConcurrency?: number;
  transitions?: Record<string, ExecuteBuilderSourceBatchTransition>;
}

export type BuilderSourceBatchItemStatus =
  | "succeeded"
  | "blocked"
  | "reconciliation_required"
  | "failed";

export interface BuilderSourceBatchItemResult {
  changeSetId: string;
  status: BuilderSourceBatchItemStatus;
  message?: string;
  timings?: BuilderActionTiming[];
}

export interface ExecuteBuilderSourceBatchResponse {
  summary: {
    total: number;
    succeeded: number;
    blocked: number;
    reconciliationRequired: number;
    failed: number;
  };
  results: BuilderSourceBatchItemResult[];
  timings?: BuilderActionTiming[];
}

export interface SetContentDatabaseSourceWriteModeRequest {
  databaseId?: string;
  documentId?: string;
  sourceId?: string;
  expectedSourceTable?: string;
  liveWritesEnabled?: boolean;
  writeMode?: ContentDatabaseSourceWriteMode;
  allowPublicationTransitions?: boolean;
  allowedWriteModes?: Exclude<ContentDatabaseSourcePushMode, "none">[];
  allowDraftWrites?: boolean;
  allowPublishWrites?: boolean;
}

export type StageBuilderSourceBulkUpdateRowStatus =
  | "staged"
  | "unchanged"
  | "blocked";

export interface StageBuilderSourceBulkUpdateFieldRequest {
  propertyId?: string;
  localFieldKey?: string;
  sourceFieldKey?: string;
  value: DocumentPropertyValue;
}

export interface StageBuilderSourceBulkUpdateRequest {
  databaseId?: string;
  documentId?: string;
  sourceId?: string;
  itemIds?: string[];
  documentIds?: string[];
  field: StageBuilderSourceBulkUpdateFieldRequest;
  dryRun?: boolean;
}

export interface StageBuilderSourceBulkUpdateRowResult {
  itemId: string;
  documentId: string;
  title: string;
  status: StageBuilderSourceBulkUpdateRowStatus;
  message?: string;
  changeSetId?: string;
  fieldChange?: ContentDatabaseSourceFieldChange;
}

export interface StageBuilderSourceBulkUpdateResponse {
  dryRun: boolean;
  databaseId: string;
  documentId: string;
  sourceId: string;
  field: {
    propertyId: string | null;
    propertyName: string | null;
    localFieldKey: string;
    sourceFieldKey: string;
    sourceFieldLabel: string;
  };
  summary: {
    total: number;
    staged: number;
    unchanged: number;
    blocked: number;
  };
  rows: StageBuilderSourceBulkUpdateRowResult[];
  review: ContentDatabaseSourceReviewPayload | null;
}

export const BUILDER_CMS_WRITE_EFFECTS = [
  "autosave",
  "save_draft",
  "update_in_place",
  "create_draft",
  "publish",
  "unpublish",
] as const;

/**
 * `autosave` saves unpublished changes to a published entry; `save_draft`
 * saves a draft entry. Neither changes what is live.
 */
export type BuilderCmsWriteEffect = (typeof BUILDER_CMS_WRITE_EFFECTS)[number];

export function isBuilderCmsWriteEffect(
  value: unknown,
): value is BuilderCmsWriteEffect {
  return (BUILDER_CMS_WRITE_EFFECTS as readonly unknown[]).includes(value);
}

export function builderEntryEditorUrl(entryId: string) {
  return `https://builder.io/content/${encodeURIComponent(entryId)}`;
}

export type BuilderArticleAutosaveState =
  | "idle"
  | "saving"
  | "saved"
  | "waiting"
  | "failed"
  | "review";

export type BuilderArticleAutosaveReason =
  | "builder_editor_changes"
  | "checking_last_save"
  | "another_save_running"
  | "builder_body_unread"
  | "builder_body_unreadable"
  | "published"
  | "needs_review"
  | "edit_conflict"
  | "builder_changed"
  | "save_failed"
  | "unconfirmed_save";

export interface BuilderArticleAutosaveStatus {
  enabled: boolean;
  state: BuilderArticleAutosaveState;
  reason: BuilderArticleAutosaveReason | null;
  error: string | null;
  lastSavedAt: string | null;
  due: boolean;
  dueSoon: boolean;
  canSave: boolean;
}

export interface BuilderArticleRowStatus {
  documentId: string;
  databaseId: string;
  sourceId: string;
  databaseItemId: string;
  entryId: string | null;
  builderUrl: string | null;
  autosave: BuilderArticleAutosaveStatus | null;
}

export interface ListBuilderArticleAutosavesResponse {
  databaseId: string | null;
  sourceId: string | null;
  rows: BuilderArticleRowStatus[];
}

export interface ContentDatabaseSourceReviewRowSummary {
  changeSetId: string;
  databaseItemId: string | null;
  documentId: string | null;
  title: string;
  targetEntryId?: string | null;
  fieldChanges: ContentDatabaseSourceFieldChange[];
  bodyChange: ContentDatabaseSourceBodyChange | null;
  bodyDiff?: BuilderBodyDiff | null;
  riskLevel: ContentDatabaseSourceRiskLevel;
  riskReasons: string[];
  conflictState: ContentDatabaseSourceConflictState;
  stagedPublicationTransition?: BuilderCmsPublicationTransitionIntent;
  effect: BuilderCmsWriteEffect;
  execution: ContentDatabaseSourceExecution | null;
}

export interface ContentDatabaseSourceReviewPayload {
  summary: string;
  sourceName: string;
  sourceTable: string;
  totalRowCount?: number;
  preparedRowLimit?: number;
  pushMode: ContentDatabaseSourcePushMode;
  dryRunOnly: boolean;
  liveWritesEnabled: boolean;
  riskLevel: ContentDatabaseSourceRiskLevel;
  riskReasons: string[];
  rows: ContentDatabaseSourceReviewRowSummary[];
  result: {
    status:
      | "validated"
      | "blocked"
      | "stale"
      | "write_disabled"
      | "running"
      | "reconciliation_required"
      | "succeeded"
      | "failed";
    message: string;
  };
}

export interface PreviewBuilderSourceReviewRequest {
  databaseId?: string;
  documentId?: string;
  sourceId?: string;
  scope?: "selected" | "all";
  documentIds?: string[];
  bodyComparison?: "text" | "blocks";
  batchSize?: number;
  quickStart?: boolean;
}

export interface PreviewBuilderSourceReviewResponse {
  sourceId: string;
  sourceTable: string;
  changeSetIds: string[];
  review: ContentDatabaseSourceReviewPayload | null;
  bodyComparison?: "text" | "blocks";
  documentIds?: string[];
  remainingDocumentIds?: string[];
  blocksCheckDocumentIds?: string[];
  timings?: BuilderActionTiming[];
}

export interface PrepareBuilderSourceReviewResponse {
  review: ContentDatabaseSourceReviewPayload;
  preparedChangeSetMappings: Array<{
    requestedChangeSetId: string;
    preparedChangeSetId: string;
  }>;
  unchangedChangeSetIds?: string[];
  timings?: BuilderActionTiming[];
}

export interface ProcessBuilderBodyHydrationRequest {
  sourceId: string;
  documentId?: string;
  limit?: number;
  retryFailed?: boolean;
  retryTerminal?: boolean;
}

export interface ProcessBuilderBodyHydrationResponse {
  sourceId: string;
  processed: number;
  succeeded: number;
  failed: number;
  remaining: number;
  ready: number;
  nextAttemptAt: string | null;
}
