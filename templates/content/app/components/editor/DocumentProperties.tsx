import { emailToName } from "@agent-native/core/client/collab";
import { useSession } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { useLabState } from "@agent-native/core/client/labs";
import { useFileUploadStatus } from "@agent-native/core/client/uploads";
import { reportWriteFailure } from "@agent-native/core/client/write-failure";
import { dataGridPrefixFirst } from "@agent-native/toolkit/data-grid";
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type {
  BindContentDatabaseSourceFieldRequest,
  ContentDatabaseResponsePayload,
  ContentDatabaseSource,
  ContentDatabaseSummary,
  DocumentProperty,
  DocumentPropertyRelationTarget,
} from "@shared/api";
import { databaseOptionsInRoom } from "@shared/database-table-column-sizing";
import {
  CONTENT_DEPENDENCIES,
  CONTENT_KEYBOARD_EDITING,
  CONTENT_SUB_ITEMS,
} from "@shared/labs";
import { privateMediaIdFromSrc } from "@shared/private-media";
import {
  CONTENT_FORM_RESPONSE_ANONYMOUS,
  CREATABLE_DOCUMENT_PROPERTY_TYPES,
  DOCUMENT_PROPERTY_TYPE_LABELS,
  DOCUMENT_PROPERTY_VISIBILITIES,
  defaultPropertyOptions,
  documentPropertyDateIncludesTime,
  documentPropertyDateKey,
  documentPropertyDatePart,
  isAppLinkUrl,
  isEmptyPropertyValue,
  dependencyRole,
  isComputedPropertyType,
  isOnlyBlocksFieldDeletion,
  isSubItemsParentProperty,
  isUrlPropertyValue,
  MAX_RELATION_TARGETS,
  normalizeDatePropertyValue,
  readContentFormResponse,
  type ContentFormResponse,
  type DocumentPropertyDateValue,
  type DocumentPropertyOption,
  type DocumentPropertyOptionColor,
  type DocumentPropertyType,
  type DocumentPropertyVisibility,
} from "@shared/properties";
import {
  IconAlignLeft,
  IconArrowLeft,
  IconAt,
  IconCalendar,
  IconCheck,
  IconCircleChevronDown,
  IconCircleDotted,
  IconChevronDown,
  IconChevronRight,
  IconClockFilled,
  IconDatabase,
  IconEdit,
  IconFileText,
  IconForms,
  IconGripVertical,
  IconHash,
  IconLink,
  IconList,
  IconMapPin,
  IconMinus,
  IconNumber,
  IconNumber123,
  IconPaperclip,
  IconPhone,
  IconPlus,
  IconPlugConnected,
  IconSearch,
  IconSparkles,
  IconSquareCheck,
  IconUpload,
  IconX,
  IconUserCircle,
  type Icon,
} from "@tabler/icons-react";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { Link } from "react-router";
import { toast } from "sonner";

import { FileStorageStatusGate } from "@/components/editor/FileStorageStatusGate";
import { QueryErrorState } from "@/components/QueryErrorState";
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
import { Calendar } from "@/components/ui/calendar";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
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
  PopoverAnchor,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useContentActionMutation } from "@/hooks/use-content-action-mutation";
import {
  contentDatabaseConstrainedQueryFilter,
  useAddContentDatabaseSourceFieldProperty,
  useAddDatabaseItem,
  useContentDatabases,
} from "@/hooks/use-content-database";
import {
  documentPropertiesReadFailed,
  documentPropertiesResponseMatchesScope,
  useCollectionAddablePropertyTypes,
  useConfigureDocumentProperty,
  useContentDatabaseRowSearch,
  useDeleteDocumentProperty,
  useDocumentProperties,
  useDuplicateDocumentProperty,
  propertyReadPrecondition,
  useSetBuilderEntryStatus,
  useSetDocumentProperty,
} from "@/hooks/use-document-properties";
import {
  isStalePropertyRead,
  optionRemovalErrorMessage,
} from "@/lib/content-action-errors";
import { cn } from "@/lib/utils";

import { ContentIcon } from "../icons/ContentIcon";
import { BuilderArticleAutosavePanel } from "./database-sources/BuilderArticleAutosave";
import { useShownChoice } from "./database/after-next-paint";
import {
  readCellEditText,
  useCellEditTextListener,
} from "./database/cell-edit-intent";
import {
  ColumnFillCellActions,
  columnFillCellLabel,
  useColumnFillCell,
} from "./database/column-fill";
import { ColumnPresentationMenuItems } from "./database/DatabaseColumnPresentation";
import { withDependencyColumnsForLab } from "./database/dependencies";
import {
  clearDatabaseFiltersForColumn,
  clearDatabaseSort,
  databaseQuickFilterOptionsForColumn,
  upsertDatabaseQuickFilter,
  upsertDatabaseSort,
} from "./database/filter-sort";
import {
  type DatabaseRowView,
  databaseRowPropertyLayout,
} from "./database/row-view-layout";
import { databaseSortDirectionLabel } from "./database/sort-direction";
import { measureDatabaseLabel } from "./database/table-column-widths";
import type {
  DatabaseFilter,
  DatabaseFiltersChange,
  DatabaseSort,
  DatabaseSortsChange,
} from "./database/types";
import { DocumentSubItems } from "./DocumentSubItems";
import { EmojiPicker } from "./EmojiPicker";
import { imageUploadErrorMessage, uploadImageFile } from "./image-upload";
import {
  PropertyCommentControl,
  usePropertyCommentRowState,
  usePropertyComments,
} from "./property-comments";
import {
  formatPropertyDate,
  formatPropertyDateTime,
} from "./property-date-format";

type TFunction = ReturnType<typeof useT>;

function tWithFallback(
  t: TFunction | undefined,
  key: string,
  fallback: string,
  options?: Record<string, unknown>,
) {
  if (!t) return fallback;
  const value = t(key, options);
  return value === key ? fallback : value;
}

interface DocumentPropertiesProps {
  documentId: string;
  databaseId: string | null;
  databaseDocumentId: string | null;
  /** The view this row was opened from, which lays out its Properties. */
  rowView?: DatabaseRowView | null | undefined;
  /** The view isn't read yet, so the Properties don't draw out of order. */
  rowViewPending?: boolean;
  canEdit: boolean;
  /**
   * Draw the rows an editor of the collection gets until the row's own read
   * answers, and on through a wait for canEdit once it grants them, so they
   * don't arrive later and push the page down.
   */
  schemaRowsExpected?: boolean;
  /** The page reports a failed read itself, so saying so here would repeat it. */
  leaveReadFailureToPage?: boolean;
  popoversPortalled?: boolean;
  popoverContainer?: HTMLElement | null;
  /**
   * Show each value in full, wrapping beside its name, as Info does. Rows on
   * the page itself keep values to one line.
   */
  wrapValues?: boolean;
}

export const TYPE_ICONS: Record<DocumentPropertyType, Icon> = {
  text: IconAlignLeft,
  number: IconHash,
  formula: IconNumber123,
  rollup: IconNumber123,
  select: IconCircleChevronDown,
  multi_select: IconList,
  status: IconCircleDotted,
  date: IconCalendar,
  person: IconUserCircle,
  place: IconMapPin,
  files_media: IconPaperclip,
  checkbox: IconSquareCheck,
  url: IconLink,
  email: IconAt,
  phone: IconPhone,
  relation: IconLink,
  blocks: IconFileText,
  id: IconNumber,
  created_time: IconClockFilled,
  created_by: IconUserCircle,
  last_edited_time: IconClockFilled,
  last_edited_by: IconUserCircle,
  form_response: IconForms,
};

function PropertyDefinitionIcon({
  property,
  className,
}: {
  property: DocumentProperty;
  className?: string;
}) {
  const FallbackIcon = TYPE_ICONS[property.definition.type];
  return property.definition.icon ? (
    <ContentIcon
      value={property.definition.icon}
      size={16}
      className={className}
    />
  ) : (
    <FallbackIcon className={className} />
  );
}

export const OPTION_COLOR_CLASSES: Record<DocumentPropertyOptionColor, string> =
  {
    gray: "bg-muted text-muted-foreground",
    brown: "bg-amber-950/10 text-amber-900 dark:text-amber-200",
    orange: "bg-orange-500/15 text-orange-800 dark:text-orange-200",
    yellow: "bg-yellow-500/20 text-yellow-800 dark:text-yellow-100",
    green: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-200",
    blue: "bg-sky-500/15 text-sky-800 dark:text-sky-200",
    purple: "bg-violet-500/15 text-violet-800 dark:text-violet-200",
    pink: "bg-pink-500/15 text-pink-800 dark:text-pink-200",
    red: "bg-rose-500/15 text-rose-800 dark:text-rose-200",
  };

export const OPTION_COLORS: DocumentPropertyOptionColor[] = [
  "gray",
  "blue",
  "green",
  "purple",
  "pink",
  "orange",
  "red",
];

const PROPERTY_TYPE_SEARCH_ALIASES: Partial<
  Record<DocumentPropertyType, string[]>
> = {
  person: ["people", "user", "users", "owner", "assignee"],
  place: ["location", "address", "where"],
  files_media: ["file", "files", "media", "attachment", "attachments"],
  formula: ["calculate", "calculation", "computed", "equation"],
  relation: ["relationship", "linked", "link", "database"],
  rollup: ["aggregate", "aggregation", "sum", "count", "relation"],
  blocks: ["content", "body", "rich text", "rich-text", "page", "notes"],
};

function slugify(value: string) {
  const slug = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return slug || `option-${Date.now()}`;
}

function formatPropertyDateDisplayValue(
  value: DocumentProperty["value"],
  t?: TFunction,
) {
  const includeTime = documentPropertyDateIncludesTime(value);
  const formatter = includeTime ? formatPropertyDateTime : formatPropertyDate;
  const start = documentPropertyDatePart(value, "start");
  const end = documentPropertyDatePart(value, "end");
  if (!start) return tWithFallback(t, "editor.properties.empty", "Empty");
  return end ? `${formatter(start)} - ${formatter(end)}` : formatter(start);
}

function optionClass(option?: DocumentPropertyOption | null) {
  return OPTION_COLOR_CLASSES[option?.color ?? "gray"];
}

function optionById(property: DocumentProperty, id: string | null) {
  return property.definition.options.options?.find(
    (option) => option.id === id,
  );
}

function propertyText(value: unknown) {
  return typeof value === "string" ? value : (JSON.stringify(value) ?? "");
}

export type PropertyValuePresentation = "compact" | "wrapped";

function propertyValueTextClass(presentation: PropertyValuePresentation) {
  return presentation === "wrapped"
    ? "whitespace-pre-wrap break-words [overflow-wrap:anywhere]"
    : "truncate whitespace-nowrap";
}

/** A URL property's value as a link target: web addresses and named app links open. */
export function propertyUrlHref(value: DocumentProperty["value"]) {
  return typeof value === "string" && isUrlPropertyValue(value)
    ? value.trim()
    : null;
}

/**
 * Whether a property's value renders links, so its value editor gets its own
 * trigger button beside them rather than wrapping them in button semantics.
 */
export function propertyValueHasLinks(property: DocumentProperty) {
  const type = property.definition.type;
  return (
    type === "relation" ||
    (type === "url" && propertyUrlHref(property.value) !== null)
  );
}

// Links inside a cell, row or card keep the click to themselves: the cell
// opens the value editor, and rows and cards open their page.
const keepEventOnLink = {
  onClick: (event: ReactMouseEvent) => event.stopPropagation(),
  onPointerDown: (event: ReactPointerEvent) => event.stopPropagation(),
  onKeyDown: (event: ReactKeyboardEvent) => event.stopPropagation(),
};

/**
 * A web address opens in a new tab. An app link stays in this one, which hands
 * it to the app without leaving a blank tab behind.
 */
export function PropertyUrlLink({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <a
      href={href}
      {...(isAppLinkUrl(href)
        ? {}
        : { target: "_blank", rel: "noopener noreferrer" })}
      title={href}
      // Ringed inside, since cells, rows and cards clip what overflows them.
      className={cn(
        "rounded-sm underline decoration-muted-foreground/40 underline-offset-2 hover:decoration-current focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
        className,
      )}
      {...keepEventOnLink}
    >
      {children}
    </a>
  );
}

export function displayValue(
  property: DocumentProperty,
  t?: TFunction,
  presentation: PropertyValuePresentation = "compact",
  displayOptions: {
    interactiveRelations?: boolean;
    interactiveUrls?: boolean;
    optionsRoom?: number | undefined;
  } = {},
) {
  const value = property.value;
  const type = property.definition.type;
  const empty = tWithFallback(t, "editor.properties.empty", "Empty");

  if (value === null || value === undefined || value === "") {
    return <span className="text-muted-foreground/70">{empty}</span>;
  }

  if (type === "checkbox") {
    return value ? (
      <span className="inline-flex items-center gap-1.5 text-foreground">
        <IconCheck className="size-3.5" />
        {tWithFallback(t, "editor.properties.checked", "Checked")}
      </span>
    ) : (
      <span className="text-muted-foreground/70">
        {tWithFallback(t, "editor.properties.unchecked", "Unchecked")}
      </span>
    );
  }

  if (type === "date") {
    return <span>{formatPropertyDateDisplayValue(value, t)}</span>;
  }

  if (type === "created_time" || type === "last_edited_time") {
    return <span>{formatPropertyDateTime(propertyText(value))}</span>;
  }

  if (type === "person") {
    const people = personItems(value);
    if (people.length === 0) {
      return <span className="text-muted-foreground/70">{empty}</span>;
    }
    return (
      <span className="inline-flex max-w-full flex-wrap gap-1">
        {people.map((person) => (
          <PersonPill key={person} value={person} />
        ))}
      </span>
    );
  }

  if (type === "created_by" || type === "last_edited_by") {
    return <PersonPill value={propertyText(value)} />;
  }

  if (type === "form_response") {
    const response = readContentFormResponse(value);
    return response ? (
      <FormResponsePill
        response={response}
        t={t}
        wrap={presentation === "wrapped"}
      />
    ) : (
      <span className="text-muted-foreground/70">{empty}</span>
    );
  }

  if (type === "place") {
    return <PlacePill value={propertyText(value)} />;
  }

  if (type === "files_media") {
    const items = filesMediaItems(value);
    if (items.length === 0) {
      return <span className="text-muted-foreground/70">{empty}</span>;
    }
    return (
      <span className="inline-flex max-w-full flex-wrap gap-1">
        {items.map((item) => (
          <FilesMediaPill key={item} value={item} />
        ))}
      </span>
    );
  }

  if (type === "relation") {
    const inTrash = new Set(property.dependencyLinksInTrash ?? []);
    const ids = relationItems(value).filter((id) => !inTrash.has(id));
    if (ids.length === 0) {
      return <span className="text-muted-foreground/70">{empty}</span>;
    }
    const targets = property.relationTargets ?? [];
    const unavailable = ids.length - targets.length;
    return (
      <span className="inline-flex max-w-full flex-wrap gap-1">
        {targets.map((target) => (
          <RelationPill
            key={target.documentId}
            target={target}
            interactive={!!displayOptions.interactiveRelations}
            t={t}
          />
        ))}
        {unavailable > 0 ? (
          <span className="inline-flex max-w-full items-center gap-1.5 rounded bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">
            <IconLink className="size-3.5 shrink-0" />
            <span className="truncate">
              {tWithFallback(
                t,
                "editor.properties.unavailablePageCount",
                `${unavailable} unavailable`,
                { count: unavailable },
              )}
            </span>
          </span>
        ) : null}
      </span>
    );
  }

  if (type === "select" || type === "status") {
    const option = optionById(property, propertyText(value));
    return option ? (
      <OptionPill option={option} presentation={presentation} />
    ) : (
      <span className={propertyValueTextClass(presentation)}>
        {propertyText(value)}
      </span>
    );
  }

  if (type === "multi_select" && Array.isArray(value)) {
    if (value.length === 0)
      return <span className="text-muted-foreground/70">{empty}</span>;
    if (
      presentation === "compact" &&
      displayOptions.optionsRoom !== undefined
    ) {
      return (
        <CountedOptionPills
          options={value
            .map((id) => optionById(property, id))
            .filter((option) => option != null)}
          room={displayOptions.optionsRoom}
        />
      );
    }
    return (
      <span
        className={cn(
          "inline-flex max-w-full min-w-0 gap-1",
          presentation === "wrapped"
            ? "flex-wrap"
            : "flex-nowrap overflow-hidden",
        )}
      >
        {value.map((id) => {
          const option = optionById(property, id);
          return option ? (
            <OptionPill key={id} option={option} presentation={presentation} />
          ) : null;
        })}
      </span>
    );
  }

  if (type === "url" && typeof value === "string") {
    const href = displayOptions.interactiveUrls ? propertyUrlHref(value) : null;
    if (!href) {
      return (
        <span
          className={cn(
            "underline decoration-muted-foreground/40 underline-offset-2",
            propertyValueTextClass(presentation),
          )}
        >
          {value}
        </span>
      );
    }
    return (
      <PropertyUrlLink
        href={href}
        // Sized to the cell, so its click target covers only the visible text.
        className={cn(
          "inline-block max-w-full align-top",
          propertyValueTextClass(presentation),
        )}
      >
        {value}
      </PropertyUrlLink>
    );
  }

  return (
    <span className={propertyValueTextClass(presentation)}>
      {propertyText(value)}
    </span>
  );
}

function OptionPill({
  option,
  presentation = "compact",
}: {
  option: DocumentPropertyOption;
  presentation?: PropertyValuePresentation;
}) {
  return (
    <span
      className={cn(
        "inline-flex max-w-full min-w-0 items-center rounded px-1.5 py-0.5 text-xs font-medium",
        presentation === "compact" && "shrink",
        optionClass(option),
      )}
    >
      <span className={propertyValueTextClass(presentation)}>
        {option.name}
      </span>
    </span>
  );
}

function CountedOptionPills({
  options,
  room,
}: {
  options: readonly DocumentPropertyOption[];
  room: number;
}) {
  const { shown, fullWidth } = databaseOptionsInRoom(
    options.map((option) => option.name),
    room,
    measureDatabaseLabel,
  );
  const hidden = options.filter((_, index) => !shown.includes(index));
  return (
    <span
      className="inline-flex max-w-full min-w-0 flex-nowrap items-center gap-1 overflow-hidden"
      data-fit-width={fullWidth}
    >
      {options
        .filter((_, index) => shown.includes(index))
        .map((option) => (
          <OptionPill key={option.id} option={option} />
        ))}
      {hidden.length > 0 ? (
        <span
          className="shrink-0 text-xs font-medium text-muted-foreground"
          title={hidden.map((option) => option.name).join(", ")}
        >
          +{hidden.length}
        </span>
      ) : null}
    </span>
  );
}

export function personLabel(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return "Empty";
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)
    ? emailToName(trimmed)
    : trimmed;
}

export function personItems(value: DocumentProperty["value"]) {
  const rawItems = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? value.split(/[\n,]+/)
      : [];
  const seen = new Set<string>();
  return rawItems
    .map((item) => item.trim())
    .filter((item) => {
      if (!item) return false;
      const key = item.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

function personInitials(value: string) {
  const label = personLabel(value);
  const parts = label.split(/\s+/).filter(Boolean);
  return (
    parts
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "?"
  );
}

export function PersonPill({ value }: { value: string }) {
  return (
    <span className="inline-flex max-w-full items-center gap-1.5 rounded bg-muted px-1.5 py-0.5 text-xs font-medium text-foreground">
      <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-background text-[9px] font-semibold text-muted-foreground">
        {personInitials(value)}
      </span>
      <span className="truncate">{personLabel(value)}</span>
    </span>
  );
}

export function placeLabel(value: string) {
  return value.trim() || "Empty";
}

function FormResponsePill({
  response,
  t,
  wrap,
}: {
  response: ContentFormResponse;
  t?: TFunction | undefined;
  wrap: boolean;
}) {
  const form =
    response.form.trim() ||
    tWithFallback(t, "formInline.removedForm", "Removed form");
  const sender =
    response.sender === CONTENT_FORM_RESPONSE_ANONYMOUS
      ? tWithFallback(t, "formInline.anonymous", "anonymous")
      : response.sender;
  return (
    <span
      className={cn(
        "inline-flex min-w-0 max-w-full items-center gap-x-1.5 gap-y-0.5",
        wrap && "flex-wrap",
      )}
    >
      <span className="inline-flex min-w-0 max-w-full items-center gap-1.5 rounded bg-muted px-1.5 py-0.5 text-xs font-medium text-foreground">
        <IconForms
          aria-hidden
          className="size-3.5 shrink-0 text-muted-foreground"
        />
        <span className="truncate">{form}</span>
      </span>
      <span className="min-w-0 max-w-full truncate text-xs text-muted-foreground">
        {sender}
      </span>
    </span>
  );
}

function PlacePill({ value }: { value: string }) {
  return (
    <span className="inline-flex max-w-full items-center gap-1.5 rounded bg-muted px-1.5 py-0.5 text-xs font-medium text-foreground">
      <IconMapPin className="size-3.5 shrink-0 text-muted-foreground" />
      <span className="truncate">{placeLabel(value)}</span>
    </span>
  );
}

export function filesMediaItems(value: DocumentProperty["value"]) {
  if (Array.isArray(value)) {
    return value.map((item) => item.trim()).filter(Boolean);
  }
  if (typeof value === "string") {
    return value
      .split(/\r?\n/)
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}

export function filesMediaEditorValue(value: DocumentProperty["value"]) {
  return filesMediaItems(value).join("\n");
}

export function isValidFilesMediaLink(value: string) {
  return isHttpUrl(value);
}

function isHttpUrl(value: string) {
  try {
    const url = new URL(value.trim());
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export function mergeFilesMediaItems(items: string[], pendingLink: string) {
  const trimmed = pendingLink.trim();
  if (!trimmed || !isValidFilesMediaLink(trimmed)) return items;
  if (items.some((item) => item.toLowerCase() === trimmed.toLowerCase())) {
    return items;
  }
  return [...items, trimmed];
}

export function filesMediaLabel(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return "File";
  // A private upload's link ends in its ID, which says nothing to a reader.
  if (privateMediaIdFromSrc(trimmed)) return "Image";
  try {
    const url = new URL(trimmed);
    const pathParts = url.pathname.split("/").filter(Boolean);
    return decodeURIComponent(pathParts[pathParts.length - 1] || url.hostname);
  } catch {
    const pathParts = trimmed.split("/").filter(Boolean);
    return pathParts[pathParts.length - 1] || trimmed;
  }
}

export function filesMediaKind(value: string) {
  if (privateMediaIdFromSrc(value.trim())) return "Image";
  const label = filesMediaLabel(value).toLowerCase();
  if (/\.(png|jpe?g|gif|webp|svg|avif)$/.test(label)) return "Image";
  if (/\.(mp4|mov|webm|m4v)$/.test(label)) return "Video";
  if (/\.(mp3|wav|m4a|aac|ogg)$/.test(label)) return "Audio";
  if (/^https?:\/\//i.test(value.trim())) return "Link";
  return "File";
}

export function relationItems(value: DocumentProperty["value"]) {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string" && !!item)
    : typeof value === "string" && value.trim()
      ? [value.trim()]
      : [];
}

export function relationTargetPath(target: DocumentPropertyRelationTarget) {
  if (!target.databaseId || !target.databaseDocumentId) {
    return `/page/${target.documentId}`;
  }
  const search = new URLSearchParams({
    databaseId: target.databaseId,
    databaseDocumentId: target.databaseDocumentId,
  });
  return `/page/${target.documentId}?${search.toString()}`;
}

function RelationPill({
  target,
  interactive,
  t,
}: {
  target: DocumentPropertyRelationTarget;
  interactive: boolean;
  t?: TFunction;
}) {
  const content = (
    <>
      {target.icon ? (
        <span className="shrink-0 text-[0.8rem] leading-none">
          {target.icon}
        </span>
      ) : (
        <IconFileText className="size-3.5 shrink-0 text-muted-foreground" />
      )}
      <span className="truncate">{target.title}</span>
    </>
  );
  const className =
    "inline-flex max-w-full items-center gap-1.5 rounded bg-muted px-1.5 py-0.5 text-xs font-medium text-foreground";
  if (!interactive) return <span className={className}>{content}</span>;
  return (
    <Link
      to={relationTargetPath(target)}
      aria-label={tWithFallback(
        t,
        "editor.properties.openPage",
        `Open ${target.title}`,
        { name: target.title },
      )}
      className={cn(
        className,
        "underline-offset-2 hover:bg-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
      )}
      {...keepEventOnLink}
    >
      {content}
    </Link>
  );
}

function FilesMediaPill({ value }: { value: string }) {
  return (
    <span className="inline-flex max-w-full items-center gap-1.5 rounded bg-muted px-1.5 py-0.5 text-xs font-medium text-foreground">
      <IconPaperclip className="size-3.5 shrink-0 text-muted-foreground" />
      <span className="truncate">{filesMediaLabel(value)}</span>
    </span>
  );
}

function makeOption(
  name: string,
  index: number,
  existingIds: string[],
): DocumentPropertyOption {
  const baseId = slugify(name);
  let id = baseId;
  let suffix = 2;
  while (existingIds.includes(id)) {
    id = `${baseId}-${suffix}`;
    suffix += 1;
  }

  return {
    id,
    name: name.trim(),
    color: OPTION_COLORS[index % OPTION_COLORS.length],
  };
}

export function filterPropertyOptions(
  options: DocumentPropertyOption[],
  query: string,
) {
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) return options;
  return options.filter(
    (option) =>
      option.name.toLowerCase().includes(normalizedQuery) ||
      option.id.toLowerCase().includes(normalizedQuery) ||
      option.description?.toLowerCase().includes(normalizedQuery),
  );
}

export function firstMatchingPropertyOption(
  options: DocumentPropertyOption[],
  query: string,
) {
  return filterPropertyOptions(options, query)[0] ?? null;
}

export function canCreatePropertyOption(
  options: DocumentPropertyOption[],
  name: string,
) {
  const normalizedName = name.trim().toLowerCase();
  if (!normalizedName) return false;
  return !options.some(
    (option) => option.name.trim().toLowerCase() === normalizedName,
  );
}

export function nextPropertyOption(
  name: string,
  options: DocumentPropertyOption[],
) {
  return makeOption(
    name,
    options.length,
    options.map((item) => item.id),
  );
}

export function renamePropertyOption(
  options: DocumentPropertyOption[],
  optionId: string,
  name: string,
) {
  const nextName = name.trim();
  if (!nextName) return options;
  const duplicate = options.some(
    (option) =>
      option.id !== optionId &&
      option.name.trim().toLowerCase() === nextName.toLowerCase(),
  );
  if (duplicate) return options;
  return options.map((option) =>
    option.id === optionId ? { ...option, name: nextName } : option,
  );
}

export function updatePropertyOptionColor(
  options: DocumentPropertyOption[],
  optionId: string,
  color: DocumentPropertyOptionColor,
) {
  return options.map((option) =>
    option.id === optionId ? { ...option, color } : option,
  );
}

export function updatePropertyOptionDescription(
  options: DocumentPropertyOption[],
  optionId: string,
  description: string,
) {
  return options.map((option) =>
    option.id === optionId ? { ...option, description } : option,
  );
}

export function createPropertyOptionUpdateQueue(
  initialOptions: DocumentPropertyOption[],
  persist: (options: DocumentPropertyOption[]) => Promise<unknown>,
) {
  let current = initialOptions;
  let tail: Promise<unknown> = Promise.resolve();

  return {
    replace(options: DocumentPropertyOption[]) {
      current = options;
    },
    enqueue(
      update: (options: DocumentPropertyOption[]) => DocumentPropertyOption[],
    ) {
      current = update(current);
      const snapshot = current;
      tail = tail.catch(() => undefined).then(() => persist(snapshot));
      return tail;
    },
  };
}

type PropertyMetadataSnapshot = Pick<
  DocumentProperty["definition"],
  "name" | "type" | "description" | "visibility" | "options" | "icon"
>;

export function createPropertyMetadataUpdateQueue(
  initialMetadata: PropertyMetadataSnapshot,
  persist: (
    metadata: PropertyMetadataSnapshot,
    base: PropertyMetadataSnapshot,
  ) => Promise<unknown>,
) {
  let current = initialMetadata;
  let tail: Promise<unknown> = Promise.resolve();

  return {
    replace(metadata: PropertyMetadataSnapshot) {
      current = metadata;
    },
    amend(
      update: (metadata: PropertyMetadataSnapshot) => PropertyMetadataSnapshot,
    ) {
      current = update(current);
    },
    enqueue(
      update: (metadata: PropertyMetadataSnapshot) => PropertyMetadataSnapshot,
    ) {
      const base = current;
      current = update(current);
      const snapshot = current;
      tail = tail.catch(() => undefined).then(() => persist(snapshot, base));
      return tail;
    },
  };
}

export function removePropertyOption(
  options: DocumentPropertyOption[],
  optionId: string,
) {
  const nextOptions = options.filter((option) => option.id !== optionId);
  return nextOptions.length === options.length ? options : nextOptions;
}

export function restorePropertyOption(
  options: DocumentPropertyOption[],
  option: DocumentPropertyOption,
  index: number,
) {
  if (options.some((candidate) => candidate.id === option.id)) return options;
  return [...options.slice(0, index), option, ...options.slice(index)];
}

export function formatPropertyDateInputValue(value: DocumentProperty["value"]) {
  return documentPropertyDateKey(value) ?? "";
}

export function formatPropertyDateEndInputValue(
  value: DocumentProperty["value"],
) {
  return documentPropertyDateKey(value, "end") ?? "";
}

export function formatPropertyDateTimeInputValue(
  value: DocumentProperty["value"],
  part: "start" | "end" = "start",
) {
  const rawValue = documentPropertyDatePart(value, part);
  const match = rawValue.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (match)
    return `${match[1]}-${match[2]}-${match[3]}T${match[4]}:${match[5]}`;
  const dateKey = documentPropertyDateKey(value, part);
  return dateKey ? `${dateKey}T09:00` : "";
}

function dateInputDay(value: string) {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return undefined;
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

export function dateInputValueForOffset(baseDate: Date, offsetDays: number) {
  const date = new Date(baseDate);
  date.setDate(date.getDate() + offsetDays);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function scalarPlaceholder(type: DocumentPropertyType, t: TFunction) {
  switch (type) {
    case "number":
      return "0";
    case "date":
      return t("editor.properties.selectDate");
    case "person":
      return t("editor.properties.personOrEmail");
    case "place":
      return t("editor.properties.cityVenueOrAddress");
    case "url":
      return "https://example.com";
    case "email":
      return "name@example.com";
    case "phone":
      return "+1 (555) 123-4567";
    default:
      return t("editor.properties.empty");
  }
}

export function DocumentProperties({
  documentId,
  databaseId,
  databaseDocumentId,
  rowView,
  rowViewPending = false,
  canEdit,
  schemaRowsExpected = false,
  leaveReadFailureToPage = false,
  popoversPortalled = true,
  popoverContainer,
  wrapValues = false,
}: DocumentPropertiesProps) {
  const t = useT();
  const propertiesQuery = useDocumentProperties(documentId, databaseId);
  const { data, isLoading, isError, dataUpdatedAt } = propertiesQuery;
  const loaded = documentPropertiesResponseMatchesScope(
    documentId,
    databaseId,
    data,
  );
  const readFailed = documentPropertiesReadFailed(
    documentId,
    databaseId,
    propertiesQuery,
  );
  const canEditValues =
    canEdit &&
    loaded &&
    databaseDocumentId !== null &&
    data.canEditValues === true;
  const canManageSchema =
    canEdit &&
    loaded &&
    databaseId !== null &&
    databaseDocumentId !== null &&
    data.canManageSchema === true;
  const showSchemaRows =
    canManageSchema ||
    (schemaRowsExpected &&
      ((!dataUpdatedAt && !isError) ||
        (loaded && data.canManageSchema === true)));
  const dependenciesLab = useLabState(CONTENT_DEPENDENCIES).enabled;
  const properties = withDependencyColumnsForLab(
    (loaded ? data.properties : []).filter(
      (property) => property.definition.type !== "blocks",
    ),
    dependenciesLab,
  );
  const subItemsLab = useLabState(CONTENT_SUB_ITEMS).enabled;
  const subItemsProperty = subItemsLab
    ? (properties.find(
        (property) =>
          isSubItemsParentProperty(property.definition) &&
          property.subItems !== undefined,
      ) ?? null)
    : null;
  const layout = databaseRowPropertyLayout(properties, rowView);
  const emptyWhenOpened = useEmptyWhenOpened(
    `${documentId}\n${databaseId}`,
    properties,
  );
  const isListable = (property: DocumentProperty) =>
    property.definition.visibility !== "always_hide" &&
    !emptyWhenOpened.has(property.definition.id);
  const visibleProperties = layout.listed.filter(isListable);
  const hiddenInViewProperties = layout.hiddenInView.filter(isListable);
  const orderedProperties = [...layout.listed, ...layout.hiddenInView];
  const emptyProperties = canManageSchema
    ? orderedProperties.filter((property) =>
        emptyWhenOpened.has(property.definition.id),
      )
    : [];
  const alwaysHiddenProperties = canManageSchema
    ? orderedProperties.filter(
        (property) => property.definition.visibility === "always_hide",
      )
    : [];
  // Someone who can't manage the schema still finds a hidden Property while a
  // Comment on it is written or its threads are open, so it has a row there.
  const comments = usePropertyComments();
  const commentedIds = [
    comments?.pendingPropertyId,
    comments?.selectedPropertyId,
    comments?.inline?.openPropertyId,
  ];
  const commentedHiddenProperties = canManageSchema
    ? []
    : orderedProperties.filter(
        (property) =>
          !isListable(property) &&
          commentedIds.includes(property.definition.id),
      );
  const moreProperties = [
    ...hiddenInViewProperties,
    ...emptyProperties,
    ...commentedHiddenProperties,
  ];
  // A new Comment waiting under a Property in Info stays in reach when the
  // rows give way to a failed read, named by the row's early copy, so its
  // words are neither lost nor in the way of another Comment.
  const waitingPropertyId = comments?.inline
    ? comments.pendingPropertyId
    : null;
  const waitingPropertyName = loaded
    ? data.properties.find(
        (property) => property.definition.id === waitingPropertyId,
      )?.definition.name
    : undefined;
  const collapsedCount = moreProperties.length + alwaysHiddenProperties.length;
  const propertyRow = (property: DocumentProperty) => (
    <PropertyRow
      key={property.definition.id}
      property={property}
      documentId={documentId}
      databaseDocumentId={databaseDocumentId ?? documentId}
      canEditValues={canEditValues}
      canManageSchema={canManageSchema}
      popoversPortalled={popoversPortalled}
      popoverContainer={popoverContainer}
      wrapValues={wrapValues}
      t={t}
    />
  );

  return (
    <div className="mt-5 border-y border-transparent py-1">
      {readFailed && !leaveReadFailureToPage ? (
        <>
          <QueryErrorState
            compact
            onRetry={() => void propertiesQuery.refetch()}
          />
          {waitingPropertyId && comments?.inline ? (
            <div className="mt-2" data-property-waiting-comment>
              {waitingPropertyName ? (
                <p className="px-2 pb-0.5 text-sm text-muted-foreground">
                  {waitingPropertyName}
                </p>
              ) : null}
              <PropertyThreadsBox propertyId={waitingPropertyId}>
                {comments.inline.renderThreads(waitingPropertyId)}
              </PropertyThreadsBox>
            </div>
          ) : null}
        </>
      ) : readFailed && !loaded ? null : isLoading ||
        !loaded ||
        rowViewPending ? (
        <div className="flex h-8 items-center gap-2 text-sm text-muted-foreground">
          <Spinner className="size-3.5" />
          {t("editor.properties.loadingProperties")}
        </div>
      ) : visibleProperties.length > 0 ? (
        <div className="grid gap-0.5">{visibleProperties.map(propertyRow)}</div>
      ) : null}

      {loaded &&
      !rowViewPending &&
      (!readFailed || leaveReadFailureToPage) &&
      collapsedCount > 0 ? (
        <CollapsedProperties
          key={documentId}
          label={
            collapsedCount === 1
              ? t("editor.properties.morePropertiesOne")
              : t("editor.properties.moreProperties", {
                  count: collapsedCount,
                })
          }
          properties={moreProperties}
          opensForProperties={[...moreProperties, ...alwaysHiddenProperties]}
          renderRow={propertyRow}
        >
          {alwaysHiddenProperties.length > 0 ? (
            <CollapsedProperties
              withoutLine={moreProperties.length === 0}
              label={t("editor.properties.alwaysHiddenCount", {
                count: alwaysHiddenProperties.length,
              })}
              properties={alwaysHiddenProperties}
              opensForProperties={alwaysHiddenProperties}
              renderRow={propertyRow}
            />
          ) : null}
        </CollapsedProperties>
      ) : null}

      {subItemsProperty &&
      databaseId &&
      databaseDocumentId &&
      !rowViewPending &&
      (!readFailed || leaveReadFailureToPage) ? (
        <DocumentSubItems
          key={documentId}
          property={subItemsProperty}
          documentId={documentId}
          databaseId={databaseId}
          databaseDocumentId={databaseDocumentId}
          canAdd={canEditValues}
        />
      ) : null}

      {showSchemaRows &&
      databaseId &&
      !(loaded && data.canAddProperties === false) ? (
        // Add property, drawn on expectation, holds its place even before any
        // Property answer, and can't be used until this viewer's rights are
        // confirmed. A collection that refuses new properties drops it.
        <div className="contents" inert={!canManageSchema || undefined}>
          <AddProperty
            databaseDocumentId={databaseDocumentId ?? documentId}
            documentId={documentId}
            databaseId={databaseId}
            propertyTypes={loaded ? data.addablePropertyTypes : undefined}
            popoversPortalled={popoversPortalled}
            popoverContainer={popoverContainer}
          />
        </div>
      ) : null}
    </div>
  );
}

/**
 * Which "Hide when empty" Properties were empty when this row opened. Filling
 * one in from the collapsed line, or clearing a listed one, leaves it where it
 * is until the row reopens, so it doesn't jump away from the cursor. A
 * Property that joins the list later is read when it joins; the others stay held.
 */
function useEmptyWhenOpened(scope: string, properties: DocumentProperty[]) {
  const hideWhenEmpty = properties.filter(
    (property) => property.definition.visibility === "hide_when_empty",
  );
  const ids = hideWhenEmpty.map((property) => property.definition.id);
  const key = [scope, ...[...ids].sort()].join("\n");
  const [held, setHeld] = useState({
    key: "",
    scope: "",
    ids: new Set<string>(),
    empty: new Set<string>(),
  });
  if (held.key === key) return held.empty;
  const known = held.scope === scope ? held.ids : new Set<string>();
  const empty = new Set(
    hideWhenEmpty
      .filter((property) =>
        known.has(property.definition.id)
          ? held.empty.has(property.definition.id)
          : isEmptyPropertyValue(property.value),
      )
      .map((property) => property.definition.id),
  );
  setHeld({ key, scope, ids: new Set(ids), empty });
  return empty;
}

/**
 * Properties tucked behind one line, a click away. Opening it changes nothing
 * about the view or the collection, and a Comment being written or read on one
 * of them opens it so the Property is there to point at. `withoutLine` lists
 * the Properties straight inside a parent line; they stay open and mounted if
 * they later need a line of their own.
 */
function CollapsedProperties({
  label,
  properties,
  opensForProperties,
  renderRow,
  withoutLine = false,
  children,
}: {
  label: string;
  properties: DocumentProperty[];
  opensForProperties: DocumentProperty[];
  renderRow: (property: DocumentProperty) => ReactNode;
  withoutLine?: boolean;
  children?: ReactNode;
}) {
  const comments = usePropertyComments();
  const [open, setOpen] = useState(false);
  if (withoutLine && !open) setOpen(true);
  // Keyed on which Property holds the Comment, so a different one opens a line
  // that was closed by hand, as does Info asking back the new Comment in it.
  const heldHere = (id: string | null | undefined) =>
    id && opensForProperties.some((property) => property.definition.id === id)
      ? id
      : null;
  const pendingHere = heldHere(comments?.pendingPropertyId);
  const selectedHere = heldHere(comments?.selectedPropertyId);
  const inlineHere = heldHere(comments?.inline?.openPropertyId);
  const revealKey = comments?.inline?.revealKey;
  useEffect(() => {
    if (pendingHere || selectedHere || inlineHere) setOpen(true);
  }, [pendingHere, selectedHere, inlineHere, revealKey]);
  const Chevron = open ? IconChevronDown : IconChevronRight;

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      {withoutLine ? null : (
        <CollapsibleTrigger asChild>
          <button
            type="button"
            className="mt-1 flex h-8 items-center gap-2 rounded px-1 text-sm text-muted-foreground hover:bg-muted/50 hover:text-foreground"
          >
            <Chevron className="size-4" />
            {label}
          </button>
        </CollapsibleTrigger>
      )}
      <CollapsibleContent>
        {/* Rows give up 20px of name column, once at any depth, so values in a
            narrow panel lose less and long names still fit. */}
        <div
          className={cn(
            "grid gap-0.5",
            !withoutLine &&
              "ml-[11px] border-l border-border pl-2 [--property-name-inset:20px]",
          )}
        >
          {properties.map(renderRow)}
          {children}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

function PropertyRow({
  property,
  documentId,
  databaseDocumentId,
  canEditValues,
  canManageSchema,
  popoversPortalled,
  popoverContainer,
  wrapValues,
  t,
}: {
  property: DocumentProperty;
  documentId: string;
  databaseDocumentId: string;
  canEditValues: boolean;
  canManageSchema: boolean;
  popoversPortalled: boolean;
  popoverContainer?: HTMLElement | null | undefined;
  wrapValues: boolean;
  t: TFunction;
}) {
  const Icon = TYPE_ICONS[property.definition.type];
  const commentState = usePropertyCommentRowState(property.definition.id);
  const editable = canEditValues && property.editable;
  const value = (
    <div
      className={cn(
        "min-w-0 flex-1 whitespace-normal break-words text-left text-sm",
        wrapValues
          ? "[&_.truncate]:whitespace-normal [&_.truncate]:break-words"
          : "max-sm:[&_.truncate]:whitespace-normal max-sm:[&_.truncate]:break-words sm:truncate",
      )}
    >
      {displayValue(property, t, wrapValues ? "wrapped" : "compact", {
        interactiveRelations: true,
        interactiveUrls: true,
      })}
    </div>
  );

  const row = (
    <div
      className={cn(
        "group/property relative grid min-h-8 grid-cols-[120px_minmax(0,1fr)] sm:grid-cols-[calc(160px-var(--property-name-inset,0px))_minmax(0,1fr)] items-start gap-3 rounded px-1 py-1 text-sm transition-colors hover:bg-muted/40",
        commentState.enabled &&
          commentState.pending &&
          "comment-highlight--pending comment-property-row--pending",
        commentState.enabled &&
          commentState.active &&
          "comment-property-row--active",
      )}
      data-property-row={property.definition.id}
    >
      {/* The name column ends with the row's Comment count or button. */}
      <div className="flex min-w-0 items-center gap-1">
        {canManageSchema &&
        !property.definition.systemRole &&
        property.definition.databaseId ? (
          <PropertyManagementPopover
            databaseDocumentId={databaseDocumentId}
            property={property}
            documentId={documentId}
            databaseId={property.definition.databaseId}
            icon={Icon}
            popoverContainer={popoverContainer}
          />
        ) : (
          <div className="flex min-w-0 items-center gap-2 text-muted-foreground">
            <PropertyDefinitionIcon
              property={property}
              className="size-4 shrink-0"
            />
            {property.definition.description ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    className="truncate text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {property.definition.name}
                  </button>
                </TooltipTrigger>
                <TooltipContent className="max-w-64">
                  {property.definition.description}
                </TooltipContent>
              </Tooltip>
            ) : (
              <span className="truncate">{property.definition.name}</span>
            )}
          </div>
        )}
        {commentState.enabled ? (
          <PropertyCommentControl property={property} />
        ) : null}
      </div>
      {canEditValues &&
      property.builderStatusChoices &&
      property.definition.databaseId ? (
        <BuilderStatusPicker
          property={property}
          databaseId={property.definition.databaseId}
          documentId={documentId}
          databaseDocumentId={databaseDocumentId}
          container={popoverContainer}
        >
          {value}
        </BuilderStatusPicker>
      ) : editable ? (
        <PropertyValuePopover
          property={property}
          documentId={documentId}
          databaseDocumentId={databaseDocumentId}
          portalled={popoversPortalled}
          container={popoverContainer}
        >
          {value}
        </PropertyValuePopover>
      ) : (
        value
      )}
    </div>
  );
  const builderAutosave =
    property.definition.systemRole === "builder_status" ? (
      <BuilderArticleAutosavePanel
        documentId={documentId}
        databaseId={property.definition.databaseId}
        canEdit={canEditValues}
      />
    ) : null;
  if (!commentState.enabled || !commentState.inlineThreads) {
    return builderAutosave ? (
      <>
        {row}
        {builderAutosave}
      </>
    ) : (
      row
    );
  }
  return (
    <>
      {row}
      {builderAutosave}
      <PropertyThreadsBox propertyId={property.definition.id}>
        {commentState.inlineThreads}
      </PropertyThreadsBox>
    </>
  );
}

/** The box in Info holding a Property's threads and new Comment. */
function PropertyThreadsBox({
  propertyId,
  children,
}: {
  propertyId: string;
  children: ReactNode;
}) {
  return (
    <div
      className="mx-1 mb-2 mt-0.5 overflow-hidden rounded-lg border border-border"
      data-property-threads={propertyId}
    >
      {children}
    </div>
  );
}

/**
 * Builder status stays a read-only system property; picking Published or
 * Draft stages a publish or unpublish that the source review sends. Picking
 * the entry's Builder status, Unpublished changes included, clears it.
 */
function BuilderStatusPicker({
  property,
  databaseId,
  documentId,
  databaseDocumentId,
  container,
  children,
}: {
  property: DocumentProperty;
  databaseId: string;
  documentId: string;
  databaseDocumentId: string;
  container?: HTMLElement | null | undefined;
  children: ReactNode;
}) {
  const t = useT();
  const setStatus = useSetBuilderEntryStatus(
    documentId,
    databaseId,
    databaseDocumentId,
  );
  const available = new Map(
    (property.builderStatusChoices ?? []).map((choice) => [
      choice.status,
      choice.available,
    ]),
  );

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={t("editor.properties.editProperty", {
            name: property.definition.name,
          })}
          className="flex min-h-6 w-full min-w-0 items-center rounded px-1 text-left hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {children}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-56" container={container}>
        {(property.definition.options.options ?? []).map((option) => {
          const status =
            option.id === "published" ||
            option.id === "draft" ||
            option.id === "unpublished_changes"
              ? option.id
              : null;
          const item = (
            <DropdownMenuItem
              key={option.id}
              disabled={!status || available.get(status) !== true}
              onSelect={() => {
                if (status && status !== property.value) {
                  setStatus.mutate({ databaseId, documentId, status });
                }
              }}
            >
              <OptionPill option={option} />
              {property.value === option.id ? (
                <IconCheck className="ml-auto size-4 text-muted-foreground" />
              ) : null}
            </DropdownMenuItem>
          );
          const unavailableKey =
            status && available.get(status) === false
              ? status === "published"
                ? "editor.properties.builderStatusPublishInBuilder"
                : status === "unpublished_changes"
                  ? "editor.properties.builderStatusUnpublishedChangesInBuilder"
                  : null
              : null;
          return unavailableKey ? (
            <Tooltip key={option.id}>
              <TooltipTrigger asChild>
                <div>{item}</div>
              </TooltipTrigger>
              <TooltipContent className="max-w-64">
                {t(unavailableKey)}
              </TooltipContent>
            </Tooltip>
          ) : (
            item
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function propertyTypeForSourceFieldType(
  sourceFieldType: string,
): DocumentPropertyType {
  const normalized = sourceFieldType.trim().toLowerCase();
  if (normalized === "number") return "number";
  if (normalized === "datetime" || normalized === "date") {
    return "date";
  }
  if (normalized === "url") return "url";
  if (normalized === "boolean" || normalized === "checkbox") {
    return "checkbox";
  }
  if (normalized === "tags" || normalized === "multi_select") {
    return "multi_select";
  }
  return "text";
}

export function PropertyManagementPopover({
  property,
  documentId,
  databaseDocumentId = documentId,
  databaseId,
  icon: Icon,
  triggerClassName,
  iconClassName,
  labelClassName,
  triggerTrailing,
  sourceField,
  sourceAttached = false,
  sources,
  sorts,
  filters,
  onSortsChange,
  onFiltersChange,
  onMoveLeft,
  onMoveRight,
  onHide,
  hideDisabled,
  onFillWithAi,
  popoverContainer,
}: {
  property: DocumentProperty;
  documentId: string;
  databaseDocumentId?: string;
  databaseId: string;
  icon: Icon;
  triggerClassName?: string;
  iconClassName?: string;
  labelClassName?: string;
  triggerTrailing?: ReactNode;
  sourceField?: ContentDatabaseSource["fields"][number] | null;
  sourceAttached?: boolean;
  sources?: ContentDatabaseSource[];
  sorts?: DatabaseSort[];
  filters?: DatabaseFilter[];
  onSortsChange?: DatabaseSortsChange;
  onFiltersChange?: DatabaseFiltersChange;
  onMoveLeft?: () => void | Promise<void>;
  onMoveRight?: () => void | Promise<void>;
  onHide?: () => void | Promise<void>;
  hideDisabled?: boolean;
  onFillWithAi?: (() => void) | undefined;
  popoverContainer?: HTMLElement | null | undefined;
}) {
  const t = useT();
  const visibilityScopeId = useId();
  const hasColumnMenu = !!(
    sorts &&
    filters &&
    onSortsChange &&
    onFiltersChange
  );
  const [shownSorts, showSorts] = useShownChoice(sorts ?? []);
  const [shownFilters, showFilters] = useShownChoice(filters ?? []);
  const chooseSorts = (change: (current: DatabaseSort[]) => DatabaseSort[]) => {
    onSortsChange?.(change);
    showSorts(change(shownSorts));
  };
  const chooseFilters = (
    change: (current: DatabaseFilter[]) => DatabaseFilter[],
  ) => {
    onFiltersChange?.(change);
    showFilters(change(shownFilters));
  };
  const columnKey = property.definition.id;
  const columnSort = shownSorts.find((sort) => sort.key === columnKey) ?? null;
  const columnFilterCount = shownFilters.filter(
    (filter) => filter.key === columnKey,
  ).length;
  const quickFilters = databaseQuickFilterOptionsForColumn(
    property.definition.type,
  );
  const configure = useConfigureDocumentProperty(
    documentId,
    databaseId,
    databaseDocumentId,
  );
  const duplicate = useDuplicateDocumentProperty(documentId, databaseId);
  const remove = useDeleteDocumentProperty(documentId, databaseId);
  const { data: propertiesData } = useDocumentProperties(
    documentId,
    databaseId,
  );
  const addableTypes = useCollectionAddablePropertyTypes(
    databaseDocumentId,
    databaseId,
    propertiesData?.addablePropertyTypes,
  );
  const bindSourceField = useContentActionMutation<
    ContentDatabaseResponsePayload,
    BindContentDatabaseSourceFieldRequest
  >("bind-content-database-source-field", {
    invalidates: [
      ["action", "get-content-database"],
      ["action", "list-document-properties", { documentId, databaseId }],
      ["action", "get-content-database-source"],
      contentDatabaseConstrainedQueryFilter(databaseDocumentId),
    ],
  });
  const allSourceFieldEntries = (sources ?? []).flatMap((src) =>
    src.fields.map((field) => ({ source: src, field })),
  );
  const boundSourceFields = allSourceFieldEntries.filter(
    (entry) => entry.field.propertyId === property.definition.id,
  );
  const boundSourceIds = new Set(boundSourceFields.map((b) => b.source.id));
  const columnType = property.definition.type;
  const bindableSourceFields = allSourceFieldEntries.filter((entry) => {
    if (
      entry.field.propertyId ||
      entry.field.mappingType === "title" ||
      entry.field.mappingType === "system" ||
      entry.field.writeOwner === "derived" ||
      boundSourceIds.has(entry.source.id)
    ) {
      return false;
    }
    const fieldIsMultiValue = [
      "list",
      "array",
      "tags",
      "multi_select",
    ].includes(entry.field.sourceFieldType.trim().toLowerCase());
    return columnType === "text"
      ? !fieldIsMultiValue
      : columnType ===
          propertyTypeForSourceFieldType(entry.field.sourceFieldType);
  });
  const showBindingEditor =
    !isComputedPropertyType(columnType) &&
    columnType !== "blocks" &&
    (boundSourceFields.length > 0 || bindableSourceFields.length > 0);
  const blocksFieldCount = (propertiesData?.properties ?? []).filter(
    (item) => item.definition.type === "blocks",
  ).length;
  const isOnlyBlocksField = isOnlyBlocksFieldDeletion({
    type: property.definition.type,
    blocksFieldCount,
  });
  const [open, setOpen] = useState(false);
  const [iconPickerOpen, setIconPickerOpen] = useState(false);
  const propertyMenuTriggerRef = useRef<HTMLButtonElement>(null);
  const [view, setView] = useState<"quick" | "edit">(
    hasColumnMenu ? "quick" : "edit",
  );
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [name, setName] = useState(property.definition.name);
  const [description, setDescription] = useState(
    property.definition.description,
  );
  const [newOption, setNewOption] = useState("");
  const [optionsDraft, setOptionsDraft] = useState<DocumentPropertyOption[]>(
    property.definition.options.options ?? [],
  );
  const persistMetadataSnapshotRef = useRef<
    (
      metadata: PropertyMetadataSnapshot,
      base: PropertyMetadataSnapshot,
    ) => Promise<unknown>
  >(async () => undefined);
  const metadataUpdateQueueRef = useRef(
    createPropertyMetadataUpdateQueue(
      {
        name: property.definition.name,
        type: property.definition.type,
        description: property.definition.description,
        visibility: property.definition.visibility,
        options: property.definition.options,
        icon: property.definition.icon ?? null,
      },
      (metadata, base) => persistMetadataSnapshotRef.current(metadata, base),
    ),
  );
  const propertyNameInputRef = useRef<HTMLInputElement>(null);
  const menuContentRef = useRef<HTMLDivElement>(null);
  const typeIsLocked = isComputedPropertyType(property.definition.type);
  const typeNeedsOptions =
    property.definition.type === "select" ||
    property.definition.type === "status" ||
    property.definition.type === "multi_select";

  function resetDraft() {
    setName(property.definition.name);
    setDescription(property.definition.description);
    setNewOption("");
    setOptionsDraft(property.definition.options.options ?? []);
    metadataUpdateQueueRef.current.replace({
      name: property.definition.name,
      type: property.definition.type,
      description: property.definition.description,
      visibility: property.definition.visibility,
      options: property.definition.options,
      icon: property.definition.icon ?? null,
    });
  }

  useEffect(() => {
    if (!open) return;

    const frame = requestAnimationFrame(() => {
      if (view === "edit") {
        propertyNameInputRef.current?.focus();
        propertyNameInputRef.current?.select();
      } else {
        menuContentRef.current
          ?.querySelector<HTMLElement>('[role="menuitem"]')
          ?.focus();
      }
    });

    return () => cancelAnimationFrame(frame);
  }, [open, view]);

  async function configureProperty(next: {
    name?: string;
    type?: DocumentPropertyType;
    visibility?: DocumentPropertyVisibility;
    options?: DocumentProperty["definition"]["options"];
    description?: string;
    icon?: DocumentProperty["definition"]["icon"];
  }) {
    await metadataUpdateQueueRef.current.enqueue((current) => ({
      name: next.name?.trim() || current.name,
      type: next.type ?? current.type,
      description: next.description ?? current.description,
      visibility: next.visibility ?? current.visibility,
      options: next.options ?? current.options,
      icon: next.icon === undefined ? current.icon : next.icon,
    }));
  }

  async function updateOptions(
    update: (options: DocumentPropertyOption[]) => DocumentPropertyOption[],
  ) {
    setOptionsDraft((current) => update(current));
    await metadataUpdateQueueRef.current.enqueue((current) => ({
      ...current,
      options: {
        options: update(current.options.options ?? []),
      },
    }));
  }

  persistMetadataSnapshotRef.current = (metadata, base) =>
    configure.mutateAsync({
      id: property.definition.id,
      documentId,
      ...metadata,
      ...propertyReadPrecondition(base),
    });

  const optionDragSensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  function handleOptionDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    void updateOptions((options) => {
      const fromIndex = options.findIndex((option) => option.id === active.id);
      const toIndex = options.findIndex((option) => option.id === over.id);
      if (fromIndex < 0 || toIndex < 0) return options;
      return arrayMove(options, fromIndex, toIndex);
    });
  }

  async function renameProperty() {
    const nextName = name.trim();
    if (!nextName || nextName === property.definition.name) return;
    await configureProperty({ name: nextName });
  }

  async function updateDescription() {
    const nextDescription = (description ?? "").trim();
    if (nextDescription === property.definition.description) return;
    await configureProperty({ description: nextDescription });
  }

  function updateType(nextType: DocumentPropertyType) {
    if (nextType === property.definition.type) return;
    const label = t("editor.properties.typeChangeUnavailable");
    reportWriteFailure(new Error(label), { label });
  }

  async function updateVisibility(nextVisibility: DocumentPropertyVisibility) {
    if (nextVisibility === property.definition.visibility) return;
    await configureProperty({ visibility: nextVisibility });
    setOpen(false);
  }

  async function duplicateProperty() {
    await duplicate.mutateAsync({
      documentId,
      propertyId: property.definition.id,
    });
    setOpen(false);
  }

  async function deleteProperty() {
    // The hook's own `onError` rolls back, so the shared toast needs this.
    try {
      await remove.mutateAsync({
        documentId,
        propertyId: property.definition.id,
      });
    } catch (error) {
      reportWriteFailure(error);
      return;
    }
    setOpen(false);
  }

  async function addOption() {
    const optionName = newOption.trim();
    if (!optionName) return;
    await updateOptions((existing) => [
      ...existing,
      makeOption(
        optionName,
        existing.length,
        existing.map((item) => item.id),
      ),
    ]);
    setNewOption("");
  }

  async function removeOption(id: string) {
    const removed = optionsDraft.find((option) => option.id === id);
    if (!removed) return;
    const index = optionsDraft.indexOf(removed);
    const restore = (options: DocumentPropertyOption[]) =>
      restorePropertyOption(options, removed, index);
    try {
      await updateOptions((options) => removePropertyOption(options, id));
    } catch (error) {
      setOptionsDraft(restore);
      metadataUpdateQueueRef.current.amend((current) => ({
        ...current,
        options: {
          ...current.options,
          options: restore(current.options.options ?? []),
        },
      }));
      if (isStalePropertyRead(error)) return;
      reportWriteFailure(error, {
        label: optionRemovalErrorMessage(error, {
          inUse: t("editor.properties.optionInUse", { name: removed.name }),
          keptByRule: t("editor.properties.optionKeptByRule", {
            name: removed.name,
          }),
        }),
      });
    }
  }

  async function renameOption(id: string, optionName: string) {
    await updateOptions((options) =>
      renamePropertyOption(options, id, optionName),
    );
  }

  async function recolorOption(id: string, color: DocumentPropertyOptionColor) {
    await updateOptions((options) =>
      updatePropertyOptionColor(options, id, color),
    );
  }

  async function describeOption(id: string, description: string) {
    await updateOptions((options) =>
      updatePropertyOptionDescription(options, id, description),
    );
  }

  return (
    <>
      <DropdownMenu
        open={open}
        modal={false}
        onOpenChange={(nextOpen) => {
          if (nextOpen) {
            resetDraft();
            setView(hasColumnMenu ? "quick" : "edit");
          }
          setOpen(nextOpen);
        }}
      >
        <DropdownMenuTrigger asChild>
          <button
            ref={propertyMenuTriggerRef}
            type="button"
            aria-label={t("editor.properties.propertyMenuFor", {
              name: property.definition.name,
            })}
            title={property.definition.description || undefined}
            className={cn(
              "flex min-w-0 items-center gap-2 rounded px-1 py-0.5 text-left text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              triggerClassName,
            )}
          >
            <PropertyDefinitionIcon
              property={property}
              className={cn("size-4 shrink-0", iconClassName)}
            />
            <span
              className={cn("truncate", labelClassName)}
              data-property-label=""
            >
              {property.definition.name}
            </span>
            {triggerTrailing}
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          ref={menuContentRef}
          align="start"
          collisionPadding={12}
          container={popoverContainer}
          className="relative z-[300] w-72 max-h-[var(--radix-dropdown-menu-content-available-height)] overflow-y-auto"
        >
          {view === "quick" && hasColumnMenu ? (
            <>
              <DropdownMenuLabel className="truncate text-muted-foreground">
                {property.definition.name}
              </DropdownMenuLabel>
              <DropdownMenuItem
                onPointerDown={(event) => event.preventDefault()}
                onSelect={(event) => {
                  event.preventDefault();
                  setView("edit");
                }}
              >
                {t("editor.properties.editField")}
              </DropdownMenuItem>
              {onFillWithAi ? (
                <DropdownMenuItem
                  data-column-fill-menu-item
                  onSelect={() => {
                    requestAnimationFrame(() => onFillWithAi());
                  }}
                >
                  <IconSparkles className="size-4" aria-hidden="true" />
                  {t("database.fillWithAi")}
                </DropdownMenuItem>
              ) : null}
              <DropdownMenuSeparator />
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  {t("database.filter")}
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent
                  className="z-[310] w-56"
                  container={popoverContainer}
                >
                  {quickFilters.map((quickFilter) => (
                    <DropdownMenuItem
                      key={quickFilter.operator}
                      onSelect={(event) => {
                        event.preventDefault();
                        chooseFilters((current) =>
                          upsertDatabaseQuickFilter(
                            current,
                            columnKey,
                            property.definition.name,
                            quickFilter.operator,
                          ),
                        );
                      }}
                    >
                      {quickFilter.label}
                    </DropdownMenuItem>
                  ))}
                  {columnFilterCount > 0 ? (
                    <DropdownMenuItem
                      onSelect={(event) => {
                        event.preventDefault();
                        chooseFilters((current) =>
                          clearDatabaseFiltersForColumn(current, columnKey),
                        );
                      }}
                    >
                      {t("editor.properties.clearFilters", {
                        count: columnFilterCount,
                      })}
                    </DropdownMenuItem>
                  ) : null}
                </DropdownMenuSubContent>
              </DropdownMenuSub>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  {t("database.sort")}
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent
                  className="z-[310] w-56"
                  container={popoverContainer}
                >
                  <DropdownMenuItem
                    onSelect={(event) => {
                      event.preventDefault();
                      chooseSorts((current) =>
                        upsertDatabaseSort(
                          current,
                          columnKey,
                          property.definition.name,
                          "asc",
                        ),
                      );
                    }}
                  >
                    <span className="min-w-0 flex-1">
                      {databaseSortDirectionLabel(
                        "asc",
                        columnKey,
                        property.definition.type,
                      )}
                    </span>
                    {columnSort?.direction === "asc" ? (
                      <IconCheck className="size-4 text-muted-foreground" />
                    ) : null}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onSelect={(event) => {
                      event.preventDefault();
                      chooseSorts((current) =>
                        upsertDatabaseSort(
                          current,
                          columnKey,
                          property.definition.name,
                          "desc",
                        ),
                      );
                    }}
                  >
                    <span className="min-w-0 flex-1">
                      {databaseSortDirectionLabel(
                        "desc",
                        columnKey,
                        property.definition.type,
                      )}
                    </span>
                    {columnSort?.direction === "desc" ? (
                      <IconCheck className="size-4 text-muted-foreground" />
                    ) : null}
                  </DropdownMenuItem>
                  {columnSort ? (
                    <DropdownMenuItem
                      onSelect={(event) => {
                        event.preventDefault();
                        chooseSorts((current) =>
                          clearDatabaseSort(current, columnKey),
                        );
                      }}
                    >
                      {t("database.clearSort")}
                    </DropdownMenuItem>
                  ) : null}
                </DropdownMenuSubContent>
              </DropdownMenuSub>
              <ColumnPresentationMenuItems columnId={columnKey} />
              <DropdownMenuSeparator />
              <DropdownMenuItem
                disabled={!onMoveLeft}
                onSelect={() => void onMoveLeft?.()}
              >
                {t("editor.properties.moveColumnLeft")}
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={!onMoveRight}
                onSelect={() => void onMoveRight?.()}
              >
                {t("editor.properties.moveColumnRight")}
              </DropdownMenuItem>
              {onHide ? (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    disabled={hideDisabled}
                    onSelect={(event) => {
                      event.preventDefault();
                      void onHide();
                    }}
                  >
                    {t("database.hideInView")}
                  </DropdownMenuItem>
                </>
              ) : null}
            </>
          ) : (
            <>
              {hasColumnMenu ? (
                <DropdownMenuItem
                  onSelect={(event) => {
                    event.preventDefault();
                    setView("quick");
                  }}
                  className="text-muted-foreground focus:text-foreground"
                >
                  {t("editor.properties.backToColumnMenu")}
                </DropdownMenuItem>
              ) : null}
              <div
                className="flex items-center gap-2 p-1"
                onKeyDown={(event) => event.stopPropagation()}
              >
                <button
                  type="button"
                  aria-label={t("editor.emojiChangeIcon")}
                  className="flex size-9 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-accent/50"
                  onClick={() => {
                    setOpen(false);
                    setIconPickerOpen(true);
                  }}
                >
                  <PropertyDefinitionIcon
                    property={property}
                    className="size-4"
                  />
                </button>
                <Input
                  size="sm"
                  ref={propertyNameInputRef}
                  value={name}
                  aria-label={t("editor.properties.propertyName")}
                  onChange={(event) => setName(event.target.value)}
                  onBlur={() => void renameProperty()}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      event.currentTarget.blur();
                    }
                  }}
                />
              </div>

              <div
                className="px-2 pb-2 pt-1"
                onKeyDown={(event) => event.stopPropagation()}
              >
                <Textarea
                  rows={1}
                  value={description}
                  aria-label={t("editor.properties.description")}
                  placeholder={t("editor.properties.addPropertyDescription")}
                  onChange={(event) => setDescription(event.target.value)}
                  onBlur={() => void updateDescription()}
                  className="block min-h-0 w-full resize-none rounded border border-transparent bg-muted/30 px-2 py-1.5 text-xs leading-5 text-muted-foreground outline-none placeholder:text-muted-foreground/60 focus:resize-y focus:border-input focus:bg-background focus:ring-1 focus:ring-ring"
                />
              </div>

              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  <Icon className="mr-2 size-4 text-muted-foreground" />
                  <span className="flex-1">{t("editor.properties.type")}</span>
                  <span className="mr-2 text-muted-foreground">
                    {t(`editor.propertyTypes.${property.definition.type}`)}
                  </span>
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent
                  className="z-[310] max-h-80 w-56 overflow-auto"
                  container={popoverContainer}
                >
                  {CREATABLE_DOCUMENT_PROPERTY_TYPES.filter(
                    // Converting into a relation needs a target database;
                    // relations are added from "Add property" instead.
                    (propertyType) =>
                      propertyType === property.definition.type ||
                      (propertyType !== "relation" &&
                        addableTypes.includes(propertyType)),
                  ).map((propertyType) => {
                    const selected = property.definition.type === propertyType;
                    const disabled = typeIsLocked && !selected;
                    return (
                      <DropdownMenuItem
                        key={propertyType}
                        disabled={disabled}
                        onSelect={(event) => {
                          event.preventDefault();
                          updateType(propertyType);
                        }}
                      >
                        <span className="flex-1">
                          {t(`editor.propertyTypes.${propertyType}`)}
                        </span>
                        {selected ? (
                          <IconCheck className="size-4 text-muted-foreground" />
                        ) : null}
                      </DropdownMenuItem>
                    );
                  })}
                </DropdownMenuSubContent>
              </DropdownMenuSub>

              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  <span className="flex-1">
                    {t("editor.properties.visibility")}
                  </span>
                  <span className="mr-2 text-muted-foreground">
                    {t(
                      `editor.propertyVisibility.${property.definition.visibility}`,
                    )}
                  </span>
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent
                  className="z-[310] w-56"
                  container={popoverContainer}
                >
                  <DropdownMenuLabel
                    id={visibilityScopeId}
                    className="font-normal"
                  >
                    {t("editor.properties.visibilityScope")}
                  </DropdownMenuLabel>
                  <DropdownMenuGroup aria-labelledby={visibilityScopeId}>
                    {DOCUMENT_PROPERTY_VISIBILITIES.map((visibility) => (
                      <DropdownMenuItem
                        key={visibility}
                        onSelect={(event) => {
                          event.preventDefault();
                          void updateVisibility(visibility);
                        }}
                      >
                        <span className="flex-1">
                          {t(`editor.propertyVisibility.${visibility}`)}
                        </span>
                        {property.definition.visibility === visibility ? (
                          <IconCheck className="size-4 text-muted-foreground" />
                        ) : null}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuGroup>
                </DropdownMenuSubContent>
              </DropdownMenuSub>

              {typeNeedsOptions ? (
                <div className="grid gap-2 px-1 py-2">
                  <div className="px-1 text-xs font-medium text-muted-foreground">
                    {t("editor.properties.options")}
                  </div>
                  <div className="grid gap-1">
                    <DndContext
                      sensors={optionDragSensors}
                      collisionDetection={closestCenter}
                      onDragEnd={handleOptionDragEnd}
                    >
                      <SortableContext
                        items={optionsDraft.map((option) => option.id)}
                        strategy={verticalListSortingStrategy}
                      >
                        {optionsDraft.map((option) => (
                          <PropertyOptionSettingsRow
                            key={option.id}
                            option={option}
                            disabled={configure.isPending}
                            popoverContainer={popoverContainer}
                            onRename={(name) =>
                              void renameOption(option.id, name)
                            }
                            onDescriptionChange={(description) =>
                              void describeOption(option.id, description)
                            }
                            onColorChange={(color) =>
                              void recolorOption(option.id, color)
                            }
                            onRemove={() => void removeOption(option.id)}
                          />
                        ))}
                      </SortableContext>
                    </DndContext>
                  </div>
                  <form
                    className="flex gap-2"
                    onSubmit={(event) => {
                      event.preventDefault();
                      void addOption();
                    }}
                  >
                    <Input
                      size="sm"
                      value={newOption}
                      placeholder={t("editor.properties.addOption")}
                      onChange={(event) => setNewOption(event.target.value)}
                      onKeyDown={(event) => event.stopPropagation()}
                    />
                    <Button
                      type="submit"
                      size="sm"
                      variant="secondary"
                      disabled={!newOption.trim() || configure.isPending}
                    >
                      {t("editor.properties.add")}
                    </Button>
                  </form>
                </div>
              ) : null}

              {showBindingEditor ? (
                <>
                  <DropdownMenuSeparator />
                  <div className="grid gap-1.5 px-2 py-1.5 text-xs">
                    <div className="font-medium text-foreground">
                      {t("database.sourcesFeedingThisColumn")}
                    </div>
                    {boundSourceFields.length > 0 ? (
                      <div className="grid gap-1">
                        {boundSourceFields.map(({ source: src, field }) => (
                          <div
                            key={field.id}
                            className="flex min-w-0 items-center gap-1.5"
                          >
                            <IconLink className="size-3.5 shrink-0 text-muted-foreground" />
                            <span className="min-w-0 flex-1 truncate text-muted-foreground">
                              <span className="text-foreground">
                                {src.sourceName}
                              </span>{" "}
                              · {field.sourceFieldLabel}
                            </span>
                            <button
                              type="button"
                              aria-label={`Unbind ${field.sourceFieldLabel} from ${src.sourceName}`}
                              disabled={bindSourceField.isPending}
                              className="shrink-0 rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50"
                              onClick={() =>
                                void bindSourceField.mutateAsync({
                                  documentId,
                                  sourceFieldId: field.id,
                                  propertyId: null,
                                })
                              }
                            >
                              <IconX className="size-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-muted-foreground">
                        {t("database.noSourceFieldsBoundYet")}
                      </div>
                    )}
                    {bindableSourceFields.length > 0 ? (
                      <DropdownMenuSub>
                        <DropdownMenuSubTrigger>
                          {t("database.bindAFieldFromASource")}
                        </DropdownMenuSubTrigger>
                        <DropdownMenuSubContent
                          className="z-[310] max-h-80 w-64 overflow-auto"
                          container={popoverContainer}
                        >
                          {bindableSourceFields.map(
                            ({ source: src, field }) => (
                              <DropdownMenuItem
                                key={field.id}
                                disabled={bindSourceField.isPending}
                                onSelect={(event) => {
                                  event.preventDefault();
                                  void bindSourceField.mutateAsync({
                                    documentId,
                                    sourceFieldId: field.id,
                                    propertyId: property.definition.id,
                                  });
                                }}
                              >
                                <span className="min-w-0 flex-1 truncate">
                                  {field.sourceFieldLabel}
                                </span>
                                <span className="ml-2 shrink-0 truncate text-[11px] text-muted-foreground">
                                  {src.sourceName}
                                </span>
                              </DropdownMenuItem>
                            ),
                          )}
                        </DropdownMenuSubContent>
                      </DropdownMenuSub>
                    ) : null}
                  </div>
                </>
              ) : sourceAttached ? (
                <>
                  <DropdownMenuSeparator />
                  <div className="grid gap-1 px-2 py-1.5 text-xs">
                    <div className="font-medium text-foreground">
                      {t("editor.properties.source")}
                    </div>
                    {sourceField ? (
                      <>
                        <div className="min-w-0 break-words text-muted-foreground">
                          {sourceField.sourceFieldLabel} (
                          {sourceField.sourceFieldKey})
                        </div>
                        <div className="text-muted-foreground">
                          {sourceField.readOnly
                            ? t("editor.properties.readOnly")
                            : sourceField.writeOwner === "source"
                              ? t("editor.properties.sourceOwned")
                              : t("editor.properties.localEditsAllowed")}
                        </div>
                      </>
                    ) : (
                      <div className="text-muted-foreground">
                        {t("editor.properties.notMappedToBuilder")}
                      </div>
                    )}
                  </div>
                </>
              ) : null}

              <DropdownMenuSeparator />
              <DropdownMenuItem
                disabled={duplicate.isPending}
                onSelect={(event) => {
                  event.preventDefault();
                  void duplicateProperty();
                }}
              >
                {t("editor.properties.duplicateProperty")}
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={remove.isPending}
                className="text-destructive focus:bg-destructive/10 focus:text-destructive"
                onSelect={(event) => {
                  event.preventDefault();
                  setOpen(false);
                  setConfirmDeleteOpen(true);
                }}
              >
                {t("editor.properties.deleteProperty")}
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <EmojiPicker
        icon={property.definition.icon ?? null}
        assetScopeDocumentId={databaseDocumentId}
        open={iconPickerOpen}
        onOpenChange={setIconPickerOpen}
        anchored
        anchorElement={propertyMenuTriggerRef.current}
        container={popoverContainer}
        contentClassName="z-[310]"
        onSelect={(icon) => configureProperty({ icon })}
      />

      <AlertDialog open={confirmDeleteOpen} onOpenChange={setConfirmDeleteOpen}>
        <AlertDialogContent className="max-w-sm gap-0 rounded-lg p-5">
          <AlertDialogHeader className="space-y-0 gap-1.5 text-start">
            <AlertDialogTitle className="text-base leading-tight tracking-tight">
              {t("editor.properties.deletePropertyQuestion")}
            </AlertDialogTitle>
            <AlertDialogDescription className="leading-normal [text-wrap:pretty]">
              {t("editor.properties.deletePropertyDescriptionPrefix")}
              <span className="font-medium text-foreground">
                {property.definition.name}
              </span>
              {t("editor.properties.deletePropertyDescriptionSuffix")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {isOnlyBlocksField ? (
            <div className="rounded-md border border-yellow-500/40 bg-yellow-500/10 px-3 py-2 text-sm text-yellow-800 dark:text-yellow-200">
              {t("editor.properties.onlyBlocksPropertyWarning")}
            </div>
          ) : null}
          <AlertDialogFooter className="mt-4 flex-row items-center justify-end gap-2 sm:space-x-0">
            <AlertDialogCancel
              size="sm"
              className="mt-0 focus-visible:ring-1 focus-visible:ring-muted-foreground/40 focus-visible:ring-offset-1"
            >
              {t("editor.properties.cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              size="sm"
              className="focus-visible:ring-1 focus-visible:ring-muted-foreground/40 focus-visible:ring-offset-1"
              onClick={() => void deleteProperty()}
            >
              {t("editor.properties.deleteProperty")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function PropertyOptionSettingsRow({
  option,
  disabled,
  onRename,
  onDescriptionChange,
  onColorChange,
  onRemove,
  popoverContainer,
}: {
  option: DocumentPropertyOption;
  disabled: boolean;
  onRename: (name: string) => void;
  onDescriptionChange: (description: string) => void;
  onColorChange: (color: DocumentPropertyOptionColor) => void;
  onRemove: () => void;
  popoverContainer?: HTMLElement | null;
}) {
  const t = useT();
  const [draftName, setDraftName] = useState(option.name);
  const [draftDescription, setDraftDescription] = useState(
    option.description ?? "",
  );
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: option.id, disabled });

  useEffect(() => {
    setDraftName(option.name);
    setDraftDescription(option.description ?? "");
  }, [option.description, option.name]);

  function submitRename() {
    const nextName = draftName.trim();
    if (!nextName) {
      setDraftName(option.name);
      return;
    }
    if (nextName !== option.name) {
      onRename(nextName);
    }
  }

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        "grid gap-1 rounded px-2 py-1 hover:bg-muted/50",
        isDragging && "relative z-10 bg-muted/50",
      )}
    >
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={disabled}
          aria-label={t("editor.properties.reorderOption", {
            name: option.name,
          })}
          className="size-5 shrink-0 cursor-grab touch-none rounded text-muted-foreground/60 hover:text-muted-foreground active:cursor-grabbing disabled:opacity-50"
          {...attributes}
          {...listeners}
        >
          <IconGripVertical className="size-3.5" />
        </button>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger
            disabled={disabled}
            aria-label={t("editor.properties.color")}
            className="size-5 shrink-0 justify-center rounded-full p-0 [&_svg]:hidden"
          >
            <span
              aria-hidden
              className={cn("block size-3 rounded-full", optionClass(option))}
            />
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent
            className="z-[310] w-44"
            container={popoverContainer}
          >
            {OPTION_COLORS.map((color) => (
              <DropdownMenuItem
                key={color}
                onSelect={(event) => {
                  event.preventDefault();
                  onColorChange(color);
                }}
              >
                <span
                  className={cn(
                    "inline-flex items-center rounded px-1.5 py-0.5 text-xs font-medium capitalize",
                    OPTION_COLOR_CLASSES[color],
                  )}
                >
                  {t(`editor.propertyOptionColors.${color}`)}
                </span>
                {option.color === color ? (
                  <IconCheck className="ml-auto size-4 shrink-0 text-muted-foreground" />
                ) : null}
              </DropdownMenuItem>
            ))}
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        <Input
          value={draftName}
          disabled={disabled}
          aria-label={t("editor.properties.renameOption", {
            name: option.name,
          })}
          onChange={(event) => setDraftName(event.target.value)}
          onBlur={submitRename}
          onKeyDown={(event) => {
            event.stopPropagation();
            if (event.key === "Enter") {
              event.preventDefault();
              submitRename();
              event.currentTarget.blur();
            }
            if (event.key === "Escape") {
              setDraftName(option.name);
              event.currentTarget.blur();
            }
          }}
          className="h-7 min-w-0 flex-1 border-0 bg-transparent px-1 text-sm shadow-none focus-visible:bg-background focus-visible:ring-1"
        />
        <button
          type="button"
          aria-label={t("editor.properties.removeOption", {
            name: option.name,
          })}
          disabled={disabled}
          className="h-7 shrink-0 rounded px-1.5 text-muted-foreground hover:text-destructive disabled:opacity-50"
          onClick={onRemove}
        >
          <IconX className="size-3.5" />
        </button>
      </div>
      <Textarea
        rows={1}
        value={draftDescription}
        disabled={disabled}
        aria-label={`${t("editor.properties.description")}: ${option.name}`}
        placeholder={t("editor.properties.addOptionDescription")}
        onChange={(event) => setDraftDescription(event.target.value)}
        onBlur={() => {
          const nextDescription = draftDescription.trim();
          if (nextDescription !== (option.description ?? "")) {
            onDescriptionChange(nextDescription);
          }
        }}
        className="block min-h-0 w-full resize-none rounded border-0 bg-transparent px-1 text-xs leading-5 text-muted-foreground shadow-none placeholder:text-muted-foreground/60 focus:resize-y focus:bg-background focus:ring-1 focus:ring-ring"
      />
    </div>
  );
}

const PROPERTY_VALUE_LINKS_ROW_CLASS =
  "group flex min-h-6 w-full min-w-0 cursor-pointer items-center gap-1 rounded px-1 hover:bg-accent";
const PROPERTY_VALUE_LINKS_EDIT_CLASS =
  "shrink-0 rounded p-0.5 text-muted-foreground opacity-0 hover:text-foreground focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring group-focus-within:opacity-100 group-hover:opacity-100 aria-expanded:opacity-100";
const PROPERTY_VALUE_TRIGGER_CLASS =
  "flex min-h-6 w-full min-w-0 items-center rounded px-1 text-left hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export function PropertyValuePopover({
  property,
  documentId,
  databaseDocumentId = documentId,
  children,
  portalled = true,
  container,
}: {
  property: DocumentProperty;
  documentId: string;
  databaseDocumentId?: string;
  children: React.ReactNode;
  portalled?: boolean;
  container?: HTMLElement | null | undefined;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const fillStatusId = useId();
  const fillCell = useColumnFillCell(property.definition.id, documentId);
  const fillStatus = fillCell
    ? columnFillCellLabel(t, fillCell.cell.status)
    : null;

  const editLabel = t("editor.properties.editProperty", {
    name: property.definition.name,
  });
  const describedBy = fillStatus ? fillStatusId : undefined;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      {propertyValueHasLinks(property) ? (
        // Relation pages and web addresses render links, so the editor gets
        // its own trigger button beside them rather than wrapping them in
        // button semantics.
        <PopoverAnchor asChild>
          <div
            className={PROPERTY_VALUE_LINKS_ROW_CLASS}
            onClick={(event) => {
              // Mouse convenience only: keyboard and assistive tech use the
              // trigger button, and the links keep their own behaviour.
              if ((event.target as HTMLElement).closest("a, button")) return;
              setOpen(true);
            }}
          >
            <div className="min-w-0 flex-1">{children}</div>
            <PopoverTrigger asChild>
              <button
                type="button"
                aria-label={editLabel}
                aria-describedby={describedBy}
                className={PROPERTY_VALUE_LINKS_EDIT_CLASS}
              >
                <IconEdit className="size-3.5" />
              </button>
            </PopoverTrigger>
          </div>
        </PopoverAnchor>
      ) : (
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label={editLabel}
            aria-describedby={describedBy}
            className={PROPERTY_VALUE_TRIGGER_CLASS}
          >
            {children}
          </button>
        </PopoverTrigger>
      )}
      {fillStatus ? (
        <span id={fillStatusId} className="sr-only">
          {fillStatus}
        </span>
      ) : null}
      <PopoverContent
        align="start"
        portalled={portalled}
        container={container}
        className="max-h-(--radix-popover-content-available-height) w-80 overflow-y-auto p-2"
      >
        <PropertyValueEditor
          property={property}
          documentId={documentId}
          databaseDocumentId={databaseDocumentId}
          onDone={() => setOpen(false)}
        />
        <ColumnFillCellActions
          propertyId={property.definition.id}
          documentId={documentId}
          onDone={() => setOpen(false)}
        />
      </PopoverContent>
    </Popover>
  );
}

export function PropertyValueTrigger({
  property,
  documentId,
  t,
  children,
}: {
  property: DocumentProperty;
  documentId: string;
  t: ReturnType<typeof useT>;
  children: React.ReactNode;
}) {
  const fillStatusId = useId();
  const fillCell = useColumnFillCell(property.definition.id, documentId);
  const fillStatus = fillCell
    ? columnFillCellLabel(t, fillCell.cell.status)
    : null;
  const button = {
    type: "button",
    "aria-label": t("editor.properties.editProperty", {
      name: property.definition.name,
    }),
    "aria-describedby": fillStatus ? fillStatusId : undefined,
    "aria-haspopup": "dialog",
    "aria-expanded": false,
    "data-state": "closed",
    "data-database-light-control": "",
  } as const;

  return (
    <>
      {propertyValueHasLinks(property) ? (
        <div
          className={PROPERTY_VALUE_LINKS_ROW_CLASS}
          onClick={(event) => {
            if ((event.target as HTMLElement).closest("a, button")) return;
            event.currentTarget
              .querySelector<HTMLElement>(":scope > button")
              ?.click();
          }}
        >
          <div className="min-w-0 flex-1">{children}</div>
          <button {...button} className={PROPERTY_VALUE_LINKS_EDIT_CLASS}>
            <IconEdit className="size-3.5" />
          </button>
        </div>
      ) : (
        <button {...button} className={PROPERTY_VALUE_TRIGGER_CLASS}>
          {children}
        </button>
      )}
      {fillStatus ? (
        <span id={fillStatusId} className="sr-only">
          {fillStatus}
        </span>
      ) : null}
    </>
  );
}

function PropertyValueEditor({
  property,
  documentId,
  databaseDocumentId,
  onDone,
}: {
  property: DocumentProperty;
  documentId: string;
  databaseDocumentId: string;
  onDone: () => void;
}) {
  const type = property.definition.type;
  if (type === "select" || type === "status" || type === "multi_select") {
    return (
      <OptionValueEditor
        property={property}
        documentId={documentId}
        databaseDocumentId={databaseDocumentId}
        onDone={onDone}
      />
    );
  }

  if (type === "checkbox") {
    return (
      <CheckboxValueEditor
        property={property}
        documentId={documentId}
        databaseDocumentId={databaseDocumentId}
        onDone={onDone}
      />
    );
  }

  if (type === "date") {
    return (
      <DateValueEditor
        property={property}
        documentId={documentId}
        databaseDocumentId={databaseDocumentId}
        onDone={onDone}
      />
    );
  }

  if (type === "person") {
    return (
      <PersonValueEditor
        property={property}
        documentId={documentId}
        databaseDocumentId={databaseDocumentId}
        onDone={onDone}
      />
    );
  }

  if (type === "relation") {
    return (
      <RelationValueEditor
        property={property}
        documentId={documentId}
        databaseDocumentId={databaseDocumentId}
        onDone={onDone}
      />
    );
  }

  if (type === "files_media") {
    return (
      <FilesMediaValueEditor
        property={property}
        documentId={documentId}
        databaseDocumentId={databaseDocumentId}
        onDone={onDone}
      />
    );
  }

  return (
    <ScalarValueEditor
      property={property}
      documentId={documentId}
      databaseDocumentId={databaseDocumentId}
      onDone={onDone}
    />
  );
}

function PersonValueEditor({
  property,
  documentId,
  databaseDocumentId,
  onDone,
}: {
  property: DocumentProperty;
  documentId: string;
  databaseDocumentId: string;
  onDone: () => void;
}) {
  const t = useT();
  const mutation = useSetDocumentProperty(
    documentId,
    property.definition.databaseId!,
    databaseDocumentId,
  );
  const { session } = useSession();
  const [people, setPeople] = useState(() => personItems(property.value));
  const [query, setQuery] = useState(
    () => readCellEditText(documentId, property.definition.id) ?? "",
  );
  useCellEditTextListener(documentId, property.definition.id, setQuery);
  const inputRef = useRef<HTMLInputElement>(null);
  const currentUserEmail = session?.email?.trim() ?? "";

  useEffect(() => {
    const frame = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, []);

  function addPerson(value: string) {
    const trimmed = value.trim();
    if (!trimmed) return;
    setPeople((current) => {
      if (
        current.some((person) => person.toLowerCase() === trimmed.toLowerCase())
      ) {
        return current;
      }
      return [...current, trimmed];
    });
    setQuery("");
  }

  function removePerson(value: string) {
    setPeople((current) =>
      current.filter((person) => person.toLowerCase() !== value.toLowerCase()),
    );
  }

  async function save(nextPeople = people) {
    await mutation.mutateAsync({
      documentId,
      propertyId: property.definition.id,
      value: nextPeople.length > 0 ? nextPeople : null,
    });
    onDone();
  }

  async function clear() {
    await mutation.mutateAsync({
      documentId,
      propertyId: property.definition.id,
      value: null,
    });
    onDone();
  }

  const filteredPeople = people.filter((person) =>
    personLabel(person).toLowerCase().includes(query.trim().toLowerCase()),
  );
  const canAddQuery = query.trim().length > 0;
  const canAddMe =
    !!currentUserEmail &&
    !people.some(
      (person) => person.toLowerCase() === currentUserEmail.toLowerCase(),
    );

  return (
    <form
      className="grid gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (query.trim()) {
          addPerson(query);
          return;
        }
        void save();
      }}
    >
      <div className="flex min-h-9 flex-wrap items-center gap-1 rounded-md border px-2 py-1.5">
        {people.map((person) => (
          <span
            key={person}
            className="inline-flex max-w-full items-center gap-1 rounded bg-muted px-1.5 py-0.5 text-xs font-medium"
          >
            <PersonPill value={person} />
            <button
              type="button"
              aria-label={t("editor.properties.removePerson", {
                name: personLabel(person),
              })}
              className="text-muted-foreground hover:text-foreground"
              onClick={() => removePerson(person)}
            >
              <IconX className="size-3" />
            </button>
          </span>
        ))}
        <input
          ref={inputRef}
          aria-label={t("editor.properties.addPropertyPerson", {
            name: property.definition.name,
          })}
          value={query}
          placeholder={
            people.length === 0
              ? t("editor.properties.searchOrAddPerson")
              : t("editor.properties.add")
          }
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              onDone();
            }
          }}
          className="min-w-24 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
        />
      </div>
      <div className="grid gap-1">
        {canAddMe ? (
          <button
            type="button"
            className="flex items-center justify-between rounded px-2 py-1.5 text-left text-sm hover:bg-accent"
            onClick={() => addPerson(currentUserEmail)}
          >
            <span className="inline-flex min-w-0 items-center gap-2">
              <PersonPill value={currentUserEmail} />
              <span className="truncate text-muted-foreground">
                {currentUserEmail}
              </span>
            </span>
            <span className="text-xs text-muted-foreground">
              {t("editor.properties.me")}
            </span>
          </button>
        ) : null}
        {filteredPeople.length > 0 && query.trim() ? (
          <div className="px-2 pt-1 text-xs text-muted-foreground">
            {t("editor.properties.selected")}
          </div>
        ) : null}
        {query.trim()
          ? filteredPeople.map((person) => (
              <button
                type="button"
                key={person}
                className="flex items-center rounded px-2 py-1.5 text-left text-sm hover:bg-accent"
                onClick={() => setQuery(person)}
              >
                <PersonPill value={person} />
              </button>
            ))
          : null}
        {canAddQuery ? (
          <button
            type="button"
            className="flex items-center gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-accent"
            onClick={() => addPerson(query)}
          >
            <IconPlus className="size-4 text-muted-foreground" />
            <span>
              {t("editor.properties.addQuoted", { value: query.trim() })}
            </span>
          </button>
        ) : null}
      </div>
      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => void clear()}
          disabled={mutation.isPending}
        >
          {t("editor.properties.clear")}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={onDone}>
          {t("editor.properties.cancel")}
        </Button>
        <Button
          type="button"
          size="sm"
          disabled={mutation.isPending}
          onClick={() => void save()}
        >
          {t("editor.properties.save")}
        </Button>
      </div>
    </form>
  );
}

function RelationValueEditor({
  property,
  documentId,
  databaseDocumentId,
  onDone,
}: {
  property: DocumentProperty;
  documentId: string;
  databaseDocumentId: string;
  onDone: () => void;
}) {
  const t = useT();
  const mutation = useSetDocumentProperty(
    documentId,
    property.definition.databaseId!,
    databaseDocumentId,
  );
  const targetDatabaseId = property.definition.options.relation?.databaseId;
  const parentRelation = isSubItemsParentProperty(property.definition);
  const dependencyRelation = dependencyRole(property.definition) !== null;
  const derivedOrder = dependencyRole(property.definition) === "blocking";
  // Every pick and removal saves at once. Saves run one at a time and always
  // send the latest list, so a slow or failed save can't undo a newer one.
  // `savedRef` is the last value the server accepted, for rolling back.
  const [selected, setSelected] = useState(() => relationItems(property.value));
  const selectedRef = useRef(selected);
  const savedRef = useRef(selected);
  const saveQueueRef = useRef<Promise<void>>(Promise.resolve());
  const changeSeqRef = useRef(0);
  const savingRef = useRef(false);
  const [query, setQuery] = useState(
    () => readCellEditText(documentId, property.definition.id) ?? "",
  );
  useCellEditTextListener(documentId, property.definition.id, setQuery);
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [known, setKnown] = useState(
    () =>
      new Map(
        (property.relationTargets ?? []).map((target) => [
          target.documentId,
          { title: target.title, icon: target.icon },
        ]),
      ),
  );
  const knownRef = useRef(known);
  knownRef.current = known;
  const inputRef = useRef<HTMLInputElement>(null);
  const search = useContentDatabaseRowSearch(
    targetDatabaseId,
    debouncedQuery,
    true,
  );
  const firstPage = search.data?.pages[0];
  const rows = useMemo(
    () => search.data?.pages.flatMap((page) => page.rows) ?? [],
    [search.data?.pages],
  );
  // Results kept from the previous search stay visible but can't be picked.
  const searchIsCurrent = query === debouncedQuery && !search.isPlaceholderData;
  const addRow = useAddDatabaseItem(firstPage?.databaseDocumentId ?? "");
  const rowDragSensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  useEffect(() => {
    const frame = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 150);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    if (rows.length === 0) return;
    setKnown((current) => {
      const next = new Map(current);
      for (const row of rows) {
        next.set(row.documentId, { title: row.title, icon: row.icon });
      }
      return next;
    });
  }, [rows]);

  // Adopt a newer value from the server (polling or another editor) while
  // no save of ours is waiting to run.
  const serverValueKey = relationItems(property.value).join("\n");
  useEffect(() => {
    if (savingRef.current) return;
    const serverValue = serverValueKey ? serverValueKey.split("\n") : [];
    if (serverValue.join("\n") === savedRef.current.join("\n")) return;
    savedRef.current = serverValue;
    selectedRef.current = serverValue;
    setSelected(serverValue);
  }, [serverValueKey]);

  useEffect(() => {
    const targets = property.relationTargets ?? [];
    if (targets.length === 0) return;
    setKnown((current) => {
      const changed = targets.some((target) => {
        const row = current.get(target.documentId);
        return row?.title !== target.title || row?.icon !== target.icon;
      });
      if (!changed) return current;
      const next = new Map(current);
      for (const target of targets) {
        next.set(target.documentId, { title: target.title, icon: target.icon });
      }
      return next;
    });
  }, [property.relationTargets]);

  function save(value: string[]) {
    return mutation.mutateAsync({
      documentId,
      propertyId: property.definition.id,
      value: value.length > 0 ? value : null,
      relationTargets: value.flatMap((id) => {
        const row = knownRef.current.get(id);
        return row
          ? [
              {
                documentId: id,
                title: row.title,
                icon: row.icon,
                databaseId: null,
                databaseDocumentId: null,
              },
            ]
          : [];
      }),
    });
  }

  function commit(next: string[]) {
    selectedRef.current = next;
    setSelected(next);
    const seq = ++changeSeqRef.current;
    savingRef.current = true;
    saveQueueRef.current = saveQueueRef.current.then(async () => {
      // A newer change is queued behind this one and will send the latest list.
      if (seq !== changeSeqRef.current) return;
      const value = selectedRef.current;
      try {
        await save(value);
        savedRef.current = value;
      } catch {
        // coercion-ok: the mutation hook already shows the error.
        if (seq === changeSeqRef.current) {
          selectedRef.current = savedRef.current;
          setSelected(savedRef.current);
        }
      } finally {
        if (seq === changeSeqRef.current) savingRef.current = false;
      }
    });
  }

  function add(id: string) {
    const current = selectedRef.current;
    if (parentRelation) {
      if (id !== documentId && current[0] !== id) commit([id]);
      return;
    }
    if (
      current.includes(id) ||
      current.length >= MAX_RELATION_TARGETS ||
      (dependencyRelation && id === documentId)
    ) {
      return;
    }
    commit([...current, id]);
  }

  function remove(id: string) {
    commit(selectedRef.current.filter((selectedId) => selectedId !== id));
  }

  function handleRowDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const current = selectedRef.current;
    const fromIndex = current.indexOf(String(active.id));
    const toIndex = current.indexOf(String(over.id));
    if (fromIndex < 0 || toIndex < 0) return;
    commit(arrayMove(current, fromIndex, toIndex));
  }

  async function createRow(title: string) {
    const rowCreation = firstPage?.rowCreation;
    if (!rowCreation || addRow.isPending) return;
    try {
      const result = await addRow.mutateAsync({
        target: rowCreation.target,
        expectedSchemaRevision: rowCreation.schemaRevision,
        idempotencyKey: `relation-create-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`,
        title,
      });
      const newId = result.receipt.row.documentId;
      setKnown((current) => new Map(current).set(newId, { title, icon: null }));
      setQuery("");
      // Build on the latest list: other rows may have been picked meanwhile.
      add(newId);
    } catch (error) {
      // Keep the typed title so the person can retry.
      reportWriteFailure(error);
    }
  }

  if (!targetDatabaseId) {
    return (
      <div className="px-2 py-3 text-sm text-muted-foreground">
        {t("editor.properties.noRelatedDatabase")}
      </div>
    );
  }

  const unselectedRows = rows.filter(
    (row) =>
      !selected.includes(row.documentId) &&
      !(
        (parentRelation || dependencyRelation) &&
        row.documentId === documentId
      ),
  );
  const needle = query.trim().toLowerCase();
  const canCreate =
    searchIsCurrent &&
    !!firstPage?.rowCreation &&
    !!needle &&
    (parentRelation || selected.length < MAX_RELATION_TARGETS) &&
    !rows.some((row) => row.title.trim().toLowerCase() === needle);
  const inTrash = new Set(property.dependencyLinksInTrash ?? []);
  const shownSelected = selected.filter((id) => !inTrash.has(id));
  const visibleSelected = shownSelected.filter((id) => {
    if (!needle) return true;
    const title = known.get(id)?.title ?? "";
    return title.toLowerCase().includes(needle);
  });

  return (
    <div className="grid gap-1">
      <div className="flex h-8 items-center gap-1 border-b border-border px-1 pb-1">
        <IconSearch className="size-3.5 shrink-0 text-muted-foreground" />
        <input
          ref={inputRef}
          aria-label={t("editor.properties.searchPages")}
          value={query}
          placeholder={t("editor.properties.linkAPage")}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              onDone();
            }
            if (!searchIsCurrent && event.key === "Enter") {
              event.preventDefault();
            } else if (event.key === "Enter" && unselectedRows[0]) {
              event.preventDefault();
              add(unselectedRows[0].documentId);
              setQuery("");
            } else if (event.key === "Enter" && canCreate) {
              event.preventDefault();
              void createRow(query.trim());
            }
          }}
          className="h-7 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
        />
      </div>
      <div className="max-h-80 overflow-auto">
        {visibleSelected.length > 0 ? (
          <>
            <div className="px-2 pb-1 pt-2 text-xs font-medium text-muted-foreground">
              {t("editor.properties.selectedCount", {
                count: shownSelected.length,
              })}
            </div>
            <DndContext
              sensors={rowDragSensors}
              collisionDetection={closestCenter}
              onDragEnd={handleRowDragEnd}
            >
              <SortableContext
                items={visibleSelected}
                strategy={verticalListSortingStrategy}
              >
                {visibleSelected.map((id) => {
                  const row = known.get(id);
                  return (
                    <SortableRelationRow
                      key={id}
                      id={id}
                      title={
                        row?.title ?? t("editor.properties.unavailablePage")
                      }
                      icon={row?.icon ?? null}
                      // Reordering a filtered list would be ambiguous.
                      dragDisabled={!!needle || derivedOrder}
                      onRemove={() => remove(id)}
                    />
                  );
                })}
              </SortableContext>
            </DndContext>
          </>
        ) : null}
        {shownSelected.length > 0 &&
        !needle &&
        !search.isLoading &&
        unselectedRows.length === 0 ? null : (
          <>
            <div className="px-2 pb-1 pt-2 text-xs font-medium text-muted-foreground">
              {shownSelected.length > 0 && !parentRelation
                ? t("editor.properties.selectMore")
                : t("editor.properties.selectAPage")}
            </div>
            {canCreate ? (
              <button
                type="button"
                className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-accent disabled:opacity-50"
                disabled={addRow.isPending}
                onClick={() => void createRow(query.trim())}
              >
                {addRow.isPending ? (
                  <Spinner className="size-4 shrink-0 text-muted-foreground" />
                ) : (
                  <IconPlus className="size-4 shrink-0 text-muted-foreground" />
                )}
                <span className="min-w-0 flex-1 truncate">
                  {t("editor.properties.createPage", { name: query.trim() })}
                </span>
              </button>
            ) : null}
            {search.isLoading ? (
              <div className="flex items-center px-2 py-3 text-muted-foreground">
                <Spinner className="size-4" />
              </div>
            ) : unselectedRows.length === 0 ? (
              canCreate ? null : (
                <div className="px-2 py-2 text-sm text-muted-foreground">
                  {t("editor.properties.noMatchingPages")}
                </div>
              )
            ) : (
              unselectedRows.map((row) => (
                <button
                  type="button"
                  key={row.documentId}
                  className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-accent disabled:opacity-50"
                  disabled={
                    !searchIsCurrent ||
                    (!parentRelation && selected.length >= MAX_RELATION_TARGETS)
                  }
                  onClick={() => add(row.documentId)}
                >
                  <RelationRowIcon icon={row.icon} />
                  <span className="min-w-0 flex-1 truncate">{row.title}</span>
                </button>
              ))
            )}
            {search.hasNextPage ? (
              <button
                type="button"
                disabled={!searchIsCurrent || search.isFetchingNextPage}
                onClick={() => void search.fetchNextPage()}
                className="flex w-full items-center justify-center gap-2 rounded px-2 py-1.5 text-sm text-muted-foreground hover:bg-accent disabled:opacity-50"
              >
                {search.isFetchingNextPage ? (
                  <Spinner className="size-4 shrink-0" />
                ) : null}
                {t("sidebar.showMore")}
              </button>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}

function SortableRelationRow({
  id,
  title,
  icon,
  dragDisabled,
  onRemove,
}: {
  id: string;
  title: string;
  icon: string | null;
  dragDisabled: boolean;
  onRemove: () => void;
}) {
  const t = useT();
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id, disabled: dragDisabled });
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        "group flex items-center gap-1.5 rounded px-1 py-1 text-sm hover:bg-accent",
        isDragging && "relative z-10 bg-accent",
      )}
    >
      <button
        type="button"
        disabled={dragDisabled}
        aria-label={t("editor.properties.reorderRelation", { name: title })}
        className="flex size-5 shrink-0 cursor-grab touch-none items-center justify-center rounded text-muted-foreground/60 hover:text-muted-foreground active:cursor-grabbing disabled:cursor-default disabled:opacity-30"
        {...attributes}
        {...listeners}
      >
        <IconGripVertical className="size-3.5" />
      </button>
      <RelationRowIcon icon={icon} />
      <span className="min-w-0 flex-1 truncate">{title}</span>
      <button
        type="button"
        aria-label={t("editor.properties.removeRelation", { name: title })}
        className="flex size-6 shrink-0 items-center justify-center rounded border border-border text-muted-foreground opacity-0 hover:bg-background hover:text-foreground focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring group-hover:opacity-100 max-sm:opacity-100"
        onClick={onRemove}
      >
        <IconMinus className="size-3.5" />
      </button>
    </div>
  );
}

function RelationRowIcon({ icon }: { icon: string | null }) {
  return icon ? (
    <span className="w-4 shrink-0 text-center leading-none">{icon}</span>
  ) : (
    <IconFileText className="size-4 shrink-0 text-muted-foreground" />
  );
}

function FilesMediaValueEditor({
  property,
  documentId,
  databaseDocumentId,
  onDone,
}: {
  property: DocumentProperty;
  documentId: string;
  databaseDocumentId: string;
  onDone: () => void;
}) {
  const t = useT();
  const fileUploadStatus = useFileUploadStatus();
  const fileStorageConfigured =
    fileUploadStatus.isSuccess && fileUploadStatus.data?.configured === true;
  const mutation = useSetDocumentProperty(
    documentId,
    property.definition.databaseId!,
    databaseDocumentId,
  );
  const [items, setItems] = useState(() => filesMediaItems(property.value));
  const [linkValue, setLinkValue] = useState("");
  const [uploading, setUploading] = useState(false);
  const [storageSetupOpen, setStorageSetupOpen] = useState(false);
  const linkInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pendingUploadFilesRef = useRef<File[] | null>(null);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      linkInputRef.current?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  const singleLink = property.sourceWriteback === true;

  function addItem(value: string) {
    if (!isValidFilesMediaLink(value)) return;
    setItems((current) =>
      mergeFilesMediaItems(singleLink ? [] : current, value),
    );
    setLinkValue("");
  }

  function removeItem(value: string) {
    setItems((current) => current.filter((item) => item !== value));
  }

  async function save(nextItems = items) {
    await mutation.mutateAsync({
      documentId,
      propertyId: property.definition.id,
      value: nextItems.length > 0 ? nextItems : null,
    });
    onDone();
  }

  async function clear() {
    await mutation.mutateAsync({
      documentId,
      propertyId: property.definition.id,
      value: null,
    });
    onDone();
  }

  const uploadFiles = useCallback(
    async (files: FileList | File[] | null) => {
      const selectedFiles = Array.from(files ?? []);
      if (selectedFiles.length === 0) return;
      if (!fileStorageConfigured) {
        pendingUploadFilesRef.current = selectedFiles;
        setStorageSetupOpen(true);
        return;
      }
      setUploading(true);
      const uploadedUrls: string[] = [];
      try {
        // Uploads are private to this page: only its readers can load them.
        for (const file of selectedFiles) {
          uploadedUrls.push(await uploadImageFile(file, { documentId }));
        }
        setItems((current) => [...current, ...uploadedUrls]);
        toast.success(
          t(
            uploadedUrls.length === 1
              ? "editor.properties.imageUploaded_one"
              : "editor.properties.imageUploaded_other",
            { count: uploadedUrls.length },
          ),
        );
      } catch (error) {
        // Images uploaded before the failure stay in the list.
        if (uploadedUrls.length > 0) {
          setItems((current) => [...current, ...uploadedUrls]);
        }
        toast.error(imageUploadErrorMessage(error));
      } finally {
        setUploading(false);
        if (fileInputRef.current) fileInputRef.current.value = "";
      }
    },
    [documentId, fileStorageConfigured, t],
  );

  useEffect(() => {
    if (!fileStorageConfigured) return;
    setStorageSetupOpen(false);
    const pendingFiles = pendingUploadFilesRef.current;
    pendingUploadFilesRef.current = null;
    if (pendingFiles) void uploadFiles(pendingFiles);
  }, [fileStorageConfigured, uploadFiles]);

  return (
    <form
      className="grid gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (linkValue.trim() && !isValidFilesMediaLink(linkValue)) {
          linkInputRef.current?.reportValidity();
          return;
        }
        void save(
          mergeFilesMediaItems(
            singleLink && linkValue.trim() ? [] : items,
            linkValue,
          ),
        );
      }}
    >
      <div className="grid max-h-48 gap-1 overflow-auto">
        {items.length === 0 ? (
          <div className="rounded-md border border-dashed px-3 py-6 text-center text-sm text-muted-foreground">
            {t("editor.properties.noFilesOrMedia")}
          </div>
        ) : (
          items.map((item) => (
            <div
              key={item}
              className="flex min-w-0 items-center gap-2 rounded-md border bg-background px-2 py-2"
            >
              <span className="flex size-8 shrink-0 items-center justify-center rounded bg-muted">
                <IconPaperclip className="size-4 text-muted-foreground" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium">
                  {filesMediaLabel(item)}
                </div>
                <div className="truncate text-xs text-muted-foreground">
                  {t(
                    `editor.properties.filesMediaKinds.${filesMediaKind(item).toLowerCase()}`,
                  )}
                </div>
              </div>
              <button
                type="button"
                aria-label={t("editor.properties.removeFileOrMedia", {
                  name: filesMediaLabel(item),
                })}
                className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                onClick={() => removeItem(item)}
              >
                <IconX className="size-4" />
              </button>
            </div>
          ))
        )}
      </div>
      <div className="flex gap-1">
        <Input
          ref={linkInputRef}
          aria-label={t("editor.properties.editValue", {
            name: property.definition.name,
          })}
          type="url"
          pattern="[hH][tT][tT][pP][sS]?://.*"
          value={linkValue}
          placeholder={t("editor.properties.pasteFileOrMediaLink")}
          onChange={(event) => setLinkValue(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              onDone();
            }
          }}
        />
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="shrink-0"
          onClick={() => addItem(linkValue)}
          disabled={!isValidFilesMediaLink(linkValue) || mutation.isPending}
        >
          <IconPlus className="size-3.5" />
          {t("editor.properties.add")}
        </Button>
      </div>
      {singleLink ? null : (
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          disabled={!fileStorageConfigured}
          className="sr-only"
          onChange={(event) => void uploadFiles(event.currentTarget.files)}
        />
      )}
      <FileStorageStatusGate
        status={fileUploadStatus}
        open={storageSetupOpen}
        onOpenChange={(open, reason) => {
          if (!open && reason === "dismiss") {
            pendingUploadFilesRef.current = null;
          }
          setStorageSetupOpen(open);
        }}
      />
      <div className="flex justify-end gap-2">
        {singleLink ? null : (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => {
              if (fileStorageConfigured) {
                fileInputRef.current?.click();
              } else {
                setStorageSetupOpen(true);
              }
            }}
            disabled={mutation.isPending || uploading}
          >
            <IconUpload className="size-3.5" />
            {t("editor.properties.upload")}
          </Button>
        )}
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => void clear()}
          disabled={mutation.isPending || uploading}
        >
          {t("editor.properties.clear")}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={onDone}>
          {t("editor.properties.cancel")}
        </Button>
        <Button
          type="submit"
          size="sm"
          disabled={mutation.isPending || uploading}
        >
          {t("editor.properties.save")}
        </Button>
      </div>
    </form>
  );
}

function DateValueEditor({
  property,
  documentId,
  databaseDocumentId,
  onDone,
}: {
  property: DocumentProperty;
  documentId: string;
  databaseDocumentId: string;
  onDone: () => void;
}) {
  const t = useT();
  const mutation = useSetDocumentProperty(
    documentId,
    property.definition.databaseId!,
    databaseDocumentId,
  );
  const [includeTime, setIncludeTime] = useState(
    documentPropertyDateIncludesTime(property.value),
  );
  const [startValue, setStartValue] = useState(
    documentPropertyDateIncludesTime(property.value)
      ? formatPropertyDateTimeInputValue(property.value)
      : formatPropertyDateInputValue(property.value),
  );
  const [endValue, setEndValue] = useState(
    documentPropertyDateIncludesTime(property.value)
      ? formatPropertyDateTimeInputValue(property.value, "end")
      : formatPropertyDateEndInputValue(property.value),
  );
  const [showEnd, setShowEnd] = useState(endValue !== "");
  const [month, setMonth] = useState(
    () => dateInputDay(startValue) ?? new Date(),
  );
  const dateValueInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      dateValueInputRef.current?.focus();
      dateValueInputRef.current?.select();
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  function buildValue(
    nextStartValue = startValue,
    nextEndValue = endValue,
    nextIncludeTime = includeTime,
  ): DocumentPropertyDateValue | null {
    // A lone end date is the date, and a reversed range is put in order, so
    // Save keeps what was picked instead of dropping it.
    const [start = "", end = null] = [nextStartValue, nextEndValue]
      .filter(Boolean)
      .sort();
    return normalizeDatePropertyValue({
      start,
      end,
      includeTime: nextIncludeTime,
    });
  }

  async function save(nextValue = buildValue()) {
    await mutation.mutateAsync({
      documentId,
      propertyId: property.definition.id,
      value: nextValue,
    });
    onDone();
  }

  async function clear() {
    await mutation.mutateAsync({
      documentId,
      propertyId: property.definition.id,
      value: null,
    });
    onDone();
  }

  // A single date without a time saves on the click, like Today and
  // Tomorrow; a range or a timed date fills the fields for Save.
  function pickDay(day: Date | undefined) {
    if (!day || mutation.isPending) return;
    const dayKey = dateInputValueForOffset(day, 0);
    const withTime = (key: string, current: string, fallbackTime: string) =>
      includeTime ? `${key}T${current.slice(11, 16) || fallbackTime}` : key;
    if (!showEnd) {
      if (!includeTime) {
        void save({ start: dayKey, includeTime: false });
        return;
      }
      setStartValue(withTime(dayKey, startValue, "09:00"));
      return;
    }
    const startKey = startValue.slice(0, 10);
    if (!startKey || endValue) {
      setStartValue(withTime(dayKey, startValue, "09:00"));
      setEndValue("");
    } else if (dayKey < startKey) {
      // A second click before the start completes the range in order
      // rather than dropping the first day.
      setStartValue(withTime(dayKey, startValue, "09:00"));
      setEndValue(withTime(startKey, endValue, "17:00"));
    } else {
      setEndValue(withTime(dayKey, endValue, "17:00"));
    }
  }

  const startDay = dateInputDay(startValue);
  const endDay = showEnd ? dateInputDay(endValue) : undefined;

  return (
    <form
      className="grid gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        const submittedStartValue = formData.get("property-start-value");
        const submittedEndValue = formData.get("property-end-value");

        void save(
          buildValue(
            typeof submittedStartValue === "string" ? submittedStartValue : "",
            typeof submittedEndValue === "string" ? submittedEndValue : "",
            formData.has("property-include-time"),
          ),
        );
      }}
    >
      <div className="grid grid-cols-2 gap-1">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="justify-start gap-1.5"
          disabled={mutation.isPending}
          onClick={() =>
            void save({
              start: includeTime
                ? `${dateInputValueForOffset(new Date(), 0)}T09:00`
                : dateInputValueForOffset(new Date(), 0),
              includeTime,
            })
          }
        >
          <IconCalendar className="size-3.5" />
          {t("editor.properties.today")}
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="justify-start gap-1.5"
          disabled={mutation.isPending}
          onClick={() =>
            void save({
              start: includeTime
                ? `${dateInputValueForOffset(new Date(), 1)}T09:00`
                : dateInputValueForOffset(new Date(), 1),
              includeTime,
            })
          }
        >
          <IconCalendar className="size-3.5" />
          {t("editor.properties.tomorrow")}
        </Button>
      </div>
      <div
        className={
          showEnd && !includeTime ? "grid grid-cols-2 gap-2" : "grid gap-2"
        }
      >
        <label className="flex min-w-0 flex-col gap-1 text-xs font-medium text-muted-foreground">
          {t("editor.properties.start")}
          <Input
            ref={dateValueInputRef}
            aria-label={t("editor.properties.editStartDate", {
              name: property.definition.name,
            })}
            autoFocus
            name="property-start-value"
            type={includeTime ? "datetime-local" : "date"}
            value={startValue}
            placeholder={t("editor.properties.selectDate")}
            onChange={(event) => {
              setStartValue(event.target.value);
              const day = dateInputDay(event.target.value);
              if (day) setMonth(day);
            }}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.preventDefault();
                onDone();
              }
            }}
          />
        </label>
        {showEnd ? (
          <label className="flex min-w-0 flex-col gap-1 text-xs font-medium text-muted-foreground">
            {t("editor.properties.end")}
            <Input
              aria-label={t("editor.properties.editEndDate", {
                name: property.definition.name,
              })}
              name="property-end-value"
              type={includeTime ? "datetime-local" : "date"}
              value={endValue}
              placeholder={t("editor.properties.optional")}
              onChange={(event) => {
                setEndValue(event.target.value);
                const day = dateInputDay(event.target.value);
                if (day) setMonth(day);
              }}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  event.preventDefault();
                  onDone();
                }
              }}
            />
          </label>
        ) : null}
      </div>
      {showEnd ? (
        <Calendar
          mode="range"
          className="mx-auto"
          month={month}
          onMonthChange={setMonth}
          selected={{ from: startDay, to: endDay }}
          onSelect={(_range, day) => pickDay(day)}
        />
      ) : (
        <Calendar
          mode="single"
          className="mx-auto"
          month={month}
          onMonthChange={setMonth}
          selected={startDay}
          onSelect={(_selected, day) => pickDay(day)}
        />
      )}
      <div
        className={
          property.sourceWriteback ? "grid gap-2" : "grid grid-cols-2 gap-2"
        }
      >
        {property.sourceWriteback ? null : (
          <label className="flex items-center gap-2 rounded-md border px-2.5 py-2 text-sm">
            <input
              type="checkbox"
              checked={showEnd}
              onChange={(event) => {
                setShowEnd(event.target.checked);
                if (!event.target.checked) setEndValue("");
              }}
            />
            {t("database.endDate")}
          </label>
        )}
        <label className="flex items-center gap-2 rounded-md border px-2.5 py-2 text-sm">
          <input
            name="property-include-time"
            type="checkbox"
            checked={includeTime}
            onChange={(event) => {
              const nextIncludeTime = event.target.checked;
              setIncludeTime(nextIncludeTime);
              if (nextIncludeTime) {
                setStartValue((current) =>
                  current.includes("T")
                    ? current
                    : current
                      ? `${current}T09:00`
                      : "",
                );
                setEndValue((current) =>
                  current.includes("T")
                    ? current
                    : current
                      ? `${current}T17:00`
                      : "",
                );
              } else {
                setStartValue((current) => current.slice(0, 10));
                setEndValue((current) => current.slice(0, 10));
              }
            }}
          />
          {t("editor.properties.includeTime")}
        </label>
      </div>
      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => void clear()}
          disabled={mutation.isPending}
        >
          {t("editor.properties.clear")}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={onDone}>
          {t("editor.properties.cancel")}
        </Button>
        <Button type="submit" size="sm" disabled={mutation.isPending}>
          {t("editor.properties.save")}
        </Button>
      </div>
    </form>
  );
}

function ScalarValueEditor({
  property,
  documentId,
  databaseDocumentId,
  onDone,
}: {
  property: DocumentProperty;
  documentId: string;
  databaseDocumentId: string;
  onDone: () => void;
}) {
  const t = useT();
  const mutation = useSetDocumentProperty(
    documentId,
    property.definition.databaseId!,
    databaseDocumentId,
  );
  const type = property.definition.type;
  const isMultilineText = type === "text";
  const inputType =
    type === "number"
      ? "text"
      : type === "date"
        ? "date"
        : type === "email"
          ? "email"
          : type === "url"
            ? "url"
            : type === "phone"
              ? "tel"
              : "text";
  const initialValue =
    type === "date" && typeof property.value === "string"
      ? property.value.slice(0, 10)
      : property.value === null || Array.isArray(property.value)
        ? ""
        : propertyText(property.value);
  const [value, setValue] = useState(
    () => readCellEditText(documentId, property.definition.id) ?? initialValue,
  );
  useCellEditTextListener(documentId, property.definition.id, setValue);
  const errorId = useId();
  const invalidNumber =
    type === "number" && value.trim() !== "" && !Number.isFinite(Number(value));
  const scalarValueInputRef = useRef<HTMLInputElement>(null);
  const scalarValueTextareaRef = useRef<HTMLTextAreaElement>(null);
  const saveInFlightRef = useRef(false);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const control = isMultilineText
        ? scalarValueTextareaRef.current
        : scalarValueInputRef.current;
      if (!control) return;
      control.focus();
      if (readCellEditText(documentId, property.definition.id) === null) {
        control.select();
      } else {
        control.setSelectionRange(control.value.length, control.value.length);
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [documentId, isMultilineText, property.definition.id]);

  async function save(nextValue = value) {
    if (saveInFlightRef.current) return;
    if (
      type === "number" &&
      nextValue.trim() !== "" &&
      !Number.isFinite(Number(nextValue))
    ) {
      scalarValueInputRef.current?.focus();
      return;
    }
    saveInFlightRef.current = true;
    try {
      await mutation.mutateAsync({
        documentId,
        propertyId: property.definition.id,
        value: type === "number" && nextValue.trim() === "" ? null : nextValue,
      });
      onDone();
    } finally {
      saveInFlightRef.current = false;
    }
  }

  async function clear() {
    await mutation.mutateAsync({
      documentId,
      propertyId: property.definition.id,
      value: null,
    });
    onDone();
  }

  return (
    <form
      className="grid gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        const formValue = formData.get("property-value");
        void save(typeof formValue === "string" ? formValue : value);
      }}
    >
      {isMultilineText ? (
        <Textarea
          ref={scalarValueTextareaRef}
          aria-label={t("editor.properties.editValue", {
            name: property.definition.name,
          })}
          autoFocus
          name="property-value"
          rows={3}
          value={value}
          placeholder={scalarPlaceholder(type, t)}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return;
            if (event.key === "Escape") {
              event.preventDefault();
              event.stopPropagation();
              onDone();
              return;
            }
            if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
              event.preventDefault();
              event.stopPropagation();
              event.currentTarget.form?.requestSubmit();
            }
          }}
          className="resize-y whitespace-pre-wrap"
        />
      ) : (
        <Input
          ref={scalarValueInputRef}
          aria-label={t("editor.properties.editValue", {
            name: property.definition.name,
          })}
          autoFocus
          name="property-value"
          type={inputType}
          inputMode={type === "number" ? "decimal" : undefined}
          aria-invalid={invalidNumber || undefined}
          aria-describedby={invalidNumber ? errorId : undefined}
          value={value}
          placeholder={scalarPlaceholder(type, t)}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return;
            if (event.key === "Escape") {
              event.preventDefault();
              event.stopPropagation();
              onDone();
              return;
            }
            if (event.key === "Enter") {
              event.preventDefault();
              event.stopPropagation();
              event.currentTarget.form?.requestSubmit();
            }
          }}
        />
      )}
      {invalidNumber ? (
        <p id={errorId} role="alert" className="text-xs text-destructive">
          {t("database.enterAValidNumber")}
        </p>
      ) : null}
      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => void clear()}
          disabled={mutation.isPending}
        >
          {t("editor.properties.clear")}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={onDone}>
          {t("editor.properties.cancel")}
        </Button>
        <Button type="submit" size="sm" disabled={mutation.isPending}>
          {t("editor.properties.save")}
        </Button>
      </div>
    </form>
  );
}

function CheckboxValueEditor({
  property,
  documentId,
  databaseDocumentId,
  onDone,
}: {
  property: DocumentProperty;
  documentId: string;
  databaseDocumentId: string;
  onDone: () => void;
}) {
  const t = useT();
  const mutation = useSetDocumentProperty(
    documentId,
    property.definition.databaseId!,
    databaseDocumentId,
  );
  const checked = Boolean(property.value);

  return (
    <button
      type="button"
      className="flex w-full items-center gap-3 rounded px-2 py-2 text-left text-sm hover:bg-accent"
      onClick={async () => {
        await mutation.mutateAsync({
          documentId,
          propertyId: property.definition.id,
          value: !checked,
        });
        onDone();
      }}
    >
      <span
        className={cn(
          "flex size-4 items-center justify-center rounded border",
          checked && "border-primary bg-primary text-primary-foreground",
        )}
      >
        {checked ? <IconCheck className="size-3" /> : null}
      </span>
      {checked ? t("editor.properties.uncheck") : t("editor.properties.check")}
    </button>
  );
}

function OptionValueEditor({
  property,
  documentId,
  databaseDocumentId,
  onDone,
}: {
  property: DocumentProperty;
  documentId: string;
  databaseDocumentId: string;
  onDone: () => void;
}) {
  const t = useT();
  const setValue = useSetDocumentProperty(
    documentId,
    property.definition.databaseId!,
    databaseDocumentId,
  );
  const configure = useConfigureDocumentProperty(
    documentId,
    property.definition.databaseId!,
    databaseDocumentId,
  );
  const keyboardLab = useLabState(CONTENT_KEYBOARD_EDITING).enabled;
  const options = property.definition.options.options ?? [];
  const [optionQuery, setOptionQuery] = useState(
    () => readCellEditText(documentId, property.definition.id) ?? "",
  );
  useCellEditTextListener(documentId, property.definition.id, setOptionQuery);
  const [highlightedOptionId, setHighlightedOptionId] = useState<string | null>(
    null,
  );
  const filteredOptions = keyboardLab
    ? dataGridPrefixFirst(
        filterPropertyOptions(options, optionQuery),
        optionQuery,
        (option) => option.name,
      )
    : filterPropertyOptions(options, optionQuery);
  const highlightedOption = keyboardLab
    ? (filteredOptions.find((option) => option.id === highlightedOptionId) ??
      (optionQuery.trim() && filteredOptions.length > 0
        ? filteredOptions[0]
        : null))
    : null;
  const firstFilteredOption = keyboardLab
    ? highlightedOption
    : firstMatchingPropertyOption(options, optionQuery);
  const optionListRef = useRef<HTMLDivElement>(null);
  const canCreateOption =
    !property.sourceWriteback && canCreatePropertyOption(options, optionQuery);
  const optionSearchInputRef = useRef<HTMLInputElement>(null);
  const currentSelectedIds = useMemo(() => {
    if (property.definition.type === "multi_select") {
      return Array.isArray(property.value) ? property.value : [];
    }
    return typeof property.value === "string" ? [property.value] : [];
  }, [property.definition.type, property.value]);
  const [selectedIds, setSelectedIds] = useState(currentSelectedIds);

  function queueOptionSearchFocus() {
    const frame = requestAnimationFrame(() => {
      optionSearchInputRef.current?.focus();
      optionSearchInputRef.current?.select();
    });
    return frame;
  }

  useEffect(() => {
    const typed = readCellEditText(documentId, property.definition.id) !== null;
    const frame = requestAnimationFrame(() => {
      const input = optionSearchInputRef.current;
      if (!input) return;
      input.focus();
      if (typed) {
        input.setSelectionRange(input.value.length, input.value.length);
      } else {
        input.select();
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [documentId, property.definition.id]);

  useEffect(() => {
    if (!highlightedOption) return;
    optionListRef.current
      ?.querySelector(`[data-option-highlighted]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [highlightedOption]);

  function moveOptionHighlight(step: 1 | -1) {
    if (filteredOptions.length === 0) return;
    const index = highlightedOption
      ? filteredOptions.indexOf(highlightedOption)
      : -1;
    const next =
      index === -1
        ? step === 1
          ? 0
          : filteredOptions.length - 1
        : Math.min(Math.max(index + step, 0), filteredOptions.length - 1);
    const option = filteredOptions.find((_, index) => index === next);
    if (option) setHighlightedOptionId(option.id);
  }

  async function setSelected(next: string | string[]) {
    setSelectedIds(Array.isArray(next) ? next : next ? [next] : []);
    const saved = setValue.mutateAsync({
      documentId,
      propertyId: property.definition.id,
      value: next,
    });
    if (property.definition.type !== "multi_select") onDone();
    await saved;
  }

  async function addOption(name = optionQuery) {
    name = name.trim();
    if (!name) return;
    const option = nextPropertyOption(name, options);
    const nextOptions = [...options, option];
    await configure.mutateAsync({
      id: property.definition.id,
      documentId,
      name: property.definition.name,
      type: property.definition.type,
      options: { options: nextOptions },
      ...propertyReadPrecondition(property.definition),
    });
    setOptionQuery("");
    if (property.definition.type === "multi_select") {
      await setSelected([...selectedIds, option.id]);
      queueOptionSearchFocus();
    } else {
      await setSelected(option.id);
    }
  }

  async function chooseOption(option: DocumentPropertyOption) {
    if (property.definition.type === "multi_select") {
      const checked = selectedIds.includes(option.id);
      const next = checked
        ? selectedIds.filter((id) => id !== option.id)
        : [...selectedIds, option.id];
      await setSelected(next);
      queueOptionSearchFocus();
    } else {
      await setSelected(option.id);
    }
  }

  return (
    <div className="grid gap-2">
      <div className="flex h-8 items-center gap-1 rounded border border-border bg-background px-2">
        <IconSearch className="size-3.5 shrink-0 text-muted-foreground" />
        <Input
          ref={optionSearchInputRef}
          autoFocus
          value={optionQuery}
          placeholder={t("editor.properties.searchOrCreateOption")}
          aria-label={t("editor.properties.searchPropertyOptions", {
            name: property.definition.name,
          })}
          onChange={(event) => {
            setOptionQuery(event.target.value);
            setHighlightedOptionId(null);
          }}
          onKeyDown={(event) => {
            if (keyboardLab && event.nativeEvent.isComposing) return;
            if (keyboardLab) {
              if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                event.preventDefault();
                moveOptionHighlight(event.key === "ArrowDown" ? 1 : -1);
                return;
              }
              if (event.key === "Tab") {
                event.preventDefault();
                if (highlightedOption) {
                  void chooseOption(highlightedOption);
                  if (property.definition.type === "multi_select") onDone();
                  return;
                }
                onDone();
                return;
              }
              if (
                event.key === "Enter" &&
                !highlightedOption &&
                !canCreateOption
              ) {
                event.preventDefault();
                onDone();
                return;
              }
            }
            if (event.key === "Enter") {
              event.preventDefault();
              if (firstFilteredOption) {
                void chooseOption(firstFilteredOption);
                return;
              }
              if (canCreateOption) void addOption();
            }
            if (event.key === "Escape") {
              event.preventDefault();
              onDone();
            }
          }}
          className="h-7 border-0 bg-transparent px-0 text-sm shadow-none focus-visible:ring-0"
        />
      </div>
      <div ref={optionListRef} className="max-h-52 overflow-auto">
        {filteredOptions.length === 0 && !canCreateOption ? (
          <div className="px-2 py-3 text-sm text-muted-foreground">
            {t("editor.properties.noMatchingOptions")}
          </div>
        ) : null}
        {filteredOptions.map((option) => {
          const checked = selectedIds.includes(option.id);
          const highlighted = option === highlightedOption;
          return (
            <button
              key={option.id}
              type="button"
              data-option-highlighted={highlighted ? "" : undefined}
              className={cn(
                "flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-accent",
                highlighted && "bg-accent",
              )}
              onClick={() => void chooseOption(option)}
            >
              <span className="min-w-0 flex-1">
                <OptionPill option={option} />
                {option.description ? (
                  <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                    {option.description}
                  </span>
                ) : null}
              </span>
              {checked ? (
                <IconCheck className="size-4 text-muted-foreground" />
              ) : null}
            </button>
          );
        })}
      </div>
      {canCreateOption ? (
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="justify-start"
          disabled={configure.isPending || setValue.isPending}
          onClick={() => void addOption()}
        >
          <IconPlus className="mr-1.5 size-3.5" />
          {t("editor.properties.createQuoted", { value: optionQuery.trim() })}
        </Button>
      ) : null}
      <Button
        type="button"
        size="sm"
        variant="ghost"
        className="justify-start"
        disabled={setValue.isPending}
        onClick={() =>
          void setSelected(
            property.definition.type === "multi_select" ? [] : "",
          )
        }
      >
        {t("editor.properties.clearValue")}
      </Button>
    </div>
  );
}

export function AddProperty({
  propertyTypes,
  ...props
}: ComponentProps<typeof AddPropertyPicker>) {
  const types = useCollectionAddablePropertyTypes(
    props.databaseDocumentId ?? props.documentId,
    props.databaseId,
    propertyTypes,
  );
  if (types.length === 0) return null;
  const partial = types.length < CREATABLE_DOCUMENT_PROPERTY_TYPES.length;
  return (
    <AddPropertyPicker
      {...props}
      {...(partial ? { source: null, sources: [] } : {})}
      propertyTypes={types}
    />
  );
}

function AddPropertyPicker({
  documentId,
  databaseDocumentId = documentId,
  databaseId,
  variant = "default",
  label,
  popoversPortalled = true,
  popoverContainer,
  source,
  sources,
  onConnectSource,
  openRequestId = 0,
  onOpenRequestHandled,
  propertyTypes,
}: {
  documentId: string;
  databaseDocumentId?: string;
  databaseId: string;
  variant?: "default" | "header" | "icon";
  label?: string;
  popoversPortalled?: boolean;
  popoverContainer?: HTMLElement | null | undefined;
  source?: ContentDatabaseSource | null;
  sources?: ContentDatabaseSource[];
  onConnectSource?: () => void;
  openRequestId?: number;
  onOpenRequestHandled?: (requestId: number) => void;
  propertyTypes?: readonly DocumentPropertyType[];
}) {
  const t = useT();
  const configure = useConfigureDocumentProperty(
    documentId,
    databaseId,
    databaseDocumentId,
  );
  const addSourceFieldProperty =
    useAddContentDatabaseSourceFieldProperty(documentId);
  const [open, setOpen] = useState(false);
  const [sourceHandoffClosing, setSourceHandoffClosing] = useState(false);
  const handledOpenRequestId = useRef(0);
  const [typeQuery, setTypeQuery] = useState("");
  const filteredPropertyTypes = filterDocumentPropertyTypes(
    typeQuery,
    propertyTypes,
  );
  const firstFilteredPropertyType = filteredPropertyTypes[0] ?? null;
  const allSources =
    sources && sources.length > 0 ? sources : source ? [source] : [];
  const query = typeQuery.trim().toLowerCase();
  const connectSourceLabel = t("editor.properties.connectASource");
  const connectSourceMatches =
    !!onConnectSource && matchesConnectSourceQuery(connectSourceLabel, query);
  const sourceFieldGroups = allSources
    .map((src) => ({
      source: src,
      fields: src.fields
        .filter(
          (field) =>
            !field.propertyId &&
            field.mappingType !== "title" &&
            field.sourceFieldLabel.toLowerCase().includes(query),
        )
        .sort((a, b) => {
          if (a.mappingType === "system" && b.mappingType !== "system") {
            return 1;
          }
          if (a.mappingType !== "system" && b.mappingType === "system") {
            return -1;
          }
          return a.sourceFieldLabel.localeCompare(b.sourceFieldLabel);
        }),
    }))
    .filter((group) => group.fields.length > 0);
  const addPropertySearchInputRef = useRef<HTMLInputElement>(null);
  const addActivationRef = useRef<{ key: string; at: number } | null>(null);
  const [pendingPropertyType, setPendingPropertyType] =
    useState<DocumentPropertyType | null>(null);
  const [pendingSourceFieldId, setPendingSourceFieldId] = useState<
    string | null
  >(null);
  const [addPropertyError, setAddPropertyError] = useState<string | null>(null);
  const [relationStep, setRelationStep] = useState(false);
  const [relationDatabaseQuery, setRelationDatabaseQuery] = useState("");
  const relationDatabases = useContentDatabases({
    enabled: open && relationStep,
  });
  const relationDatabaseChoices = relationDatabaseChoicesFor(
    relationDatabases.data?.databases ?? [],
    databaseId,
    relationDatabaseQuery,
  );
  const isAddingProperty =
    configure.isPending ||
    addSourceFieldProperty.isPending ||
    pendingPropertyType !== null ||
    pendingSourceFieldId !== null;

  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => {
      addPropertySearchInputRef.current?.focus();
      addPropertySearchInputRef.current?.select();
    });
    return () => cancelAnimationFrame(frame);
  }, [open]);

  useEffect(() => {
    if (openRequestId === 0 || openRequestId === handledOpenRequestId.current)
      return;
    handledOpenRequestId.current = openRequestId;
    setTypeQuery("");
    setAddPropertyError(null);
    setSourceHandoffClosing(false);
    setOpen(true);
    onOpenRequestHandled?.(openRequestId);
  }, [onOpenRequestHandled, openRequestId]);

  function closeAddPropertyPicker() {
    if (isAddingProperty) return;
    setTypeQuery("");
    setAddPropertyError(null);
    setRelationStep(false);
    setRelationDatabaseQuery("");
    setOpen(false);
  }

  function connectSource() {
    if (!onConnectSource || isAddingProperty) return;
    setTypeQuery("");
    setAddPropertyError(null);
    setSourceHandoffClosing(true);
    setOpen(false);
    onConnectSource();
  }

  async function add(
    type: DocumentPropertyType,
    relationTarget?: { databaseId: string; title: string },
  ) {
    if (type === "relation" && !relationTarget) {
      // A relation needs its target database before it can be created.
      setAddPropertyError(null);
      setRelationDatabaseQuery("");
      setRelationStep(true);
      return;
    }
    const label = relationTarget
      ? relationTarget.title
      : t(`editor.propertyTypes.${type}`);
    setPendingPropertyType(type);
    setPendingSourceFieldId(null);
    setAddPropertyError(null);
    try {
      await configure.mutateAsync({
        documentId,
        name: label,
        type,
        options: relationTarget
          ? { relation: { databaseId: relationTarget.databaseId } }
          : type === "blocks"
            ? undefined
            : defaultPropertyOptions(type),
      });
      setTypeQuery("");
      setRelationStep(false);
      setRelationDatabaseQuery("");
      setOpen(false);
    } catch (error) {
      setAddPropertyError(
        (error as { errorCode?: unknown } | null)?.errorCode ===
          "SYSTEM_DATABASE_UNSUPPORTED"
          ? t("editor.properties.addPropertyTypeUnsupported", {
              type: t(`editor.propertyTypes.${type}`),
            })
          : error instanceof Error
            ? error.message
            : "",
      );
    } finally {
      setPendingPropertyType(null);
    }
  }

  async function addFromSourceField(sourceFieldId: string) {
    setPendingSourceFieldId(sourceFieldId);
    setPendingPropertyType(null);
    setAddPropertyError(null);
    try {
      await addSourceFieldProperty.mutateAsync({
        documentId,
        sourceFieldId,
      });
      setTypeQuery("");
      setOpen(false);
    } catch (error) {
      setAddPropertyError(error instanceof Error ? error.message : "");
    } finally {
      setPendingSourceFieldId(null);
    }
  }

  function runAddPropertyActivation(key: string, action: () => void) {
    const now = Date.now();
    const previous = addActivationRef.current;
    if (previous?.key === key && now - previous.at < 750) return;
    addActivationRef.current = { key, at: now };
    action();
  }

  function activateAddPropertyItem(
    event: Pick<
      ReactMouseEvent<HTMLButtonElement>,
      "button" | "preventDefault" | "stopPropagation"
    >,
    key: string,
    action: () => void,
  ) {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    runAddPropertyActivation(key, action);
  }

  function activateAddPropertyItemFromKeyboard(
    event: ReactKeyboardEvent<HTMLButtonElement>,
    key: string,
    action: () => void,
  ) {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    event.stopPropagation();
    runAddPropertyActivation(key, action);
  }

  return (
    <Popover
      open={open}
      onOpenChange={(nextOpen) => {
        if (nextOpen) {
          setSourceHandoffClosing(false);
          setOpen(true);
        } else if (!isAddingProperty) {
          closeAddPropertyPicker();
        }
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={label ?? t("editor.properties.addProperty")}
          className={cn(
            "flex h-8 items-center gap-2 rounded text-muted-foreground hover:bg-muted/50 hover:text-foreground",
            variant === "icon" && "size-7 justify-center px-0",
            variant === "header" && "h-7 px-2 text-xs font-medium",
            variant === "default" && "mt-1 px-1 text-sm",
          )}
        >
          <IconPlus className="size-4" />
          {variant === "default" || variant === "header"
            ? (label ?? t("editor.properties.addProperty"))
            : null}
        </button>
      </PopoverTrigger>
      <PopoverContent
        align={variant === "default" ? "start" : "end"}
        collisionPadding={12}
        portalled={popoversPortalled}
        container={popoverContainer}
        className={cn(
          "relative z-[300] w-80 p-2",
          sourceHandoffClosing &&
            "data-[state=closed]:hidden data-[state=closed]:animate-none",
        )}
      >
        {relationStep ? (
          <div className="grid gap-2">
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label={t("editor.properties.back")}
                className="flex size-7 items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-foreground"
                disabled={isAddingProperty}
                onClick={() => {
                  setRelationStep(false);
                  setAddPropertyError(null);
                }}
              >
                <IconArrowLeft className="size-4" />
              </button>
              <span className="text-sm font-medium">
                {t("editor.properties.relatedDatabase")}
              </span>
            </div>
            <div className="flex h-8 items-center gap-1 rounded border border-border bg-background px-2">
              <IconSearch className="size-3.5 shrink-0 text-muted-foreground" />
              <Input
                autoFocus
                value={relationDatabaseQuery}
                placeholder={t("editor.properties.searchDatabases")}
                aria-label={t("editor.properties.searchDatabases")}
                onChange={(event) =>
                  setRelationDatabaseQuery(event.target.value)
                }
                onKeyDown={(event) => {
                  const first = relationDatabaseChoices[0];
                  if (event.key === "Enter" && first) {
                    event.preventDefault();
                    void add("relation", first);
                  }
                  if (event.key === "Escape") {
                    event.preventDefault();
                    closeAddPropertyPicker();
                  }
                }}
                className="h-7 border-0 bg-transparent px-0 text-xs shadow-none focus-visible:ring-0"
              />
            </div>
            <div className="max-h-80 overflow-auto rounded border p-1">
              {relationDatabases.isLoading ? (
                <div className="flex items-center gap-2 px-2 py-3 text-sm text-muted-foreground">
                  <Spinner className="size-4" />
                </div>
              ) : relationDatabaseChoices.length === 0 ? (
                <div className="px-2 py-3 text-sm text-muted-foreground">
                  {t("editor.properties.noDatabases")}
                </div>
              ) : (
                relationDatabaseChoices.map((choice) => (
                  <button
                    key={choice.databaseId}
                    type="button"
                    className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-accent disabled:opacity-50"
                    disabled={isAddingProperty}
                    onClick={() => void add("relation", choice)}
                  >
                    {pendingPropertyType === "relation" ? (
                      <Spinner className="size-4 shrink-0 text-muted-foreground" />
                    ) : (
                      <IconDatabase className="size-4 shrink-0 text-muted-foreground" />
                    )}
                    <span className="min-w-0 flex-1 truncate">
                      {choice.title}
                    </span>
                    {choice.isCurrent ? (
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {t("editor.properties.thisDatabase")}
                      </span>
                    ) : null}
                  </button>
                ))
              )}
              {addPropertyError !== null ? (
                <div
                  role="alert"
                  className="px-2 py-1.5 text-xs text-destructive"
                >
                  {t("editor.properties.addPropertyFailed")}
                  {addPropertyError ? ` ${addPropertyError}` : null}
                </div>
              ) : null}
            </div>
          </div>
        ) : (
          <div className="grid gap-2">
            <div className="flex h-8 items-center gap-1 rounded border border-border bg-background px-2">
              <IconSearch className="size-3.5 shrink-0 text-muted-foreground" />
              <Input
                ref={addPropertySearchInputRef}
                autoFocus
                value={typeQuery}
                placeholder={t("editor.properties.searchPropertyTypes")}
                aria-label={t("editor.properties.searchPropertyTypes")}
                onChange={(event) => setTypeQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && firstFilteredPropertyType) {
                    event.preventDefault();
                    void add(firstFilteredPropertyType);
                  } else if (event.key === "Enter" && connectSourceMatches) {
                    event.preventDefault();
                    connectSource();
                  }
                  if (event.key === "Escape") {
                    event.preventDefault();
                    closeAddPropertyPicker();
                  }
                }}
                className="h-7 border-0 bg-transparent px-0 text-xs shadow-none focus-visible:ring-0"
              />
            </div>
            <div className="max-h-80 overflow-auto rounded border p-1">
              {connectSourceMatches ? (
                <button
                  type="button"
                  className="mb-1 flex w-full items-center gap-2 rounded px-2 py-1.5 text-start text-sm hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  onClick={connectSource}
                >
                  <IconPlugConnected className="size-4 shrink-0 text-muted-foreground" />
                  <span className="flex-1">{connectSourceLabel}</span>
                </button>
              ) : null}
              {sourceFieldGroups.map((group) => (
                <div
                  key={group.source.id}
                  className="mb-1 border-b border-border pb-1"
                >
                  <div className="truncate px-2 py-1 text-xs font-medium text-muted-foreground">
                    {t("editor.properties.fromSource", {
                      name: group.source.sourceName,
                    })}
                  </div>
                  {group.fields.map((field) => {
                    const SourceFieldIcon =
                      TYPE_ICONS[
                        propertyTypeForSourceFieldType(field.sourceFieldType)
                      ];
                    return (
                      <button
                        key={field.id}
                        type="button"
                        aria-label={t("editor.properties.sourceField", {
                          name: field.sourceFieldLabel,
                        })}
                        disabled={isAddingProperty}
                        aria-busy={pendingSourceFieldId === field.id}
                        className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-accent disabled:opacity-50"
                        onPointerDownCapture={(event) =>
                          activateAddPropertyItem(
                            event,
                            `source:${field.id}`,
                            () => {
                              void addFromSourceField(field.id);
                            },
                          )
                        }
                        onClick={(event) =>
                          activateAddPropertyItem(
                            event,
                            `source:${field.id}`,
                            () => {
                              void addFromSourceField(field.id);
                            },
                          )
                        }
                        onKeyDown={(event) =>
                          activateAddPropertyItemFromKeyboard(
                            event,
                            `source:${field.id}`,
                            () => {
                              void addFromSourceField(field.id);
                            },
                          )
                        }
                      >
                        {pendingSourceFieldId === field.id ? (
                          <Spinner className="size-4 shrink-0 text-muted-foreground" />
                        ) : (
                          <SourceFieldIcon className="size-4 shrink-0 text-muted-foreground" />
                        )}
                        <span className="min-w-0 flex-1 truncate">
                          {field.sourceFieldLabel}
                        </span>
                        <span className="shrink-0 text-xs text-muted-foreground">
                          {group.source.metadata.federation?.role ===
                          "secondary"
                            ? t("editor.properties.federated")
                            : t("editor.properties.source")}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ))}
              {filteredPropertyTypes.length === 0 && !connectSourceMatches ? (
                <div className="px-2 py-3 text-sm text-muted-foreground">
                  {t("editor.properties.noMatchingPropertyTypes")}
                </div>
              ) : null}
              {filteredPropertyTypes.map((type) => {
                const Icon = TYPE_ICONS[type];
                return (
                  <button
                    key={type}
                    type="button"
                    aria-label={t("editor.properties.addPropertyType", {
                      type: t(`editor.propertyTypes.${type}`),
                    })}
                    className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-accent"
                    disabled={isAddingProperty}
                    aria-busy={pendingPropertyType === type}
                    onPointerDownCapture={(event) =>
                      activateAddPropertyItem(event, `type:${type}`, () => {
                        void add(type);
                      })
                    }
                    onClick={(event) =>
                      activateAddPropertyItem(event, `type:${type}`, () => {
                        void add(type);
                      })
                    }
                    onKeyDown={(event) =>
                      activateAddPropertyItemFromKeyboard(
                        event,
                        `type:${type}`,
                        () => {
                          void add(type);
                        },
                      )
                    }
                  >
                    {pendingPropertyType === type ? (
                      <Spinner className="size-4 text-muted-foreground" />
                    ) : (
                      <Icon className="size-4 text-muted-foreground" />
                    )}
                    <span className="flex-1">
                      {t(`editor.propertyTypes.${type}`)}
                    </span>
                    {isComputedPropertyType(type) ? (
                      <span className="text-xs text-muted-foreground">
                        {t("editor.properties.computed")}
                      </span>
                    ) : null}
                  </button>
                );
              })}
              {addPropertyError !== null ? (
                <div
                  role="alert"
                  className="px-2 py-1.5 text-xs text-destructive"
                >
                  {t("editor.properties.addPropertyFailed")}
                  {addPropertyError ? ` ${addPropertyError}` : null}
                </div>
              ) : null}
            </div>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}

/**
 * Databases a new relation property may target: those in the same space as
 * the current database (the server enforces this too), current one first.
 */
export function relationDatabaseChoicesFor(
  databases: readonly ContentDatabaseSummary[],
  currentDatabaseId: string,
  query: string,
) {
  const current = databases.find(
    (database) => database.databaseId === currentDatabaseId,
  );
  const needle = query.trim().toLowerCase();
  return databases
    .filter(
      (database) =>
        !current || (database.spaceId ?? null) === (current.spaceId ?? null),
    )
    .filter(
      (database) => !needle || database.title.toLowerCase().includes(needle),
    )
    .map((database) => ({
      databaseId: database.databaseId,
      title: database.title || "Untitled",
      isCurrent: database.databaseId === currentDatabaseId,
    }))
    .sort((a, b) => Number(b.isCurrent) - Number(a.isCurrent));
}

export function filterDocumentPropertyTypes(
  query: string,
  types: readonly DocumentPropertyType[] = CREATABLE_DOCUMENT_PROPERTY_TYPES,
) {
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) return [...types];

  return types.filter((type) => {
    const label = DOCUMENT_PROPERTY_TYPE_LABELS[type].toLowerCase();
    const typeName = type.replace(/_/g, " ").toLowerCase();
    const aliases = PROPERTY_TYPE_SEARCH_ALIASES[type] ?? [];
    return (
      label.includes(normalizedQuery) ||
      typeName.includes(normalizedQuery) ||
      aliases.some((alias) => alias.includes(normalizedQuery))
    );
  });
}

export function matchesConnectSourceQuery(label: string, query: string) {
  const normalizedQuery = query.trim().toLocaleLowerCase();
  return (
    normalizedQuery.length === 0 ||
    label.toLocaleLowerCase().includes(normalizedQuery)
  );
}
