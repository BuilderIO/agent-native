import { appPath } from "@agent-native/core/client/api-path";
import {
  getBrowserTabId,
  setClientAppState,
  useActionQuery,
  useSession,
} from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { useLabState } from "@agent-native/core/client/labs";
import { useIsMcpAppWidgetEmbed } from "@agent-native/core/client/mcp-app-host";
import { reportWriteFailure } from "@agent-native/core/client/write-failure";
import { FilterMenu, FilterMenuWords } from "@agent-native/toolkit/app/filters";
import {
  BuilderConnectPopover,
  useBuilderConnectFlow,
  useBuilderStatus,
} from "@agent-native/toolkit/app/settings";
import { writeClipboardText } from "@agent-native/toolkit/clipboard";
import type { DataGridColumn } from "@agent-native/toolkit/data-grid";
import {
  CONTENT_DATABASE_PERSONAL_VIEW_OVERRIDES_VERSION,
  type BuilderCmsModelSummary,
  type ContentDatabaseItem,
  type ContentDatabaseResponse,
  type ContentDatabaseResponsePayload,
  type ContentDatabaseSourceAttachmentResult,
  type ContentDatabaseSource,
  type ContentDatabaseSourceChangeSet,
  type ContentDatabaseSourceJoinRequest,
  type ContentDatabaseSourceReviewPayload,
  type ContentDatabaseSourceWriteMode,
  type ProcessBuilderBodyHydrationResponse,
  type SourceJoinSuggestion,
  type ContentDatabasePersonalViewOverrides,
  type ContentDatabaseView,
  type ContentDatabaseViewConfig,
  type ContentDatabaseColumnCalculation,
  type ContentDatabaseFilter,
  type ContentDatabaseFilterMode,
  type ContentDatabaseFilterOperator,
  type ContentDatabaseFormQuestion,
  type ContentDatabaseItemLayout,
  type ContentDatabaseItemsPageResponse,
  type ContentDatabaseOpenPagesIn,
  type ContentDatabaseRowDensity,
  type ContentDatabaseSort,
  type ContentDatabaseSortDirection,
  type ContentDatabaseTableQuery,
  type ContentDatabaseViewType,
  type Document,
  type DocumentProperty,
  type DocumentPropertyOption,
  type DocumentPropertyType,
  type DocumentPropertyValue,
  DATABASE_ROW_BATCH_LIMIT,
  isBuilderCmsWritableModel,
} from "@shared/api";
import { contentRecentHref } from "@shared/content-personal-navigation";
import { contentDatabaseFormQuestions } from "@shared/database-form";
import { contentDatabaseItemLayoutField } from "@shared/database-item-layout";
import {
  CONTENT_DATABASE_FILTER_ME,
  applyContentDatabaseTableQuery,
  contentDatabaseFilterDateBound,
  contentDatabaseFilterIsActive,
  contentDatabaseFilterValueIsMe,
  contentDatabaseFilterToday,
  contentDatabaseRequiredFilters,
} from "@shared/database-query";
import { hydrateContentDatabaseItems } from "@shared/database-row-properties";
import {
  clampDatabaseColumnWidth,
  DATABASE_COLUMN_MAX_WIDTH,
  DATABASE_ICON_ONLY_HEADER_WIDTH,
  DATABASE_NAME_COLUMN_DEFAULT_WIDTH,
  DATABASE_NARROW_HEADER_WIDTH,
  DATABASE_PROPERTY_COLUMN_DEFAULT_WIDTH,
  databaseCellOptionsRoom,
  databaseColumnFitWidth,
  databaseColumnWrapsByDefault,
  databaseHeaderFitWidth,
  type DatabaseTableColumnKind,
} from "@shared/database-table-column-sizing";
import {
  databaseColumnWraps,
  databaseTableColumnIds,
  databaseFrozenColumnIds,
  reorderDatabaseTableColumn,
} from "@shared/database-table-columns";
import { GITHUB_PULL_REQUESTS_SOURCE_TYPE } from "@shared/github-pull-requests";
import { GITHUB_SOURCE_TYPE } from "@shared/github-source";
import {
  CONTENT_DEPENDENCIES,
  CONTENT_KEYBOARD_EDITING,
  CONTENT_SUB_ITEMS,
} from "@shared/labs";
import {
  type DocumentPropertyOptionColor,
  countWords,
  documentPropertyDateKey,
  evaluateNormalizationFormula,
  formatWordCount,
  formulaValueText,
  isComputedPropertyType,
  isEmptyPropertyValue,
  isBlockedByProperty,
  isPrimaryBlocksField,
  isSubItemsParentProperty,
} from "@shared/properties";
import {
  IconArrowDown,
  IconArrowLeft,
  IconArrowRight,
  IconArrowUp,
  IconAdjustmentsHorizontal,
  IconArrowsDiagonal,
  IconBrandGithub,
  IconCalendar,
  IconCalendarDue,
  IconCalendarEvent,
  IconCalendarOff,
  IconChevronRight,
  IconCopy,
  IconChevronDown,
  IconCheck,
  IconDots,
  IconExternalLink,
  IconEye,
  IconFilter,
  IconFileText,
  IconFolder,
  IconForms,
  IconGripVertical,
  IconLayoutKanban,
  IconLayoutGrid,
  IconList,
  IconLock,
  IconMinus,
  IconPlus,
  IconPlugConnected,
  IconPencil,
  IconRefresh,
  IconSearch,
  IconStarOff,
  IconTable,
  IconTimeline,
  IconTrash,
  IconWebhook,
  IconX,
} from "@tabler/icons-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  memo,
  startTransition,
  useContext,
  useEffect,
  useCallback,
  useId,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type CSSProperties,
  type DragEvent as ReactDragEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { toast } from "sonner";

import { SidebarTriggerContext } from "@/components/layout/sidebar-trigger";
import { QueryErrorState } from "@/components/QueryErrorState";
import {
  contentSpaceForCatalogItem,
  createContentSpaceSelectionQueue,
  SELECTED_CONTENT_SPACE_STORAGE_KEY,
  selectContentSpace,
} from "@/components/sidebar/select-content-space";
import { sidebarPageLinks } from "@/components/sidebar/SidebarRowActions";
import { WorkspaceSourceMenu } from "@/components/sidebar/WorkspaceSourceMenu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  cachedDocumentPropertyState,
  forgetDocumentPropertyChanges,
  groupDocumentPropertyChanges,
  recordDocumentPropertyChange,
  startDocumentPropertySave,
  withExpectedGeneration,
} from "@/hooks/document-property-undo";
import { useBuilderSourceReviewBatches } from "@/hooks/use-builder-source-review-batches";
import {
  applyOptimisticBuilderWriteMode,
  contentDatabaseQueryFilter,
  isContentDatabaseUnavailable,
  useAddDatabaseItem,
  useAddContentDatabaseSourceFieldProperty,
  useAttachContentDatabaseSource,
  useBuilderCmsAttachPreview,
  useBuilderCmsModels,
  useCancelPreparedBuilderSourceUpdate,
  useChangeContentDatabaseSourceRole,
  useContentDatabase,
  useContentDatabasePersonalView,
  useContentDatabases,
  useRemoveDatabaseItems,
  useDisconnectContentDatabaseSource,
  useDuplicateDatabaseItem,
  useDuplicateDatabaseItems,
  useExecuteBuilderSourceExecution,
  useMoveDatabaseItem,
  useMaterializeBuilderRequiredFields,
  useNotionDatabaseSources,
  usePrepareBuilderSourceReview,
  useProcessBuilderBodyHydration,
  useRefreshContentDatabaseSource,
  useSetContentDatabaseSourceWriteMode,
  useSuggestSourceJoinKey,
  useUpdateDatabaseItem,
  useUpdateContentDatabasePersonalView,
  useUpdateContentDatabaseView,
  type ContentDatabaseViewSaveRequest,
  type ContentDatabaseViewSaveResponse,
  writeBuilderAttachPreviewToCache,
} from "@/hooks/use-content-database";
import { useUpdateContentPersonalNavigation } from "@/hooks/use-content-personal-navigation";
import { useRecordContentVisit } from "@/hooks/use-content-recent";
import {
  useContentSpaces,
  useDeleteContentSpace,
} from "@/hooks/use-content-spaces";
import {
  propertyReadPrecondition,
  useConfigureDocumentProperty,
  useDeleteDocumentProperty,
  useSetDocumentProperty,
  useUpdateDatabaseItems,
} from "@/hooks/use-document-properties";
import {
  isDocumentUpdateConflict,
  isDocumentUpdatePreservationRequired,
  isDocumentUpdateSuperseded,
  type DocumentUpdateResult,
  useCreateDocument,
  useDeleteDocument,
  useDocument,
  seedDatabaseItemDocumentCaches,
  startDatabaseItemPreviewReads,
  useUpdateDocument,
} from "@/hooks/use-documents";
import { useElementWidthValue } from "@/hooks/use-element-width-value";
import { useLocalStorage } from "@/hooks/use-local-storage";
import { useStableCallback } from "@/hooks/use-stable-callback";
import { useStableRecord } from "@/hooks/use-stable-record";
import { messagesByLocale } from "@/i18n-data";
import {
  isStalePropertyRead,
  optionRemovalErrorMessage,
  workspaceReferenceErrorMessage,
} from "@/lib/content-action-errors";
import { rememberPageShape } from "@/lib/page-startup-hints";
import { startupAnchor } from "@/lib/startup-timing";
import { cn } from "@/lib/utils";

import { resolveBuilderCmsWriteEffect } from "../../../../actions/_builder-cms-write-adapter.js";
import { ContentIcon, contentIconValue } from "../../icons/ContentIcon";
import {
  databaseItemBodyHydrationIsPending,
  isEffectivelyEmptyDocumentContent,
} from "../body-hydration";
import {
  builderBodyHydrationMutationMadeProgress,
  builderBodyHydrationPumpKey,
  builderBodyHydrationRetryDelayMs,
  shouldPumpBuilderBodyHydration,
} from "../builder-body-hydration-pump";
import {
  BUILDER_REVIEW_CHECK_BATCH_SIZE,
  chunkBuilderReviewIds,
  mergeBuilderReviewBatch,
} from "../database-sources/builder-review-batches";
import {
  BuilderArticleAutosaveRunner,
  BuilderArticleCellStatus,
} from "../database-sources/BuilderArticleAutosave";
import {
  BuilderReviewOpeningPanel,
  type BuilderReviewOpeningPanelHandle,
} from "../database-sources/BuilderReviewOpeningPanel";
import {
  BuilderSourceReviewDialog,
  type BuilderReviewPublicationTransitions,
} from "../database-sources/BuilderSourceReviewDialog";
import { isViewOnlyGitHubPage } from "../document-collaboration";
import { leaveEscapeToPagePanel } from "../document-page-panel-state";
import {
  PageEditorSurface,
  type PageCommentIntent,
  type PageEditorSession,
} from "../DocumentEditor";
import {
  AddProperty,
  PropertyManagementPopover,
  PropertyValuePopover,
  PropertyValueTrigger,
  OPTION_COLORS,
  OPTION_COLOR_CLASSES,
  TYPE_ICONS,
  dateInputValueForOffset,
  filesMediaItems,
  displayValue,
  nextPropertyOption,
  personItems,
  personLabel,
  propertyValueHasLinks,
  removePropertyOption,
  renamePropertyOption,
  updatePropertyOptionColor,
} from "../DocumentProperties";
import { EmojiPicker } from "../EmojiPicker";
import { FormCanvasView, useMakeFormPage } from "../form-canvas/FormCanvasView";
import {
  type PreviewControls,
  PreviewControlsContext,
} from "../preview-controls";
import {
  deferredPreviewDocumentSave,
  type PreviewDocumentPayload,
  type PreviewDocumentSaveDeferred,
  type PreviewDocumentSaveSuccess,
} from "../previewDocumentSaveController";
import { useViewChangeAfterPaint } from "./after-next-paint";
import {
  builderSourceContinuationIsActive,
  builderSourceContinuationKey,
  builderSourceRowFetchStatus,
  builderSourceWriteMode,
} from "./builder-source-progress";
import { BuilderSourcePanel } from "./BuilderSourcePanel";
import { BuilderSourceStatusLine } from "./BuilderSourceStatusLine";
import {
  ColumnFillCellBadge,
  ColumnFillHeaderStatus,
  ColumnFillProvider,
  useColumnFillMenu,
} from "./column-fill";
import {
  ContentTableRowActionButton,
  ContentTableSearch,
  ContentTableSelectionBar,
  ContentTableSelectionControl,
  ContentTableSurface,
  ContentTableToolbar,
  ContentTableToolbarButton,
  useContentTableLongPress,
  useContentTableSelectionGutter,
} from "./ContentTable";
import { databaseCanCreateItems, databaseCreateTarget } from "./create-target";
import {
  DatabaseCellCommentButtons,
  DatabaseCellComments,
  DatabaseCellCommentsContainerContext,
  databaseItemCommentAccess,
} from "./database-cell-comments";
import {
  databaseCommentMarkerWidth,
  DatabaseItemCommentsContext,
  DatabaseRowCommentCount,
  type DatabaseItemCommentTarget,
  type OpenDatabaseItemComments,
} from "./database-item-comments";
import {
  DatabaseRowSourcesContext,
  useDatabaseRowSources,
  type DatabaseRowSources,
} from "./database-row-sources";
import {
  DatabaseColumnPresentation,
  ColumnPresentationMenuItems,
} from "./DatabaseColumnPresentation";
import type { DatabaseExportContext } from "./DatabaseExportDialog";
import {
  DatabaseFilterInTheWay,
  FilterInTheWayProvider,
  useFilterInTheWay,
  type FilterInTheWay,
} from "./DatabaseFilterInTheWay";
import { DatabaseNotSavedMenu } from "./DatabaseNotSavedMenu";
import { DatabaseSortWords, SortMenu } from "./DatabaseSortMenu";
import {
  DatabaseTableColumnOrder,
  DatabaseTableGrid,
  DatabaseTableLayout,
} from "./DatabaseTableGrid";
import {
  DATABASE_VIEW_CLASS_NAME,
  DATABASE_VIEW_TABS_ROW_CLASS_NAME,
  DatabaseViewSkeleton,
} from "./DatabaseViewSkeleton";
import { DatabaseWebhooksPanel } from "./DatabaseWebhooksPanel";
import {
  databaseDependencyColumns,
  dependencyErrorMessage,
  withDependencyColumnsForLab,
} from "./dependencies";
import {
  BuilderDetailsSourcePanel,
  NotionDetailsSourcePanel,
} from "./DetailsSourcePanel";
import { databaseFilterSelectedValues } from "./filter-chips";
import { contentFilterFields, useContentFilterKitState } from "./filter-kit";
import { useRowsAfterFirstPaint } from "./first-paint-rows";
import { DatabaseFormView } from "./FormView";
import { DatabaseGalleryView } from "./GalleryView";
import type { GitHubCollectionPlace } from "./github-availability";
import { DatabaseRowGitHubWriteBack } from "./github-row-write-back";
import { GitHubSourcePanel, useGitHubSourcesRow } from "./GitHubSourcePanel";
import { GitHubSourceStatusLine } from "./GitHubSourceStatusLine";
import { showInlineCollectionView } from "./inline-collection-views";
import { DatabaseListRowsSetting } from "./ListItemLayout";
import { DatabaseListView } from "./ListView";
import {
  DATABASE_NAVIGATION_VISIBLE_ITEM_LIMIT,
  databaseItemPreviewPosition,
  databaseNavigationStateFitsKeepaliveBudget,
  remainingPreviewIndex,
  databaseVisibleItemSummaries,
  fitDatabaseNavigationState,
} from "./navigation-state";
import { NotionSourceStatusLine } from "./NotionSourceStatusLine";
import {
  databaseAttachedSources,
  databaseItemCanDuplicate,
  databaseItemCanRemoveFromDatabase,
  databaseItemHasRowMenu,
  databaseItemHasViewerAccess,
  databaseItemIsSourceBacked,
} from "./row-access";
import { useTableRowEngagement } from "./row-engagement";
import {
  DATABASE_ROW_NESTED_CONTROL_SELECTOR,
  databaseRowOpenTarget,
  databaseRowOpenTargetAt,
  isDatabasePreviewPortalInteraction,
} from "./row-open-target";
import { useRowSizeGuess } from "./row-size-guess";
import type { DatabaseRowView } from "./row-view-layout";
import { scopedDatabaseRowTitleUpdateRequest } from "./scoped-row-write";
import { databaseSortDirectionLabel } from "./sort-direction";
import { BuilderLogoMark, NotionLogoMark } from "./SourceLogos";
import { SourceUnlinkButton } from "./SourceUnlinkDialog";
import {
  databaseSubItemsParentProperty,
  databaseViewSubItemFields,
  nestDatabaseRows,
  setDatabaseViewSubItemsOpen,
  subItemErrorMessage,
  type DatabaseRowNesting,
  type DatabaseSubItemRow,
} from "./sub-items";
import {
  databaseColumnContentWidths,
  databaseTableColumnSizing,
  databaseTableColumnSizings,
  databaseTableColumnWidths,
  measureDatabaseLabel,
} from "./table-column-widths";
import {
  DatabaseTableKeyboard,
  type DatabaseKeyboardCell,
} from "./table-keyboard";
import { DatabaseTimelineView } from "./TimelineView";
import type { DatabaseFiltersChange, DatabaseSortsChange } from "./types";
import { useConnectNotionHere } from "./use-connect-notion-here";
import {
  normalizeClientColumnWrapOverrides,
  normalizeClientFrozenThroughColumnId,
} from "./view-config";

export interface LinkedDatabaseViews {
  key: string;
  viewConfig: Partial<ContentDatabaseViewConfig> | null;
  onViewConfigChange?:
    | ((viewConfig: ContentDatabaseViewConfig) => void)
    | undefined;
  onOpenFullScreen?: (() => void) | undefined;
}

export interface DatabaseViewProps {
  databaseId: string;
  databaseDocumentId: string;
  hostDocumentId?: string;
  renderMode?: "page" | "inline";
  canEdit?: boolean;
  canEditRows?: boolean;
  isActive?: boolean;
  viewId?: string | null;
  foreground?: boolean;
  onExportContextChange?: (context: DatabaseExportContext | null) => void;
  linkedViews?: LinkedDatabaseViews | null;
  layerContainer?: HTMLElement | null;
}

const CONTENT_DATABASE_PAGE_SIZE = 100;
const CONTENT_DATABASE_MAX_ITEM_LIMIT = 5_000;
// Table rows are memoized, and their grids read the column order through
// context; a fresh `{}` or `[]` each render would re-render them all.
const NO_COLUMN_WRAP_OVERRIDES: Record<string, boolean> = {};
const NO_COLUMN_ORDER: string[] = [];

export function createDatabaseViewSaveQueue() {
  let previous: Promise<unknown> = Promise.resolve();
  return <T,>(save: () => Promise<T>): Promise<T> => {
    const next = previous.then(save, save);
    previous = next;
    return next;
  };
}

type DatabaseViewSetupRevision = {
  databaseId: string;
  target: {
    spaceId: string;
    databaseId: string;
    databaseDocumentId: string;
  };
  schemaRevision: string;
  configurationRevision: string;
};

export function contentDatabaseViewSaveRequest({
  data,
  databaseId,
  revision,
  idempotencyKey,
  viewConfig,
}: {
  data: ContentDatabaseResponse | undefined;
  databaseId: string;
  revision: DatabaseViewSetupRevision | null;
  idempotencyKey: string;
  viewConfig: ContentDatabaseViewConfig;
}): ContentDatabaseViewSaveRequest {
  if (!data || data.database.id !== databaseId) {
    throw new Error("Collection view save context is unavailable");
  }
  if (data.database.systemRole != null || data.database.spaceId == null) {
    return { databaseId, viewConfig };
  }
  if (
    !revision ||
    revision.databaseId !== databaseId ||
    revision.target.databaseId !== databaseId
  ) {
    throw new Error("Collection view save contract is unavailable");
  }
  return {
    operation: "replace",
    target: revision.target,
    expectedSchemaRevision: revision.schemaRevision,
    expectedConfigurationRevision: revision.configurationRevision,
    idempotencyKey,
    viewConfig,
  };
}

export function databaseViewSetupRevision(
  data:
    | Pick<
        ContentDatabaseResponse,
        "database" | "mutationContract" | "configurationRevision"
      >
    | undefined,
): DatabaseViewSetupRevision | null {
  const mutationContract = data?.mutationContract;
  if (!data || !mutationContract || !data.configurationRevision) return null;
  const { authorityScope: _authorityScope, ...target } =
    mutationContract.target;
  return {
    databaseId: data.database.id,
    target,
    schemaRevision: mutationContract.schemaRevision,
    configurationRevision: data.configurationRevision,
  };
}

function contentDatabaseViewSaveValue(
  response: ContentDatabaseViewSaveResponse,
) {
  return "receipt" in response ? response.value : response.database.viewConfig;
}

export function databaseSearchExpandedItemLimit(
  searchQuery: string,
  currentLimit: number,
  totalItemCount: number,
) {
  if (!searchQuery.trim()) return currentLimit;
  return Math.max(
    currentLimit,
    Math.min(totalItemCount, CONTENT_DATABASE_MAX_ITEM_LIMIT),
  );
}

export function databaseSearchExpansionIsPending(
  searchQuery: string,
  requestedLimit: number,
  responseLimit: number,
) {
  return !!searchQuery.trim() && responseLimit < requestedLimit;
}

export function databaseClientQueryExpandedItemLimit(
  requiresCompleteDataset: boolean,
  currentLimit: number,
  totalItemCount: number,
) {
  if (!requiresCompleteDataset) return currentLimit;
  return Math.max(
    currentLimit,
    Math.min(totalItemCount, CONTENT_DATABASE_MAX_ITEM_LIMIT),
  );
}

export function databaseClientQueryExpansionIsPending(
  requiresCompleteDataset: boolean,
  requestedLimit: number,
  responseLimit: number,
) {
  return requiresCompleteDataset && responseLimit < requestedLimit;
}

export type SortDirection = ContentDatabaseSortDirection;
export type DatabaseSort = ContentDatabaseSort;
export type FilterOperator = ContentDatabaseFilterOperator;
export type DatabaseFilter = ContentDatabaseFilter;
export type DatabaseFilterMode = ContentDatabaseFilterMode;
export type DatabaseColumnCalculation = ContentDatabaseColumnCalculation;
export type DatabaseRowDensity = ContentDatabaseRowDensity;
export type ColumnKey = "name" | (string & {});

const ACTION_COLUMN_WIDTH = 36;
const NARROW_CHECKBOX_COLUMN_WIDTH = 48;
const HEADER_TRIGGER_INSET = 4;
const EMPTY_DEFAULT_ADD_PROPERTY_COLUMN_WIDTH = 220;
const EMPTY_DEFAULT_BLANK_ROW_COUNT = 5;
const DATABASE_DRAG_THRESHOLD = 6;
const DATABASE_VIEW_TYPES: ContentDatabaseViewType[] = [
  "table",
  "board",
  "gallery",
  "list",
  "timeline",
  "calendar",
  "form",
];
const DATABASE_OPEN_PAGES_IN: ContentDatabaseOpenPagesIn[] = [
  "preview",
  "full_page",
];
export const PERSONAL_DATABASE_VIEW_OVERRIDES_VERSION =
  CONTENT_DATABASE_PERSONAL_VIEW_OVERRIDES_VERSION;
export const BUILDER_SOURCE_CONTINUATION_STALL_MS = 5_000;
export const BUILDER_SOURCE_CONTINUATION_MAX_BACKOFF_MS = 30_000;

export type PersonalDatabaseViewOverrides =
  ContentDatabasePersonalViewOverrides;

type BuilderSourceWriteSettingsInput = {
  sourceId: string;
  expectedSourceTable: string;
  writeMode: ContentDatabaseSourceWriteMode;
  allowPublicationTransitions?: boolean;
};

export function previewDraftNeedsConflict(args: {
  returnedDraft: { title: string; content: string };
  pending: { title: string; content: string };
}) {
  return (
    args.returnedDraft.title !== args.pending.title ||
    args.returnedDraft.content !== args.pending.content
  );
}

export function previewDraftMissingCasRecovery(args: {
  operation: "upsert" | "delete";
  allowCreateRetry: boolean;
}) {
  if (args.operation === "delete") return "converged" as const;
  return args.allowCreateRetry
    ? ("retry-create" as const)
    : ("failed" as const);
}

type DatabaseMessageKey = keyof (typeof messagesByLocale)["en-US"]["database"];
type SidebarMessages = (typeof messagesByLocale)["en-US"]["sidebar"];
type SidebarMessageKey = {
  [Key in keyof SidebarMessages]: SidebarMessages[Key] extends string
    ? Key
    : never;
}[keyof SidebarMessages];

export function dbText(
  key: DatabaseMessageKey,
  values?: Record<string, string | number>,
): string {
  const locale =
    typeof document === "undefined" ? "en-US" : document.documentElement.lang;
  const messages =
    messagesByLocale[locale as keyof typeof messagesByLocale] ??
    messagesByLocale["en-US"];
  const text =
    messages.database[key] ?? messagesByLocale["en-US"].database[key];
  if (!values) return text;
  return Object.entries(values).reduce(
    (current, [name, value]) =>
      current.split(`{{${name}}}`).join(String(value)),
    text,
  );
}

function sidebarText(key: SidebarMessageKey): string {
  const locale =
    typeof document === "undefined" ? "en-US" : document.documentElement.lang;
  const messages =
    messagesByLocale[locale as keyof typeof messagesByLocale] ??
    messagesByLocale["en-US"];
  return messages.sidebar[key] ?? messagesByLocale["en-US"].sidebar[key];
}

export type CreateDatabaseRowHandler = (
  title?: string,
) => Promise<ContentDatabaseItem | null>;

export function databaseCreatedItemForImmediatePreview(
  response: ContentDatabaseResponse,
  args: {
    databaseId: string;
    parentDocument: Document;
    title: string;
    propertyValues: Record<string, DocumentPropertyValue>;
    now?: string;
  },
): ContentDatabaseItem | null {
  if (response.createdItem) return response.createdItem;
  const returnedItem = response.items.find(
    (item) => item.id === response.createdItemId,
  );
  if (returnedItem) return returnedItem;
  if (!response.createdItemId || !response.createdDocumentId) return null;

  const now =
    response.createdDocumentUpdatedAt ?? args.now ?? new Date().toISOString();
  const position = Math.max(
    0,
    (response.pagination?.totalItems ?? response.items.length + 1) - 1,
  );
  return {
    id: response.createdItemId,
    databaseId: args.databaseId,
    position,
    properties: response.properties.map((property) => ({
      ...property,
      value: Object.prototype.hasOwnProperty.call(
        args.propertyValues,
        property.definition.id,
      )
        ? args.propertyValues[property.definition.id]
        : null,
    })),
    document: {
      id: response.createdDocumentId,
      parentId: args.parentDocument.id,
      title: args.title.trim(),
      content: "",
      icon: null,
      position,
      isFavorite: false,
      hideFromSearch: args.parentDocument.hideFromSearch,
      visibility: args.parentDocument.visibility,
      accessRole: args.parentDocument.accessRole,
      canEdit: true,
      canManage: args.parentDocument.canManage,
      createdAt: now,
      updatedAt: now,
    },
  };
}

export function previewDocumentSaveResult(args: {
  result: DocumentUpdateResult;
  payload: PreviewDocumentPayload;
  baseline?: PreviewDocumentPayload;
  contentChanged: boolean;
}): PreviewDocumentSaveDeferred | PreviewDocumentSaveSuccess {
  const serverDocument =
    "document" in args.result ? args.result.document : args.result;
  const titleSaveObservedExternalBody =
    !args.contentChanged && serverDocument.content !== args.payload.content;

  if (
    isDocumentUpdateConflict(args.result) ||
    isDocumentUpdateSuperseded(args.result) ||
    isDocumentUpdatePreservationRequired(args.result) ||
    titleSaveObservedExternalBody
  ) {
    return deferredPreviewDocumentSave("conflict", {
      lastSaved: args.baseline ?? args.payload,
      pending: {
        title: serverDocument.title,
        content: serverDocument.content,
        loadedUpdatedAt: serverDocument.updatedAt,
        loadedContentWasEmpty: isEffectivelyEmptyDocumentContent(
          serverDocument.content,
        ),
      },
      deferredReason: "conflict",
    });
  }

  return {
    outcome: "saved",
    loadedUpdatedAt: args.result.updatedAt,
    loadedContentWasEmpty: isEffectivelyEmptyDocumentContent(
      args.result.content,
    ),
  };
}

export function databaseBuilderHydrationSourceForItem(
  item: ContentDatabaseItem,
  sources: ContentDatabaseSource[],
) {
  const sourceId = item.document.databaseMembership?.sourceId;
  if (!sourceId) return null;
  const itemSource = sources.find((candidate) => candidate.id === sourceId);
  return itemSource?.sourceType === "builder-cms" ? itemSource : null;
}

export function databasePreviewItem(
  items: ContentDatabaseItem[],
  previewDocumentId: string | null,
  createdPreviewItem: ContentDatabaseItem | null,
) {
  return (
    items.find((item) => item.document.id === previewDocumentId) ??
    (createdPreviewItem?.document.id === previewDocumentId
      ? createdPreviewItem
      : null)
  );
}

export function databaseCreatedItemNeedsPreview(
  items: ContentDatabaseItem[],
  createdItem: ContentDatabaseItem,
  options: {
    openAfterCreate?: boolean;
    focusInlineTitle?: boolean;
  },
) {
  if (options.openAfterCreate !== false) return true;
  if (!options.focusInlineTitle) return false;
  return !items.some((item) => item.id === createdItem.id);
}

type DatabaseDragPreviewState =
  | {
      kind: "view";
      label: string;
      type: ContentDatabaseViewType;
      x: number;
      y: number;
      width: number;
    }
  | {
      kind: "property";
      label: string;
      type: DocumentPropertyType;
      x: number;
      y: number;
      width: number;
    };
type DatabaseDropSide = "before" | "after";
type DatabaseDropTargetState = {
  id: string;
  side: DatabaseDropSide;
};

function databaseDragMoved(
  startX: number,
  startY: number,
  clientX: number,
  clientY: number,
) {
  return (
    Math.hypot(clientX - startX, clientY - startY) >= DATABASE_DRAG_THRESHOLD
  );
}

function suppressNextDocumentClick() {
  const handler = (event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
  };

  globalThis.document.addEventListener("click", handler, {
    capture: true,
    once: true,
  });
}

function databaseDragPreviewFromElement(
  element: HTMLElement,
  label: string,
  preview:
    | { kind: "view"; type: ContentDatabaseViewType }
    | { kind: "property"; type: DocumentPropertyType },
  clientX: number,
  clientY: number,
): DatabaseDragPreviewState {
  const rect = element.getBoundingClientRect();
  return {
    ...preview,
    label,
    x: clientX,
    y: clientY,
    width: Math.min(rect.width, preview.kind === "property" ? 220 : 180),
  };
}

function databaseDropSideForElement(
  element: HTMLElement,
  clientX: number,
): DatabaseDropSide {
  const rect = element.getBoundingClientRect();
  return clientX < rect.left + rect.width / 2 ? "before" : "after";
}

function DatabaseDragPreview({
  preview,
}: {
  preview: DatabaseDragPreviewState | null;
}) {
  if (!preview) return null;

  const Icon =
    preview.kind === "view"
      ? databaseViewIcon(preview.type)
      : TYPE_ICONS[preview.type];

  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none fixed left-0 top-0 z-[9999] flex max-w-56 items-center gap-1.5 overflow-hidden rounded-md border border-border bg-background/95 px-2 text-sm shadow-lg",
        preview.kind === "view" ? "h-7 font-medium" : "h-8 text-xs",
      )}
      style={{
        width: preview.width,
        transform: `translate3d(${preview.x + 12}px, ${preview.y + 10}px, 0)`,
      }}
    >
      <Icon className="size-4 shrink-0 text-muted-foreground" />
      <span className="truncate">{preview.label}</span>
    </div>
  );
}

function DatabaseDropIndicator({ side }: { side: DatabaseDropSide | null }) {
  if (!side) return null;

  return (
    <span
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute bottom-1 top-1 z-20 w-[3px] rounded-full",
        side === "before" ? "-left-0.5" : "-right-0.5",
      )}
      style={{
        background: "hsl(210 100% 52%)",
        boxShadow: "0 0 0 1px hsl(var(--background))",
      }}
    />
  );
}

export function databaseItemPageIconText(
  document: Pick<Document, "icon"> | null | undefined,
) {
  const icon = contentIconValue(document?.icon);
  return icon?.kind === "emoji" ? icon.emoji : null;
}

export function DatabaseItemPageIcon({
  document,
  className,
  fallbackClassName,
  fallback = "page",
}: {
  document: Pick<Document, "icon">;
  className?: string;
  fallbackClassName?: string;
  fallback?: "page" | "folder";
}) {
  const icon = contentIconValue(document.icon);
  if (icon) {
    return (
      <ContentIcon
        value={icon}
        size={16}
        className={cn("shrink-0", className)}
      />
    );
  }

  const FallbackIcon = fallback === "folder" ? IconFolder : IconFileText;
  return (
    <FallbackIcon
      className={cn("shrink-0 text-muted-foreground", fallbackClassName)}
    />
  );
}

/**
 * Cards and list rows open their page from a click anywhere on them. Mouse
 * convenience only: keyboard and assistive tech use the title button, and
 * links and buttons inside, such as web addresses, keep their own behaviour.
 * Clicks in menus portalled out of the card don't count.
 */
export function openDatabaseItemOnClick(onOpen: () => void) {
  return (event: ReactMouseEvent<HTMLElement>) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (!event.currentTarget.contains(target)) return;
    if (target.closest(DATABASE_ROW_NESTED_CONTROL_SELECTOR)) return;
    onOpen();
  };
}

export function DatabaseView({
  databaseId,
  databaseDocumentId,
  hostDocumentId = databaseDocumentId,
  renderMode = "page",
  canEdit = true,
  canEditRows = false,
  isActive,
  viewId,
  foreground = false,
  onExportContextChange,
  linkedViews = null,
  layerContainer,
}: DatabaseViewProps) {
  const { data: document } = useDocument(databaseDocumentId);

  if (!document?.database || document.database.id !== databaseId) return null;
  const effectiveCanEdit =
    canEdit &&
    document.canEdit === true &&
    document.mcpDirectoryWidgetReadOnly !== true;
  const effectiveCanEditRows =
    canEditRows &&
    !effectiveCanEdit &&
    document.mcpDirectoryWidgetReadOnly === true &&
    document.mcpDirectoryWidgetCanEditDatabaseRows === true;

  return (
    <DatabaseTable
      document={document}
      databaseDocumentId={databaseDocumentId}
      databaseId={databaseId}
      hostDocumentId={hostDocumentId}
      renderMode={renderMode}
      canEdit={effectiveCanEdit}
      canEditRows={effectiveCanEditRows}
      isActive={isActive ?? renderMode === "page"}
      viewId={viewId}
      foreground={foreground}
      onExportContextChange={onExportContextChange}
      linkedViews={linkedViews}
      layerContainer={layerContainer}
    />
  );
}

function DatabaseViewContexts({
  openComments,
  columnFill,
  layerContainer,
  rowSources,
  children,
}: {
  openComments: OpenDatabaseItemComments | null;
  columnFill: Omit<ComponentProps<typeof ColumnFillProvider>, "children">;
  layerContainer: HTMLElement | null;
  rowSources: DatabaseRowSources | null;
  children: ReactNode;
}) {
  return (
    <DatabaseItemCommentsContext.Provider value={openComments}>
      <DatabaseCellCommentsContainerContext.Provider value={layerContainer}>
        <DatabaseRowSourcesContext.Provider value={rowSources}>
          <ColumnFillProvider {...columnFill}>{children}</ColumnFillProvider>
        </DatabaseRowSourcesContext.Provider>
      </DatabaseCellCommentsContainerContext.Provider>
    </DatabaseItemCommentsContext.Provider>
  );
}

type PreviewTarget = { documentId: string; groupId: string | undefined };
type PreviewRow = { item: ContentDatabaseItem; groupId?: string };

function DatabaseTable({
  document,
  databaseId: expectedDatabaseId,
  databaseDocumentId,
  hostDocumentId,
  renderMode,
  canEdit,
  canEditRows,
  isActive,
  viewId: exactRequestedViewId,
  foreground,
  onExportContextChange,
  linkedViews,
  layerContainer,
}: {
  document: Document;
  databaseId: string;
  databaseDocumentId: string;
  hostDocumentId: string;
  renderMode: "page" | "inline";
  canEdit: boolean;
  canEditRows: boolean;
  isActive: boolean;
  viewId?: string | null;
  foreground: boolean;
  onExportContextChange?: (context: DatabaseExportContext | null) => void;
  linkedViews: LinkedDatabaseViews | null;
  layerContainer?: HTMLElement | null;
}) {
  const t = useT();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const contentSpacesQuery = useContentSpaces();
  const [, setStoredSpaceId] = useLocalStorage<string | null>(
    SELECTED_CONTENT_SPACE_STORAGE_KEY,
    null,
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [hydratedDatabaseId, setHydratedDatabaseId] = useState<string | null>(
    null,
  );
  const [drawnDatabaseId, setDrawnDatabaseId] = useState<string | null>(null);
  const [viewConfig, setViewConfig] = useState<ContentDatabaseViewConfig>(
    defaultDatabaseViewConfig(),
  );
  const activeView = useMemo(
    () => activeDatabaseView(viewConfig),
    [viewConfig],
  );
  const onViewTabsConfigChange = useStableCallback(
    (next: ContentDatabaseViewConfig) => handleViewConfigChange(next),
  );
  const onViewTabsCreateFormView = useStableCallback(
    (name: string) => void createFormView(name),
  );
  const onViewTabsIconChange = useStableCallback(
    (viewId: string, icon: ContentDatabaseView["icon"]) =>
      handleViewIconChange(viewId, icon),
  );
  const onViewTabsSelect = useStableCallback((viewId: string) =>
    selectPersonalView(viewId),
  );
  const viewTabLink = useStableCallback((viewId: string) =>
    linkedViews
      ? `${window.location.origin}${window.location.pathname}?${databaseSearchParamsWithSelectedView(
          searchParams,
          viewSelectionSearchParam,
          viewId,
        )}`
      : `${window.location.origin}${appPath(
          contentRecentHref({
            documentId: document.id,
            databaseId,
            viewId,
          }),
        )}`,
  );
  const subItemsLab = useLabState(CONTENT_SUB_ITEMS).enabled;
  const dependenciesLab = useLabState(CONTENT_DEPENDENCIES).enabled;
  const viewNestsSubItems =
    subItemsLab &&
    activeView.nestSubItems === true &&
    (activeView.type === "table" || activeView.type === "list");
  const tableQuery = useMemo<ContentDatabaseTableQuery | undefined>(() => {
    if (
      activeView.type !== "table" ||
      viewNestsSubItems ||
      activeDatabaseConstraintCount(
        searchQuery,
        activeView.sorts,
        activeView.filters,
      ) === 0
    ) {
      return undefined;
    }
    return {
      search: searchQuery,
      filters: activeView.filters,
      sorts: activeView.sorts,
      filterMode: activeView.filterMode ?? "and",
    };
  }, [activeView, searchQuery, viewNestsSubItems]);
  const [manualDatabaseItemLimit, setManualDatabaseItemLimit] = useState(
    CONTENT_DATABASE_PAGE_SIZE,
  );
  const [databaseRequestItemLimit, setDatabaseRequestItemLimit] = useState(
    CONTENT_DATABASE_PAGE_SIZE,
  );
  const database = useContentDatabase(
    document.id,
    databaseRequestItemLimit,
    tableQuery,
    {
      systemRole: document.database?.systemRole,
      ...(foreground && renderMode === "page" && isActive
        ? { refetchOnMount: "always" as const }
        : {}),
    },
  );
  const data = isContentDatabaseUnavailable(database.data)
    ? undefined
    : database.data;
  const addItem = useAddDatabaseItem(document.id);
  const updateDatabaseItem = useUpdateDatabaseItem(document.id);
  const attachSource = useAttachContentDatabaseSource(document.id, data);
  const changeSourceRole = useChangeContentDatabaseSourceRole(document.id);
  const refreshSource = useRefreshContentDatabaseSource(document.id);
  const disconnectSource = useDisconnectContentDatabaseSource(document.id);
  const processBuilderBodies = useProcessBuilderBodyHydration(document.id);
  const prepareBuilderReview = usePrepareBuilderSourceReview(document.id);
  const executeBuilderExecution = useExecuteBuilderSourceExecution(document.id);
  const cancelPreparedBuilderUpdate = useCancelPreparedBuilderSourceUpdate(
    document.id,
  );
  const setSourceWriteMode = useSetContentDatabaseSourceWriteMode(document.id);
  const setProperty = useSetDocumentProperty(
    document.id,
    expectedDatabaseId,
    document.id,
    { errorNotification: "caller" },
  );
  const updateView = useUpdateContentDatabaseView(document.id);
  const configureProperty = useConfigureDocumentProperty(
    document.id,
    expectedDatabaseId,
    document.id,
  );
  const [turningOnSubItems, setTurningOnSubItems] = useState(false);
  const deleteProperty = useDeleteDocumentProperty(
    document.id,
    expectedDatabaseId,
    document.id,
  );
  const [changingDependencies, setChangingDependencies] = useState(false);
  const [confirmDependenciesOffOpen, setConfirmDependenciesOffOpen] =
    useState(false);
  const attachPreviewActive = Boolean(data?.attachPreview);
  const effectiveCanEdit = canEdit && !attachPreviewActive;
  const isWorkspaceCatalog = data?.database.systemRole === "workspaces";
  const createDocument = useCreateDocument();
  const createTarget = databaseCreateTarget(data);
  const canCreateItems = databaseCanCreateItems(createTarget);
  const isCreatingDatabaseItem = addItem.isPending || createDocument.isPending;
  const isDatabaseInitialLoading = database.isLoading && !data;
  const allProperties = data?.properties;
  const properties = useMemo(
    () => withDependencyColumnsForLab(allProperties ?? [], dependenciesLab),
    [allProperties, dependenciesLab],
  );
  const dependencyColumns = databaseDependencyColumns(allProperties ?? []);
  const items = data?.items ?? [];
  const totalItemCount = data?.pagination?.totalItems ?? items.length;
  const hasMoreItems =
    data?.pagination?.hasMore === true &&
    databaseRequestItemLimit < CONTENT_DATABASE_MAX_ITEM_LIMIT;
  const isLoadingMoreItems =
    database.isFetching && data?.pagination?.limit !== databaseRequestItemLimit;
  const databaseId = data?.database.id ?? expectedDatabaseId;
  const linkedViewsKey = linkedViews?.key ?? null;
  const linkedViewConfigJson = linkedViews?.viewConfig
    ? JSON.stringify(linkedViews.viewConfig)
    : null;
  const linkedViewConfig = useMemo(
    () =>
      linkedViewConfigJson
        ? (JSON.parse(
            linkedViewConfigJson,
          ) as Partial<ContentDatabaseViewConfig>)
        : null,
    [linkedViewConfigJson],
  );
  const saveLinkedViews = linkedViews?.onViewConfigChange;
  const viewSelectionSearchParam = databaseViewSelectionSearchParam(
    databaseId,
    renderMode,
    linkedViewsKey,
  );
  const serializedSearchParams = searchParams.toString();
  const requestedViewId = requestedDatabaseViewId(
    exactRequestedViewId,
    searchParams.get(viewSelectionSearchParam),
  );
  const personalViewDatabaseId = databaseId;
  const newDatabaseRowLabel = isWorkspaceCatalog
    ? t("sidebar.addWorkspace")
    : dbText("newPage");
  const personalView = useContentDatabasePersonalView(personalViewDatabaseId, {
    enabled: !linkedViewsKey,
  });
  const updatePersonalView = useUpdateContentDatabasePersonalView(
    personalViewDatabaseId,
  );
  const source = data?.source ?? null;
  const sources = useMemo(
    () => databaseAttachedSources(data?.sources, source),
    [data?.sources, source],
  );
  const hasData = data !== undefined;
  const dataSystemRole = data?.database.systemRole;
  const rowSources = useMemo<DatabaseRowSources | null>(
    () =>
      hasData
        ? {
            databaseDocumentId: document.id,
            sources,
            systemRole: dataSystemRole,
          }
        : null,
    [dataSystemRole, document.id, hasData, sources],
  );
  const canEditWidgetRows =
    canEditRows &&
    !effectiveCanEdit &&
    !attachPreviewActive &&
    !isWorkspaceCatalog &&
    createTarget.kind === "row" &&
    !!data?.mutationContract &&
    !source &&
    sources.length === 0;
  const builderSources = useMemo(
    () => databaseAttachedBuilderSources(sources, source),
    [sources, source],
  );
  const [previewTarget, setPreviewTarget] = useState<PreviewTarget | null>(
    null,
  );
  const previewDocumentId = previewTarget?.documentId ?? null;
  const [previewCommentIntent, setPreviewCommentIntent] =
    useState<PageCommentIntent | null>(null);
  const previewCommentIntentSequenceRef = useRef(0);
  const previewSessionRef = useRef<PageEditorSession | null>(null);
  const previewTransitionRef = useRef(false);
  const queuedPreviewTransitionRef = useRef<(() => void) | null>(null);
  const previewTransitionsEndedRef = useRef(false);
  useEffect(() => {
    previewTransitionsEndedRef.current = false;
    return () => {
      previewTransitionsEndedRef.current = true;
    };
  }, []);
  const [previewTransitionPending, setPreviewTransitionPending] =
    useState(false);
  // The row a switch waiting on the save will show, so the arrows step on
  // from it rather than from the row still on show.
  const [previewDestination, setPreviewDestination] =
    useState<PreviewTarget | null>(null);
  const handlePreviewSessionChange = useCallback(
    (session: PageEditorSession | null) => {
      previewSessionRef.current = session;
    },
    [],
  );
  function runPreviewTransition(
    action: () => void,
    destination: PreviewTarget | null = null,
  ) {
    // The save in progress holds the switch, and the latest choice is the one
    // that runs once it lands.
    if (previewTransitionRef.current) {
      queuedPreviewTransitionRef.current = action;
      setPreviewDestination(destination);
      return;
    }
    const session = previewSessionRef.current;
    if (!session) {
      action();
      return;
    }
    previewTransitionRef.current = true;
    setPreviewTransitionPending(true);
    setPreviewDestination(destination);
    void session
      .flush()
      .then(() => {
        previewTransitionRef.current = false;
        setPreviewTransitionPending(false);
        setPreviewDestination(null);
        const queued = queuedPreviewTransitionRef.current;
        queuedPreviewTransitionRef.current = null;
        // Someone who left the collection while it saved has gone elsewhere.
        if (previewTransitionsEndedRef.current) return;
        (queued ?? action)();
      })
      .catch((error: unknown) => {
        previewTransitionRef.current = false;
        queuedPreviewTransitionRef.current = null;
        setPreviewTransitionPending(false);
        setPreviewDestination(null);
        toast.error(dbText("failedToSavePagePreview"), {
          description:
            error instanceof Error
              ? error.message
              : dbText("somethingWentWrong"),
        });
      });
  }
  // Choosing the row already showing takes back a choice waiting on the save.
  function keepPreviewedRow() {
    if (previewTransitionRef.current) {
      queuedPreviewTransitionRef.current = () => {};
      setPreviewDestination(null);
    }
  }
  function setPreviewDocumentId(id: string | null, groupId?: string) {
    const target = id ? { documentId: id, groupId } : null;
    if (id === previewDocumentId) {
      keepPreviewedRow();
      setPreviewTarget(target);
      return;
    }
    runPreviewTransition(() => {
      previewSessionRef.current = null;
      setPreviewCommentIntent(null);
      setPreviewTarget(target);
    }, target);
  }
  const [createdPreviewItem, setCreatedPreviewItem] =
    useState<ContentDatabaseItem | null>(null);
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
  const [previewTitleFocusDocumentId, setPreviewTitleFocusDocumentId] =
    useState<string | null>(null);
  const [inlineTitleFocusDocumentId, setInlineTitleFocusDocumentId] = useState<
    string | null
  >(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [editingListRowsViewId, setEditingListRowsViewId] = useState<
    string | null
  >(null);
  const settingsTriggerRef = useRef<HTMLButtonElement | null>(null);
  const [preserveSourceNavigationOnClose, setPreserveSourceNavigationOnClose] =
    useState(false);
  const sourceHandoffActiveRef = useRef(false);
  const addPropertyOpenRequestSequenceRef = useRef(0);
  const [addPropertyOpenRequestId, setAddPropertyOpenRequestId] = useState(0);
  const [builderReviewOpen, setBuilderReviewOpen] = useState(false);
  const builderReviewOpeningRef = useRef<BuilderReviewOpeningPanelHandle>(null);

  const [builderReviewSourceId, setBuilderReviewSourceId] = useState<
    string | null
  >(null);
  const [builderReviewResult, setBuilderReviewResult] =
    useState<ContentDatabaseSourceReviewPayload | null>(null);
  const [builderReviewCheckedAt, setBuilderReviewCheckedAt] = useState<
    string | null
  >(null);
  const [builderReviewError, setBuilderReviewError] = useState<string | null>(
    null,
  );
  const [
    preparedBuilderReviewConfirmation,
    setPreparedBuilderReviewConfirmation,
  ] = useState<PreparedBuilderReviewConfirmation | null>(null);
  const [builderReviewSelectionRemap, setBuilderReviewSelectionRemap] =
    useState<Record<string, string> | null>(null);
  const [settingsPanel, setSettingsPanel] =
    useState<DatabaseSettingsPanel>("main");
  const openSourcesFromAddProperty = () => {
    sourceHandoffActiveRef.current = true;
    setSettingsPanel("source");
    setSettingsOpen(true);
  };
  const completeSourceHandoff = () => {
    if (!sourceHandoffActiveRef.current) return;
    sourceHandoffActiveRef.current = false;
    setSettingsOpen(false);
    addPropertyOpenRequestSequenceRef.current += 1;
    setAddPropertyOpenRequestId(addPropertyOpenRequestSequenceRef.current);
  };
  async function runSourceHandoffMutation<T>(
    mutation: () => Promise<T>,
    options: { revealOptimisticPreview?: boolean } = {},
  ): Promise<T | null> {
    const returnToAddProperty = sourceHandoffActiveRef.current;
    if (options.revealOptimisticPreview) {
      sourceHandoffActiveRef.current = false;
      setPreserveSourceNavigationOnClose(true);
      setSettingsOpen(false);
    }
    try {
      const result = await mutation();
      if (options.revealOptimisticPreview) {
        setPreserveSourceNavigationOnClose(false);
        if (returnToAddProperty) {
          addPropertyOpenRequestSequenceRef.current += 1;
          setAddPropertyOpenRequestId(
            addPropertyOpenRequestSequenceRef.current,
          );
        }
      } else {
        completeSourceHandoff();
      }
      return result;
    } catch (error) {
      if (options.revealOptimisticPreview) {
        sourceHandoffActiveRef.current = returnToAddProperty;
        setSettingsPanel("source");
        setSettingsOpen(true);
        setPreserveSourceNavigationOnClose(false);
      }
      toast.error(dbText("failedToAttachSource"), {
        description:
          error instanceof Error ? error.message : dbText("somethingWentWrong"),
      });
      return null;
    }
  }
  const closeDatabaseSettings = () => {
    sourceHandoffActiveRef.current = false;
    setSettingsOpen(false);
  };
  const changeDatabaseSettingsPanel = (panel: DatabaseSettingsPanel) => {
    if (panel !== "source") sourceHandoffActiveRef.current = false;
    setSettingsPanel(panel);
  };
  const [sourceNavRequest, setSourceNavRequest] =
    useState<SourceNavRequest | null>(null);
  const openSourcePage = (step: SourceNavStep) => {
    changeDatabaseSettingsPanel("source");
    setSourceNavRequest((request) => ({
      id: (request?.id ?? 0) + 1,
      stack: [step],
    }));
    setSettingsOpen(true);
  };
  const [savedViewConfig, setSavedViewConfig] =
    useState<ContentDatabaseViewConfig>(defaultDatabaseViewConfig());
  const [personalQueryDirtyState, setPersonalQueryDirty] = useState(false);
  const personalQueryDirty = !linkedViewsKey && personalQueryDirtyState;
  const [resizingColumn, setResizingColumn] = useState(false);
  const [makingFormViewId, setMakingFormViewId] = useState<string | null>(null);
  const { make: makeFormPage } = useMakeFormPage(databaseId, document.id);
  const [effectiveFrozenColumnIds, setEffectiveFrozenColumnIds] =
    useState<string[]>();
  const viewPersistenceRef = useRef({
    databaseId,
    savedViewConfig,
    personalQueryDirty,
  });
  viewPersistenceRef.current = {
    databaseId,
    savedViewConfig,
    personalQueryDirty,
  };
  const submittedViewRef = useRef<{ databaseId: string; key: string } | null>(
    null,
  );
  const viewSetupRevisionRef = useRef<DatabaseViewSetupRevision | null>(null);
  const databaseViewSaveDataRef = useRef(data);
  databaseViewSaveDataRef.current = data;

  const [dateViewMonth, setDateViewMonth] = useState(() =>
    startOfMonth(new Date()),
  );
  // Every view edit rebuilds the view, so keying this on the view itself would
  // hand each memoized table row a new property list on every filter, sort or
  // wrap change.
  const propertyOrderKey = (activeView.propertyOrderIds ?? []).join("\n");
  const orderedProperties = useMemo(
    () =>
      orderDatabasePropertiesForView(properties, {
        propertyOrderIds: propertyOrderKey.split("\n"),
      }),
    [properties, propertyOrderKey],
  );
  const sorts = activeView.sorts;
  const filters = activeView.filters;
  const filterMode = activeView.filterMode ?? "and";
  const { session } = useSession();
  const currentUserEmail =
    typeof session?.email === "string" ? session.email.trim() : "";
  const formChoices = useMemo(
    () =>
      viewConfig.views
        .filter((view) => view.type === "form")
        .map((view) => ({ id: view.id, name: view.name })),
    [viewConfig.views],
  );
  const filterFields = useMemo(
    () =>
      contentFilterFields(orderedProperties, {
        nameLabel: DATABASE_NAME_PICKER_OPTION.label,
        choices: (property) =>
          databaseFilterOptionChoices(
            property.definition.id,
            orderedProperties,
            items,
            formChoices,
          ),
      }),
    [orderedProperties, items, formChoices],
  );
  const filterKit = useContentFilterKitState({
    filters,
    filterMode,
    properties: orderedProperties,
    fields: filterFields,
    nameLabel: DATABASE_NAME_PICKER_OPTION.label,
    onChange: setActiveFiltersAndMode,
  });
  const filterOptionClass = useCallback(
    (fieldId: string, optionId: string) => {
      const option = orderedProperties
        .find((property) => property.definition.id === fieldId)
        ?.definition.options.options?.find(
          (candidate) => candidate.id === optionId,
        );
      return option ? OPTION_COLOR_CLASSES[option.color] : undefined;
    },
    [orderedProperties],
  );
  const workspaceCreationPropertyValues = isWorkspaceCatalog
    ? databasePropertyValuesForNewItem(
        filters,
        properties,
        filterMode,
        currentUserEmail,
      )
    : undefined;
  // Rebuilt with the view as well, and every memoized table row reads them.
  const columnWidths = useStableRecord(activeView.columnWidths);
  const columnWrapOverrides = useStableRecord(
    activeView.columnWrapOverrides ?? NO_COLUMN_WRAP_OVERRIDES,
  );
  const databaseGroupProperty = useMemo(
    () => databaseViewGroupingProperty(activeView, orderedProperties),
    [activeView, orderedProperties],
  );
  const boardGroupProperty = useMemo(
    () => databaseBoardGroupingProperty(activeView, orderedProperties),
    [activeView, orderedProperties],
  );
  const dateViewProperty = useMemo(
    () => databaseCalendarDateProperty(activeView, orderedProperties),
    [activeView, orderedProperties],
  );
  const dateViewRange = useMemo(
    () => databaseDateViewRange(activeView.type, dateViewMonth),
    [activeView.type, dateViewMonth],
  );
  const hydratedViewRef = useRef("");
  const hydratedDatabaseIdRef = useRef<string | null>(null);
  const viewSaveQueueRef = useRef(createDatabaseViewSaveQueue());
  const saveViewTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const personalViewSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const autoContinueBuilderSourceRef = useRef<Set<string>>(new Set());
  const builderContinuationWatchdogRef = useRef<Map<string, number>>(new Map());
  const builderContinuationFailureRef = useRef<Map<string, number>>(new Map());
  const refreshSourceInFlightRef = useRef<string | null>(null);
  const hydrationSourceInFlightRef = useRef<string | null>(null);
  const builderHydrationWakeTimersRef = useRef(new Map<string, number>());
  const workspaceSelectionQueueRef = useRef(createContentSpaceSelectionQueue());
  const builderReviewGenerationRef = useRef(0);
  const builderReviewSessionRef = useRef<BuilderReviewSession | null>(null);
  const [
    builderContinuationClientErrorKeys,
    setBuilderContinuationClientErrorKeys,
  ] = useState<string[]>([]);
  const autoPumpBuilderBodiesRef = useRef<Set<string>>(new Set());
  const [builderHydrationClientErrorKeys, setBuilderHydrationClientErrorKeys] =
    useState<string[]>([]);
  const [builderProgressHighWater, setBuilderProgressHighWater] = useState<
    Record<string, BuilderSourceProgressHighWater>
  >({});
  // Whether a Property shows can depend on the rows, but every refetch brings
  // a new `items` array. Keep the list's identity while the same Properties
  // show, or each live write would redraw every memoized table row.
  const tablePropertyIds = useMemo(
    () =>
      orderedProperties
        .filter((property) =>
          isDatabasePropertyVisibleInView(property, items, activeView),
        )
        .map((property) => property.definition.id)
        .join("\n"),
    [orderedProperties, items, activeView],
  );
  const tableProperties = useMemo(() => {
    const visibleIds = new Set(tablePropertyIds.split("\n"));
    return orderedProperties.filter((property) =>
      visibleIds.has(property.definition.id),
    );
  }, [orderedProperties, tablePropertyIds]);
  const hiddenProperties = useMemo(
    () =>
      orderedProperties.filter(
        (property) =>
          !isDatabasePropertyVisibleInView(property, items, activeView),
      ),
    [orderedProperties, items, activeView],
  );
  const exportContext = useMemo<DatabaseExportContext | null>(
    () =>
      data
        ? {
            viewId: activeView.id,
            viewName: activeView.name,
            query: { search: searchQuery, filters, sorts, filterMode },
            properties: orderedProperties.map((property) => ({
              id: property.definition.id,
              name: property.definition.name,
              type: property.definition.type,
              primaryBody:
                property.definition.type === "blocks" &&
                isPrimaryBlocksField(property.definition.options),
              visible: isDatabasePropertyVisibleInView(
                property,
                items,
                activeView,
              ),
            })),
          }
        : null,
    [
      activeView,
      data,
      filterMode,
      filters,
      items,
      orderedProperties,
      searchQuery,
      sorts,
    ],
  );
  useEffect(() => {
    if (renderMode === "page") onExportContextChange?.(exportContext);
  }, [exportContext, onExportContextChange, renderMode]);
  useEffect(() => {
    return () => {
      if (renderMode === "page") onExportContextChange?.(null);
    };
  }, [onExportContextChange, renderMode]);
  useEffect(() => {
    if (renderMode !== "inline" || !exportContext) return;
    return showInlineCollectionView(document.id, exportContext);
  }, [document.id, exportContext, renderMode]);
  const visibleItems = useMemo(
    () =>
      applyDatabaseView(
        items,
        properties,
        searchQuery,
        filters,
        sorts,
        filterMode,
        currentUserEmail,
      ),
    [
      items,
      properties,
      searchQuery,
      filters,
      sorts,
      filterMode,
      currentUserEmail,
    ],
  );
  const subItemsParentProperty = useMemo(
    () => databaseSubItemsParentProperty(properties),
    [properties],
  );
  const allRowsLoaded = data?.pagination?.hasMore !== true;
  const nestedRows = useMemo(
    () =>
      viewNestsSubItems &&
      allRowsLoaded &&
      subItemsParentProperty &&
      !databaseGroupProperty
        ? nestDatabaseRows({
            matched: visibleItems,
            ordered: applyDatabaseView(items, properties, "", [], sorts),
            parentPropertyId: subItemsParentProperty.definition.id,
            collapsedIds: activeView.collapsedSubItemIds ?? [],
          })
        : null,
    [
      activeView.collapsedSubItemIds,
      allRowsLoaded,
      databaseGroupProperty,
      items,
      properties,
      sorts,
      subItemsParentProperty,
      viewNestsSubItems,
      visibleItems,
    ],
  );
  const onSubItemsOpenChange = useStableCallback(setSubItemsOpen);
  const onAddSubItem = useStableCallback(addSubItem);
  const rowNesting = useMemo<DatabaseRowNesting | null>(
    () =>
      nestedRows
        ? {
            ...nestedRows,
            onOpenChange: onSubItemsOpenChange,
            onAddSubItem:
              canEdit && canCreateItems
                ? (parent: ContentDatabaseItem) => void onAddSubItem(parent)
                : null,
          }
        : null,
    [canCreateItems, canEdit, nestedRows, onAddSubItem, onSubItemsOpenChange],
  );
  const selectableItems = useMemo(
    () =>
      nestedRows
        ? nestedRows.items.filter(
            (item) => nestedRows.rows.get(item.id)?.context !== true,
          )
        : visibleItems,
    [nestedRows, visibleItems],
  );
  const viewGroups = useMemo(() => {
    if (!databaseGroupProperty) return [];
    return databaseVisibleGroups(
      databaseViewItemGroups(
        visibleItems,
        orderedProperties,
        activeView.groupByPropertyId,
      ),
      activeView.hideEmptyGroups === true,
    );
  }, [
    activeView.groupByPropertyId,
    activeView.hideEmptyGroups,
    databaseGroupProperty,
    orderedProperties,
    visibleItems,
  ]);
  const groupedTableRows = useMemo(
    () =>
      activeView.type === "table" && databaseGroupProperty
        ? viewGroups.flatMap((group) =>
            databaseGroupIsCollapsed(activeView.collapsedGroupIds, group.id)
              ? []
              : group.items.map((item) => ({
                  item,
                  itemId: item.id,
                  groupId: group.id,
                })),
          )
        : null,
    [
      activeView.type,
      activeView.collapsedGroupIds,
      databaseGroupProperty,
      viewGroups,
    ],
  );
  const screenVisibleItems = useMemo(
    () =>
      groupedTableRows
        ? groupedTableRows.map((row) => row.item)
        : nestedRows
          ? nestedRows.items
          : databaseScreenVisibleItems(
              activeView,
              visibleItems,
              orderedProperties,
              dateViewRange,
            ),
    [
      activeView,
      groupedTableRows,
      nestedRows,
      visibleItems,
      orderedProperties,
      dateViewRange,
    ],
  );
  const activeFilters = useMemo(
    () => filters.filter(isActiveFilter),
    [filters],
  );
  const activeConstraintCount = activeDatabaseConstraintCount(
    searchQuery,
    sorts,
    filters,
  );
  const requiresCompleteClientDataset =
    databaseViewRequiresCompleteClientDataset({
      viewType: activeView.type,
      activeConstraintCount,
      grouped: !!databaseGroupProperty,
      nested: viewNestsSubItems,
      tableQueryMode: data?.tableQueryMode,
    });
  const clientQueryExpandedItemLimit = databaseClientQueryExpandedItemLimit(
    requiresCompleteClientDataset,
    manualDatabaseItemLimit,
    totalItemCount,
  );
  const isClientQueryExpansionPending = databaseClientQueryExpansionIsPending(
    requiresCompleteClientDataset,
    clientQueryExpandedItemLimit,
    data?.pagination?.limit ?? items.length,
  );
  // A failed read has no rows to expand, so calendar and timeline views would
  // otherwise count it as an expansion still pending and never draw.
  const isDatabaseViewRowsPending =
    !database.itemsFailed &&
    (isDatabaseInitialLoading || isClientQueryExpansionPending);
  const isDatabaseViewLoading =
    isDatabaseViewRowsPending ||
    (!database.itemsFailed &&
      !database.itemsSettled &&
      database.isFetching &&
      Boolean(tableQuery));
  const searchFindsNothing =
    searchQuery.trim().length > 0 &&
    activeFilters.length > 0 &&
    !isDatabaseViewLoading &&
    !database.itemsFailed &&
    visibleItems.length === 0;
  const searchWithoutFilters = useActionQuery<ContentDatabaseItemsPageResponse>(
    "query-content-database-items",
    searchFindsNothing
      ? {
          documentId: document.id,
          limit: FILTER_IN_THE_WAY_ROWS,
          tableQuery: {
            search: searchQuery,
            filters: [],
            sorts: [],
            filterMode: "and",
          },
        }
      : undefined,
    { enabled: searchFindsNothing, retry: false },
  );
  const [filterLineToOpen, setFilterLineToOpen] = useState<{
    id: string;
    at: number;
  } | null>(null);
  const filterInTheWay = useMemo<FilterInTheWay | null>(() => {
    const found = searchFindsNothing ? searchWithoutFilters.data : undefined;
    if (!found || found.items.length === 0) return null;
    return {
      search: searchQuery.trim(),
      rows: found.items,
      more: Math.max(
        0,
        (found.pagination?.totalItems ?? found.items.length) -
          found.items.length,
      ),
      properties,
      fields: filterFields,
      state: filterKit.state,
      nameLabel: DATABASE_NAME_PICKER_OPTION.label,
      viewerEmail: currentUserEmail,
      onOpenLine: (id) => setFilterLineToOpen({ id, at: Date.now() }),
    };
  }, [
    currentUserEmail,
    filterFields,
    filterKit.state,
    properties,
    searchFindsNothing,
    searchQuery,
    searchWithoutFilters.data,
  ]);
  // Until the saved view resolves and its first rows land, the view draws its
  // placeholder; after that, later reads keep the view on screen.
  const firstViewPending =
    drawnDatabaseId !== databaseId &&
    !(
      hydratedDatabaseId === databaseId &&
      database.itemsSettled &&
      !isDatabaseViewRowsPending
    );
  useEffect(() => {
    if (firstViewPending) return;
    setDrawnDatabaseId(databaseId);
    if (renderMode === "page") {
      rememberPageShape(document.id, "database");
    }
  }, [databaseId, document.id, firstViewPending, renderMode]);
  useEffect(() => {
    if (isDatabaseViewLoading || firstViewPending) return;
    window.document.documentElement.dataset.contentDatabaseRowsVisibleDocumentId =
      document.id;
    window.dispatchEvent(
      new CustomEvent("content-database-rows-visible", {
        detail: { documentId: document.id },
      }),
    );
  }, [document.id, firstViewPending, isDatabaseViewLoading]);
  useEffect(() => {
    if (clientQueryExpandedItemLimit === databaseRequestItemLimit) return;
    setDatabaseRequestItemLimit(clientQueryExpandedItemLimit);
  }, [clientQueryExpandedItemLimit, databaseRequestItemLimit]);
  const rowsAreManuallyOrdered =
    !searchQuery.trim() &&
    sorts.length === 0 &&
    activeFilters.length === 0 &&
    !databaseGroupProperty;
  const hasResultConstraints = !!searchQuery.trim() || activeFilters.length > 0;
  const lastPreviewItemRef = useRef<ContentDatabaseItem | null>(null);
  const fetchedPreviewItem = databasePreviewItem(
    items,
    previewDocumentId,
    createdPreviewItem,
  );
  const previewItem =
    fetchedPreviewItem ??
    (lastPreviewItemRef.current?.document.id === previewDocumentId
      ? lastPreviewItemRef.current
      : null);
  useEffect(() => {
    lastPreviewItemRef.current = previewItem;
  }, [previewItem]);
  // A multi-select row can occur in several groups. If the group disappears
  // after an edit, follow the document to its first remaining occurrence.
  function positionOf(target: PreviewTarget | null) {
    if (!target) return null;
    if (target.groupId && groupedTableRows) {
      const index = groupedTableRows.findIndex(
        (row) =>
          row.groupId === target.groupId &&
          row.item.document.id === target.documentId,
      );
      if (index >= 0) return { index, total: groupedTableRows.length };
    }
    return databaseItemPreviewPosition(screenVisibleItems, target.documentId);
  }
  const previewPosition = positionOf(previewTarget);
  const steppingFrom = previewDestination
    ? positionOf(previewDestination)
    : previewPosition;
  function previewItemAt(index: number): ContentDatabaseItem | undefined {
    return index >= 0 && index < screenVisibleItems.length
      ? screenVisibleItems[index]
      : undefined;
  }
  function neighbor(offset: -1 | 1): PreviewRow | null {
    if (!steppingFrom) return null;
    const index = steppingFrom.index + offset;
    const item = previewItemAt(index);
    return item ? (groupedTableRows?.[index] ?? { item }) : null;
  }
  const previewGroupId = previewPosition
    ? groupedTableRows?.[previewPosition.index]?.groupId
    : undefined;
  const selectedItems = useMemo(
    () => databaseSelectedItems(selectableItems, selectedItemIds),
    [selectableItems, selectedItemIds],
  );
  const builderReviewSource = databaseBuilderReviewSource(
    sources,
    source,
    builderReviewSourceId,
  );
  const builderReviewChangeSets = useMemo(
    () => builderReviewableChangeSets(builderReviewSource),
    [builderReviewSource],
  );
  const builderReviewBatches = useBuilderSourceReviewBatches({
    documentId: document.id,
    sourceId: builderReviewSourceId,
    scope: selectedItemIds.length > 0 ? "selected" : "all",
    documentIds: selectedItems.map((item) => item.document.id),
    priorityDocumentIds: builderReviewChangeSets.flatMap((changeSet) =>
      changeSet.documentId ? [changeSet.documentId] : [],
    ),
    enabled: builderReviewOpen,
  });
  const completeBuilderReviewPreview =
    builderReviewBatches.data &&
    builderReviewSource &&
    builderReviewBatches.data.sourceId === builderReviewSource.id &&
    builderReviewBatches.data.sourceTable === builderReviewSource.sourceTable
      ? builderReviewBatches.data
      : null;
  const builderReviewBatchIdMap = builderReviewBatches.selectionChangeSetIdMap;
  const builderReviewDialogSelectionMap = useMemo(
    () =>
      builderReviewBatchIdMap || builderReviewSelectionRemap
        ? { ...builderReviewBatchIdMap, ...builderReviewSelectionRemap }
        : null,
    [builderReviewBatchIdMap, builderReviewSelectionRemap],
  );
  const [builderReviewCheckPending, setBuilderReviewCheckPending] =
    useState(false);
  const builderReviewCountIsComplete =
    databaseSourceChangeSetsAreComplete(builderReviewSource);
  const builderReviewPreview = useMemo(
    () =>
      builderReviewSource && builderReviewChangeSets.length > 0
        ? buildClientBuilderReviewPayload(
            builderReviewSource,
            builderReviewChangeSets,
          )
        : null,
    [builderReviewChangeSets, builderReviewSource],
  );
  const activeBuilderReview = databaseActiveBuilderReview({
    prepared: builderReviewResult,
    complete: completeBuilderReviewPreview?.review ?? null,
    page: builderReviewPreview,
    open: builderReviewOpen,
  });
  const sourcePendingOperations: DatabaseSourcePendingOperations = {
    attach: attachSource.isPending,
    changeRole: changeSourceRole.isPending,
    refresh:
      refreshSource.isPending || refreshSourceInFlightRef.current !== null,
    hydration:
      processBuilderBodies.isPending ||
      hydrationSourceInFlightRef.current !== null,
    disconnect: disconnectSource.isPending,
    review: builderReviewCheckPending || prepareBuilderReview.isPending,
    execute: executeBuilderExecution.isPending,
    writeMode: setSourceWriteMode.isPending,
    changeRoleSourceId: pendingMutationSourceId(
      changeSourceRole.isPending,
      changeSourceRole.variables,
    ),
    refreshSourceId:
      refreshSourceInFlightRef.current ??
      pendingMutationSourceId(refreshSource.isPending, refreshSource.variables),
    hydrationSourceId:
      hydrationSourceInFlightRef.current ??
      pendingMutationSourceId(
        processBuilderBodies.isPending,
        processBuilderBodies.variables,
      ),
    disconnectSourceId: pendingMutationSourceId(
      disconnectSource.isPending,
      disconnectSource.variables,
    ),
    reviewSourceId: pendingMutationSourceId(
      prepareBuilderReview.isPending,
      prepareBuilderReview.variables,
    ),
    executeSourceId: pendingMutationSourceId(
      executeBuilderExecution.isPending,
      executeBuilderExecution.variables,
    ),
    writeModeSourceId: pendingMutationSourceId(
      setSourceWriteMode.isPending,
      setSourceWriteMode.variables,
    ),
  };
  const runSourceRefresh = useCallback(
    (
      sourceId: string,
      onError?: () => void,
      expectedBuilderContinuationOffset?: number,
      onSuccess?: () => void,
      fullRefresh = false,
      retry = false,
    ) => {
      if (!acquireDatabaseSourceOperation(refreshSourceInFlightRef, sourceId)) {
        return false;
      }
      refreshSource.mutate(
        {
          documentId: document.id,
          sourceId,
          expectedBuilderContinuationOffset,
          fullRefresh: fullRefresh || undefined,
          finishBuilderPagination: fullRefresh || undefined,
          builderContinuationRetry: retry || undefined,
        },
        {
          onError,
          onSuccess,
          onSettled: () => {
            releaseDatabaseSourceOperation(refreshSourceInFlightRef, sourceId);
          },
        },
      );
      return true;
    },
    [document.id, refreshSource.mutate],
  );
  const handleBuilderContinuationError = useCallback(
    (continuationKey: string) => {
      const failures =
        (builderContinuationFailureRef.current.get(continuationKey) ?? 0) + 1;
      builderContinuationFailureRef.current.set(continuationKey, failures);
      if (builderSourceContinuationFailureDecision(failures) === "error") {
        setBuilderContinuationClientErrorKeys((current) =>
          addUniqueKey(current, continuationKey),
        );
      }
    },
    [],
  );
  const handleBuilderContinuationSuccess = useCallback(
    (continuationKey: string) => {
      builderContinuationFailureRef.current.delete(continuationKey);
    },
    [],
  );
  const runBuilderHydration = useCallback(
    (
      sourceId: string,
      options: {
        onSuccess?: (result: ProcessBuilderBodyHydrationResponse) => void;
        onError?: () => void;
      } = {},
      request: {
        documentId?: string;
        limit?: number;
        retryFailed?: boolean;
        retryTerminal?: boolean;
      } = {},
    ) => {
      if (
        !acquireDatabaseSourceOperation(hydrationSourceInFlightRef, sourceId)
      ) {
        return false;
      }
      let nextRequest = request;
      const pump = () => {
        const sent = nextRequest;
        nextRequest = { ...request, retryFailed: false, retryTerminal: false };
        let result: ProcessBuilderBodyHydrationResponse | null = null;
        processBuilderBodies.mutate(
          { sourceId, ...sent },
          {
            onSuccess: (nextResult) => {
              result = nextResult;
              options.onSuccess?.(nextResult);
            },
            onError: options.onError,
            onSettled: () => {
              if (!request.documentId && result && result.remaining > 0) {
                if (result.ready > 0) {
                  pump();
                  return;
                }
                const retryDelayMs = builderBodyHydrationRetryDelayMs(result);
                if (retryDelayMs !== null) {
                  const existingTimer =
                    builderHydrationWakeTimersRef.current.get(sourceId);
                  if (existingTimer !== undefined) {
                    window.clearTimeout(existingTimer);
                  }
                  const timer = window.setTimeout(() => {
                    builderHydrationWakeTimersRef.current.delete(sourceId);
                    pump();
                  }, retryDelayMs);
                  builderHydrationWakeTimersRef.current.set(sourceId, timer);
                  return;
                }
                if (builderBodyHydrationMutationMadeProgress(result)) {
                  pump();
                  return;
                }
              }
              releaseDatabaseSourceOperation(
                hydrationSourceInFlightRef,
                sourceId,
              );
            },
          },
        );
      };
      pump();
      return true;
    },
    [processBuilderBodies.mutate],
  );

  useEffect(
    () => () => {
      for (const timer of builderHydrationWakeTimersRef.current.values()) {
        window.clearTimeout(timer);
      }
      builderHydrationWakeTimersRef.current.clear();
    },
    [],
  );

  useEffect(() => {
    setSelectedItemIds((current) =>
      pruneDatabaseRowSelection(current, selectableItems),
    );
  }, [selectableItems]);

  useEffect(() => {
    setBuilderProgressHighWater((current) =>
      databaseBuilderProgressHighWater(builderSources, current),
    );
  }, [builderSources]);

  useEffect(() => {
    if (!isActive || !canEdit || refreshSource.isPending) return;
    const candidate = databaseNextBuilderContinuationSource(builderSources, {
      attemptedKeys: autoContinueBuilderSourceRef.current,
      errorKeys: new Set(builderContinuationClientErrorKeys),
    });
    if (!candidate) return;
    const continuationKey = builderSourceContinuationKey(candidate);
    if (!continuationKey) return;
    databaseRecordBuilderContinuationAttempt(
      autoContinueBuilderSourceRef.current,
      continuationKey,
    );
    if (
      !runSourceRefresh(
        candidate.id,
        () => handleBuilderContinuationError(continuationKey),
        candidate.metadata.lastReadNextOffset,
        () => handleBuilderContinuationSuccess(continuationKey),
        true,
      )
    ) {
      autoContinueBuilderSourceRef.current.delete(continuationKey);
    }
  }, [
    builderContinuationClientErrorKeys,
    builderSources,
    canEdit,
    isActive,
    handleBuilderContinuationError,
    handleBuilderContinuationSuccess,
    refreshSource.isPending,
    runSourceRefresh,
  ]);

  useEffect(() => {
    if (!isActive || !canEdit || processBuilderBodies.isPending) return;
    const candidate = databaseNextBuilderHydrationSource(builderSources, {
      attemptedKeys: autoPumpBuilderBodiesRef.current,
      errorKeys: new Set(builderHydrationClientErrorKeys),
    });
    if (!candidate) return;
    const hydrationKey = builderBodyHydrationPumpKey(candidate);
    if (!hydrationKey) return;
    autoPumpBuilderBodiesRef.current.add(hydrationKey);
    if (
      !runBuilderHydration(candidate.id, {
        onSuccess: (result) => {
          if (!builderBodyHydrationMutationMadeProgress(result)) {
            setBuilderHydrationClientErrorKeys((current) =>
              addUniqueKey(current, hydrationKey),
            );
          }
        },
        onError: () =>
          setBuilderHydrationClientErrorKeys((current) =>
            addUniqueKey(current, hydrationKey),
          ),
      })
    ) {
      autoPumpBuilderBodiesRef.current.delete(hydrationKey);
    }
  }, [
    builderHydrationClientErrorKeys,
    builderSources,
    canEdit,
    isActive,
    processBuilderBodies.isPending,
    runBuilderHydration,
  ]);

  useEffect(() => {
    if (!isActive || !canEdit || refreshSource.isPending) return;
    const candidate = databaseNextBuilderContinuationWatchdogSource(
      builderSources,
      {
        attemptedKeys: autoContinueBuilderSourceRef.current,
        errorKeys: new Set(builderContinuationClientErrorKeys),
        refiresByKey: builderContinuationWatchdogRef.current,
      },
    );
    if (!candidate) return;
    const continuationKey = builderSourceContinuationKey(candidate);
    if (!continuationKey) return;
    const refires =
      builderContinuationWatchdogRef.current.get(continuationKey) ?? 0;
    const timer = window.setTimeout(() => {
      if (
        builderSourceContinuationWatchdogDecision(refires) !== "refire" ||
        refreshSource.isPending
      ) {
        return;
      }
      if (
        runSourceRefresh(
          candidate.id,
          () => handleBuilderContinuationError(continuationKey),
          candidate.metadata.lastReadNextOffset,
          () => handleBuilderContinuationSuccess(continuationKey),
          true,
        )
      ) {
        builderContinuationWatchdogRef.current.set(
          continuationKey,
          refires + 1,
        );
        databaseRecordBuilderContinuationAttempt(
          autoContinueBuilderSourceRef.current,
          continuationKey,
        );
      }
    }, builderSourceContinuationWatchdogDelay(refires));
    return () => window.clearTimeout(timer);
  }, [
    builderContinuationClientErrorKeys,
    builderSources,
    canEdit,
    isActive,
    handleBuilderContinuationError,
    handleBuilderContinuationSuccess,
    refreshSource.isPending,
    runSourceRefresh,
  ]);

  useEffect(() => {
    if (!databaseId || !isActive) return;
    const state = databaseNavigationState({
      document,
      databaseId,
      databaseDocumentId: document.id,
      hostDocumentId,
      renderMode,
      source,
      views: viewConfig.views,
      activeView,
      effectiveFrozenColumnIds,
      searchQuery,
      sorts,
      activeFilters,
      activeFilterCount: activeFilters.length,
      properties: orderedProperties,
      dateRange: dateViewRange,
      visibleItems: screenVisibleItems,
      calculationItems: groupedTableRows ? visibleItems : screenVisibleItems,
      visibleProperties: tableProperties,
      visibleItemCount: screenVisibleItems.length,
      totalItemCount,
      selectedItems,
      previewItem,
    });
    // The route writes a bare navigation state to the same key from Root,
    // whose effects run after this one in the same commit. Writing after the
    // commit keeps this fuller state from being overwritten by it.
    const timer = setTimeout(() => {
      const navigationState = fitDatabaseNavigationState(state);
      void setClientAppState(
        `navigation:${getBrowserTabId()}`,
        navigationState,
        {
          keepalive:
            databaseNavigationStateFitsKeepaliveBudget(navigationState),
        },
      ).catch(() => {
        // Navigation sync is best-effort; the next view change rewrites it.
      });
    });
    return () => clearTimeout(timer);
  }, [
    activeView,
    effectiveFrozenColumnIds,
    activeFilters.length,
    databaseId,
    dateViewRange,
    document,
    hostDocumentId,
    isActive,
    renderMode,
    activeFilters,
    totalItemCount,
    orderedProperties,
    previewItem,
    searchQuery,
    selectedItems,
    source,
    sorts,
    screenVisibleItems,
    groupedTableRows,
    visibleItems,
    tableProperties,
  ]);

  function previewItemPage(item: ContentDatabaseItem, groupId?: string) {
    if (openWorkspaceFiles(item)) return;
    seedDatabaseItemDocumentCaches(queryClient, item);
    prioritizeBuilderBodyHydrationForItem(item);
    if (activeView.openPagesIn === "full_page") {
      openItemPage(item);
      return;
    }
    if (item.document.id !== previewDocumentId) {
      startDatabaseItemPreviewReads(queryClient, item, document.id);
    }
    setPreviewDocumentId(item.document.id, groupId);
  }

  // A press or a rest on another row, or on an arrow: the switch is likely, so
  // the reads it draws from start now rather than after it.
  const prepareRowForPreview = useStableCallback((documentId: string) => {
    if (documentId === previewDocumentId) return;
    const item = screenVisibleItems.find(
      (candidate) => candidate.document.id === documentId,
    );
    if (item) {
      startDatabaseItemPreviewReads(queryClient, item, document.id, {
        reviewReads: false,
      });
    }
  });

  // Opens the row with its Comments showing, from a count, a cell marker, or
  // the row menu.
  // Every table cell reads this through context, so it keeps one identity.
  const previewItemComments: OpenDatabaseItemComments = useStableCallback(
    (item, target, groupId) => {
      if (openWorkspaceFiles(item)) return;
      seedDatabaseItemDocumentCaches(queryClient, item);
      prioritizeBuilderBodyHydrationForItem(item);
      if (activeView.openPagesIn === "full_page") {
        const path = databaseItemPagePath(
          item.document.id,
          databaseId,
          document.id,
          activeView.id,
        );
        runPreviewTransition(
          () => void navigate(databaseItemCommentLink(path, target)),
        );
        return;
      }
      const intent: PageCommentIntent = {
        key: ++previewCommentIntentSequenceRef.current,
        documentId: item.document.id,
        ...target,
      };
      const destination = { documentId: item.document.id, groupId };
      if (item.document.id === previewDocumentId) {
        keepPreviewedRow();
        setPreviewTarget(destination);
        setPreviewCommentIntent(intent);
        return;
      }
      startDatabaseItemPreviewReads(queryClient, item, document.id);
      runPreviewTransition(() => {
        previewSessionRef.current = null;
        setPreviewCommentIntent(intent);
        setPreviewTarget(destination);
      }, destination);
    },
  );

  function moveAfterDelete(deletedItems: ContentDatabaseItem[]) {
    const deletedDocumentIds = deletedItems.map((item) => item.document.id);
    if (!previewDocumentId || !deletedDocumentIds.includes(previewDocumentId)) {
      return false;
    }
    const index = remainingPreviewIndex(
      screenVisibleItems,
      previewPosition?.index ?? -1,
      deletedDocumentIds,
    );
    const item = previewItemAt(index);
    if (!item) {
      setPreviewDocumentId(null);
      return true;
    }
    startDatabaseItemPreviewReads(queryClient, item, document.id);
    setPreviewDocumentId(item.document.id, groupedTableRows?.[index]?.groupId);
    return true;
  }
  const handleDeletedPreviewItems = useStableCallback(moveAfterDelete);
  const handleDeletedPreviewItem = useStableCallback(
    (item: ContentDatabaseItem) => moveAfterDelete([item]),
  );

  function openItemPage(item: ContentDatabaseItem) {
    runPreviewTransition(() => openItemPageNow(item));
  }

  function openItemPageNow(item: ContentDatabaseItem) {
    if (openWorkspaceFiles(item)) return;
    seedDatabaseItemDocumentCaches(queryClient, item);
    prioritizeBuilderBodyHydrationForItem(item);
    void navigate(
      databaseItemPagePath(
        item.document.id,
        databaseId,
        document.id,
        activeView.id,
      ),
    );
  }

  function openWorkspaceFiles(item: ContentDatabaseItem) {
    if (data?.database.systemRole !== "workspaces") {
      return false;
    }
    const spacesResponse = contentSpacesQuery.data;
    if (!spacesResponse) return false;
    const space = contentSpaceForCatalogItem({
      databaseId,
      catalogDatabaseId: spacesResponse.catalogDatabaseId,
      documentId: item.document.id,
      spaces: spacesResponse.spaces,
    });
    if (!space) return false;
    // Opening the workspace leaves the collection, so an open panel saves
    // its edits first, as a switch would.
    runPreviewTransition(() => {
      void workspaceSelectionQueueRef
        .current(async () => {
          await selectContentSpace({
            space,
            syncApplicationState: (selected) =>
              setClientAppState(
                "content-space",
                {
                  spaceId: selected.id,
                  name: selected.name,
                  kind: selected.kind,
                  filesDatabaseId: selected.filesDatabaseId,
                },
                { requestSource: "content-workspaces-database" },
              ),
            persistSelection: setStoredSpaceId,
            openSpace: (spaceId) => {
              void navigate(`/home?spaceId=${encodeURIComponent(spaceId)}`);
            },
          });
        })
        .catch((error) => {
          toast.error(error instanceof Error ? error.message : String(error));
        });
    });
    return true;
  }

  function prioritizeBuilderBodyHydrationForItem(item: ContentDatabaseItem) {
    const builderSource = databaseBuilderHydrationSourceForItem(item, sources);
    if (!builderSource) return;
    const sourceId = builderSource.id;
    const hydration =
      item.bodyHydration ?? item.document.databaseMembership?.bodyHydration;
    if (hydration && !databaseItemBodyHydrationIsPending(item)) return;
    runBuilderHydration(
      sourceId,
      {},
      {
        documentId: item.document.id,
        limit: 1,
      },
    );
  }

  async function createRow(
    title = "",
    propertyValueOverrides: Record<string, DocumentPropertyValue> = {},
    options: {
      openAfterCreate?: boolean;
      focusInlineTitle?: boolean;
    } = {},
  ) {
    if (!databaseId) return null;
    if (createTarget.kind === "unsupported") return null;
    const createdItem =
      createTarget.kind === "space-page"
        ? await createWorkspacePage(createTarget.spaceId, title)
        : await createCollectionRow(title, propertyValueOverrides);
    if (!createdItem) return null;
    const needsPreview =
      !canEditWidgetRows &&
      databaseCreatedItemNeedsPreview(items, createdItem, options);
    if (needsPreview) {
      setCreatedPreviewItem(createdItem);
      setPreviewDocumentId(createdItem.document.id);
      setPreviewTitleFocusDocumentId(createdItem.document.id);
    } else if (options.focusInlineTitle) {
      setInlineTitleFocusDocumentId(createdItem.document.id);
    }
    return createdItem;
  }

  async function createCollectionRow(
    title: string,
    propertyValueOverrides: Record<string, DocumentPropertyValue>,
  ) {
    const mutationContract = data?.mutationContract;
    if (!mutationContract) {
      toast.error(dbText("failedToCreateRow"));
      return null;
    }
    const propertyValues = {
      ...databasePropertyValuesForNewItem(
        filters,
        properties,
        filterMode,
        currentUserEmail,
      ),
      ...propertyValueOverrides,
    };
    try {
      const response = await addItem.mutateAsync({
        target: mutationContract.target,
        expectedSchemaRevision: mutationContract.schemaRevision,
        idempotencyKey: crypto.randomUUID(),
        ...(title.trim() ? { title } : {}),
        propertyValues:
          Object.keys(propertyValues).length > 0 ? propertyValues : undefined,
      });
      return response.createdItem ?? null;
    } catch (err) {
      toast.error(dbText("failedToCreateRow"), {
        description:
          err instanceof Error ? err.message : dbText("somethingWentWrong"),
      });
      return null;
    }
  }

  async function updateWidgetRowTitle(
    item: ContentDatabaseItem,
    title: string,
  ) {
    const mutationContract = data?.mutationContract;
    const request = mutationContract
      ? scopedDatabaseRowTitleUpdateRequest({
          item,
          target: mutationContract.target,
          expectedSchemaRevision: mutationContract.schemaRevision,
          idempotencyKey: crypto.randomUUID(),
          title,
        })
      : null;
    if (!canEditWidgetRows || !request) {
      throw new Error("The row edit capability is unavailable.");
    }
    await updateDatabaseItem.mutateAsync(request);
  }

  async function createWorkspacePage(spaceId: string, title: string) {
    let created;
    try {
      created = await createDocument.mutateAsync({
        title: title.trim(),
        spaceId,
      });
    } catch (err) {
      toast.error(dbText("failedToCreateRow"), {
        description:
          err instanceof Error ? err.message : dbText("somethingWentWrong"),
      });
      return null;
    }
    const refreshed = await database.refetch();
    if (refreshed.isError) {
      toast.error(dbText("pageCreatedCollectionRefreshFailed"));
      return null;
    }
    const refreshedData =
      refreshed.data && "database" in refreshed.data ? refreshed.data : null;
    return (
      refreshedData?.items.find((item) => item.document.id === created.id) ??
      null
    );
  }

  async function createBoardCard(group: DatabaseBoardGroup, title = "") {
    if (!databaseId) return null;
    const propertyValueOverrides: Record<string, DocumentPropertyValue> = {};
    if (group.property && group.value !== BOARD_UNGROUPED_VALUE) {
      propertyValueOverrides[group.property.definition.id] =
        boardGroupValueForProperty(group.property, group.value);
    }
    return createRow(title, propertyValueOverrides);
  }

  async function createGroupedRow(group: DatabaseBoardGroup, title = "") {
    const propertyValueOverrides: Record<string, DocumentPropertyValue> = {};
    if (group.property && group.value !== BOARD_UNGROUPED_VALUE) {
      propertyValueOverrides[group.property.definition.id] =
        boardGroupValueForProperty(group.property, group.value);
    }
    return createRow(title, propertyValueOverrides);
  }

  async function createInlineRow(title = "") {
    return createRow(
      title,
      {},
      { openAfterCreate: false, focusInlineTitle: true },
    );
  }

  async function createInlineGroupedRow(group: DatabaseBoardGroup, title = "") {
    const propertyValueOverrides: Record<string, DocumentPropertyValue> = {};
    if (group.property && group.value !== BOARD_UNGROUPED_VALUE) {
      propertyValueOverrides[group.property.definition.id] =
        boardGroupValueForProperty(group.property, group.value);
    }
    return createRow(title, propertyValueOverrides, {
      openAfterCreate: false,
      focusInlineTitle: true,
    });
  }

  async function createDatedCard(dateKey: string, title = "") {
    if (!databaseId) return null;
    const propertyValueOverrides: Record<string, DocumentPropertyValue> = {};
    if (
      dateViewProperty?.editable &&
      dateViewProperty.definition.type === "date"
    ) {
      propertyValueOverrides[dateViewProperty.definition.id] = {
        start: dateKey,
        includeTime: false,
      };
    }
    return createRow(title, propertyValueOverrides);
  }

  async function moveBoardCard(
    item: ContentDatabaseItem,
    group: DatabaseBoardGroup,
  ) {
    if (!group.property) return;
    await setProperty.mutateAsync({
      documentId: item.document.id,
      propertyId: group.property.definition.id,
      value: boardGroupValueForProperty(group.property, group.value),
    });
  }

  function updateActiveView(
    update: (view: ContentDatabaseView) => ContentDatabaseView,
  ) {
    setViewConfig((current) => updateActiveDatabaseView(current, update));
  }

  function handleViewConfigChange(nextViewConfig: ContentDatabaseViewConfig) {
    const normalized = normalizeClientDatabaseViewConfig(nextViewConfig);
    setSearchParams(
      (current) =>
        databaseSearchParamsWithSelectedView(
          current,
          exactRequestedViewId ? "viewId" : viewSelectionSearchParam,
          normalized.activeViewId,
        ),
      { replace: true },
    );
    setSavedViewConfig((current) =>
      databaseViewConfigWithSelectedView(current, normalized.activeViewId),
    );
    setViewConfig(normalized);
  }

  function setActiveSorts(nextSorts: DatabaseSort[]) {
    updatePersonalQueryView((view) => ({ ...view, sorts: nextSorts }));
  }

  function setActiveFilters(nextFilters: DatabaseFilter[]) {
    updatePersonalQueryView((view) => ({ ...view, filters: nextFilters }));
  }

  function setActiveFiltersAndMode(
    nextFilters: DatabaseFilter[],
    nextFilterMode: DatabaseFilterMode,
  ) {
    updatePersonalQueryView((view) => ({
      ...view,
      filters: nextFilters,
      filterMode: nextFilterMode,
    }));
  }

  function updatePersonalQueryView(
    update: (view: ContentDatabaseView) => ContentDatabaseView,
  ) {
    if (linkedViewsKey) {
      updateActiveView(update);
      return;
    }
    setViewConfig((current) => {
      const next = updateActiveDatabaseView(current, update);
      if (databaseId) {
        schedulePersonalDatabaseViewOverrideWrite(databaseId, next);
      }
      setPersonalQueryDirty(
        databaseViewHasPersonalQueryChanges(next, savedViewConfig),
      );
      return next;
    });
  }

  const changeViewAfterPaint = useViewChangeAfterPaint(
    activeView.id,
    updatePersonalQueryView,
  );
  const changeHeaderSorts: DatabaseSortsChange = (change) =>
    changeViewAfterPaint((view) => ({ ...view, sorts: change(view.sorts) }));
  const changeHeaderFilters: DatabaseFiltersChange = (change) =>
    changeViewAfterPaint((view) => ({
      ...view,
      filters: change(view.filters),
    }));

  const saveSharedDatabaseView = useCallback(
    async (
      expectedDatabaseId: string,
      nextViewConfig: ContentDatabaseViewConfig,
    ) => {
      const request = contentDatabaseViewSaveRequest({
        data: databaseViewSaveDataRef.current,
        databaseId: expectedDatabaseId,
        revision: viewSetupRevisionRef.current,
        idempotencyKey: crypto.randomUUID(),
        viewConfig: nextViewConfig,
      });
      const response = await updateView.mutateAsync(request);
      if (
        "receipt" in response &&
        viewPersistenceRef.current.databaseId === expectedDatabaseId
      ) {
        const revision = viewSetupRevisionRef.current;
        if (revision?.databaseId === expectedDatabaseId) {
          viewSetupRevisionRef.current = {
            ...revision,
            schemaRevision: response.receipt.revisions.schemaAfter,
            configurationRevision:
              response.receipt.revisions.configurationAfter,
          };
        }
      }
      return contentDatabaseViewSaveValue(response);
    },
    [updateView.mutateAsync],
  );

  const persistSharedDatabaseView = useCallback(
    (
      expectedDatabaseId: string,
      sharedViewConfig: ContentDatabaseViewConfig,
    ) => {
      const nextKey = databaseViewStateKey(
        expectedDatabaseId,
        sharedViewConfig,
      );
      submittedViewRef.current = {
        databaseId: expectedDatabaseId,
        key: nextKey,
      };
      return viewSaveQueueRef.current(async () => {
        try {
          const response = await saveSharedDatabaseView(
            expectedDatabaseId,
            sharedViewConfig,
          );
          if (viewPersistenceRef.current.databaseId !== expectedDatabaseId)
            return;
          const nextViewConfig = normalizeClientDatabaseViewConfig(response);
          viewPersistenceRef.current.savedViewConfig = nextViewConfig;
          setSavedViewConfig(nextViewConfig);
        } catch (error) {
          if (viewPersistenceRef.current.databaseId === expectedDatabaseId) {
            const latest = viewPersistenceRef.current;
            setViewConfig((current) =>
              rollbackFailedDatabaseViewSave({
                databaseId: expectedDatabaseId,
                current,
                saved: latest.savedViewConfig,
                failed: sharedViewConfig,
                personalQueryDirty: latest.personalQueryDirty,
              }),
            );
          }
          throw error;
        } finally {
          if (
            submittedViewRef.current?.databaseId === expectedDatabaseId &&
            submittedViewRef.current.key === nextKey
          ) {
            submittedViewRef.current = null;
          }
        }
      });
    },
    [saveSharedDatabaseView],
  );

  async function createFormView(name: string) {
    if (!databaseId) return;
    const next = addDatabaseView(viewConfig, name, "form");
    const viewId = next.activeViewId;
    if (!viewId) return;
    const shared = personalQueryDirty
      ? databaseViewConfigWithSavedQueryState(next, savedViewConfig)
      : next;
    if (saveViewTimerRef.current) clearTimeout(saveViewTimerRef.current);
    setMakingFormViewId(viewId);
    const saved = persistSharedDatabaseView(databaseId, shared);
    handleViewConfigChange(next);
    try {
      await saved;
    } catch {
      setMakingFormViewId(null);
      return;
    }
    await makeFormPage(viewId);
    setMakingFormViewId(null);
  }

  function handleViewIconChange(
    viewId: string,
    icon: ContentDatabaseView["icon"],
  ) {
    if (!databaseId)
      return Promise.reject(new Error("Database is unavailable"));
    const next = updateDatabaseViewIcon(viewConfig, viewId, icon);
    if (linkedViewsKey) {
      handleViewConfigChange(next);
      return Promise.resolve();
    }
    const shared = personalQueryDirty
      ? databaseViewConfigWithSavedQueryState(next, savedViewConfig)
      : next;
    if (saveViewTimerRef.current) clearTimeout(saveViewTimerRef.current);
    const saved = persistSharedDatabaseView(databaseId, shared);
    handleViewConfigChange(next);
    return saved;
  }

  async function savePersonalQueryForEveryone() {
    if (!databaseId || linkedViewsKey) return;
    const sharedBefore = savedViewConfig;
    const mine = viewConfig;
    try {
      const response = await viewSaveQueueRef.current(async () => {
        return saveSharedDatabaseView(databaseId, viewConfig);
      });
      if (viewPersistenceRef.current.databaseId !== databaseId) return;
      const nextViewConfig = normalizeClientDatabaseViewConfig(response);
      const savedKey = databaseViewStateKey(databaseId, nextViewConfig);
      toast(dbText("savedForEveryone"), {
        position: "bottom-left",
        duration: 8000,
        action: {
          label: dbText("undo"),
          onClick: () =>
            void undoSaveForEveryone(databaseId, sharedBefore, mine, savedKey),
        },
      });
      if (personalViewSaveTimerRef.current) {
        clearTimeout(personalViewSaveTimerRef.current);
        personalViewSaveTimerRef.current = null;
      }
      updatePersonalView.mutate(
        { databaseId, overrides: null },
        { onError: (error) => reportWriteFailure(error) },
      );
      setSavedViewConfig(nextViewConfig);
      setViewConfig(nextViewConfig);
      setPersonalQueryDirty(false);
      hydratedViewRef.current = databaseViewStateKey(
        databaseId,
        nextViewConfig,
      );
    } catch (err) {
      toast.error(dbText("failedToSaveView"), {
        description:
          err instanceof Error ? err.message : dbText("somethingWentWrong"),
      });
    }
  }

  async function undoSaveForEveryone(
    expectedDatabaseId: string,
    sharedBefore: ContentDatabaseViewConfig,
    mine: ContentDatabaseViewConfig,
    savedKey: string,
  ) {
    const latest = viewPersistenceRef.current;
    if (latest.databaseId !== expectedDatabaseId) return;
    if (
      databaseViewStateKey(expectedDatabaseId, latest.savedViewConfig) !==
      savedKey
    ) {
      toast(dbText("undoSaveSavedSince"));
      return;
    }
    try {
      const shared = databaseViewConfigWithSavedQueryState(
        latest.savedViewConfig,
        sharedBefore,
      );
      const response = await viewSaveQueueRef.current(async () =>
        saveSharedDatabaseView(expectedDatabaseId, shared),
      );
      if (viewPersistenceRef.current.databaseId !== expectedDatabaseId) return;
      const restored = normalizeClientDatabaseViewConfig(response);
      const personal = databaseViewConfigWithSavedQueryState(restored, mine);
      setSavedViewConfig(restored);
      setViewConfig(personal);
      setPersonalQueryDirty(true);
      schedulePersonalDatabaseViewOverrideWrite(expectedDatabaseId, personal);
    } catch (err) {
      toast.error(dbText("failedToSaveView"), {
        description:
          err instanceof Error ? err.message : dbText("somethingWentWrong"),
      });
    }
  }

  function resetPersonalQueryChanges() {
    if (!databaseId || linkedViewsKey) return;
    if (personalViewSaveTimerRef.current) {
      clearTimeout(personalViewSaveTimerRef.current);
      personalViewSaveTimerRef.current = null;
    }
    setViewConfig((current) => {
      const nextViewConfig = databaseViewConfigWithSavedQueryState(
        current,
        savedViewConfig,
      );
      updatePersonalView.mutate(
        { databaseId, overrides: null },
        { onError: (error) => reportWriteFailure(error) },
      );
      setPersonalQueryDirty(false);
      hydratedViewRef.current = databaseViewStateKey(
        databaseId,
        nextViewConfig,
      );
      return nextViewConfig;
    });
  }

  function schedulePersonalDatabaseViewOverrideWrite(
    databaseId: string,
    viewConfig: ContentDatabaseViewConfig,
  ) {
    if (personalViewSaveTimerRef.current) {
      clearTimeout(personalViewSaveTimerRef.current);
    }
    const overrides = personalDatabaseViewOverridesFromConfig(viewConfig);
    personalViewSaveTimerRef.current = setTimeout(() => {
      personalViewSaveTimerRef.current = null;
      updatePersonalView.mutate(
        { databaseId, overrides },
        {
          onError: (err) => {
            toast.error(dbText("failedToSaveView"), {
              description:
                err instanceof Error
                  ? err.message
                  : dbText("somethingWentWrong"),
            });
          },
        },
      );
    }, 300);
  }

  function clearSearchAndFilters() {
    setSearchQuery("");
    setSearchOpen(false);
    setActiveFilters([]);
  }

  function setActiveColumnWidths(
    update:
      | Record<string, number>
      | ((current: Record<string, number>) => Record<string, number>),
  ) {
    updateActiveView((view) => ({
      ...view,
      columnWidths:
        typeof update === "function" ? update(view.columnWidths) : update,
    }));
  }

  function setPropertyHiddenInActiveView(propertyId: string, hidden: boolean) {
    updateActiveView((view) => {
      return setDatabaseViewHiddenPropertyIds(view, [propertyId], hidden);
    });
  }

  function setPropertiesHiddenInActiveView(
    propertyIds: string[],
    hidden: boolean,
  ) {
    updateActiveView((view) =>
      setDatabaseViewHiddenPropertyIds(view, propertyIds, hidden),
    );
  }

  function movePropertyInActiveView(
    propertyId: string,
    targetPropertyId: string,
    side: DatabaseDropSide = "before",
  ) {
    updateActiveView((view) =>
      reorderDatabaseTableColumn(
        view,
        orderedProperties.map((property) => property.definition.id),
        tableProperties.map((property) => property.definition.id),
        propertyId,
        targetPropertyId,
        side,
      ),
    );
  }

  function setColumnCalculation(
    key: ColumnKey,
    calculation: DatabaseColumnCalculation | null,
  ) {
    updateActiveView((view) =>
      setDatabaseViewColumnCalculation(view, key, calculation),
    );
  }

  function setWrapCells(wrapCells: boolean) {
    updateActiveView((view) => ({
      ...view,
      wrapCells,
      columnWrapOverrides: {},
    }));
  }

  function setOpenPagesIn(openPagesIn: ContentDatabaseOpenPagesIn) {
    updateActiveView((view) => ({ ...view, openPagesIn }));
  }

  function setFormQuestions(formQuestions: ContentDatabaseFormQuestion[]) {
    updateActiveView((view) => ({ ...view, formQuestions }));
  }

  function setItemLayout(itemLayout: ContentDatabaseItemLayout | null) {
    updateActiveView((view) => ({ ...view, itemLayout }));
  }

  function setGroupCollapsed(groupId: string, collapsed: boolean) {
    updateActiveView((view) =>
      setDatabaseViewCollapsedGroup(view, groupId, collapsed),
    );
  }

  function setSubItemsOpen(documentId: string, open: boolean) {
    updateActiveView((view) =>
      setDatabaseViewSubItemsOpen(view, documentId, open),
    );
  }

  async function addSubItem(parent: ContentDatabaseItem) {
    const parentProperty = subItemsParentProperty;
    if (!parentProperty) return;
    const createdItem = await createRow();
    if (!createdItem) return;
    setSubItemsOpen(parent.document.id, true);
    try {
      await setProperty.mutateAsync({
        documentId: createdItem.document.id,
        propertyId: parentProperty.definition.id,
        value: [parent.document.id],
        relationTargets: [
          {
            documentId: parent.document.id,
            title: parent.document.title || "Untitled",
            icon: null,
            databaseId,
            databaseDocumentId: document.id,
          },
        ],
      });
    } catch (err) {
      toast.error(dbText("subItemAddedAtTopLevel"), {
        description:
          subItemErrorMessage(err) ??
          (err instanceof Error ? err.message : dbText("somethingWentWrong")),
      });
      return;
    }
    setInlineTitleFocusDocumentId(createdItem.document.id);
  }

  async function reloadDatabaseSetup() {
    await queryClient.invalidateQueries(
      contentDatabaseQueryFilter(document.id),
    );
    const refreshed = databaseViewSetupRevision(
      queryClient
        .getQueriesData<ContentDatabaseResponse>({
          ...contentDatabaseQueryFilter(document.id),
          type: "active",
        })
        .map(([, value]) => value)
        .find(
          (value) =>
            !!value &&
            !isContentDatabaseUnavailable(value) &&
            value.database.id === databaseId,
        ),
    );
    if (refreshed) viewSetupRevisionRef.current = refreshed;
  }

  async function turnOnDependencies() {
    setChangingDependencies(true);
    try {
      if (!dependencyColumns.blockedBy) {
        await configureProperty.mutateAsync({
          documentId: document.id,
          name: dbText("dependenciesBlockedByColumnName"),
          type: "relation",
          options: { relation: { databaseId, dependency: "blocked_by" } },
        });
      }
      if (!dependencyColumns.blocking) {
        await configureProperty.mutateAsync({
          documentId: document.id,
          name: dbText("dependenciesBlockingColumnName"),
          type: "relation",
          options: { relation: { databaseId, dependency: "blocking" } },
        });
      }
      await reloadDatabaseSetup();
    } catch (err) {
      void queryClient.invalidateQueries(
        contentDatabaseQueryFilter(document.id),
      );
      toast.error(dbText("failedToTurnOnDependencies"), {
        description:
          err instanceof Error ? err.message : dbText("somethingWentWrong"),
      });
    } finally {
      setChangingDependencies(false);
    }
  }

  async function turnOffDependencies() {
    setChangingDependencies(true);
    try {
      for (const column of [
        dependencyColumns.blocking,
        dependencyColumns.blockedBy,
      ]) {
        if (!column) continue;
        await deleteProperty.mutateAsync({
          documentId: document.id,
          propertyId: column.definition.id,
        });
      }
      await reloadDatabaseSetup();
      setConfirmDependenciesOffOpen(false);
    } catch (err) {
      toast.error(dbText("failedToTurnOffDependencies"), {
        description:
          err instanceof Error ? err.message : dbText("somethingWentWrong"),
      });
    } finally {
      setChangingDependencies(false);
    }
  }

  async function setSubItemsNested(nested: boolean) {
    if (nested && !subItemsParentProperty) {
      setTurningOnSubItems(true);
      try {
        await configureProperty.mutateAsync({
          documentId: document.id,
          name: dbText("subItemsParentColumnName"),
          type: "relation",
          options: { relation: { databaseId, parent: true } },
        });
        await reloadDatabaseSetup();
      } catch (err) {
        toast.error(dbText("failedToTurnOnSubItems"), {
          description:
            err instanceof Error ? err.message : dbText("somethingWentWrong"),
        });
        return;
      } finally {
        setTurningOnSubItems(false);
      }
    }
    updateActiveView((view) => ({ ...view, nestSubItems: nested }));
  }

  function setGroupsCollapsed(groupIds: string[], collapsed: boolean) {
    updateActiveView((view) =>
      setDatabaseViewCollapsedGroups(view, groupIds, collapsed),
    );
  }

  function setHideEmptyGroups(hideEmptyGroups: boolean) {
    updateActiveView((view) => ({ ...view, hideEmptyGroups }));
  }

  function openBuilderReview(sourceId: string) {
    if (
      builderReviewCheckPending ||
      prepareBuilderReview.isPending ||
      executeBuilderExecution.isPending ||
      cancelPreparedBuilderUpdate.isPending
    ) {
      return;
    }
    const session = {
      sourceId,
      generation: builderReviewGenerationRef.current + 1,
    };
    builderReviewGenerationRef.current = session.generation;
    builderReviewSessionRef.current = session;
    builderReviewOpeningRef.current?.show();
    startTransition(() => {
      setBuilderReviewSourceId(sourceId);
      setBuilderReviewResult(null);
      setBuilderReviewCheckedAt(null);
      setBuilderReviewError(null);
      setPreparedBuilderReviewConfirmation(null);
      setBuilderReviewSelectionRemap(null);
      setBuilderReviewOpen(true);
    });
  }

  function closeBuilderReview(force = false) {
    if (
      !force &&
      (builderReviewCheckPending ||
        prepareBuilderReview.isPending ||
        executeBuilderExecution.isPending ||
        cancelPreparedBuilderUpdate.isPending)
    ) {
      return;
    }
    builderReviewGenerationRef.current += 1;
    builderReviewSessionRef.current = null;
    builderReviewOpeningRef.current?.hide();
    setBuilderReviewOpen(false);
    setBuilderReviewSourceId(null);
    setBuilderReviewResult(null);
    setBuilderReviewCheckedAt(null);
    setBuilderReviewError(null);
    setPreparedBuilderReviewConfirmation(null);
    setBuilderReviewSelectionRemap(null);
  }

  async function handleBuilderReviewPush(selection: {
    changeSetIds: string[];
    transitions: BuilderReviewPublicationTransitions;
  }) {
    const session = builderReviewSessionRef.current;
    const reviewSource = builderReviewSource;
    if (
      !session ||
      !reviewSource ||
      session.sourceId !== reviewSource.id ||
      !databaseBuilderReviewSessionIsCurrent(
        builderReviewSessionRef.current,
        session,
      )
    ) {
      return;
    }
    const selectedChangeSetIds = activeBuilderReview
      ? databaseBuilderReviewSelectedChangeSetIds(
          activeBuilderReview,
          reviewSource,
          selection.changeSetIds,
          databaseBuilderReviewAuthoritativeChangeSetIds({
            prepared: builderReviewResult,
            preparedChangeSetIdMap: builderReviewSelectionRemap,
            completeChangeSetIds: completeBuilderReviewPreview?.changeSetIds,
          }),
        )
      : null;
    if (!activeBuilderReview || !selectedChangeSetIds) {
      toast.error(dbText("builderUpdateFailed"), {
        description: dbText("needsAFreshReview"),
      });
      return;
    }
    const selectedChangeSetIdSet = new Set(selectedChangeSetIds);
    const selectionFingerprint = builderReviewSelectionFingerprint({
      changeSetIds: selectedChangeSetIds,
      transitions: selection.transitions,
    });
    const shouldExecute = preparedBuilderReviewMatches(
      preparedBuilderReviewConfirmation,
      session,
      selectionFingerprint,
    );

    if (!shouldExecute) {
      setBuilderReviewResult(null);
      setBuilderReviewCheckedAt(null);
      setBuilderReviewError(null);
      setPreparedBuilderReviewConfirmation(null);
      const selectedRows = activeBuilderReview.rows.filter((row) =>
        selectedChangeSetIdSet.has(row.changeSetId),
      );
      const checkBatches =
        selectedRows.length === selectedChangeSetIds.length &&
        selectedRows.every((row) => row.documentId)
          ? chunkBuilderReviewIds(
              selectedRows,
              BUILDER_REVIEW_CHECK_BATCH_SIZE,
            ).map((rows) => ({
              changeSetIds: rows.map((row) => row.changeSetId),
              documentIds: [
                ...new Set(rows.flatMap((row) => row.documentId ?? [])),
              ],
            }))
          : [
              {
                changeSetIds: selectedChangeSetIds,
                documentIds:
                  selectedItemIds.length > 0
                    ? selectedItems.map((item) => item.document.id)
                    : undefined,
              },
            ];
      setBuilderReviewCheckPending(true);
      try {
        let preparedReview: ContentDatabaseSourceReviewPayload | null = null;
        const preparedChangeSetMappings: PreparedBuilderChangeSetMapping[] = [];
        const unchangedChangeSetIds = new Set<string>();
        for (const batch of checkBatches) {
          const batchIds = new Set(batch.changeSetIds);
          const batchPrepared = await prepareBuilderReview.mutateAsync({
            documentId: document.id,
            sourceId: session.sourceId,
            changeSetIds: batch.changeSetIds,
            ...(batch.documentIds ? { documentIds: batch.documentIds } : {}),
            ...(activeBuilderReview.pushMode === "none"
              ? {}
              : { pushModeConfirmation: activeBuilderReview.pushMode }),
            transitions: Object.fromEntries(
              Object.entries(selection.transitions).filter(([changeSetId]) =>
                batchIds.has(changeSetId),
              ),
            ),
          });
          if (
            !databaseBuilderReviewSessionIsCurrent(
              builderReviewSessionRef.current,
              session,
            )
          ) {
            return;
          }
          preparedReview =
            mergeBuilderReviewBatch(preparedReview, batchPrepared.review) ??
            batchPrepared.review;
          preparedChangeSetMappings.push(
            ...batchPrepared.preparedChangeSetMappings,
          );
          for (const changeSetId of batchPrepared.unchangedChangeSetIds ?? []) {
            unchangedChangeSetIds.add(changeSetId);
          }
        }
        if (!preparedReview) {
          throw new Error(dbText("needsAFreshReview"));
        }
        const prepared = { review: preparedReview, preparedChangeSetMappings };
        const changedChangeSetIds = selectedChangeSetIds.filter(
          (changeSetId) => !unchangedChangeSetIds.has(changeSetId),
        );
        if (unchangedChangeSetIds.size > 0) {
          toast.info(
            dbText(
              unchangedChangeSetIds.size === 1
                ? "builderReviewRowsMatchBuilderOne"
                : "builderReviewRowsMatchBuilder",
              { count: unchangedChangeSetIds.size },
            ),
          );
        }
        if (changedChangeSetIds.length === 0) {
          setBuilderReviewResult(prepared.review);
          setBuilderReviewCheckedAt(new Date().toISOString());
          return;
        }
        const preparedSelection = databaseBuilderPreparedReviewSelection(
          prepared.review,
          reviewSource,
          changedChangeSetIds,
          prepared.preparedChangeSetMappings,
        );
        if (!preparedSelection) {
          throw new Error(
            "The prepared Builder review returned changes from another source.",
          );
        }

        const preparedTransitions = Object.fromEntries(
          Object.entries(selection.transitions).map(
            ([changeSetId, transition]) => [
              preparedSelection.changeSetIdMap[changeSetId] ?? changeSetId,
              transition,
            ],
          ),
        );
        const preparedSelectionFingerprint = builderReviewSelectionFingerprint({
          changeSetIds: preparedSelection.preparedChangeSetIds,
          transitions: preparedTransitions,
        });
        setBuilderReviewSelectionRemap(preparedSelection.changeSetIdMap);
        setBuilderReviewResult(prepared.review);
        const executableRows = builderReviewExecutableRows(
          prepared.review,
          new Set(preparedSelection.preparedChangeSetIds),
        );
        if (
          prepared.review.liveWritesEnabled &&
          executableRows.length ===
            preparedSelection.preparedChangeSetIds.length
        ) {
          setPreparedBuilderReviewConfirmation({
            ...session,
            selectionFingerprint: preparedSelectionFingerprint,
          });
          toast.info(dbText("ready"), {
            description: dbText("reviewBuilderUpdate"),
          });
          return;
        }

        setBuilderReviewCheckedAt(new Date().toISOString());
        toast.success(dbText("checkedStatus"), {
          description: prepared.review.result.message,
        });
      } catch (error) {
        if (
          !databaseBuilderReviewSessionIsCurrent(
            builderReviewSessionRef.current,
            session,
          )
        ) {
          return;
        }
        const message =
          error instanceof Error ? error.message : dbText("tryAgain");
        setBuilderReviewError(message);
        toast.error(dbText("builderUpdateFailed"), {
          description: message,
        });
      } finally {
        setBuilderReviewCheckPending(false);
      }
      return;
    }

    const preparedReview = builderReviewResult;
    if (
      !preparedReview ||
      !databaseBuilderReviewExactSelectionIsValid(
        preparedReview,
        selectedChangeSetIds,
      )
    ) {
      setPreparedBuilderReviewConfirmation(null);
      setBuilderReviewError(dbText("needsAFreshReview"));
      return;
    }

    setBuilderReviewCheckedAt(null);
    setBuilderReviewError(null);
    const executions: DatabaseBuilderRowExecution[] = [];
    try {
      const executableRows = builderReviewExecutableRows(
        preparedReview,
        selectedChangeSetIdSet,
      );
      for (const row of executableRows) {
        if (!row.execution?.idempotencyKey) continue;
        if (
          !databaseBuilderReviewSessionIsCurrent(
            builderReviewSessionRef.current,
            session,
          )
        ) {
          return;
        }
        const executedResponse = await executeBuilderExecution.mutateAsync({
          documentId: document.id,
          sourceId: session.sourceId,
          changeSetId: row.changeSetId,
          idempotencyKey: row.execution.idempotencyKey,
          pushModeConfirmation: preparedReview.pushMode,
          ...selection.transitions[row.changeSetId],
        });
        if (
          !databaseBuilderReviewSessionIsCurrent(
            builderReviewSessionRef.current,
            session,
          )
        ) {
          return;
        }
        const executedSource = databaseAttachedBuilderSource(
          databaseAttachedSources(
            executedResponse.sources,
            executedResponse.source,
          ),
          executedResponse.source,
          { sourceId: session.sourceId },
        );
        executions.push({
          changeSetId: row.changeSetId,
          source: executedSource ?? null,
        });
      }
      const nextReview = databaseBuilderReviewAfterExecution(
        preparedReview,
        executions,
      );
      setPreparedBuilderReviewConfirmation(null);
      if (!nextReview) {
        const message = dbText("builderPushResultNotLoaded");
        const confirmedReview = databaseBuilderReviewAfterPartialExecution(
          preparedReview,
          executions,
          message,
        );
        if (confirmedReview) {
          setBuilderReviewResult(confirmedReview);
          setBuilderReviewCheckedAt(new Date().toISOString());
        }
        setBuilderReviewError(message);
        toast.error(message);
        return;
      }
      setBuilderReviewResult(nextReview);
      setBuilderReviewCheckedAt(new Date().toISOString());
      setBuilderReviewError(null);
      if (nextReview.result.status === "running") {
        toast.info(dbText("working"), {
          description: dbText("builderPushAlreadyRunning"),
        });
        return;
      }
      toast.success(
        nextReview.result.status === "succeeded"
          ? "Builder update pushed"
          : "Builder update checked",
        {
          description: nextReview.result.message,
        },
      );
    } catch (error) {
      if (
        !databaseBuilderReviewSessionIsCurrent(
          builderReviewSessionRef.current,
          session,
        )
      ) {
        return;
      }
      const message =
        error instanceof Error ? error.message : dbText("tryAgain");
      setPreparedBuilderReviewConfirmation(null);
      const reviewAfterError = databaseBuilderReviewAfterPartialExecution(
        preparedReview,
        executions,
        message,
      );
      if (reviewAfterError) {
        setBuilderReviewResult(reviewAfterError);
        setBuilderReviewCheckedAt(new Date().toISOString());
        if (reviewAfterError.result.status === "running") {
          setBuilderReviewError(null);
          toast.info(dbText("working"), {
            description: reviewAfterError.result.message,
          });
          return;
        }
      }
      setBuilderReviewError(message);
      toast.error(dbText("builderUpdateFailed"), {
        description: message,
      });
    }
  }

  async function handleCancelPreparedBuilderUpdate(changeSetId: string) {
    const session = builderReviewSessionRef.current;
    if (
      !session ||
      !builderReviewSource ||
      session.sourceId !== builderReviewSource.id
    ) {
      return;
    }
    setBuilderReviewError(null);
    try {
      const result = await cancelPreparedBuilderUpdate.mutateAsync({
        documentId: document.id,
        sourceId: session.sourceId,
        changeSetId,
      });
      if (
        !databaseBuilderReviewSessionIsCurrent(
          builderReviewSessionRef.current,
          session,
        )
      ) {
        return;
      }
      toast.success(
        result.cancellation.status === "already_cancelled"
          ? dbText("preparedUpdateAlreadyCancelled")
          : dbText("preparedUpdateCancelled"),
      );
      closeBuilderReview(true);
    } catch (error) {
      if (
        !databaseBuilderReviewSessionIsCurrent(
          builderReviewSessionRef.current,
          session,
        )
      ) {
        return;
      }
      const message =
        error instanceof Error ? error.message : dbText("tryAgain");
      setBuilderReviewError(message);
      toast.error(dbText("cancelPreparedUpdateFailed"), {
        description: message,
      });
    }
  }

  // The page read already carries the saved views, so the view resolves
  // without waiting for the rows, and the first rows read is the saved view's.
  const viewSourceDatabase =
    data?.database ??
    (document.database?.id === expectedDatabaseId
      ? document.database
      : undefined);
  useEffect(() => {
    if (!viewSourceDatabase) return;
    if (!linkedViewsKey && personalView.isLoading) return;
    const localSharedConfig = personalQueryDirty
      ? databaseViewConfigWithSavedQueryState(viewConfig, savedViewConfig)
      : viewConfig;
    const unsavedLocalChanges = linkedViewsKey
      ? linkedDatabaseViewsSaveKey(localSharedConfig) !==
        linkedDatabaseViewsSaveKey(savedViewConfig)
      : databaseViewStateKey(viewSourceDatabase.id, localSharedConfig) !==
        databaseViewStateKey(viewSourceDatabase.id, savedViewConfig);
    if (
      hydratedDatabaseIdRef.current === viewSourceDatabase.id &&
      unsavedLocalChanges
    )
      return;
    hydratedDatabaseIdRef.current = viewSourceDatabase.id;
    const nextSavedViewConfig = normalizeClientDatabaseViewConfig(
      linkedViewsKey
        ? (linkedViewConfig ?? viewSourceDatabase.viewConfig)
        : viewSourceDatabase.viewConfig,
    );
    const personalViewConfig = linkedViewsKey
      ? nextSavedViewConfig
      : applyPersonalDatabaseViewOverrides(
          nextSavedViewConfig,
          normalizePersonalDatabaseViewOverrides(personalView.data?.overrides),
        );
    if (
      exactRequestedViewId &&
      !resolveRequestedDatabaseView(personalViewConfig, exactRequestedViewId)
    )
      return;
    const reconciled = reconcileDatabaseViewSelection({
      savedViewConfig: nextSavedViewConfig,
      viewConfig: personalViewConfig,
      requestedViewId,
    });
    if (!reconciled.requestedViewExists && !linkedViewsKey) {
      setSearchParams(
        (current) =>
          databaseSearchParamsWithSelectedView(
            current,
            viewSelectionSearchParam,
            reconciled.selectedViewId,
          ),
        { replace: true },
      );
    }
    const nextKey = databaseViewStateKey(
      viewSourceDatabase.id,
      reconciled.viewConfig,
    );
    setHydratedDatabaseId(viewSourceDatabase.id);
    viewSetupRevisionRef.current = databaseViewSetupRevision(data);
    if (hydratedViewRef.current === nextKey) return;
    hydratedViewRef.current = nextKey;
    setSavedViewConfig(reconciled.savedViewConfig);
    setPersonalQueryDirty(
      databaseViewHasPersonalQueryChanges(
        reconciled.viewConfig,
        reconciled.savedViewConfig,
      ),
    );
    setViewConfig((current) =>
      databaseViewStateKey(viewSourceDatabase.id, current) === nextKey
        ? current
        : reconciled.viewConfig,
    );
  }, [
    viewSourceDatabase?.id,
    viewSourceDatabase?.viewConfig,
    data?.database.id,
    data?.configurationRevision,
    data?.mutationContract,
    personalView.data?.overrides,
    personalView.isLoading,
    requestedViewId,
    exactRequestedViewId,
    renderMode,
    serializedSearchParams,
    setSearchParams,
    viewSelectionSearchParam,
    linkedViewsKey,
    linkedViewConfig,
  ]);

  useEffect(() => {
    return () => {
      if (personalViewSaveTimerRef.current) {
        clearTimeout(personalViewSaveTimerRef.current);
      }
    };
  }, []);

  const linkedDefaultViewId =
    linkedViewConfig?.activeViewId ??
    viewSourceDatabase?.viewConfig.activeViewId;
  const writeLinkedViews = useCallback(
    (nextViewConfig: ContentDatabaseViewConfig) => {
      if (!saveLinkedViews) return;
      setSavedViewConfig(nextViewConfig);
      saveLinkedViews(
        normalizeClientDatabaseViewConfig({
          ...nextViewConfig,
          ...(linkedDefaultViewId ? { activeViewId: linkedDefaultViewId } : {}),
        }),
      );
    },
    [linkedDefaultViewId, saveLinkedViews],
  );
  const linkedViewsUnsaved =
    !!linkedViewsKey &&
    hydratedDatabaseId === databaseId &&
    linkedDatabaseViewsSaveKey(viewConfig) !==
      linkedDatabaseViewsSaveKey(savedViewConfig);
  useEffect(() => {
    if (
      !linkedViewsUnsaved ||
      !effectiveCanEdit ||
      !saveLinkedViews ||
      resizingColumn
    )
      return;
    if (saveViewTimerRef.current) clearTimeout(saveViewTimerRef.current);
    saveViewTimerRef.current = setTimeout(() => {
      saveViewTimerRef.current = null;
      writeLinkedViews(viewConfig);
    }, 0);
    return () => {
      if (saveViewTimerRef.current) {
        clearTimeout(saveViewTimerRef.current);
        saveViewTimerRef.current = null;
      }
    };
  }, [
    effectiveCanEdit,
    linkedViewsUnsaved,
    resizingColumn,
    saveLinkedViews,
    viewConfig,
    writeLinkedViews,
  ]);

  function openLinkedViewsFullScreen() {
    if (linkedViewsUnsaved && effectiveCanEdit && saveLinkedViews) {
      if (saveViewTimerRef.current) clearTimeout(saveViewTimerRef.current);
      saveViewTimerRef.current = null;
      writeLinkedViews(viewConfig);
    }
    linkedViews?.onOpenFullScreen?.();
  }

  useEffect(() => {
    if (!databaseId || linkedViewsKey) return;
    const sharedViewConfig = personalQueryDirty
      ? databaseViewConfigWithSavedQueryState(viewConfig, savedViewConfig)
      : viewConfig;
    const nextKey = databaseViewStateKey(databaseId, sharedViewConfig);
    if (databaseViewStateKey(databaseId, savedViewConfig) === nextKey) return;
    if (!effectiveCanEdit) return;
    if (
      submittedViewRef.current?.databaseId === databaseId &&
      submittedViewRef.current.key === nextKey
    )
      return;
    if (saveViewTimerRef.current) {
      clearTimeout(saveViewTimerRef.current);
    }
    saveViewTimerRef.current = setTimeout(() => {
      void persistSharedDatabaseView(databaseId, sharedViewConfig).catch(
        (err: unknown) => {
          if (viewPersistenceRef.current.databaseId !== databaseId) return;
          toast.error(dbText("failedToSaveView"), {
            description:
              err instanceof Error ? err.message : dbText("somethingWentWrong"),
          });
        },
      );
    }, 350);
    return () => {
      if (saveViewTimerRef.current) {
        clearTimeout(saveViewTimerRef.current);
      }
    };
  }, [
    effectiveCanEdit,
    databaseId,
    linkedViewsKey,
    personalQueryDirty,
    personalView.data?.overrides,
    persistSharedDatabaseView,
    savedViewConfig,
    viewConfig,
  ]);

  const exactViewUnavailable = exactRequestedDatabaseViewUnavailable(
    exactRequestedViewId,
    database.data,
  );
  useRecordContentVisit(
    { documentId: document.id, databaseId, viewId: activeView.id },
    foreground &&
      renderMode === "page" &&
      isActive &&
      database.isSuccess &&
      database.isFetchedAfterMount &&
      !attachPreviewActive &&
      !personalView.isLoading &&
      !personalView.isError &&
      !!data &&
      hydratedDatabaseId === databaseId &&
      !exactViewUnavailable &&
      (!requestedViewId || activeView.id === requestedViewId) &&
      normalizeClientDatabaseViewConfig(data.database.viewConfig).views.some(
        (view) => view.id === activeView.id,
      ),
  );

  const updatePersonalNavigation =
    useUpdateContentPersonalNavigation(databaseId);
  function selectPersonalView(viewId: string) {
    const next = selectDatabaseView(viewConfig, viewId);
    setPersonalQueryDirty(
      databaseViewHasPersonalQueryChanges(next, savedViewConfig),
    );
    setViewConfig(next);
    if (!linkedViewsKey) {
      updatePersonalNavigation.mutate(
        { databaseId, navigation: { activeViewId: viewId } },
        { onError: () => toast.error(dbText("failedToSaveView")) },
      );
    }
    if (foreground && renderMode === "page" && isActive) {
      navigate(
        contentRecentHref({ documentId: document.id, databaseId, viewId }),
      );
    } else {
      setSearchParams(
        (current) =>
          databaseSearchParamsWithSelectedView(
            current,
            viewSelectionSearchParam,
            viewId,
          ),
        { replace: true },
      );
    }
  }

  function resizeColumn(
    key: ColumnKey,
    column: { width: number; min: number },
    event: ReactPointerEvent,
  ) {
    if (!canEdit) return;
    event.preventDefault();
    event.stopPropagation();
    const startX = event.clientX;
    const startWidth = column.width;

    globalThis.document.body.style.userSelect = "none";
    globalThis.document.body.style.cursor = "col-resize";
    setResizingColumn(true);

    const handlePointerMove = (moveEvent: PointerEvent) => {
      const nextWidth = clampDatabaseColumnWidth(
        startWidth + moveEvent.clientX - startX,
        column.min,
      );
      setActiveColumnWidths((current) => ({ ...current, [key]: nextWidth }));
    };

    const handlePointerUp = () => {
      globalThis.document.body.style.userSelect = "";
      globalThis.document.body.style.cursor = "";
      globalThis.document.removeEventListener("pointermove", handlePointerMove);
      globalThis.document.removeEventListener("pointerup", handlePointerUp);
      setResizingColumn(false);
    };

    globalThis.document.addEventListener("pointermove", handlePointerMove);
    globalThis.document.addEventListener("pointerup", handlePointerUp);
  }

  function fitColumn(key: ColumnKey, width: number) {
    if (!canEdit) return;
    setActiveColumnWidths((current) => ({ ...current, [key]: width }));
  }

  if (exactViewUnavailable) {
    return (
      <div className="py-8 text-muted-foreground">
        {t("empty.documentUnavailable")}
      </div>
    );
  }

  if (firstViewPending) {
    // An exact view the page read does not list resolves only from the
    // collection read, so a failed first read would otherwise hold the
    // placeholder forever.
    if (database.itemsFailed && !personalView.isLoading) {
      return (
        <QueryErrorState
          compact
          onRetry={() => void database.retryItems()}
          retrying={database.itemsRetrying}
        />
      );
    }
    return (
      <DatabaseViewSkeleton
        anchored={renderMode === "page"}
        constraints={false}
      />
    );
  }

  return (
    <div className={DATABASE_VIEW_CLASS_NAME}>
      {builderSources.length > 0 ? (
        <BuilderArticleAutosaveRunner
          collectionDocumentId={document.id}
          canEdit={effectiveCanEdit}
        />
      ) : null}
      <div
        {...(renderMode === "page" ? startupAnchor("database-tabs") : {})}
        className={DATABASE_VIEW_TABS_ROW_CLASS_NAME}
      >
        {!canEditWidgetRows ? (
          <DatabaseViewTabs
            assetScopeDocumentId={databaseDocumentId}
            viewConfig={viewConfig}
            canEdit={effectiveCanEdit && (!linkedViewsKey || !!saveLinkedViews)}
            onViewConfigChange={onViewTabsConfigChange}
            onCreateFormView={
              databaseId && !linkedViewsKey
                ? onViewTabsCreateFormView
                : undefined
            }
            onViewIconChange={onViewTabsIconChange}
            onViewSelect={onViewTabsSelect}
            viewLink={viewTabLink}
          />
        ) : null}
        <ContentTableToolbar className="ms-auto sm:shrink-0">
          <ContentTableSearch
            open={searchOpen}
            value={searchQuery}
            label="Search"
            placeholder="Search"
            closeLabel={dbText("closeSearch")}
            onOpenChange={setSearchOpen}
            onValueChange={setSearchQuery}
          />
          {!canEditWidgetRows ? (
            <SortMenu
              properties={orderedProperties}
              sorts={sorts}
              onSortsChange={setActiveSorts}
              hint={
                sorts.length > 0 ? (
                  <DatabaseSortWords
                    sorts={sorts}
                    properties={orderedProperties}
                  />
                ) : (
                  dbText("sort")
                )
              }
            />
          ) : null}
          {!canEditWidgetRows ? (
            <FilterMenu
              fields={filterFields}
              state={filterKit.state}
              onChange={filterKit.setState}
              optionClass={filterOptionClass}
              openLine={filterLineToOpen}
              empty={dbText("filterNone")}
              summary={
                activeFilters.length > 0 && !isDatabaseViewLoading
                  ? dbText(
                      totalItemCount === 1
                        ? "filterRowShown"
                        : "filterRowsShown",
                      { count: totalItemCount },
                    )
                  : undefined
              }
              hint={
                activeFilters.length > 0 ? (
                  <FilterMenuWords
                    fields={filterFields}
                    state={filterKit.state}
                    heading={dbText("filterShowingWhere")}
                  />
                ) : (
                  dbText("filter")
                )
              }
            >
              <ContentTableToolbarButton
                label="Filter"
                title={undefined}
                active={activeFilters.length > 0}
                count={activeFilters.length || undefined}
                aria-label={
                  activeFilters.length > 0
                    ? `${activeFilters.length} active filters`
                    : "Filter"
                }
              >
                <IconFilter className="size-3.5" />
              </ContentTableToolbarButton>
            </FilterMenu>
          ) : null}
          {linkedViews?.onOpenFullScreen && !canEditWidgetRows ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label={dbText("openFullScreen")}
                  className={databaseToolbarIconButtonClass()}
                  onClick={openLinkedViewsFullScreen}
                >
                  <IconArrowsDiagonal className="size-3.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>{dbText("openFullScreen")}</TooltipContent>
            </Tooltip>
          ) : renderMode === "inline" && !linkedViews && !canEditWidgetRows ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  asChild
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label={dbText("openAsFullPage")}
                  className={databaseToolbarIconButtonClass()}
                >
                  <Link
                    to={databaseItemPagePath(
                      databaseDocumentId,
                      databaseId,
                      databaseDocumentId,
                    )}
                  >
                    <IconArrowsDiagonal className="size-3.5" />
                  </Link>
                </Button>
              </TooltipTrigger>
              <TooltipContent>{dbText("openAsFullPage")}</TooltipContent>
            </Tooltip>
          ) : null}
          {!canEditWidgetRows ? (
            <Button
              ref={settingsTriggerRef}
              type="button"
              variant="ghost"
              size="sm"
              aria-label={
                builderReviewChangeSets.length > 0
                  ? builderReviewCountIsComplete
                    ? `Collection settings, ${builderReviewChangeSets.length} Builder update pending`
                    : "Collection settings, Builder updates pending"
                  : "Collection settings"
              }
              title={
                builderReviewChangeSets.length > 0
                  ? builderReviewCountIsComplete
                    ? `${builderReviewChangeSets.length} Builder update pending`
                    : "Builder updates pending"
                  : "Collection settings"
              }
              className={cn(
                databaseToolbarIconButtonClass(
                  settingsOpen ||
                    activeView.wrapCells === true ||
                    hiddenProperties.length > 0 ||
                    Boolean(activeView.groupByPropertyId) ||
                    builderReviewChangeSets.length > 0,
                ),
                "relative",
              )}
              onClick={() => {
                sourceHandoffActiveRef.current = false;
                setSettingsPanel("main");
                setSettingsOpen((open) => !open);
              }}
            >
              <IconAdjustmentsHorizontal className="size-3.5" />
              {builderReviewChangeSets.length > 0 ? (
                builderReviewCountIsComplete ? (
                  <span className="absolute -right-0.5 -top-0.5 flex h-3.5 min-w-3.5 shrink-0 items-center justify-center rounded-full bg-foreground px-1 text-[9px] leading-none text-background">
                    {formatCompactCountBadge(builderReviewChangeSets.length)}
                  </span>
                ) : (
                  <span className="absolute right-0 top-0 size-2 rounded-full bg-foreground" />
                )
              ) : null}
            </Button>
          ) : null}
          {data?.attachPreview ? (
            <span className="rounded border border-border px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
              {data.attachPreview.complete &&
              typeof data.attachPreview.importedItemCount === "number"
                ? `${data.attachPreview.importedItemCount} rows fetched`
                : dbText("attachingReadOnly")}
            </span>
          ) : null}
          {personalQueryDirty && !canEditWidgetRows ? (
            <DatabaseNotSavedMenu
              pending={updateView.isPending}
              onReset={resetPersonalQueryChanges}
              onSaveForEveryone={() => void savePersonalQueryForEveryone()}
            />
          ) : null}
          {effectiveCanEdit && isWorkspaceCatalog ? (
            <WorkspaceSourceMenu
              align="end"
              propertyValues={workspaceCreationPropertyValues}
            >
              <Button
                type="button"
                size="sm"
                className="h-7 rounded-md bg-foreground px-2.5 text-xs font-medium text-background hover:bg-foreground/90"
                disabled={!databaseId}
              >
                New
              </Button>
            </WorkspaceSourceMenu>
          ) : effectiveCanEdit && canCreateItems ? (
            <Button
              type="button"
              size="sm"
              className="h-7 rounded-md bg-foreground px-2.5 text-xs font-medium text-background hover:bg-foreground/90"
              disabled={isCreatingDatabaseItem || !databaseId}
              onClick={() => void createRow()}
            >
              {isCreatingDatabaseItem ? (
                <Spinner className="mr-1.5 size-3.5" />
              ) : null}
              New
            </Button>
          ) : null}
        </ContentTableToolbar>
      </div>

      {builderSources.map((builderSource) => {
        const continuationKey = builderSourceContinuationKey(builderSource);
        return (
          <BuilderSourceStatusLine
            key={builderSource.id}
            source={builderSource}
            documentId={document.id}
            canEdit={effectiveCanEdit}
            pageCount={totalItemCount}
            pending={
              sourcePendingOperations.refreshSourceId === builderSource.id
            }
            onSyncNow={() => runSourceRefresh(builderSource.id)}
            onOpenSource={
              canEditWidgetRows
                ? undefined
                : () =>
                    openSourcePage(
                      builderSource.metadata.federation?.role === "secondary"
                        ? {
                            kind: "secondarySource",
                            sourceId: builderSource.id,
                            sourceName: builderSource.sourceName,
                          }
                        : {
                            kind: "model",
                            sourceId: builderSource.id,
                            sourceName: builderSource.sourceName,
                          },
                    )
            }
            onUnlinked={() => closeBuilderReview(true)}
            clientError={
              !!continuationKey &&
              builderContinuationClientErrorKeys.includes(continuationKey)
            }
            progressHighWater={builderProgressHighWater[builderSource.id]}
            onRetryContent={() =>
              runBuilderHydration(
                builderSource.id,
                {},
                { retryFailed: true, retryTerminal: true },
              )
            }
            retryContentPending={databaseSourceOperationIsPending(
              sourcePendingOperations,
              builderSource.id,
              ["refresh", "hydration", "disconnect"],
            )}
            onRetry={() => {
              if (
                !continuationKey ||
                !builderSourceContinuationIsActive(builderSource)
              ) {
                runSourceRefresh(builderSource.id);
                return;
              }
              setBuilderContinuationClientErrorKeys((current) =>
                current.filter((key) => key !== continuationKey),
              );
              databaseRecordBuilderContinuationAttempt(
                autoContinueBuilderSourceRef.current,
                continuationKey,
              );
              builderContinuationWatchdogRef.current.set(continuationKey, 0);
              builderContinuationFailureRef.current.delete(continuationKey);
              runSourceRefresh(
                builderSource.id,
                () => handleBuilderContinuationError(continuationKey),
                builderSource.metadata.lastReadNextOffset,
                () => handleBuilderContinuationSuccess(continuationKey),
                true,
                true,
              );
            }}
          />
        );
      })}

      <GitHubSourceStatusLine
        source={
          sources.find(
            (candidate) => candidate.sourceType === GITHUB_SOURCE_TYPE,
          ) ?? null
        }
        documentId={document.id}
        canEdit={canEdit}
        pageCount={totalItemCount}
        onOpenSource={
          canEditWidgetRows
            ? undefined
            : () => openSourcePage({ kind: "github" })
        }
      />
      {sources
        .filter((candidate) => candidate.sourceType === "notion-database")
        .map((notionSource) => (
          <NotionSourceStatusLine
            key={notionSource.id}
            source={notionSource}
            documentId={document.id}
            canEdit={effectiveCanEdit}
            pageCount={totalItemCount}
            onOpenSource={
              canEditWidgetRows
                ? undefined
                : () =>
                    openSourcePage({
                      kind: "secondarySource",
                      sourceId: notionSource.id,
                      sourceName: notionSource.sourceName,
                    })
            }
          />
        ))}
      {canEdit &&
      databaseId &&
      data &&
      !data.database.systemRole &&
      !source &&
      sources.length === 0 &&
      totalItemCount === 0 ? (
        // One line for every source, so the list of them stays in Sources.
        <div className="mb-2 text-xs" data-empty-collection-source-hint>
          <button
            type="button"
            className="inline-flex items-center gap-1.5 rounded-sm text-muted-foreground underline-offset-2 hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            onClick={() => {
              changeDatabaseSettingsPanel("source");
              setSettingsOpen(true);
            }}
          >
            <IconPlugConnected className="size-3.5" aria-hidden />
            {dbText("emptyCollectionSourceHint")}
          </button>
        </div>
      ) : null}

      {visibleItems.some((item) => item.ambiguousSourceIds?.length) ? (
        <p role="status" className="mb-2 text-xs text-muted-foreground">
          {dbText("sourceAmbiguousMatch")}
        </p>
      ) : null}

      {/* Board and calendar cards share the table's row menu, so every view
          gets the handler. The read-only ChatGPT widget can't read or write
          Comments. */}
      <FilterInTheWayProvider value={filterInTheWay}>
        <DatabaseViewContexts
          openComments={
            document.mcpDirectoryWidgetReadOnly ? null : previewItemComments
          }
          layerContainer={layerContainer ?? null}
          rowSources={rowSources}
          columnFill={{
            databaseId,
            databaseDocumentId: document.id,
            items: visibleItems,
            moreRows: data?.pagination?.hasMore === true,
            properties: orderedProperties,
            enabled:
              activeView.type === "table" &&
              effectiveCanEdit &&
              !document.mcpDirectoryWidgetReadOnly &&
              !database.itemsFailed,
          }}
        >
          {database.itemsFailed ? (
            <QueryErrorState
              compact
              onRetry={() => void database.retryItems()}
              retrying={database.itemsRetrying}
            />
          ) : activeView.type === "form" && linkedViewsKey ? (
            <DatabaseFormView
              databaseId={databaseId}
              databaseDocumentId={document.id}
              databaseTitle={data?.database.title ?? document.title}
              view={activeView}
              properties={orderedProperties}
              canEdit={effectiveCanEdit}
            />
          ) : activeView.type === "form" ? (
            <FormCanvasView
              databaseId={databaseId}
              databaseDocumentId={document.id}
              databaseTitle={data?.database.title ?? document.title}
              view={activeView}
              properties={orderedProperties}
              canEdit={effectiveCanEdit}
              makingPage={makingFormViewId === activeView.id}
            />
          ) : activeView.type === "board" ? (
            <DatabaseBoardView
              databaseId={databaseId}
              activeView={activeView}
              properties={orderedProperties}
              items={visibleItems}
              groupProperty={boardGroupProperty}
              databaseDocumentId={document.id}
              canEdit={effectiveCanEdit}
              canCreateItems={canCreateItems}
              isLoading={isDatabaseViewLoading}
              isCreating={isCreatingDatabaseItem || setProperty.isPending}
              hasActiveConstraints={!!searchQuery || activeFilters.length > 0}
              isMoving={setProperty.isPending}
              source={source}
              sources={sources}
              addPropertyOpenRequestId={addPropertyOpenRequestId}
              onAddPropertyOpenRequestHandled={(requestId) =>
                setAddPropertyOpenRequestId((current) =>
                  current === requestId ? 0 : current,
                )
              }
              onConnectSource={openSourcesFromAddProperty}
              collapsedGroupIds={activeView.collapsedGroupIds ?? []}
              hideEmptyGroups={activeView.hideEmptyGroups === true}
              onClearResultConstraints={clearSearchAndFilters}
              onGroupByChange={(propertyId) =>
                updateActiveView((view) =>
                  setDatabaseViewGroupByProperty(view, propertyId),
                )
              }
              onHideEmptyGroupsChange={setHideEmptyGroups}
              onGroupsCollapsedChange={setGroupsCollapsed}
              onCreateCard={createBoardCard}
              onMoveCard={moveBoardCard}
              onGroupCollapsedChange={setGroupCollapsed}
              onPreview={previewItemPage}
              onDeletedPreviewItem={handleDeletedPreviewItem}
              onOpenPage={openItemPage}
            />
          ) : activeView.type === "list" ? (
            <DatabaseListView
              properties={tableProperties}
              groupableProperties={orderedProperties}
              layoutProperties={databaseListLayoutProperties(
                orderedProperties,
                activeView,
              )}
              items={visibleItems}
              nesting={rowNesting}
              databaseId={databaseId}
              databaseDocumentId={document.id}
              itemLayout={activeView.itemLayout ?? null}
              editingRows={editingListRowsViewId === activeView.id}
              canEdit={effectiveCanEdit}
              canCreateItems={canCreateItems}
              isLoading={isDatabaseViewLoading}
              isCreating={isCreatingDatabaseItem}
              activeFilters={activeFilters}
              hasSearch={!!searchQuery}
              rowsAreManuallyOrdered={rowsAreManuallyOrdered}
              groupByPropertyId={activeView.groupByPropertyId ?? null}
              collapsedGroupIds={activeView.collapsedGroupIds ?? []}
              hideEmptyGroups={activeView.hideEmptyGroups === true}
              onClearResultConstraints={clearSearchAndFilters}
              onCreateRow={createRow}
              onCreateGroupedRow={createGroupedRow}
              onGroupCollapsedChange={setGroupCollapsed}
              onPreview={previewItemPage}
              onDeletedPreviewItem={handleDeletedPreviewItem}
              onOpenPage={openItemPage}
              onItemLayoutChange={setItemLayout}
              onEditingRowsChange={(editing) =>
                setEditingListRowsViewId(editing ? activeView.id : null)
              }
            />
          ) : activeView.type === "gallery" ? (
            <DatabaseGalleryView
              properties={tableProperties}
              groupableProperties={orderedProperties}
              items={visibleItems}
              databaseDocumentId={document.id}
              canEdit={effectiveCanEdit}
              canCreateItems={canCreateItems}
              isLoading={isDatabaseViewLoading}
              isCreating={isCreatingDatabaseItem}
              activeFilters={activeFilters}
              hasSearch={!!searchQuery}
              rowsAreManuallyOrdered={rowsAreManuallyOrdered}
              groupByPropertyId={activeView.groupByPropertyId ?? null}
              collapsedGroupIds={activeView.collapsedGroupIds ?? []}
              hideEmptyGroups={activeView.hideEmptyGroups === true}
              onClearResultConstraints={clearSearchAndFilters}
              onCreateRow={createRow}
              onCreateGroupedRow={createGroupedRow}
              onGroupCollapsedChange={setGroupCollapsed}
              onPreview={previewItemPage}
              onDeletedPreviewItem={handleDeletedPreviewItem}
              onOpenPage={openItemPage}
            />
          ) : activeView.type === "calendar" ? (
            <DatabaseCalendarView
              databaseId={databaseId}
              activeView={activeView}
              properties={orderedProperties}
              items={visibleItems}
              databaseDocumentId={document.id}
              canEdit={effectiveCanEdit}
              canCreateItems={canCreateItems}
              isLoading={isDatabaseViewLoading}
              isCreating={isCreatingDatabaseItem || setProperty.isPending}
              activeFilters={activeFilters}
              hasSearch={!!searchQuery}
              dateProperty={dateViewProperty}
              month={dateViewMonth}
              source={source}
              sources={sources}
              addPropertyOpenRequestId={addPropertyOpenRequestId}
              onAddPropertyOpenRequestHandled={(requestId) =>
                setAddPropertyOpenRequestId((current) =>
                  current === requestId ? 0 : current,
                )
              }
              onConnectSource={openSourcesFromAddProperty}
              onClearResultConstraints={clearSearchAndFilters}
              onMonthChange={setDateViewMonth}
              onDatePropertyChange={(propertyId) =>
                updateActiveView((view) => ({
                  ...view,
                  datePropertyId: propertyId,
                }))
              }
              onCreateCard={createDatedCard}
              onPreview={previewItemPage}
              onDeletedPreviewItem={handleDeletedPreviewItem}
              onOpenPage={openItemPage}
            />
          ) : activeView.type === "timeline" ? (
            <DatabaseTimelineView
              databaseId={databaseId}
              activeView={activeView}
              properties={orderedProperties}
              items={visibleItems}
              databaseDocumentId={document.id}
              canEdit={effectiveCanEdit}
              canCreateItems={canCreateItems}
              isLoading={isDatabaseViewLoading}
              isCreating={isCreatingDatabaseItem || setProperty.isPending}
              activeFilters={activeFilters}
              hasSearch={!!searchQuery}
              dateProperty={dateViewProperty}
              month={dateViewMonth}
              source={source}
              sources={sources}
              addPropertyOpenRequestId={addPropertyOpenRequestId}
              onAddPropertyOpenRequestHandled={(requestId) =>
                setAddPropertyOpenRequestId((current) =>
                  current === requestId ? 0 : current,
                )
              }
              onConnectSource={openSourcesFromAddProperty}
              onClearResultConstraints={clearSearchAndFilters}
              onMonthChange={setDateViewMonth}
              onDatePropertyChange={(propertyId) =>
                updateActiveView((view) => ({
                  ...view,
                  datePropertyId: propertyId,
                }))
              }
              onEndDatePropertyChange={(propertyId) =>
                updateActiveView((view) => ({
                  ...view,
                  endDatePropertyId: propertyId,
                }))
              }
              onCreateCard={createDatedCard}
              onPreview={previewItemPage}
              onDeletedPreviewItem={handleDeletedPreviewItem}
              onOpenPage={openItemPage}
            />
          ) : (
            <DatabaseTableView
              startupAnchored={renderMode === "page"}
              columnOrderIds={activeView.tableColumnOrderIds ?? NO_COLUMN_ORDER}
              databaseId={databaseId}
              databaseSystemRole={data?.database.systemRole}
              newRowLabel={newDatabaseRowLabel}
              canCreateItems={canCreateItems}
              properties={tableProperties}
              groupableProperties={orderedProperties}
              items={visibleItems}
              nesting={rowNesting}
              allItems={items}
              source={source}
              sources={sources}
              databaseDocumentId={document.id}
              canEdit={effectiveCanEdit}
              canEditRows={canEditWidgetRows}
              canManageDatabase={
                effectiveCanEdit && document.canManage === true
              }
              workspaceCreationPropertyValues={workspaceCreationPropertyValues}
              isLoading={isDatabaseViewLoading}
              isCreating={isCreatingDatabaseItem}
              columnWidths={columnWidths}
              sorts={sorts}
              filters={filters}
              activeFilters={activeFilters}
              selectedItemIds={selectedItemIds}
              hasSearch={!!searchQuery}
              totalCount={totalItemCount}
              constrained={hasResultConstraints}
              rowsAreManuallyOrdered={rowsAreManuallyOrdered}
              wrapCells={activeView.wrapCells === true}
              onGroupByChange={(propertyId) =>
                updateActiveView((view) =>
                  setDatabaseViewGroupByProperty(view, propertyId),
                )
              }
              onEffectiveFrozenColumnsChange={setEffectiveFrozenColumnIds}
              columnWrapOverrides={columnWrapOverrides}
              frozenThroughColumnId={activeView.frozenThroughColumnId}
              onWrapColumn={(id, wrapped) =>
                updateActiveView((view) => ({
                  ...view,
                  columnWrapOverrides: {
                    ...view.columnWrapOverrides,
                    [id]: wrapped,
                  },
                }))
              }
              onFreezeThrough={(id) =>
                updateActiveView((view) => ({
                  ...view,
                  frozenThroughColumnId: id,
                }))
              }
              rowDensity={activeView.rowDensity ?? "default"}
              groupByPropertyId={activeView.groupByPropertyId ?? null}
              collapsedGroupIds={activeView.collapsedGroupIds ?? []}
              groups={viewGroups}
              groupedRows={groupedTableRows}
              previewGroupId={previewGroupId}
              focusedTitleDocumentId={inlineTitleFocusDocumentId}
              previewDocumentId={previewItem?.document.id ?? null}
              addPropertyOpenRequestId={addPropertyOpenRequestId}
              onAddPropertyOpenRequestHandled={(requestId) =>
                setAddPropertyOpenRequestId((current) =>
                  current === requestId ? 0 : current,
                )
              }
              onConnectSource={openSourcesFromAddProperty}
              onClearResultConstraints={clearSearchAndFilters}
              onSortsChange={changeHeaderSorts}
              onFiltersChange={changeHeaderFilters}
              onResizeColumn={resizeColumn}
              onFitColumn={fitColumn}
              onPropertyHiddenChange={setPropertyHiddenInActiveView}
              onPropertyMove={movePropertyInActiveView}
              calculations={activeView.calculations ?? {}}
              onCalculationChange={setColumnCalculation}
              onToggleRowSelection={(itemId) =>
                setSelectedItemIds((current) =>
                  toggleDatabaseRowSelection(current, itemId),
                )
              }
              onSetRowsSelection={(itemIds, selected) =>
                setSelectedItemIds((current) =>
                  setDatabaseRowsSelection(current, itemIds, selected),
                )
              }
              onToggleAllRowsSelection={() =>
                setSelectedItemIds((current) =>
                  toggleAllDatabaseRowSelection(current, selectableItems),
                )
              }
              onClearSelection={() => setSelectedItemIds([])}
              onRemoveSelection={(itemIds) =>
                setSelectedItemIds((current) => {
                  const removedIds = new Set(itemIds);
                  return current.filter((itemId) => !removedIds.has(itemId));
                })
              }
              onCreateRow={createInlineRow}
              onUpdateWidgetRowTitle={updateWidgetRowTitle}
              onCreateGroupedRow={createInlineGroupedRow}
              onTitleFocusHandled={() => setInlineTitleFocusDocumentId(null)}
              onGroupCollapsedChange={setGroupCollapsed}
              onPreview={previewItemPage}
              onDeletedPreviewItem={handleDeletedPreviewItem}
              onDeletedPreviewItems={handleDeletedPreviewItems}
              onOpenPage={openItemPage}
            />
          )}
        </DatabaseViewContexts>
      </FilterInTheWayProvider>

      {hasMoreItems &&
      !isClientQueryExpansionPending &&
      !database.itemsFailed ? (
        <div className="flex items-center justify-center border-t border-border/45 py-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isLoadingMoreItems}
            onClick={() =>
              setManualDatabaseItemLimit((current) =>
                Math.min(
                  current + CONTENT_DATABASE_PAGE_SIZE,
                  totalItemCount,
                  CONTENT_DATABASE_MAX_ITEM_LIMIT,
                ),
              )
            }
          >
            {isLoadingMoreItems
              ? "Loading..."
              : `Load more rows (${items.length} of ${totalItemCount})`}
          </Button>
        </div>
      ) : null}

      <DatabaseItemPreviewSheet
        item={previewItem}
        container={layerContainer}
        rowView={activeView}
        collectionEditable={document.canEdit === true}
        transitionPending={previewTransitionPending}
        onSessionChange={handlePreviewSessionChange}
        previousItem={neighbor(-1)}
        nextItem={neighbor(1)}
        onDeleted={(item) => moveAfterDelete([item])}
        position={previewPosition}
        databaseDocumentId={document.id}
        open={!!previewItem}
        commentIntent={previewCommentIntent}
        focusTitle={previewTitleFocusDocumentId === previewItem?.document.id}
        onOpenChange={(open) => {
          if (!open) {
            runPreviewTransition(() => {
              previewSessionRef.current = null;
              setPreviewCommentIntent(null);
              setPreviewTarget(null);
              setPreviewTitleFocusDocumentId(null);
              setCreatedPreviewItem(null);
            });
          }
        }}
        onPreviewItem={({ item, groupId }) => {
          prioritizeBuilderBodyHydrationForItem(item);
          startDatabaseItemPreviewReads(queryClient, item, document.id);
          setPreviewDocumentId(item.document.id, groupId);
        }}
        onPrepareRow={prepareRowForPreview}
        onTitleFocused={() => setPreviewTitleFocusDocumentId(null)}
        onOpenPage={(item) => {
          runPreviewTransition(() => openItemPageNow(item));
        }}
      />

      <DatabaseSettingsPanelSheet
        container={layerContainer}
        triggerRef={settingsTriggerRef}
        open={settingsOpen}
        panel={settingsPanel}
        databaseId={databaseId}
        documentId={document.id}
        isFilesDatabase={document.database?.systemRole === "files"}
        githubPlace={{
          databaseId,
          documentId: document.id,
          spaceId: document.spaceId ?? undefined,
          parentId: document.parentId,
          systemRole: data?.database.systemRole ?? null,
          pageCount: totalItemCount,
          canEdit,
        }}
        canEdit={canEdit}
        canManage={document.canManage === true}
        activeView={activeView}
        properties={orderedProperties}
        items={items}
        source={source}
        sources={sources}
        hiddenCount={hiddenProperties.length}
        groupIds={viewGroups.map((group) => group.id)}
        subItems={
          subItemsLab &&
          canEdit &&
          (activeView.type === "table" || activeView.type === "list")
            ? {
                checked: viewNestsSubItems && !!subItemsParentProperty,
                disabled: turningOnSubItems || !!databaseGroupProperty,
                onCheckedChange: (nested) => void setSubItemsNested(nested),
              }
            : null
        }
        dependencies={
          dependenciesLab && canEdit
            ? {
                checked:
                  !!dependencyColumns.blockedBy && !!dependencyColumns.blocking,
                disabled: changingDependencies,
                onCheckedChange: (on) => {
                  if (on) void turnOnDependencies();
                  else setConfirmDependenciesOffOpen(true);
                },
              }
            : null
        }
        onClose={closeDatabaseSettings}
        onPanelChange={changeDatabaseSettingsPanel}
        onAttachBuilderSource={(model, relationshipMode) =>
          runSourceHandoffMutation(
            async () => {
              const result = await attachSource.mutateAsync({
                documentId: document.id,
                sourceType: "builder-cms",
                sourceName: model.displayName,
                sourceTable: model.name,
                builderFieldPaths: model.fields.map((field) => field.name),
                relationshipMode,
                mode:
                  relationshipMode === "items"
                    ? "add"
                    : sources.length > 0 || source
                      ? undefined
                      : "replace",
              });
              if ("responseProjection" in result) {
                runBuilderHydration(result.sourceId);
              }
              return result;
            },
            { revealOptimisticPreview: true },
          )
        }
        onFederateSource={(candidate, join) =>
          runSourceHandoffMutation(() =>
            attachSource.mutateAsync({
              documentId: document.id,
              sourceType: candidate.sourceType,
              sourceName: candidate.sourceName,
              sourceTable: candidate.sourceTable,
              relationshipMode: "details",
              join,
            }),
          )
        }
        onChangeSourceRole={(sourceId, relationshipMode, join) =>
          runSourceHandoffMutation(() =>
            changeSourceRole.mutateAsync({
              documentId: document.id,
              sourceId,
              relationshipMode,
              join,
            }),
          )
        }
        onDisconnectSecondary={(sourceId) =>
          disconnectSource.mutate({ documentId: document.id, sourceId })
        }
        onRefreshSource={(sourceId) => {
          const targetSourceId = sourceId ?? source?.id;
          if (targetSourceId) runSourceRefresh(targetSourceId);
        }}
        onHydrateBuilderBodies={(sourceId) =>
          runBuilderHydration(
            sourceId,
            {},
            { retryFailed: true, retryTerminal: true },
          )
        }
        onSourceUnlinked={() => {
          setSettingsPanel("source");
          closeBuilderReview(true);
        }}
        onReviewBuilderUpdate={(sourceId) => {
          openBuilderReview(sourceId);
        }}
        onSetBuilderLiveWrites={(settings) => {
          const request = {
            documentId: document.id,
            sourceId: settings.sourceId,
            expectedSourceTable: settings.expectedSourceTable,
            writeMode: settings.writeMode,
            allowPublicationTransitions:
              settings.writeMode === "publish_updates" &&
              settings.allowPublicationTransitions === true,
          };
          const previous = queryClient.getQueriesData<ContentDatabaseResponse>(
            contentDatabaseQueryFilter(document.id),
          );
          queryClient.setQueriesData<ContentDatabaseResponse>(
            contentDatabaseQueryFilter(document.id),
            (current) => applyOptimisticBuilderWriteMode(current, request),
          );
          setSourceWriteMode.mutate(request, {
            onSuccess: () => {
              toast.success(dbText("builderWriteModeUpdated"));
            },
            onError: (error) => {
              for (const [queryKey, data] of previous) {
                queryClient.setQueryData(queryKey, data);
              }
              toast.error(dbText("builderWriteModeWasNotChanged"), {
                description:
                  error instanceof Error ? error.message : dbText("tryAgain"),
              });
            },
          });
        }}
        sourceActionPending={
          attachSource.isPending ||
          changeSourceRole.isPending ||
          refreshSource.isPending ||
          processBuilderBodies.isPending ||
          disconnectSource.isPending ||
          prepareBuilderReview.isPending ||
          executeBuilderExecution.isPending ||
          cancelPreparedBuilderUpdate.isPending ||
          setSourceWriteMode.isPending
        }
        sourcePendingOperations={sourcePendingOperations}
        preserveSourceNavigationOnClose={preserveSourceNavigationOnClose}
        sourceNavRequest={sourceNavRequest}
        onViewTypeChange={(type) =>
          setViewConfig(updateDatabaseViewType(viewConfig, activeView.id, type))
        }
        onWrapCellsChange={setWrapCells}
        onOpenPagesInChange={setOpenPagesIn}
        onFormQuestionsChange={setFormQuestions}
        editingListRows={editingListRowsViewId === activeView.id}
        onItemLayoutChange={setItemLayout}
        onEditListRows={() => {
          setEditingListRowsViewId(activeView.id);
          closeDatabaseSettings();
        }}
        onPropertyHiddenChange={setPropertyHiddenInActiveView}
        onPropertiesHiddenChange={setPropertiesHiddenInActiveView}
        onGroupByChange={(propertyId) =>
          updateActiveView((view) =>
            setDatabaseViewGroupByProperty(view, propertyId),
          )
        }
        onHideEmptyGroupsChange={setHideEmptyGroups}
        onGroupsCollapsedChange={setGroupsCollapsed}
      />
      <AlertDialog
        open={confirmDependenciesOffOpen}
        onOpenChange={(open) => {
          if (!changingDependencies) setConfirmDependenciesOffOpen(open);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {dbText("turnOffDependenciesQuestion")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {dbText("turnOffDependenciesDescription")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={changingDependencies}>
              {dbText("cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={changingDependencies}
              onClick={(event) => {
                event.preventDefault();
                void turnOffDependencies();
              }}
            >
              {dbText("turnOff")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <BuilderReviewOpeningPanel
        ref={builderReviewOpeningRef}
        dialogOpen={builderReviewOpen}
      />
      <BuilderSourceReviewDialog
        open={builderReviewOpen}
        review={activeBuilderReview}
        source={builderReviewSource}
        canEdit={canEdit}
        pending={
          builderReviewCheckPending ||
          prepareBuilderReview.isPending ||
          executeBuilderExecution.isPending ||
          cancelPreparedBuilderUpdate.isPending
        }
        loading={
          !builderReviewResult &&
          !builderReviewBatches.error &&
          builderReviewBatches.loadingFirstBatch
        }
        loadProgress={
          builderReviewResult ? null : builderReviewBatches.progress
        }
        loadError={
          builderReviewResult
            ? null
            : (builderReviewBatches.error?.message ?? null)
        }
        onRetryLoad={builderReviewBatches.retry}
        unchangedRowCount={
          builderReviewResult ? 0 : builderReviewBatches.unchangedRowCount
        }
        moreRowsBeyondLimit={
          !builderReviewResult && builderReviewBatches.moreRowsBeyondLimit
        }
        executionPending={executeBuilderExecution.isPending}
        error={builderReviewError}
        checkedAt={builderReviewCheckedAt}
        preparedForExecution={preparedBuilderReviewConfirmation !== null}
        autoSelectReviewRows={selectedItemIds.length > 0}
        selectionChangeSetIdMap={builderReviewDialogSelectionMap}
        onClose={closeBuilderReview}
        onValidate={(selection) => void handleBuilderReviewPush(selection)}
        onCancelPrepared={(changeSetId) =>
          void handleCancelPreparedBuilderUpdate(changeSetId)
        }
        onSelectionChange={() => {
          setBuilderReviewResult(null);
          setBuilderReviewCheckedAt(null);
          setBuilderReviewError(null);
          setPreparedBuilderReviewConfirmation(null);
          setBuilderReviewSelectionRemap(null);
        }}
      />

      {!isDatabaseInitialLoading ? (
        activeView.type === "table" ? null : (
          <DatabaseResultCountFooter
            visibleCount={databaseFooterVisibleCount(
              activeView.type,
              visibleItems,
              screenVisibleItems,
            )}
            totalCount={totalItemCount}
            constrained={hasResultConstraints}
          />
        )
      ) : null}
    </div>
  );
}

export function databaseItemPreviewTitle(
  item: Pick<ContentDatabaseItem, "document"> | null | undefined,
) {
  return item?.document.title?.trim() || "Untitled";
}

export function databaseItemPagePath(
  documentId: string,
  databaseId: string,
  databaseDocumentId: string,
  fromViewId?: string,
) {
  const search = new URLSearchParams({ databaseId, databaseDocumentId });
  if (fromViewId) search.set("fromViewId", fromViewId);
  return `/page/${documentId}?${search.toString()}`;
}

/** A row's page, from `databaseItemPagePath`, opened with its Comments on `target`. */
export function databaseItemCommentLink(
  pagePath: string,
  target: DatabaseItemCommentTarget | null,
) {
  if (!target) return pagePath;
  if ("threadId" in target)
    return `${pagePath}&comment=${encodeURIComponent(target.threadId)}`;
  if ("propertyId" in target)
    return `${pagePath}&commentProperty=${encodeURIComponent(target.propertyId)}`;
  return `${pagePath}&commentPage=1`;
}

export function databaseNavigationState({
  document,
  databaseId,
  databaseDocumentId = document.id,
  hostDocumentId = document.id,
  renderMode = "page",
  source = null,
  views = [],
  activeView,
  effectiveFrozenColumnIds,
  searchQuery = "",
  sorts = [],
  activeFilters = [],
  activeFilterCount = 0,
  properties = [],
  dateRange = null,
  visibleItems = [],
  calculationItems = visibleItems,
  visibleProperties = [],
  visibleItemCount,
  totalItemCount,
  selectedItems = [],
  previewItem,
}: {
  document: Pick<Document, "id" | "title">;
  databaseId: string;
  databaseDocumentId?: string;
  hostDocumentId?: string;
  renderMode?: "page" | "inline";
  source?: ContentDatabaseSource | null;
  views?: Array<Pick<ContentDatabaseView, "id" | "name" | "type">>;
  activeView: Pick<
    ContentDatabaseView,
    | "id"
    | "name"
    | "type"
    | "filterMode"
    | "groupByPropertyId"
    | "collapsedGroupIds"
    | "hideEmptyGroups"
    | "datePropertyId"
    | "endDatePropertyId"
    | "calculations"
    | "wrapCells"
    | "columnWrapOverrides"
    | "frozenThroughColumnId"
    | "tableColumnOrderIds"
    | "rowDensity"
    | "openPagesIn"
    | "itemLayout"
  >;
  effectiveFrozenColumnIds?: string[];
  searchQuery?: string;
  sorts?: DatabaseSort[];
  activeFilters?: DatabaseFilter[];
  activeFilterCount?: number;
  properties?: DocumentProperty[];
  dateRange?: DatabaseDateViewRange | null;
  visibleItems?: ContentDatabaseItem[];
  calculationItems?: ContentDatabaseItem[];
  visibleProperties?: DocumentProperty[];
  visibleItemCount?: number;
  totalItemCount?: number;
  selectedItems?: ContentDatabaseItem[];
  previewItem: ContentDatabaseItem | null;
}) {
  const trimmedSearchQuery = searchQuery.trim();
  const calculations = activeView.calculations ?? {};
  const calculationResults = databaseCalculationSummaries(
    calculations,
    calculationItems,
    visibleProperties,
  );
  const groupProperty = activeView.groupByPropertyId
    ? visibleProperties.find(
        (property) => property.definition.id === activeView.groupByPropertyId,
      )
    : null;
  const dateProperty =
    activeView.type === "calendar" || activeView.type === "timeline"
      ? databaseCalendarDateProperty(activeView, properties)
      : activeView.datePropertyId
        ? properties.find(
            (property) => property.definition.id === activeView.datePropertyId,
          )
        : null;
  const endDateProperty = activeView.endDatePropertyId
    ? properties.find(
        (property) => property.definition.id === activeView.endDatePropertyId,
      )
    : null;
  const outboundSourceChangeCount =
    source?.changeSets.filter((changeSet) => changeSet.direction === "outbound")
      .length ?? 0;

  return {
    view: "editor",
    documentId: document.id,
    title: document.title,
    databaseId,
    databaseDocumentId,
    databaseHostDocumentId: hostDocumentId,
    databaseRenderMode: renderMode,
    databaseNavigationInstanceId: `${hostDocumentId}:${databaseId}`,
    databaseSourceType: source?.sourceType,
    databaseSourceName: source?.sourceName,
    databaseSourceTable: source?.sourceTable,
    databaseSourceSyncState: source?.syncState,
    databaseSourceFreshness: source?.freshness,
    databaseSourcePendingChangeCount: source?.changeSets.length,
    databaseSourceLocalChangeCount: source
      ? outboundSourceChangeCount
      : undefined,
    databaseViews: databaseViewSummaries(
      views.length > 0 ? views : [activeView],
    ),
    databaseViewId: activeView.id,
    databaseViewName: activeView.name,
    databaseViewType: activeView.type,
    databaseSearchQuery: trimmedSearchQuery || undefined,
    databaseSortCount: sorts.length,
    databaseSorts: sorts.length > 0 ? sorts : undefined,
    databaseFilterMode:
      activeView.filterMode === "or" && activeFilterCount > 1
        ? activeView.filterMode
        : undefined,
    databaseActiveFilterCount: activeFilterCount,
    databaseActiveFilters: activeFilters.length > 0 ? activeFilters : undefined,
    databaseGroupByPropertyId: activeView.groupByPropertyId ?? undefined,
    databaseGroupByPropertyName: groupProperty?.definition.name,
    databaseCollapsedGroupIds:
      activeView.collapsedGroupIds && activeView.collapsedGroupIds.length > 0
        ? activeView.collapsedGroupIds
        : undefined,
    databaseHideEmptyGroups: activeView.hideEmptyGroups === true || undefined,
    databaseDatePropertyId: dateProperty?.definition.id,
    databaseDatePropertyName: dateProperty?.definition.name,
    databaseEndDatePropertyId: activeView.endDatePropertyId ?? undefined,
    databaseEndDatePropertyName: endDateProperty?.definition.name,
    databaseDateRangeStart: dateRange?.start,
    databaseDateRangeEnd: dateRange?.end,
    databaseDateRangeLabel: dateRange?.label,
    databaseCalculations:
      Object.keys(calculations).length > 0 ? calculations : undefined,
    databaseCalculationResults:
      calculationResults.length > 0 ? calculationResults : undefined,
    databaseTableColumnOrderIds:
      activeView.type === "table"
        ? databaseTableColumnIds(
            visibleProperties.map((property) => property.definition.id),
            activeView.tableColumnOrderIds,
          )
        : undefined,
    databaseWrapCells: activeView.wrapCells === true || undefined,
    databaseColumnWrapOverrides: activeView.columnWrapOverrides,
    databaseFrozenThroughColumnId: activeView.frozenThroughColumnId,
    databaseEffectiveFrozenColumnIds: effectiveFrozenColumnIds,
    databaseRowDensity:
      activeView.rowDensity && activeView.rowDensity !== "default"
        ? activeView.rowDensity
        : undefined,
    databaseOpenPagesIn:
      activeView.openPagesIn === "full_page"
        ? activeView.openPagesIn
        : undefined,
    databaseItemLayout:
      activeView.type === "list" ? (activeView.itemLayout ?? null) : undefined,
    databaseVisibleItemCount: visibleItemCount,
    databaseTotalItemCount: totalItemCount,
    databaseVisibleItems: databaseVisibleItemSummaries(
      visibleItems,
      visibleProperties,
    ),
    databaseVisibleItemLimit: DATABASE_NAVIGATION_VISIBLE_ITEM_LIMIT,
    databaseSelectedItemCount: selectedItems.length,
    databaseSelectedItems:
      selectedItems.length > 0
        ? databaseVisibleItemSummaries(
            selectedItems,
            visibleProperties,
            DATABASE_NAVIGATION_VISIBLE_ITEM_LIMIT,
          )
        : undefined,
    databasePreviewItemId: previewItem?.id,
    databasePreviewDocumentId: previewItem?.document.id,
    databasePreviewTitle: previewItem
      ? databaseItemPreviewTitle(previewItem)
      : undefined,
  };
}

export function databaseViewSummaries(
  views: Array<Pick<ContentDatabaseView, "id" | "name" | "type">>,
) {
  return views.map((view) => ({
    id: view.id,
    name: view.name,
    type: view.type,
  }));
}

export { DATABASE_NAVIGATION_VISIBLE_ITEM_LIMIT, databaseVisibleItemSummaries };

export function databaseCalculationSummaries(
  calculations: Record<string, DatabaseColumnCalculation> | undefined,
  items: ContentDatabaseItem[],
  visibleProperties: DocumentProperty[],
) {
  if (!calculations) return [];
  return Object.entries(calculations).flatMap(([propertyId, calculation]) => {
    const property = visibleProperties.find(
      (candidate) => candidate.definition.id === propertyId,
    );
    if (!property) return [];
    return [
      {
        propertyId,
        name: property.definition.name,
        type: property.definition.type,
        calculation,
        result: databaseColumnCalculationResult(calculation, items, property),
      },
    ];
  });
}

export function databaseSelectedItems(
  visibleItems: ContentDatabaseItem[],
  selectedItemIds: string[],
) {
  const selectedIds = new Set(selectedItemIds);
  return visibleItems.filter((item) => selectedIds.has(item.id));
}

export function databaseSelectionCapabilities(args: {
  canEdit: boolean;
  canManageDatabase: boolean;
  databaseSystemRole: string | null | undefined;
  selectedItemIds: string[];
  selectedItems: ContentDatabaseItem[];
  sources: ContentDatabaseSource[];
  removesFavoriteMembership: boolean;
  isWorkspaceCatalog: boolean;
}) {
  const selectionComplete =
    args.selectedItems.length === args.selectedItemIds.length;
  const canEditSelected = args.canEdit && selectionComplete;
  return {
    selectionComplete,
    canEditSelected,
    canDuplicateSelected:
      canEditSelected &&
      args.selectedItems.every((item) =>
        databaseItemCanDuplicate(item, args.isWorkspaceCatalog),
      ),
    canRemoveSelected: args.removesFavoriteMembership
      ? canEditSelected
      : selectionComplete &&
        args.canManageDatabase &&
        args.databaseSystemRole === null &&
        !args.isWorkspaceCatalog &&
        args.selectedItems.every(
          (item) =>
            databaseItemHasViewerAccess(item) &&
            !databaseItemIsSourceBacked(item, args.sources),
        ),
  };
}

export function databaseBulkEditableProperties(
  properties: DocumentProperty[],
  {
    subItemsParent = false,
    blockedBy = false,
  }: { subItemsParent?: boolean; blockedBy?: boolean } = {},
) {
  return properties.filter(
    (property) =>
      property.editable &&
      !isComputedPropertyType(property.definition.type) &&
      // Row mutations do not accept relation values yet.
      (property.definition.type !== "relation" ||
        (subItemsParent && isSubItemsParentProperty(property.definition)) ||
        (blockedBy && isBlockedByProperty(property.definition))),
  );
}

export function databaseBuilderBulkUpdateSource(
  sources: ContentDatabaseSource[],
  primarySource: ContentDatabaseSource | null,
  selectedItems: ContentDatabaseItem[],
) {
  if (selectedItems.length === 0) return null;
  const candidates =
    sources.length > 0 ? sources : primarySource ? [primarySource] : [];
  return (
    candidates.find(
      (candidate) =>
        candidate.sourceType === "builder-cms" &&
        selectedItems.every((item) =>
          candidate.rows.some((row) => row.documentId === item.document.id),
        ),
    ) ?? null
  );
}

export function databaseAttachedBuilderSources(
  sources: ContentDatabaseSource[],
  primarySource: ContentDatabaseSource | null,
) {
  return databaseAttachedSources(sources, primarySource).filter(
    (source) => source.sourceType === "builder-cms",
  );
}

export function databaseAttachedBuilderModelNames(
  sources: ContentDatabaseSource[],
  primarySource: ContentDatabaseSource | null,
) {
  return Array.from(
    new Set(
      databaseAttachedBuilderSources(sources, primarySource).map(
        (source) => source.sourceTable,
      ),
    ),
  );
}

export function databaseAttachedBuilderSource(
  sources: ContentDatabaseSource[],
  primarySource: ContentDatabaseSource | null,
  selection: { sourceId?: string | null; modelName?: string | null },
) {
  const builderSources = databaseAttachedBuilderSources(sources, primarySource);
  if (selection.sourceId) {
    return (
      builderSources.find((source) => source.id === selection.sourceId) ?? null
    );
  }
  if (selection.modelName) {
    return (
      builderSources.find(
        (source) => source.sourceTable === selection.modelName,
      ) ?? null
    );
  }
  return null;
}

export function databaseBuilderReviewSource(
  sources: ContentDatabaseSource[],
  primarySource: ContentDatabaseSource | null,
  sourceId: string | null,
) {
  return sourceId
    ? databaseAttachedBuilderSource(sources, primarySource, { sourceId })
    : null;
}

export type BuilderReviewSession = {
  sourceId: string;
  generation: number;
};

export type PreparedBuilderReviewConfirmation = BuilderReviewSession & {
  selectionFingerprint: string;
};

export type PreparedBuilderChangeSetMapping = {
  requestedChangeSetId: string;
  preparedChangeSetId: string;
};

export function builderReviewSelectionFingerprint(selection: {
  changeSetIds: string[];
  transitions: BuilderReviewPublicationTransitions;
}) {
  return JSON.stringify({
    changeSetIds: [...selection.changeSetIds].sort(),
    transitions: Object.entries(selection.transitions)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([changeSetId, transition]) => [changeSetId, transition]),
  });
}

export function preparedBuilderReviewMatches(
  confirmation: PreparedBuilderReviewConfirmation | null,
  session: BuilderReviewSession,
  selectionFingerprint: string,
) {
  return (
    confirmation?.sourceId === session.sourceId &&
    confirmation.generation === session.generation &&
    confirmation.selectionFingerprint === selectionFingerprint
  );
}

export function databaseBuilderReviewSessionIsCurrent(
  current: BuilderReviewSession | null,
  captured: BuilderReviewSession,
) {
  return (
    current?.sourceId === captured.sourceId &&
    current.generation === captured.generation
  );
}

export function databaseBuilderExecutionRequiresReconciliation(
  message: string,
) {
  return /reconciliation required|requires reconciliation|remote outcome is unknown|write timed out/i.test(
    message,
  );
}

export function databaseBuilderReviewAfterExecutionError(
  review: ContentDatabaseSourceReviewPayload | null,
  message: string,
) {
  if (!review) return null;
  if (databaseBuilderExecutionRequiresReconciliation(message)) {
    return {
      ...review,
      result: {
        status: "reconciliation_required" as const,
        message,
      },
    };
  }
  if (/execution is already running/i.test(message)) {
    return {
      ...review,
      result: {
        status: "running" as const,
        message: dbText("builderPushAlreadyRunning"),
      },
    };
  }
  return null;
}

export type DatabaseBuilderRowExecution = {
  changeSetId: string;
  source: ContentDatabaseSource | null;
};

/**
 * The review after a push that ended on an error: a thrown error, or a
 * response that came back without its change set. Pushed rows show the
 * result their own response carried; a row whose response lacked its change
 * set keeps its prepared state. The review's result is the error, never a
 * success. Null when no pushed row confirmed and the error leaves no state
 * to show.
 */
export function databaseBuilderReviewAfterPartialExecution(
  review: ContentDatabaseSourceReviewPayload,
  executions: DatabaseBuilderRowExecution[],
  message: string,
) {
  const confirmed = executions.filter(({ changeSetId, source }) =>
    source?.changeSets.some((changeSet) => changeSet.id === changeSetId),
  );
  const pushed =
    confirmed.length > 0
      ? databaseBuilderReviewAfterExecution(review, confirmed)
      : null;
  return (
    databaseBuilderReviewAfterExecutionError(pushed ?? review, message) ??
    (pushed
      ? { ...pushed, result: { status: "failed" as const, message } }
      : null)
  );
}

/**
 * The review after a push, built from the Builder source each execution
 * returned. Each execution answers for its own row; null when an executed
 * row's change set did not come back. Rows the push skipped keep their
 * prepared state.
 */
export function databaseBuilderReviewAfterExecution(
  review: ContentDatabaseSourceReviewPayload,
  executions: DatabaseBuilderRowExecution[],
) {
  const sources = executions.flatMap(({ source }) => (source ? [source] : []));
  const latestSource = sources.length > 0 ? sources[sources.length - 1] : null;
  if (!latestSource) return null;
  const changeSetsById = new Map(
    sources.flatMap((source) =>
      source.changeSets.map((changeSet) => [changeSet.id, changeSet] as const),
    ),
  );
  const changeSets = executions.flatMap(({ changeSetId }) => {
    const changeSet = changeSetsById.get(changeSetId);
    return changeSet ? [changeSet] : [];
  });
  if (changeSets.length !== executions.length) return null;
  const rowsById = new Map(
    sources.flatMap((source) =>
      source.rows.map((row) => [row.id, row] as const),
    ),
  );
  const pushed = buildClientBuilderReviewPayload(
    { ...latestSource, rows: [...rowsById.values()] },
    changeSets,
  );
  const pushedRows = new Map(
    pushed.rows.map((row) => [row.changeSetId, row] as const),
  );
  return {
    ...pushed,
    summary: review.summary,
    riskLevel: review.riskLevel,
    riskReasons: review.riskReasons,
    rows: review.rows.map((row) => pushedRows.get(row.changeSetId) ?? row),
  };
}

export function databaseBuilderReviewBelongsToSource(
  review: ContentDatabaseSourceReviewPayload,
  source: ContentDatabaseSource,
  authoritativeChangeSetIds?: string[],
) {
  const sourceChangeSetIds = new Set(
    authoritativeChangeSetIds ??
      source.changeSets.map((changeSet) => changeSet.id),
  );
  return review.rows.every((row) => sourceChangeSetIds.has(row.changeSetId));
}

export function databaseBuilderReviewSelectionIsValid(
  review: ContentDatabaseSourceReviewPayload,
  source: ContentDatabaseSource,
  changeSetIds: string[],
  requireExactReviewRows = false,
  authoritativeChangeSetIds?: string[],
) {
  if (changeSetIds.length === 0) return false;
  const selectedIds = new Set(changeSetIds);
  if (selectedIds.size !== changeSetIds.length) return false;
  if (
    !databaseBuilderReviewBelongsToSource(
      review,
      source,
      authoritativeChangeSetIds,
    )
  ) {
    return false;
  }
  const reviewIds = new Set(review.rows.map((row) => row.changeSetId));
  if (reviewIds.size !== review.rows.length) return false;
  if (!changeSetIds.every((changeSetId) => reviewIds.has(changeSetId))) {
    return false;
  }
  return !requireExactReviewRows || reviewIds.size === selectedIds.size;
}

export function databaseBuilderReviewExactSelectionIsValid(
  review: ContentDatabaseSourceReviewPayload,
  changeSetIds: string[],
) {
  if (changeSetIds.length === 0) return false;
  const selectedIds = new Set(changeSetIds);
  const reviewIds = new Set(review.rows.map((row) => row.changeSetId));
  return (
    selectedIds.size === changeSetIds.length &&
    reviewIds.size === review.rows.length &&
    reviewIds.size === selectedIds.size &&
    changeSetIds.every((changeSetId) => reviewIds.has(changeSetId))
  );
}

export function databaseBuilderPreparedReviewSelection(
  review: ContentDatabaseSourceReviewPayload,
  source: ContentDatabaseSource,
  requestedChangeSetIds: string[],
  mappings: PreparedBuilderChangeSetMapping[],
) {
  if (review.sourceTable !== source.sourceTable) return null;
  if (mappings.length !== requestedChangeSetIds.length) return null;
  const requestedIds = new Set(requestedChangeSetIds);
  const mappedRequestedIds = new Set(
    mappings.map((mapping) => mapping.requestedChangeSetId),
  );
  const preparedChangeSetIds = mappings.map(
    (mapping) => mapping.preparedChangeSetId,
  );
  if (
    requestedIds.size !== requestedChangeSetIds.length ||
    mappedRequestedIds.size !== mappings.length ||
    !requestedChangeSetIds.every((id) => mappedRequestedIds.has(id)) ||
    !databaseBuilderReviewExactSelectionIsValid(review, preparedChangeSetIds)
  ) {
    return null;
  }
  return {
    preparedChangeSetIds,
    changeSetIdMap: Object.fromEntries(
      mappings.map((mapping) => [
        mapping.requestedChangeSetId,
        mapping.preparedChangeSetId,
      ]),
    ),
  };
}

/**
 * The change set ids a review must come from. A collection page carries only
 * its own rows' change sets, so a review of a row past the first page can't be
 * checked against the page: before prepare it's checked against the complete
 * preview, and after prepare against the ids prepare returned.
 */
export function databaseBuilderReviewAuthoritativeChangeSetIds(args: {
  prepared: ContentDatabaseSourceReviewPayload | null;
  preparedChangeSetIdMap: Record<string, string> | null;
  completeChangeSetIds: string[] | undefined;
}) {
  if (!args.prepared) return args.completeChangeSetIds;
  return args.preparedChangeSetIdMap
    ? Object.values(args.preparedChangeSetIdMap)
    : undefined;
}

export function databaseBuilderReviewSelectedChangeSetIds(
  review: ContentDatabaseSourceReviewPayload,
  source: ContentDatabaseSource,
  changeSetIds: string[],
  authoritativeChangeSetIds?: string[],
) {
  return databaseBuilderReviewSelectionIsValid(
    review,
    source,
    changeSetIds,
    false,
    authoritativeChangeSetIds,
  )
    ? [...changeSetIds]
    : null;
}

export type BuilderSourceProgressHighWater = {
  fetchedCount: number;
  hydratedCount: number;
  rowsComplete: boolean;
  generation: number;
  observedFetchedCount: number;
  observedHydratedCount: number;
  hydrationTotal: number;
  lastRefreshedAt: string | null;
  sourceFetchState: "idle" | "fetching" | "error" | null;
};

export function databaseBuilderProgressHighWater(
  sources: ContentDatabaseSource[],
  current: Record<string, BuilderSourceProgressHighWater>,
) {
  const next: Record<string, BuilderSourceProgressHighWater> = {};
  for (const source of sources) {
    const rawFetchedCount =
      typeof source.metadata.lastReadFetchedEntryCount === "number"
        ? source.metadata.lastReadFetchedEntryCount
        : typeof source.metadata.lastReadEntryCount === "number"
          ? source.metadata.lastReadEntryCount
          : 0;
    const fetchedCount =
      source.metadata.lastReadHasMore === false
        ? Math.max(rawFetchedCount, source.bodyHydration?.total ?? 0)
        : rawFetchedCount;
    const previous = current[source.id];
    const observedHydratedCount = source.bodyHydration?.hydrated ?? 0;
    const hydrationTotal = source.bodyHydration?.total ?? 0;
    const sourceFetchState = source.metadata.sourceFetchState ?? null;
    const lifecycleTimestampChanged =
      !!previous &&
      previous.lastRefreshedAt !== (source.lastRefreshedAt ?? null);
    const fetchRestarted =
      !!previous &&
      previous.rowsComplete &&
      source.metadata.lastReadHasMore !== false &&
      (sourceFetchState === "fetching" || lifecycleTimestampChanged);
    const countsRewound =
      !!previous && rawFetchedCount < previous.observedFetchedCount;
    const hydrationQueueRestarted =
      !!previous &&
      (observedHydratedCount < previous.observedHydratedCount ||
        hydrationTotal < previous.hydrationTotal) &&
      (source.bodyHydration?.pending ?? 0) > 0;
    const resetLifecycle =
      fetchRestarted || countsRewound || hydrationQueueRestarted;
    const baseline = resetLifecycle ? undefined : previous;
    next[source.id] = {
      fetchedCount: Math.max(baseline?.fetchedCount ?? 0, fetchedCount),
      hydratedCount: Math.max(
        baseline?.hydratedCount ?? 0,
        observedHydratedCount,
      ),
      rowsComplete:
        baseline?.rowsComplete === true ||
        source.metadata.lastReadHasMore === false,
      generation: (previous?.generation ?? 0) + (resetLifecycle ? 1 : 0),
      observedFetchedCount: rawFetchedCount,
      observedHydratedCount,
      hydrationTotal,
      lastRefreshedAt: source.lastRefreshedAt ?? null,
      sourceFetchState,
    };
  }
  const currentIds = Object.keys(current);
  const nextIds = Object.keys(next);
  return currentIds.length === nextIds.length &&
    nextIds.every(
      (sourceId) =>
        current[sourceId]?.fetchedCount === next[sourceId]?.fetchedCount &&
        current[sourceId]?.hydratedCount === next[sourceId]?.hydratedCount &&
        current[sourceId]?.rowsComplete === next[sourceId]?.rowsComplete &&
        current[sourceId]?.generation === next[sourceId]?.generation &&
        current[sourceId]?.observedFetchedCount ===
          next[sourceId]?.observedFetchedCount &&
        current[sourceId]?.observedHydratedCount ===
          next[sourceId]?.observedHydratedCount &&
        current[sourceId]?.hydrationTotal === next[sourceId]?.hydrationTotal &&
        current[sourceId]?.lastRefreshedAt ===
          next[sourceId]?.lastRefreshedAt &&
        current[sourceId]?.sourceFetchState ===
          next[sourceId]?.sourceFetchState,
    )
    ? current
    : next;
}

type BuilderSourcePumpSelection = {
  attemptedKeys: ReadonlySet<string>;
  errorKeys: ReadonlySet<string>;
};

export function databaseRecordBuilderContinuationAttempt(
  attemptedKeys: Set<string>,
  continuationKey: string,
) {
  attemptedKeys.add(continuationKey);
}

export function databaseNextBuilderContinuationSource(
  sources: ContentDatabaseSource[],
  selection: BuilderSourcePumpSelection,
) {
  return (
    sources.find((source) => {
      const key = builderSourceContinuationKey(source);
      return (
        source.sourceType === "builder-cms" &&
        !sourceAddsDetails(source) &&
        builderSourceRowFetchStatus(source) === "fetching" &&
        source.metadata.lastReadHasMore === true &&
        !!key &&
        !selection.attemptedKeys.has(key) &&
        !selection.errorKeys.has(key)
      );
    }) ?? null
  );
}

export function databaseNextBuilderContinuationWatchdogSource(
  sources: ContentDatabaseSource[],
  selection: BuilderSourcePumpSelection & {
    refiresByKey: ReadonlyMap<string, number>;
  },
) {
  return (
    sources
      .filter((source) => {
        const key = builderSourceContinuationKey(source);
        return (
          source.sourceType === "builder-cms" &&
          !sourceAddsDetails(source) &&
          builderSourceRowFetchStatus(source) === "fetching" &&
          source.metadata.lastReadHasMore === true &&
          !!key &&
          selection.attemptedKeys.has(key) &&
          !selection.errorKeys.has(key)
        );
      })
      .sort((left, right) => {
        const leftKey = builderSourceContinuationKey(left) ?? "";
        const rightKey = builderSourceContinuationKey(right) ?? "";
        return (
          (selection.refiresByKey.get(leftKey) ?? 0) -
          (selection.refiresByKey.get(rightKey) ?? 0)
        );
      })[0] ?? null
  );
}

export function databaseNextBuilderHydrationSource(
  sources: ContentDatabaseSource[],
  selection: BuilderSourcePumpSelection,
) {
  return (
    sources.find((source) => {
      const key = builderBodyHydrationPumpKey(source);
      return (
        !!key &&
        !selection.attemptedKeys.has(key) &&
        !selection.errorKeys.has(key) &&
        shouldPumpBuilderBodyHydration(source, false, null)
      );
    }) ?? null
  );
}

export type DatabaseSourcePendingOperation =
  | "changeRole"
  | "refresh"
  | "hydration"
  | "disconnect"
  | "review"
  | "execute"
  | "writeMode";

export type DatabaseSourcePendingOperations = {
  attach: boolean;
  changeRole: boolean;
  refresh: boolean;
  hydration: boolean;
  disconnect: boolean;
  review: boolean;
  execute: boolean;
  writeMode: boolean;
  changeRoleSourceId: string | null;
  refreshSourceId: string | null;
  hydrationSourceId: string | null;
  disconnectSourceId: string | null;
  reviewSourceId: string | null;
  executeSourceId: string | null;
  writeModeSourceId: string | null;
};

export function acquireDatabaseSourceOperation(
  lock: { current: string | null },
  sourceId: string,
) {
  if (lock.current !== null) return false;
  lock.current = sourceId;
  return true;
}

export function releaseDatabaseSourceOperation(
  lock: { current: string | null },
  sourceId: string,
) {
  if (lock.current === sourceId) lock.current = null;
}

export function pendingMutationSourceId(
  isPending: boolean,
  variables: { sourceId?: string } | undefined,
) {
  return isPending ? (variables?.sourceId ?? null) : null;
}

export function databaseSourceOperationIsPending(
  pending: DatabaseSourcePendingOperations,
  sourceId: string,
  operations: DatabaseSourcePendingOperation[],
) {
  const sourceIds: Record<DatabaseSourcePendingOperation, string | null> = {
    changeRole: pending.changeRoleSourceId,
    refresh: pending.refreshSourceId,
    hydration: pending.hydrationSourceId,
    disconnect: pending.disconnectSourceId,
    review: pending.reviewSourceId,
    execute: pending.executeSourceId,
    writeMode: pending.writeModeSourceId,
  };
  return operations.some((operation) => sourceIds[operation] === sourceId);
}

export function databaseBuilderWriteModeOperationPending(
  pending: DatabaseSourcePendingOperations,
  sourceId: string,
) {
  return (
    pending.writeMode ||
    databaseSourceOperationIsPending(pending, sourceId, [
      "changeRole",
      "refresh",
      "disconnect",
      "review",
      "execute",
      "writeMode",
    ])
  );
}

function addUniqueKey(current: string[], key: string) {
  return current.includes(key) ? current : [...current, key];
}

export function databaseBulkScalarInputState(
  type: DocumentPropertyType,
  input: string,
): { isValid: boolean; value: DocumentPropertyValue } {
  const trimmed = input.trim();
  if (!trimmed) return { isValid: true, value: null };
  if (type === "number") {
    const numberValue = Number(trimmed);
    return Number.isFinite(numberValue)
      ? { isValid: true, value: numberValue }
      : { isValid: false, value: null };
  }
  if (type === "date") {
    return {
      isValid: /^\d{4}-\d{2}-\d{2}$/.test(trimmed),
      value: { start: trimmed, includeTime: false },
    };
  }
  return { isValid: true, value: trimmed };
}

type DuplicatedDatabaseItemResponse = Pick<
  ContentDatabaseResponse | ContentDatabaseResponsePayload,
  "items" | "properties" | "duplicatedItemId" | "duplicatedItems"
>;

export function databaseDuplicatedItemFromResponse(
  response: DuplicatedDatabaseItemResponse,
): ContentDatabaseItem | null {
  const duplicate =
    response.duplicatedItems?.find(
      (item) => item.id === response.duplicatedItemId,
    ) ?? response.items.find((item) => item.id === response.duplicatedItemId);
  if (!duplicate) return null;
  return hydrateContentDatabaseItems([duplicate], response.properties)[0];
}

export function toggleDatabaseRowSelection(
  selectedItemIds: string[],
  itemId: string,
) {
  return selectedItemIds.includes(itemId)
    ? selectedItemIds.filter((id) => id !== itemId)
    : [...selectedItemIds, itemId];
}

export type DatabaseDisplayedRow = { itemId: string; groupId: string | null };

export function databaseRowSelectionRange(
  displayedRows: DatabaseDisplayedRow[],
  anchor: DatabaseDisplayedRow,
  target: DatabaseDisplayedRow,
) {
  const indexOf = (row: DatabaseDisplayedRow) =>
    displayedRows.findIndex(
      (entry) => entry.itemId === row.itemId && entry.groupId === row.groupId,
    );
  const start = indexOf(anchor);
  const end = indexOf(target);
  if (start < 0 || end < 0) return [target.itemId];
  return displayedRows
    .slice(Math.min(start, end), Math.max(start, end) + 1)
    .map((row) => row.itemId);
}

export function databaseRowBatches<T>(rows: T[]) {
  const batches: T[][] = [];
  for (let start = 0; start < rows.length; start += DATABASE_ROW_BATCH_LIMIT) {
    batches.push(rows.slice(start, start + DATABASE_ROW_BATCH_LIMIT));
  }
  return batches;
}

export function setDatabaseRowsSelection(
  selectedItemIds: string[],
  itemIds: string[],
  selected: boolean,
) {
  if (!selected) {
    const removedIds = new Set(itemIds);
    return selectedItemIds.filter((id) => !removedIds.has(id));
  }
  return [...new Set([...selectedItemIds, ...itemIds])];
}

export function pruneDatabaseRowSelection(
  selectedItemIds: string[],
  visibleItems: ContentDatabaseItem[],
) {
  const visibleIds = new Set(visibleItems.map((item) => item.id));
  const nextSelectedItemIds = selectedItemIds.filter((id) =>
    visibleIds.has(id),
  );
  return nextSelectedItemIds.length === selectedItemIds.length
    ? selectedItemIds
    : nextSelectedItemIds;
}

export function toggleAllDatabaseRowSelection(
  selectedItemIds: string[],
  visibleItems: ContentDatabaseItem[],
) {
  if (visibleItems.length === 0) return [];
  const visibleIds = visibleItems.map((item) => item.id);
  const selectedIds = new Set(selectedItemIds);
  const allVisibleSelected = visibleIds.every((id) => selectedIds.has(id));
  return allVisibleSelected ? [] : visibleIds;
}

export {
  type DatabasePreviewNeighborDirection,
  databaseItemPreviewFallbackAfterBulkDelete,
  databaseItemPreviewFallbackAfterDelete,
  databaseItemPreviewNeighbor,
  databaseItemPreviewPosition,
} from "./navigation-state";

function DatabaseItemPreviewSheet({
  item,
  container,
  rowView,
  collectionEditable,
  previousItem,
  nextItem,
  onDeleted,
  position,
  databaseDocumentId,
  open,
  focusTitle,
  onOpenChange,
  onPreviewItem,
  onPrepareRow,
  onTitleFocused,
  onOpenPage,
  transitionPending,
  onSessionChange,
  commentIntent,
}: {
  item: ContentDatabaseItem | null;
  container?: HTMLElement | null;
  rowView: DatabaseRowView;
  collectionEditable: boolean;
  previousItem: PreviewRow | null;
  nextItem: PreviewRow | null;
  onDeleted: (item: ContentDatabaseItem) => void;
  position: { index: number; total: number } | null;
  databaseDocumentId: string;
  open: boolean;
  commentIntent: PageCommentIntent | null;
  focusTitle: boolean;
  transitionPending: boolean;
  onSessionChange: (session: PageEditorSession | null) => void;
  onOpenChange: (open: boolean) => void;
  onPreviewItem?: (row: PreviewRow) => void;
  onPrepareRow: (documentId: string) => void;
  onTitleFocused?: () => void;
  onOpenPage: (item: ContentDatabaseItem) => void;
}) {
  const returnFocusRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!open) return;
    let restingOn: string | null = null;
    let timer: number | undefined;
    function handlePointerOver(event: PointerEvent) {
      const documentId =
        databaseRowOpenTargetAt(event.target)?.documentId ?? null;
      if (documentId === restingOn) return;
      restingOn = documentId;
      window.clearTimeout(timer);
      if (!documentId) return;
      timer = window.setTimeout(
        () => onPrepareRow(documentId),
        DATABASE_ROW_REST_BEFORE_READ_MS,
      );
    }
    window.document.addEventListener("pointerover", handlePointerOver);
    return () => {
      window.clearTimeout(timer);
      window.document.removeEventListener("pointerover", handlePointerOver);
    };
  }, [onPrepareRow, open]);
  return (
    <Sheet open={open} onOpenChange={onOpenChange} modal={false}>
      <SheetContent
        side="right"
        container={container}
        showOverlay={false}
        showClose={false}
        onEscapeKeyDown={(event) => {
          const preview =
            event.target instanceof Element
              ? event.target.closest('[role="dialog"]')
              : null;
          if (
            preview?.querySelector(
              "[data-document-page-panel]:not([aria-hidden])",
            )
          ) {
            event.preventDefault();
            leaveEscapeToPagePanel(event);
          }
        }}
        onOpenAutoFocus={() => {
          const active = window.document.activeElement;
          returnFocusRef.current =
            active instanceof HTMLElement ? active : null;
        }}
        onCloseAutoFocus={(event) => {
          const active = window.document.activeElement;
          if (
            active instanceof HTMLElement &&
            active !== window.document.body &&
            active !== container &&
            event.target instanceof HTMLElement &&
            !event.target.contains(active)
          ) {
            return;
          }
          if (returnFocusRef.current?.isConnected) {
            event.preventDefault();
            returnFocusRef.current.focus();
          }
        }}
        onInteractOutside={(event) => {
          if (
            transitionPending ||
            isDatabasePreviewPortalInteraction(event.target, container)
          ) {
            event.preventDefault();
            return;
          }
          const rowOpenTarget = databaseRowOpenTargetAt(event.target);
          if (!rowOpenTarget) return;
          event.preventDefault();
          returnFocusRef.current = rowOpenTarget.element;
          onPrepareRow(rowOpenTarget.documentId);
        }}
        className="flex w-full flex-col gap-0 overflow-hidden p-0 sm:w-[min(72vw,720px)] sm:!max-w-none lg:w-[50vw] lg:!max-w-[860px]"
      >
        {item ? (
          <DatabaseItemPreview
            item={item}
            databaseDocumentId={databaseDocumentId}
            rowView={rowView}
            collectionEditable={collectionEditable}
            previousItem={previousItem}
            nextItem={nextItem}
            onDeleted={onDeleted}
            position={position}
            focusTitle={focusTitle}
            onTitleFocused={onTitleFocused}
            commentIntent={commentIntent}
            transitionPending={transitionPending}
            onSessionChange={onSessionChange}
            onPreviewItem={onPreviewItem}
            onPrepareRow={onPrepareRow}
            onOpenPage={() => onOpenPage(item)}
          />
        ) : (
          <SheetHeader className="sr-only">
            <SheetTitle>{dbText("databasePagePreview")}</SheetTitle>
            <SheetDescription>
              {dbText("noDatabasePageSelected")}
            </SheetDescription>
          </SheetHeader>
        )}
      </SheetContent>
    </Sheet>
  );
}

const DATABASE_ROW_REST_BEFORE_READ_MS = 80;

function DatabaseItemPreview({
  item,
  rowView,
  collectionEditable,
  previousItem,
  nextItem,
  onDeleted,
  position,
  databaseDocumentId,
  focusTitle,
  onPreviewItem,
  onPrepareRow,
  onTitleFocused,
  onOpenPage,
  transitionPending,
  onSessionChange,
  commentIntent,
}: {
  item: ContentDatabaseItem;
  rowView: DatabaseRowView;
  collectionEditable: boolean;
  previousItem: PreviewRow | null;
  nextItem: PreviewRow | null;
  onDeleted: (item: ContentDatabaseItem) => void;
  position: { index: number; total: number } | null;
  databaseDocumentId: string;
  commentIntent: PageCommentIntent | null;
  focusTitle: boolean;
  transitionPending: boolean;
  onSessionChange: (session: PageEditorSession | null) => void;
  onPreviewItem?: (row: PreviewRow) => void;
  onPrepareRow: (documentId: string) => void;
  onTitleFocused?: () => void;
  onOpenPage: () => void;
}) {
  const t = useT();
  const queryClient = useQueryClient();
  const contentSpaces = useContentSpaces();
  const deleteDocument = useDeleteDocument();
  const deleteContentSpace = useDeleteContentSpace();
  const duplicateItem = useDuplicateDatabaseItem(databaseDocumentId);
  // Takes the surface's answer rather than asking again: a second read would
  // hold the surface's page back behind it.
  const { data: document } = useDocument(
    item.document.id,
    { databaseId: item.databaseId, databaseDocumentId },
    { enabled: false },
  );
  const previewTitle = document?.title || databaseItemPreviewTitle(item);
  // The list's answer holds the Row menu's place through a switch. Writing waits
  // for this page's own answer.
  const canEdit = document?.canEdit === true;
  const canEditExpected = (document ?? item.document).canEdit === true;
  const previousButtonRef = useRef<HTMLButtonElement | null>(null);
  const nextButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousDocumentId = previousItem?.item.document.id;
  const nextDocumentId = nextItem?.item.document.id;
  // After a switch the pointer is still on the arrow, and the row it now leads
  // to is the likely next one.
  useEffect(() => {
    for (const [button, documentId] of [
      [previousButtonRef.current, previousDocumentId],
      [nextButtonRef.current, nextDocumentId],
    ] as const) {
      if (documentId && button?.matches(":hover, :focus-visible")) {
        onPrepareRow(documentId);
      }
    }
  }, [nextDocumentId, onPrepareRow, previousDocumentId]);
  const sessionRef = useRef<PageEditorSession | null>(null);
  const handleSessionChange = useCallback(
    (session: PageEditorSession | null) => {
      sessionRef.current = session;
      onSessionChange(session);
    },
    [onSessionChange],
  );
  const workspaceSpace = contentSpaces.data?.spaces.find(
    (space) => space.catalogDocumentId === item.document.id,
  );
  const isWorkspaceCatalog =
    contentSpaces.data?.catalogDocumentId === databaseDocumentId;
  const removesFavoriteMembership =
    contentSpaces.data?.favoritesDocumentId === databaseDocumentId;
  async function duplicatePreviewRow() {
    try {
      await sessionRef.current?.flush();
      const response = await duplicateItem.mutateAsync({ itemId: item.id });
      const duplicate = databaseDuplicatedItemFromResponse(response);
      if (duplicate) onPreviewItem?.({ item: duplicate });
    } catch (error) {
      toast.error(dbText("failedToDuplicateRow"), {
        description:
          workspaceReferenceErrorMessage(
            error,
            t("sidebar.workspaceReferenceProtected"),
          ) ??
          (error instanceof Error
            ? error.message
            : dbText("somethingWentWrong")),
      });
    }
  }
  async function deletePreviewPage(removeFavorite = false) {
    await sessionRef.current?.flush();
    if (isWorkspaceCatalog && workspaceSpace?.kind === "user") {
      await deleteContentSpace.mutateAsync({ spaceId: workspaceSpace.id });
    } else {
      await deleteDocument.mutateAsync({
        id: item.document.id,
        databaseDocumentId:
          removesFavoriteMembership && !removeFavorite
            ? undefined
            : databaseDocumentId,
      });
    }
    sessionRef.current = null;
    onSessionChange(null);
    await queryClient.invalidateQueries({
      queryKey: ["action", "get-content-database"],
    });
    onDeleted(item);
  }
  const frameRef = useRef<HTMLDivElement | null>(null);
  const [controlsSlot, setControlsSlot] = useState<HTMLElement | null>(null);
  const controlsFit = useElementWidthValue<DatabasePreviewControlsFit>(
    frameRef,
    databasePreviewControlsFit,
    "wide",
  );
  const touch = controlsFit !== "wide";
  const showDuplicateRow =
    canEditExpected && databaseItemCanDuplicate(item, isWorkspaceCatalog);
  const rowMenu =
    showDuplicateRow || removesFavoriteMembership ? (
      <>
        {showDuplicateRow ? (
          <DropdownMenuItem
            disabled={!canEdit || duplicateItem.isPending || transitionPending}
            onSelect={() => void duplicatePreviewRow()}
          >
            {dbText("duplicateRow")}
          </DropdownMenuItem>
        ) : null}
        {removesFavoriteMembership ? (
          <DropdownMenuItem
            disabled={transitionPending}
            onSelect={() => {
              void deletePreviewPage(true).catch((error) => {
                const description = workspaceReferenceErrorMessage(
                  error,
                  t("sidebar.workspaceReferenceProtected"),
                );
                if (description) {
                  toast.error(dbText("failedToSavePagePreview"), {
                    description,
                  });
                } else {
                  toast.error(dbText("failedToSavePagePreview"));
                }
              });
            }}
          >
            {sidebarText("removeFromFavorites")}
          </DropdownMenuItem>
        ) : null}
      </>
    ) : null;
  const controlClassName = cn(
    "rounded-[8px] text-muted-foreground hover:text-foreground",
    touch && "size-11",
  );
  return (
    <div
      ref={frameRef}
      className="relative flex min-h-0 flex-1 flex-col"
      aria-busy={transitionPending || undefined}
    >
      <SheetHeader className="sr-only">
        <SheetTitle>{previewTitle}</SheetTitle>
        <SheetDescription>
          {dbText("previewThisDatabasePageWithoutLeavingTheDatabase")}
        </SheetDescription>
      </SheetHeader>
      <div
        className="absolute end-2 top-2 z-50 flex items-center gap-0.5 rounded-[10px] border border-border bg-background p-0.5 sm:end-3 sm:top-3"
        data-database-preview-controls=""
        data-editor-selection-continuation=""
      >
        <Button
          ref={previousButtonRef}
          type="button"
          variant="ghost"
          size="icon-sm"
          className={controlClassName}
          disabled={!previousItem}
          aria-label={dbText("previousDatabasePage")}
          onPointerEnter={() => {
            if (previousDocumentId) onPrepareRow(previousDocumentId);
          }}
          onFocus={() => {
            if (previousDocumentId) onPrepareRow(previousDocumentId);
          }}
          onClick={() => {
            if (previousItem) onPreviewItem?.(previousItem);
          }}
        >
          <IconArrowLeft className="size-4" />
        </Button>
        {position ? (
          <span
            className="px-0.5 text-center text-xs tabular-nums text-muted-foreground"
            style={{
              minWidth: `${
                dbText("previewPosition", {
                  index: position.total,
                  total: position.total,
                }).length
              }ch`,
            }}
          >
            {dbText("previewPosition", {
              index: position.index + 1,
              total: position.total,
            })}
          </span>
        ) : null}
        <Button
          ref={nextButtonRef}
          type="button"
          variant="ghost"
          size="icon-sm"
          className={controlClassName}
          disabled={!nextItem}
          aria-label={dbText("nextDatabasePage")}
          onPointerEnter={() => {
            if (nextDocumentId) onPrepareRow(nextDocumentId);
          }}
          onFocus={() => {
            if (nextDocumentId) onPrepareRow(nextDocumentId);
          }}
          onClick={() => {
            if (nextItem) onPreviewItem?.(nextItem);
          }}
        >
          <IconArrowRight className="size-4" />
        </Button>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className={controlClassName}
              disabled={transitionPending}
              aria-label={dbText("openPage")}
              onClick={onOpenPage}
            >
              <IconArrowsDiagonal className="size-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom">{dbText("openPage")}</TooltipContent>
        </Tooltip>
        <span
          ref={setControlsSlot}
          className="contents"
          inert={transitionPending || undefined}
        />
        <SheetClose asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className={controlClassName}
            aria-label={dbText("close")}
          >
            <IconX className="size-4" />
          </Button>
        </SheetClose>
      </div>
      <div
        className="flex min-h-0 flex-1"
        inert={transitionPending || undefined}
      >
        <DatabasePreviewPageContexts
          controls={{
            slot: controlsSlot,
            rowMenu,
            touch,
            discussionInMenu: controlsFit === "touch-compact",
          }}
        >
          <PageEditorSurface
            // Each row mounts its own surface, inside a frame that stays put.
            key={`${item.databaseId}:${item.id}:${item.document.id}`}
            documentId={item.document.id}
            databaseId={item.databaseId}
            databaseDocumentId={databaseDocumentId}
            rowView={rowView}
            previewRow={{ item, collectionEditable }}
            host="preview"
            focusTitle={focusTitle}
            onTitleFocused={onTitleFocused}
            commentIntent={commentIntent}
            onSessionChange={handleSessionChange}
            onDelete={() => deletePreviewPage()}
          />
        </DatabasePreviewPageContexts>
      </div>
    </div>
  );
}

function DatabasePreviewPageContexts({
  controls,
  children,
}: {
  controls: PreviewControls;
  children: ReactNode;
}) {
  return (
    <PreviewControlsContext.Provider value={controls}>
      <SidebarTriggerContext.Provider value={null}>
        {children}
      </SidebarTriggerContext.Provider>
    </PreviewControlsContext.Provider>
  );
}

type DatabasePreviewControlsFit = "wide" | "touch" | "touch-compact";

const DATABASE_PREVIEW_TOUCH_MAX_WIDTH = 639;
const DATABASE_PREVIEW_TOUCH_DISCUSSION_MIN_WIDTH = 420;

function databasePreviewControlsFit(width: number): DatabasePreviewControlsFit {
  if (window.innerWidth > DATABASE_PREVIEW_TOUCH_MAX_WIDTH) return "wide";
  return width < DATABASE_PREVIEW_TOUCH_DISCUSSION_MIN_WIDTH
    ? "touch-compact"
    : "touch";
}

function DatabaseTableView({
  databaseId,
  databaseSystemRole,
  newRowLabel,
  canCreateItems,
  columnOrderIds,
  properties,
  groupableProperties,
  items,
  nesting,
  allItems,
  source,
  sources,
  databaseDocumentId,
  canEdit,
  canEditRows,
  canManageDatabase,
  workspaceCreationPropertyValues,
  isLoading,
  isCreating,
  columnWidths: savedColumnWidths,
  sorts,
  filters,
  activeFilters,
  selectedItemIds,
  hasSearch,
  totalCount,
  constrained,
  startupAnchored,
  rowsAreManuallyOrdered,
  wrapCells,
  columnWrapOverrides,
  frozenThroughColumnId,
  onGroupByChange,
  onEffectiveFrozenColumnsChange,
  onWrapColumn,
  onFreezeThrough,
  rowDensity,
  groupByPropertyId,
  collapsedGroupIds,
  groups,
  groupedRows,
  previewGroupId,
  focusedTitleDocumentId,
  previewDocumentId,
  addPropertyOpenRequestId,
  onAddPropertyOpenRequestHandled,
  onConnectSource,
  onSortsChange,
  onFiltersChange,
  onResizeColumn,
  onFitColumn,
  onPropertyHiddenChange,
  onPropertyMove,
  calculations,
  onCalculationChange,
  onToggleRowSelection,
  onSetRowsSelection,
  onToggleAllRowsSelection,
  onClearSelection,
  onRemoveSelection,
  onClearResultConstraints,
  onCreateRow,
  onUpdateWidgetRowTitle,
  onCreateGroupedRow,
  onTitleFocusHandled,
  onGroupCollapsedChange,
  onPreview,
  onDeletedPreviewItem,
  onDeletedPreviewItems,
  onOpenPage,
}: {
  databaseId: string;
  databaseSystemRole: string | null | undefined;
  newRowLabel: string;
  canCreateItems: boolean;
  columnOrderIds: string[];
  properties: DocumentProperty[];
  groupableProperties: DocumentProperty[];
  items: ContentDatabaseItem[];
  nesting: DatabaseRowNesting | null;
  allItems: ContentDatabaseItem[];
  source: ContentDatabaseSource | null;
  sources: ContentDatabaseSource[];
  databaseDocumentId: string;
  canEdit: boolean;
  canEditRows: boolean;
  canManageDatabase: boolean;
  workspaceCreationPropertyValues?:
    | Record<string, DocumentPropertyValue>
    | undefined;
  isLoading: boolean;
  isCreating: boolean;
  columnWidths: Record<string, number>;
  sorts: DatabaseSort[];
  filters: DatabaseFilter[];
  activeFilters: DatabaseFilter[];
  selectedItemIds: string[];
  hasSearch: boolean;
  totalCount: number;
  constrained: boolean;
  startupAnchored: boolean;
  rowsAreManuallyOrdered: boolean;
  wrapCells: boolean;
  columnWrapOverrides: Record<string, boolean>;
  frozenThroughColumnId?: string | null | undefined;
  onGroupByChange: (id: string | null) => void;
  onEffectiveFrozenColumnsChange: (ids: string[]) => void;
  onWrapColumn: (id: string, wrapped: boolean) => void;
  onFreezeThrough: (id: string | null) => void;
  rowDensity: DatabaseRowDensity;
  groupByPropertyId: string | null;
  collapsedGroupIds: string[];
  groups: DatabaseBoardGroup[];
  groupedRows: DatabaseDisplayedRow[] | null;
  previewGroupId: string | undefined;
  focusedTitleDocumentId: string | null;
  previewDocumentId: string | null;
  addPropertyOpenRequestId: number;
  onAddPropertyOpenRequestHandled: (requestId: number) => void;
  onConnectSource: () => void;
  onSortsChange: DatabaseSortsChange;
  onFiltersChange: DatabaseFiltersChange;
  onResizeColumn: (
    key: ColumnKey,
    column: { width: number; min: number },
    event: ReactPointerEvent,
  ) => void;
  onFitColumn: (key: ColumnKey, width: number) => void;
  onPropertyHiddenChange: (propertyId: string, hidden: boolean) => void;
  onPropertyMove: (
    propertyId: string,
    targetPropertyId: string,
    side?: DatabaseDropSide,
  ) => void;
  calculations: Record<string, DatabaseColumnCalculation>;
  onCalculationChange: (
    key: ColumnKey,
    calculation: DatabaseColumnCalculation | null,
  ) => void;
  onToggleRowSelection: (itemId: string) => void;
  onSetRowsSelection: (itemIds: string[], selected: boolean) => void;
  onToggleAllRowsSelection: () => void;
  onClearSelection: () => void;
  onRemoveSelection: (itemIds: string[]) => void;
  onClearResultConstraints: () => void;
  onCreateRow: CreateDatabaseRowHandler;
  onUpdateWidgetRowTitle: (
    item: ContentDatabaseItem,
    title: string,
  ) => Promise<void>;
  onCreateGroupedRow: (
    group: DatabaseBoardGroup,
    title?: string,
  ) => Promise<ContentDatabaseItem | null>;
  onTitleFocusHandled: () => void;
  onGroupCollapsedChange: (groupId: string, collapsed: boolean) => void;
  onPreview: (item: ContentDatabaseItem, groupId?: string) => void;
  onDeletedPreviewItem: (item: ContentDatabaseItem) => boolean;
  onDeletedPreviewItems: (items: ContentDatabaseItem[]) => boolean;
  onOpenPage: (item: ContentDatabaseItem) => void;
}) {
  const t = useT();
  const tableViewportRef = useRef<HTMLDivElement>(null);
  const [viewportWidth, setViewportWidth] = useState<number>();
  useEffect(() => {
    const surface = tableViewportRef.current?.querySelector<HTMLElement>(
      '[data-database-scroll-surface="table"]',
    );
    if (!surface) return;
    const measure = () => setViewportWidth(surface.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(surface);
    return () => observer.disconnect();
  }, []);
  const columnSizings = useMemo(
    () =>
      databaseTableColumnSizings(properties, (id) =>
        databaseColumnHeaderState(sorts, filters, id),
      ),
    [properties, sorts, filters],
  );
  const columnWidths = useStableRecord(
    databaseTableColumnWidths(columnSizings, savedColumnWidths),
  );
  const selectionGutter = useContentTableSelectionGutter(
    selectedItemIds.length > 0,
    canEdit && rowsAreManuallyOrdered,
  );
  const { gutterWidth } = selectionGutter;
  const tableLayout = useMemo(
    () => ({ frozenThroughColumnId, viewportWidth, gutterWidth }),
    [frozenThroughColumnId, viewportWidth, gutterWidth],
  );
  const observedFrozenIds = databaseFrozenColumnIds(
    { frozenThroughColumnId },
    databaseTableColumnIds(
      properties.map((property) => property.definition.id),
      columnOrderIds,
    ),
    {
      widths: Object.fromEntries(
        ["name", ...properties.map((property) => property.definition.id)].map(
          (id) => [id, columnWidth(id, columnWidths)],
        ),
      ),
      viewportWidth,
      gutterWidth,
    },
  );
  const observedFrozenKey = JSON.stringify(observedFrozenIds);
  useEffect(() => {
    if (viewportWidth === undefined) return;
    onEffectiveFrozenColumnsChange(observedFrozenIds);
  }, [observedFrozenKey, viewportWidth, onEffectiveFrozenColumnsChange]);
  const queryClient = useQueryClient();
  const contentSpaces = useContentSpaces();
  const moveItem = useMoveDatabaseItem(databaseDocumentId);
  const duplicateItems = useDuplicateDatabaseItems(databaseDocumentId);
  const setProperty = useSetDocumentProperty(
    databaseDocumentId,
    databaseId,
    databaseDocumentId,
    { errorNotification: "caller" },
  );
  const updateItems = useUpdateDatabaseItems(databaseDocumentId, databaseId);
  const removeItems = useRemoveDatabaseItems(databaseDocumentId);
  const [draggedItemId, setDraggedItemId] = useState<string | null>(null);
  const [dropTargetItemId, setDropTargetItemId] = useState<string | null>(null);
  const [draggedPropertyId, setDraggedPropertyId] = useState<string | null>(
    null,
  );
  const [dropTargetProperty, setDropTargetProperty] =
    useState<DatabaseDropTargetState | null>(null);
  const [dragPreview, setDragPreview] =
    useState<DatabaseDragPreviewState | null>(null);
  const [confirmRemoveSelectedOpen, setConfirmRemoveSelectedOpen] =
    useState(false);
  const [removeSelectedSnapshotIds, setRemoveSelectedSnapshotIds] = useState<
    string[]
  >([]);
  const [isDuplicatingSelected, setIsDuplicatingSelected] = useState(false);
  const selectedCount = selectedItemIds.length;
  const nestedSelectableItems = nesting
    ? nesting.items.filter(
        (item) => nesting.rows.get(item.id)?.context !== true,
      )
    : null;
  const selectableCount = (nestedSelectableItems ?? items).length;
  const selectedIdSet = new Set(selectedItemIds);
  const selectedItems = databaseSelectedItems(items, selectedItemIds);
  const removeSelectedSnapshot = databaseSelectedItems(
    items,
    removeSelectedSnapshotIds,
  );
  const removesFavoriteMembership =
    contentSpaces.data?.favoritesDocumentId === databaseDocumentId;
  const isWorkspaceCatalog =
    contentSpaces.data?.catalogDocumentId === databaseDocumentId;
  const { canEditSelected, canDuplicateSelected, canRemoveSelected } =
    databaseSelectionCapabilities({
      canEdit,
      canManageDatabase,
      databaseSystemRole,
      selectedItemIds,
      selectedItems,
      sources,
      removesFavoriteMembership,
      isWorkspaceCatalog,
    });
  const canConfirmRemoveSelected = databaseSelectionCapabilities({
    canEdit,
    canManageDatabase,
    databaseSystemRole,
    selectedItemIds: removeSelectedSnapshotIds,
    selectedItems: removeSelectedSnapshot,
    sources,
    removesFavoriteMembership,
    isWorkspaceCatalog,
  }).canRemoveSelected;
  const subItemsLab = useLabState(CONTENT_SUB_ITEMS).enabled;
  const dependenciesLab = useLabState(CONTENT_DEPENDENCIES).enabled;
  const keyboardLab = useLabState(CONTENT_KEYBOARD_EDITING).enabled;
  const saveRowTitle = useSaveRowTitle(databaseDocumentId);
  const setCellProperty = useSetDocumentProperty(
    databaseDocumentId,
    databaseId,
    databaseDocumentId,
  );
  const bulkEditableProperties = databaseBulkEditableProperties(properties, {
    subItemsParent: subItemsLab,
    blockedBy: dependenciesLab,
  });
  const rowItems = nesting ? nesting.items : items;
  const grouped = groupedRows !== null;
  const firstPaintRowItems = useRowsAfterFirstPaint(rowItems, {
    enabled: !grouped,
    loading: isLoading,
  });
  const cleanDefaultTable =
    items.length === 0 &&
    properties.length === 0 &&
    !hasSearch &&
    activeFilters.length === 0 &&
    !grouped;
  const actionColumnWidth = cleanDefaultTable
    ? EMPTY_DEFAULT_ADD_PROPERTY_COLUMN_WIDTH
    : ACTION_COLUMN_WIDTH;
  const dataGridColumns = useMemo<DataGridColumn<ContentDatabaseItem>[]>(
    () => [
      ...["name", ...properties.map((property) => property.definition.id)].map(
        (id) => ({
          id,
          width: databaseTableColumnSizing(columnSizings, id).defaultWidth,
          minWidth: databaseTableColumnSizing(columnSizings, id).min,
          maxWidth: DATABASE_COLUMN_MAX_WIDTH,
          resizable: false,
        }),
      ),
      ...(canEdit
        ? [
            {
              id: "actions",
              width: actionColumnWidth,
              minWidth: actionColumnWidth,
              maxWidth: actionColumnWidth,
              resizable: false,
            },
          ]
        : []),
    ],
    [actionColumnWidth, canEdit, columnSizings, properties],
  );
  const wrapByDefaultColumnIds = useMemo(
    () => [
      "name",
      ...properties
        .filter((property) =>
          databaseColumnWrapsByDefault(property.definition.type),
        )
        .map((property) => property.definition.id),
    ],
    [properties],
  );
  function fitColumnToContent(id: ColumnKey) {
    const table = tableViewportRef.current;
    if (!table) return;
    const sizing = databaseTableColumnSizing(columnSizings, id);
    const label =
      id === "name"
        ? "Name"
        : (properties.find((property) => property.definition.id === id)
            ?.definition.name ?? "");
    onFitColumn(
      id,
      databaseColumnFitWidth({
        headerWidth: databaseHeaderFitWidth(
          label,
          measureDatabaseLabel,
          databaseColumnHeaderState(sorts, filters, id),
        ),
        contentWidths: databaseColumnContentWidths(table, id),
        min: sizing.min,
        wraps: databaseColumnWraps(
          { wrapCells, columnWrapOverrides },
          id,
          wrapByDefaultColumnIds.includes(id),
        ),
      }),
    );
  }
  function columnMoves(id: string) {
    const ids = databaseTableColumnIds(
      properties.map((property) => property.definition.id),
      columnOrderIds,
    );
    const index = ids.indexOf(id);
    return {
      onMoveLeft:
        canEdit && index > 0
          ? () => onPropertyMove(id, ids[index - 1], "before")
          : undefined,
      onMoveRight:
        canEdit && index < ids.length - 1
          ? () => onPropertyMove(id, ids[index + 1], "after")
          : undefined,
    };
  }
  const onHeaderSortsChange = useStableCallback(onSortsChange);
  const onHeaderFiltersChange = useStableCallback(onFiltersChange);
  const onHeaderPropertyHiddenChange = useStableCallback(
    onPropertyHiddenChange,
  );
  const onHeaderPointerDown = useStableCallback(
    (
      definition: DocumentProperty["definition"],
      event: ReactPointerEvent<HTMLElement>,
    ) => startPropertyPointerDrag(definition, event),
  );
  const onHeaderResize = useStableCallback(
    (id: string, event: ReactPointerEvent) =>
      onResizeColumn(
        id,
        {
          width: columnWidth(id, columnWidths),
          min: databaseTableColumnSizing(columnSizings, id).min,
        },
        event,
      ),
  );
  const onHeaderFit = useStableCallback((id: string) => fitColumnToContent(id));
  const onHeaderMove = useStableCallback(
    (id: string, direction: "left" | "right") => {
      const moves = columnMoves(id);
      (direction === "left" ? moves.onMoveLeft : moves.onMoveRight)?.();
    },
  );
  const rowDraggingEnabled =
    canEdit &&
    rowsAreManuallyOrdered &&
    !nesting &&
    items.length > 1 &&
    !moveItem.isPending;

  async function moveDraggedRow(draggedItemId: string, targetItemId: string) {
    const draggedItem = items.find(
      (candidate) => candidate.id === draggedItemId,
    );
    const targetIndex = items.findIndex(
      (candidate) => candidate.id === targetItemId,
    );

    if (!draggedItem || draggedItem.id === targetItemId || targetIndex < 0) {
      clearDraggedRow();
      return;
    }

    try {
      await moveItem.mutateAsync({
        itemId: draggedItem.id,
        position: targetIndex,
      });
    } catch (err) {
      toast.error(dbText("failedToMoveRow"), {
        description:
          err instanceof Error ? err.message : dbText("somethingWentWrong"),
      });
    } finally {
      clearDraggedRow();
    }
  }

  function clearDraggedRow() {
    setDraggedItemId(null);
    setDropTargetItemId(null);
  }

  function clearDraggedProperty() {
    setDraggedPropertyId(null);
    setDropTargetProperty(null);
    setDragPreview(null);
    globalThis.document.body.classList.remove("notion-editor-is-dragging");
  }

  function startPropertyPointerDrag(
    column: { id: string; name: string; type: DocumentPropertyType },
    event: ReactPointerEvent<HTMLElement>,
  ) {
    if (!canEdit) return;
    if (
      event.target instanceof HTMLElement &&
      event.target.closest("[data-column-resize-handle]")
    ) {
      return;
    }

    const propertyId = column.id;
    const sourceElement = event.currentTarget;
    const startX = event.clientX;
    const startY = event.clientY;
    let dragging = false;

    function propertyTargetFromPoint(
      clientX: number,
      clientY: number,
    ): DatabaseDropTargetState | null {
      const element = globalThis.document.elementFromPoint(clientX, clientY);
      const header = element?.closest<HTMLElement>(
        "[data-database-property-id]",
      );
      const targetPropertyId = header?.dataset.databasePropertyId ?? null;
      if (!header || !targetPropertyId) return null;
      return {
        id: targetPropertyId,
        side: databaseDropSideForElement(header, clientX),
      };
    }

    function beginDrag(moveEvent: PointerEvent) {
      dragging = true;
      setDraggedPropertyId(propertyId);
      setDropTargetProperty(null);
      setDragPreview(
        databaseDragPreviewFromElement(
          sourceElement,
          column.name,
          { kind: "property", type: column.type },
          moveEvent.clientX,
          moveEvent.clientY,
        ),
      );
      globalThis.document.body.style.userSelect = "none";
      globalThis.document.body.style.cursor = "grabbing";
      globalThis.document.body.classList.add("notion-editor-is-dragging");
    }

    const handlePointerMove = (moveEvent: PointerEvent) => {
      if (
        !dragging &&
        !databaseDragMoved(startX, startY, moveEvent.clientX, moveEvent.clientY)
      ) {
        return;
      }
      if (!dragging) beginDrag(moveEvent);
      moveEvent.preventDefault();
      setDragPreview((current) =>
        current
          ? { ...current, x: moveEvent.clientX, y: moveEvent.clientY }
          : current,
      );
      const targetProperty = propertyTargetFromPoint(
        moveEvent.clientX,
        moveEvent.clientY,
      );
      setDropTargetProperty(
        targetProperty && targetProperty.id !== propertyId
          ? targetProperty
          : null,
      );
    };

    const handlePointerUp = (upEvent: PointerEvent) => {
      globalThis.document.body.style.userSelect = "";
      globalThis.document.body.style.cursor = "";
      globalThis.document.removeEventListener("pointermove", handlePointerMove);
      globalThis.document.removeEventListener("pointerup", handlePointerUp);

      if (dragging) {
        suppressNextDocumentClick();
        const targetProperty = propertyTargetFromPoint(
          upEvent.clientX,
          upEvent.clientY,
        );
        if (targetProperty && targetProperty.id !== propertyId) {
          onPropertyMove(propertyId, targetProperty.id, targetProperty.side);
        }
      }

      clearDraggedProperty();
    };

    globalThis.document.addEventListener("pointermove", handlePointerMove);
    globalThis.document.addEventListener("pointerup", handlePointerUp);
  }

  function startRowDrag(itemId: string, event: ReactPointerEvent) {
    if (!rowDraggingEnabled) return;
    event.preventDefault();
    event.stopPropagation();
    setDraggedItemId(itemId);
    setDropTargetItemId(null);
    globalThis.document.body.style.userSelect = "none";
    globalThis.document.body.style.cursor = "grabbing";

    function rowIdFromPoint(clientX: number, clientY: number) {
      const element = globalThis.document.elementFromPoint(clientX, clientY);
      const row = element?.closest<HTMLElement>("[data-database-row-id]");
      return row?.dataset.databaseRowId ?? null;
    }

    const handlePointerMove = (moveEvent: PointerEvent) => {
      const targetItemId = rowIdFromPoint(moveEvent.clientX, moveEvent.clientY);
      setDropTargetItemId(
        targetItemId && targetItemId !== itemId ? targetItemId : null,
      );
    };

    const handlePointerUp = (upEvent: PointerEvent) => {
      const targetItemId = rowIdFromPoint(upEvent.clientX, upEvent.clientY);
      globalThis.document.body.style.userSelect = "";
      globalThis.document.body.style.cursor = "";
      globalThis.document.removeEventListener("pointermove", handlePointerMove);
      globalThis.document.removeEventListener("pointerup", handlePointerUp);

      if (targetItemId && targetItemId !== itemId) {
        void moveDraggedRow(itemId, targetItemId);
        return;
      }

      clearDraggedRow();
    };

    globalThis.document.addEventListener("pointermove", handlePointerMove);
    globalThis.document.addEventListener("pointerup", handlePointerUp);
  }

  async function toggleCheckboxCell(
    item: ContentDatabaseItem,
    property: DocumentProperty,
  ) {
    try {
      await setProperty.mutateAsync({
        documentId: item.document.id,
        propertyId: property.definition.id,
        value: property.value !== true,
      });
    } catch (err) {
      toast.error(dbText("failedToUpdateCheckbox"), {
        description:
          err instanceof Error ? err.message : dbText("somethingWentWrong"),
      });
    }
  }

  // Rows are memoized, so a chip toggle or a one-row refetch redraws only
  // the rows whose props changed. Handlers recreated here each render would
  // redraw every row; pass rows these instead.
  const onRowDragHandlePointerDown = useStableCallback(startRowDrag);
  const onRowToggleCheckbox = useStableCallback(toggleCheckboxCell);
  const selectionAnchorRef = useRef<DatabaseDisplayedRow | null>(null);
  function toggleRowSelection(
    itemId: string,
    extend = false,
    groupId: string | null = null,
  ) {
    const anchor = selectionAnchorRef.current;
    const target = { itemId, groupId };
    selectionAnchorRef.current = target;
    if (!extend || !anchor || selectedCount === 0) {
      onToggleRowSelection(itemId);
      return;
    }
    const displayedRows =
      groupedRows ??
      (nestedSelectableItems ?? rowItems).map((item) => ({
        itemId: item.id,
        groupId: null,
      }));
    onSetRowsSelection(
      databaseRowSelectionRange(displayedRows, anchor, target),
      !selectedIdSet.has(itemId),
    );
  }
  const onRowToggleSelected = useStableCallback(toggleRowSelection);
  const onRowPreview = useStableCallback(onPreview);
  const onRowDeletedPreview = useStableCallback(onDeletedPreviewItem);
  const onRowTitleEditStarted = useStableCallback(onTitleFocusHandled);
  const onRowOpenPage = useStableCallback(onOpenPage);
  const onRowUpdateWidgetTitle = useStableCallback(onUpdateWidgetRowTitle);

  function keyboardItem(rowId: string) {
    return (
      rowItems.find((item) => item.id === rowId) ??
      items.find((item) => item.id === rowId)
    );
  }

  function keyboardCell(rowId: string, columnId: string): DatabaseKeyboardCell {
    const item = keyboardItem(rowId);
    if (!item) return { kind: "read" };
    const context = nesting?.rows.get(item.id)?.context === true;
    const rowCanEdit = canEdit && !context;
    if (columnId === "name") {
      const widgetTitle =
        canEditRows &&
        !context &&
        !databaseItemIsSourceBacked(item, sources) &&
        (!grouped || !!item.rowRevision);
      if (
        isViewOnlyGitHubPage(item.document.source) ||
        (!rowCanEdit && !widgetTitle)
      ) {
        return { kind: "read" };
      }
      return {
        kind: "text",
        value: item.document.title,
        multiline: false,
        save: (title) => {
          void saveRowTitle(
            item,
            title,
            widgetTitle ? onRowUpdateWidgetTitle : undefined,
          );
          return true;
        },
      };
    }
    const column = properties.find(
      (property) => property.definition.id === columnId,
    );
    if (!column) return { kind: "read" };
    const property = databaseItemPropertyForColumn(item, column);
    const type = property.definition.type;
    if (!rowCanEdit || !property.editable || type === "blocks") {
      return { kind: "read" };
    }
    if (type === "checkbox") {
      return {
        kind: "toggle",
        checked: property.value === true,
        toggle: () => void onRowToggleCheckbox(item, property),
      };
    }
    if (
      type === "text" ||
      type === "number" ||
      type === "url" ||
      type === "email" ||
      type === "phone"
    ) {
      return {
        kind: "text",
        value:
          typeof property.value === "string" ||
          typeof property.value === "number"
            ? String(property.value)
            : "",
        multiline: type === "text",
        save: (text) => {
          const blank = text.trim() === "";
          if (type === "number" && !blank && !Number.isFinite(Number(text))) {
            toast.error(dbText("enterAValidNumber"));
            return false;
          }
          setCellProperty
            .mutateAsync({
              documentId: item.document.id,
              propertyId: property.definition.id,
              value: type === "number" && blank ? null : text,
            })
            .catch(() => undefined);
          return true;
        },
      };
    }
    return {
      kind: "popover",
      documentId: item.document.id,
      propertyId: property.definition.id,
      acceptsText:
        type === "select" ||
        type === "status" ||
        type === "multi_select" ||
        type === "person" ||
        type === "relation" ||
        type === "place",
    };
  }

  function keyboardColumnName(columnId: string) {
    if (columnId === "name") return dbText("name");
    return (
      properties.find((property) => property.definition.id === columnId)
        ?.definition.name ?? ""
    );
  }

  function openKeyboardRow(rowId: string) {
    const item = keyboardItem(rowId);
    if (item) onRowPreview(item);
  }

  async function removeSelectedRows(selectedSnapshot: ContentDatabaseItem[]) {
    if (selectedSnapshot.length === 0) return;
    setConfirmRemoveSelectedOpen(false);
    setRemoveSelectedSnapshotIds([]);

    try {
      await removeItems.mutateAsync({
        documentId: databaseDocumentId,
        itemIds: selectedSnapshot.map((item) => item.id),
      });
      onRemoveSelection(selectedSnapshot.map((item) => item.id));
      onDeletedPreviewItems(selectedSnapshot);
      await queryClient.invalidateQueries({
        queryKey: [
          "action",
          "get-content-database",
          { documentId: databaseDocumentId },
        ],
      });
      await queryClient.invalidateQueries({
        queryKey: ["action", "list-documents"],
      });
    } catch (err) {
      toast.error(dbText("failedToRemoveEverySelectedRowFromDatabase"), {
        description:
          workspaceReferenceErrorMessage(
            err,
            t("sidebar.workspaceReferenceProtected"),
          ) ??
          (err instanceof Error ? err.message : dbText("somethingWentWrong")),
      });
    }
  }

  async function duplicateSelectedRows() {
    if (
      !canDuplicateSelected ||
      selectedItems.length === 0 ||
      isDuplicatingSelected
    )
      return;
    const selectedSnapshot = selectedItems;
    setIsDuplicatingSelected(true);

    try {
      const response = await duplicateItems.mutateAsync({
        documentId: databaseDocumentId,
        itemIds: selectedSnapshot.map((item) => item.id),
      });

      await queryClient.invalidateQueries({
        queryKey: [
          "action",
          "get-content-database",
          { documentId: databaseDocumentId },
        ],
      });
      await queryClient.invalidateQueries({
        queryKey: ["action", "list-documents"],
      });

      const duplicatedPreviewItem =
        databaseDuplicatedItemFromResponse(response);
      if (duplicatedPreviewItem) onPreview(duplicatedPreviewItem);
      onClearSelection();
    } catch (err) {
      toast.error(dbText("failedToDuplicateEverySelectedRow"), {
        description:
          workspaceReferenceErrorMessage(
            err,
            t("sidebar.workspaceReferenceProtected"),
          ) ??
          (err instanceof Error ? err.message : dbText("somethingWentWrong")),
      });
    } finally {
      setIsDuplicatingSelected(false);
    }
  }

  async function setSelectedPropertyValue(
    property: DocumentProperty,
    operation: DatabaseBulkPropertyValueOperation,
  ) {
    if (!canEditSelected || selectedItems.length === 0) return;
    const selectedSnapshot = selectedItems;

    if (operation.kind === "set") {
      const changes = selectedSnapshot.map((item) => {
        const target = {
          documentId: item.document.id,
          databaseId,
          databaseDocumentId,
          propertyId: property.definition.id,
        };
        return {
          target,
          before: cachedDocumentPropertyState(queryClient, target),
          run: startDocumentPropertySave(queryClient, target),
        };
      });
      try {
        const batches = await Promise.allSettled(
          databaseRowBatches(selectedSnapshot).map((batch) =>
            updateItems.mutateAsync({
              databaseId,
              itemIds: batch.map((item) => item.id),
              propertyId: property.definition.id,
              value: operation.value,
            }),
          ),
        );
        const refused = batches.find((batch) => batch.status === "rejected");
        if (refused && batches.every((batch) => batch.status === "rejected")) {
          throw refused.reason;
        }
        const responses = batches.flatMap((batch) =>
          batch.status === "fulfilled" ? [batch.value] : [],
        );
        const updatedCount = responses.reduce(
          (count, response) => count + response.updated,
          0,
        );
        const failedCount = selectedSnapshot.length - updatedCount;
        const samePage = !changes.some((change) => change.run.leftPage());
        const generations = new Map(
          responses
            .flatMap((response) => response.results)
            .filter((result) => result.success)
            .map((result) => [result.documentId, result.generation]),
        );
        const savedChanges = changes.filter((change) =>
          generations.has(change.target.documentId),
        );
        for (const change of changes) {
          if (!generations.has(change.target.documentId)) change.run.failed();
        }
        if (
          samePage &&
          savedChanges.some(
            (change) => change.before === null || !change.run.trusted(),
          )
        ) {
          forgetDocumentPropertyChanges(queryClient);
        } else if (samePage) {
          await groupDocumentPropertyChanges(
            queryClient,
            savedChanges.map((change) => change.target),
            async () => {
              for (const { target, before } of savedChanges) {
                if (!before) continue;
                recordDocumentPropertyChange(queryClient, {
                  target,
                  before,
                  after: { value: operation.value },
                  generation: generations.get(target.documentId),
                  write: (state, expectedGeneration) =>
                    setProperty.saveWithoutUndo(
                      withExpectedGeneration(
                        {
                          documentId: target.documentId,
                          propertyId: target.propertyId,
                          ...state,
                        },
                        expectedGeneration,
                      ),
                    ),
                  reportsErrors: false,
                });
              }
            },
          );
        }
        if (failedCount > 0) {
          const failedRow = responses
            .flatMap((response) => response.results)
            .find((result) => !result.success && result.error);
          const rowError = failedRow
            ? (subItemErrorMessage(failedRow.errorCode) ??
              dependencyErrorMessage(failedRow.errorCode) ??
              failedRow.error)
            : undefined;
          toast.error(dbText("failedToUpdateEverySelectedRow"), {
            description: rowError
              ? `${updatedCount} updated, ${failedCount} failed. ${rowError}`
              : `${updatedCount} updated, ${failedCount} failed.`,
          });
        }
      } catch (err) {
        for (const change of changes) change.run.failed();
        forgetDocumentPropertyChanges(queryClient);
        toast.error(dbText("failedToUpdateEverySelectedRow"), {
          description:
            err instanceof Error ? err.message : dbText("somethingWentWrong"),
        });
      } finally {
        for (const change of changes) change.run.settled();
      }
      return;
    }

    const results = await groupDocumentPropertyChanges(
      queryClient,
      selectedSnapshot.map((item) => ({
        documentId: item.document.id,
        propertyId: property.definition.id,
      })),
      () =>
        Promise.allSettled(
          selectedSnapshot.map((item) =>
            setProperty.mutateAsync({
              documentId: item.document.id,
              propertyId: property.definition.id,
              value: databaseBulkPropertyValueForItem(
                item,
                property,
                operation,
              ),
            }),
          ),
        ),
    );
    const failedCount = results.filter(
      (result) => result.status === "rejected",
    ).length;
    const updatedCount = results.length - failedCount;

    if (failedCount > 0) {
      const refusal = results.find((result) => result.status === "rejected");
      const reason =
        refusal?.status === "rejected"
          ? dependencyErrorMessage(refusal.reason)
          : undefined;
      const summary =
        updatedCount > 0
          ? `${updatedCount} updated, ${failedCount} failed.`
          : "No rows were updated.";
      toast.error(dbText("failedToUpdateEverySelectedRow"), {
        description: reason ? `${summary} ${reason}` : summary,
      });
    }
  }

  return (
    <DatabaseColumnPresentation.Provider
      value={{
        wrapCells,
        columnWrapOverrides,
        wrapByDefaultColumnIds,
        frozenThroughColumnId,
        onWrapColumn,
        onFreezeThrough,
        canEdit,
        renderColumnActions: (id) => {
          const property = properties.find(
            (candidate) => candidate.definition.id === id,
          );
          if (!property) return null;
          return (
            <>
              {databaseViewGroupableProperties(groupableProperties).some(
                (candidate) => candidate.definition.id === id,
              ) ? (
                <DropdownMenuItem
                  disabled={!canEdit}
                  onSelect={() =>
                    onGroupByChange(groupByPropertyId === id ? null : id)
                  }
                >
                  <span className="flex-1">{dbText("group")}</span>
                  {groupByPropertyId === id ? (
                    <IconCheck className="size-4" />
                  ) : null}
                </DropdownMenuItem>
              ) : null}
              <DropdownMenuSub>
                <DropdownMenuSubTrigger disabled={!canEdit}>
                  {dbText("calculate")}
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  {databaseCalculationOptionsForProperty(property).map(
                    (option) => (
                      <DropdownMenuItem
                        key={option.value}
                        onSelect={() => onCalculationChange(id, option.value)}
                      >
                        <span className="flex-1">{option.label}</span>
                        {calculations[id] === option.value ? (
                          <IconCheck className="size-4" />
                        ) : null}
                      </DropdownMenuItem>
                    ),
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    disabled={!calculations[id]}
                    onSelect={() => onCalculationChange(id, null)}
                  >
                    {dbText("clear")}
                  </DropdownMenuItem>
                </DropdownMenuSubContent>
              </DropdownMenuSub>
            </>
          );
        },
      }}
    >
      <DatabaseTableLayout.Provider value={tableLayout}>
        <DatabaseTableColumnOrder.Provider value={columnOrderIds}>
          <div
            {...(startupAnchored ? startupAnchor("database-table") : {})}
            ref={tableViewportRef}
            className="relative w-full min-w-0 max-w-full"
            data-table-selecting={selectedCount > 0 ? "" : undefined}
            {...selectionGutter.containerProps}
          >
            <DatabaseDragPreview preview={dragPreview} />
            {selectedCount > 0 ? (
              <DatabaseSelectionBar
                selectedCount={selectedCount}
                canEditSelected={canEditSelected}
                canDuplicateSelected={canDuplicateSelected}
                canRemoveSelected={canRemoveSelected}
                properties={bulkEditableProperties}
                selectedItems={selectedItems}
                parentChoices={allItems}
                duplicateDisabled={
                  isDuplicatingSelected ||
                  duplicateItems.isPending ||
                  removeItems.isPending
                }
                removeDisabled={removeItems.isPending}
                removesFavoriteMembership={removesFavoriteMembership}
                onClearSelection={onClearSelection}
                onSetPropertyValue={setSelectedPropertyValue}
                onDuplicateSelected={() => void duplicateSelectedRows()}
                onRemoveSelected={() => {
                  if (removesFavoriteMembership) {
                    void removeSelectedRows(selectedItems);
                    return;
                  }
                  setRemoveSelectedSnapshotIds(
                    selectedItems.map((item) => item.id),
                  );
                  setConfirmRemoveSelectedOpen(true);
                }}
              />
            ) : null}
            <ContentTableSurface
              columnOrder={columnOrderIds}
              frozenThroughColumnId={frozenThroughColumnId}
              viewportWidth={viewportWidth}
              gutterWidth={gutterWidth}
              rows={items}
              columns={dataGridColumns}
              getRowId={(item) => item.id}
              columnWidths={columnWidths}
              className="[&_[data-data-grid-overflow-edge=end]]:z-30"
              // Below `lg` the page owns vertical scrolling: a nested 70vh
              // scroller traps the swipe and leaves the table a short window.
              scrollContainerProps={{
                className: "overflow-auto lg:max-h-[70vh]",
              }}
              renderHeader={() => (
                <DatabaseTableGrid
                  data-database-table-header=""
                  className="sticky top-0 z-30 grid border-y border-border/35 bg-background text-xs font-medium text-muted-foreground/80"
                  propertyIds={properties.map(
                    (property) => property.definition.id,
                  )}
                  widths={Object.fromEntries(
                    [
                      "name",
                      ...properties.map((property) => property.definition.id),
                    ].map((id) => [id, columnWidth(id, columnWidths)]),
                  )}
                  actionWidth={actionColumnWidth}
                  selectionCell={
                    <ContentTableSelectionControl
                      checked={
                        selectableCount > 0 &&
                        selectedItems.length === selectableCount
                      }
                      indeterminate={
                        selectedItems.length > 0 &&
                        selectedItems.length !== selectableCount
                      }
                      disabled={selectableCount === 0}
                      label={dbText(
                        selectedItems.length === selectableCount &&
                          selectableCount > 0
                          ? "clearSelectedRows"
                          : "selectAllLoadedRows",
                      )}
                      onToggle={onToggleAllRowsSelection}
                    />
                  }
                  nameCell={
                    <DatabaseNameHeader
                      readOnlyPresentation={canEditRows}
                      {...columnMoves("name")}
                      canEdit={canEdit}
                      isDragging={draggedPropertyId === "name"}
                      dropSide={
                        draggedPropertyId &&
                        draggedPropertyId !== "name" &&
                        dropTargetProperty?.id === "name"
                          ? dropTargetProperty.side
                          : null
                      }
                      onPointerDown={(event) =>
                        startPropertyPointerDrag(
                          { id: "name", name: "Name", type: "text" },
                          event,
                        )
                      }
                      sorts={sorts}
                      filters={filters}
                      source={source}
                      onSortsChange={onSortsChange}
                      onFiltersChange={onFiltersChange}
                      onResize={(event) =>
                        onResizeColumn(
                          "name",
                          {
                            width: columnWidth("name", columnWidths),
                            min: databaseTableColumnSizing(
                              columnSizings,
                              "name",
                            ).min,
                          },
                          event,
                        )
                      }
                      onFit={() => fitColumnToContent("name")}
                    />
                  }
                  propertyCells={properties.map((property) => {
                    const moves = columnMoves(property.definition.id);
                    return (
                      <DatabasePropertyHeaderCell
                        key={property.definition.id}
                        readOnlyPresentation={canEditRows}
                        property={property}
                        width={columnWidth(
                          property.definition.id,
                          columnWidths,
                        )}
                        rowDensity={rowDensity}
                        documentId={databaseDocumentId}
                        source={source}
                        canEdit={canEdit}
                        isDragging={
                          draggedPropertyId === property.definition.id
                        }
                        dropSide={
                          !!draggedPropertyId &&
                          dropTargetProperty?.id === property.definition.id &&
                          draggedPropertyId !== property.definition.id
                            ? dropTargetProperty.side
                            : null
                        }
                        sorts={sorts}
                        filters={filters}
                        canMoveLeft={!!moves.onMoveLeft}
                        canMoveRight={!!moves.onMoveRight}
                        onSortsChange={onHeaderSortsChange}
                        onFiltersChange={onHeaderFiltersChange}
                        onPropertyHiddenChange={onHeaderPropertyHiddenChange}
                        onColumnPointerDown={onHeaderPointerDown}
                        onColumnResize={onHeaderResize}
                        onColumnFit={onHeaderFit}
                        onColumnMove={onHeaderMove}
                      />
                    );
                  })}
                  actions={
                    canEdit ? (
                      <div
                        className={cn(
                          "flex h-8 items-center",
                          cleanDefaultTable
                            ? "justify-start border-r border-border/30 px-1"
                            : "justify-center",
                        )}
                      >
                        <AddProperty
                          documentId={databaseDocumentId}
                          databaseId={databaseId}
                          variant={cleanDefaultTable ? "header" : "icon"}
                          label={dbText("addProperty")}
                          source={source}
                          sources={sources}
                          onConnectSource={onConnectSource}
                          openRequestId={addPropertyOpenRequestId}
                          onOpenRequestHandled={onAddPropertyOpenRequestHandled}
                        />
                      </div>
                    ) : null
                  }
                />
              )}
              renderBody={() => (
                <>
                  {databaseTableShouldShowBlockingLoader(
                    isLoading,
                    items.length,
                  ) ? (
                    <div className="flex h-16 items-center gap-2 border-t border-border px-2 text-sm text-muted-foreground">
                      <Spinner className="size-4" />
                      {dbText("loadingDatabase")}
                    </div>
                  ) : (
                    <DatabaseTableKeyboard
                      enabled={keyboardLab}
                      columnName={keyboardColumnName}
                      resolveCell={keyboardCell}
                      onOpen={openKeyboardRow}
                    >
                      {databaseViewHasNoMatchingPages(
                        items.length,
                        hasSearch,
                        activeFilters.length,
                      ) ? (
                        <DatabaseNoMatchingPages
                          className="border-t border-border"
                          label={dbText("noRowsMatchThisView")}
                          onClear={onClearResultConstraints}
                        />
                      ) : null}
                      {grouped
                        ? groups.map((group) => (
                            <DatabaseGroupedTableSection
                              key={group.id}
                              keyboard={keyboardLab}
                              group={group}
                              properties={properties}
                              columnWidths={columnWidths}
                              databaseDocumentId={databaseDocumentId}
                              workspaceCatalog={isWorkspaceCatalog}
                              workspaceCreationPropertyValues={
                                workspaceCreationPropertyValues
                              }
                              canEdit={canEdit}
                              canEditRows={canEditRows}
                              sources={sources}
                              onUpdateWidgetRowTitle={onRowUpdateWidgetTitle}
                              selectedIdSet={selectedIdSet}
                              wrapCells={wrapCells}
                              columnWrapOverrides={columnWrapOverrides}
                              rowDensity={rowDensity}
                              isCreating={isCreating}
                              newRowLabel={newRowLabel}
                              canCreateItems={canCreateItems}
                              focusedTitleDocumentId={focusedTitleDocumentId}
                              previewDocumentId={
                                previewGroupId === group.id
                                  ? previewDocumentId
                                  : null
                              }
                              collapsed={databaseGroupIsCollapsed(
                                collapsedGroupIds,
                                group.id,
                              )}
                              onCreateRow={onCreateGroupedRow}
                              onTitleFocusHandled={onRowTitleEditStarted}
                              onCollapsedChange={(collapsed) =>
                                onGroupCollapsedChange(group.id, collapsed)
                              }
                              onToggleCheckbox={onRowToggleCheckbox}
                              onToggleRowSelection={onRowToggleSelected}
                              onPreview={onRowPreview}
                              onDeletedPreviewItem={onRowDeletedPreview}
                              onOpenPage={onRowOpenPage}
                            />
                          ))
                        : firstPaintRowItems.map((item, index) => (
                            <DatabaseTableRow
                              key={item.id}
                              keyboardRowKey={
                                keyboardLab ? `:${item.id}` : undefined
                              }
                              item={item}
                              nesting={nesting?.rows.get(item.id) ?? null}
                              onSubItemsOpenChange={nesting?.onOpenChange}
                              onAddSubItem={nesting?.onAddSubItem ?? undefined}
                              databaseDocumentId={databaseDocumentId}
                              workspaceCatalog={isWorkspaceCatalog}
                              properties={properties}
                              columnWidths={columnWidths}
                              canEdit={
                                canEdit &&
                                nesting?.rows.get(item.id)?.context !== true
                              }
                              canReorder={rowsAreManuallyOrdered && !nesting}
                              canDragRow={rowDraggingEnabled}
                              canMoveUp={
                                rowsAreManuallyOrdered && !nesting && index > 0
                              }
                              canMoveDown={
                                rowsAreManuallyOrdered &&
                                !nesting &&
                                index < items.length - 1
                              }
                              selected={selectedIdSet.has(item.id)}
                              isDragging={draggedItemId === item.id}
                              isDropTarget={
                                !!draggedItemId &&
                                dropTargetItemId === item.id &&
                                draggedItemId !== item.id
                              }
                              startEditingTitle={
                                focusedTitleDocumentId === item.document.id
                              }
                              previewOpen={
                                previewDocumentId === item.document.id
                              }
                              onDragHandlePointerDown={
                                onRowDragHandlePointerDown
                              }
                              onToggleCheckbox={onRowToggleCheckbox}
                              wrapCells={wrapCells}
                              columnWrapOverrides={columnWrapOverrides}
                              rowDensity={rowDensity}
                              onToggleSelected={onRowToggleSelected}
                              onPreview={onRowPreview}
                              onDeletedPreviewItem={onRowDeletedPreview}
                              onTitleEditStarted={onRowTitleEditStarted}
                              onOpenPage={onRowOpenPage}
                              onUpdateWidgetRowTitle={
                                canEditRows &&
                                nesting?.rows.get(item.id)?.context !== true &&
                                !databaseItemIsSourceBacked(item, sources)
                                  ? onRowUpdateWidgetTitle
                                  : undefined
                              }
                            />
                          ))}
                      {(canEdit || (canEditRows && !grouped)) && !grouped ? (
                        isWorkspaceCatalog ? (
                          <WorkspaceSourceMenuRow
                            label={newRowLabel}
                            properties={properties}
                            columnWidths={columnWidths}
                            rowDensity={rowDensity}
                            propertyValues={workspaceCreationPropertyValues}
                            actionColumnWidth={actionColumnWidth}
                          />
                        ) : canCreateItems ? (
                          <NewDatabaseRow
                            label={newRowLabel}
                            properties={properties}
                            columnWidths={columnWidths}
                            rowDensity={rowDensity}
                            disabled={isCreating}
                            isPending={isCreating}
                            onCreate={onCreateRow}
                            actionColumnWidth={actionColumnWidth}
                          />
                        ) : null
                      ) : null}
                      {cleanDefaultTable ? (
                        <DatabaseBlankDefaultRows
                          rowCount={EMPTY_DEFAULT_BLANK_ROW_COUNT}
                          actionColumnWidth={actionColumnWidth}
                        />
                      ) : null}
                      <DatabaseTableFooter
                        properties={properties}
                        items={items}
                        totalCount={totalCount}
                        constrained={constrained}
                        columnWidths={columnWidths}
                        canEdit={canEdit}
                        calculations={calculations}
                        actionColumnWidth={actionColumnWidth}
                        onCalculationChange={onCalculationChange}
                      />
                    </DatabaseTableKeyboard>
                  )}
                </>
              )}
            />
            <AlertDialog
              open={
                !removesFavoriteMembership &&
                canConfirmRemoveSelected &&
                confirmRemoveSelectedOpen
              }
              onOpenChange={(open) => {
                setConfirmRemoveSelectedOpen(open);
                if (!open) setRemoveSelectedSnapshotIds([]);
              }}
            >
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>
                    {dbText("removeSelectedRowsFromDatabaseQuestion")}
                  </AlertDialogTitle>
                  <AlertDialogDescription>
                    {dbText("removeSelectedRowsFromDatabaseDescription")}
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>{dbText("cancel")}</AlertDialogCancel>
                  <AlertDialogAction
                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    disabled={
                      removeItems.isPending || !canConfirmRemoveSelected
                    }
                    onClick={() =>
                      void removeSelectedRows(removeSelectedSnapshot)
                    }
                  >
                    {removeItems.isPending
                      ? dbText("removing")
                      : dbText("remove")}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </DatabaseTableColumnOrder.Provider>
      </DatabaseTableLayout.Provider>
    </DatabaseColumnPresentation.Provider>
  );
}

export function databaseTableShouldShowBlockingLoader(
  isLoading: boolean,
  itemCount: number,
) {
  return isLoading && itemCount === 0;
}

export function databaseViewRequiresCompleteClientDataset(args: {
  viewType: ContentDatabaseViewType;
  activeConstraintCount: number;
  grouped: boolean;
  nested?: boolean;
  tableQueryMode?: ContentDatabaseResponse["tableQueryMode"];
}) {
  return (
    args.nested === true ||
    (args.viewType === "table" && args.tableQueryMode === "client-required") ||
    (args.viewType !== "table" &&
      (args.activeConstraintCount > 0 ||
        args.grouped ||
        args.viewType === "calendar" ||
        args.viewType === "timeline"))
  );
}

function databaseToolbarIconButtonClass(active = false) {
  return cn(
    "h-7 w-7 p-0 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-45",
    active && "bg-muted text-foreground",
  );
}

type DatabaseSettingsPanel =
  | "main"
  | "source"
  | "layout"
  | "property_visibility"
  | "group"
  | "webhooks";

type PendingSourceCandidate = {
  sourceType: "mock-local" | "builder-cms" | "local-table" | "notion-database";
  sourceName: string;
  sourceTable: string;
  displayName: string;
  existingSourceId?: string;
};

type SourceNavStep =
  | { kind: "provider"; providerId: "builder" }
  | { kind: "space"; spaceId: string; spaceName: string }
  | {
      kind: "model";
      model?: BuilderCmsModelSummary;
      sourceId?: string;
      sourceName?: string;
    }
  | { kind: "addSource" }
  | { kind: "secondarySource"; sourceId: string; sourceName: string }
  | { kind: "keyConfirm"; candidate: PendingSourceCandidate }
  | { kind: "fieldPicker"; sourceId: string; sourceName: string }
  | { kind: "github" };

type SourceNavRequest = { id: number; stack: SourceNavStep[] };

const BUILDER_TITLE = {
  text: "Builder",
  icon: <BuilderLogoMark className="size-3.5 shrink-0" />,
};

function sourceNavTitle(
  stack: SourceNavStep[],
  sources: ContentDatabaseSource[],
): { text: string; icon?: ReactNode } {
  const top = stack.slice(-1).pop();
  if (!top) return { text: dbText("sources") };
  if (top.kind === "provider") return BUILDER_TITLE;
  if (top.kind === "space") return { text: top.spaceName };
  if (top.kind === "addSource") return { text: dbText("addASource") };
  if (top.kind === "secondarySource") {
    const sourceType = sources.find(
      (item) => item.id === top.sourceId,
    )?.sourceType;
    if (sourceType === "builder-cms") return BUILDER_TITLE;
    if (sourceType === "notion-database") {
      return {
        text: "Notion",
        icon: <NotionLogoMark className="size-3.5 shrink-0" />,
      };
    }
    return { text: top.sourceName };
  }
  if (top.kind === "keyConfirm") {
    return { text: dbText("matchExistingItemsToDetails") };
  }
  if (top.kind === "fieldPicker")
    return { text: dbText("sourceChooseDetails") };
  if (top.kind === "github") {
    return {
      text: "GitHub",
      icon: <IconBrandGithub className="size-3.5 shrink-0" aria-hidden />,
    };
  }
  if (top.sourceId) return BUILDER_TITLE;
  return { text: top.model?.displayName ?? top.sourceName ?? "Builder" };
}

function DatabaseSettingsPanelSheet({
  container,
  open,
  triggerRef,
  panel,
  databaseId,
  documentId,
  isFilesDatabase,
  githubPlace,
  canEdit,
  canManage,
  activeView,
  properties,
  items,
  source,
  sources,
  hiddenCount,
  groupIds,
  subItems,
  dependencies,
  onClose,
  onPanelChange,
  onAttachBuilderSource,
  onFederateSource,
  onChangeSourceRole,
  onDisconnectSecondary,
  onRefreshSource,
  onHydrateBuilderBodies,
  onSourceUnlinked,
  onReviewBuilderUpdate,
  onSetBuilderLiveWrites,
  sourceActionPending,
  sourcePendingOperations,
  preserveSourceNavigationOnClose,
  sourceNavRequest,
  onViewTypeChange,
  onWrapCellsChange,
  onOpenPagesInChange,
  onFormQuestionsChange,
  editingListRows,
  onItemLayoutChange,
  onEditListRows,
  onPropertyHiddenChange,
  onPropertiesHiddenChange,
  onGroupByChange,
  onHideEmptyGroupsChange,
  onGroupsCollapsedChange,
}: {
  container?: HTMLElement | null;
  open: boolean;
  triggerRef: { current: HTMLButtonElement | null };
  panel: DatabaseSettingsPanel;
  databaseId: string;
  documentId: string;
  isFilesDatabase: boolean;
  githubPlace: GitHubCollectionPlace;
  canEdit: boolean;
  canManage: boolean;
  activeView: ContentDatabaseView;
  properties: DocumentProperty[];
  items: ContentDatabaseItem[];
  source: ContentDatabaseSource | null;
  sources: ContentDatabaseSource[];
  hiddenCount: number;
  groupIds: string[];
  subItems: DatabaseSubItemsSetting | null;
  dependencies: DatabaseSubItemsSetting | null;
  onClose: () => void;
  onPanelChange: (panel: DatabaseSettingsPanel) => void;
  onAttachBuilderSource: (
    model: BuilderCmsModelSummary,
    relationshipMode?: "items" | "details",
  ) => Promise<ContentDatabaseSourceAttachmentResult | null>;
  onFederateSource: (
    candidate: PendingSourceCandidate,
    join: ContentDatabaseSourceJoinRequest,
  ) => Promise<ContentDatabaseSourceAttachmentResult | null>;
  onChangeSourceRole: (
    sourceId: string,
    relationshipMode: "items" | "details",
    join?: ContentDatabaseSourceJoinRequest,
  ) => Promise<ContentDatabaseResponsePayload | null>;
  onDisconnectSecondary: (sourceId: string) => void;
  onRefreshSource: (sourceId?: string) => void;
  onHydrateBuilderBodies: (sourceId: string) => void;
  onSourceUnlinked: (sourceId: string) => void;
  onReviewBuilderUpdate: (sourceId: string) => void;
  onSetBuilderLiveWrites: (settings: BuilderSourceWriteSettingsInput) => void;
  sourceActionPending: boolean;
  sourcePendingOperations: DatabaseSourcePendingOperations;
  preserveSourceNavigationOnClose: boolean;
  sourceNavRequest: SourceNavRequest | null;
  onViewTypeChange: (type: ContentDatabaseViewType) => void;
  onWrapCellsChange: (wrapCells: boolean) => void;
  onOpenPagesInChange: (openPagesIn: ContentDatabaseOpenPagesIn) => void;
  onFormQuestionsChange: (formQuestions: ContentDatabaseFormQuestion[]) => void;
  editingListRows: boolean;
  onItemLayoutChange: (itemLayout: ContentDatabaseItemLayout | null) => void;
  onEditListRows: () => void;
  onPropertyHiddenChange: (propertyId: string, hidden: boolean) => void;
  onPropertiesHiddenChange: (propertyIds: string[], hidden: boolean) => void;
  onGroupByChange: (propertyId: string | null) => void;
  onHideEmptyGroupsChange: (hideEmptyGroups: boolean) => void;
  onGroupsCollapsedChange: (groupIds: string[], collapsed: boolean) => void;
}) {
  const t = useT();
  const queryClient = useQueryClient();
  const [sourceNavStack, setSourceNavStack] = useState<SourceNavStep[]>([]);
  const sourceNavTop = sourceNavStack[sourceNavStack.length - 1];
  const previewModel =
    sourceNavTop?.kind === "model" ? (sourceNavTop.model ?? null) : null;
  const previewFieldPaths = useMemo(
    () => previewModel?.fields.map((field) => field.name),
    [previewModel],
  );
  const previewAlreadyAttached = previewModel
    ? Boolean(
        databaseAttachedBuilderSource(sources, source, {
          modelName: previewModel.name,
        }),
      )
    : false;
  const builderAttachPreview = useBuilderCmsAttachPreview({
    documentId,
    sourceTable: previewModel?.name ?? null,
    fieldPaths: previewFieldPaths,
    enabled:
      open &&
      panel === "source" &&
      canEdit &&
      Boolean(previewModel) &&
      !previewAlreadyAttached,
  });
  useEffect(() => {
    if (!sourceActionPending || !builderAttachPreview.data) return;
    writeBuilderAttachPreviewToCache(
      queryClient,
      documentId,
      builderAttachPreview.data,
    );
  }, [builderAttachPreview.data, documentId, queryClient, sourceActionPending]);
  useEffect(() => {
    if (panel !== "source" || (!open && !preserveSourceNavigationOnClose)) {
      setSourceNavStack([]);
    }
  }, [open, panel, preserveSourceNavigationOnClose]);
  // Runs after the reset above, so a request that opens the sheet keeps its page.
  useEffect(() => {
    if (sourceNavRequest) setSourceNavStack(sourceNavRequest.stack);
  }, [sourceNavRequest]);

  const title =
    panel === "source"
      ? sourceNavTitle(sourceNavStack, sources)
      : {
          text:
            panel === "main"
              ? "Collection settings"
              : panel === "webhooks"
                ? t("databaseWebhooks.title")
                : databaseSettingsPanelTitle(panel),
        };

  const handleBack = () => {
    if (panel === "source" && sourceNavStack.length > 0) {
      setSourceNavStack((stack) => stack.slice(0, -1));
      return;
    }
    onPanelChange("main");
  };

  return (
    <Sheet
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
      modal={false}
    >
      <SheetContent
        side="right"
        container={container}
        showOverlay={false}
        showClose={false}
        aria-describedby={undefined}
        className="bottom-0 top-12 z-40 flex h-auto w-[320px] max-w-[calc(100%-1rem)] flex-col gap-0 p-0 sm:max-w-[calc(100%-1rem)]"
        onInteractOutside={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          const activeElement = window.document.activeElement;
          if (
            activeElement instanceof HTMLElement &&
            activeElement !== window.document.body &&
            activeElement !== container &&
            event.target instanceof HTMLElement &&
            !event.target.contains(activeElement)
          ) {
            return;
          }
          triggerRef.current?.focus();
        }}
        onClick={(event) => event.stopPropagation()}
        onPointerDown={(event) => event.stopPropagation()}
      >
        <div className="flex h-11 shrink-0 items-center gap-2 border-b border-border/70 px-3">
          {panel === "main" ? null : (
            <button
              type="button"
              aria-label="Back"
              className="flex size-7 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              onClick={handleBack}
            >
              <IconArrowLeft className="size-4" />
            </button>
          )}
          <SheetTitle className="flex min-w-0 flex-1 items-center gap-1.5 text-sm font-semibold">
            {title.icon}
            <span className="min-w-0 truncate">{title.text}</span>
          </SheetTitle>
          <button
            type="button"
            aria-label={dbText("closeDatabaseSettings")}
            className="flex size-7 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            onClick={onClose}
          >
            <IconX className="size-4" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto p-3">
          {panel === "main" ? (
            <DatabaseSettingsMainPanel
              activeView={activeView}
              source={source}
              showWebhooks={canManage && !isFilesDatabase}
              sourceCount={sources.length || (source ? 1 : 0)}
              propertyCount={properties.length}
              hiddenCount={hiddenCount}
              subItems={subItems}
              dependencies={dependencies}
              onPanelChange={onPanelChange}
            />
          ) : panel === "source" ? (
            <DatabaseSettingsSourcePanel
              source={source}
              sources={sources}
              databaseId={databaseId}
              documentId={documentId}
              isFilesDatabase={isFilesDatabase}
              githubPlace={githubPlace}
              itemCount={items.length}
              canEdit={canEdit}
              canManage={canManage}
              nav={sourceNavStack}
              onNavPush={(step) =>
                setSourceNavStack((stack) => [...stack, step])
              }
              onNavReplace={setSourceNavStack}
              onAttachBuilderSource={onAttachBuilderSource}
              onFederateSource={onFederateSource}
              onChangeSourceRole={onChangeSourceRole}
              onDisconnectSecondary={(sourceId) => {
                onDisconnectSecondary(sourceId);
                setSourceNavStack([]);
              }}
              onRefreshSource={onRefreshSource}
              onHydrateBuilderBodies={onHydrateBuilderBodies}
              onSourceUnlinked={(sourceId) => {
                onSourceUnlinked(sourceId);
                setSourceNavStack([]);
              }}
              onReviewBuilderUpdate={onReviewBuilderUpdate}
              onSetBuilderLiveWrites={onSetBuilderLiveWrites}
              sourceActionPending={sourceActionPending}
              builderAttachPreviewPending={builderAttachPreview.isFetching}
              sourcePendingOperations={sourcePendingOperations}
            />
          ) : panel === "layout" ? (
            <DatabaseSettingsLayoutPanel
              activeView={activeView}
              properties={properties}
              items={items}
              editingListRows={editingListRows}
              onViewTypeChange={onViewTypeChange}
              onWrapCellsChange={onWrapCellsChange}
              onOpenPagesInChange={onOpenPagesInChange}
              onFormQuestionsChange={onFormQuestionsChange}
              onItemLayoutChange={onItemLayoutChange}
              onEditListRows={onEditListRows}
            />
          ) : panel === "property_visibility" ? (
            <DatabaseSettingsPropertyVisibilityPanel
              documentId={documentId}
              databaseId={databaseId}
              properties={properties}
              activeView={activeView}
              items={items}
              source={source}
              sources={sources}
              hiddenCount={hiddenCount}
              onPropertyHiddenChange={onPropertyHiddenChange}
              onPropertiesHiddenChange={onPropertiesHiddenChange}
            />
          ) : panel === "group" ? (
            <DatabaseSettingsGroupPanel
              activeView={activeView}
              properties={properties}
              groupIds={groupIds}
              onGroupByChange={onGroupByChange}
              onHideEmptyGroupsChange={onHideEmptyGroupsChange}
              onGroupsCollapsedChange={onGroupsCollapsedChange}
            />
          ) : (
            <DatabaseWebhooksPanel
              databaseId={databaseId}
              canManage={canManage}
            />
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function databaseSettingsPanelTitle(panel: DatabaseSettingsPanel) {
  if (panel === "source") return "Source";
  if (panel === "layout") return "Layout";
  if (panel === "property_visibility") return "Property visibility";
  if (panel === "group") return "Group";
  return "Collection settings";
}

type DatabaseSubItemsSetting = {
  checked: boolean;
  disabled: boolean;
  onCheckedChange: (nested: boolean) => void;
};

function DatabaseSettingsMainPanel({
  activeView,
  source,
  showWebhooks,
  sourceCount,
  propertyCount,
  hiddenCount,
  subItems,
  dependencies,
  onPanelChange,
}: {
  activeView: ContentDatabaseView;
  source: ContentDatabaseSource | null;
  showWebhooks: boolean;
  sourceCount: number;
  propertyCount: number;
  hiddenCount: number;
  subItems: DatabaseSubItemsSetting | null;
  dependencies: DatabaseSubItemsSetting | null;
  onPanelChange: (panel: DatabaseSettingsPanel) => void;
}) {
  const t = useT();
  const groupLabel = activeView.groupByPropertyId ? "On" : "";
  const sourceBadgeCount = databaseSourceChangeSetsAreComplete(source)
    ? builderReviewableChangeSets(source).length
    : undefined;
  return (
    <div className="grid gap-3">
      <div className="flex h-9 items-center gap-2 rounded-md border border-border bg-background px-2">
        {databaseViewIconElement(
          activeView.type,
          "size-4 text-muted-foreground",
        )}
        <Input
          value={activeView.name}
          readOnly
          aria-label={dbText("viewName")}
          className="h-7 border-0 bg-transparent px-0 text-sm shadow-none focus-visible:ring-0"
        />
      </div>
      <div className="grid gap-1">
        <DatabaseSettingsRow
          icon={<IconPlugConnected className="size-4" />}
          label="Sources"
          value={sourceCount > 0 ? `${sourceCount} connected` : "None"}
          badgeCount={sourceBadgeCount}
          onClick={() => onPanelChange("source")}
        />
        <DatabaseSettingsRow
          icon={databaseViewIconElement(activeView.type)}
          label="Layout"
          value={databaseViewDefaultName(activeView.type)}
          onClick={() => onPanelChange("layout")}
        />
        <DatabaseSettingsRow
          icon={<IconEye className="size-4" />}
          label={dbText("propertyVisibility")}
          value={propertyCount > 0 ? String(propertyCount - hiddenCount) : ""}
          onClick={() => onPanelChange("property_visibility")}
        />
        <DatabaseSettingsRow
          icon={<IconLayoutKanban className="size-4" />}
          label="Group"
          value={groupLabel}
          onClick={() => onPanelChange("group")}
        />
        {showWebhooks ? (
          <DatabaseSettingsRow
            icon={<IconWebhook className="size-4" />}
            label={t("databaseWebhooks.title")}
            onClick={() => onPanelChange("webhooks")}
          />
        ) : null}
        {subItems ? (
          <DatabaseSettingsSwitch
            label={dbText("subItems")}
            checked={subItems.checked}
            disabled={subItems.disabled}
            onCheckedChange={subItems.onCheckedChange}
          />
        ) : null}
        {dependencies ? (
          <DatabaseSettingsSwitch
            label={dbText("dependencies")}
            checked={dependencies.checked}
            disabled={dependencies.disabled}
            onCheckedChange={dependencies.onCheckedChange}
          />
        ) : null}
      </div>
    </div>
  );
}

export function builderReviewableChangeSets(
  source: ContentDatabaseSource | null,
) {
  if (source?.sourceType !== "builder-cms") return [];
  return source.changeSets.filter(
    (changeSet) =>
      changeSet.direction === "outbound" &&
      !changeSet.executions.some(
        (execution) => execution.state === "succeeded",
      ) &&
      (changeSet.state === "pending_push" ||
        changeSet.state === "staged_revision" ||
        changeSet.state === "approved"),
  );
}

export function databaseActiveBuilderReview(args: {
  prepared: ContentDatabaseSourceReviewPayload | null;
  complete: ContentDatabaseSourceReviewPayload | null;
  page: ContentDatabaseSourceReviewPayload | null;
  open: boolean;
}) {
  return (
    args.prepared ?? (args.open ? (args.complete ?? args.page) : args.page)
  );
}

export function databaseSourceChangeSetsAreComplete(
  source: ContentDatabaseSource | null,
) {
  return source?.projection?.changeSets !== "page";
}

function sourceReviewRiskRank(
  risk: ContentDatabaseSourceReviewPayload["riskLevel"],
) {
  if (risk === "high") return 3;
  if (risk === "medium") return 2;
  return 1;
}

function maxSourceReviewRisk(
  current: ContentDatabaseSourceReviewPayload["riskLevel"],
  next: ContentDatabaseSourceReviewPayload["riskLevel"],
) {
  return sourceReviewRiskRank(next) > sourceReviewRiskRank(current)
    ? next
    : current;
}

export function builderReviewExecutableRows(
  review: ContentDatabaseSourceReviewPayload,
  selectedChangeSetIds: ReadonlySet<string> = new Set(
    review.rows.map((row) => row.changeSetId),
  ),
) {
  if (!review.liveWritesEnabled) return [];
  return review.rows.filter(
    (row) =>
      selectedChangeSetIds.has(row.changeSetId) &&
      row.execution?.idempotencyKey &&
      (row.execution.state === "ready" ||
        row.execution.state === "running" ||
        row.execution.state === "response_received" ||
        row.execution.state === "reconciliation_required" ||
        (row.execution.state === "failed" &&
          builderExecutionPayloadHasSuccessfulResponse(row.execution.payload))),
  );
}

function builderExecutionPayloadHasSuccessfulResponse(
  payload: Record<string, unknown>,
) {
  const response = payload.response;
  return (
    !!response &&
    typeof response === "object" &&
    !Array.isArray(response) &&
    (response as Record<string, unknown>).ok === true
  );
}

export function builderSourceLiveWriteControlState(
  source: ContentDatabaseSource | null,
) {
  const isBuilderSource = source?.sourceType === "builder-cms";
  const writeMode = builderSourceWriteMode(source);
  const enabled = writeMode !== "read_only";
  return {
    safeTarget: isBuilderSource,
    enabled,
    writeMode,
    allowPublicationTransitions:
      writeMode === "publish_updates" &&
      source?.metadata.allowPublicationTransitions === true,
    availableWriteModes: BUILDER_WRITE_MODE_OPTIONS.map(
      (option) => option.mode,
    ),
    showPublicationTransitions: writeMode === "publish_updates",
    showAction: isBuilderSource,
    actionLabel: enabled ? "Disable" : "Enable",
    description: enabled
      ? writeMode === "publish_updates"
        ? "Approved updates can write through to Builder while preserving publication state."
        : "Approved updates can create Builder autosave revisions."
      : isBuilderSource
        ? "Off by default. An administrator can choose a guarded write tier for this source."
        : "Live writes are not available for this source.",
  };
}

const BUILDER_WRITE_MODE_OPTIONS: Array<{
  mode: ContentDatabaseSourceWriteMode;
  labelKey: DatabaseMessageKey;
  descriptionKey: DatabaseMessageKey;
}> = [
  {
    mode: "read_only",
    labelKey: "readOnly",
    descriptionKey: "noBuilderWrites",
  },
  {
    mode: "stage_only",
    labelKey: "stageOnly",
    descriptionKey: "savesChangesNeverPublishes",
  },
  {
    mode: "publish_updates",
    labelKey: "publishUpdates",
    descriptionKey: "writesUpdatesToLiveEntries",
  },
];

export function buildClientBuilderReviewPayload(
  source: ContentDatabaseSource,
  changeSets: ContentDatabaseSourceChangeSet[],
): ContentDatabaseSourceReviewPayload {
  let riskLevel: ContentDatabaseSourceReviewPayload["riskLevel"] = "low";
  const riskReasons = new Set<string>();
  const rows = changeSets.map((changeSet) => {
    riskLevel = maxSourceReviewRisk(riskLevel, changeSet.riskLevel);
    changeSet.riskReasons.forEach((reason) => riskReasons.add(reason));
    if (changeSet.conflictState === "source_changed") {
      riskLevel = maxSourceReviewRisk(riskLevel, "medium");
      riskReasons.add("source changed");
    }
    const sourceRow =
      source.rows.find(
        (row) =>
          row.documentId === changeSet.documentId ||
          row.databaseItemId === changeSet.databaseItemId,
      ) ?? null;
    const latestExecution =
      changeSet.executions[changeSet.executions.length - 1] ?? null;
    const titleChange = changeSet.fieldChanges.find(
      (field) => field.localFieldKey === "title",
    );
    const proposedTitle = titleChange?.proposedValue;
    const effect = resolveBuilderCmsWriteEffect({ source, changeSet });

    return {
      changeSetId: changeSet.id,
      databaseItemId: changeSet.databaseItemId,
      documentId: changeSet.documentId,
      title:
        typeof proposedTitle === "string" && proposedTitle.trim()
          ? proposedTitle
          : sourceRow?.sourceDisplayKey || "Untitled",
      targetEntryId:
        effect === "create_draft" ? null : (sourceRow?.sourceRowId ?? null),
      fieldChanges: changeSet.fieldChanges,
      bodyChange: changeSet.bodyChange,
      riskLevel: changeSet.riskLevel,
      riskReasons: changeSet.riskReasons,
      conflictState: changeSet.conflictState,
      stagedPublicationTransition: changeSet.stagedPublicationTransition,
      effect,
      execution: latestExecution,
    };
  });
  const statuses = rows
    .map((row) => builderExecutionDryRunStatus(row.execution?.payload ?? {}))
    .filter(
      (
        status,
      ): status is {
        status: "validated" | "stale" | "blocked";
        validatedAt: string | null;
      } => !!status,
    );
  const executionStates = rows
    .map((row) => row.execution?.state)
    .filter(Boolean);
  const hasExecutionEvidence =
    statuses.length > 0 || executionStates.length > 0;
  const resultStatus =
    executionStates.length > 0 &&
    executionStates.every((state) => state === "succeeded")
      ? "succeeded"
      : executionStates.includes("reconciliation_required") ||
          executionStates.includes("response_received")
        ? "reconciliation_required"
        : executionStates.includes("failed")
          ? "failed"
          : executionStates.includes("running")
            ? "running"
            : statuses.some((status) => status.status === "stale")
              ? "stale"
              : statuses.some((status) => status.status === "blocked")
                ? "blocked"
                : statuses.some((status) => status.status === "validated")
                  ? "validated"
                  : source.capabilities.liveWritesEnabled
                    ? "validated"
                    : "write_disabled";

  return {
    summary:
      rows.length === 1
        ? "1 Builder row has changes ready to review."
        : `${rows.length} Builder rows have changes ready to review.`,
    sourceName: source.sourceName,
    sourceTable: source.sourceTable,
    pushMode: source.metadata.pushMode ?? "autosave",
    dryRunOnly: !source.capabilities.liveWritesEnabled,
    liveWritesEnabled: source.capabilities.liveWritesEnabled,
    riskLevel,
    riskReasons: Array.from(riskReasons),
    rows,
    result: {
      status: resultStatus,
      message:
        resultStatus === "succeeded"
          ? "Pushed to Builder and reconciled locally."
          : resultStatus === "failed"
            ? "Builder push failed. The change remains retryable."
            : resultStatus === "reconciliation_required"
              ? "Builder reconciliation is required. Do not retry this write."
              : resultStatus === "running"
                ? "Builder push is running."
                : resultStatus === "validated"
                  ? source.capabilities.liveWritesEnabled
                    ? hasExecutionEvidence
                      ? "Push checked successfully. Ready to send to Builder."
                      : "Ready to send to Builder."
                    : "Push checked successfully. Nothing was sent to Builder."
                  : resultStatus === "blocked"
                    ? "Push needs attention before anything can be sent to Builder."
                    : resultStatus === "stale"
                      ? "Push needs a fresh review because the plan changed."
                      : "Builder writes are off in this local build. Push will check the update only.",
    },
  };
}

export function DatabaseSettingsSourcePanel({
  source,
  sources,
  databaseId,
  documentId,
  isFilesDatabase,
  githubPlace,
  itemCount,
  canEdit,
  canManage,
  nav,
  onNavPush,
  onNavReplace,
  onAttachBuilderSource,
  onFederateSource,
  onChangeSourceRole,
  onDisconnectSecondary,
  onRefreshSource,
  onHydrateBuilderBodies,
  onSourceUnlinked,
  onReviewBuilderUpdate,
  onSetBuilderLiveWrites,
  sourceActionPending,
  builderAttachPreviewPending,
  sourcePendingOperations,
}: {
  source: ContentDatabaseSource | null;
  sources: ContentDatabaseSource[];
  databaseId: string;
  documentId: string;
  isFilesDatabase: boolean;
  githubPlace: GitHubCollectionPlace;
  itemCount: number;
  canEdit: boolean;
  canManage: boolean;
  nav: SourceNavStep[];
  onNavPush: (step: SourceNavStep) => void;
  onNavReplace: (stack: SourceNavStep[]) => void;
  onAttachBuilderSource: (
    model: BuilderCmsModelSummary,
    relationshipMode?: "items" | "details",
  ) => Promise<ContentDatabaseSourceAttachmentResult | null>;
  onFederateSource: (
    candidate: PendingSourceCandidate,
    join: ContentDatabaseSourceJoinRequest,
  ) => Promise<ContentDatabaseSourceAttachmentResult | null>;
  onChangeSourceRole: (
    sourceId: string,
    relationshipMode: "items" | "details",
    join?: ContentDatabaseSourceJoinRequest,
  ) => Promise<ContentDatabaseResponsePayload | null>;
  onDisconnectSecondary: (sourceId: string) => void;
  onRefreshSource: (sourceId?: string) => void;
  onHydrateBuilderBodies: (sourceId: string) => void;
  onSourceUnlinked: (sourceId: string) => void;
  onReviewBuilderUpdate: (sourceId: string) => void;
  onSetBuilderLiveWrites: (settings: BuilderSourceWriteSettingsInput) => void;
  sourceActionPending: boolean;
  builderAttachPreviewPending: boolean;
  sourcePendingOperations: DatabaseSourcePendingOperations;
}) {
  const navigate = useNavigate();
  const builderSources = databaseAttachedBuilderSources(sources, source);
  const builderStatus = useBuilderStatus();
  const builderAttachPending =
    sourceActionPending || builderAttachPreviewPending;
  const builderConfigured = builderStatus.status?.configured === true;
  const builderModelsQuery = useBuilderCmsModels(builderConfigured);
  const builderOrgName = builderStatus.status?.orgName ?? null;
  const builderSpaces =
    builderStatus.status?.spaces && builderStatus.status.spaces.length > 0
      ? builderStatus.status.spaces
      : builderOrgName
        ? [{ id: "builder-space", name: builderOrgName }]
        : [{ id: "builder-space", name: dbText("builderSpace") }];
  const builderSpaceLabel = builderSpaces[0]?.name ?? builderOrgName;
  const connect = useBuilderConnectFlow({
    provisionAccount: true,
    trackingSource: "database_source_panel",
    onConnected: () => {
      void builderStatus.refetch();
    },
  });
  const top = nav[nav.length - 1];
  const builderDetailsPanel = (detailsSource: ContentDatabaseSource) => (
    <BuilderDetailsSourcePanel
      source={detailsSource}
      documentId={documentId}
      canEdit={canEdit}
      pageCount={itemCount}
      syncPending={sourcePendingOperations.refreshSourceId === detailsSource.id}
      syncDisabled={
        sourcePendingOperations.refresh ||
        databaseSourceOperationIsPending(
          sourcePendingOperations,
          detailsSource.id,
          ["changeRole", "refresh", "disconnect"],
        )
      }
      rolePending={sourceActionPending}
      onSyncNow={() => onRefreshSource(detailsSource.id)}
      onChooseDetails={() =>
        onNavPush({
          kind: "fieldPicker",
          sourceId: detailsSource.id,
          sourceName: detailsSource.sourceName,
        })
      }
      onAddAsItems={async () => {
        const result = await onChangeSourceRole(detailsSource.id, "items");
        if (result) onNavReplace([]);
      }}
      onUnlinked={() => onSourceUnlinked(detailsSource.id)}
    />
  );

  if (!top) {
    return (
      <SourcesListView
        source={source}
        sources={sources}
        builderConfigured={builderConfigured}
        builderSpaceLabel={builderSpaceLabel}
        reviewableCount={
          builderSources.every(databaseSourceChangeSetsAreComplete)
            ? builderSources.reduce(
                (total, candidate) =>
                  total + builderReviewableChangeSets(candidate).length,
                0,
              )
            : undefined
        }
        onOpenBuilder={(builderSource) =>
          onNavPush(
            builderSource
              ? {
                  kind: "model",
                  sourceId: builderSource.id,
                  sourceName: builderSource.sourceName,
                }
              : { kind: "provider", providerId: "builder" },
          )
        }
        onOpenNotion={() => onNavPush({ kind: "addSource" })}
        onOpenLocalFolder={() =>
          navigate(`/local-files?databaseId=${databaseId}`)
        }
        showLocalFolder={isFilesDatabase}
        githubPlace={githubPlace}
        onOpenGitHubStep={() => onNavPush({ kind: "github" })}
        onOpenSecondary={(secondary) =>
          onNavPush({
            kind: "secondarySource",
            sourceId: secondary.id,
            sourceName: secondary.sourceName,
          })
        }
        onAddSource={() => onNavPush({ kind: "addSource" })}
      />
    );
  }

  if (top.kind === "github") {
    return (
      <GitHubSourcePanel
        place={githubPlace}
        sources={sources.length > 0 ? sources : source ? [source] : []}
        onUnlinked={() => onNavReplace([])}
      />
    );
  }

  if (top.kind === "addSource") {
    return (
      <AddSourceView
        excludeDatabaseIds={[
          documentId,
          ...(source?.databaseId ? [source.databaseId] : []),
          ...sources
            .filter((item) => item.sourceType === "local-table")
            .map((item) => item.sourceTable),
        ]}
        canEdit={canEdit}
        onPickLocalTable={(table) =>
          onNavPush({
            kind: "keyConfirm",
            candidate: {
              sourceType: "local-table",
              sourceName: table.title,
              sourceTable: table.databaseId,
              displayName: table.title,
            },
          })
        }
        onPickNotionDatabase={(notionSource) =>
          onNavPush({
            kind: "keyConfirm",
            candidate: {
              sourceType: "notion-database",
              sourceName: notionSource.name,
              sourceTable: notionSource.id,
              displayName: notionSource.name,
            },
          })
        }
      />
    );
  }

  if (top.kind === "secondarySource") {
    const secondary = sources.find((item) => item.id === top.sourceId) ?? null;
    const chooseDetails = () =>
      secondary
        ? onNavPush({
            kind: "fieldPicker",
            sourceId: secondary.id,
            sourceName: secondary.sourceName,
          })
        : undefined;
    if (secondary?.sourceType === "notion-database") {
      return (
        <NotionDetailsSourcePanel
          source={secondary}
          documentId={documentId}
          canEdit={canEdit}
          pageCount={itemCount}
          rolePending={sourceActionPending}
          onChooseDetails={chooseDetails}
          onUnlinked={() => onSourceUnlinked(secondary.id)}
        />
      );
    }
    if (
      secondary?.sourceType === "builder-cms" &&
      sourceAddsDetails(secondary)
    ) {
      return builderDetailsPanel(secondary);
    }
    return (
      <SecondarySourceLeaf
        source={secondary}
        canEdit={canEdit}
        pending={sourceActionPending}
        onAddDetails={() => {
          if (
            !secondary ||
            secondary.sourceType === "local-folder" ||
            secondary.sourceType === "github" ||
            secondary.sourceType === "github-pull-requests"
          )
            return;
          onNavPush({
            kind: "keyConfirm",
            candidate: {
              sourceType: secondary.sourceType,
              sourceName: secondary.sourceName,
              sourceTable: secondary.sourceTable,
              displayName: secondary.sourceName,
              existingSourceId: secondary.id,
            },
          });
        }}
        onAddItems={async () => {
          if (!secondary) return;
          const result = await onChangeSourceRole(secondary.id, "items");
          if (result) onNavReplace([]);
        }}
        onChooseFields={chooseDetails}
        onDisconnect={() => onDisconnectSecondary(top.sourceId)}
        documentId={documentId}
        pageCount={itemCount}
        onUnlinked={() => onSourceUnlinked(top.sourceId)}
      />
    );
  }

  if (top.kind === "keyConfirm") {
    return (
      <CanonicalKeyConfirmView
        documentId={documentId}
        candidate={top.candidate}
        canEdit={canEdit}
        pending={sourceActionPending}
        onCommit={async (join) => {
          const result = top.candidate.existingSourceId
            ? await onChangeSourceRole(
                top.candidate.existingSourceId,
                "details",
                join,
              )
            : await onFederateSource(top.candidate, join);
          if (!result) return;
          if ("responseProjection" in result) {
            throw new Error(
              "Detail-source attachment returned an item-source acknowledgement.",
            );
          }
          const detailsSource = findDetailsSource(result, top.candidate);
          onNavReplace(
            detailsSource
              ? [
                  {
                    kind: "fieldPicker",
                    sourceId: detailsSource.id,
                    sourceName: detailsSource.sourceName,
                  },
                ]
              : [],
          );
        }}
      />
    );
  }

  if (top.kind === "fieldPicker") {
    const pickerSource =
      sources.find((item) => item.id === top.sourceId) ?? null;
    return (
      <SourceDetailsFieldPicker
        documentId={documentId}
        source={pickerSource}
        canEdit={canEdit}
        pending={sourceActionPending}
        onDone={() => onNavReplace([])}
      />
    );
  }

  if (top.kind === "provider") {
    if (!builderConfigured) {
      if (!builderStatus.status && builderStatus.loading) {
        return (
          <div className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
            <Spinner className="size-3.5" />
            {dbText("checkingBuilderConnection")}
          </div>
        );
      }
      return (
        <div className="grid min-w-0 gap-3">
          <div className="min-w-0 break-words text-xs text-muted-foreground">
            {dbText("connectYourBuilderAccountToBrowseItsSpaces")}
          </div>
          <div>
            <BuilderConnectPopover flow={connect}>
              <Button
                type="button"
                size="sm"
                disabled={!canEdit || connect.connecting}
              >
                {connect.connecting ? (
                  <Spinner className="mr-1.5 size-3.5" />
                ) : (
                  <IconExternalLink className="mr-1.5 size-3.5" />
                )}
                Use Builder.io
              </Button>
            </BuilderConnectPopover>
          </div>
        </div>
      );
    }
    return (
      <div className="grid min-w-0 gap-1.5">
        {builderSpaces.map((space) => (
          <DatabaseSettingsRow
            key={space.id}
            icon={<IconLayoutGrid className="size-4" />}
            label={space.name}
            onClick={() =>
              onNavPush({
                kind: "space",
                spaceId: space.id,
                spaceName: space.name,
              })
            }
          />
        ))}
      </div>
    );
  }

  if (top.kind === "space") {
    return (
      <BuilderSpaceModelsView
        attachedModelNames={databaseAttachedBuilderModelNames(sources, source)}
        modelsQuery={builderModelsQuery}
        onOpenModel={(model) => {
          const attached = databaseAttachedBuilderSource(sources, source, {
            modelName: model.name,
          });
          onNavPush({ kind: "model", model, sourceId: attached?.id });
        }}
      />
    );
  }

  const model = top.model;
  const selectedBuilderSource = databaseAttachedBuilderSource(sources, source, {
    sourceId: top.sourceId,
    modelName: model?.name,
  });

  if (!selectedBuilderSource) {
    if (!model) return null;
    return (
      <div className="grid min-w-0 gap-3">
        <div className="grid min-w-0 gap-1.5 rounded-lg border border-border bg-background p-3 text-sm">
          <div className="truncate font-medium" title={model.displayName}>
            {model.displayName}
          </div>
          <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
            <span className="rounded border border-border px-1.5 py-0.5">
              {model.name}
            </span>
            <span className="rounded border border-border px-1.5 py-0.5">
              {model.fields.length} fields
            </span>
            <span className="rounded border border-border px-1.5 py-0.5">
              read-only
            </span>
          </div>
        </div>
        {sources.length > 0 || source ? (
          <SourceRelationshipChoice
            documentId={documentId}
            candidate={{
              sourceType: "builder-cms",
              sourceName: model.displayName,
              sourceTable: model.name,
              displayName: model.displayName,
            }}
            canEdit={canEdit}
            pending={builderAttachPending}
            onAddDetails={() =>
              onNavPush({
                kind: "keyConfirm",
                candidate: {
                  sourceType: "builder-cms",
                  sourceName: model.displayName,
                  sourceTable: model.name,
                  displayName: model.displayName,
                },
              })
            }
            onAddItems={async () => {
              const result = await onAttachBuilderSource(model, "items");
              if (result) onNavReplace([]);
            }}
          />
        ) : (
          <div>
            <Button
              type="button"
              size="sm"
              disabled={!canEdit || builderAttachPending}
              onClick={async () => {
                const result = await onAttachBuilderSource(model);
                if (result) onNavReplace([]);
              }}
            >
              {builderAttachPending ? (
                <Spinner className="mr-1.5 size-3.5" />
              ) : (
                <IconPlugConnected className="mr-1.5 size-3.5" />
              )}
              Attach
            </Button>
          </div>
        )}
      </div>
    );
  }

  if (sourceAddsDetails(selectedBuilderSource)) {
    return builderDetailsPanel(selectedBuilderSource);
  }

  const selectedSource = selectedBuilderSource;
  const selectedSourceMutationPending = databaseSourceOperationIsPending(
    sourcePendingOperations,
    selectedSource.id,
    [
      "changeRole",
      "refresh",
      "hydration",
      "disconnect",
      "review",
      "execute",
      "writeMode",
    ],
  );
  const selectedSourceReviewPending = databaseSourceOperationIsPending(
    sourcePendingOperations,
    selectedSource.id,
    ["refresh", "disconnect", "review", "execute", "writeMode"],
  );
  const selectedSourceHydrationPending = databaseSourceOperationIsPending(
    sourcePendingOperations,
    selectedSource.id,
    ["refresh", "hydration", "disconnect"],
  );
  const selectedSourceRefreshControlPending =
    sourcePendingOperations.refresh || selectedSourceMutationPending;
  const selectedSourceReviewControlPending =
    sourcePendingOperations.review ||
    sourcePendingOperations.execute ||
    selectedSourceReviewPending;
  const selectedSourceHydrationControlPending =
    sourcePendingOperations.hydration || selectedSourceHydrationPending;
  const selectedSourceRoleControlPending =
    sourcePendingOperations.changeRole || selectedSourceMutationPending;
  const selectedSourceDisconnectControlPending =
    sourcePendingOperations.disconnect || selectedSourceMutationPending;
  const builderWriteModeDisabled =
    !canManage ||
    databaseBuilderWriteModeOperationPending(
      sourcePendingOperations,
      selectedSource.id,
    );

  return (
    <BuilderSourcePanel
      source={selectedSource}
      documentId={documentId}
      canEdit={canEdit}
      pageCount={itemCount}
      knownChangeCount={
        databaseSourceChangeSetsAreComplete(selectedSource)
          ? builderReviewableChangeSets(selectedSource).length
          : null
      }
      syncPending={
        sourcePendingOperations.refreshSourceId === selectedSource.id
      }
      syncDisabled={selectedSourceRefreshControlPending}
      retryContentDisabled={selectedSourceHydrationControlPending}
      reviewDisabled={selectedSourceReviewControlPending}
      writeModeDisabled={builderWriteModeDisabled}
      roleDisabled={selectedSourceRoleControlPending}
      unlinkDisabled={selectedSourceDisconnectControlPending}
      notice={
        <BuilderRequiredFieldsCard
          documentId={documentId}
          source={selectedSource}
          canEdit={canEdit}
          pending={selectedSourceMutationPending}
        />
      }
      onSyncNow={() => onRefreshSource(selectedSource.id)}
      onRetryContent={() => onHydrateBuilderBodies(selectedSource.id)}
      onReview={() => onReviewBuilderUpdate(selectedSource.id)}
      onSetWriteMode={onSetBuilderLiveWrites}
      onAddDetailsInstead={
        sources.some(
          (item) => item.id !== selectedSource.id && !sourceAddsDetails(item),
        )
          ? () =>
              onNavPush({
                kind: "keyConfirm",
                candidate: {
                  sourceType: "builder-cms",
                  sourceName: selectedSource.sourceName,
                  sourceTable: selectedSource.sourceTable,
                  displayName: selectedSource.sourceName,
                  existingSourceId: selectedSource.id,
                },
              })
          : undefined
      }
      onUnlinked={() => onSourceUnlinked(selectedSource.id)}
    />
  );
}

/** Opens a pull request collection's search on GitHub, when it follows one. */
function pullRequestSearchOpener(source: ContentDatabaseSource) {
  const url =
    source.sourceType === GITHUB_PULL_REQUESTS_SOURCE_TYPE
      ? source.metadata.githubPullRequests?.searchUrl
      : null;
  return url
    ? () => window.open(url, "_blank", "noopener,noreferrer")
    : undefined;
}

export function SourcesListView({
  source,
  sources,
  builderConfigured,
  builderSpaceLabel,
  reviewableCount,
  onOpenBuilder,
  onOpenNotion,
  onOpenLocalFolder,
  showLocalFolder,
  githubPlace,
  onOpenGitHubStep,
  onOpenSecondary,
  onAddSource,
}: {
  source: ContentDatabaseSource | null;
  sources: ContentDatabaseSource[];
  builderConfigured: boolean;
  builderSpaceLabel: string | null;
  reviewableCount?: number;
  onOpenBuilder: (source?: ContentDatabaseSource) => void;
  onOpenNotion: () => void;
  onOpenLocalFolder: () => void;
  showLocalFolder: boolean;
  githubPlace: GitHubCollectionPlace;
  /** Opens the GitHub step: the linked folder, or why one can't link here. */
  onOpenGitHubStep: () => void;
  onOpenSecondary: (source: ContentDatabaseSource) => void;
  onAddSource: () => void;
}) {
  const t = useT();
  const isBuilderSource = source?.sourceType === "builder-cms";
  const connectedSources =
    sources.length > 0 ? sources : source ? [source] : [];
  const github = useGitHubSourcesRow(
    githubPlace,
    connectedSources,
    onOpenGitHubStep,
  );
  const githubSource =
    github.availability.kind === "linked"
      ? github.availability.source
      : undefined;
  // A GitHub folder is the collection's whole content, so other apps
  // explain that instead of leading to a refusal.
  const lockedByGitHub = githubSource
    ? dbText("githubRowUnavailableWhileLinked")
    : undefined;
  const followsPullRequests = connectedSources.some(
    (connected) => connected.sourceType === GITHUB_PULL_REQUESTS_SOURCE_TYPE,
  );
  return (
    <div className="grid min-w-0 gap-4">
      {connectedSources.length === 0 ? (
        <div className="min-w-0 break-words text-xs text-muted-foreground">
          {dbText("thisDatabaseIsLocalConnectASourceToMapIts")}
        </div>
      ) : (
        <div className="grid min-w-0 gap-1.5">
          <div className="px-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            {dbText("connectedSources")}
          </div>
          {connectedSources.map((connected, index) => (
            <DatabaseSettingsRow
              key={connected.id}
              icon={
                connected.sourceType === "builder-cms" ? (
                  <BuilderLogoMark className="size-4" />
                ) : connected.sourceType === GITHUB_SOURCE_TYPE ||
                  connected.sourceType === GITHUB_PULL_REQUESTS_SOURCE_TYPE ? (
                  <IconBrandGithub className="size-4" />
                ) : (
                  <IconLayoutGrid className="size-4" />
                )
              }
              label={
                connected.sourceType === GITHUB_SOURCE_TYPE
                  ? "GitHub"
                  : connected.sourceName
              }
              value={
                connected.sourceType === GITHUB_SOURCE_TYPE ||
                connected.sourceType === GITHUB_PULL_REQUESTS_SOURCE_TYPE
                  ? undefined
                  : sourceRoleLabel(connected, index)
              }
              description={
                connected.sourceType === GITHUB_SOURCE_TYPE
                  ? github.description
                  : connected.sourceType === GITHUB_PULL_REQUESTS_SOURCE_TYPE
                    ? connected.metadata.githubPullRequests?.problem?.message
                    : undefined
              }
              onClick={
                connected.metadata.federation?.role === "secondary"
                  ? () => onOpenSecondary(connected)
                  : connected.sourceType === "builder-cms"
                    ? () => onOpenBuilder(connected)
                    : connected.sourceType === GITHUB_SOURCE_TYPE
                      ? onOpenGitHubStep
                      : pullRequestSearchOpener(connected)
              }
              disabled={
                connected.metadata.federation?.role !== "secondary" &&
                connected.sourceType !== "builder-cms" &&
                connected.sourceType !== GITHUB_SOURCE_TYPE &&
                !pullRequestSearchOpener(connected)
              }
            />
          ))}
          {/* GitHub owns a linked folder's or pull request search's rows, so nothing joins it. */}
          {githubSource || followsPullRequests ? null : (
            <DatabaseSettingsRow
              icon={<IconPlus className="size-4" />}
              label={dbText("addAnotherSource")}
              onClick={onAddSource}
            />
          )}
        </div>
      )}
      <div className="grid min-w-0 gap-1.5">
        <div className="px-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
          Integrations
        </div>
        <DatabaseSettingsRow
          icon={<BuilderLogoMark className="size-4" />}
          label="Builder"
          value={
            isBuilderSource
              ? (builderSpaceLabel ?? "Connected")
              : builderConfigured
                ? "Connected"
                : undefined
          }
          badgeCount={reviewableCount}
          description={lockedByGitHub}
          muted={!!lockedByGitHub}
          onClick={lockedByGitHub ? onOpenGitHubStep : () => onOpenBuilder()}
        />
        <DatabaseSettingsRow
          icon={<NotionLogoMark className="size-4" />}
          label="Notion"
          value={
            connectedSources.some(
              (connected) => connected.sourceType === "notion-database",
            )
              ? dbText("connected")
              : undefined
          }
          description={lockedByGitHub}
          muted={!!lockedByGitHub}
          onClick={lockedByGitHub ? onOpenGitHubStep : onOpenNotion}
        />
        {githubSource ? null : (
          <DatabaseSettingsRow
            icon={<IconBrandGithub className="size-4" />}
            label="GitHub"
            description={github.description}
            muted={github.muted}
            onClick={github.open}
          />
        )}
        {showLocalFolder ? (
          <DatabaseSettingsRow
            icon={<IconFolder className="size-4" />}
            label={t("sidebar.localFolder")}
            onClick={onOpenLocalFolder}
          />
        ) : null}
      </div>
      <div className="grid min-w-0 gap-1.5">
        <div className="px-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
          {dbText("agentNativeApps")}
        </div>
        <DatabaseSettingsRow
          icon={<IconTimeline className="size-4" />}
          label="Analytics"
          value="Coming soon"
          disabled
        />
      </div>
    </div>
  );
}

function CanonicalKeyConfirmView({
  documentId,
  candidate,
  canEdit,
  pending,
  onCommit,
}: {
  documentId: string;
  candidate: PendingSourceCandidate;
  canEdit: boolean;
  pending: boolean;
  onCommit: (join: ContentDatabaseSourceJoinRequest) => void | Promise<void>;
}) {
  const suggestionQuery = useSuggestSourceJoinKey({
    documentId,
    candidateSourceType: candidate.sourceType,
    candidateSourceTable: candidate.sourceTable,
    enabled: true,
  });
  const suggestion: SourceJoinSuggestion | null =
    suggestionQuery.data?.suggestion ?? null;

  const [primaryFormula, setPrimaryFormula] = useState("");
  const [secondaryFormula, setSecondaryFormula] = useState("");
  const [primaryKeyField, setPrimaryKeyField] = useState("");
  const [secondaryKeyField, setSecondaryKeyField] = useState("");
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    if (suggestion && !hydrated) {
      setPrimaryFormula(suggestion.primary.normalizationFormula);
      setSecondaryFormula(suggestion.secondary.normalizationFormula);
      setPrimaryKeyField(suggestion.primary.keyField);
      setSecondaryKeyField(suggestion.secondary.keyField);
      setHydrated(true);
    }
  }, [suggestion, hydrated]);

  const previewRows = useMemo(() => {
    if (!suggestion) return [];
    return suggestion.sampleMatches.map((sample) => {
      const primaryNorm = evaluateNormalizationFormula(primaryFormula, {
        [primaryKeyField]: sample.primaryRaw,
      });
      const secondaryNorm = sample.secondaryRaw
        ? evaluateNormalizationFormula(secondaryFormula, {
            [secondaryKeyField]: sample.secondaryRaw,
          })
        : null;
      return {
        primaryRaw: sample.primaryRaw,
        normalized: primaryNorm,
        matched: primaryNorm !== null && primaryNorm === secondaryNorm,
      };
    });
  }, [
    suggestion,
    primaryFormula,
    secondaryFormula,
    primaryKeyField,
    secondaryKeyField,
  ]);

  const matchedCount = previewRows.filter((row) => row.matched).length;

  if (suggestionQuery.isLoading) {
    return (
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Spinner className="size-3.5" />
        {dbText("checkingHowTheseRecordsMatch")}
      </div>
    );
  }

  if (!suggestion) {
    return (
      <div className="min-w-0 break-words text-xs text-muted-foreground">
        {suggestionQuery.data?.message ??
          "Couldn't find a match field automatically."}
      </div>
    );
  }

  return (
    <div className="grid min-w-0 gap-3">
      <div className="grid min-w-0 gap-1.5 rounded-lg border border-border bg-background p-3 text-sm">
        <div className="truncate font-medium" title={candidate.displayName}>
          {candidate.displayName}
        </div>
        <div className="min-w-0 break-words text-xs text-muted-foreground">
          Match existing items to details. Suggested match:{" "}
          <span className="font-medium text-foreground">
            {suggestion.canonicalKey.label}
          </span>
          .
        </div>
      </div>

      <div className="grid min-w-0 gap-1.5">
        <label className="px-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
          {dbText("existingSourceNormalize")}
        </label>
        <Input
          value={primaryFormula}
          onChange={(event) => setPrimaryFormula(event.target.value)}
          disabled={!canEdit}
          className="font-mono text-xs"
        />
      </div>
      <div className="grid min-w-0 gap-1.5">
        <label className="px-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
          {dbText("newSourceNormalize")}
        </label>
        <Input
          value={secondaryFormula}
          onChange={(event) => setSecondaryFormula(event.target.value)}
          disabled={!canEdit}
          className="font-mono text-xs"
        />
      </div>

      <div className="grid min-w-0 gap-1.5 rounded-lg border border-border bg-muted/30 p-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium">{dbText("sampleMatches")}</span>
          <span className="text-muted-foreground">
            {matchedCount} of {previewRows.length} match
          </span>
        </div>
        <div className="grid min-w-0 gap-1">
          {suggestion.sampleMatches.some((sample) => sample.ambiguous) ? (
            <p className="text-xs text-muted-foreground">
              {dbText("sourceAmbiguousMatch")}
            </p>
          ) : null}
          {previewRows.map((row, index) => (
            <div
              key={index}
              className="flex min-w-0 items-center gap-1.5 text-[11px]"
            >
              {row.matched ? (
                <IconCheck className="size-3 shrink-0 text-foreground" />
              ) : (
                <IconX className="size-3 shrink-0 text-muted-foreground" />
              )}
              <span
                className="truncate text-muted-foreground"
                title={row.primaryRaw}
              >
                {row.primaryRaw}
              </span>
              <span className="shrink-0 text-muted-foreground">→</span>
              <span
                className="truncate font-medium"
                title={row.normalized ?? ""}
              >
                {row.normalized ?? "—"}
              </span>
            </div>
          ))}
        </div>
      </div>

      <Button
        type="button"
        size="sm"
        disabled={!canEdit || pending || matchedCount === 0}
        onClick={() =>
          onCommit({
            canonicalKey: suggestion.canonicalKey,
            primary: {
              keyField: primaryKeyField,
              normalizationFormula: primaryFormula,
            },
            secondary: {
              keyField: secondaryKeyField,
              normalizationFormula: secondaryFormula,
            },
          })
        }
      >
        {pending ? (
          <Spinner className="mr-1.5 size-3.5" />
        ) : (
          <IconPlugConnected className="mr-1.5 size-3.5" />
        )}
        Add details
      </Button>
    </div>
  );
}

function AddSourceView({
  excludeDatabaseIds,
  canEdit,
  onPickLocalTable,
  onPickNotionDatabase,
}: {
  excludeDatabaseIds: string[];
  canEdit: boolean;
  onPickLocalTable: (table: {
    databaseId: string;
    documentId: string;
    title: string;
  }) => void;
  onPickNotionDatabase: (source: { id: string; name: string }) => void;
}) {
  const t = useT();
  const query = useContentDatabases({ enabled: true, excludeDatabaseIds });
  const notion = useNotionDatabaseSources(true);
  const connectNotion = useConnectNotionHere(
    async () => (await notion.refetch()).data?.connected === true,
  );
  const notionConnected = notion.data?.connected === true;
  const excluded = new Set(excludeDatabaseIds);
  const tables = (query.data?.databases ?? []).filter(
    (table) => !excluded.has(table.databaseId),
  );
  return (
    <div className="grid min-w-0 gap-4">
      <div className="grid min-w-0 gap-1.5">
        <div className="px-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
          {dbText("localTables")}
        </div>
        {query.isLoading ? (
          <div className="flex items-center gap-2 px-2 text-xs text-muted-foreground">
            <Spinner className="size-3.5" />
            {dbText("loadingTables")}
          </div>
        ) : query.isError ? (
          <QueryErrorState
            compact
            onRetry={() => void query.refetch()}
            retrying={query.isFetching}
          />
        ) : tables.length === 0 ? (
          <div className="min-w-0 break-words px-2 text-xs text-muted-foreground">
            {dbText("noOtherDatabasesAvailableToAdd")}
          </div>
        ) : (
          tables.map((table) => (
            <DatabaseSettingsRow
              key={table.databaseId}
              icon={<IconLayoutGrid className="size-4" />}
              label={table.title}
              onClick={canEdit ? () => onPickLocalTable(table) : undefined}
              disabled={!canEdit}
            />
          ))
        )}
      </div>
      <div className="grid min-w-0 gap-1.5">
        <div className="px-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
          Integrations
        </div>
        <DatabaseSettingsRow
          icon={<NotionLogoMark className="size-4" />}
          label="Notion"
          value={
            notion.isLoading
              ? dbText("loadingTables")
              : notionConnected
                ? (notion.data?.workspaceName ?? "Notion")
                : t("editor.toolbar.connectNotion")
          }
          onClick={
            !notion.isLoading && !notionConnected && canEdit
              ? () => void connectNotion.start()
              : undefined
          }
          disabled={notionConnected || !canEdit || connectNotion.connecting}
        />
        {notion.data?.connected
          ? notion.data.sources.map((source) => (
              <DatabaseSettingsRow
                key={source.id}
                icon={<NotionLogoMark className="size-4" />}
                label={source.name}
                onClick={
                  canEdit ? () => onPickNotionDatabase(source) : undefined
                }
                disabled={!canEdit}
              />
            ))
          : null}
      </div>
    </div>
  );
}

function SecondarySourceLeaf({
  source,
  canEdit,
  pending,
  onAddDetails,
  onAddItems,
  onChooseFields,
  onDisconnect,
  documentId,
  pageCount,
  onUnlinked,
}: {
  source: ContentDatabaseSource | null;
  canEdit: boolean;
  pending: boolean;
  onAddDetails: () => void;
  onAddItems: () => void | Promise<void>;
  onChooseFields: () => void;
  onDisconnect: () => void;
  documentId: string;
  pageCount: number;
  onUnlinked: () => void;
}) {
  if (!source) {
    return (
      <div className="min-w-0 break-words text-xs text-muted-foreground">
        {dbText("thisSourceIsNoLongerConnected")}
      </div>
    );
  }
  const federation = source.metadata.federation;
  const fieldCount = source.fields.length;
  return (
    <div className="grid min-w-0 gap-4">
      <div className="grid min-w-0 gap-1.5 rounded-lg border border-border bg-background p-3 text-sm">
        <div className="flex min-w-0 items-center justify-between gap-2">
          <span className="truncate font-medium" title={source.sourceName}>
            {source.sourceName}
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
            <IconLock className="size-3" />
            {dbText("readOnly")}
          </span>
        </div>
        <div className="min-w-0 break-words text-xs text-muted-foreground">
          {`${sourceRoleLabel(source, 0)} · ${fieldCount} field${
            fieldCount === 1 ? "" : "s"
          }`}
          {federation?.canonicalKey?.label
            ? ` · joined on ${federation.canonicalKey.label}`
            : ""}
        </div>
      </div>
      <SourceRoleCard
        source={source}
        canAddItems={source.sourceType === "builder-cms"}
        canEdit={canEdit}
        pending={pending}
        onAddDetails={onAddDetails}
        onAddItems={onAddItems}
        onChooseFields={onChooseFields}
      />
      {federation ? (
        <div className="grid min-w-0 gap-1 rounded-lg border border-border bg-background p-3 text-xs">
          <div className="font-medium">{dbText("matchFormula")}</div>
          <code className="block min-w-0 break-words rounded bg-muted px-1.5 py-1 font-mono text-[11px]">
            {federation.normalizationFormula}
          </code>
        </div>
      ) : null}
      {source.sourceType === "builder-cms" ||
      source.sourceType === "notion-database" ? (
        canEdit ? (
          <SourceUnlinkButton
            provider={
              source.sourceType === "builder-cms" ? "builder" : "notion"
            }
            documentId={documentId}
            sourceId={source.id}
            pageCount={pageCount}
            disabled={pending}
            onUnlinked={onUnlinked}
          />
        ) : null
      ) : (
        <div className="rounded-lg border border-border bg-background p-3">
          <div className="text-xs font-medium">
            {dbText("removeThisSource")}
          </div>
          <div className="mt-0.5 break-words text-xs text-muted-foreground">
            Removes the federated columns&rsquo; link to this source. Your local
            rows and columns stay.
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline-destructive"
            className="mt-2"
            disabled={!canEdit || pending}
            onClick={onDisconnect}
          >
            {pending ? (
              <Spinner className="mr-1 size-3.5" />
            ) : (
              <IconX className="mr-1 size-3.5" />
            )}
            Remove
          </Button>
        </div>
      )}
    </div>
  );
}

function sourceAddsDetails(source: ContentDatabaseSource | null | undefined) {
  return source?.metadata.federation?.role === "secondary";
}

function sourceRoleLabel(
  source: ContentDatabaseSource | null | undefined,
  _index: number,
) {
  return sourceAddsDetails(source)
    ? dbText("addingDetails")
    : dbText("addingItems");
}

function detailsReasonText(suggestion: SourceJoinSuggestion | null) {
  if (!suggestion)
    return dbText("recommendedWhenCollectionDescribesExistingRows");
  const percent = Math.round(suggestion.confidence * 100);
  return dbText("recommendedBecauseSampledRowsMatchOn", {
    field: suggestion.canonicalKey.label,
    percent,
  });
}

function findDetailsSource(
  response: Pick<ContentDatabaseResponsePayload, "sources">,
  candidate: PendingSourceCandidate,
) {
  return (
    (response.sources ?? []).find((source) => {
      if (!sourceAddsDetails(source)) return false;
      if (candidate.existingSourceId) {
        return source.id === candidate.existingSourceId;
      }
      return (
        source.sourceType === candidate.sourceType &&
        source.sourceTable === candidate.sourceTable
      );
    }) ?? null
  );
}

function SourceRelationshipChoice({
  documentId,
  candidate,
  canEdit,
  pending,
  onAddDetails,
  onAddItems,
}: {
  documentId: string;
  candidate: PendingSourceCandidate;
  canEdit: boolean;
  pending: boolean;
  onAddDetails: () => void;
  onAddItems: () => void | Promise<void>;
}) {
  const suggestionQuery = useSuggestSourceJoinKey({
    documentId,
    candidateSourceType: candidate.sourceType,
    candidateSourceTable: candidate.sourceTable,
    enabled: true,
  });
  const suggestion = suggestionQuery.data?.suggestion ?? null;
  const detailsRecommended = Boolean(suggestion);
  return (
    <div className="grid min-w-0 gap-2">
      <button
        type="button"
        disabled={!canEdit || pending}
        className={cn(
          "grid min-w-0 gap-1 rounded-lg border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default disabled:opacity-60",
          detailsRecommended
            ? "border-foreground/30 bg-muted/30"
            : "border-border bg-background hover:bg-muted/50",
        )}
        onClick={onAddDetails}
      >
        <span className="grid min-w-0 gap-1">
          <span className="break-words text-sm font-medium leading-snug">
            {dbText("addDetailsToExistingItems")}
          </span>
          {detailsRecommended ? (
            <span className="w-fit rounded-full bg-foreground px-2 py-0.5 text-[10px] font-medium text-background">
              {dbText("recommended")}
            </span>
          ) : null}
        </span>
        <span className="break-words text-xs text-muted-foreground">
          {suggestionQuery.isLoading
            ? dbText("checkingForMatchingFields")
            : detailsReasonText(suggestion)}
        </span>
      </button>
      <button
        type="button"
        disabled={!canEdit || pending}
        className="grid min-w-0 gap-1 rounded-lg border border-border bg-background p-3 text-left transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default disabled:opacity-60"
        onClick={onAddItems}
      >
        <span className="truncate text-sm font-medium">
          {dbText("addMoreItemsToThisList")}
        </span>
        <span className="break-words text-xs text-muted-foreground">
          {dbText("bestWhenSameKindAdditionalRows")}
        </span>
      </button>
    </div>
  );
}

function SourceRoleCard({
  source,
  canAddDetails = true,
  canAddItems = true,
  canEdit,
  pending,
  onAddDetails,
  onAddItems,
  onChooseFields,
}: {
  source: ContentDatabaseSource;
  canAddDetails?: boolean;
  canAddItems?: boolean;
  canEdit: boolean;
  pending: boolean;
  onAddDetails: () => void;
  onAddItems: () => void | Promise<void>;
  onChooseFields: () => void;
}) {
  const addingDetails = sourceAddsDetails(source);
  return (
    <div className="grid min-w-0 gap-2 rounded-lg border border-border bg-background p-3">
      <div className="grid min-w-0 gap-0.5">
        <div className="text-xs font-medium">{dbText("sourceRole")}</div>
        <div className="break-words text-xs text-muted-foreground">
          {addingDetails
            ? dbText("addingDetailsMatchedOn", {
                field:
                  source.metadata.federation?.canonicalKey?.label ??
                  dbText("aField"),
              })
            : dbText("addingItemsAsRows")}
        </div>
      </div>
      <div className="flex min-w-0 flex-wrap gap-2">
        {addingDetails ? (
          <>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="text-xs"
              disabled={!canEdit || pending}
              onClick={onChooseFields}
            >
              {dbText("chooseFields")}
            </Button>
            {canAddItems ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="text-xs"
                disabled={!canEdit || pending}
                onClick={onAddItems}
              >
                {dbText("addAsItems")}
              </Button>
            ) : null}
          </>
        ) : canAddDetails ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="text-xs"
            disabled={!canEdit || pending}
            onClick={onAddDetails}
          >
            {dbText("addDetailsInstead")}
          </Button>
        ) : (
          <div className="break-words text-xs text-muted-foreground">
            {dbText("addAnotherItemSourceBeforeChangingToDetails")}
          </div>
        )}
      </div>
    </div>
  );
}

const DETAIL_FIELD_NAME_HINTS = [
  "name",
  "title",
  "bio",
  "description",
  "image",
  "photo",
  "avatar",
  "url",
  "handle",
  "email",
];

function shouldPreselectDetailField(
  field: ContentDatabaseSource["fields"][number],
) {
  const key = `${field.sourceFieldKey} ${field.sourceFieldLabel}`.toLowerCase();
  if (
    field.propertyId ||
    field.mappingType === "system" ||
    field.mappingType === "title"
  ) {
    return false;
  }
  if (/(\b|\.|_)(id|created|updated|published|rev)(\b|\.|_)/i.test(key)) {
    return false;
  }
  return DETAIL_FIELD_NAME_HINTS.some((hint) => key.includes(hint));
}

function sourceFieldIconType(
  sourceFieldType: string,
): DocumentPropertyType | "name" {
  const normalized = sourceFieldType.trim().toLowerCase();
  if (normalized === "number") return "number";
  if (normalized === "datetime" || normalized === "date") return "date";
  if (normalized === "url") return "url";
  if (normalized === "boolean" || normalized === "checkbox") return "checkbox";
  if (
    normalized === "list" ||
    normalized === "array" ||
    normalized === "tags" ||
    normalized === "multi_select"
  ) {
    return "multi_select";
  }
  return "text";
}

export function builderMissingRequiredFields(
  source: ContentDatabaseSource | null | undefined,
) {
  if (
    source?.sourceType !== "builder-cms" ||
    !isBuilderCmsWritableModel(source.sourceTable)
  ) {
    return [];
  }

  const requiredFieldKeys = new Set(
    (source.metadata.builderModelFields ?? [])
      .filter(
        (field) =>
          field.required &&
          field.name !== "title" &&
          field.name !== "blocks" &&
          field.name !== "blocksString",
      )
      .map((field) => `data.${field.name}`),
  );

  return source.fields.filter(
    (field) =>
      !field.propertyId &&
      field.mappingType !== "system" &&
      field.mappingType !== "title" &&
      requiredFieldKeys.has(field.sourceFieldKey),
  );
}

export function BuilderRequiredFieldsCard({
  documentId,
  source,
  canEdit,
  pending,
  onDone,
}: {
  documentId: string;
  source: ContentDatabaseSource;
  canEdit: boolean;
  pending: boolean;
  onDone?: () => void;
}) {
  const addRequiredFields = useMaterializeBuilderRequiredFields(documentId);
  const missingRequiredFields = builderMissingRequiredFields(source);

  if (missingRequiredFields.length === 0) return null;

  const addRequired = async () => {
    try {
      await addRequiredFields.mutateAsync({
        documentId,
        sourceId: source.id,
      });
      toast.success(dbText("publishingFieldsAdded"), {
        description: dbText("requiredBuilderFieldsReady", {
          count: missingRequiredFields.length,
        }),
      });
      onDone?.();
    } catch (error) {
      toast.error(dbText("fieldsWereNotAdded"), {
        description:
          error instanceof Error ? error.message : dbText("tryAgain"),
      });
    }
  };

  return (
    <div className="grid gap-2 rounded-lg border border-border bg-muted/30 p-3">
      <div className="text-sm font-medium">
        {dbText("requiredPublishingFields")}
      </div>
      <div className="text-xs text-muted-foreground">
        {dbText("requiredPublishingFieldsDescription", {
          fields: missingRequiredFields
            .map((field) => field.sourceFieldLabel)
            .join(", "),
        })}
      </div>
      <Button
        type="button"
        size="sm"
        className="justify-self-start"
        disabled={!canEdit || pending || addRequiredFields.isPending}
        onClick={addRequired}
      >
        {addRequiredFields.isPending ? (
          <Spinner className="mr-1.5 size-3.5" />
        ) : (
          <IconPlus className="mr-1.5 size-3.5" />
        )}
        {dbText("addRequiredFields")}
      </Button>
    </div>
  );
}

function SourceDetailsFieldPicker({
  documentId,
  source,
  canEdit,
  pending,
  onDone,
}: {
  documentId: string;
  source: ContentDatabaseSource | null;
  canEdit: boolean;
  pending: boolean;
  onDone: () => void;
}) {
  const addField = useAddContentDatabaseSourceFieldProperty(documentId);
  const fields = useMemo(
    () =>
      (source?.fields ?? []).filter(
        (field) =>
          !field.propertyId &&
          field.mappingType !== "system" &&
          field.mappingType !== "title",
      ),
    [source],
  );
  const defaultSelectedIds = useMemo(
    () =>
      fields
        .filter(shouldPreselectDetailField)
        .slice(0, 8)
        .map((field) => field.id),
    [fields],
  );
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  useEffect(() => {
    setSelectedIds(defaultSelectedIds);
  }, [defaultSelectedIds]);

  if (!source) {
    return (
      <div className="min-w-0 break-words text-xs text-muted-foreground">
        {dbText("thisSourceIsNoLongerConnected")}
      </div>
    );
  }

  const selected = new Set(selectedIds);
  const toggleField = (fieldId: string) => {
    setSelectedIds((current) =>
      current.includes(fieldId)
        ? current.filter((id) => id !== fieldId)
        : [...current, fieldId],
    );
  };
  const addSelected = async () => {
    const sourceFields = fields
      .filter((field) => selected.has(field.id))
      .map((field) => ({
        sourceFieldId: field.id,
        sourceId: source.id,
        sourceFieldKey: field.sourceFieldKey,
      }));
    if (sourceFields.length === 0) {
      onDone();
      return;
    }
    try {
      for (const field of sourceFields) {
        await addField.mutateAsync({ documentId, ...field });
      }
      toast.success(dbText("detailFieldsAdded"), {
        description:
          sourceFields.length === 1
            ? dbText("addedOneFieldFromSource")
            : dbText("addedFieldsFromSource", { count: sourceFields.length }),
      });
      onDone();
    } catch (error) {
      toast.error(dbText("fieldsWereNotAdded"), {
        description:
          error instanceof Error ? error.message : dbText("tryAgain"),
      });
    }
  };
  return (
    <div className="grid min-w-0 gap-3">
      <div className="grid min-w-0 gap-1 rounded-lg border border-border bg-background p-3">
        <div className="truncate text-sm font-medium" title={source.sourceName}>
          {source.sourceName}
        </div>
        <div className="break-words text-xs text-muted-foreground">
          {dbText("pickDetailsBecomeColumns")}
        </div>
      </div>
      <BuilderRequiredFieldsCard
        documentId={documentId}
        source={source}
        canEdit={canEdit}
        pending={pending}
        onDone={onDone}
      />
      {fields.length === 0 ? (
        <div className="break-words text-xs text-muted-foreground">
          {dbText("allAvailableDetailFieldsAlreadyVisible")}
        </div>
      ) : (
        <div className="grid min-w-0 gap-1">
          {fields.map((field) => {
            const iconType = sourceFieldIconType(field.sourceFieldType);
            const Icon =
              iconType === "name" ? IconFileText : TYPE_ICONS[iconType];
            return (
              <button
                key={field.id}
                type="button"
                className="flex min-w-0 items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                onClick={() => toggleField(field.id)}
              >
                <span
                  className={cn(
                    "flex size-4 shrink-0 items-center justify-center rounded border",
                    selected.has(field.id)
                      ? "border-database-blue bg-database-blue text-database-blue-foreground"
                      : "border-muted-foreground/40 text-transparent",
                  )}
                >
                  <IconCheck className="size-3" />
                </span>
                <Icon className="size-3.5 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1 truncate">
                  {field.sourceFieldLabel}
                </span>
                <span className="shrink-0 text-[11px] text-muted-foreground">
                  {field.sourceFieldType}
                </span>
              </button>
            );
          })}
        </div>
      )}
      <div className="flex justify-end gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={addField.isPending}
          onClick={onDone}
        >
          Done
        </Button>
        <Button
          type="button"
          size="sm"
          disabled={!canEdit || pending || addField.isPending}
          onClick={addSelected}
        >
          {addField.isPending ? (
            <Spinner className="mr-1.5 size-3.5" />
          ) : (
            <IconPlus className="mr-1.5 size-3.5" />
          )}
          Add selected
        </Button>
      </div>
    </div>
  );
}

function BuilderSpaceModelsView({
  attachedModelNames,
  modelsQuery,
  onOpenModel,
}: {
  attachedModelNames: string[];
  modelsQuery: ReturnType<typeof useBuilderCmsModels>;
  onOpenModel: (model: BuilderCmsModelSummary) => void;
}) {
  const models = modelsQuery.data?.models ?? [];
  const [query, setQuery] = useState("");

  if (modelsQuery.isLoading) {
    if (attachedModelNames.length > 0) {
      return (
        <div className="grid min-w-0 gap-2">
          <div className="grid min-w-0 gap-1.5">
            <div className="px-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              {dbText("alreadyAttached")}
            </div>
            {attachedModelNames.map((attachedModelName) => (
              <div
                key={attachedModelName}
                className="flex min-w-0 items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-sm"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <IconLayoutGrid className="size-4 shrink-0 text-muted-foreground" />
                  <span className="min-w-0 truncate">{attachedModelName}</span>
                </span>
                <span className="shrink-0 rounded border border-border px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-muted-foreground">
                  attached
                </span>
              </div>
            ))}
          </div>
          <div className="flex min-w-0 items-center gap-2 px-2 text-xs text-muted-foreground">
            <Spinner className="size-3.5" />
            {dbText("loadingBuilderModels")}
          </div>
        </div>
      );
    }
    return (
      <div className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
        <Spinner className="size-3.5" />
        {dbText("loadingBuilderModels")}
      </div>
    );
  }

  if (modelsQuery.data?.state === "unconfigured") {
    return (
      <div className="min-w-0 break-words text-xs text-muted-foreground">
        {dbText("builderIsntConnectedGoBackToConnectYour")}
      </div>
    );
  }

  if (modelsQuery.data?.state === "error") {
    return (
      <div className="grid min-w-0 gap-2">
        <div className="text-xs text-destructive">
          {modelsQuery.data.message ?? "Builder models could not be loaded."}
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => modelsQuery.refetch()}
        >
          <IconRefresh className="mr-1.5 size-3.5" />
          Retry
        </Button>
      </div>
    );
  }

  if (models.length === 0) {
    return (
      <div className="grid min-w-0 gap-2">
        <div className="text-xs text-muted-foreground">
          {dbText("noBuilderModelsWereFoundInThisSpace")}
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={modelsQuery.isFetching}
          onClick={() => modelsQuery.refetch()}
        >
          {modelsQuery.isFetching ? (
            <Spinner className="mr-1.5 size-3.5" />
          ) : (
            <IconRefresh className="mr-1.5 size-3.5" />
          )}
          Refresh
        </Button>
      </div>
    );
  }

  const normalizedQuery = query.trim().toLowerCase();
  const matchesQuery = (model: BuilderCmsModelSummary) =>
    !normalizedQuery ||
    model.displayName.toLowerCase().includes(normalizedQuery) ||
    model.name.toLowerCase().includes(normalizedQuery);
  const filtered = models.filter(matchesQuery);
  const attachedModelNameSet = new Set(attachedModelNames);
  const attachedModels = filtered.filter((model) =>
    attachedModelNameSet.has(model.name),
  );
  const otherModels = filtered.filter(
    (model) => !attachedModelNameSet.has(model.name),
  );

  const renderRow = (model: BuilderCmsModelSummary) => {
    const isAttached = attachedModelNameSet.has(model.name);
    return (
      <button
        key={model.id}
        type="button"
        className="flex h-9 w-full items-center gap-2 rounded-md px-2 text-left text-sm text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        onClick={() => onOpenModel(model)}
      >
        <span className="flex size-5 shrink-0 items-center justify-center text-muted-foreground">
          <IconList className="size-4" />
        </span>
        <span className="min-w-0 flex-1 truncate" title={model.displayName}>
          {model.displayName}
        </span>
        {isAttached ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border px-1.5 py-0.5 text-[10px] font-medium text-foreground">
            <IconCheck className="size-3" />
            Attached
          </span>
        ) : null}
        <IconChevronRight className="size-4 shrink-0 text-muted-foreground" />
      </button>
    );
  };

  return (
    <div className="grid min-w-0 gap-2">
      <div className="relative min-w-0">
        <IconSearch className="pointer-events-none absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          size="sm"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={dbText("searchModels")}
          aria-label={dbText("searchBuilderModels")}
          className="min-w-0 pl-7 text-sm"
        />
      </div>

      {attachedModels.length > 0 ? (
        <div className="grid min-w-0 gap-1.5">
          <div className="px-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            {dbText("alreadyAttached")}
          </div>
          {attachedModels.map(renderRow)}
        </div>
      ) : null}

      <div className="grid min-w-0 gap-1.5">
        {attachedModels.length > 0 && otherModels.length > 0 ? (
          <div className="px-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            {dbText("allModels")}
          </div>
        ) : null}
        {otherModels.map(renderRow)}
        {filtered.length === 0 ? (
          <div className="px-2 py-1 text-xs text-muted-foreground">
            No models match “{query.trim()}”.
          </div>
        ) : null}
      </div>
    </div>
  );
}

function builderExecutionDryRunStatus(payload: Record<string, unknown>) {
  const dryRun =
    payload.dryRun &&
    typeof payload.dryRun === "object" &&
    !Array.isArray(payload.dryRun)
      ? (payload.dryRun as Record<string, unknown>)
      : null;
  const status =
    dryRun?.status === "validated" ||
    dryRun?.status === "stale" ||
    dryRun?.status === "blocked"
      ? dryRun.status
      : null;
  if (!status) return null;
  return {
    status,
    validatedAt:
      typeof dryRun?.validatedAt === "string" ? dryRun.validatedAt : null,
  };
}

function formatSourceTimestamp(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

export function builderSourceContinuationWatchdogDecision(refires: number) {
  return "refire";
}

export function builderSourceContinuationFailureDecision(failures: number) {
  return failures <= 1 ? "retry" : "error";
}

export function builderSourceContinuationWatchdogDelay(refires: number) {
  return Math.min(
    BUILDER_SOURCE_CONTINUATION_MAX_BACKOFF_MS,
    BUILDER_SOURCE_CONTINUATION_STALL_MS * 2 ** Math.max(0, refires),
  );
}

function sourceFieldMappingForColumn(
  source: ContentDatabaseSource | null,
  columnKey: ColumnKey,
) {
  if (!source) return null;
  if (columnKey === "name") {
    return (
      source.fields.find((field) => field.mappingType === "title") ??
      source.fields.find((field) => field.localFieldKey === "title") ??
      null
    );
  }
  return (
    source.fields.find((field) => field.propertyId === columnKey) ??
    source.fields.find((field) => field.localFieldKey === columnKey) ??
    null
  );
}

function databaseViewIconElement(
  type: ContentDatabaseViewType,
  className = "size-4",
) {
  const Icon = databaseViewIcon(type);
  return <Icon className={className} />;
}

function DatabaseSettingsRow({
  icon,
  label,
  value,
  description,
  badgeCount = 0,
  disabled = false,
  muted = false,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  value?: string;
  /** A second line that's always shown, like why the row can't be used. */
  description?: string;
  badgeCount?: number;
  disabled?: boolean;
  /**
   * Looks unavailable but stays focusable and clickable, so its reason can
   * still be opened by keyboard, touch and screen readers.
   */
  muted?: boolean;
  onClick?: (button: HTMLButtonElement) => void;
}) {
  const badgeLabel = formatCompactCountBadge(badgeCount);
  const descriptionId = useId();
  return (
    <button
      type="button"
      disabled={disabled || !onClick}
      aria-disabled={muted || undefined}
      aria-describedby={description ? descriptionId : undefined}
      className={cn(
        "flex w-full min-w-0 items-center gap-2 rounded-md px-2 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        description ? "min-h-9 py-1.5" : "h-9",
        disabled || !onClick
          ? "cursor-default text-muted-foreground/60"
          : muted
            ? "text-muted-foreground/60 hover:bg-muted"
            : "text-foreground hover:bg-muted",
      )}
      onClick={(event: ReactMouseEvent<HTMLButtonElement>) => {
        event.stopPropagation();
        onClick?.(event.currentTarget);
      }}
    >
      <span
        className={cn(
          "flex size-5 shrink-0 items-center justify-center text-muted-foreground",
          muted && "opacity-60",
          description && "self-start",
        )}
      >
        {icon}
      </span>
      {description ? (
        <span className="grid min-w-0 flex-1">
          <span className="truncate">{label}</span>
          <span
            id={descriptionId}
            className="break-words text-xs text-muted-foreground"
          >
            {description}
          </span>
        </span>
      ) : (
        <span className="min-w-0 flex-1 truncate">{label}</span>
      )}
      {value ? (
        <span className="max-w-28 shrink-0 truncate text-xs text-muted-foreground">
          {value}
        </span>
      ) : null}
      {badgeCount > 0 ? (
        <span className="flex h-3.5 min-w-3.5 shrink-0 items-center justify-center rounded-full bg-foreground px-1 text-[9px] leading-none text-background">
          {badgeLabel}
        </span>
      ) : null}
      {onClick && !disabled ? (
        <IconChevronRight className="size-4 shrink-0 text-muted-foreground" />
      ) : null}
    </button>
  );
}

function formatCompactCountBadge(count: number) {
  return count > 99 ? "99+" : String(count);
}

function DatabaseSettingsSwitch({
  label,
  checked,
  disabled = false,
  onCheckedChange,
}: {
  label: string;
  checked: boolean;
  disabled?: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      className="flex h-9 w-full items-center justify-between rounded-md px-2 text-left text-sm text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default disabled:text-muted-foreground/60 disabled:hover:bg-transparent"
      onClick={() => onCheckedChange(!checked)}
    >
      <span className="truncate">{label}</span>
      <span
        className={cn(
          "relative h-5 w-9 rounded-full transition-colors",
          checked ? "bg-database-blue" : "bg-muted-foreground/25",
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 size-4 rounded-full bg-background shadow-sm transition-transform",
            checked ? "left-0.5 translate-x-4" : "left-0.5",
          )}
        />
      </span>
    </button>
  );
}

function DatabaseSettingsLayoutPanel({
  activeView,
  properties,
  items,
  editingListRows,
  onViewTypeChange,
  onWrapCellsChange,
  onOpenPagesInChange,
  onFormQuestionsChange,
  onItemLayoutChange,
  onEditListRows,
}: {
  activeView: ContentDatabaseView;
  properties: DocumentProperty[];
  items: ContentDatabaseItem[];
  editingListRows: boolean;
  onViewTypeChange: (type: ContentDatabaseViewType) => void;
  onWrapCellsChange: (wrapCells: boolean) => void;
  onOpenPagesInChange: (openPagesIn: ContentDatabaseOpenPagesIn) => void;
  onFormQuestionsChange: (formQuestions: ContentDatabaseFormQuestion[]) => void;
  onItemLayoutChange: (itemLayout: ContentDatabaseItemLayout | null) => void;
  onEditListRows: () => void;
}) {
  const wrapCells = activeView.wrapCells === true;
  const openPagesIn = activeView.openPagesIn ?? "preview";

  return (
    <div className="grid gap-4">
      <div className="grid grid-cols-3 gap-2">
        {DATABASE_VIEW_TYPES.map((type) => (
          <button
            key={type}
            type="button"
            aria-pressed={activeView.type === type}
            className={cn(
              "flex h-16 flex-col items-center justify-center gap-1 rounded-md border text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              activeView.type === type
                ? "border-database-blue bg-database-blue/5 text-database-blue"
                : "border-border text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
            onClick={() => onViewTypeChange(type)}
          >
            {databaseViewIconElement(type, "size-4")}
            {databaseViewDefaultName(type)}
          </button>
        ))}
      </div>
      <div className="grid gap-1">
        <DatabaseSettingsSwitch
          label={dbText("wrapAllColumns")}
          checked={wrapCells}
          disabled={activeView.type !== "table"}
          onCheckedChange={onWrapCellsChange}
        />
      </div>
      <DatabaseOpenPagesInSetting
        value={openPagesIn}
        onChange={onOpenPagesInChange}
      />
      {activeView.type === "form" ? (
        <DatabaseFormQuestionsSetting
          activeView={activeView}
          properties={properties}
          onChange={onFormQuestionsChange}
        />
      ) : null}
      {activeView.type === "list" ? (
        <DatabaseListRowsSetting
          itemLayout={activeView.itemLayout ?? null}
          properties={databaseListLayoutProperties(properties, activeView)}
          visibleProperties={properties.filter((property) =>
            isDatabasePropertyVisibleInView(property, items, activeView),
          )}
          editingOnList={editingListRows}
          onChange={onItemLayoutChange}
          onEditOnList={onEditListRows}
        />
      ) : null}
    </div>
  );
}

function DatabaseFormQuestionsSetting({
  activeView,
  properties,
  onChange,
}: {
  activeView: ContentDatabaseView;
  properties: DocumentProperty[];
  onChange: (questions: ContentDatabaseFormQuestion[]) => void;
}) {
  const questions = contentDatabaseFormQuestions(activeView, properties);
  const propertyById = new Map(
    properties.map((property) => [property.definition.id, property]),
  );

  function updateQuestion(
    key: string,
    patch: Partial<ContentDatabaseFormQuestion>,
  ) {
    onChange(
      questions.map((question) =>
        question.key === key ? { ...question, ...patch } : question,
      ),
    );
  }

  function moveQuestion(index: number, direction: -1 | 1) {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= questions.length) return;
    const next = [...questions];
    const target = next[targetIndex];
    next[targetIndex] = next[index];
    next[index] = target;
    onChange(next);
  }

  return (
    <div className="grid gap-2 border-t border-border pt-4">
      <div className="grid gap-0.5">
        <div className="text-sm font-medium text-foreground">
          {dbText("formQuestions")}
        </div>
        <div className="text-xs text-muted-foreground">
          {dbText("formQuestionsDescription")}
        </div>
      </div>
      <div className="grid gap-1">
        {questions.map((question, index) => {
          const label =
            question.key === "name"
              ? dbText("formName")
              : (propertyById.get(question.key)?.definition.name ??
                question.key);
          return (
            <div
              key={question.key}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-md border border-border px-2 py-2"
            >
              <div className="min-w-0 truncate text-sm text-foreground">
                {label}
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label={dbText("formMoveQuestionUp", { name: label })}
                  disabled={index === 0}
                  className="flex size-7 items-center justify-center rounded text-muted-foreground hover:bg-muted disabled:opacity-30"
                  onClick={() => moveQuestion(index, -1)}
                >
                  <IconArrowUp className="size-3.5" />
                </button>
                <button
                  type="button"
                  aria-label={dbText("formMoveQuestionDown", { name: label })}
                  disabled={index === questions.length - 1}
                  className="flex size-7 items-center justify-center rounded text-muted-foreground hover:bg-muted disabled:opacity-30"
                  onClick={() => moveQuestion(index, 1)}
                >
                  <IconArrowDown className="size-3.5" />
                </button>
              </div>
              <div className="col-span-2 flex items-center justify-between gap-3">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={question.enabled}
                  className="flex items-center gap-2 text-xs text-muted-foreground"
                  onClick={() =>
                    updateQuestion(question.key, {
                      enabled: !question.enabled,
                      required: question.enabled ? false : question.required,
                    })
                  }
                >
                  <span
                    className={cn(
                      "flex size-4 items-center justify-center rounded border border-input",
                      question.enabled &&
                        "border-primary bg-primary text-primary-foreground",
                    )}
                  >
                    {question.enabled ? <IconCheck className="size-3" /> : null}
                  </span>
                  {dbText("formShowQuestion")}
                </button>
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={question.required}
                  disabled={!question.enabled}
                  className="flex items-center gap-2 text-xs text-muted-foreground disabled:opacity-40"
                  onClick={() =>
                    updateQuestion(question.key, {
                      required: !question.required,
                    })
                  }
                >
                  <span
                    className={cn(
                      "flex size-4 items-center justify-center rounded border border-input",
                      question.required &&
                        "border-primary bg-primary text-primary-foreground",
                    )}
                  >
                    {question.required ? (
                      <IconCheck className="size-3" />
                    ) : null}
                  </span>
                  {dbText("formRequired")}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function DatabaseOpenPagesInSetting({
  value,
  onChange,
}: {
  value: ContentDatabaseOpenPagesIn;
  onChange: (value: ContentDatabaseOpenPagesIn) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex h-9 w-full items-center justify-between rounded-md px-2 text-left text-sm text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="truncate">{dbText("openPagesIn")}</span>
          <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
            <span className="max-w-28 truncate">
              {databaseOpenPagesInLabel(value)}
            </span>
            <IconChevronRight className="size-4 shrink-0" />
          </span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72">
        {DATABASE_OPEN_PAGES_IN.map((option) => {
          return (
            <DropdownMenuItem
              key={option}
              className="items-start"
              onSelect={(event) => {
                event.preventDefault();
                onChange(option);
              }}
            >
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium">
                  {databaseOpenPagesInLabel(option)}
                </span>
                <span className="block text-xs leading-4 text-muted-foreground">
                  {databaseOpenPagesInDescription(option)}
                </span>
              </span>
              {value === option ? (
                <IconCheck className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              ) : null}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function DatabaseSettingsPropertyVisibilityPanel({
  documentId,
  databaseId,
  properties,
  activeView,
  items,
  source,
  sources,
  hiddenCount,
  onPropertyHiddenChange,
  onPropertiesHiddenChange,
}: {
  documentId: string;
  databaseId: string;
  properties: DocumentProperty[];
  activeView: ContentDatabaseView;
  items: ContentDatabaseItem[];
  source: ContentDatabaseSource | null;
  sources: ContentDatabaseSource[];
  hiddenCount: number;
  onPropertyHiddenChange: (propertyId: string, hidden: boolean) => void;
  onPropertiesHiddenChange: (propertyIds: string[], hidden: boolean) => void;
}) {
  const [query, setQuery] = useState("");
  const normalizedQuery = query.trim().toLowerCase();
  const filteredProperties = normalizedQuery
    ? properties.filter((property) =>
        property.definition.name.toLowerCase().includes(normalizedQuery),
      )
    : properties;
  const visibleCount = properties.filter((property) =>
    isDatabasePropertyVisibleInView(property, items, activeView),
  ).length;
  const propertyIds = properties.map((property) => property.definition.id);

  return (
    <div className="grid gap-3">
      <div className="flex h-8 items-center gap-1 rounded-md border border-border bg-background px-2">
        <IconSearch className="size-3.5 shrink-0 text-muted-foreground" />
        <Input
          value={query}
          placeholder={dbText("searchProperties")}
          aria-label={dbText("searchProperties")}
          onChange={(event) => setQuery(event.target.value)}
          className="h-7 border-0 bg-transparent px-0 text-xs shadow-none focus-visible:ring-0"
        />
      </div>
      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>
          {visibleCount} shown, {properties.length - visibleCount} hidden
        </span>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="h-7 px-2 text-xs"
            disabled={hiddenCount === 0}
            onClick={() => onPropertiesHiddenChange(propertyIds, false)}
          >
            {dbText("showAll")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="h-7 px-2 text-xs"
            disabled={visibleCount === 0}
            onClick={() => onPropertiesHiddenChange(propertyIds, true)}
          >
            {dbText("hideAll")}
          </Button>
        </div>
      </div>
      <div className="grid gap-1">
        {filteredProperties.map((property) => {
          const Icon = TYPE_ICONS[property.definition.type];
          const visible = isDatabasePropertyVisibleInView(
            property,
            items,
            activeView,
          );
          return (
            <button
              key={property.definition.id}
              type="button"
              className="flex h-9 items-center gap-2 rounded-md px-2 text-left text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              onClick={() =>
                onPropertyHiddenChange(property.definition.id, visible)
              }
            >
              <Icon className="size-4 shrink-0 text-muted-foreground" />
              <span className="min-w-0 flex-1 truncate">
                {property.definition.name}
              </span>
              <span className="text-xs text-muted-foreground">
                {visible ? "Shown" : "Hidden"}
              </span>
              {visible ? (
                <IconCheck className="size-4 shrink-0 text-muted-foreground" />
              ) : null}
            </button>
          );
        })}
        {filteredProperties.length === 0 ? (
          <div className="px-2 py-4 text-sm text-muted-foreground">
            {dbText("noMatchingProperties")}
          </div>
        ) : null}
      </div>
      <div className="border-t border-border/70 pt-3">
        <AddProperty
          documentId={documentId}
          databaseId={databaseId}
          label={dbText("newProperty")}
          source={source}
          sources={sources}
        />
      </div>
    </div>
  );
}

function DatabaseSettingsGroupPanel({
  activeView,
  properties,
  groupIds,
  onGroupByChange,
  onHideEmptyGroupsChange,
  onGroupsCollapsedChange,
}: {
  activeView: Pick<
    ContentDatabaseView,
    "type" | "groupByPropertyId" | "hideEmptyGroups"
  >;
  properties: DocumentProperty[];
  groupIds: string[];
  onGroupByChange: (propertyId: string | null) => void;
  onHideEmptyGroupsChange: (hideEmptyGroups: boolean) => void;
  onGroupsCollapsedChange: (groupIds: string[], collapsed: boolean) => void;
}) {
  const [propertyQuery, setPropertyQuery] = useState("");
  const groupableProperties = databaseViewGroupableProperties(properties);
  const groupProperty = databaseViewGroupingProperty(activeView, properties);
  const hideEmptyGroups = activeView.hideEmptyGroups === true;
  const groupPropertyItems = databasePropertyPickerItems(
    groupableProperties,
    propertyQuery,
    { includeName: false },
  );
  const canGroupView =
    activeView.type === "table" ||
    activeView.type === "list" ||
    activeView.type === "gallery";

  return (
    <div className="grid gap-3">
      <div className="flex h-8 items-center gap-1 rounded-md border border-border bg-background px-2">
        <IconSearch className="size-3.5 shrink-0 text-muted-foreground" />
        <Input
          value={propertyQuery}
          placeholder={dbText("searchProperties")}
          aria-label={dbText("searchGroupProperties")}
          disabled={!canGroupView}
          onChange={(event) => setPropertyQuery(event.target.value)}
          className="h-7 border-0 bg-transparent px-0 text-xs shadow-none focus-visible:ring-0"
        />
      </div>
      <div className="grid gap-1">
        <button
          type="button"
          disabled={!canGroupView}
          className="flex h-9 items-center gap-2 rounded-md px-2 text-left text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default disabled:text-muted-foreground/60 disabled:hover:bg-transparent"
          onClick={() => onGroupByChange(null)}
        >
          <IconX className="size-4 text-muted-foreground" />
          <span className="flex-1">None</span>
          {!groupProperty ? (
            <IconCheck className="size-4 text-muted-foreground" />
          ) : null}
        </button>
        {groupPropertyItems.map((item) => {
          const Icon =
            item.type === "name" ? IconFileText : TYPE_ICONS[item.type];
          return (
            <button
              key={item.key}
              type="button"
              disabled={!canGroupView}
              className="flex h-9 items-center gap-2 rounded-md px-2 text-left text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default disabled:text-muted-foreground/60 disabled:hover:bg-transparent"
              onClick={() => onGroupByChange(item.key)}
            >
              <Icon className="size-4 text-muted-foreground" />
              <span className="min-w-0 flex-1 truncate">{item.label}</span>
              {groupProperty?.definition.id === item.key ? (
                <IconCheck className="size-4 text-muted-foreground" />
              ) : null}
            </button>
          );
        })}
      </div>
      {groupableProperties.length === 0 ? (
        <div className="px-2 text-xs text-muted-foreground">
          {dbText("addAStatusSelectMultiSelectOrCheckboxPropertyToGroup")}
        </div>
      ) : null}
      {groupProperty ? (
        <div className="grid gap-1 border-t border-border/70 pt-3">
          <DatabaseSettingsSwitch
            label={dbText("hideEmptyGroups")}
            checked={hideEmptyGroups}
            onCheckedChange={onHideEmptyGroupsChange}
          />
          <div className="flex gap-1">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="flex-1 text-xs"
              disabled={groupIds.length === 0}
              onClick={() => onGroupsCollapsedChange(groupIds, true)}
            >
              {dbText("collapseAll")}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="flex-1 text-xs"
              disabled={groupIds.length === 0}
              onClick={() => onGroupsCollapsedChange(groupIds, false)}
            >
              {dbText("expandAll")}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

type DatabasePropertyPickerOption = {
  key: string;
  label: string;
  type: DocumentPropertyType | "name";
};

const DATABASE_NAME_PICKER_OPTION: DatabasePropertyPickerOption = {
  key: "name",
  label: "Name",
  type: "name",
};

export function databasePropertyPickerItems(
  properties: DocumentProperty[],
  query: string,
  {
    includeName = true,
    excludeKeys,
  }: { includeName?: boolean; excludeKeys?: ReadonlySet<string> } = {},
): DatabasePropertyPickerOption[] {
  const normalizedQuery = query.trim().toLowerCase();
  const items: DatabasePropertyPickerOption[] = [
    ...(includeName ? [DATABASE_NAME_PICKER_OPTION] : []),
    ...properties.map((property) => ({
      key: property.definition.id,
      label: property.definition.name,
      type: property.definition.type,
    })),
  ].filter((item) => !excludeKeys?.has(item.key));

  if (!normalizedQuery) return items;
  return items.filter((item) =>
    [item.key, item.label, item.type].some((value) =>
      String(value).toLowerCase().includes(normalizedQuery),
    ),
  );
}

function databaseOpenPagesInLabel(value: ContentDatabaseOpenPagesIn) {
  return value === "full_page" ? "Full page" : "Side preview";
}

function databaseOpenPagesInDescription(value: ContentDatabaseOpenPagesIn) {
  return value === "full_page"
    ? "Navigate to the page when opening a row."
    : "Open rows in a side panel without leaving the collection.";
}

function DatabaseResultCountFooter({
  visibleCount,
  totalCount,
  constrained,
}: {
  visibleCount: number;
  totalCount: number;
  constrained: boolean;
}) {
  if (totalCount === 0 && !constrained) return null;

  return (
    <div className="flex h-7 items-center border-b border-border/40 px-2 text-xs text-muted-foreground/60">
      {databaseResultCountLabel(visibleCount, totalCount, constrained)}
    </div>
  );
}

function DatabaseTableFooter({
  properties,
  items,
  totalCount,
  constrained,
  columnWidths,
  canEdit,
  calculations,
  actionColumnWidth = ACTION_COLUMN_WIDTH,
  onCalculationChange,
}: {
  properties: DocumentProperty[];
  items: ContentDatabaseItem[];
  totalCount: number;
  constrained: boolean;
  columnWidths: Record<string, number>;
  canEdit: boolean;
  calculations: Record<string, DatabaseColumnCalculation>;
  actionColumnWidth?: number;
  onCalculationChange: (
    key: ColumnKey,
    calculation: DatabaseColumnCalculation | null,
  ) => void;
}) {
  const onCellCalculationChange = useStableCallback(onCalculationChange);
  const columnCalculations: Partial<Record<string, DatabaseColumnCalculation>> =
    calculations;
  if (totalCount === 0 && !constrained) return null;

  return (
    <DatabaseTableGrid
      className="group/footer grid border-b border-border/30 bg-background text-xs text-muted-foreground/55"
      propertyIds={properties.map((property) => property.definition.id)}
      widths={Object.fromEntries(
        ["name", ...properties.map((property) => property.definition.id)].map(
          (id) => [id, columnWidth(id, columnWidths)],
        ),
      )}
      actionWidth={actionColumnWidth}
      nameCell={
        <div className="flex h-6 min-w-0 items-center border-r border-border/30 px-2">
          {databaseResultCountLabel(items.length, totalCount, constrained)}
        </div>
      }
      propertyCells={properties.map((property) => {
        const calculation = columnCalculations[property.definition.id] ?? null;
        return (
          <DatabaseFooterCalculationCell
            key={property.definition.id}
            property={property}
            calculation={calculation}
            result={
              calculation
                ? databaseColumnCalculationResult(calculation, items, property)
                : null
            }
            canEdit={canEdit}
            onCalculationChange={onCellCalculationChange}
          />
        );
      })}
      actions={canEdit ? <div className="h-6" /> : null}
    />
  );
}

const DatabaseFooterCalculationCell = memo(
  function DatabaseFooterCalculationCell({
    property,
    calculation,
    result,
    canEdit,
    onCalculationChange,
  }: {
    property: DocumentProperty;
    calculation: DatabaseColumnCalculation | null;
    result: ReturnType<typeof databaseColumnCalculationResult> | null;
    canEdit: boolean;
    onCalculationChange: (
      key: ColumnKey,
      calculation: DatabaseColumnCalculation | null,
    ) => void;
  }) {
    const options = databaseCalculationOptionsForProperty(property);
    return (
      <div className="flex h-6 min-w-0 items-center border-r border-border/30 px-1">
        {canEdit ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label={`Calculate ${property.definition.name}`}
                className={cn(
                  "flex h-6 w-full min-w-0 items-center rounded px-1 text-left hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  calculation
                    ? "text-muted-foreground/70"
                    : "justify-center text-muted-foreground/35 opacity-0 transition-opacity group-hover/footer:opacity-100 focus-visible:opacity-100",
                )}
              >
                {result ? (
                  <>
                    <span className="truncate">{result}</span>
                    <IconChevronDown className="ml-auto size-3.5 shrink-0 opacity-55" />
                  </>
                ) : (
                  <IconPlus className="size-3.5" />
                )}
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-44">
              <DropdownMenuLabel>Calculate</DropdownMenuLabel>
              {options.map((option) => (
                <DropdownMenuItem
                  key={option.value}
                  onSelect={() =>
                    onCalculationChange(property.definition.id, option.value)
                  }
                >
                  <span className="flex-1">{option.label}</span>
                  {calculation === option.value ? (
                    <IconCheck className="size-4 text-muted-foreground" />
                  ) : null}
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuItem
                disabled={!calculation}
                onSelect={() =>
                  onCalculationChange(property.definition.id, null)
                }
              >
                Clear
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <span className="truncate px-1">{result}</span>
        )}
      </div>
    );
  },
);

export function databaseResultCountLabel(
  visibleCount: number,
  totalCount: number,
  constrained: boolean,
) {
  const countLabel = `${visibleCount} ${visibleCount === 1 ? "page" : "pages"}`;
  if (!constrained || visibleCount === totalCount) {
    return `Count ${countLabel}`;
  }
  return `Count ${countLabel} of ${totalCount}`;
}

export function databaseFooterVisibleCount(
  viewType: ContentDatabaseViewType,
  visibleItems: ContentDatabaseItem[],
  screenVisibleItems: ContentDatabaseItem[],
) {
  return viewType === "calendar" || viewType === "timeline"
    ? screenVisibleItems.length
    : visibleItems.length;
}

export function databaseCalculationOptionsForProperty(
  property: DocumentProperty,
): Array<{ value: DatabaseColumnCalculation; label: string }> {
  const options: Array<{ value: DatabaseColumnCalculation; label: string }> = [
    { value: "count_all", label: dbText("countAll") },
    { value: "count_values", label: dbText("countValues") },
    { value: "count_empty", label: dbText("countEmpty") },
    { value: "count_unique", label: dbText("countUnique") },
    { value: "percent_filled", label: dbText("percentFilled") },
    { value: "percent_empty", label: dbText("percentEmpty") },
  ];
  if (property.definition.type === "checkbox") {
    options.push(
      { value: "count_checked", label: "Checked" },
      { value: "count_unchecked", label: "Unchecked" },
      { value: "percent_checked", label: dbText("percentChecked") },
      { value: "percent_unchecked", label: dbText("percentUnchecked") },
    );
  }
  if (property.definition.type === "number") {
    options.push(
      { value: "sum", label: "Sum" },
      { value: "average", label: "Average" },
      { value: "median", label: "Median" },
      { value: "min", label: "Min" },
      { value: "max", label: "Max" },
      { value: "range", label: "Range" },
    );
  }
  if (property.definition.type === "date") {
    options.push(
      { value: "min", label: "Earliest" },
      { value: "max", label: "Latest" },
      { value: "date_range", label: dbText("dateRange") },
    );
  }
  return options;
}

export function databaseColumnCalculationResult(
  calculation: DatabaseColumnCalculation,
  items: ContentDatabaseItem[],
  property: DocumentProperty,
) {
  const itemProperties = items.map((item) =>
    databaseItemPropertyById(item, [property], property.definition.id),
  );
  const filledCount = databaseCalculationFilledCount(itemProperties);

  if (calculation === "count_all") {
    return `${items.length} row${items.length === 1 ? "" : "s"}`;
  }
  if (calculation === "count_values") {
    return `${filledCount} value${filledCount === 1 ? "" : "s"}`;
  }
  if (calculation === "count_empty") {
    const emptyCount = items.length - filledCount;
    return `${emptyCount} empty`;
  }
  if (calculation === "count_unique") {
    const uniqueCount = databaseCalculationUniqueValues(itemProperties).size;
    return `${uniqueCount} unique`;
  }
  if (calculation === "percent_filled") {
    return items.length === 0
      ? "0% filled"
      : `${Math.round((filledCount / items.length) * 100)}% filled`;
  }
  if (calculation === "percent_empty") {
    const emptyCount = items.length - filledCount;
    return items.length === 0
      ? "0% empty"
      : `${Math.round((emptyCount / items.length) * 100)}% empty`;
  }

  if (property.definition.type === "checkbox") {
    const checkedCount = itemProperties.filter(
      (itemProperty) => itemProperty?.value === true,
    ).length;
    if (calculation === "count_checked") {
      return `${checkedCount} checked`;
    }
    if (calculation === "count_unchecked") {
      const uncheckedCount = items.length - checkedCount;
      return `${uncheckedCount} unchecked`;
    }
    if (calculation === "percent_checked") {
      return items.length === 0
        ? "0% checked"
        : `${Math.round((checkedCount / items.length) * 100)}% checked`;
    }
    if (calculation === "percent_unchecked") {
      const uncheckedCount = items.length - checkedCount;
      return items.length === 0
        ? "0% unchecked"
        : `${Math.round((uncheckedCount / items.length) * 100)}% unchecked`;
    }
  }

  if (property.definition.type === "number") {
    const numbers = itemProperties
      .map((itemProperty) => propertyNumberValue(itemProperty))
      .filter(Number.isFinite);
    if (numbers.length === 0) return "Empty";
    if (calculation === "sum") {
      return `Sum ${formatDatabaseCalculationNumber(
        numbers.reduce((sum, value) => sum + value, 0),
      )}`;
    }
    if (calculation === "average") {
      return `Avg ${formatDatabaseCalculationNumber(
        numbers.reduce((sum, value) => sum + value, 0) / numbers.length,
      )}`;
    }
    if (calculation === "median") {
      return `Median ${formatDatabaseCalculationNumber(
        databaseCalculationMedianNumber(numbers),
      )}`;
    }
    if (calculation === "min") {
      return `Min ${formatDatabaseCalculationNumber(Math.min(...numbers))}`;
    }
    if (calculation === "max") {
      return `Max ${formatDatabaseCalculationNumber(Math.max(...numbers))}`;
    }
    if (calculation === "range") {
      return `Range ${formatDatabaseCalculationNumber(
        Math.max(...numbers) - Math.min(...numbers),
      )}`;
    }
  }

  if (property.definition.type === "date") {
    const dateKeys = itemProperties
      .map((itemProperty) => calendarDateKey(itemProperty?.value ?? null))
      .filter((value): value is string => !!value)
      .sort();
    if (dateKeys.length === 0) return "Empty";
    if (calculation === "min") return `Earliest ${dateKeys[0]}`;
    if (calculation === "max") return `Latest ${dateKeys[dateKeys.length - 1]}`;
    if (calculation === "date_range") {
      const days = databaseCalculationDateRangeDays(
        dateKeys[0],
        dateKeys[dateKeys.length - 1],
      );
      return `Range ${days} day${days === 1 ? "" : "s"}`;
    }
  }

  return "Calculate";
}

function databaseCalculationFilledCount(
  itemProperties: Array<DocumentProperty | null>,
) {
  return itemProperties.filter(
    (itemProperty) => itemProperty && !isEmptyPropertyValue(itemProperty.value),
  ).length;
}

function databaseCalculationUniqueValues(
  itemProperties: Array<DocumentProperty | null>,
) {
  const values = new Set<string>();
  for (const itemProperty of itemProperties) {
    if (!itemProperty || isEmptyPropertyValue(itemProperty.value)) continue;
    const value = itemProperty.value;
    if (Array.isArray(value)) {
      for (const item of value) values.add(item);
      continue;
    }
    values.add(propertyValueText(itemProperty));
  }
  return values;
}

function formatDatabaseCalculationNumber(value: number) {
  const rounded = Math.round(value * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);
}

function databaseCalculationMedianNumber(numbers: number[]) {
  const sorted = [...numbers].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[middle - 1] + sorted[middle]) / 2
    : sorted[middle];
}

function databaseCalculationDateRangeDays(startKey: string, endKey: string) {
  const start = new Date(`${startKey}T00:00:00.000Z`).getTime();
  const end = new Date(`${endKey}T00:00:00.000Z`).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end)) return 0;
  return Math.max(0, Math.round((end - start) / 86_400_000));
}

const FILTER_IN_THE_WAY_ROWS = 3;

export function databaseViewHasNoMatchingPages(
  visibleCount: number,
  hasSearch: boolean,
  activeFilterCount: number,
) {
  return visibleCount === 0 && (hasSearch || activeFilterCount > 0);
}

export function DatabaseNoMatchingPages({
  label = "No pages match this view",
  className,
  onClear,
}: {
  label?: string;
  className?: string;
  onClear: () => void;
}) {
  const inTheWay = useFilterInTheWay();
  return (
    <div
      className={cn(
        "flex min-h-16 flex-wrap items-center gap-x-4 gap-y-2 px-2 py-3 text-sm text-muted-foreground",
        className,
      )}
    >
      {inTheWay ? (
        <DatabaseFilterInTheWay way={inTheWay} />
      ) : (
        <span>{label}</span>
      )}
      <Button
        type="button"
        size="sm"
        variant="ghost"
        className="px-2 text-xs"
        onClick={onClear}
      >
        {dbText("clearSearchAndFilters")}
      </Button>
    </div>
  );
}

export function DatabaseGroupHeader({
  group,
  collapsed,
  onCollapsedChange,
}: {
  group: DatabaseBoardGroup;
  collapsed: boolean;
  onCollapsedChange: (collapsed: boolean) => void;
}) {
  return (
    <button
      type="button"
      className="flex min-h-9 w-full items-center gap-2 border-t border-border bg-muted/30 px-2 text-left text-xs text-muted-foreground hover:bg-muted/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      aria-expanded={!collapsed}
      onClick={() => onCollapsedChange(!collapsed)}
    >
      <IconChevronRight
        className={cn(
          "size-3.5 shrink-0 transition-transform",
          !collapsed && "rotate-90",
        )}
      />
      <span className="min-w-0 truncate font-medium text-foreground">
        {group.label}
      </span>
      <span className="rounded bg-background px-1.5 py-0.5 text-[11px]">
        {group.items.length}
      </span>
    </button>
  );
}

function DatabaseCalendarView({
  databaseId,
  activeView,
  properties,
  items,
  databaseDocumentId,
  canEdit,
  canCreateItems,
  isLoading,
  isCreating,
  activeFilters,
  hasSearch,
  dateProperty,
  month,
  source,
  sources,
  addPropertyOpenRequestId,
  onAddPropertyOpenRequestHandled,
  onConnectSource,
  onClearResultConstraints,
  onMonthChange,
  onDatePropertyChange,
  onCreateCard,
  onPreview,
  onDeletedPreviewItem,
  onOpenPage,
}: {
  databaseId: string;
  activeView: ContentDatabaseView;
  properties: DocumentProperty[];
  items: ContentDatabaseItem[];
  databaseDocumentId: string;
  canEdit: boolean;
  canCreateItems: boolean;
  isLoading: boolean;
  isCreating: boolean;
  activeFilters: DatabaseFilter[];
  hasSearch: boolean;
  dateProperty: DocumentProperty | null;
  month: Date;
  source: ContentDatabaseSource | null;
  sources: ContentDatabaseSource[];
  addPropertyOpenRequestId: number;
  onAddPropertyOpenRequestHandled: (requestId: number) => void;
  onConnectSource: () => void;
  onClearResultConstraints: () => void;
  onMonthChange: (month: Date) => void;
  onDatePropertyChange: (propertyId: string | null) => void;
  onCreateCard: (
    dateKey: string,
    title?: string,
  ) => Promise<ContentDatabaseItem | null>;
  onPreview: (item: ContentDatabaseItem) => void;
  onDeletedPreviewItem: (item: ContentDatabaseItem) => boolean;
  onOpenPage: (item: ContentDatabaseItem) => void;
}) {
  const dateProperties = databaseCalendarDateProperties(properties);
  const monthDays = databaseCalendarMonthDays(month);
  const itemsByDate = databaseCalendarItemsByDate(
    items,
    properties,
    dateProperty?.definition.id ?? null,
  );
  const noDateItems = databaseItemsWithoutDateValue(
    items,
    properties,
    dateProperty?.definition.id ?? null,
  );
  const visibleProperties = properties
    .filter((property) =>
      isDatabasePropertyVisibleInView(property, items, activeView),
    )
    .filter(
      (property) => property.definition.id !== dateProperty?.definition.id,
    );
  const canCreateOnDay =
    canEdit &&
    canCreateItems &&
    dateProperty?.editable &&
    dateProperty.definition.type === "date";
  const monthLabel = month.toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });

  function changeMonth(offset: number) {
    onMonthChange(
      startOfMonth(new Date(month.getFullYear(), month.getMonth() + offset)),
    );
  }

  return (
    <div className="min-w-0 max-w-full overflow-hidden border-b border-border">
      <div className="flex min-h-9 min-w-0 flex-wrap items-center justify-between gap-2 border-t border-border px-1 py-1">
        <div className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
          <IconCalendar className="size-4 shrink-0" />
          <span className="truncate">{monthLabel}</span>
        </div>
        <div className="flex min-w-0 flex-wrap items-center justify-end gap-1">
          {dateProperties.length > 0 ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 max-w-48 gap-1.5 px-2 text-xs text-muted-foreground"
                >
                  <IconCalendarDue className="size-3.5 shrink-0" />
                  <span className="truncate">
                    {dateProperty?.definition.name ?? "Date"}
                  </span>
                  <IconChevronDown className="size-3.5 shrink-0" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="text-muted-foreground">
                  {dbText("calendarBy")}
                </DropdownMenuLabel>
                {dateProperties.map((property) => {
                  const Icon = TYPE_ICONS[property.definition.type];
                  return (
                    <DropdownMenuItem
                      key={property.definition.id}
                      onSelect={(event) => {
                        event.preventDefault();
                        onDatePropertyChange(property.definition.id);
                      }}
                    >
                      <Icon className="mr-2 size-4 text-muted-foreground" />
                      <span className="min-w-0 flex-1 truncate">
                        {property.definition.name}
                      </span>
                      {dateProperty?.definition.id ===
                      property.definition.id ? (
                        <IconCheck className="size-4 text-muted-foreground" />
                      ) : null}
                    </DropdownMenuItem>
                  );
                })}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs text-muted-foreground"
            onClick={() => onMonthChange(startOfMonth(new Date()))}
          >
            <IconCalendarEvent className="mr-1 size-3.5" />
            Today
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-7 text-muted-foreground"
            aria-label={dbText("previousMonth")}
            onClick={() => changeMonth(-1)}
          >
            <IconArrowUp className="size-3.5 -rotate-90" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-7 text-muted-foreground"
            aria-label={dbText("nextMonth")}
            onClick={() => changeMonth(1)}
          >
            <IconArrowUp className="size-3.5 rotate-90" />
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex h-16 items-center gap-2 px-2 text-sm text-muted-foreground">
          <Spinner className="size-4" />
          {dbText("loadingCalendar")}
        </div>
      ) : dateProperties.length === 0 ? (
        <div className="flex min-h-24 items-center justify-between gap-3 px-2 py-4 text-sm text-muted-foreground">
          <span>{dbText("addADatePropertyToUseCalendarView")}</span>
          {canEdit ? (
            <AddProperty
              documentId={databaseDocumentId}
              databaseId={databaseId}
              source={source}
              sources={sources}
              onConnectSource={onConnectSource}
              openRequestId={addPropertyOpenRequestId}
              onOpenRequestHandled={onAddPropertyOpenRequestHandled}
            />
          ) : null}
        </div>
      ) : databaseViewHasNoMatchingPages(
          items.length,
          hasSearch,
          activeFilters.length,
        ) ? (
        <DatabaseNoMatchingPages onClear={onClearResultConstraints} />
      ) : (
        <>
          <div
            data-database-calendar-surface="true"
            className="min-w-0 max-w-full overflow-hidden"
          >
            <div className="w-full min-w-0">
              <div className="grid grid-cols-7 border-t border-border text-xs font-medium text-muted-foreground">
                {CALENDAR_WEEKDAYS.map((weekday) => (
                  <div
                    key={weekday}
                    className="min-w-0 border-r border-border px-2 py-1.5 last:border-r-0"
                  >
                    {weekday}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 border-t border-border">
                {monthDays.map((day) => {
                  const dateKey = calendarDateKey(day);
                  const dayItems = itemsByDate.get(dateKey) ?? [];
                  const inMonth = day.getMonth() === month.getMonth();
                  return (
                    <section
                      key={dateKey}
                      className={cn(
                        "group min-w-0 border-r border-b border-border bg-background p-1.5 last:border-r-0",
                        !inMonth && "bg-muted/25 text-muted-foreground",
                      )}
                      aria-label={`${dateKey} calendar day`}
                    >
                      <div className="mb-1 flex h-6 items-center justify-between gap-1">
                        {dayItems.length > 0 ? (
                          <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">
                            {dayItems.length}
                          </span>
                        ) : (
                          <span aria-hidden="true" />
                        )}
                        <span className="ml-auto flex items-center gap-1">
                          {canCreateOnDay ? (
                            <NewCalendarCard
                              dateKey={dateKey}
                              disabled={isCreating}
                              isPending={isCreating}
                              onCreate={onCreateCard}
                            />
                          ) : null}
                          <span
                            className={cn(
                              "flex size-6 items-center justify-center rounded-full text-xs font-medium",
                              dateKey === calendarDateKey(new Date()) &&
                                "bg-foreground text-background",
                            )}
                          >
                            {day.getDate()}
                          </span>
                        </span>
                      </div>
                      <div className="grid min-h-28 gap-1">
                        {dayItems.map((item) => (
                          <DatabaseCalendarCard
                            key={item.id}
                            item={item}
                            databaseDocumentId={databaseDocumentId}
                            properties={visibleProperties}
                            canEdit={canEdit}
                            onPreviewItem={onPreview}
                            onDeletedPreviewItem={onDeletedPreviewItem}
                            onPreview={() => onPreview(item)}
                            onOpenPage={() => onOpenPage(item)}
                          />
                        ))}
                      </div>
                    </section>
                  );
                })}
              </div>
            </div>
          </div>
          <DatabaseDateViewNoDateSection
            items={noDateItems}
            databaseDocumentId={databaseDocumentId}
            properties={visibleProperties}
            canEdit={canEdit}
            onPreview={onPreview}
            onDeletedPreviewItem={onDeletedPreviewItem}
            onOpenPage={onOpenPage}
          />
        </>
      )}
    </div>
  );
}

export function DatabaseDateViewNoDateSection({
  items,
  databaseDocumentId,
  properties,
  canEdit,
  onPreview,
  onDeletedPreviewItem,
  onOpenPage,
}: {
  items: ContentDatabaseItem[];
  databaseDocumentId: string;
  properties: DocumentProperty[];
  canEdit: boolean;
  onPreview: (item: ContentDatabaseItem) => void;
  onDeletedPreviewItem: (item: ContentDatabaseItem) => boolean;
  onOpenPage: (item: ContentDatabaseItem) => void;
}) {
  if (items.length === 0) return null;

  return (
    <section className="border-t border-border bg-muted/20 px-2 py-2">
      <div className="mb-2 flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <span className="flex min-w-0 items-center gap-1.5 font-medium">
          <IconCalendarOff className="size-3.5 shrink-0" />
          <span className="truncate">{dbText("noDate")}</span>
        </span>
        <span className="rounded bg-background px-1.5 py-0.5 text-[11px]">
          {items.length}
        </span>
      </div>
      <div className="content-database-calendar-undated-grid grid gap-1">
        {items.map((item) => (
          <DatabaseCalendarCard
            key={item.id}
            item={item}
            databaseDocumentId={databaseDocumentId}
            properties={properties}
            canEdit={canEdit}
            onPreviewItem={onPreview}
            onDeletedPreviewItem={onDeletedPreviewItem}
            onPreview={() => onPreview(item)}
            onOpenPage={() => onOpenPage(item)}
          />
        ))}
      </div>
    </section>
  );
}

function DatabaseCalendarCard({
  item,
  databaseDocumentId,
  properties,
  canEdit,
  onPreviewItem,
  onDeletedPreviewItem,
  onPreview,
  onOpenPage,
}: {
  item: ContentDatabaseItem;
  databaseDocumentId: string;
  properties: DocumentProperty[];
  canEdit: boolean;
  onPreviewItem: (item: ContentDatabaseItem) => void;
  onDeletedPreviewItem: (item: ContentDatabaseItem) => boolean;
  onPreview: () => void;
  onOpenPage: () => void;
}) {
  const visibleProperties = properties.slice(0, 2);
  const inWidget = useIsMcpAppWidgetEmbed();

  return (
    <div
      className="group/card cursor-pointer rounded border border-border bg-background px-2 py-1.5 text-xs shadow-sm transition-colors hover:bg-accent/60"
      {...databaseRowOpenTarget(item.document.id)}
      onClick={openDatabaseItemOnClick(onPreview)}
    >
      <div className="flex min-w-0 items-start gap-1">
        <div className="grid min-w-0 flex-1 gap-1">
          <button
            type="button"
            className="flex min-w-0 items-center gap-1.5 rounded text-left font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            {...databaseRowOpenTarget(item.document.id)}
            onClick={onPreview}
          >
            <DatabaseItemPageIcon
              document={item.document}
              className="size-3.5 text-xs"
              fallbackClassName="size-3.5"
            />
            <span className="truncate">
              {item.document.title || "Untitled"}
            </span>
          </button>
          {visibleProperties.length > 0 ? (
            <span className="grid gap-0.5">
              {visibleProperties.map((property) => {
                const itemProperty =
                  item.properties.find(
                    (candidate) =>
                      candidate.definition.id === property.definition.id,
                  ) ?? property;
                const Icon = TYPE_ICONS[property.definition.type];
                return (
                  <span
                    key={property.definition.id}
                    className="flex min-w-0 items-center gap-1 text-muted-foreground"
                  >
                    <Icon className="size-3 shrink-0" />
                    <span className="truncate">
                      {displayValue(itemProperty, undefined, "compact", {
                        interactiveUrls: true,
                      })}
                    </span>
                  </span>
                );
              })}
            </span>
          ) : null}
        </div>
        {databaseItemHasRowMenu(item, canEdit, inWidget) ? (
          <RowActionsCell
            item={item}
            databaseDocumentId={databaseDocumentId}
            canEdit={canEdit}
            canReorder={false}
            canMoveUp={false}
            canMoveDown={false}
            showReorderActions={false}
            onPreviewItem={onPreviewItem}
            onDeletedPreviewItem={onDeletedPreviewItem}
            onOpenPage={onOpenPage}
          />
        ) : null}
      </div>
    </div>
  );
}
function NewCalendarCard({
  dateKey,
  disabled,
  isPending,
  onCreate,
}: {
  dateKey: string;
  disabled: boolean;
  isPending: boolean;
  onCreate: (
    dateKey: string,
    title?: string,
  ) => Promise<ContentDatabaseItem | null>;
}) {
  async function createCard() {
    if (disabled) return;
    await onCreate(dateKey, "");
  }

  return (
    <button
      type="button"
      aria-label={`Add page for ${dateKey}`}
      disabled={disabled}
      className="flex size-6 shrink-0 items-center justify-center rounded text-muted-foreground opacity-0 transition-opacity hover:bg-muted hover:text-foreground hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40 group-focus-within:opacity-100 group-hover:opacity-100"
      onClick={() => void createCard()}
    >
      {isPending ? (
        <Spinner className="size-3.5" />
      ) : (
        <IconPlus className="size-3.5" />
      )}
    </button>
  );
}

const BOARD_UNGROUPED_VALUE = "__ungrouped__";

export interface DatabaseBoardGroup {
  id: string;
  label: string;
  property: DocumentProperty | null;
  value: DocumentPropertyValue;
  items: ContentDatabaseItem[];
}

function DatabaseBoardView({
  databaseId,
  activeView,
  properties,
  items,
  groupProperty,
  databaseDocumentId,
  canEdit,
  canCreateItems,
  isLoading,
  isCreating,
  isMoving,
  source,
  sources,
  addPropertyOpenRequestId,
  onAddPropertyOpenRequestHandled,
  onConnectSource,
  hasActiveConstraints,
  collapsedGroupIds,
  hideEmptyGroups,
  onClearResultConstraints,
  onGroupByChange,
  onHideEmptyGroupsChange,
  onCreateCard,
  onMoveCard,
  onGroupCollapsedChange,
  onGroupsCollapsedChange,
  onPreview,
  onDeletedPreviewItem,
  onOpenPage,
}: {
  databaseId: string;
  activeView: ContentDatabaseView;
  properties: DocumentProperty[];
  items: ContentDatabaseItem[];
  groupProperty: DocumentProperty | null;
  databaseDocumentId: string;
  canEdit: boolean;
  canCreateItems: boolean;
  isLoading: boolean;
  isCreating: boolean;
  isMoving: boolean;
  source: ContentDatabaseSource | null;
  sources: ContentDatabaseSource[];
  addPropertyOpenRequestId: number;
  onAddPropertyOpenRequestHandled: (requestId: number) => void;
  onConnectSource: () => void;
  hasActiveConstraints: boolean;
  collapsedGroupIds: string[];
  hideEmptyGroups: boolean;
  onClearResultConstraints: () => void;
  onGroupByChange: (propertyId: string | null) => void;
  onHideEmptyGroupsChange: (hideEmptyGroups: boolean) => void;
  onCreateCard: (
    group: DatabaseBoardGroup,
    title?: string,
  ) => Promise<ContentDatabaseItem | null>;
  onMoveCard: (
    item: ContentDatabaseItem,
    group: DatabaseBoardGroup,
  ) => Promise<void>;
  onGroupCollapsedChange: (groupId: string, collapsed: boolean) => void;
  onGroupsCollapsedChange: (groupIds: string[], collapsed: boolean) => void;
  onPreview: (item: ContentDatabaseItem) => void;
  onDeletedPreviewItem: (item: ContentDatabaseItem) => boolean;
  onOpenPage: (item: ContentDatabaseItem) => void;
}) {
  const groupableProperties = databaseBoardGroupableProperties(properties);
  const groups = databaseVisibleGroups(
    databaseBoardGroups(items, properties, activeView.groupByPropertyId),
    hideEmptyGroups,
  );
  const cardProperties = databaseBoardVisibleCardProperties(
    properties,
    items,
    activeView,
    groupProperty?.definition.id ?? null,
  );
  const [draggedItem, setDraggedItem] = useState<ContentDatabaseItem | null>(
    null,
  );
  const [dropGroupId, setDropGroupId] = useState<string | null>(null);
  const configureProperty = useConfigureDocumentProperty(
    databaseDocumentId,
    databaseId,
  );
  const t = useT();
  const canCreateGroup =
    canEdit && !!groupProperty && databaseBoardCanCreateGroup(groupProperty);

  async function dropCard(group: DatabaseBoardGroup) {
    if (!draggedItem || !group.property || isMoving) return;
    try {
      await onMoveCard(draggedItem, group);
    } catch (err) {
      toast.error(dbText("failedToMoveCard"), {
        description:
          err instanceof Error ? err.message : dbText("somethingWentWrong"),
      });
    } finally {
      setDraggedItem(null);
      setDropGroupId(null);
    }
  }

  async function createGroup(name: string) {
    if (!groupProperty || !databaseBoardCanCreateGroup(groupProperty)) return;
    const optionName = name.trim();
    if (!optionName) return;
    const options = groupProperty.definition.options.options ?? [];
    const option = nextPropertyOption(optionName, options);
    await configureProperty.mutateAsync({
      id: groupProperty.definition.id,
      documentId: databaseDocumentId,
      name: groupProperty.definition.name,
      type: groupProperty.definition.type,
      visibility: groupProperty.definition.visibility,
      options: { options: [...options, option] },
      ...propertyReadPrecondition(groupProperty.definition),
    });
  }

  async function configureGroupProperty(
    property: DocumentProperty,
    options: DocumentProperty["definition"]["options"],
  ) {
    await configureProperty.mutateAsync({
      id: property.definition.id,
      documentId: databaseDocumentId,
      name: property.definition.name,
      type: property.definition.type,
      visibility: property.definition.visibility,
      options,
      ...propertyReadPrecondition(property.definition),
    });
  }

  async function renameGroup(group: DatabaseBoardGroup, name: string) {
    const option = databaseBoardOptionForGroup(group);
    if (!group.property || !option) return;
    const options = group.property.definition.options.options ?? [];
    const nextOptions = renamePropertyOption(options, option.id, name);
    if (nextOptions === options) return;
    await configureGroupProperty(group.property, { options: nextOptions });
  }

  async function recolorGroup(
    group: DatabaseBoardGroup,
    color: DocumentPropertyOptionColor,
  ) {
    const option = databaseBoardOptionForGroup(group);
    if (!group.property || !option || option.color === color) return;
    const options = group.property.definition.options.options ?? [];
    const nextOptions = updatePropertyOptionColor(options, option.id, color);
    await configureGroupProperty(group.property, { options: nextOptions });
  }

  async function removeGroup(group: DatabaseBoardGroup) {
    const option = databaseBoardOptionForGroup(group);
    if (!group.property || !option) return;
    const options = group.property.definition.options.options ?? [];
    const nextOptions = removePropertyOption(options, option.id);
    if (nextOptions === options) return;
    try {
      await configureGroupProperty(group.property, { options: nextOptions });
    } catch (error) {
      if (isStalePropertyRead(error)) return;
      reportWriteFailure(error, {
        label: optionRemovalErrorMessage(error, {
          inUse: t("editor.properties.optionInUse", { name: option.name }),
          keptByRule: t("editor.properties.optionKeptByRule", {
            name: option.name,
          }),
        }),
      });
    }
  }

  return (
    <div className="border-b border-border">
      <div className="flex min-h-9 items-center justify-between gap-2 border-t border-border px-1 py-1">
        <div className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
          <IconLayoutKanban className="size-4 shrink-0" />
          <span className="truncate">
            Grouped by {groupProperty?.definition.name ?? "No property"}
          </span>
        </div>
        {canEdit && groupableProperties.length > 0 ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 gap-1.5 px-2 text-xs text-muted-foreground"
              >
                Group
                <IconChevronDown className="size-3.5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel className="text-muted-foreground">
                {dbText("groupBy")}
              </DropdownMenuLabel>
              {groupableProperties.map((property) => {
                const Icon = TYPE_ICONS[property.definition.type];
                return (
                  <DropdownMenuItem
                    key={property.definition.id}
                    onSelect={(event) => {
                      event.preventDefault();
                      onGroupByChange(property.definition.id);
                    }}
                  >
                    <Icon className="mr-2 size-4 text-muted-foreground" />
                    <span className="min-w-0 flex-1 truncate">
                      {property.definition.name}
                    </span>
                    {groupProperty?.definition.id === property.definition.id ? (
                      <IconCheck className="size-4 text-muted-foreground" />
                    ) : null}
                  </DropdownMenuItem>
                );
              })}
              {groupProperty ? (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onSelect={(event) => {
                      event.preventDefault();
                      onHideEmptyGroupsChange(!hideEmptyGroups);
                    }}
                  >
                    <span className="flex-1">{dbText("hideEmptyGroups")}</span>
                    {hideEmptyGroups ? (
                      <IconCheck className="size-4 text-muted-foreground" />
                    ) : null}
                  </DropdownMenuItem>
                </>
              ) : null}
              {groupProperty ? (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    disabled={groups.length === 0}
                    onSelect={(event) => {
                      event.preventDefault();
                      onGroupsCollapsedChange(
                        groups.map((group) => group.id),
                        true,
                      );
                    }}
                  >
                    {dbText("collapseAllGroups")}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    disabled={groups.length === 0}
                    onSelect={(event) => {
                      event.preventDefault();
                      onGroupsCollapsedChange(
                        groups.map((group) => group.id),
                        false,
                      );
                    }}
                  >
                    {dbText("expandAllGroups")}
                  </DropdownMenuItem>
                </>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
      </div>

      {isLoading ? (
        <div className="flex h-16 items-center gap-2 px-2 text-sm text-muted-foreground">
          <Spinner className="size-4" />
          {dbText("loadingBoard")}
        </div>
      ) : groupableProperties.length === 0 ? (
        <div className="flex min-h-24 items-center justify-between gap-3 px-2 py-4 text-sm text-muted-foreground">
          <span>{dbText("addAStatusSelectMultiSelectOrCheckbox2")}</span>
          {canEdit ? (
            <AddProperty
              documentId={databaseDocumentId}
              databaseId={databaseId}
              source={source}
              sources={sources}
              onConnectSource={onConnectSource}
              openRequestId={addPropertyOpenRequestId}
              onOpenRequestHandled={onAddPropertyOpenRequestHandled}
            />
          ) : null}
        </div>
      ) : (
        <>
          {groups.every((group) => group.items.length === 0) &&
          hasActiveConstraints ? (
            <DatabaseNoMatchingPages onClear={onClearResultConstraints} />
          ) : null}
          <div className="flex min-h-72 gap-3 overflow-x-auto px-1 py-3">
            {groups.map((group) => {
              const collapsed = databaseGroupIsCollapsed(
                collapsedGroupIds,
                group.id,
              );
              return (
                <section
                  key={group.id}
                  className={cn(
                    "group flex shrink-0 flex-col rounded-md border border-transparent bg-muted/35 transition-[width,background-color,border-color]",
                    collapsed ? "w-12" : "w-72",
                    dropGroupId === group.id && "border-primary/60 bg-muted/70",
                  )}
                  aria-label={`${group.label} board column`}
                  onDragOver={(event) => {
                    if (!canEdit || !group.property || !draggedItem || isMoving)
                      return;
                    event.preventDefault();
                    event.dataTransfer.dropEffect = "move";
                    setDropGroupId(group.id);
                  }}
                  onDragLeave={() => setDropGroupId(null)}
                  onDrop={(event) => {
                    event.preventDefault();
                    void dropCard(group);
                  }}
                >
                  <DatabaseBoardColumnHeader
                    group={group}
                    canEdit={canEdit}
                    disabled={configureProperty.isPending}
                    collapsed={collapsed}
                    onCollapsedChange={(nextCollapsed) =>
                      onGroupCollapsedChange(group.id, nextCollapsed)
                    }
                    onRename={renameGroup}
                    onColorChange={recolorGroup}
                    onRemove={removeGroup}
                  />
                  {collapsed ? null : (
                    <div className="grid gap-2 p-2">
                      {group.items.map((item) => (
                        <DatabaseBoardCard
                          key={`${group.id}-${item.id}`}
                          item={item}
                          databaseDocumentId={databaseDocumentId}
                          properties={cardProperties}
                          canEdit={canEdit}
                          draggable={canEdit && !!group.property && !isMoving}
                          isDragging={draggedItem?.id === item.id}
                          onDragStart={(event) => {
                            setDraggedItem(item);
                            event.dataTransfer.effectAllowed = "move";
                            event.dataTransfer.setData("text/plain", item.id);
                          }}
                          onDragEnd={() => {
                            setDraggedItem(null);
                            setDropGroupId(null);
                          }}
                          onPreviewItem={onPreview}
                          onDeletedPreviewItem={onDeletedPreviewItem}
                          onPreview={() => onPreview(item)}
                          onOpenPage={() => onOpenPage(item)}
                        />
                      ))}
                      {group.items.length === 0 &&
                      hasActiveConstraints &&
                      !groups.every(
                        (candidate) => candidate.items.length === 0,
                      ) ? (
                        <div className="rounded border border-dashed border-border bg-background/50 px-3 py-4 text-sm text-muted-foreground">
                          {dbText("noMatchingPages")}
                        </div>
                      ) : null}
                      {canEdit && canCreateItems ? (
                        <NewBoardCard
                          group={group}
                          disabled={isCreating}
                          isPending={isCreating}
                          onCreate={onCreateCard}
                        />
                      ) : null}
                    </div>
                  )}
                </section>
              );
            })}
            {canCreateGroup ? (
              <NewBoardGroupColumn
                disabled={configureProperty.isPending}
                isPending={configureProperty.isPending}
                onCreate={createGroup}
              />
            ) : null}
          </div>
        </>
      )}
    </div>
  );
}

function DatabaseBoardColumnHeader({
  group,
  canEdit,
  disabled,
  collapsed,
  onCollapsedChange,
  onRename,
  onColorChange,
  onRemove,
}: {
  group: DatabaseBoardGroup;
  canEdit: boolean;
  disabled: boolean;
  collapsed: boolean;
  onCollapsedChange: (collapsed: boolean) => void;
  onRename: (group: DatabaseBoardGroup, name: string) => Promise<void>;
  onColorChange: (
    group: DatabaseBoardGroup,
    color: DocumentPropertyOptionColor,
  ) => Promise<void>;
  onRemove: (group: DatabaseBoardGroup) => Promise<void>;
}) {
  const option = databaseBoardOptionForGroup(group);
  const canManageGroup = canEdit && !!option;
  const [name, setName] = useState(group.label);

  useEffect(() => {
    setName(group.label);
  }, [group.label]);

  async function submitRename() {
    const nextName = name.trim();
    if (!canManageGroup || disabled || !nextName) {
      setName(group.label);
      return;
    }
    if (nextName !== group.label) await onRename(group, nextName);
  }

  if (collapsed) {
    return (
      <div className="flex min-h-72 w-full flex-col items-center gap-2 px-1 py-2">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={`Expand ${group.label} board group`}
          className="size-7 shrink-0 text-muted-foreground hover:text-foreground"
          onClick={() => onCollapsedChange(false)}
        >
          <IconChevronRight className="size-4" />
        </Button>
        {option ? (
          <span
            aria-hidden
            className={cn(
              "size-2.5 shrink-0 rounded-full",
              OPTION_COLOR_CLASSES[option.color],
            )}
          />
        ) : null}
        <span className="[writing-mode:vertical-rl] max-h-44 rotate-180 truncate text-sm font-medium">
          {group.label}
        </span>
        <span className="rounded bg-background px-1.5 py-0.5 text-xs text-muted-foreground">
          {group.items.length}
        </span>
      </div>
    );
  }

  return (
    <div className="flex h-10 items-center justify-between gap-2 border-b border-border/70 px-2">
      <div className="flex min-w-0 items-center gap-2">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={`Collapse ${group.label} board group`}
          className="-ml-1 size-7 shrink-0 text-muted-foreground opacity-0 transition-opacity hover:text-foreground group-hover:opacity-100 focus-visible:opacity-100"
          onClick={() => onCollapsedChange(true)}
        >
          <IconChevronRight className="size-4 rotate-90" />
        </Button>
        {option ? (
          <span
            aria-hidden
            className={cn(
              "size-2.5 shrink-0 rounded-full",
              OPTION_COLOR_CLASSES[option.color],
            )}
          />
        ) : null}
        <span className="truncate text-sm font-medium">{group.label}</span>
        <span className="rounded bg-background px-1.5 py-0.5 text-xs text-muted-foreground">
          {group.items.length}
        </span>
      </div>
      {canManageGroup ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={disabled}
              aria-label={`Board group menu for ${group.label}`}
              className="size-7 shrink-0 text-muted-foreground opacity-0 transition-opacity hover:text-foreground group-hover:opacity-100 data-[state=open]:opacity-100"
            >
              <IconDots className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <div className="grid gap-1 px-2 py-1.5">
              <DropdownMenuLabel className="px-0 py-0 text-xs text-muted-foreground">
                {dbText("groupName")}
              </DropdownMenuLabel>
              <Input
                size="sm"
                value={name}
                disabled={disabled}
                aria-label={`Rename board group ${group.label}`}
                onChange={(event) => setName(event.target.value)}
                onBlur={() => void submitRename()}
                onKeyDown={(event) => {
                  event.stopPropagation();
                  if (event.key === "Enter") {
                    event.preventDefault();
                    void submitRename();
                    event.currentTarget.blur();
                  }
                  if (event.key === "Escape") {
                    setName(group.label);
                    event.currentTarget.blur();
                  }
                }}
              />
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuSub>
              <DropdownMenuSubTrigger disabled={disabled}>
                Color
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent className="w-44">
                {OPTION_COLORS.map((color) => (
                  <DropdownMenuItem
                    key={color}
                    onSelect={() => void onColorChange(group, color)}
                  >
                    <span
                      aria-hidden
                      className={cn(
                        "mr-2 size-3 rounded-full",
                        OPTION_COLOR_CLASSES[color],
                      )}
                    />
                    <span className="flex-1 capitalize">{color}</span>
                    {option.color === color ? (
                      <IconCheck className="size-4 text-muted-foreground" />
                    ) : null}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuSubContent>
            </DropdownMenuSub>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              disabled={disabled}
              className="text-destructive focus:text-destructive"
              onSelect={() => void onRemove(group)}
            >
              {dbText("deleteGroup")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
    </div>
  );
}

function DatabaseBoardCard({
  item,
  databaseDocumentId,
  properties,
  canEdit,
  draggable,
  isDragging,
  onDragStart,
  onDragEnd,
  onPreviewItem,
  onDeletedPreviewItem,
  onPreview,
  onOpenPage,
}: {
  item: ContentDatabaseItem;
  databaseDocumentId: string;
  properties: DocumentProperty[];
  canEdit: boolean;
  draggable: boolean;
  isDragging: boolean;
  onDragStart: (event: ReactDragEvent<HTMLDivElement>) => void;
  onDragEnd: () => void;
  onPreviewItem: (item: ContentDatabaseItem) => void;
  onDeletedPreviewItem: (item: ContentDatabaseItem) => boolean;
  onPreview: () => void;
  onOpenPage: () => void;
}) {
  const visibleProperties = properties.slice(0, 3);
  const inWidget = useIsMcpAppWidgetEmbed();

  return (
    // The whole card drags and opens, but only the title is the button, so
    // links in its values stay links.
    <div
      draggable={draggable}
      className={cn(
        "group/card cursor-pointer rounded-md border border-border bg-background p-2 shadow-sm transition-colors hover:bg-accent/60",
        draggable && "cursor-grab active:cursor-grabbing",
        isDragging && "opacity-45",
      )}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      {...databaseRowOpenTarget(item.document.id)}
      onClick={openDatabaseItemOnClick(onPreview)}
    >
      <div className="flex min-w-0 items-start gap-1">
        <div className="grid min-w-0 flex-1 gap-2">
          <button
            type="button"
            className="flex min-w-0 items-center gap-1.5 rounded text-left text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            {...databaseRowOpenTarget(item.document.id)}
            onClick={onPreview}
          >
            <DatabaseItemPageIcon
              document={item.document}
              className="size-4 text-sm"
              fallbackClassName="size-4"
            />
            <span className="min-w-0 truncate">
              {item.document.title || "Untitled"}
            </span>
            {!canEdit ? null : (
              <span className="sr-only">{dbText("openPage")}</span>
            )}
          </button>
          {visibleProperties.length > 0 ? (
            <span className="grid gap-1">
              {visibleProperties.map((property) => {
                const itemProperty =
                  item.properties.find(
                    (candidate) =>
                      candidate.definition.id === property.definition.id,
                  ) ?? property;
                const Icon = TYPE_ICONS[property.definition.type];
                return (
                  <span
                    key={property.definition.id}
                    className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground"
                  >
                    <Icon className="size-3.5 shrink-0" />
                    <span className="truncate">
                      {displayValue(itemProperty, undefined, "compact", {
                        interactiveUrls: true,
                      })}
                    </span>
                  </span>
                );
              })}
            </span>
          ) : null}
        </div>
        {databaseItemHasRowMenu(item, canEdit, inWidget) ? (
          <RowActionsCell
            item={item}
            databaseDocumentId={databaseDocumentId}
            canEdit={canEdit}
            canReorder={false}
            canMoveUp={false}
            canMoveDown={false}
            showReorderActions={false}
            onPreviewItem={onPreviewItem}
            onDeletedPreviewItem={onDeletedPreviewItem}
            onOpenPage={onOpenPage}
          />
        ) : null}
      </div>
    </div>
  );
}

function NewBoardGroupColumn({
  disabled,
  isPending,
  onCreate,
}: {
  disabled: boolean;
  isPending: boolean;
  onCreate: (name: string) => Promise<void>;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");

  async function submitNewGroup() {
    const nextName = name.trim();
    if (disabled || !nextName) return;
    await onCreate(nextName);
    setName("");
    inputRef.current?.focus();
  }

  return (
    <form
      className="flex w-72 shrink-0 flex-col rounded-md border border-dashed border-border/80 bg-background/50 p-2 transition-colors hover:bg-muted/25 focus-within:bg-muted/25"
      onSubmit={(event) => {
        event.preventDefault();
        void submitNewGroup();
      }}
    >
      <label className="flex h-9 min-w-0 items-center gap-2 px-1 text-sm text-muted-foreground">
        {isPending ? (
          <Spinner className="size-4 shrink-0" />
        ) : (
          <IconPlus className="size-4 shrink-0" />
        )}
        <input
          ref={inputRef}
          value={name}
          disabled={disabled}
          aria-label={dbText("newBoardGroupName")}
          placeholder={dbText("newGroup")}
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              void submitNewGroup();
            }
            if (event.key === "Escape") {
              setName("");
              event.currentTarget.blur();
            }
          }}
          className="h-7 min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground focus:placeholder:text-muted-foreground/70"
        />
      </label>
    </form>
  );
}

function NewBoardCard({
  group,
  disabled,
  isPending,
  onCreate,
}: {
  group: DatabaseBoardGroup;
  disabled: boolean;
  isPending: boolean;
  onCreate: (
    group: DatabaseBoardGroup,
    title?: string,
  ) => Promise<ContentDatabaseItem | null>;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState("");

  async function submitNewCard() {
    if (disabled) return;
    const createdItem = await onCreate(group, title.trim());
    setTitle("");
    if (!createdItem) inputRef.current?.focus();
  }

  return (
    <form
      className="rounded-md border border-dashed border-transparent bg-transparent p-1 transition-colors focus-within:border-border focus-within:bg-background/80 hover:bg-background/60"
      onSubmit={(event) => {
        event.preventDefault();
        void submitNewCard();
      }}
    >
      <label className="flex h-8 min-w-0 items-center gap-2 px-1 text-sm text-muted-foreground">
        {isPending ? (
          <Spinner className="size-4 shrink-0" />
        ) : (
          <IconPlus className="size-4 shrink-0" />
        )}
        <input
          ref={inputRef}
          value={title}
          disabled={disabled}
          aria-label={`New ${group.label} board card title`}
          placeholder={dbText("newPage")}
          onChange={(event) => setTitle(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              void submitNewCard();
            }
            if (event.key === "Escape") {
              setTitle("");
              event.currentTarget.blur();
            }
          }}
          className="h-7 min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground focus:placeholder:text-muted-foreground/70"
        />
      </label>
    </form>
  );
}

function WorkspaceSourceMenuRow({
  label,
  properties,
  columnWidths,
  rowDensity,
  actionColumnWidth = ACTION_COLUMN_WIDTH,
  propertyValues,
}: {
  label: string;
  properties: DocumentProperty[];
  columnWidths: Record<string, number>;
  rowDensity: DatabaseRowDensity;
  actionColumnWidth?: number;
  propertyValues?: Record<string, DocumentPropertyValue>;
}) {
  return (
    <WorkspaceSourceMenu propertyValues={propertyValues}>
      <DatabaseTableGrid
        type="button"
        aria-label={label}
        className={cn(
          "grid w-full border-t border-border/35 text-left text-sm text-muted-foreground transition-colors hover:bg-muted/35 hover:text-foreground focus-visible:bg-muted/35 focus-visible:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
          databaseTableRowDensityClass(rowDensity),
        )}
        propertyIds={properties.map((property) => property.definition.id)}
        widths={Object.fromEntries(
          ["name", ...properties.map((property) => property.definition.id)].map(
            (id) => [id, columnWidth(id, columnWidths)],
          ),
        )}
        actionWidth={actionColumnWidth}
        as="button"
        nameCell={
          <span
            className={cn(
              "flex min-w-0 items-center gap-2",
              databaseTableCellDensityClass(rowDensity),
            )}
          >
            <IconPlus className="size-4 shrink-0" />
            <span className="h-7 min-w-0 flex-1 truncate leading-7">
              {label}
            </span>
          </span>
        }
        propertyCells={properties.map((property) => (
          <span key={property.definition.id} />
        ))}
        actions={<span />}
      />
    </WorkspaceSourceMenu>
  );
}

function NewDatabaseRow({
  label,
  properties,
  columnWidths,
  rowDensity,
  disabled,
  isPending,
  onCreate,
  actionColumnWidth = ACTION_COLUMN_WIDTH,
}: {
  label: string;
  properties: DocumentProperty[];
  columnWidths: Record<string, number>;
  rowDensity: DatabaseRowDensity;
  disabled: boolean;
  isPending: boolean;
  onCreate: CreateDatabaseRowHandler;
  actionColumnWidth?: number;
}) {
  async function submitNewRow() {
    if (disabled) return;
    await onCreate("");
  }

  return (
    <DatabaseTableGrid
      type="button"
      data-database-new-row=""
      aria-label={label}
      disabled={disabled}
      className={cn(
        "grid w-full border-t border-border/35 text-left text-sm text-muted-foreground transition-colors hover:bg-muted/35 hover:text-foreground focus-visible:bg-muted/35 focus-visible:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60",
        databaseTableRowDensityClass(rowDensity),
      )}
      onClick={() => void submitNewRow()}
      propertyIds={properties.map((property) => property.definition.id)}
      widths={Object.fromEntries(
        ["name", ...properties.map((property) => property.definition.id)].map(
          (id) => [id, columnWidth(id, columnWidths)],
        ),
      )}
      actionWidth={actionColumnWidth}
      as="button"
      nameCell={
        <span
          className={cn(
            "flex min-w-0 items-center gap-2",
            databaseTableCellDensityClass(rowDensity),
          )}
        >
          {isPending ? (
            <Spinner className="size-4 shrink-0" />
          ) : (
            <IconPlus className="size-4 shrink-0" />
          )}
          <span className="h-7 min-w-0 flex-1 truncate leading-7">{label}</span>
        </span>
      }
      propertyCells={properties.map((property) => (
        <span key={property.definition.id} />
      ))}
      actions={<span />}
    />
  );
}

function DatabaseBlankDefaultRows({
  rowCount,
  actionColumnWidth,
}: {
  rowCount: number;
  actionColumnWidth: number;
}) {
  return (
    <div aria-hidden="true">
      {Array.from({ length: rowCount }).map((_, index) => (
        <DatabaseTableGrid
          key={index}
          className="grid h-8 border-t border-border/30"
          propertyIds={[]}
          widths={{ name: DATABASE_NAME_COLUMN_DEFAULT_WIDTH }}
          actionWidth={actionColumnWidth}
          nameCell={<span />}
          propertyCells={[]}
          actions={<span className="border-r border-border/25" />}
        />
      ))}
    </div>
  );
}

export function databaseGridColumns(
  properties: Pick<DocumentProperty, "definition">[],
  canEdit: boolean,
  columnWidths: Record<string, number> = {},
  actionColumnWidth = ACTION_COLUMN_WIDTH,
) {
  const widths = databaseTableColumnWidths(
    databaseTableColumnSizings(properties),
    columnWidths,
  );
  return [
    `${columnWidth("name", widths)}px`,
    ...properties.map(
      (property) => `${columnWidth(property.definition.id, widths)}px`,
    ),
    canEdit ? `${actionColumnWidth}px` : "",
  ]
    .filter(Boolean)
    .join(" ");
}

function columnWidth(key: ColumnKey, columnWidths: Record<string, number>) {
  return (
    columnWidths[key] ??
    (key === "name"
      ? DATABASE_NAME_COLUMN_DEFAULT_WIDTH
      : DATABASE_PROPERTY_COLUMN_DEFAULT_WIDTH)
  );
}

export function defaultDatabaseViewConfig(): ContentDatabaseViewConfig {
  const view = createDatabaseView("Table", "default");
  return {
    activeViewId: view.id,
    views: [view],
    sorts: view.sorts,
    filters: view.filters,
    columnWidths: view.columnWidths,
  };
}

export function createDatabaseView(
  name: string,
  id = createDatabaseViewId(),
  values: Partial<Omit<ContentDatabaseView, "id" | "name" | "type">> = {},
  type: ContentDatabaseViewType = "table",
): ContentDatabaseView {
  return {
    id,
    name: name.trim() || databaseViewDefaultName(type),
    type,
    icon: values.icon,
    sorts: values.sorts ?? [],
    filters: values.filters ?? [],
    filterMode: normalizeClientDatabaseFilterMode(values.filterMode),
    columnWidths: values.columnWidths ?? {},
    groupByPropertyId: values.groupByPropertyId ?? null,
    datePropertyId: values.datePropertyId ?? null,
    endDatePropertyId: values.endDatePropertyId ?? null,
    hiddenPropertyIds: values.hiddenPropertyIds ?? [],
    propertyOrderIds: values.propertyOrderIds ?? [],
    tableColumnOrderIds: values.tableColumnOrderIds ?? [],
    collapsedGroupIds: values.collapsedGroupIds ?? [],
    hideEmptyGroups: values.hideEmptyGroups === true,
    calculations: values.calculations ?? {},
    wrapCells: values.wrapCells === true,
    columnWrapOverrides: values.columnWrapOverrides,
    frozenThroughColumnId: values.frozenThroughColumnId,
    rowDensity: normalizeClientDatabaseRowDensity(values.rowDensity),
    openPagesIn: normalizeClientDatabaseOpenPagesIn(values.openPagesIn),
    formQuestions: normalizeClientDatabaseFormQuestions(values.formQuestions),
    ...contentDatabaseItemLayoutField(values.itemLayout),
    ...databaseViewSubItemFields(values),
  };
}

export function normalizeClientDatabaseViewConfig(
  value: Partial<ContentDatabaseViewConfig> | null | undefined,
): ContentDatabaseViewConfig {
  const views = Array.isArray(value?.views)
    ? value.views
        .map((view) => normalizeClientDatabaseView(view))
        .filter((view): view is ContentDatabaseView => !!view)
    : [];
  const normalizedViews =
    views.length > 0
      ? views
      : [
          createDatabaseView("Table", "default", {
            sorts: Array.isArray(value?.sorts)
              ? value.sorts.filter(isDatabaseSort)
              : [],
            filters: Array.isArray(value?.filters)
              ? value.filters.filter(isDatabaseFilter)
              : [],
            columnWidths: normalizeClientColumnWidths(value?.columnWidths),
          }),
        ];
  const activeViewId =
    typeof value?.activeViewId === "string" &&
    normalizedViews.some((view) => view.id === value.activeViewId)
      ? value.activeViewId
      : normalizedViews[0].id;
  const activeView =
    normalizedViews.find((view) => view.id === activeViewId) ??
    normalizedViews[0];

  return {
    activeViewId: activeView.id,
    views: normalizedViews,
    sorts: activeView.sorts,
    filters: activeView.filters,
    columnWidths: activeView.columnWidths,
  };
}

export function activeDatabaseView(config: ContentDatabaseViewConfig) {
  return (
    config.views.find((view) => view.id === config.activeViewId) ??
    config.views[0] ??
    createDatabaseView("Table", "default")
  );
}

export function updateActiveDatabaseView(
  config: ContentDatabaseViewConfig,
  update: (view: ContentDatabaseView) => ContentDatabaseView,
) {
  const normalized = normalizeClientDatabaseViewConfig(config);
  const activeView = activeDatabaseView(normalized);
  const views = normalized.views.map((view) =>
    view.id === activeView.id ? update(view) : view,
  );
  return normalizeClientDatabaseViewConfig({
    ...normalized,
    views,
    activeViewId: activeView.id,
  });
}

export function selectDatabaseView(
  config: ContentDatabaseViewConfig,
  viewId: string,
) {
  return normalizeClientDatabaseViewConfig({
    ...config,
    activeViewId: viewId,
  });
}

export const DATABASE_VIEW_SELECTION_SEARCH_PARAM = "databaseViewId";

export function requestedDatabaseViewId(
  explicitViewId: string | null | undefined,
  savedSelection: string | null | undefined,
) {
  return explicitViewId?.trim() || savedSelection?.trim() || null;
}

export function databaseViewSelectionSearchParam(
  databaseId: string,
  renderMode: "page" | "inline",
  linkedViewsKey: string | null = null,
) {
  if (linkedViewsKey) {
    return `${DATABASE_VIEW_SELECTION_SEARCH_PARAM}:${databaseId}:${linkedViewsKey}`;
  }
  return renderMode === "page"
    ? DATABASE_VIEW_SELECTION_SEARCH_PARAM
    : `${DATABASE_VIEW_SELECTION_SEARCH_PARAM}:${databaseId}`;
}

export function linkedDatabaseViewsSaveKey(
  viewConfig: Pick<ContentDatabaseViewConfig, "views">,
) {
  return JSON.stringify(viewConfig.views);
}

export function databaseSearchParamsWithSelectedView(
  searchParams: URLSearchParams,
  key: string,
  viewId: string | null,
) {
  const next = new URLSearchParams(searchParams);
  if (viewId) next.set(key, viewId);
  else next.delete(key);
  return next;
}

export function databaseViewConfigWithSelectedView(
  viewConfig: ContentDatabaseViewConfig,
  viewId: string | null | undefined,
) {
  const normalized = normalizeClientDatabaseViewConfig(viewConfig);
  if (!viewId || !normalized.views.some((view) => view.id === viewId)) {
    return normalized;
  }
  return selectDatabaseView(normalized, viewId);
}

export function reconcileDatabaseViewSelection({
  savedViewConfig,
  viewConfig,
  requestedViewId,
}: {
  savedViewConfig: ContentDatabaseViewConfig;
  viewConfig: ContentDatabaseViewConfig;
  requestedViewId: string | null;
}) {
  const normalizedViewConfig = normalizeClientDatabaseViewConfig(viewConfig);
  const selectedViewId =
    requestedViewId &&
    normalizedViewConfig.views.some((view) => view.id === requestedViewId)
      ? requestedViewId
      : normalizedViewConfig.activeViewId;
  const requestedViewExists =
    requestedViewId !== null && selectedViewId === requestedViewId;
  const nextViewConfig = databaseViewConfigWithSelectedView(
    normalizedViewConfig,
    selectedViewId,
  );
  const nextSavedViewConfig = databaseViewConfigWithSelectedView(
    savedViewConfig,
    selectedViewId,
  );
  return {
    savedViewConfig: nextSavedViewConfig,
    viewConfig: nextViewConfig,
    selectedViewId,
    requestedViewExists,
  };
}

export function resolveRequestedDatabaseView(
  config: ContentDatabaseViewConfig,
  requestedViewId?: string | null,
): ContentDatabaseViewConfig | null {
  if (!requestedViewId) return config;
  if (!config.views.some((view) => view.id === requestedViewId)) return null;
  return selectDatabaseView(config, requestedViewId);
}

export function exactRequestedDatabaseViewUnavailable(
  requestedViewId: string | null | undefined,
  data: ContentDatabaseResponse | undefined,
): boolean {
  return (
    !!requestedViewId &&
    (isContentDatabaseUnavailable(data) ||
      (!!data &&
        !resolveRequestedDatabaseView(
          normalizeClientDatabaseViewConfig(data.database.viewConfig),
          requestedViewId,
        )))
  );
}

export function addDatabaseView(
  config: ContentDatabaseViewConfig,
  name: string,
  type: ContentDatabaseViewType = "table",
) {
  const normalized = normalizeClientDatabaseViewConfig(config);
  const view = createDatabaseView(
    uniqueDatabaseViewName(
      normalized.views,
      name.trim() || databaseViewDefaultName(type),
    ),
    createDatabaseViewId(),
    {},
    type,
  );
  return normalizeClientDatabaseViewConfig({
    ...normalized,
    activeViewId: view.id,
    views: [...normalized.views, view],
  });
}

export function renameDatabaseView(
  config: ContentDatabaseViewConfig,
  viewId: string,
  name: string,
) {
  const normalized = normalizeClientDatabaseViewConfig(config);
  return normalizeClientDatabaseViewConfig({
    ...normalized,
    views: normalized.views.map((view) =>
      view.id === viewId
        ? { ...view, name: name.trim() || databaseViewDefaultName(view.type) }
        : view,
    ),
  });
}

export function updateDatabaseViewIcon(
  config: ContentDatabaseViewConfig,
  viewId: string,
  icon: ContentDatabaseView["icon"],
) {
  return normalizeClientDatabaseViewConfig({
    ...config,
    views: config.views.map((view) =>
      view.id === viewId ? { ...view, icon } : view,
    ),
  });
}

export function updateDatabaseViewType(
  config: ContentDatabaseViewConfig,
  viewId: string,
  type: ContentDatabaseViewType,
) {
  return normalizeClientDatabaseViewConfig({
    ...config,
    views: config.views.map((view) =>
      view.id === viewId ? { ...view, type } : view,
    ),
  });
}

export function duplicateDatabaseView(
  config: ContentDatabaseViewConfig,
  viewId: string,
) {
  const normalized = normalizeClientDatabaseViewConfig(config);
  const view = normalized.views.find((candidate) => candidate.id === viewId);
  if (!view) return normalized;
  const copy = createDatabaseView(
    uniqueDatabaseViewName(normalized.views, `${view.name} copy`),
    createDatabaseViewId(),
    {
      icon: view.icon,
      sorts: view.sorts,
      filters: view.filters,
      filterMode: view.filterMode,
      columnWidths: view.columnWidths,
      groupByPropertyId: view.groupByPropertyId,
      datePropertyId: view.datePropertyId,
      endDatePropertyId: view.endDatePropertyId,
      hiddenPropertyIds: view.hiddenPropertyIds,
      propertyOrderIds: view.propertyOrderIds,
      tableColumnOrderIds: view.tableColumnOrderIds,
      collapsedGroupIds: view.collapsedGroupIds,
      hideEmptyGroups: view.hideEmptyGroups,
      calculations: view.calculations,
      wrapCells: view.wrapCells,
      columnWrapOverrides: view.columnWrapOverrides,
      frozenThroughColumnId: view.frozenThroughColumnId,
      rowDensity: view.rowDensity,
      openPagesIn: view.openPagesIn,
      formQuestions: view.formQuestions,
      itemLayout: view.itemLayout,
      ...databaseViewSubItemFields(view),
    },
    view.type,
  );
  return normalizeClientDatabaseViewConfig({
    ...normalized,
    activeViewId: copy.id,
    views: [...normalized.views, copy],
  });
}

export type DatabaseViewMoveDirection = "left" | "right";

export function moveDatabaseView(
  config: ContentDatabaseViewConfig,
  viewId: string,
  direction: DatabaseViewMoveDirection,
) {
  const normalized = normalizeClientDatabaseViewConfig(config);
  const index = normalized.views.findIndex((view) => view.id === viewId);
  const targetIndex = direction === "left" ? index - 1 : index + 1;
  if (index < 0 || targetIndex < 0 || targetIndex >= normalized.views.length) {
    return normalized;
  }

  const views = [...normalized.views];
  const target = views[targetIndex];
  views[targetIndex] = views[index];
  views[index] = target;
  return normalizeClientDatabaseViewConfig({
    ...normalized,
    views,
    activeViewId: normalized.activeViewId,
  });
}

export function reorderDatabaseView(
  config: ContentDatabaseViewConfig,
  sourceViewId: string,
  targetViewId: string,
  side: DatabaseDropSide = "before",
) {
  const normalized = normalizeClientDatabaseViewConfig(config);
  if (sourceViewId === targetViewId) return normalized;
  const sourceIndex = normalized.views.findIndex(
    (view) => view.id === sourceViewId,
  );
  const targetIndex = normalized.views.findIndex(
    (view) => view.id === targetViewId,
  );
  if (sourceIndex < 0 || targetIndex < 0) return normalized;

  const views = [...normalized.views];
  const [source] = views.splice(sourceIndex, 1);
  const nextTargetIndex = views.findIndex((view) => view.id === targetViewId);
  views.splice(
    side === "after" ? nextTargetIndex + 1 : nextTargetIndex,
    0,
    source,
  );
  return normalizeClientDatabaseViewConfig({
    ...normalized,
    views,
    activeViewId: normalized.activeViewId,
  });
}

export function deleteDatabaseView(
  config: ContentDatabaseViewConfig,
  viewId: string,
) {
  const normalized = normalizeClientDatabaseViewConfig(config);
  if (normalized.views.length <= 1) return normalized;
  const views = normalized.views.filter((view) => view.id !== viewId);
  return normalizeClientDatabaseViewConfig({
    ...normalized,
    activeViewId:
      normalized.activeViewId === viewId
        ? views[0].id
        : normalized.activeViewId,
    views,
  });
}

function normalizeClientDatabaseView(
  value: Partial<ContentDatabaseView> | null | undefined,
) {
  if (!value || typeof value.id !== "string" || !value.id.trim()) return null;
  const retiredSidebar = value.type === "sidebar";
  const type =
    value.type === "board" ||
    value.type === "list" ||
    value.type === "gallery" ||
    value.type === "calendar" ||
    value.type === "timeline" ||
    value.type === "form"
      ? value.type
      : "table";
  return createDatabaseView(
    typeof value.name === "string"
      ? retiredSidebar && value.name.trim() === "Sidebar"
        ? "Table"
        : value.name
      : databaseViewDefaultName(type),
    value.id,
    {
      icon: value.icon,
      sorts: Array.isArray(value.sorts)
        ? value.sorts.filter(isDatabaseSort)
        : [],
      filters: Array.isArray(value.filters)
        ? value.filters.filter(isDatabaseFilter)
        : [],
      filterMode: normalizeClientDatabaseFilterMode(value.filterMode),
      columnWidths: normalizeClientColumnWidths(value.columnWidths),
      groupByPropertyId:
        typeof value.groupByPropertyId === "string" && value.groupByPropertyId
          ? value.groupByPropertyId
          : null,
      datePropertyId:
        typeof value.datePropertyId === "string" && value.datePropertyId
          ? value.datePropertyId
          : null,
      endDatePropertyId:
        typeof value.endDatePropertyId === "string" && value.endDatePropertyId
          ? value.endDatePropertyId
          : null,
      hiddenPropertyIds: normalizeClientStringList(value.hiddenPropertyIds),
      propertyOrderIds: normalizeClientStringList(value.propertyOrderIds),
      tableColumnOrderIds: normalizeClientStringList(value.tableColumnOrderIds),
      collapsedGroupIds: normalizeClientStringList(value.collapsedGroupIds),
      hideEmptyGroups: value.hideEmptyGroups === true,
      calculations: normalizeClientCalculations(value.calculations),
      wrapCells: value.wrapCells === true,
      columnWrapOverrides: normalizeClientColumnWrapOverrides(
        value.columnWrapOverrides,
      ),
      frozenThroughColumnId: normalizeClientFrozenThroughColumnId(
        value.frozenThroughColumnId,
      ),
      rowDensity: normalizeClientDatabaseRowDensity(value.rowDensity),
      openPagesIn: normalizeClientDatabaseOpenPagesIn(value.openPagesIn),
      formQuestions: normalizeClientDatabaseFormQuestions(value.formQuestions),
      itemLayout: value.itemLayout,
      ...databaseViewSubItemFields(value),
    },
    type,
  );
}

function normalizeClientDatabaseFormQuestions(value: unknown) {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  return value.flatMap((candidate) => {
    if (!candidate || typeof candidate !== "object") return [];
    const question = candidate as Partial<ContentDatabaseFormQuestion>;
    const key = typeof question.key === "string" ? question.key.trim() : "";
    if (!key || seen.has(key)) return [];
    seen.add(key);
    return [
      {
        key,
        enabled: question.enabled !== false,
        required: question.required === true,
      },
    ];
  });
}

function normalizeClientCalculations(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value).filter(
      (entry): entry is [string, DatabaseColumnCalculation] =>
        typeof entry[0] === "string" && isDatabaseColumnCalculation(entry[1]),
    ),
  );
}

function normalizeClientColumnWidths(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value).filter(
      (entry): entry is [string, number] =>
        typeof entry[0] === "string" &&
        typeof entry[1] === "number" &&
        Number.isFinite(entry[1]),
    ),
  );
}

function normalizeClientStringList(value: unknown) {
  return Array.isArray(value)
    ? [
        ...new Set(
          value.filter((item): item is string => typeof item === "string"),
        ),
      ]
    : [];
}

function isDatabaseSort(value: unknown): value is DatabaseSort {
  if (!value || typeof value !== "object") return false;
  const sort = value as Partial<DatabaseSort>;
  return (
    typeof sort.key === "string" &&
    typeof sort.label === "string" &&
    (sort.direction === "asc" || sort.direction === "desc")
  );
}

function isDatabaseFilter(value: unknown): value is DatabaseFilter {
  if (!value || typeof value !== "object") return false;
  const filter = value as Partial<DatabaseFilter>;
  return (
    typeof filter.key === "string" &&
    typeof filter.label === "string" &&
    typeof filter.operator === "string" &&
    typeof filter.value === "string"
  );
}

function isDatabaseColumnCalculation(
  value: unknown,
): value is DatabaseColumnCalculation {
  return (
    value === "count_all" ||
    value === "count_values" ||
    value === "count_empty" ||
    value === "count_unique" ||
    value === "percent_filled" ||
    value === "percent_empty" ||
    value === "count_checked" ||
    value === "count_unchecked" ||
    value === "percent_checked" ||
    value === "percent_unchecked" ||
    value === "sum" ||
    value === "average" ||
    value === "median" ||
    value === "min" ||
    value === "max" ||
    value === "range" ||
    value === "date_range"
  );
}

function createDatabaseViewId() {
  return `view-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

function databaseViewStateKey(
  databaseId: string,
  viewConfig: ContentDatabaseViewConfig,
) {
  return JSON.stringify({ databaseId, viewConfig });
}

function normalizePersonalDatabaseViewOverrides(
  value: ContentDatabasePersonalViewOverrides | null | undefined,
): PersonalDatabaseViewOverrides | null {
  try {
    if (!value) return null;
    const parsed = value as Partial<PersonalDatabaseViewOverrides>;
    if (
      parsed.version !== PERSONAL_DATABASE_VIEW_OVERRIDES_VERSION ||
      !Array.isArray(parsed.views)
    ) {
      return null;
    }

    return {
      version: PERSONAL_DATABASE_VIEW_OVERRIDES_VERSION,
      activeViewId:
        typeof parsed.activeViewId === "string"
          ? parsed.activeViewId
          : undefined,
      views: parsed.views
        .filter((view) => typeof view?.id === "string")
        .map((view) => ({
          id: view.id,
          sorts: Array.isArray(view.sorts)
            ? view.sorts.filter(isDatabaseSort)
            : [],
          filters: Array.isArray(view.filters)
            ? view.filters.filter(isDatabaseFilter)
            : [],
          filterMode: normalizeClientDatabaseFilterMode(view.filterMode),
        })),
    };
  } catch {
    return null;
  }
}

function personalDatabaseViewOverridesFromConfig(
  viewConfig: ContentDatabaseViewConfig,
): PersonalDatabaseViewOverrides {
  const normalized = normalizeClientDatabaseViewConfig(viewConfig);
  return {
    version: PERSONAL_DATABASE_VIEW_OVERRIDES_VERSION,
    activeViewId: normalized.activeViewId,
    views: normalized.views.map((view) => ({
      id: view.id,
      sorts: view.sorts,
      filters: view.filters,
      filterMode: view.filterMode ?? "and",
    })),
  };
}

export function applyPersonalDatabaseViewOverrides(
  savedViewConfig: ContentDatabaseViewConfig,
  overrides: PersonalDatabaseViewOverrides | null,
) {
  const saved = normalizeClientDatabaseViewConfig(savedViewConfig);
  if (!overrides) return saved;

  const overridesByViewId = new Map(
    overrides.views.map((view) => [view.id, view]),
  );
  return normalizeClientDatabaseViewConfig({
    ...saved,
    activeViewId: saved.views.some((view) => view.id === overrides.activeViewId)
      ? overrides.activeViewId
      : saved.activeViewId,
    views: saved.views.map((view) => {
      const override = overridesByViewId.get(view.id);
      if (!override) return view;
      return {
        ...view,
        sorts: override.sorts,
        filters: override.filters,
        filterMode: override.filterMode,
      };
    }),
  });
}

export function databaseViewConfigWithSavedQueryState(
  currentViewConfig: ContentDatabaseViewConfig,
  savedViewConfig: ContentDatabaseViewConfig,
) {
  const current = normalizeClientDatabaseViewConfig(currentViewConfig);
  const saved = normalizeClientDatabaseViewConfig(savedViewConfig);
  const savedViewsById = new Map(saved.views.map((view) => [view.id, view]));

  return normalizeClientDatabaseViewConfig({
    ...current,
    activeViewId: saved.activeViewId,
    views: current.views.map((view) => {
      const savedView = savedViewsById.get(view.id);
      if (!savedView) return view;
      return {
        ...view,
        sorts: savedView.sorts,
        filters: savedView.filters,
        filterMode: savedView.filterMode,
      };
    }),
  });
}

export function rollbackFailedDatabaseViewSave({
  databaseId,
  current,
  saved,
  failed,
  personalQueryDirty,
}: {
  databaseId: string;
  current: ContentDatabaseViewConfig;
  saved: ContentDatabaseViewConfig;
  failed: ContentDatabaseViewConfig;
  personalQueryDirty: boolean;
}) {
  const shared = personalQueryDirty
    ? databaseViewConfigWithSavedQueryState(current, saved)
    : current;
  if (
    databaseViewStateKey(databaseId, shared) !==
    databaseViewStateKey(databaseId, failed)
  )
    return current;
  return personalQueryDirty
    ? applyPersonalDatabaseViewOverrides(
        saved,
        personalDatabaseViewOverridesFromConfig(current),
      )
    : saved;
}

export function databaseViewConfigWithClearedActiveFilters(
  viewConfig: ContentDatabaseViewConfig,
) {
  return updateActiveDatabaseView(
    normalizeClientDatabaseViewConfig(viewConfig),
    (view) => ({ ...view, filters: [], filterMode: "and" }),
  );
}

export function databaseViewHasPersonalQueryChanges(
  currentViewConfig: ContentDatabaseViewConfig,
  savedViewConfig: ContentDatabaseViewConfig,
) {
  return (
    databaseViewQueryStateKey(currentViewConfig) !==
    databaseViewQueryStateKey(savedViewConfig)
  );
}

function databaseViewQueryStateKey(viewConfig: ContentDatabaseViewConfig) {
  const normalized = normalizeClientDatabaseViewConfig(viewConfig);
  return JSON.stringify({
    activeViewId: normalized.activeViewId,
    views: normalized.views.map((view) => ({
      id: view.id,
      sorts: view.sorts,
      filters: view.filters,
      filterMode: view.filterMode ?? "and",
    })),
  });
}

function isTablePropertyVisible(
  property: DocumentProperty,
  items: ContentDatabaseItem[],
) {
  const visibility = property.definition.visibility;
  if (visibility === "always_hide") return false;
  if (visibility !== "hide_when_empty") return true;

  return items.some((item) => {
    const itemProperty =
      item.properties.find(
        (candidate) => candidate.definition.id === property.definition.id,
      ) ?? property;
    return !isEmptyPropertyValue(itemProperty.value);
  });
}

export function databaseTableCellDisplayValue(
  property: DocumentProperty,
  item?: Pick<ContentDatabaseItem, "bodyHydration" | "document">,
  wrapCells = false,
  optionsRoom?: number,
) {
  if (property.definition.type === "blocks") {
    const content = typeof property.value === "string" ? property.value : "";
    const words = countWords(content);
    if (words === 0) {
      if (item && databaseItemBodyHydrationIsPending(item)) {
        return (
          <span className="text-muted-foreground">
            {dbText("builderBodySyncing")}
          </span>
        );
      }
      return <span aria-hidden="true">&nbsp;</span>;
    }
    return (
      <span className="text-muted-foreground">{formatWordCount(content)}</span>
    );
  }

  if (property.definition.type === "checkbox") {
    const checked = property.value === true;
    return (
      <span
        aria-label={checked ? "Checked" : "Unchecked"}
        className={cn(
          "inline-flex size-4 items-center justify-center rounded border",
          checked
            ? "border-foreground bg-foreground text-background"
            : "border-muted-foreground/40 bg-background text-transparent",
        )}
      >
        {checked ? <IconCheck className="size-3" /> : null}
      </span>
    );
  }

  if (isEmptyPropertyValue(property.value)) {
    return <span aria-hidden="true">&nbsp;</span>;
  }

  return displayValue(property, undefined, wrapCells ? "wrapped" : "compact", {
    interactiveRelations: true,
    interactiveUrls: true,
    optionsRoom,
  });
}

export function isDatabasePropertyVisibleInView(
  property: DocumentProperty,
  items: ContentDatabaseItem[],
  view: Pick<ContentDatabaseView, "hiddenPropertyIds">,
) {
  return (
    isTablePropertyVisible(property, items) &&
    !(view.hiddenPropertyIds ?? []).includes(property.definition.id)
  );
}

/**
 * The properties a list's custom rows can show: all but those hidden in this
 * view. Always-hidden properties are left out by the row layout itself.
 */
function databaseListLayoutProperties(
  properties: DocumentProperty[],
  view: Pick<ContentDatabaseView, "hiddenPropertyIds">,
) {
  const hidden = new Set(view.hiddenPropertyIds ?? []);
  return properties.filter((property) => !hidden.has(property.definition.id));
}

export function setDatabaseViewHiddenPropertyIds(
  view: ContentDatabaseView,
  propertyIds: string[],
  hidden: boolean,
): ContentDatabaseView {
  const hiddenPropertyIds = new Set(view.hiddenPropertyIds ?? []);
  for (const propertyId of propertyIds) {
    if (hidden) {
      hiddenPropertyIds.add(propertyId);
    } else {
      hiddenPropertyIds.delete(propertyId);
    }
  }
  return { ...view, hiddenPropertyIds: [...hiddenPropertyIds] };
}

export function setDatabaseViewColumnCalculation(
  view: ContentDatabaseView,
  key: ColumnKey,
  calculation: DatabaseColumnCalculation | null,
): ContentDatabaseView {
  const calculations = { ...(view.calculations ?? {}) };
  if (calculation) {
    calculations[key] = calculation;
  } else {
    delete calculations[key];
  }
  return { ...view, calculations };
}

export function setDatabaseViewGroupByProperty(
  view: ContentDatabaseView,
  propertyId: string | null,
): ContentDatabaseView {
  const nextPropertyId = propertyId?.trim() || null;
  if ((view.groupByPropertyId ?? null) === nextPropertyId) return view;

  return {
    ...view,
    groupByPropertyId: nextPropertyId,
    collapsedGroupIds: [],
  };
}

export function setDatabaseViewCollapsedGroup(
  view: ContentDatabaseView,
  groupId: string,
  collapsed: boolean,
): ContentDatabaseView {
  const collapsedGroupIds = new Set(view.collapsedGroupIds ?? []);
  if (collapsed) {
    collapsedGroupIds.add(groupId);
  } else {
    collapsedGroupIds.delete(groupId);
  }
  return { ...view, collapsedGroupIds: [...collapsedGroupIds] };
}

export function setDatabaseViewCollapsedGroups(
  view: ContentDatabaseView,
  groupIds: string[],
  collapsed: boolean,
): ContentDatabaseView {
  const collapsedGroupIds = new Set(view.collapsedGroupIds ?? []);
  for (const groupId of groupIds) {
    const normalizedGroupId = groupId.trim();
    if (!normalizedGroupId) continue;
    if (collapsed) {
      collapsedGroupIds.add(normalizedGroupId);
    } else {
      collapsedGroupIds.delete(normalizedGroupId);
    }
  }
  return { ...view, collapsedGroupIds: [...collapsedGroupIds] };
}

export type DatabasePropertyMoveDirection = "left" | "right";

export function orderDatabasePropertiesForView(
  properties: DocumentProperty[],
  view: Pick<ContentDatabaseView, "propertyOrderIds">,
) {
  const propertyById = new Map(
    properties.map((property) => [property.definition.id, property]),
  );
  const ordered = normalizeClientStringList(view.propertyOrderIds)
    .map((id) => propertyById.get(id))
    .filter((property): property is DocumentProperty => !!property);
  const orderedIds = new Set(ordered.map((property) => property.definition.id));
  return [
    ...ordered,
    ...properties.filter((property) => !orderedIds.has(property.definition.id)),
  ];
}

export function moveDatabaseViewProperty(
  view: ContentDatabaseView,
  propertyId: string,
  direction: DatabasePropertyMoveDirection,
  properties: {
    allProperties: DocumentProperty[];
    visibleProperties: DocumentProperty[];
  },
): ContentDatabaseView {
  const visibleIds = properties.visibleProperties.map(
    (property) => property.definition.id,
  );
  const visibleIndex = visibleIds.indexOf(propertyId);
  const targetVisibleIndex =
    direction === "left" ? visibleIndex - 1 : visibleIndex + 1;
  const targetId = visibleIds[targetVisibleIndex];
  if (visibleIndex < 0 || !targetId) return view;

  const allIds = orderDatabasePropertiesForView(
    properties.allProperties,
    view,
  ).map((property) => property.definition.id);
  const currentIndex = allIds.indexOf(propertyId);
  const targetIndex = allIds.indexOf(targetId);
  if (currentIndex < 0 || targetIndex < 0) return view;

  const nextOrder = [...allIds];
  nextOrder[currentIndex] = targetId;
  nextOrder[targetIndex] = propertyId;
  return { ...view, propertyOrderIds: nextOrder };
}

export function reorderDatabaseViewProperty(
  view: ContentDatabaseView,
  sourcePropertyId: string,
  targetPropertyId: string,
  properties: {
    allProperties: DocumentProperty[];
    visibleProperties: DocumentProperty[];
  },
  side: DatabaseDropSide = "before",
): ContentDatabaseView {
  if (sourcePropertyId === targetPropertyId) return view;
  const visibleIds = properties.visibleProperties.map(
    (property) => property.definition.id,
  );
  if (
    !visibleIds.includes(sourcePropertyId) ||
    !visibleIds.includes(targetPropertyId)
  ) {
    return view;
  }

  const allIds = orderDatabasePropertiesForView(
    properties.allProperties,
    view,
  ).map((property) => property.definition.id);
  const sourceIndex = allIds.indexOf(sourcePropertyId);
  const targetIndex = allIds.indexOf(targetPropertyId);
  if (sourceIndex < 0 || targetIndex < 0) return view;

  const nextOrder = [...allIds];
  const [source] = nextOrder.splice(sourceIndex, 1);
  const nextTargetIndex = nextOrder.indexOf(targetPropertyId);
  nextOrder.splice(
    side === "after" ? nextTargetIndex + 1 : nextTargetIndex,
    0,
    source,
  );
  return { ...view, propertyOrderIds: nextOrder };
}

function databaseViewIcon(type: ContentDatabaseViewType) {
  if (type === "board") return IconLayoutKanban;
  if (type === "list") return IconList;
  if (type === "gallery") return IconLayoutGrid;
  if (type === "calendar") return IconCalendar;
  if (type === "timeline") return IconTimeline;
  if (type === "form") return IconForms;
  return IconTable;
}

function databaseViewDefaultName(type: ContentDatabaseViewType) {
  if (type === "board") return "Board";
  if (type === "list") return "List";
  if (type === "gallery") return "Gallery";
  if (type === "calendar") return "Calendar";
  if (type === "timeline") return "Timeline";
  if (type === "form") return "Form";
  return "Table";
}

export function uniqueDatabaseViewName(
  views: Array<Pick<ContentDatabaseView, "id" | "name">>,
  preferredName: string,
  ignoreViewId?: string,
) {
  const baseName = preferredName.trim() || "View";
  const existingNames = new Set(
    views
      .filter((view) => view.id !== ignoreViewId)
      .map((view) => view.name.trim().toLowerCase())
      .filter(Boolean),
  );

  if (!existingNames.has(baseName.toLowerCase())) {
    return baseName;
  }

  for (let index = 2; ; index += 1) {
    const candidate = `${baseName} ${index}`;
    if (!existingNames.has(candidate.toLowerCase())) {
      return candidate;
    }
  }
}

function databaseBoardGroupingProperty(
  view: ContentDatabaseView,
  properties: DocumentProperty[],
) {
  const groupable = databaseBoardGroupableProperties(properties);
  return (
    groupable.find(
      (property) => property.definition.id === view.groupByPropertyId,
    ) ??
    groupable.find((property) => property.definition.type === "status") ??
    groupable[0] ??
    null
  );
}

export function databaseViewGroupingProperty(
  view: Pick<ContentDatabaseView, "groupByPropertyId" | "type">,
  properties: DocumentProperty[],
) {
  if (
    view.type !== "table" &&
    view.type !== "list" &&
    view.type !== "gallery" &&
    view.type !== "sidebar"
  ) {
    return null;
  }
  if (!view.groupByPropertyId) return null;
  return (
    databaseViewGroupableProperties(properties).find(
      (property) => property.definition.id === view.groupByPropertyId,
    ) ?? null
  );
}

export function databaseViewGroupableProperties(
  properties: DocumentProperty[],
) {
  return databaseBoardGroupableProperties(properties);
}

export function databaseViewItemGroups(
  items: ContentDatabaseItem[],
  properties: DocumentProperty[],
  groupByPropertyId?: string | null,
): DatabaseBoardGroup[] {
  if (!groupByPropertyId) {
    return [
      {
        id: "all",
        label: dbText("allPages"),
        property: null,
        value: BOARD_UNGROUPED_VALUE,
        items,
      },
    ];
  }
  return databaseBoardGroups(items, properties, groupByPropertyId);
}

export function databaseVisibleGroups(
  groups: DatabaseBoardGroup[],
  hideEmptyGroups: boolean,
) {
  return hideEmptyGroups
    ? groups.filter((group) => group.items.length > 0)
    : groups;
}

export function databaseBoardGroupableProperties(
  properties: DocumentProperty[],
) {
  return properties.filter((property) =>
    ["status", "select", "multi_select", "checkbox"].includes(
      property.definition.type,
    ),
  );
}

export function databaseBoardCanCreateGroup(property: DocumentProperty | null) {
  if (!property) return false;
  return ["status", "select", "multi_select"].includes(
    property.definition.type,
  );
}

const CALENDAR_DATE_PROPERTY_TYPES: DocumentPropertyType[] = [
  "date",
  "created_time",
  "last_edited_time",
];

const CALENDAR_WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function databaseCalendarDateProperties(properties: DocumentProperty[]) {
  return properties.filter((property) =>
    CALENDAR_DATE_PROPERTY_TYPES.includes(property.definition.type),
  );
}

export function databaseCalendarDateProperty(
  view: Pick<ContentDatabaseView, "datePropertyId">,
  properties: DocumentProperty[],
) {
  const dateProperties = databaseCalendarDateProperties(properties);
  return (
    dateProperties.find(
      (property) => property.definition.id === view.datePropertyId,
    ) ??
    dateProperties.find((property) => property.definition.type === "date") ??
    dateProperties[0] ??
    null
  );
}

export function databaseCalendarMonthDays(anchorDate: Date) {
  const first = startOfMonth(anchorDate);
  const start = new Date(first);
  start.setDate(first.getDate() - first.getDay());

  return Array.from({ length: 42 }, (_, index) => {
    const day = new Date(start);
    day.setDate(start.getDate() + index);
    return day;
  });
}

export function databaseTimelineDays(anchorDate: Date) {
  return databaseCalendarMonthDays(anchorDate);
}

export function databaseTimelineEndDateProperty(
  view: Pick<ContentDatabaseView, "endDatePropertyId">,
  properties: DocumentProperty[],
  startPropertyId?: string | null,
) {
  if (!view.endDatePropertyId) return null;
  return (
    databaseCalendarDateProperties(properties).find(
      (property) =>
        property.definition.id === view.endDatePropertyId &&
        property.definition.id !== startPropertyId,
    ) ?? null
  );
}

export interface DatabaseTimelineSpan {
  item: ContentDatabaseItem;
  startKey: string;
  endKey: string;
  label: string;
  startIndex: number;
  endIndex: number;
}

export function databaseTimelineItemSpans(
  items: ContentDatabaseItem[],
  properties: DocumentProperty[],
  startPropertyId: string | null | undefined,
  endPropertyId: string | null | undefined,
  days: Date[],
): DatabaseTimelineSpan[] {
  const visibleKeys = days.map((day) => calendarDateKey(day));
  const firstKey = visibleKeys[0];
  const lastKey = visibleKeys[visibleKeys.length - 1];
  if (!startPropertyId || !firstKey || !lastKey) return [];

  return items
    .map((item) => {
      const startProperty = databaseItemPropertyById(
        item,
        properties,
        startPropertyId,
      );
      const startKey = calendarDateKey(startProperty?.value ?? null);
      if (!startKey) return null;

      const rangeEndKey = calendarDateEndKey(startProperty?.value ?? null);
      const rawEndKey = rangeEndKey
        ? rangeEndKey
        : endPropertyId
          ? calendarDateKey(
              databaseItemPropertyById(item, properties, endPropertyId)
                ?.value ?? null,
            )
          : null;
      const endKey = rawEndKey && rawEndKey >= startKey ? rawEndKey : startKey;
      if (endKey < firstKey || startKey > lastKey) return null;

      const clippedStartKey = startKey < firstKey ? firstKey : startKey;
      const clippedEndKey = endKey > lastKey ? lastKey : endKey;
      const startIndex = visibleKeys.indexOf(clippedStartKey);
      const endIndex = visibleKeys.indexOf(clippedEndKey);
      if (startIndex < 0 || endIndex < 0) return null;

      return {
        item,
        startKey,
        endKey,
        label: startKey === endKey ? startKey : `${startKey} - ${endKey}`,
        startIndex,
        endIndex,
      };
    })
    .filter((span): span is DatabaseTimelineSpan => !!span);
}

function databaseItemPropertyById(
  item: ContentDatabaseItem,
  properties: DocumentProperty[],
  propertyId: string,
) {
  return (
    item.properties.find(
      (candidate) => candidate.definition.id === propertyId,
    ) ??
    properties.find((candidate) => candidate.definition.id === propertyId) ??
    null
  );
}

export type DatabaseBulkMultiSelectOperation =
  | { kind: "multi_select_add"; optionIds: string[] }
  | { kind: "multi_select_remove"; optionIds: string[] }
  | {
      kind: "multi_select_batch";
      addOptionIds: string[];
      removeOptionIds: string[];
    };

export type DatabaseBulkPropertyValueOperation =
  | { kind: "set"; value: DocumentPropertyValue }
  | DatabaseBulkMultiSelectOperation;

export function databaseBulkPropertyValueForItem(
  item: ContentDatabaseItem,
  property: DocumentProperty,
  operation: DatabaseBulkPropertyValueOperation,
): DocumentPropertyValue {
  if (operation.kind === "set") return operation.value;
  const itemProperty = databaseItemPropertyById(
    item,
    [property],
    property.definition.id,
  );
  return databaseBulkMultiSelectValueAfterOperation(
    itemProperty?.value ?? null,
    operation,
  );
}

function databaseBulkMultiSelectValue(value: DocumentPropertyValue) {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

export function databaseBulkMultiSelectValueAfterOperation(
  value: DocumentPropertyValue,
  operation: DatabaseBulkMultiSelectOperation,
) {
  const current = databaseBulkMultiSelectValue(value);
  const addOptionIds =
    operation.kind === "multi_select_batch"
      ? operation.addOptionIds
      : operation.kind === "multi_select_add"
        ? operation.optionIds
        : [];
  const removeOptionIds =
    operation.kind === "multi_select_batch"
      ? operation.removeOptionIds
      : operation.kind === "multi_select_remove"
        ? operation.optionIds
        : [];
  const removedIds = new Set(removeOptionIds);
  const kept = current.filter((optionId) => !removedIds.has(optionId));
  const keptIds = new Set(kept);
  return [
    ...kept,
    ...Array.from(new Set(addOptionIds)).filter(
      (optionId) => !keptIds.has(optionId),
    ),
  ];
}

export function databaseBulkMultiSelectOptionPresence(
  items: ContentDatabaseItem[],
  property: DocumentProperty,
  optionId: string,
  operation?: DatabaseBulkMultiSelectOperation,
) {
  const values = items.map((item) =>
    operation
      ? databaseBulkMultiSelectValueAfterOperation(
          databaseItemPropertyById(item, [property], property.definition.id)
            ?.value ?? null,
          operation,
        )
      : databaseBulkMultiSelectValue(
          databaseItemPropertyById(item, [property], property.definition.id)
            ?.value ?? null,
        ),
  );
  return {
    presentInAny: values.some((value) => value.includes(optionId)),
    presentInAll:
      values.length > 0 && values.every((value) => value.includes(optionId)),
  };
}

export function databaseBulkMultiSelectToggleOperation(
  items: ContentDatabaseItem[],
  property: DocumentProperty,
  optionId: string,
  operation: DatabaseBulkMultiSelectOperation = {
    kind: "multi_select_batch",
    addOptionIds: [],
    removeOptionIds: [],
  },
): DatabaseBulkMultiSelectOperation {
  const presence = databaseBulkMultiSelectOptionPresence(
    items,
    property,
    optionId,
    operation,
  );
  const addOptionIds =
    operation.kind === "multi_select_batch"
      ? new Set(operation.addOptionIds)
      : operation.kind === "multi_select_add"
        ? new Set(operation.optionIds)
        : new Set<string>();
  const removeOptionIds =
    operation.kind === "multi_select_batch"
      ? new Set(operation.removeOptionIds)
      : operation.kind === "multi_select_remove"
        ? new Set(operation.optionIds)
        : new Set<string>();
  if (presence.presentInAll) {
    addOptionIds.delete(optionId);
    removeOptionIds.add(optionId);
  } else {
    removeOptionIds.delete(optionId);
    addOptionIds.add(optionId);
  }
  return {
    kind: "multi_select_batch",
    addOptionIds: Array.from(addOptionIds),
    removeOptionIds: Array.from(removeOptionIds),
  };
}

function databaseBulkMultiSelectOperationHasChanges(
  operation: DatabaseBulkMultiSelectOperation,
) {
  return operation.kind === "multi_select_batch"
    ? operation.addOptionIds.length > 0 || operation.removeOptionIds.length > 0
    : operation.optionIds.length > 0;
}

export function databaseBulkMultiSelectFilteredOptions(
  options: DocumentPropertyOption[],
  query: string,
) {
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) return options;
  return options.filter(
    (option) =>
      option.name.trim().toLowerCase().includes(normalizedQuery) ||
      option.description?.trim().toLowerCase().includes(normalizedQuery),
  );
}

export function databaseTimelineRangeLabel(days: Date[]) {
  const first = days[0] ?? new Date();
  const last = days[days.length - 1] ?? first;
  const sameYear = first.getFullYear() === last.getFullYear();
  const firstLabel = first.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: sameYear ? undefined : "numeric",
  });
  const lastLabel = last.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  return `${firstLabel} - ${lastLabel}`;
}

export interface DatabaseDateViewRange {
  start: string;
  end: string;
  label: string;
}

export function databaseDateViewRange(
  viewType: ContentDatabaseViewType,
  anchorDate: Date,
): DatabaseDateViewRange | null {
  if (viewType !== "calendar" && viewType !== "timeline") return null;

  const month = startOfMonth(anchorDate);
  const days =
    viewType === "timeline"
      ? databaseTimelineDays(month)
      : databaseCalendarMonthDays(month);
  const first = days[0] ?? month;
  const last = days[days.length - 1] ?? first;
  return {
    start: calendarDateKey(first),
    end: calendarDateKey(last),
    label:
      viewType === "timeline"
        ? databaseTimelineRangeLabel(days)
        : month.toLocaleDateString(undefined, {
            month: "long",
            year: "numeric",
          }),
  };
}

export function databaseScreenVisibleItems(
  view: Pick<
    ContentDatabaseView,
    "type" | "datePropertyId" | "endDatePropertyId"
  >,
  items: ContentDatabaseItem[],
  properties: DocumentProperty[],
  dateRange: DatabaseDateViewRange | null,
) {
  if (view.type !== "calendar" && view.type !== "timeline") return items;
  const dateProperty = databaseCalendarDateProperty(view, properties);
  if (!dateProperty || !dateRange) return [];
  const datePropertyId = dateProperty.definition.id;

  return items.filter((item) => {
    const startProperty = databaseItemPropertyById(
      item,
      properties,
      datePropertyId,
    );
    const startKey = calendarDateKey(startProperty?.value ?? null);
    if (!startKey) return true;

    if (view.type === "calendar") {
      const rangeEndKey = calendarDateEndKey(startProperty?.value ?? null);
      const endKey =
        rangeEndKey && rangeEndKey >= startKey ? rangeEndKey : startKey;
      return endKey >= dateRange.start && startKey <= dateRange.end;
    }

    const rangeEndKey = calendarDateEndKey(startProperty?.value ?? null);
    const rawEndKey = rangeEndKey
      ? rangeEndKey
      : view.endDatePropertyId
        ? calendarDateKey(
            databaseItemPropertyById(item, properties, view.endDatePropertyId)
              ?.value ?? null,
          )
        : null;
    const endKey = rawEndKey && rawEndKey >= startKey ? rawEndKey : startKey;
    return endKey >= dateRange.start && startKey <= dateRange.end;
  });
}

export function databaseCalendarItemsByDate(
  items: ContentDatabaseItem[],
  properties: DocumentProperty[],
  datePropertyId?: string | null,
) {
  const grouped = new Map<string, ContentDatabaseItem[]>();
  if (!datePropertyId) return grouped;

  for (const item of items) {
    const property =
      item.properties.find(
        (candidate) => candidate.definition.id === datePropertyId,
      ) ??
      properties.find(
        (candidate) => candidate.definition.id === datePropertyId,
      );
    if (!property?.value) continue;
    const key = calendarDateKey(property.value);
    if (!key) continue;
    const group = grouped.get(key) ?? [];
    group.push(item);
    grouped.set(key, group);
  }

  return grouped;
}

export function databaseItemsWithoutDateValue(
  items: ContentDatabaseItem[],
  properties: DocumentProperty[],
  datePropertyId?: string | null,
) {
  if (!datePropertyId) return [];

  return items.filter((item) => {
    const property = databaseItemPropertyById(item, properties, datePropertyId);
    return !calendarDateKey(property?.value ?? null);
  });
}

export function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

export function calendarDateKey(value: Date): string;
export function calendarDateKey(value: DocumentPropertyValue): string | null;
export function calendarDateKey(value: Date | DocumentPropertyValue) {
  if (value instanceof Date) return formatCalendarDateKey(value);
  const dateKey = documentPropertyDateKey(value);
  if (dateKey) return dateKey;
  if (value === null || value === undefined || value === "") return null;

  const date = new Date(
    typeof value === "string" ? value : (JSON.stringify(value) ?? ""),
  );
  if (Number.isNaN(date.getTime())) return null;
  return formatCalendarDateKey(date);
}

function calendarDateEndKey(value: DocumentPropertyValue) {
  return documentPropertyDateKey(value, "end");
}

function formatCalendarDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function databaseBoardGroups(
  items: ContentDatabaseItem[],
  properties: DocumentProperty[],
  groupByPropertyId?: string | null,
): DatabaseBoardGroup[] {
  const groupProperty =
    databaseBoardGroupingProperty(
      createDatabaseView("Board", "board", { groupByPropertyId }, "board"),
      properties,
    ) ?? null;

  if (!groupProperty) {
    return [
      {
        id: "all",
        label: dbText("noGrouping"),
        property: null,
        value: BOARD_UNGROUPED_VALUE,
        items,
      },
    ];
  }

  const groups = databaseBoardGroupDefinitions(groupProperty).map((group) => ({
    ...group,
    property: groupProperty,
    items: [] as ContentDatabaseItem[],
  }));
  const groupById = new Map(groups.map((group) => [group.id, group]));
  const optionIds = new Set(
    groupProperty.definition.options.options?.map((option) => option.id) ?? [],
  );

  for (const item of items) {
    const values = databaseBoardItemGroupValues(item, groupProperty, optionIds);
    for (const value of values) {
      const group = groupById.get(databaseBoardGroupId(groupProperty, value));
      if (group) group.items.push(item);
    }
  }

  return groups;
}

function databaseBoardGroupDefinitions(property: DocumentProperty) {
  if (property.definition.type === "checkbox") {
    return [
      {
        id: databaseBoardGroupId(property, false),
        label: "Unchecked",
        value: false,
      },
      {
        id: databaseBoardGroupId(property, true),
        label: "Checked",
        value: true,
      },
    ];
  }

  return [
    ...(property.definition.options.options ?? []).map((option) => ({
      id: databaseBoardGroupId(property, option.id),
      label: option.name,
      value: option.id,
    })),
    {
      id: databaseBoardGroupId(property, BOARD_UNGROUPED_VALUE),
      label: "No " + property.definition.name,
      value: BOARD_UNGROUPED_VALUE,
    },
  ];
}

function databaseBoardItemGroupValues(
  item: ContentDatabaseItem,
  property: DocumentProperty,
  optionIds: Set<string>,
): DocumentPropertyValue[] {
  const value =
    item.properties.find(
      (candidate) => candidate.definition.id === property.definition.id,
    )?.value ?? null;

  if (property.definition.type === "checkbox") {
    return [value === true];
  }

  if (property.definition.type === "multi_select") {
    if (!Array.isArray(value) || value.length === 0) {
      return [BOARD_UNGROUPED_VALUE];
    }
    const knownValues = value.filter(
      (item): item is string => typeof item === "string" && optionIds.has(item),
    );
    return knownValues.length > 0 ? knownValues : [BOARD_UNGROUPED_VALUE];
  }

  if (typeof value === "string" && optionIds.has(value)) return [value];
  return [BOARD_UNGROUPED_VALUE];
}

function databaseBoardGroupId(
  property: DocumentProperty,
  value: DocumentPropertyValue,
) {
  return `${property.definition.id}:${typeof value === "string" ? value : (JSON.stringify(value) ?? "")}`;
}

export function boardGroupValueForProperty(
  property: DocumentProperty,
  value: DocumentPropertyValue,
): DocumentPropertyValue {
  if (value === BOARD_UNGROUPED_VALUE) {
    return property.definition.type === "multi_select" ? [] : null;
  }
  if (
    property.definition.type === "multi_select" &&
    typeof value === "string"
  ) {
    return [value];
  }
  if (property.definition.type === "checkbox") {
    return value === true;
  }
  return value;
}

export function databaseBoardCanManageGroup(group: DatabaseBoardGroup) {
  return !!databaseBoardOptionForGroup(group);
}

export function databaseBoardVisibleCardProperties(
  properties: DocumentProperty[],
  items: ContentDatabaseItem[],
  activeView: Pick<ContentDatabaseView, "hiddenPropertyIds">,
  groupPropertyId: string | null,
) {
  return properties.filter(
    (property) =>
      property.definition.id !== groupPropertyId &&
      isDatabasePropertyVisibleInView(property, items, activeView),
  );
}

export function databaseBoardOptionForGroup(group: DatabaseBoardGroup) {
  if (!group.property || typeof group.value !== "string") return null;
  if (group.value === BOARD_UNGROUPED_VALUE) return null;
  if (!databaseBoardCanCreateGroup(group.property)) return null;
  return (
    group.property.definition.options.options?.find(
      (option) => option.id === group.value,
    ) ?? null
  );
}

const DatabaseViewTabs = memo(function DatabaseViewTabs({
  assetScopeDocumentId,
  viewConfig,
  canEdit,
  onViewConfigChange,
  onCreateFormView,
  onViewIconChange,
  onViewSelect,
  viewLink,
}: {
  assetScopeDocumentId: string;
  viewConfig: ContentDatabaseViewConfig;
  canEdit: boolean;
  onViewConfigChange: (viewConfig: ContentDatabaseViewConfig) => void;
  onCreateFormView?: (name: string) => void;
  onViewIconChange: (
    viewId: string,
    icon: ContentDatabaseView["icon"],
  ) => Promise<void>;
  onViewSelect: (viewId: string) => void;
  /** The address that opens the collection on one of its saved views. */
  viewLink: (viewId: string) => string;
}) {
  const t = useT();
  const normalized = normalizeClientDatabaseViewConfig(viewConfig);
  const [newViewName, setNewViewName] = useState("");
  const [addViewOpen, setAddViewOpen] = useState(false);
  const [openViewMenuId, setOpenViewMenuId] = useState<string | null>(null);
  const [iconPickerViewId, setIconPickerViewId] = useState<string | null>(null);
  const activeViewTabRef = useRef<HTMLButtonElement>(null);
  const [renameViewId, setRenameViewId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [draggedViewId, setDraggedViewId] = useState<string | null>(null);
  const [dropTargetView, setDropTargetView] =
    useState<DatabaseDropTargetState | null>(null);
  const [dragPreview, setDragPreview] =
    useState<DatabaseDragPreviewState | null>(null);
  const renameInputRef = useRef<HTMLInputElement>(null);
  const suppressViewClickRef = useRef(false);

  useEffect(() => {
    if (!renameViewId) return;

    const frame = requestAnimationFrame(() => {
      renameInputRef.current?.focus();
      renameInputRef.current?.select();
    });

    return () => cancelAnimationFrame(frame);
  }, [renameViewId]);

  function createView(type: ContentDatabaseViewType) {
    const defaultName = databaseViewDefaultName(type);
    if (type === "form" && onCreateFormView) {
      onCreateFormView(newViewName || defaultName);
    } else {
      onViewConfigChange(
        addDatabaseView(normalized, newViewName || defaultName, type),
      );
    }
    setNewViewName("");
    setAddViewOpen(false);
  }

  function startRename(view: ContentDatabaseView) {
    setRenameViewId(view.id);
    setRenameValue(view.name);
  }

  function submitRename(viewId: string) {
    onViewConfigChange(renameDatabaseView(normalized, viewId, renameValue));
    setRenameViewId(null);
    setRenameValue("");
  }

  async function copyViewLink(viewId: string) {
    if (await writeClipboardText(viewLink(viewId))) {
      toast.success(dbText("copiedViewLink"));
    } else {
      toast.error(t("editor.toolbar.couldNotCopyLink"), {
        description: t("editor.toolbar.clipboardAccessUnavailable"),
      });
    }
  }

  function clearDraggedView() {
    setDraggedViewId(null);
    setDropTargetView(null);
    setDragPreview(null);
    globalThis.document.body.classList.remove("notion-editor-is-dragging");
  }

  function startViewPointerDrag(
    view: ContentDatabaseView,
    event: ReactPointerEvent<HTMLButtonElement>,
  ) {
    if (!canEdit || normalized.views.length <= 1) return;

    const viewId = view.id;
    const sourceElement = event.currentTarget;
    const startX = event.clientX;
    const startY = event.clientY;
    let dragging = false;

    function viewTargetFromPoint(
      clientX: number,
      clientY: number,
    ): DatabaseDropTargetState | null {
      const element = globalThis.document.elementFromPoint(clientX, clientY);
      const tab = element?.closest<HTMLElement>("[data-database-view-id]");
      const targetViewId = tab?.dataset.databaseViewId ?? null;
      if (!tab || !targetViewId) return null;
      return {
        id: targetViewId,
        side: databaseDropSideForElement(tab, clientX),
      };
    }

    function beginDrag(moveEvent: PointerEvent) {
      dragging = true;
      suppressViewClickRef.current = true;
      setDraggedViewId(viewId);
      setDropTargetView(null);
      setDragPreview(
        databaseDragPreviewFromElement(
          sourceElement,
          view.name,
          { kind: "view", type: view.type },
          moveEvent.clientX,
          moveEvent.clientY,
        ),
      );
      setOpenViewMenuId(null);
      globalThis.document.body.style.userSelect = "none";
      globalThis.document.body.style.cursor = "grabbing";
      globalThis.document.body.classList.add("notion-editor-is-dragging");
    }

    const handlePointerMove = (moveEvent: PointerEvent) => {
      if (
        !dragging &&
        !databaseDragMoved(startX, startY, moveEvent.clientX, moveEvent.clientY)
      ) {
        return;
      }
      if (!dragging) beginDrag(moveEvent);
      moveEvent.preventDefault();
      setDragPreview((current) =>
        current
          ? { ...current, x: moveEvent.clientX, y: moveEvent.clientY }
          : current,
      );
      const targetView = viewTargetFromPoint(
        moveEvent.clientX,
        moveEvent.clientY,
      );
      setDropTargetView(
        targetView && targetView.id !== viewId ? targetView : null,
      );
    };

    const handlePointerUp = (upEvent: PointerEvent) => {
      globalThis.document.body.style.userSelect = "";
      globalThis.document.body.style.cursor = "";
      globalThis.document.body.classList.remove("notion-editor-is-dragging");
      globalThis.document.removeEventListener("pointermove", handlePointerMove);
      globalThis.document.removeEventListener("pointerup", handlePointerUp);

      if (dragging) {
        suppressNextDocumentClick();
        globalThis.setTimeout(() => {
          suppressViewClickRef.current = false;
        }, 50);
        const targetView = viewTargetFromPoint(
          upEvent.clientX,
          upEvent.clientY,
        );
        if (targetView && targetView.id !== viewId) {
          onViewConfigChange(
            reorderDatabaseView(
              normalized,
              viewId,
              targetView.id,
              targetView.side,
            ),
          );
        }
      }

      clearDraggedView();
    };

    globalThis.document.addEventListener("pointermove", handlePointerMove);
    globalThis.document.addEventListener("pointerup", handlePointerUp);
  }

  // `flex-auto`, not `flex-1`: a zero basis let the toolbar keep the tabs'
  // line on phones and squeezed every view into a ~150px scroller.
  return (
    <div className="group/viewtabs relative flex min-w-0 flex-auto items-center gap-1 overflow-x-auto [scrollbar-width:none] sm:pe-4 sm:[mask-image:linear-gradient(to_left,transparent,black_1rem)] sm:rtl:[mask-image:linear-gradient(to_right,transparent,black_1rem)] [&::-webkit-scrollbar]:hidden">
      <DatabaseDragPreview preview={dragPreview} />
      {normalized.views.map((view) => {
        const active = view.id === normalized.activeViewId;
        const ViewIcon = databaseViewIcon(view.type);
        const dropSide =
          !!draggedViewId &&
          dropTargetView?.id === view.id &&
          draggedViewId !== view.id
            ? dropTargetView.side
            : null;
        const tabButton = (
          <button
            type="button"
            ref={active && canEdit ? activeViewTabRef : undefined}
            data-database-view-id={view.id}
            aria-label={
              active && canEdit ? `${view.name} view menu` : view.name
            }
            className={cn(
              "relative flex h-7 min-w-0 shrink-0 items-center gap-1.5 rounded-md px-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              canEdit &&
                normalized.views.length > 1 &&
                "cursor-grab active:cursor-grabbing",
              active
                ? "bg-muted text-foreground"
                : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
              draggedViewId === view.id && "opacity-45",
              dropSide && "bg-accent/40",
            )}
            onClick={(event) => {
              if (suppressViewClickRef.current) {
                event.preventDefault();
                suppressViewClickRef.current = false;
                return;
              }
              if (!active) {
                onViewSelect(view.id);
              }
            }}
            onContextMenu={(event) => {
              if (!canEdit) return;
              event.preventDefault();
              setOpenViewMenuId(view.id);
            }}
            onPointerDown={(event) => startViewPointerDrag(view, event)}
          >
            <DatabaseDropIndicator side={dropSide} />
            {view.icon ? (
              <ContentIcon value={view.icon} size={16} className="shrink-0" />
            ) : (
              <ViewIcon
                className={cn(
                  "size-4 shrink-0",
                  active ? "text-foreground" : "text-muted-foreground",
                )}
              />
            )}
            <span className="max-w-40 truncate">{view.name}</span>
          </button>
        );

        if (!canEdit || !active) {
          return <div key={view.id}>{tabButton}</div>;
        }

        return (
          <DropdownMenu
            key={view.id}
            modal={false}
            open={openViewMenuId === view.id}
            onOpenChange={(open) => {
              setOpenViewMenuId(open ? view.id : null);
              if (!open) {
                setRenameViewId(null);
                setRenameValue("");
              }
            }}
          >
            <DropdownMenuTrigger asChild>{tabButton}</DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-64">
              <DropdownMenuLabel className="flex items-center gap-2 text-muted-foreground">
                <button
                  type="button"
                  aria-label={t("editor.emojiChangeIcon")}
                  className="flex size-9 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-accent/50"
                  onClick={() => {
                    setOpenViewMenuId(null);
                    setIconPickerViewId(view.id);
                  }}
                >
                  {view.icon ? (
                    <ContentIcon value={view.icon} size={16} />
                  ) : (
                    <ViewIcon className="size-4" />
                  )}
                </button>
                <span className="truncate">{view.name}</span>
              </DropdownMenuLabel>
              {renameViewId === view.id ? (
                <form
                  className="grid gap-2 p-2"
                  onSubmit={(event) => {
                    event.preventDefault();
                    submitRename(view.id);
                  }}
                  onKeyDown={(event) => event.stopPropagation()}
                >
                  <Input
                    size="sm"
                    ref={renameInputRef}
                    autoFocus
                    value={renameValue}
                    aria-label={dbText("viewName")}
                    onChange={(event) => setRenameValue(event.target.value)}
                  />
                  <Button type="submit" size="sm">
                    {dbText("renameView")}
                  </Button>
                </form>
              ) : (
                <>
                  <DropdownMenuItem
                    onSelect={(event) => {
                      event.preventDefault();
                      startRename(view);
                    }}
                  >
                    {dbText("renameView")}
                  </DropdownMenuItem>
                  <DropdownMenuSub>
                    <DropdownMenuSubTrigger>Layout</DropdownMenuSubTrigger>
                    <DropdownMenuSubContent className="w-48">
                      {DATABASE_VIEW_TYPES.map((type) => {
                        return (
                          <DropdownMenuItem
                            key={type}
                            onSelect={(event) => {
                              event.preventDefault();
                              onViewConfigChange(
                                updateDatabaseViewType(
                                  normalized,
                                  view.id,
                                  type,
                                ),
                              );
                            }}
                          >
                            <span className="min-w-0 flex-1">
                              {databaseViewDefaultName(type)}
                            </span>
                            {view.type === type ? (
                              <IconCheck className="size-4 text-muted-foreground" />
                            ) : null}
                          </DropdownMenuItem>
                        );
                      })}
                    </DropdownMenuSubContent>
                  </DropdownMenuSub>
                  <DropdownMenuItem
                    onSelect={(event) => {
                      event.preventDefault();
                      onViewConfigChange(
                        duplicateDatabaseView(normalized, view.id),
                      );
                    }}
                  >
                    {dbText("duplicateView")}
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => void copyViewLink(view.id)}>
                    {dbText("copyLinkToView")}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    disabled={normalized.views.length <= 1}
                    className="text-destructive focus:text-destructive"
                    onSelect={(event) => {
                      event.preventDefault();
                      onViewConfigChange(
                        deleteDatabaseView(normalized, view.id),
                      );
                    }}
                  >
                    {dbText("deleteView")}
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
            <EmojiPicker
              icon={view.icon ?? null}
              assetScopeDocumentId={assetScopeDocumentId}
              open={iconPickerViewId === view.id}
              onOpenChange={(open) =>
                setIconPickerViewId(open ? view.id : null)
              }
              anchored
              anchorElement={activeViewTabRef.current}
              contentClassName="z-[310]"
              onSelect={(icon) => onViewIconChange(view.id, icon)}
            />
          </DropdownMenu>
        );
      })}
      {canEdit ? (
        <DropdownMenu
          open={addViewOpen}
          onOpenChange={(open) => {
            setAddViewOpen(open);
            if (!open) setNewViewName("");
          }}
        >
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label={dbText("addDatabaseView")}
              className="flex size-7 shrink-0 items-center justify-center rounded text-muted-foreground opacity-0 transition-opacity hover:bg-muted hover:text-foreground hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring group-focus-within/viewtabs:opacity-100 group-hover/viewtabs:opacity-100 data-[state=open]:opacity-100 [@media(any-hover:none)]:opacity-100"
            >
              <IconPlus className="size-4" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-64">
            <DropdownMenuLabel className="text-muted-foreground">
              {dbText("newView")}
            </DropdownMenuLabel>
            <form
              className="grid gap-2 p-2"
              onSubmit={(event) => {
                event.preventDefault();
                createView("table");
              }}
              onKeyDown={(event) => event.stopPropagation()}
            >
              <Input
                size="sm"
                autoFocus
                value={newViewName}
                placeholder="Table"
                aria-label={dbText("newViewName")}
                onChange={(event) => setNewViewName(event.target.value)}
              />
              <div className="grid grid-cols-2 gap-1">
                {DATABASE_VIEW_TYPES.map((type) => {
                  const ViewIcon = databaseViewIcon(type);
                  const label = databaseViewDefaultName(type);
                  return (
                    <Button
                      key={type}
                      type={type === "table" ? "submit" : "button"}
                      size="sm"
                      variant={type === "table" ? "default" : "secondary"}
                      className="gap-1.5"
                      onClick={
                        type === "table" ? undefined : () => createView(type)
                      }
                    >
                      <ViewIcon className="size-3.5" />
                      {label}
                    </Button>
                  );
                })}
              </div>
            </form>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
    </div>
  );
});

function DatabaseNameHeader({
  readOnlyPresentation = false,
  canEdit,
  isDragging,
  dropSide,
  onPointerDown,
  onMoveLeft,
  onMoveRight,
  sorts,
  filters,
  source,
  onSortsChange,
  onFiltersChange,
  onResize,
  onFit,
}: {
  readOnlyPresentation?: boolean;
  canEdit: boolean;
  isDragging: boolean;
  dropSide: DatabaseDropSide | null;
  onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void;
  onMoveLeft?: () => void;
  onMoveRight?: () => void;
  sorts: DatabaseSort[];
  filters: DatabaseFilter[];
  source: ContentDatabaseSource | null;
  onFit: () => void;
  onSortsChange: DatabaseSortsChange;
  onFiltersChange: DatabaseFiltersChange;
  onResize: (event: ReactPointerEvent) => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const columnState = databaseColumnHeaderState(sorts, filters, "name");

  return (
    <div
      data-database-property-id="name"
      className={cn(
        "group relative flex h-8 min-w-0 items-center px-1",
        isDragging && "opacity-45",
        dropSide && "bg-accent/40",
      )}
    >
      <DatabaseDropIndicator side={dropSide} />
      {readOnlyPresentation ? (
        <div className="flex h-7 w-full min-w-0 items-center gap-1.5 rounded px-1">
          <span className="shrink-0 text-[13px] leading-none text-muted-foreground">
            Aa
          </span>
          <span className="truncate">Name</span>
          <DatabaseColumnStateIndicators state={columnState} columnKey="name" />
        </div>
      ) : (
        <>
          <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label={dbText("nameColumnMenu")}
                onPointerDown={(event) => {
                  event.preventDefault();
                  if (canEdit) onPointerDown(event);
                }}
                onClick={() => setMenuOpen(true)}
                className="flex h-7 w-full min-w-0 items-center gap-1.5 rounded px-1 text-left hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="shrink-0 text-[13px] leading-none text-muted-foreground">
                  Aa
                </span>
                <span className="truncate">Name</span>
                <DatabaseColumnStateIndicators
                  state={columnState}
                  columnKey="name"
                />
                <IconChevronDown className="ml-auto size-3.5 shrink-0 opacity-0 transition-opacity group-hover:opacity-70 data-[state=open]:opacity-100" />
              </button>
            </DropdownMenuTrigger>
            <ColumnHeaderMenuContent
              columnKey="name"
              onMoveLeft={onMoveLeft}
              onMoveRight={onMoveRight}
              canMove={canEdit}
              label="Name"
              sorts={sorts}
              filters={filters}
              onSortsChange={onSortsChange}
              onFiltersChange={onFiltersChange}
              source={source}
              sourceField={sourceFieldMappingForColumn(source, "name")}
            />
          </DropdownMenu>
          <ColumnResizeHandle
            label={dbText("resizeNameColumn")}
            onPointerDown={onResize}
            onFit={onFit}
          />
        </>
      )}
    </div>
  );
}

export function DatabaseSelectionBar({
  selectedCount,
  canEditSelected,
  canDuplicateSelected,
  canRemoveSelected,
  properties,
  selectedItems,
  parentChoices = [],
  duplicateDisabled,
  removeDisabled,
  removesFavoriteMembership,
  onClearSelection,
  onSetPropertyValue,
  onDuplicateSelected,
  onRemoveSelected,
}: {
  selectedCount: number;
  canEditSelected: boolean;
  canDuplicateSelected: boolean;
  canRemoveSelected: boolean;
  properties: DocumentProperty[];
  selectedItems: ContentDatabaseItem[];
  parentChoices?: ContentDatabaseItem[];
  duplicateDisabled: boolean;
  removeDisabled: boolean;
  removesFavoriteMembership: boolean;
  onClearSelection: () => void;
  onSetPropertyValue: (
    property: DocumentProperty,
    operation: DatabaseBulkPropertyValueOperation,
  ) => Promise<void>;
  onDuplicateSelected: () => void;
  onRemoveSelected: () => void;
}) {
  return (
    <ContentTableSelectionBar label={`${selectedCount} selected`}>
      {canEditSelected ? (
        <DatabaseBulkEditPopover
          properties={properties}
          selectedCount={selectedCount}
          selectedItems={selectedItems}
          parentChoices={parentChoices}
          disabled={properties.length === 0}
          onSetPropertyValue={onSetPropertyValue}
        />
      ) : null}
      {canDuplicateSelected ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-7 gap-1.5 px-2 text-xs"
          disabled={duplicateDisabled}
          onClick={onDuplicateSelected}
        >
          <IconCopy className="size-3.5" />
          Duplicate
        </Button>
      ) : null}
      {canRemoveSelected ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className={cn(
            "h-7 gap-1.5 px-2 text-xs",
            !removesFavoriteMembership &&
              "text-destructive hover:bg-destructive/10 hover:text-destructive",
          )}
          disabled={removeDisabled}
          onClick={onRemoveSelected}
        >
          {removesFavoriteMembership ? (
            <IconStarOff className="size-3.5" />
          ) : (
            <IconTrash className="size-3.5" />
          )}
          Remove
        </Button>
      ) : null}
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="h-7 px-2 text-xs"
        onClick={onClearSelection}
      >
        Clear
      </Button>
    </ContentTableSelectionBar>
  );
}

function DatabaseBulkEditPopover({
  properties,
  selectedCount,
  selectedItems,
  parentChoices,
  disabled,
  onSetPropertyValue,
}: {
  properties: DocumentProperty[];
  selectedCount: number;
  selectedItems: ContentDatabaseItem[];
  parentChoices: ContentDatabaseItem[];
  disabled: boolean;
  onSetPropertyValue: (
    property: DocumentProperty,
    operation: DatabaseBulkPropertyValueOperation,
  ) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [selectedPropertyId, setSelectedPropertyId] = useState<string | null>(
    properties[0]?.definition.id ?? null,
  );
  const selectedProperty =
    properties.find(
      (property) => property.definition.id === selectedPropertyId,
    ) ??
    properties[0] ??
    null;

  useEffect(() => {
    if (!open || selectedProperty || properties.length === 0) return;
    setSelectedPropertyId(properties[0].definition.id);
  }, [open, properties, selectedProperty]);

  function applyValue(
    property: DocumentProperty,
    operation: DatabaseBulkPropertyValueOperation,
  ) {
    setOpen(false);
    return onSetPropertyValue(property, operation);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-7 gap-1.5 px-2 text-xs"
          disabled={disabled}
        >
          <IconPencil className="size-3.5" />
          Edit
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[28rem] p-2">
        <div className="grid gap-2">
          <div className="px-1 text-xs font-medium text-muted-foreground">
            Edit {selectedCount} selected row{selectedCount === 1 ? "" : "s"}
          </div>
          <div className="grid grid-cols-[minmax(0,11rem)_minmax(0,1fr)] gap-2">
            <div className="max-h-64 overflow-auto border-r border-border pr-1">
              {properties.map((property) => {
                const Icon = TYPE_ICONS[property.definition.type];
                const selected =
                  property.definition.id === selectedProperty?.definition.id;
                return (
                  <button
                    key={property.definition.id}
                    type="button"
                    className={cn(
                      "flex h-8 w-full min-w-0 items-center gap-2 rounded px-2 text-left text-xs hover:bg-accent",
                      selected && "bg-accent text-accent-foreground",
                    )}
                    onClick={() =>
                      setSelectedPropertyId(property.definition.id)
                    }
                  >
                    <Icon className="size-3.5 shrink-0 text-muted-foreground" />
                    <span className="truncate">{property.definition.name}</span>
                  </button>
                );
              })}
            </div>
            <div className="min-w-0">
              {selectedProperty ? (
                <DatabaseBulkPropertyValueEditor
                  property={selectedProperty}
                  selectedItems={selectedItems}
                  parentChoices={parentChoices}
                  disabled={disabled}
                  onApply={(value) => applyValue(selectedProperty, value)}
                  onCancel={() => setOpen(false)}
                />
              ) : (
                <div className="px-2 py-6 text-sm text-muted-foreground">
                  {dbText("noEditableProperties")}
                </div>
              )}
            </div>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function DatabaseBulkPropertyValueEditor({
  property,
  selectedItems,
  parentChoices,
  disabled,
  onApply,
  onCancel,
}: {
  property: DocumentProperty;
  selectedItems: ContentDatabaseItem[];
  parentChoices: ContentDatabaseItem[];
  disabled: boolean;
  onApply: (operation: DatabaseBulkPropertyValueOperation) => Promise<void>;
  onCancel: () => void;
}) {
  const type = property.definition.type;

  if (isSubItemsParentProperty(property.definition)) {
    return (
      <DatabaseBulkParentValueEditor
        choices={parentChoices}
        selectedItems={selectedItems}
        disabled={disabled}
        onApply={onApply}
      />
    );
  }

  if (isBlockedByProperty(property.definition)) {
    return (
      <DatabaseBulkParentValueEditor
        choices={parentChoices}
        selectedItems={selectedItems}
        disabled={disabled}
        blockedBy
        onApply={onApply}
      />
    );
  }

  if (type === "checkbox") {
    return (
      <div className="grid gap-2">
        <Button
          type="button"
          size="sm"
          variant="secondary"
          className="justify-start"
          disabled={disabled}
          onClick={() => void onApply({ kind: "set", value: true })}
        >
          <IconCheck className="mr-1.5 size-3.5" />
          Checked
        </Button>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          className="justify-start"
          disabled={disabled}
          onClick={() => void onApply({ kind: "set", value: false })}
        >
          <IconMinus className="mr-1.5 size-3.5" />
          Unchecked
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="justify-start"
          disabled={disabled}
          onClick={() => void onApply({ kind: "set", value: null })}
        >
          {dbText("clearValue")}
        </Button>
      </div>
    );
  }

  if (type === "select" || type === "status" || type === "multi_select") {
    return (
      <DatabaseBulkOptionValueEditor
        property={property}
        selectedItems={selectedItems}
        disabled={disabled}
        onApply={onApply}
        onCancel={onCancel}
      />
    );
  }

  if (type === "files_media") {
    return (
      <DatabaseBulkFilesValueEditor
        disabled={disabled}
        onApply={onApply}
        onCancel={onCancel}
      />
    );
  }

  return (
    <DatabaseBulkScalarValueEditor
      property={property}
      disabled={disabled}
      onApply={onApply}
      onCancel={onCancel}
    />
  );
}

function DatabaseBulkParentValueEditor({
  choices,
  selectedItems,
  disabled,
  blockedBy = false,
  onApply,
}: {
  choices: ContentDatabaseItem[];
  selectedItems: ContentDatabaseItem[];
  disabled: boolean;
  blockedBy?: boolean;
  onApply: (operation: DatabaseBulkPropertyValueOperation) => Promise<void>;
}) {
  const searchLabel = blockedBy
    ? dbText("searchForABlocker")
    : dbText("searchForAParent");
  const [query, setQuery] = useState("");
  const selectedIds = new Set(selectedItems.map((item) => item.document.id));
  const wanted = query.trim().toLowerCase();
  const matches = choices
    .filter(
      (item) =>
        !selectedIds.has(item.document.id) &&
        (item.document.title || "Untitled").toLowerCase().includes(wanted),
    )
    .slice(0, 50);
  return (
    <div className="grid gap-2">
      <Input
        value={query}
        aria-label={searchLabel}
        placeholder={searchLabel}
        className="h-8 text-sm"
        onChange={(event) => setQuery(event.target.value)}
      />
      <div className="grid max-h-48 gap-0.5 overflow-auto">
        {matches.map((item) => (
          <button
            key={item.id}
            type="button"
            disabled={disabled}
            className="flex h-8 min-w-0 items-center gap-2 rounded px-2 text-left text-sm hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            onClick={() =>
              void onApply(
                blockedBy
                  ? { kind: "multi_select_add", optionIds: [item.document.id] }
                  : { kind: "set", value: [item.document.id] },
              )
            }
          >
            <DatabaseItemPageIcon
              document={item.document}
              className="size-4 text-sm"
              fallbackClassName="size-4"
            />
            <span className="truncate">
              {item.document.title || "Untitled"}
            </span>
          </button>
        ))}
        {matches.length === 0 ? (
          <div className="px-2 py-3 text-sm text-muted-foreground">
            {dbText("noMatchingPages")}
          </div>
        ) : null}
      </div>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        className="justify-start"
        disabled={disabled}
        onClick={() => void onApply({ kind: "set", value: null })}
      >
        {blockedBy ? dbText("clearBlockedBy") : dbText("removeParent")}
      </Button>
    </div>
  );
}

function DatabaseBulkScalarValueEditor({
  property,
  disabled,
  onApply,
  onCancel,
}: {
  property: DocumentProperty;
  disabled: boolean;
  onApply: (operation: DatabaseBulkPropertyValueOperation) => Promise<void>;
  onCancel: () => void;
}) {
  const type = property.definition.type;
  const [value, setValue] = useState("");
  const valueState = databaseBulkScalarInputState(type, value);
  const inputType =
    type === "number"
      ? "number"
      : type === "date"
        ? "date"
        : type === "email"
          ? "email"
          : type === "url"
            ? "url"
            : type === "phone"
              ? "tel"
              : "text";

  return (
    <form
      className="grid gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (!valueState.isValid) return;
        void onApply({ kind: "set", value: valueState.value });
      }}
    >
      {type === "date" ? (
        <div className="grid grid-cols-2 gap-1">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="justify-start gap-1.5"
            disabled={disabled}
            onClick={() =>
              void onApply({
                kind: "set",
                value: {
                  start: dateInputValueForOffset(new Date(), 0),
                  includeTime: false,
                },
              })
            }
          >
            <IconCalendar className="size-3.5" />
            Today
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="justify-start gap-1.5"
            disabled={disabled}
            onClick={() =>
              void onApply({
                kind: "set",
                value: {
                  start: dateInputValueForOffset(new Date(), 1),
                  includeTime: false,
                },
              })
            }
          >
            <IconCalendar className="size-3.5" />
            Tomorrow
          </Button>
        </div>
      ) : null}
      <Input
        autoFocus
        value={value}
        type={inputType}
        aria-label={`Edit ${property.definition.name} for selected rows`}
        placeholder="Value"
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            onCancel();
          }
        }}
      />
      {!valueState.isValid ? (
        <div className="px-1 text-xs text-destructive">
          {dbText("enterAValidNumber")}
        </div>
      ) : null}
      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={disabled}
          onClick={() => void onApply({ kind: "set", value: null })}
        >
          Clear
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="submit"
          size="sm"
          disabled={disabled || !valueState.isValid}
        >
          Apply
        </Button>
      </div>
    </form>
  );
}

function DatabaseBulkFilesValueEditor({
  disabled,
  onApply,
  onCancel,
}: {
  disabled: boolean;
  onApply: (operation: DatabaseBulkPropertyValueOperation) => Promise<void>;
  onCancel: () => void;
}) {
  const [value, setValue] = useState("");

  return (
    <form
      className="grid gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        const items = filesMediaItems(value);
        void onApply({ kind: "set", value: items.length > 0 ? items : null });
      }}
    >
      <textarea
        autoFocus
        aria-label={dbText("editFilesForSelectedRows")}
        value={value}
        placeholder={dbText("oneFileOrMediaLinkPerLine")}
        rows={4}
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            onCancel();
          }
        }}
        className="min-h-24 w-full resize-y rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
      />
      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={disabled}
          onClick={() => void onApply({ kind: "set", value: null })}
        >
          Clear
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" size="sm" disabled={disabled}>
          Apply
        </Button>
      </div>
    </form>
  );
}

function DatabaseBulkOptionValueEditor({
  property,
  selectedItems,
  disabled,
  onApply,
  onCancel,
}: {
  property: DocumentProperty;
  selectedItems: ContentDatabaseItem[];
  disabled: boolean;
  onApply: (operation: DatabaseBulkPropertyValueOperation) => Promise<void>;
  onCancel: () => void;
}) {
  const options = property.definition.options.options ?? [];
  const multi = property.definition.type === "multi_select";
  const selectedItemsKey = selectedItems.map((item) => item.id).join("|");
  const [pendingMultiSelectOperation, setPendingMultiSelectOperation] =
    useState<DatabaseBulkMultiSelectOperation>({
      kind: "multi_select_batch",
      addOptionIds: [],
      removeOptionIds: [],
    });
  const [optionSearchQuery, setOptionSearchQuery] = useState("");

  useEffect(() => {
    setPendingMultiSelectOperation({
      kind: "multi_select_batch",
      addOptionIds: [],
      removeOptionIds: [],
    });
  }, [property.definition.id, selectedItemsKey]);

  if (options.length === 0) {
    return (
      <div className="grid gap-2">
        <div className="rounded bg-muted/40 px-2 py-3 text-sm text-muted-foreground">
          {dbText("thisPropertyHasNoOptionsYet")}
        </div>
        {multi ? (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="justify-start"
            onClick={onCancel}
          >
            Cancel
          </Button>
        ) : (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="justify-start"
            disabled={disabled}
            onClick={() => void onApply({ kind: "set", value: null })}
          >
            {dbText("clearValue")}
          </Button>
        )}
      </div>
    );
  }

  if (multi) {
    const hasPendingChanges = databaseBulkMultiSelectOperationHasChanges(
      pendingMultiSelectOperation,
    );
    const filteredOptions = databaseBulkMultiSelectFilteredOptions(
      options,
      optionSearchQuery,
    );
    return (
      <div className="grid gap-2">
        <div className="flex h-8 items-center gap-1 rounded border border-border bg-background px-2">
          <IconSearch className="size-3.5 shrink-0 text-muted-foreground" />
          <Input
            autoFocus
            value={optionSearchQuery}
            placeholder={dbText("searchOptions")}
            aria-label={`Search ${property.definition.name} options`}
            className="h-7 border-0 bg-transparent px-0 text-xs shadow-none focus-visible:ring-0"
            onChange={(event) => setOptionSearchQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.preventDefault();
                if (optionSearchQuery) {
                  setOptionSearchQuery("");
                } else {
                  onCancel();
                }
              }
            }}
          />
        </div>
        <div className="max-h-52 overflow-auto">
          {filteredOptions.length === 0 ? (
            <div className="rounded px-2 py-3 text-sm text-muted-foreground">
              {dbText("noMatchingOptions")}
            </div>
          ) : null}
          {filteredOptions.map((option) => {
            const presence = databaseBulkMultiSelectOptionPresence(
              selectedItems,
              property,
              option.id,
              pendingMultiSelectOperation,
            );
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={presence.presentInAll}
                aria-label={`${
                  presence.presentInAll ? "Remove" : "Add"
                } ${option.name} for selected rows`}
                className="flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-accent disabled:opacity-50"
                disabled={disabled}
                onClick={() =>
                  setPendingMultiSelectOperation((current) =>
                    databaseBulkMultiSelectToggleOperation(
                      selectedItems,
                      property,
                      option.id,
                      current,
                    ),
                  )
                }
              >
                <span className="min-w-0 flex-1">
                  <DatabaseBulkOptionPill option={option} />
                  {option.description ? (
                    <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                      {option.description}
                    </span>
                  ) : null}
                </span>
                {presence.presentInAll ? (
                  <IconCheck className="size-4 shrink-0 text-muted-foreground" />
                ) : presence.presentInAny ? (
                  <IconMinus className="size-4 shrink-0 text-muted-foreground" />
                ) : null}
              </button>
            );
          })}
        </div>
        <div className="flex items-center justify-between gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={disabled}
            onClick={() => void onApply({ kind: "set", value: [] })}
          >
            {dbText("clearValue")}
          </Button>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={disabled || !hasPendingChanges}
              onClick={() => void onApply(pendingMultiSelectOperation)}
            >
              Apply
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-2">
      <div className="max-h-52 overflow-auto">
        {options.map((option) => (
          <button
            key={option.id}
            type="button"
            className="flex w-full items-center rounded px-2 py-1.5 text-left text-sm hover:bg-accent disabled:opacity-50"
            disabled={disabled}
            onClick={() => void onApply({ kind: "set", value: option.id })}
          >
            <span className="min-w-0 flex-1">
              <DatabaseBulkOptionPill option={option} />
              {option.description ? (
                <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                  {option.description}
                </span>
              ) : null}
            </span>
          </button>
        ))}
      </div>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        className="justify-start"
        disabled={disabled}
        onClick={() => void onApply({ kind: "set", value: null })}
      >
        {dbText("clearValue")}
      </Button>
    </div>
  );
}

function DatabaseBulkOptionPill({
  option,
}: {
  option: DocumentPropertyOption;
}) {
  return (
    <span
      className={cn(
        "inline-flex max-w-full items-center rounded px-1.5 py-0.5 text-xs font-medium",
        OPTION_COLOR_CLASSES[option.color],
      )}
    >
      <span className="truncate">{option.name}</span>
    </span>
  );
}

/** Shows a column's full name while its header label is cut off. */
function useTruncatedHeaderTooltip() {
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  return {
    ref,
    open,
    onOpenChange: (next: boolean) => {
      const header = ref.current;
      const label = header?.querySelector<HTMLElement>("[data-property-label]");
      setOpen(
        next &&
          !!label &&
          label.scrollWidth > label.clientWidth &&
          !header?.querySelector('[aria-expanded="true"]'),
      );
    },
  };
}

const DatabasePropertyHeaderCell = memo(function DatabasePropertyHeaderCell({
  canMoveLeft,
  canMoveRight,
  onColumnPointerDown,
  onColumnResize,
  onColumnFit,
  onColumnMove,
  ...header
}: Omit<
  Parameters<typeof DatabasePropertyHeader>[0],
  "onPointerDown" | "onResize" | "onFit" | "onMoveLeft" | "onMoveRight"
> & {
  canMoveLeft: boolean;
  canMoveRight: boolean;
  onColumnPointerDown: (
    definition: DocumentProperty["definition"],
    event: ReactPointerEvent<HTMLElement>,
  ) => void;
  onColumnResize: (id: string, event: ReactPointerEvent) => void;
  onColumnFit: (id: string) => void;
  onColumnMove: (id: string, direction: "left" | "right") => void;
}) {
  const { definition } = header.property;
  return (
    <DatabasePropertyHeader
      {...header}
      onPointerDown={(event) => onColumnPointerDown(definition, event)}
      onResize={(event) => onColumnResize(definition.id, event)}
      onFit={() => onColumnFit(definition.id)}
      {...(canMoveLeft
        ? { onMoveLeft: () => onColumnMove(definition.id, "left") }
        : {})}
      {...(canMoveRight
        ? { onMoveRight: () => onColumnMove(definition.id, "right") }
        : {})}
    />
  );
});

function DatabasePropertyHeader({
  readOnlyPresentation = false,
  property,
  width,
  rowDensity,
  documentId,
  source,
  canEdit,
  isDragging,
  dropSide,
  sorts,
  filters,
  onSortsChange,
  onFiltersChange,
  onPropertyHiddenChange,
  onPointerDown,
  onResize,
  onFit,
  onMoveLeft,
  onMoveRight,
}: {
  readOnlyPresentation?: boolean;
  property: DocumentProperty;
  width: number;
  rowDensity: DatabaseRowDensity;
  documentId: string;
  source: ContentDatabaseSource | null;
  canEdit: boolean;
  isDragging: boolean;
  dropSide: DatabaseDropSide | null;
  sorts: DatabaseSort[];
  filters: DatabaseFilter[];
  onSortsChange: DatabaseSortsChange;
  onFiltersChange: DatabaseFiltersChange;
  onPropertyHiddenChange: (propertyId: string, hidden: boolean) => void;
  onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void;
  onResize: (event: ReactPointerEvent) => void;
  onFit: () => void;
  onMoveLeft?: () => void;
  onMoveRight?: () => void;
}) {
  const t = useT();
  const Icon = TYPE_ICONS[property.definition.type];
  const canReorder = canEdit;
  const iconOnly = width < DATABASE_ICON_ONLY_HEADER_WIDTH;
  const narrow = width < DATABASE_NARROW_HEADER_WIDTH;
  const hideIcon = narrow && !iconOnly;
  const numeric = property.definition.type === "number";
  const valueInset = databaseTableValueInset(
    rowDensity,
    canEdit && property.editable && property.definition.type !== "blocks",
  );
  const openFillWithAi = useColumnFillMenu(property);
  const nameTooltip = useTruncatedHeaderTooltip();
  const columnState = databaseColumnHeaderState(
    sorts,
    filters,
    property.definition.id,
  );

  return (
    <Tooltip open={nameTooltip.open} onOpenChange={nameTooltip.onOpenChange}>
      <TooltipTrigger asChild>
        <div
          ref={nameTooltip.ref}
          data-database-property-id={property.definition.id}
          className={cn(
            "group relative flex h-8 min-w-0 items-center px-1 transition-colors [@media(any-hover:none)]:ps-1!",
            canReorder && "cursor-grab active:cursor-grabbing",
            isDragging && "opacity-45",
            dropSide && "bg-accent/40",
          )}
          style={
            iconOnly
              ? undefined
              : { paddingInlineStart: valueInset - HEADER_TRIGGER_INSET }
          }
        >
          <DatabaseDropIndicator side={dropSide} />
          {canReorder && !readOnlyPresentation && !iconOnly && (
            <span
              aria-hidden="true"
              className="flex size-4 shrink-0 cursor-grab items-center justify-center text-muted-foreground/50 opacity-0 transition-opacity active:cursor-grabbing group-hover:opacity-100 group-focus-within:opacity-100 [@media(any-hover:none)]:opacity-100 [@media(any-hover:hover)]:absolute [@media(any-hover:hover)]:inset-y-0 [@media(any-hover:hover)]:start-0 [@media(any-hover:hover)]:h-auto [@media(any-hover:hover)]:w-3"
              onPointerDown={onPointerDown}
            >
              <IconGripVertical className="size-3.5" />
            </span>
          )}
          {readOnlyPresentation ? (
            <div
              className={cn(
                "flex h-7 min-w-0 flex-1 items-center gap-2 rounded px-1 text-xs text-muted-foreground",
                numeric && !iconOnly && "justify-end",
                iconOnly && "justify-center overflow-hidden px-0",
              )}
            >
              <Icon className={cn("size-4 shrink-0", hideIcon && "hidden")} />
              <span
                className={cn("truncate", iconOnly && "sr-only")}
                data-property-label=""
              >
                {property.definition.name}
              </span>
              <DatabaseColumnStateIndicators
                state={columnState}
                columnKey={property.definition.id}
                propertyType={property.definition.type}
              />
            </div>
          ) : canEdit && !property.definition.systemRole ? (
            <PropertyManagementPopover
              property={property}
              onMoveLeft={onMoveLeft}
              onMoveRight={onMoveRight}
              documentId={documentId}
              databaseId={property.definition.databaseId!}
              icon={Icon}
              triggerClassName={cn(
                "h-full min-w-0 flex-1 rounded-none text-xs text-muted-foreground",
                narrow && "gap-1",
                numeric && !iconOnly && "justify-end",
                iconOnly && "justify-center overflow-hidden px-0",
              )}
              iconClassName={hideIcon ? "hidden" : undefined}
              labelClassName={iconOnly ? "sr-only" : undefined}
              triggerTrailing={
                <DatabaseColumnStateIndicators
                  state={columnState}
                  columnKey={property.definition.id}
                  propertyType={property.definition.type}
                />
              }
              sourceField={sourceFieldMappingForColumn(
                source,
                property.definition.id,
              )}
              sourceAttached={!!source}
              sorts={sorts}
              filters={filters}
              onSortsChange={onSortsChange}
              onFiltersChange={onFiltersChange}
              onHide={() =>
                onPropertyHiddenChange(property.definition.id, true)
              }
              onFillWithAi={openFillWithAi}
            />
          ) : (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label={t("editor.properties.propertyMenuFor", {
                    name: property.definition.name,
                  })}
                  className={cn(
                    "flex h-7 min-w-0 flex-1 items-center gap-2 rounded px-1 text-left hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    narrow && "gap-1",
                    numeric && !iconOnly && "justify-end",
                    iconOnly && "justify-center overflow-hidden px-0",
                  )}
                >
                  <Icon
                    className={cn("size-4 shrink-0", hideIcon && "hidden")}
                  />
                  <span
                    className={cn("truncate", iconOnly && "sr-only")}
                    data-property-label=""
                  >
                    {property.definition.name}
                  </span>
                  <DatabaseColumnStateIndicators
                    state={columnState}
                    columnKey={property.definition.id}
                    propertyType={property.definition.type}
                  />
                </button>
              </DropdownMenuTrigger>
              <ColumnHeaderMenuContent
                columnKey={property.definition.id}
                label={property.definition.name}
                propertyType={property.definition.type}
                sorts={sorts}
                filters={filters}
                onSortsChange={onSortsChange}
                onFiltersChange={onFiltersChange}
                canMove={canEdit}
                onMoveLeft={onMoveLeft}
                onMoveRight={onMoveRight}
              />
            </DropdownMenu>
          )}
          {!readOnlyPresentation ? (
            <ColumnFillHeaderStatus
              property={property}
              width={width}
              narrow={narrow}
            />
          ) : null}
          {!readOnlyPresentation ? (
            <ColumnResizeHandle
              label={`Resize ${property.definition.name} column`}
              onPointerDown={onResize}
              onFit={onFit}
            />
          ) : null}
        </div>
      </TooltipTrigger>
      <TooltipContent side="top" align="start">
        {/* Not a bare string: tooltip text normalization would rewrite it. */}
        <span>{property.definition.name}</span>
      </TooltipContent>
    </Tooltip>
  );
}

function DatabaseColumnStateIndicators({
  state,
  columnKey,
  propertyType,
}: {
  state: ReturnType<typeof databaseColumnHeaderState>;
  columnKey: ColumnKey;
  propertyType?: DocumentPropertyType;
}) {
  if (!state.sortDirection && state.activeFilterCount === 0) return null;
  const SortIcon =
    state.sortDirection === "asc"
      ? IconArrowUp
      : state.sortDirection === "desc"
        ? IconArrowDown
        : null;

  return (
    <span
      className="flex shrink-0 items-center gap-0.5 text-muted-foreground"
      aria-label={databaseColumnHeaderStateLabel(
        state,
        columnKey,
        propertyType,
      )}
    >
      {SortIcon ? <SortIcon className="size-3.5" /> : null}
      {state.activeFilterCount > 0 ? (
        <span className="inline-flex h-4 min-w-4 items-center justify-center rounded bg-muted px-1 text-[10px] leading-none">
          <IconFilter className="size-3" />
          {state.activeFilterCount > 1 ? (
            <span className="ml-0.5">{state.activeFilterCount}</span>
          ) : null}
        </span>
      ) : null}
    </span>
  );
}

export function ColumnResizeHandle({
  label,
  onPointerDown,
  onFit,
}: {
  label: string;
  onPointerDown: (event: ReactPointerEvent) => void;
  onFit: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      data-column-resize-handle=""
      className="-mr-1 h-full w-2 shrink-0 cursor-col-resize rounded-sm opacity-0 transition-opacity hover:bg-primary/60 hover:opacity-100 focus-visible:bg-primary/60 focus-visible:opacity-100 focus-visible:outline-none group-hover:opacity-60"
      onPointerDown={onPointerDown}
      onDoubleClick={onFit}
      onClick={(event) => {
        if (event.detail === 0) onFit();
      }}
    />
  );
}

export function ColumnHeaderMenuContent({
  onMoveLeft,
  onMoveRight,
  canMove,
  columnKey,
  label,
  propertyType,
  source,
  sourceField,
  sorts,
  filters,
  onSortsChange,
  onFiltersChange,
  onHide,
  hideDisabled,
}: {
  onMoveLeft?: () => void;
  onMoveRight?: () => void;
  canMove?: boolean;
  columnKey: ColumnKey;
  label: string;
  propertyType?: DocumentPropertyType;
  source?: ContentDatabaseSource | null;
  sourceField?: ContentDatabaseSource["fields"][number] | null;
  sorts: DatabaseSort[];
  filters: DatabaseFilter[];
  onSortsChange: DatabaseSortsChange;
  onFiltersChange: DatabaseFiltersChange;
  onHide?: () => void | Promise<void>;
  hideDisabled?: boolean;
}) {
  const t = useT();
  const columnSort = sorts.find((sort) => sort.key === columnKey) ?? null;
  const columnFilterCount = filters.filter(
    (filter) => filter.key === columnKey,
  ).length;
  const quickFilters = databaseQuickFilterOptionsForColumn(propertyType);

  return (
    <DropdownMenuContent align="start" className="w-56">
      <DropdownMenuLabel className="truncate text-muted-foreground">
        {label}
      </DropdownMenuLabel>
      <DropdownMenuSub>
        <DropdownMenuSubTrigger>{dbText("filter")}</DropdownMenuSubTrigger>
        <DropdownMenuSubContent>
          {quickFilters.map((quickFilter) => (
            <DropdownMenuItem
              key={quickFilter.operator}
              onSelect={() =>
                onFiltersChange((current) =>
                  upsertDatabaseQuickFilter(
                    current,
                    columnKey,
                    label,
                    quickFilter.operator,
                  ),
                )
              }
            >
              {quickFilter.label}
            </DropdownMenuItem>
          ))}
          {columnFilterCount > 0 ? (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onSelect={() =>
                  onFiltersChange((current) =>
                    clearDatabaseFiltersForColumn(current, columnKey),
                  )
                }
              >
                {t("editor.properties.clearFilters", {
                  count: columnFilterCount,
                })}
              </DropdownMenuItem>
            </>
          ) : null}
        </DropdownMenuSubContent>
      </DropdownMenuSub>
      <DropdownMenuSub>
        <DropdownMenuSubTrigger>{dbText("sort")}</DropdownMenuSubTrigger>
        <DropdownMenuSubContent>
          {(["asc", "desc"] as const).map((direction) => (
            <DropdownMenuItem
              key={direction}
              onSelect={() =>
                onSortsChange((current) =>
                  upsertDatabaseSort(current, columnKey, label, direction),
                )
              }
            >
              <span className="flex-1">
                {databaseSortDirectionLabel(direction, columnKey, propertyType)}
              </span>
              {columnSort?.direction === direction ? (
                <IconCheck className="size-4" />
              ) : null}
            </DropdownMenuItem>
          ))}
          {columnSort ? (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onSelect={() =>
                  onSortsChange((current) =>
                    clearDatabaseSort(current, columnKey),
                  )
                }
              >
                {dbText("clearSort")}
              </DropdownMenuItem>
            </>
          ) : null}
        </DropdownMenuSubContent>
      </DropdownMenuSub>
      <ColumnPresentationMenuItems columnId={columnKey} />
      {canMove || onHide ? <DropdownMenuSeparator /> : null}
      {canMove ? (
        <>
          <DropdownMenuItem disabled={!onMoveLeft} onSelect={onMoveLeft}>
            {t("editor.properties.moveColumnLeft")}
          </DropdownMenuItem>
          <DropdownMenuItem disabled={!onMoveRight} onSelect={onMoveRight}>
            {t("editor.properties.moveColumnRight")}
          </DropdownMenuItem>
        </>
      ) : null}
      {onHide ? (
        <DropdownMenuItem
          disabled={hideDisabled}
          onSelect={() => void onHide()}
        >
          {dbText("hideInView")}
        </DropdownMenuItem>
      ) : null}
      {source ? (
        <>
          <DropdownMenuSeparator />
          <div className="grid gap-1 px-2 py-1.5 text-xs">
            <div className="font-medium text-foreground">Source</div>
            {sourceField ? (
              <>
                <div className="min-w-0 break-words text-muted-foreground">
                  {sourceField.sourceFieldLabel} ({sourceField.sourceFieldKey})
                </div>
                <div className="text-muted-foreground">
                  {sourceField.readOnly
                    ? "Read-only"
                    : sourceField.writeOwner === "source"
                      ? "Source-owned"
                      : "Local edits allowed"}
                  {sourceField.lastSyncedAt
                    ? ` • synced ${formatSourceTimestamp(sourceField.lastSyncedAt)}`
                    : ""}
                </div>
              </>
            ) : (
              <div className="text-muted-foreground">
                {dbText("notMappedToBuilder")}
              </div>
            )}
          </div>
        </>
      ) : null}
    </DropdownMenuContent>
  );
}

export function applyDatabaseView(
  items: ContentDatabaseItem[],
  properties: DocumentProperty[],
  searchQuery: string,
  filters: DatabaseFilter[],
  sorts: DatabaseSort[],
  filterMode: DatabaseFilterMode = "and",
  viewerEmail = "",
) {
  return applyContentDatabaseTableQuery(
    items,
    properties,
    {
      search: searchQuery,
      filters,
      sorts,
      filterMode,
    },
    { viewerEmail },
  );
}

export function upsertDatabaseSort(
  sorts: DatabaseSort[],
  key: ColumnKey,
  label: string,
  direction: SortDirection,
) {
  return [
    { key, label, direction },
    ...sorts.filter((sort) => sort.key !== key),
  ];
}

export function clearDatabaseSort(sorts: DatabaseSort[], key: ColumnKey) {
  return sorts.filter((sort) => sort.key !== key);
}

export type DatabaseConditionMoveDirection = "up" | "down";

export function moveDatabaseSort(
  sorts: DatabaseSort[],
  index: number,
  direction: DatabaseConditionMoveDirection,
) {
  return moveDatabaseCondition(sorts, index, direction);
}

export function appendDatabaseFilter(
  filters: DatabaseFilter[],
  key: ColumnKey,
  label: string,
  operator: FilterOperator,
  value = "",
) {
  return [...filters, { key, label, operator, value }];
}

function moveDatabaseCondition<T>(
  items: T[],
  index: number,
  direction: DatabaseConditionMoveDirection,
) {
  const targetIndex = direction === "up" ? index - 1 : index + 1;
  if (index < 0 || targetIndex < 0 || targetIndex >= items.length) {
    return items;
  }

  const next = [...items];
  next[index] = items[targetIndex];
  next[targetIndex] = items[index];
  return next;
}

const DATABASE_QUICK_FILTER_OPERATORS: FilterOperator[] = [
  "is_empty",
  "is_not_empty",
  "is_checked",
  "is_unchecked",
];

type DatabaseQuickFilterOperator = Extract<
  FilterOperator,
  "is_empty" | "is_not_empty" | "is_checked" | "is_unchecked"
>;

export function databaseQuickFilterOptionsForColumn(
  propertyType?: DocumentPropertyType,
): Array<{ operator: DatabaseQuickFilterOperator; label: string }> {
  if (propertyType === "checkbox") {
    return [
      { operator: "is_checked", label: dbText("filterChecked") },
      { operator: "is_unchecked", label: dbText("filterUnchecked") },
    ];
  }
  return [
    { operator: "is_empty", label: dbText("filterEmpty") },
    { operator: "is_not_empty", label: dbText("filterNotEmpty") },
  ];
}

export function upsertDatabaseQuickFilter(
  filters: DatabaseFilter[],
  key: ColumnKey,
  label: string,
  operator: DatabaseQuickFilterOperator,
) {
  return [
    ...filters.filter(
      (filter) =>
        filter.key !== key ||
        !DATABASE_QUICK_FILTER_OPERATORS.includes(filter.operator),
    ),
    { key, label, operator, value: "" },
  ];
}

export function clearDatabaseFiltersForColumn(
  filters: DatabaseFilter[],
  key: ColumnKey,
) {
  return filters.filter((filter) => filter.key !== key);
}

export function databaseColumnHeaderState(
  sorts: DatabaseSort[],
  filters: DatabaseFilter[],
  key: ColumnKey,
) {
  const sort = sorts.find((candidate) => candidate.key === key);
  return {
    sortDirection: sort?.direction ?? null,
    activeFilterCount: filters.filter(
      (filter) => filter.key === key && isActiveFilter(filter),
    ).length,
  };
}

export function databaseColumnHeaderStateLabel(
  state: ReturnType<typeof databaseColumnHeaderState>,
  columnKey: ColumnKey,
  propertyType?: DocumentPropertyType,
) {
  const parts = [
    state.sortDirection
      ? dbText("sortedInDirection", {
          direction: databaseSortDirectionLabel(
            state.sortDirection,
            columnKey,
            propertyType,
          ),
        })
      : "",
    state.activeFilterCount > 0
      ? `${state.activeFilterCount} active filter${state.activeFilterCount === 1 ? "" : "s"}`
      : "",
  ].filter(Boolean);
  return parts.join(", ");
}

export function activeDatabaseConstraintCount(
  searchQuery: string,
  sorts: DatabaseSort[],
  filters: DatabaseFilter[],
) {
  return (
    (searchQuery.trim() ? 1 : 0) +
    sorts.length +
    filters.filter(isActiveFilter).length
  );
}

function isActiveFilter(
  filter: DatabaseFilter | null,
): filter is DatabaseFilter {
  return !!filter && contentDatabaseFilterIsActive(filter);
}

export function databasePropertyValuesForNewItem(
  filters: DatabaseFilter[],
  properties: DocumentProperty[],
  filterMode: DatabaseFilterMode = "and",
  viewerEmail = "",
): Record<string, DocumentPropertyValue> {
  const propertyValues: Record<string, DocumentPropertyValue> = {};
  // A rule under an "or" with other members is optional, so seeding it would
  // give the new row a value the view does not ask for.
  const requiredFilters = contentDatabaseRequiredFilters(
    filters,
    filterMode,
    isActiveFilter,
  );

  for (const filter of filters) {
    if (!requiredFilters.has(filter) || filter.key === "name") continue;

    const property = properties.find(
      (candidate) => candidate.definition.id === filter.key,
    );
    if (!property?.editable) continue;
    if (isComputedPropertyType(property.definition.type)) continue;

    const value = databaseFilterDefaultValueForNewItem(
      filter,
      property,
      viewerEmail,
    );
    if (value === undefined) continue;
    const current = propertyValues[property.definition.id];
    if (current === undefined) {
      propertyValues[property.definition.id] = value;
    } else if (Array.isArray(current) && Array.isArray(value)) {
      // "Tags contains A" and "Tags contains B" both have to match, so a
      // new row gets every value; one value would drop it from the view.
      propertyValues[property.definition.id] = [
        ...new Set([...current, ...value]),
      ];
    }
  }

  return propertyValues;
}

function databaseFilterDefaultValueForNewItem(
  filter: DatabaseFilter,
  property: DocumentProperty,
  viewerEmail: string,
): DocumentPropertyValue | undefined {
  if (filter.operator === "is_checked") {
    return property.definition.type === "checkbox" ? true : undefined;
  }
  if (filter.operator === "is_unchecked") {
    return property.definition.type === "checkbox" ? false : undefined;
  }
  if (property.definition.type === "multi_select") {
    if (filter.operator !== "equals" && filter.operator !== "contains") {
      return undefined;
    }
    const values = databaseFilterSelectedValues(filter.value);
    if (values.length === 0) return undefined;
    return values.map(
      (value) =>
        databasePropertyOptionIdForFilterValue(property, value) ?? value,
    );
  }
  if (
    property.definition.type === "person" &&
    (filter.operator === "contains" || filter.operator === "equals")
  ) {
    const viewer = viewerEmail.trim();
    const values = databaseFilterSelectedValues(filter.value).flatMap((value) =>
      contentDatabaseFilterValueIsMe(value)
        ? viewer
          ? [viewer]
          : []
        : [value],
    );
    return values.length > 0 ? values : undefined;
  }

  const value = filter.value.trim();
  if (!value) return undefined;

  if (
    property.definition.type === "select" ||
    property.definition.type === "status"
  ) {
    if (filter.operator !== "equals" && filter.operator !== "contains") {
      return undefined;
    }
    const values = databaseFilterSelectedValues(filter.value);
    const firstValue = values[0]?.trim() ?? "";
    if (!firstValue) return undefined;
    return (
      databasePropertyOptionIdForFilterValue(property, firstValue) ?? firstValue
    );
  }

  if (filter.operator !== "equals") return undefined;

  if (property.definition.type === "date") {
    // "Is today" seeds today's date, so the new row matches the view now.
    const bound = contentDatabaseFilterDateBound(
      value,
      contentDatabaseFilterToday(),
    );
    return bound && "day" in bound
      ? { start: bound.day, includeTime: false }
      : undefined;
  }
  if (property.definition.type === "checkbox") return undefined;

  return value;
}

function databasePropertyOptionIdForFilterValue(
  property: DocumentProperty,
  value: string,
) {
  return property.definition.options.options?.find(
    (option) =>
      option.id === value ||
      option.name.trim().toLowerCase() === value.trim().toLowerCase(),
  )?.id;
}

function propertyValueText(property: DocumentProperty | null | undefined) {
  if (!property) return "";
  const value = property.value;
  if (value === null || value === undefined || value === "") return "";
  if (Array.isArray(value)) {
    return value
      .map(
        (id) =>
          property.definition.options.options?.find(
            (option) => option.id === id,
          )?.name ?? id,
      )
      .join(" ");
  }
  if (
    property.definition.type === "select" ||
    property.definition.type === "status"
  ) {
    return (
      property.definition.options.options?.find(
        (option) =>
          option.id ===
          (typeof value === "string" ? value : (JSON.stringify(value) ?? "")),
      )?.name ??
      (typeof value === "string" ? value : (JSON.stringify(value) ?? ""))
    );
  }
  if (property.definition.type === "checkbox") {
    return value ? "Checked" : "Unchecked";
  }
  if (property.definition.type === "date") {
    return formulaValueText(value);
  }
  return formulaValueText(value);
}

function propertyNumberValue(property: DocumentProperty | null | undefined) {
  if (!property) return Number.NaN;
  if (
    property.value === null ||
    property.value === undefined ||
    property.value === ""
  ) {
    return Number.NaN;
  }
  const value =
    typeof property.value === "number"
      ? property.value
      : Number(
          (typeof property.value === "string"
            ? property.value
            : (JSON.stringify(property.value) ?? "")
          ).trim(),
        );
  return Number.isFinite(value) ? value : Number.NaN;
}

export function databaseFilterOptionChoices(
  key: string,
  properties: DocumentProperty[],
  items: ContentDatabaseItem[] = [],
  forms: ReadonlyArray<{ id: string; name: string }> = [],
): DocumentPropertyOption[] {
  const property = databaseFilterPropertyForKey(key, properties);
  if (property?.definition.type === "form_response") {
    return forms.map((form) => ({ ...form, color: "gray" }));
  }
  if (property?.definition.type === "person") {
    return databaseFilterPersonChoices(property.definition.id, items);
  }
  const optionProperty = databaseFilterOptionPropertyForKey(key, properties);
  return optionProperty?.definition.options.options ?? [];
}

function databaseFilterPersonChoices(
  propertyId: string,
  items: ContentDatabaseItem[],
): DocumentPropertyOption[] {
  const people = new Map<string, string>();
  for (const item of items) {
    const property = item.properties.find(
      (candidate) => candidate.definition.id === propertyId,
    );
    for (const person of personItems(property?.value ?? null)) {
      const key = person.trim().toLowerCase();
      if (!people.has(key)) people.set(key, person);
    }
  }
  return [
    { id: CONTENT_DATABASE_FILTER_ME, name: "Me", color: "gray" },
    ...Array.from(people.values(), (person) => ({
      id: person,
      name: personLabel(person),
      color: "gray" as const,
    })),
  ];
}

export function databaseFilterOptionPropertyForKey(
  key: string,
  properties: DocumentProperty[],
) {
  const property = databaseFilterPropertyForKey(key, properties);
  if (!property) return null;
  if (
    property.definition.type !== "select" &&
    property.definition.type !== "status" &&
    property.definition.type !== "multi_select" &&
    property.definition.type !== "person"
  ) {
    return null;
  }
  return property;
}

function databaseFilterPropertyForKey(
  key: string,
  properties: DocumentProperty[],
) {
  if (key === "name") return null;
  return properties.find((property) => property.definition.id === key) ?? null;
}

export function normalizeClientDatabaseRowDensity(
  value: unknown,
): DatabaseRowDensity {
  if (value === "compact" || value === "comfortable") return value;
  return "default";
}

export function normalizeClientDatabaseOpenPagesIn(
  value: unknown,
): ContentDatabaseOpenPagesIn {
  return value === "full_page" ? "full_page" : "preview";
}

export function normalizeClientDatabaseFilterMode(
  value: unknown,
): DatabaseFilterMode {
  return value === "or" ? "or" : "and";
}

export function databaseTableRowDensityClass(rowDensity: DatabaseRowDensity) {
  if (rowDensity === "compact") return "min-h-8";
  if (rowDensity === "comfortable") return "min-h-12";
  return "min-h-8";
}

export function databaseTableCellDensityClass(rowDensity: DatabaseRowDensity) {
  if (rowDensity === "compact") return "px-2 py-0.5";
  if (rowDensity === "comfortable") return "px-2.5 py-2";
  return "px-2 py-0.5";
}

function databaseTableValueInset(
  rowDensity: DatabaseRowDensity,
  inEditButton: boolean,
) {
  return (rowDensity === "comfortable" ? 10 : 8) + (inEditButton ? 4 : 0);
}

function databaseRowNameCellDensityClass(rowDensity: DatabaseRowDensity) {
  if (rowDensity === "compact") return "px-1 py-0.5";
  if (rowDensity === "comfortable") return "px-1.5 py-2";
  return "px-1 py-0.5";
}

function databaseTitleButtonDensityClass(
  rowDensity: DatabaseRowDensity,
  wrapCells: boolean,
) {
  if (wrapCells) {
    if (rowDensity === "compact") return "min-h-6 py-0.5";
    if (rowDensity === "comfortable") return "min-h-9 py-1.5";
    return "min-h-7 py-1";
  }
  if (rowDensity === "compact") return "h-6";
  if (rowDensity === "comfortable") return "h-8";
  return "h-7";
}

export function databaseGroupIsCollapsed(
  collapsedGroupIds: string[] | null | undefined,
  groupId: string,
) {
  return (collapsedGroupIds ?? []).includes(groupId);
}

function DatabaseGroupedTableSection({
  keyboard,
  group,
  properties,
  columnWidths,
  databaseDocumentId,
  workspaceCatalog,
  workspaceCreationPropertyValues,
  canEdit,
  canEditRows,
  sources,
  onUpdateWidgetRowTitle,
  selectedIdSet,
  wrapCells,
  columnWrapOverrides,
  rowDensity,
  isCreating,
  newRowLabel,
  canCreateItems,
  focusedTitleDocumentId,
  previewDocumentId,
  collapsed,
  onCreateRow,
  onTitleFocusHandled,
  onCollapsedChange,
  onToggleCheckbox,
  onToggleRowSelection,
  onPreview,
  onDeletedPreviewItem,
  onOpenPage,
}: {
  keyboard: boolean;
  group: DatabaseBoardGroup;
  properties: DocumentProperty[];
  columnWidths: Record<string, number>;
  databaseDocumentId: string;
  workspaceCatalog: boolean;
  workspaceCreationPropertyValues?: Record<string, DocumentPropertyValue>;
  canEdit: boolean;
  canEditRows: boolean;
  sources: ContentDatabaseSource[];
  onUpdateWidgetRowTitle: (
    item: ContentDatabaseItem,
    title: string,
  ) => Promise<void>;
  selectedIdSet: Set<string>;
  wrapCells: boolean;
  columnWrapOverrides: Record<string, boolean>;
  rowDensity: DatabaseRowDensity;
  isCreating: boolean;
  newRowLabel: string;
  canCreateItems: boolean;
  focusedTitleDocumentId: string | null;
  previewDocumentId: string | null;
  collapsed: boolean;
  onCreateRow: (
    group: DatabaseBoardGroup,
    title?: string,
  ) => Promise<ContentDatabaseItem | null>;
  onTitleFocusHandled: () => void;
  onCollapsedChange: (collapsed: boolean) => void;
  onToggleCheckbox: (
    item: ContentDatabaseItem,
    property: DocumentProperty,
  ) => Promise<void>;
  onToggleRowSelection: (
    itemId: string,
    extend: boolean | undefined,
    groupId: string,
  ) => void;
  onPreview: (item: ContentDatabaseItem, groupId: string) => void;
  onDeletedPreviewItem: (item: ContentDatabaseItem) => boolean;
  onOpenPage: (item: ContentDatabaseItem) => void;
}) {
  const onPreviewRow = useStableCallback((item: ContentDatabaseItem) =>
    onPreview(item, group.id),
  );
  const openComments = useContext(DatabaseItemCommentsContext);
  const openGroupComments: OpenDatabaseItemComments = useStableCallback(
    (item, target) => openComments?.(item, target, group.id),
  );
  const onToggleSelected = useStableCallback(
    (itemId: string, extend?: boolean) =>
      onToggleRowSelection(itemId, extend, group.id),
  );
  return (
    <section>
      <DatabaseGroupHeader
        group={group}
        collapsed={collapsed}
        onCollapsedChange={onCollapsedChange}
      />
      {!collapsed ? (
        <DatabaseItemCommentsContext.Provider
          value={openComments ? openGroupComments : null}
        >
          {group.items.map((item, index) => (
            <DatabaseTableRow
              key={`${group.id}-${item.id}`}
              keyboardRowKey={keyboard ? `${group.id}:${item.id}` : undefined}
              item={item}
              databaseDocumentId={databaseDocumentId}
              workspaceCatalog={workspaceCatalog}
              properties={properties}
              columnWidths={columnWidths}
              canEdit={canEdit}
              canReorder={false}
              canDragRow={false}
              canMoveUp={false}
              canMoveDown={false}
              selected={selectedIdSet.has(item.id)}
              isDragging={false}
              isDropTarget={false}
              startEditingTitle={focusedTitleDocumentId === item.document.id}
              previewOpen={previewDocumentId === item.document.id}
              wrapCells={wrapCells}
              columnWrapOverrides={columnWrapOverrides}
              rowDensity={rowDensity}
              onToggleCheckbox={onToggleCheckbox}
              onToggleSelected={onToggleSelected}
              onPreview={onPreviewRow}
              onDeletedPreviewItem={onDeletedPreviewItem}
              onTitleEditStarted={onTitleFocusHandled}
              onOpenPage={onOpenPage}
              onUpdateWidgetRowTitle={
                canEditRows &&
                item.rowRevision &&
                !databaseItemIsSourceBacked(item, sources)
                  ? onUpdateWidgetRowTitle
                  : undefined
              }
            />
          ))}
          {canEdit ? (
            workspaceCatalog ? (
              <WorkspaceSourceMenuRow
                label={newRowLabel}
                properties={properties}
                columnWidths={columnWidths}
                rowDensity={rowDensity}
                propertyValues={{
                  ...workspaceCreationPropertyValues,
                  ...(group.property && group.value !== BOARD_UNGROUPED_VALUE
                    ? {
                        [group.property.definition.id]:
                          boardGroupValueForProperty(
                            group.property,
                            group.value,
                          ),
                      }
                    : {}),
                }}
              />
            ) : canCreateItems ? (
              <NewDatabaseRow
                label={newRowLabel}
                properties={properties}
                columnWidths={columnWidths}
                rowDensity={rowDensity}
                disabled={isCreating}
                isPending={isCreating}
                onCreate={(title) => onCreateRow(group, title)}
              />
            ) : null
          ) : null}
        </DatabaseItemCommentsContext.Provider>
      ) : null}
    </section>
  );
}

export function databaseItemPropertyForColumn(
  item: ContentDatabaseItem,
  columnProperty: DocumentProperty,
): DocumentProperty {
  const itemProperty = item.properties.find(
    (candidate) => candidate.definition.id === columnProperty.definition.id,
  );
  if (!itemProperty) return columnProperty;

  return {
    ...itemProperty,
    definition: columnProperty.definition,
  };
}

// Memoized: a table redraws on every chip toggle and live-write refetch, and
// unchanged rows keep their `item` identity through query structural sharing.
// Pass only stable handlers and values; one per-render closure or object here
// redraws every row again.
const DatabaseTableRow = memo(function DatabaseTableRow({
  keyboardRowKey,
  item,
  nesting = null,
  onSubItemsOpenChange,
  onAddSubItem,
  properties,
  columnWidths,
  databaseDocumentId,
  workspaceCatalog,
  canEdit,
  canReorder,
  canDragRow,
  canMoveUp,
  canMoveDown,
  selected,
  isDragging,
  isDropTarget,
  startEditingTitle,
  previewOpen,
  wrapCells,
  columnWrapOverrides,
  rowDensity,
  onDragHandlePointerDown,
  onToggleCheckbox,
  onToggleSelected,
  onPreview,
  onDeletedPreviewItem,
  onTitleEditStarted,
  onUpdateWidgetRowTitle,
  onOpenPage,
}: {
  keyboardRowKey?: string | undefined;
  item: ContentDatabaseItem;
  nesting?: DatabaseSubItemRow | null;
  onSubItemsOpenChange?:
    | ((documentId: string, open: boolean) => void)
    | undefined;
  onAddSubItem?: ((parent: ContentDatabaseItem) => void) | undefined;
  properties: ContentDatabaseItem["properties"];
  columnWidths: Record<string, number>;
  databaseDocumentId: string;
  workspaceCatalog: boolean;
  canEdit: boolean;
  canReorder: boolean;
  canDragRow: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  selected: boolean;
  isDragging: boolean;
  isDropTarget: boolean;
  startEditingTitle: boolean;
  previewOpen: boolean;
  wrapCells: boolean;
  columnWrapOverrides: Record<string, boolean>;
  rowDensity: DatabaseRowDensity;
  onDragHandlePointerDown?: (itemId: string, event: ReactPointerEvent) => void;
  onToggleCheckbox: (
    item: ContentDatabaseItem,
    property: DocumentProperty,
  ) => Promise<void>;
  onToggleSelected: (itemId: string, extend?: boolean) => void;
  onPreview: (item: ContentDatabaseItem) => void;
  onDeletedPreviewItem: (item: ContentDatabaseItem) => boolean;
  onTitleEditStarted: () => void;
  onUpdateWidgetRowTitle?: (
    item: ContentDatabaseItem,
    title: string,
  ) => Promise<void>;
  onOpenPage: (item: ContentDatabaseItem) => void;
}) {
  const selectable = nesting?.context !== true;
  const longPress = useContentTableLongPress(() => {
    if (selectable) onToggleSelected(item.id);
  });
  const inWidget = useIsMcpAppWidgetEmbed();
  const t = useT();
  const { engaged, rowProps } = useTableRowEngagement();
  useRowSizeGuess(
    rowProps.ref,
    `${rowDensity}:${wrapCells}:${JSON.stringify(columnWrapOverrides)}`,
  );
  const columnWrap = (id: string, kind: DatabaseTableColumnKind) =>
    databaseColumnWraps(
      { wrapCells, columnWrapOverrides },
      id,
      databaseColumnWrapsByDefault(kind),
    );
  return (
    <DatabaseTableGrid
      {...longPress}
      {...rowProps}
      className={cn(
        "group grid border-t border-border/35 transition-colors [@media(any-hover:none)]:select-none [@media(any-hover:none)]:[-webkit-touch-callout:none] [&_input]:select-text",
        databaseTableRowDensityClass(rowDensity),
        "[content-visibility:auto]",
        rowDensity === "comfortable"
          ? "[contain-intrinsic-height:auto_var(--database-row-size-guess,3rem)]"
          : "[contain-intrinsic-height:auto_var(--database-row-size-guess,2rem)]",
        selected && "bg-muted",
        previewOpen &&
          "bg-[color-mix(in_srgb,var(--color-database-blue)_8%,hsl(var(--background)))] dark:bg-[color-mix(in_srgb,var(--color-database-blue)_16%,hsl(var(--background)))]",
        isDragging && "opacity-50",
        isDropTarget && "bg-accent ring-1 ring-inset ring-ring/50",
        nesting?.context && "opacity-55",
      )}
      data-database-row-id={item.id}
      data-database-row-key={keyboardRowKey}
      data-database-row-preview-open={previewOpen ? "" : undefined}
      positionedCells={keyboardRowKey !== undefined}
      sizedToColumns
      propertyIds={properties.map((property) => property.definition.id)}
      widths={Object.fromEntries(
        ["name", ...properties.map((property) => property.definition.id)].map(
          (id) => [id, columnWidth(id, columnWidths)],
        ),
      )}
      actionWidth={ACTION_COLUMN_WIDTH}
      selectionCell={
        <>
          {selectable ? (
            <ContentTableSelectionControl
              checked={selected}
              quietUntilHover
              label={`${selected ? "Deselect" : "Select"} ${item.document.title || "Untitled"}`}
              onToggle={({ shiftKey }) => onToggleSelected(item.id, shiftKey)}
            />
          ) : null}
          {canDragRow && onDragHandlePointerDown ? (
            <button
              type="button"
              aria-label={`Drag ${item.document.title || "Untitled"}`}
              className="flex size-6 shrink-0 cursor-grab items-center justify-center rounded text-muted-foreground opacity-0 hover:bg-accent active:cursor-grabbing group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              onPointerDown={(event) => onDragHandlePointerDown(item.id, event)}
            >
              <IconGripVertical className="size-3.5" />
            </button>
          ) : null}
        </>
      }
      nameCell={
        <RowNameCell
          item={item}
          nesting={nesting}
          onSubItemsOpenChange={onSubItemsOpenChange}
          databaseDocumentId={databaseDocumentId}
          workspaceCatalog={workspaceCatalog}
          canEdit={canEdit}
          onUpdateWidgetRowTitle={onUpdateWidgetRowTitle}
          startEditingTitle={startEditingTitle}
          wrapCells={columnWrap("name", "name")}
          rowDensity={rowDensity}
          onTitleEditStarted={onTitleEditStarted}
          onPreview={() => onPreview(item)}
        />
      }
      propertyCells={properties.map((property) => {
        const wrapCells = columnWrap(
          property.definition.id,
          property.definition.type,
        );
        const narrowCheckbox =
          property.definition.type === "checkbox" &&
          columnWidth(property.definition.id, columnWidths) <
            NARROW_CHECKBOX_COLUMN_WIDTH;
        const itemProperty = databaseItemPropertyForColumn(item, property);
        const bodyCellHydrationPending =
          itemProperty.definition.type === "blocks" &&
          databaseItemBodyHydrationIsPending(item);

        const value = (
          <div
            className={cn(
              "min-h-5 min-w-0 text-sm",
              wrapCells
                ? "whitespace-pre-wrap break-words"
                : "truncate whitespace-nowrap",
              itemProperty.definition.type === "number" &&
                "w-full text-end tabular-nums",
              isEmptyPropertyValue(itemProperty.value) &&
                !bodyCellHydrationPending &&
                "text-transparent",
            )}
          >
            {databaseTableCellDisplayValue(
              itemProperty,
              item,
              wrapCells,
              databaseCellOptionsRoom(
                columnWidth(property.definition.id, columnWidths),
                databaseTableValueInset(
                  rowDensity,
                  canEdit && itemProperty.editable,
                ),
              ) -
                databaseCommentMarkerWidth(
                  item.comments?.properties[property.definition.id]?.open ?? 0,
                ),
            )}
          </div>
        );
        const isEditableCheckbox =
          canEdit &&
          itemProperty.editable &&
          itemProperty.definition.type === "checkbox";
        const besideEditButton =
          canEdit &&
          itemProperty.editable &&
          propertyValueHasLinks(itemProperty);

        return (
          <div
            key={property.definition.id}
            className={cn(
              "group/cell relative flex min-w-0 hover:bg-muted/25",
              databaseTableCellDensityClass(rowDensity),
              wrapCells ? "items-start" : "items-center",
              narrowCheckbox && "justify-center px-0.5",
            )}
          >
            {isEditableCheckbox ? (
              <button
                type="button"
                aria-label={`${itemProperty.value === true ? "Uncheck" : "Check"} ${
                  itemProperty.definition.name
                }`}
                className={cn(
                  "flex min-h-6 w-full min-w-0 items-center rounded px-1 text-left hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  narrowCheckbox && "justify-center px-0",
                )}
                onClick={() => void onToggleCheckbox(item, itemProperty)}
              >
                {value}
              </button>
            ) : itemProperty.definition.type === "blocks" ? (
              value
            ) : canEdit && itemProperty.editable ? (
              engaged ? (
                <PropertyValuePopover
                  property={itemProperty}
                  documentId={item.document.id}
                  databaseDocumentId={databaseDocumentId}
                >
                  {value}
                </PropertyValuePopover>
              ) : (
                <PropertyValueTrigger
                  property={itemProperty}
                  documentId={item.document.id}
                  t={t}
                >
                  {value}
                </PropertyValueTrigger>
              )
            ) : (
              value
            )}
            {itemProperty.definition.systemRole === "builder_status" ? (
              <BuilderArticleCellStatus
                collectionDocumentId={databaseDocumentId}
                documentId={item.document.id}
                canEdit={canEdit}
              />
            ) : null}
            {engaged ? (
              <DatabaseCellComments
                item={item}
                property={itemProperty}
                rowSelected={selected}
                besideEditButton={besideEditButton}
              />
            ) : (
              <DatabaseCellCommentButtons
                item={item}
                property={itemProperty}
                rowSelected={selected}
                besideEditButton={besideEditButton}
                t={t}
              />
            )}
            <ColumnFillCellBadge
              propertyId={property.definition.id}
              documentId={item.document.id}
            />
          </div>
        );
      })}
      actions={
        databaseItemHasRowMenu(item, canEdit, inWidget) ? (
          <RowActionsCell
            item={item}
            databaseDocumentId={databaseDocumentId}
            canEdit={canEdit}
            canReorder={canReorder}
            canMoveUp={canMoveUp}
            canMoveDown={canMoveDown}
            onPreviewItem={onPreview}
            onDeletedPreviewItem={onDeletedPreviewItem}
            onOpenPage={() => onOpenPage(item)}
            onAddSubItem={
              onAddSubItem && !nesting?.context
                ? () => onAddSubItem(item)
                : undefined
            }
          />
        ) : null
      }
    />
  );
});

type RowActionsCellProps = {
  item: ContentDatabaseItem;
  databaseDocumentId: string;
  canEdit: boolean;
  canReorder: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  showReorderActions?: boolean;
  onPreviewItem?: (item: ContentDatabaseItem) => void;
  onDeletedPreviewItem?: (item: ContentDatabaseItem) => boolean;
  onOpenPage: () => void;
  onAddSubItem?: (() => void) | undefined;
};

export function RowActionsCell(props: RowActionsCellProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuOpenedOnce, setMenuOpenedOnce] = useState(false);
  if (menuOpen && !menuOpenedOnce) setMenuOpenedOnce(true);
  return (
    <div className="flex items-center justify-center">
      <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
        <DropdownMenuTrigger asChild>
          <ContentTableRowActionButton
            label={dbText("rowActionsFor", {
              title: props.item.document.title || "Untitled",
            })}
          />
        </DropdownMenuTrigger>
        {menuOpenedOnce ? (
          <RowActionsMenu {...props} setMenuOpen={setMenuOpen} />
        ) : null}
      </DropdownMenu>
    </div>
  );
}

function RowActionsMenu({
  item,
  databaseDocumentId,
  canEdit,
  onPreviewItem,
  onDeletedPreviewItem,
  onOpenPage,
  onAddSubItem,
  setMenuOpen,
}: RowActionsCellProps & { setMenuOpen: (open: boolean) => void }) {
  const t = useT();
  const queryClient = useQueryClient();
  const openComments = useContext(DatabaseItemCommentsContext);
  const contentSpaces = useContentSpaces();
  const { data: databaseDocument } = useDocument(
    databaseDocumentId,
    {},
    { refetchOnMount: false },
  );
  const rowSources = useDatabaseRowSources(databaseDocumentId);
  const deleteContentSpace = useDeleteContentSpace();
  const duplicateItem = useDuplicateDatabaseItem(databaseDocumentId);
  const removeItems = useRemoveDatabaseItems(databaseDocumentId);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const rowPreviewKeepsFocusRef = useRef(false);
  const title = item.document.title || "Untitled";
  const removesFavoriteMembership =
    contentSpaces.data?.favoritesDocumentId === databaseDocumentId;
  const workspaceSpace = contentSpaces.data?.spaces.find(
    (space) => space.catalogDocumentId === item.document.id,
  );
  const isWorkspaceCatalog =
    contentSpaces.data?.catalogDocumentId === databaseDocumentId;
  const canDeleteWorkspace =
    canEdit && isWorkspaceCatalog && workspaceSpace?.kind === "user";
  const canRemoveFromDatabase =
    canEdit &&
    (removesFavoriteMembership
      ? databaseDocument?.canEdit === true
      : rowSources !== undefined &&
        databaseItemCanRemoveFromDatabase({
          item,
          databaseCanManage: databaseDocument?.canManage === true,
          databaseSystemRole: rowSources.systemRole,
          isWorkspaceCatalog,
          sources: rowSources.sources,
        }));
  const canDuplicateRow =
    canEdit && databaseItemCanDuplicate(item, isWorkspaceCatalog);
  // A workspace's row opens the workspace, so a link or comment to its Page
  // would land somewhere Open page doesn't.
  const opensAsPage = !isWorkspaceCatalog;
  const canComment =
    opensAsPage &&
    openComments !== null &&
    databaseItemCommentAccess(item).canComment;

  async function copyLink() {
    const { shareLink } = sidebarPageLinks(item.document.id, {
      localFile: item.document.source?.mode === "local-files",
    });
    if (await writeClipboardText(shareLink)) {
      toast.success(t("editor.toolbar.copiedPageLink"));
    } else {
      toast.error(t("editor.toolbar.couldNotCopyLink"), {
        description: t("editor.toolbar.clipboardAccessUnavailable"),
      });
    }
  }

  async function duplicateRow() {
    if (!canDuplicateRow) return;
    setMenuOpen(false);
    try {
      const response = await duplicateItem.mutateAsync({ itemId: item.id });
      const duplicatedItem = databaseDuplicatedItemFromResponse(response);
      if (duplicatedItem) onPreviewItem?.(duplicatedItem);
    } catch (err) {
      toast.error(dbText("failedToDuplicateRow"), {
        description:
          workspaceReferenceErrorMessage(
            err,
            t("sidebar.workspaceReferenceProtected"),
          ) ??
          (err instanceof Error ? err.message : dbText("somethingWentWrong")),
      });
    }
  }

  async function removeRowOrDeleteWorkspace() {
    if (!canRemoveFromDatabase && !canDeleteWorkspace) {
      setConfirmDeleteOpen(false);
      return;
    }
    const previewMoved = onDeletedPreviewItem?.(item) ?? false;
    try {
      if (canDeleteWorkspace && workspaceSpace) {
        await deleteContentSpace.mutateAsync({ spaceId: workspaceSpace.id });
      } else {
        await removeItems.mutateAsync({
          documentId: databaseDocumentId,
          documentIds: [item.document.id],
        });
      }
      await queryClient.invalidateQueries({
        queryKey: [
          "action",
          "get-content-database",
          { documentId: databaseDocumentId },
        ],
      });
      await queryClient.invalidateQueries({
        queryKey: ["action", "list-documents"],
      });
    } catch (err) {
      if (previewMoved) onPreviewItem?.(item);
      toast.error(
        canDeleteWorkspace
          ? dbText("failedToDeleteRow")
          : dbText("failedToRemoveRowFromDatabase"),
        {
          description:
            workspaceReferenceErrorMessage(
              err,
              t("sidebar.workspaceReferenceProtected"),
            ) ??
            (err instanceof Error ? err.message : dbText("somethingWentWrong")),
        },
      );
    }
  }

  return (
    <>
      <DropdownMenuContent
        align="end"
        className="w-44"
        onCloseAutoFocus={(event) => {
          if (!rowPreviewKeepsFocusRef.current) return;
          rowPreviewKeepsFocusRef.current = false;
          event.preventDefault();
        }}
      >
        <DropdownMenuItem
          onSelect={(event) => {
            event.preventDefault();
            setMenuOpen(false);
            onOpenPage();
          }}
        >
          {dbText("openPage")}
        </DropdownMenuItem>
        {onAddSubItem ? (
          <DropdownMenuItem
            onSelect={() => {
              setMenuOpen(false);
              onAddSubItem();
            }}
          >
            {dbText("addSubItem")}
          </DropdownMenuItem>
        ) : null}
        {opensAsPage ? (
          <DropdownMenuItem onSelect={() => void copyLink()}>
            {t("sidebar.copyLink")}
          </DropdownMenuItem>
        ) : null}
        {canComment ? (
          <DropdownMenuItem
            onSelect={() => {
              rowPreviewKeepsFocusRef.current = true;
              openComments(item, { pageComment: true });
            }}
          >
            {t("editor.comment")}
          </DropdownMenuItem>
        ) : null}
        {canDuplicateRow ? (
          <DropdownMenuItem
            disabled={duplicateItem.isPending}
            onSelect={(event) => {
              event.preventDefault();
              void duplicateRow();
            }}
          >
            {dbText("duplicateRow")}
          </DropdownMenuItem>
        ) : null}
        {canRemoveFromDatabase || canDeleteWorkspace ? (
          <DropdownMenuSeparator />
        ) : null}
        {removesFavoriteMembership && canRemoveFromDatabase ? (
          <DropdownMenuItem
            onSelect={(event) => {
              event.preventDefault();
              setMenuOpen(false);
              void removeRowOrDeleteWorkspace();
            }}
          >
            {sidebarText("removeFromFavorites")}
          </DropdownMenuItem>
        ) : canRemoveFromDatabase || canDeleteWorkspace ? (
          <DropdownMenuItem
            className="text-destructive focus:bg-destructive/10 focus:text-destructive"
            onSelect={(event) => {
              event.preventDefault();
              setMenuOpen(false);
              setConfirmDeleteOpen(true);
            }}
          >
            {canDeleteWorkspace
              ? "Delete workspace"
              : dbText("removeFromDatabase")}
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>

      <AlertDialog
        open={
          !removesFavoriteMembership &&
          (canRemoveFromDatabase || canDeleteWorkspace) &&
          confirmDeleteOpen
        }
        onOpenChange={setConfirmDeleteOpen}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {canDeleteWorkspace
                ? "Delete workspace?"
                : dbText("removeFromDatabaseQuestion")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {canDeleteWorkspace ? (
                <>
                  &ldquo;{title}&rdquo; and every page and database inside it
                  will be permanently deleted. This cannot be undone.
                </>
              ) : (
                dbText("removeFromDatabaseDescription", { title })
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={removeItems.isPending || deleteContentSpace.isPending}
              onClick={() => void removeRowOrDeleteWorkspace()}
            >
              {removeItems.isPending || deleteContentSpace.isPending
                ? canDeleteWorkspace
                  ? "Deleting..."
                  : dbText("removing")
                : canDeleteWorkspace
                  ? "Delete"
                  : dbText("remove")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

export function DatabaseSubItemToggle({
  item,
  nesting,
  className,
  onOpenChange,
}: {
  item: ContentDatabaseItem;
  nesting: DatabaseSubItemRow;
  className?: string | undefined;
  onOpenChange: ((documentId: string, open: boolean) => void) | undefined;
}) {
  const title = item.document.title || "Untitled";
  return (
    <span
      className={cn(
        "flex shrink-0 items-center ps-[calc(var(--sub-item-depth)*1.25rem)]",
        className,
      )}
      style={{ "--sub-item-depth": nesting.depth } as CSSProperties}
    >
      {nesting.subItemCount > 0 ? (
        <button
          type="button"
          aria-expanded={nesting.open}
          aria-label={dbText(
            nesting.open ? "closeSubItemsOf" : "openSubItemsOf",
            { title },
          )}
          disabled={nesting.context || !onOpenChange}
          className="flex size-5 items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default disabled:hover:bg-transparent"
          onClick={() => onOpenChange?.(item.document.id, !nesting.open)}
        >
          <IconChevronRight
            aria-hidden="true"
            className={cn(
              "size-3.5 transition-transform rtl:-scale-x-100",
              nesting.open && "rotate-90 rtl:rotate-90",
            )}
          />
        </button>
      ) : (
        <span aria-hidden="true" className="size-5" />
      )}
      {nesting.context ? (
        <span className="sr-only">{dbText("subItemsContextRow")}</span>
      ) : null}
    </span>
  );
}

function useSaveRowTitle(databaseDocumentId: string) {
  const queryClient = useQueryClient();
  const updateDocument = useUpdateDocument();
  return useStableCallback(
    async (
      item: ContentDatabaseItem,
      nextTitle: string,
      onUpdateWidgetRowTitle?: (
        item: ContentDatabaseItem,
        title: string,
      ) => Promise<void>,
    ): Promise<boolean> => {
      if (nextTitle === item.document.title) return true;
      if (onUpdateWidgetRowTitle) {
        try {
          await onUpdateWidgetRowTitle(item, nextTitle);
        } catch (error) {
          toast.error(dbText("somethingWentWrong"), {
            description:
              error instanceof Error
                ? error.message
                : dbText("somethingWentWrong"),
          });
          return false;
        }
        return true;
      }
      try {
        await updateDocument.mutateAsync({
          id: item.document.id,
          title: nextTitle,
        });
      } catch (error) {
        reportWriteFailure(error);
        return false;
      }
      await queryClient.invalidateQueries({
        queryKey: [
          "action",
          "get-content-database",
          { documentId: databaseDocumentId },
        ],
      });
      await queryClient.invalidateQueries({
        queryKey: ["action", "list-documents"],
      });
      return true;
    },
  );
}

export function RowNameCell({
  item,
  nesting,
  onSubItemsOpenChange,
  databaseDocumentId,
  workspaceCatalog,
  canEdit,
  onUpdateWidgetRowTitle,
  startEditingTitle,
  wrapCells,
  rowDensity,
  onTitleEditStarted,
  onPreview,
}: {
  item: ContentDatabaseItem;
  nesting: DatabaseSubItemRow | null;
  onSubItemsOpenChange:
    | ((documentId: string, open: boolean) => void)
    | undefined;
  databaseDocumentId: string;
  workspaceCatalog: boolean;
  canEdit: boolean;
  onUpdateWidgetRowTitle?: (
    item: ContentDatabaseItem,
    title: string,
  ) => Promise<void>;
  startEditingTitle: boolean;
  wrapCells: boolean;
  rowDensity: DatabaseRowDensity;
  onTitleEditStarted: () => void;
  onPreview: () => void;
}) {
  const saveRowTitle = useSaveRowTitle(databaseDocumentId);
  const [title, setTitle] = useState(item.document.title);
  const [editingTitle, setEditingTitle] = useState(false);
  const rowTitleInputRef = useRef<HTMLInputElement>(null);
  // A row that follows a GitHub file takes its title from the file.
  const canEditTitle =
    !isViewOnlyGitHubPage(item.document.source) &&
    (canEdit || Boolean(onUpdateWidgetRowTitle));

  useEffect(() => {
    setTitle(item.document.title);
    setEditingTitle(false);
  }, [item.document.id, item.document.title]);

  useEffect(() => {
    if (!startEditingTitle) return;
    if (canEditTitle) setEditingTitle(true);
    onTitleEditStarted();
  }, [canEditTitle, onTitleEditStarted, startEditingTitle]);

  useEffect(() => {
    if (!editingTitle) return;
    const frame = requestAnimationFrame(() => {
      rowTitleInputRef.current?.focus();
      rowTitleInputRef.current?.select();
    });
    return () => cancelAnimationFrame(frame);
  }, [editingTitle]);

  async function saveTitle(nextTitle: string) {
    if (!canEditTitle) return;
    setEditingTitle(false);
    const saved = await saveRowTitle(item, nextTitle, onUpdateWidgetRowTitle);
    if (!saved && onUpdateWidgetRowTitle) setTitle(item.document.title);
  }

  function cancelTitleEdit() {
    setTitle(item.document.title);
    setEditingTitle(false);
  }

  return (
    <div
      className={cn(
        "group group/name flex min-w-0 gap-1 hover:bg-muted/25",
        databaseRowNameCellDensityClass(rowDensity),
        wrapCells
          ? "items-start"
          : "items-center has-[[data-database-row-github]]:items-start",
      )}
    >
      {nesting ? (
        <DatabaseSubItemToggle
          item={item}
          nesting={nesting}
          className={databaseTitleButtonDensityClass(rowDensity, wrapCells)}
          onOpenChange={onSubItemsOpenChange}
        />
      ) : null}
      <span
        className={cn(
          "flex shrink-0 items-center",
          databaseTitleButtonDensityClass(rowDensity, wrapCells),
        )}
      >
        <DatabaseItemPageIcon
          document={item.document}
          className="size-4 text-sm"
          fallbackClassName="size-4"
          fallback={workspaceCatalog ? "folder" : "page"}
        />
      </span>
      {canEditTitle && editingTitle ? (
        <input
          ref={rowTitleInputRef}
          aria-label={`Inline title for ${item.document.title || "Untitled"}`}
          autoFocus
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          onBlur={(event) => void saveTitle(event.currentTarget.value)}
          onFocus={(event) => event.currentTarget.select()}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              void saveTitle(event.currentTarget.value);
              event.currentTarget.blur();
            }
            if (event.key === "Escape") {
              event.preventDefault();
              cancelTitleEdit();
            }
          }}
          className="h-7 min-w-0 flex-1 rounded-sm bg-transparent px-1 text-sm outline-none placeholder:text-muted-foreground/70 focus:bg-background focus:ring-1 focus:ring-ring"
          placeholder="Untitled"
        />
      ) : (
        <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-1">
          <button
            type="button"
            className={cn(
              "flex min-w-0 grow basis-28 items-center rounded-sm px-1 text-left text-sm hover:bg-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              databaseTitleButtonDensityClass(rowDensity, wrapCells),
            )}
            {...databaseRowOpenTarget(item.document.id)}
            onClick={onPreview}
            aria-label={`Open ${item.document.title || "Untitled"} preview`}
          >
            <span
              className={cn(
                "min-w-0",
                wrapCells
                  ? "whitespace-pre-wrap break-words"
                  : "truncate whitespace-nowrap",
                !item.document.title && "text-muted-foreground/70",
              )}
            >
              {item.document.title || "Untitled"}
            </span>
          </button>
          <DatabaseRowGitHubWriteBack item={item} />
        </div>
      )}
      {!editingTitle ? <DatabaseRowCommentCount item={item} /> : null}
      {canEditTitle && !editingTitle ? (
        <button
          type="button"
          className="flex size-6 shrink-0 items-center justify-center rounded text-muted-foreground opacity-0 transition-opacity hover:bg-accent hover:text-foreground group-hover/name:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onClick={() => setEditingTitle(true)}
          aria-label={`Edit title for ${item.document.title || "Untitled"}`}
        >
          <IconPencil className="size-3.5" />
        </button>
      ) : null}
    </div>
  );
}
