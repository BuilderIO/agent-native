import type {
  ContentDatabaseItem,
  ContentDatabaseItemLayout,
  DocumentProperty,
} from "@shared/api";
import type {
  ContentDatabaseItemLayoutSlot,
  ResolvedContentDatabaseItemLayout,
} from "@shared/database-item-layout";
import {
  buildListRowExcerpt,
  stripMarkdownForPreview,
} from "@shared/og-description";
import {
  isEmptyPropertyValue,
  type DocumentPropertyOptionColor,
} from "@shared/properties";
import { IconCheck } from "@tabler/icons-react";
import type { ReactNode } from "react";

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

import {
  displayValue,
  propertyUrlHref,
  PropertyUrlLink,
  PropertyValuePopover,
} from "../DocumentProperties";
import {
  DatabaseItemPageIcon,
  dbText,
  openDatabaseItemOnClick,
} from "./DatabaseView";
import {
  ListItemLayoutSlotEditor,
  listItemLayoutSlotLabel,
} from "./ListItemLayout";
import { databaseRowOpenTarget } from "./row-open-target";

export interface ListItemRowLayout {
  /** The layout being edited: the saved one or the default rows' equivalent. */
  layout: ContentDatabaseItemLayout;
  resolved: ResolvedContentDatabaseItemLayout<DocumentProperty>;
  properties: DocumentProperty[];
  editing: boolean;
  onLayoutChange: (layout: ContentDatabaseItemLayout) => void;
  onToggleCheckbox: (
    item: ContentDatabaseItem,
    property: DocumentProperty,
  ) => void;
}

const STATUS_DOT_CLASSES: Record<DocumentPropertyOptionColor, string> = {
  gray: "border-muted-foreground/50 bg-muted-foreground/10 dark:border-muted-foreground dark:bg-muted-foreground/20",
  brown: "border-amber-700 bg-amber-700/25",
  orange: "border-orange-500 bg-orange-500/25",
  yellow: "border-yellow-500 bg-yellow-500/30",
  green: "border-emerald-500 bg-emerald-500",
  blue: "border-sky-500 bg-sky-500/30",
  purple: "border-violet-500 bg-violet-500/30",
  pink: "border-pink-500 bg-pink-500/30",
  red: "border-rose-500 bg-rose-500/30",
};

const LINE_CLAMP_CLASSES = {
  1: "line-clamp-1",
  2: "line-clamp-2",
  3: "line-clamp-3",
} as const;

const TITLE_WEIGHT_CLASSES = {
  regular: "font-normal",
  medium: "font-medium",
  bold: "font-semibold",
} as const;

function itemValue(item: ContentDatabaseItem, property: DocumentProperty) {
  return (
    item.properties.find(
      (candidate) => candidate.definition.id === property.definition.id,
    ) ?? { ...property, value: null }
  );
}

/**
 * Values a row leaves out entirely, so empty slots take no space. An
 * unchecked box is a checkbox's empty value; a checked one shows by name.
 */
function isBlankValue(property: DocumentProperty) {
  return (
    isEmptyPropertyValue(property.value) ||
    (property.definition.type === "checkbox" && property.value !== true)
  );
}

function line2Text(property: DocumentProperty) {
  const value = property.value;
  if (typeof value !== "string") return "";
  return property.definition.type === "blocks"
    ? stripMarkdownForPreview(value)
    : value.trim();
}

/**
 * The first lines of a row's page. The list read sends an excerpt, and saving
 * the page's body in this tab rebuilds it. Until a read brings one (right after
 * Page text is picked), a body this tab already holds stands in.
 */
function pageExcerpt(item: ContentDatabaseItem) {
  if (item.excerpt !== undefined) return item.excerpt;
  return item.document.content
    ? buildListRowExcerpt({
        content: item.document.content,
        title: item.document.title,
      })
    : "";
}

/** The fields a slot shows, which can be set but blank on a given row. */
function slotFieldNames(
  resolved: ResolvedContentDatabaseItemLayout<DocumentProperty>,
  slot: ContentDatabaseItemLayoutSlot,
) {
  if (slot === "line2" && resolved.line2.pageText) {
    return [dbText("listRowsPageText")];
  }
  const fields =
    slot === "line2"
      ? resolved.line2.property
        ? [resolved.line2.property]
        : []
      : slot === "line3" || slot === "trailing"
        ? resolved[slot]
        : [];
  return fields.map((property) => property.definition.name);
}

function SlotZone({
  slot,
  row,
  showPlaceholder,
  empty,
  className,
  children,
}: {
  slot: ContentDatabaseItemLayoutSlot;
  row: ListItemRowLayout;
  showPlaceholder: boolean;
  empty: boolean;
  className?: string;
  children: ReactNode;
}) {
  if (!row.editing) return empty ? null : <>{children}</>;
  if (empty && !showPlaceholder) return null;
  const label = listItemLayoutSlotLabel(slot);
  const fields = slotFieldNames(row.resolved, slot);
  const unset = empty && fields.length === 0;
  const action = dbText(unset ? "listRowsAddSlot" : "listRowsChangeSlot", {
    slot: label,
  });
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={unset ? action : undefined}
          className={cn(
            "rounded-md border border-dashed border-database-blue/50 text-left transition-colors hover:border-database-blue hover:bg-database-blue/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:border-database-blue data-[state=open]:bg-database-blue/10",
            empty ? "px-2 py-0.5 text-xs text-database-blue/80" : "px-1 py-0.5",
            className,
          )}
        >
          {unset ? (
            `+ ${label}`
          ) : (
            <>
              {/* Screen readers hear the action, then what the slot shows. */}
              <span className="sr-only">{action}: </span>
              {empty ? (
                <>
                  {label}
                  <span className="ml-1 text-muted-foreground">
                    {fields.join(", ")}
                  </span>
                </>
              ) : (
                children
              )}
            </>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start">
        <div className="mb-2 text-xs font-medium text-muted-foreground">
          {label}
        </div>
        <ListItemLayoutSlotEditor
          slot={slot}
          layout={row.layout}
          properties={row.properties}
          onChange={row.onLayoutChange}
        />
      </PopoverContent>
    </Popover>
  );
}

function MetaValues({
  values,
  interactive,
}: {
  values: DocumentProperty[];
  /** Off in Edit rows, where the whole slot is a button. */
  interactive: boolean;
}) {
  return values.map((property) => (
    <span
      key={property.definition.id}
      className="inline-flex max-w-48 min-w-0 items-center truncate"
    >
      {property.definition.type === "checkbox" ? (
        <span className="inline-flex min-w-0 items-center gap-1 text-foreground">
          <IconCheck className="size-3.5 shrink-0" />
          <span className="truncate">{property.definition.name}</span>
        </span>
      ) : (
        displayValue(property, undefined, "compact", {
          interactiveUrls: interactive,
        })
      )}
    </span>
  ));
}

/** A list row whose parts follow the view's item layout. */
export function DatabaseLayoutListRow({
  row,
  isFirst,
  item,
  databaseDocumentId,
  canEdit,
  onPreview,
  actions,
  subItemToggle = null,
  context = false,
}: {
  row: ListItemRowLayout;
  isFirst: boolean;
  item: ContentDatabaseItem;
  databaseDocumentId: string;
  canEdit: boolean;
  onPreview: () => void;
  actions: ReactNode;
  subItemToggle?: ReactNode;
  context?: boolean;
}) {
  const { resolved, editing } = row;
  const title = item.document.title || "Untitled";
  const leadingProperty = resolved.leading.property
    ? itemValue(item, resolved.leading.property)
    : null;
  const checked =
    resolved.leading.kind === "checkbox" && leadingProperty?.value === true;
  const interactive = canEdit && !editing && leadingProperty?.editable === true;

  let leading: ReactNode = null;
  if (resolved.leading.kind === "page_icon") {
    leading = (
      <DatabaseItemPageIcon
        document={item.document}
        className="size-4 text-sm"
        fallbackClassName="size-4"
      />
    );
  } else if (resolved.leading.kind === "checkbox" && leadingProperty) {
    const box = cn(
      "flex size-4 items-center justify-center rounded border-2 transition-colors",
      checked
        ? "border-database-blue bg-database-blue text-database-blue-foreground"
        : "border-muted-foreground/60",
    );
    const mark = checked ? (
      <IconCheck aria-hidden="true" className="size-3" stroke={3} />
    ) : null;
    // In Edit rows the whole slot is a button, so the box is only a picture,
    // with its field and state as text for screen readers.
    leading = editing ? (
      <span className={box}>
        {mark}
        <span className="sr-only">
          {`${leadingProperty.definition.name}: ${dbText(checked ? "checked" : "unchecked")}`}
        </span>
      </span>
    ) : (
      <button
        type="button"
        role="checkbox"
        aria-checked={checked}
        aria-label={`${leadingProperty.definition.name}: ${title}`}
        disabled={!interactive}
        className={cn(
          box,
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default",
          !checked && "enabled:hover:border-foreground",
        )}
        onClick={() => row.onToggleCheckbox(item, leadingProperty)}
      >
        {mark}
      </button>
    );
  } else if (resolved.leading.kind === "status" && leadingProperty) {
    const option = (leadingProperty.definition.options.options ?? []).find(
      (candidate) => candidate.id === leadingProperty.value,
    );
    const statusName = option?.name ?? dbText("listRowsNoStatus");
    const dot = (
      <span
        title={statusName}
        className={cn(
          "block size-3.5 shrink-0 rounded-full border-2",
          option
            ? STATUS_DOT_CLASSES[option.color]
            : "border-dashed border-muted-foreground/60",
        )}
      >
        <span className="sr-only">{statusName}</span>
      </span>
    );
    leading = interactive ? (
      <span className="flex w-6 justify-center">
        <PropertyValuePopover
          property={leadingProperty}
          documentId={item.document.id}
          databaseDocumentId={databaseDocumentId}
        >
          {dot}
        </PropertyValuePopover>
      </span>
    ) : (
      dot
    );
  }

  const line2Property = resolved.line2.property
    ? itemValue(item, resolved.line2.property)
    : null;
  const line2 = resolved.line2.pageText
    ? pageExcerpt(item)
    : line2Property
      ? line2Text(line2Property)
      : "";
  // A web address there opens from its link, except while the layout is being
  // edited, when the whole slot is a button.
  const line2Href =
    !editing && line2Property?.definition.type === "url"
      ? propertyUrlHref(line2Property.value)
      : null;
  const filled = (properties: DocumentProperty[]) =>
    properties
      .map((property) => itemValue(item, property))
      .filter((property) => !isBlankValue(property));
  const line3 = filled(resolved.line3);
  const trailing = filled(resolved.trailing);

  const titleText = (
    <span
      className={cn(
        "block min-w-0 truncate text-sm",
        TITLE_WEIGHT_CLASSES[resolved.titleWeight],
        checked &&
          "text-muted-foreground line-through decoration-muted-foreground/70",
      )}
    >
      {title}
    </span>
  );
  const body = (
    <>
      <SlotZone
        slot="title"
        row={row}
        showPlaceholder={false}
        empty={false}
        className="block max-w-full"
      >
        {editing ? (
          titleText
        ) : (
          <button
            type="button"
            className="block w-full rounded text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            {...databaseRowOpenTarget(item.document.id)}
            onClick={onPreview}
          >
            {titleText}
          </button>
        )}
      </SlotZone>
      <SlotZone
        slot="line2"
        row={row}
        showPlaceholder={isFirst}
        empty={!line2}
        className="mt-0.5 block w-full"
      >
        <span
          className={cn(
            "text-xs leading-relaxed whitespace-pre-line text-muted-foreground",
            LINE_CLAMP_CLASSES[resolved.line2.lines],
          )}
        >
          {line2Href ? (
            <PropertyUrlLink href={line2Href}>{line2}</PropertyUrlLink>
          ) : (
            line2
          )}
        </span>
      </SlotZone>
      <SlotZone
        slot="line3"
        row={row}
        showPlaceholder={isFirst}
        empty={line3.length === 0}
        className="mt-1 inline-flex max-w-full"
      >
        <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
          <MetaValues values={line3} interactive={!editing} />
        </span>
      </SlotZone>
      {/* On phones End sits under the title, so it's edited there too. */}
      <SlotZone
        slot="trailing"
        row={row}
        showPlaceholder={isFirst}
        empty={trailing.length === 0}
        className="mt-1 inline-flex max-w-full sm:hidden"
      >
        <span
          className={cn(
            "flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground",
            !editing && "mt-1 sm:hidden",
          )}
        >
          <MetaValues values={trailing} interactive={!editing} />
        </span>
      </SlotZone>
    </>
  );

  return (
    <div
      className={cn(
        "group flex min-h-10 items-start gap-2 border-t border-border px-1 py-1.5",
        !editing && "hover:bg-muted/40",
        context && "opacity-55",
      )}
    >
      {subItemToggle ? (
        <span className="mt-1 flex shrink-0">{subItemToggle}</span>
      ) : null}
      <SlotZone
        slot="leading"
        row={row}
        showPlaceholder={isFirst}
        empty={!leading}
        className="mt-1 shrink-0"
      >
        <span className="flex min-w-5 h-5 items-center justify-center">
          {leading}
        </span>
      </SlotZone>
      {editing ? (
        <div className="min-w-0 flex-1 px-1.5 py-0.5">{body}</div>
      ) : (
        // Only the title is the button, so web addresses in values stay links.
        <div
          className="block min-w-0 flex-1 cursor-pointer rounded px-1.5 py-0.5 hover:bg-accent/60"
          {...databaseRowOpenTarget(item.document.id)}
          onClick={openDatabaseItemOnClick(onPreview)}
        >
          {body}
        </div>
      )}
      <SlotZone
        slot="trailing"
        row={row}
        showPlaceholder={isFirst}
        empty={trailing.length === 0}
        className="mt-0.5 hidden shrink-0 sm:inline-flex"
      >
        <span className="mt-1 hidden max-w-xs min-w-0 flex-wrap items-center justify-end gap-2 text-xs text-muted-foreground sm:flex">
          <MetaValues values={trailing} interactive={!editing} />
        </span>
      </SlotZone>
      {editing ? null : actions}
    </div>
  );
}
