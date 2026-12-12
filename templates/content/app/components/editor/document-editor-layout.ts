import { cn } from "@/lib/utils";

// The page editor's column geometry. The loading placeholders use the same
// classes so the title and body hold still when the editor replaces them.

// Prose margins follow the page column's own width, not the window's, so a
// docked agent panel or comment lane narrows them with the column. The editor
// and its placeholder both mark that column with this container.
export const DOCUMENT_EDITOR_COLUMN_CONTAINER_CLASS_NAME = "@container/page";

export function documentEditorTitleRegionClassName(
  hasDatabase: boolean,
  host: "page" | "preview" = "page",
  fullWidth = false,
) {
  if (host === "preview") {
    return hasDatabase
      ? "shrink-0 w-full max-w-none px-4 pb-2 pt-16 sm:px-6 sm:pt-8 group/title"
      : "shrink-0 mx-auto w-full max-w-3xl px-4 pb-3 pt-16 @min-[40rem]/page:px-6 sm:pt-8 group/title";
  }
  if (hasDatabase) {
    return cn(
      "shrink-0 w-full max-w-none px-4 pt-3 pb-2 sm:px-8 sm:pt-7 lg:px-10 group/title",
    );
  }

  return cn(
    "shrink-0 w-full mx-auto px-4 pt-3 sm:pt-14 @min-[40rem]/page:px-8 @min-[48rem]/page:px-16 md:pt-16 group/title",
    fullWidth ? "max-w-none" : "max-w-3xl",
    "pb-8",
  );
}

export function documentEditorIconRowClassName(
  host: "page" | "preview" = "page",
) {
  return host === "preview" ? "mb-1 sm:min-h-8" : "mb-1";
}

export const DOCUMENT_EDITOR_ADD_ICON_ROW_CLASS_NAME =
  "[@media(hover:none)]:mb-0 [@media(hover:none)]:max-h-0 [@media(hover:none)]:overflow-hidden [@media(hover:none)]:transition-[max-height,margin] [@media(hover:none)]:delay-200 [@media(hover:none)]:group-focus-within/title:mb-1 [@media(hover:none)]:group-focus-within/title:max-h-10 [@media(hover:none)]:group-focus-within/title:delay-0 [@media(hover:none)]:has-[[aria-expanded=true]]:mb-1 [@media(hover:none)]:has-[[aria-expanded=true]]:max-h-10 [@media(hover:none)]:has-[[aria-expanded=true]]:delay-0 [@media(hover:none)]:has-[[data-document-backlink-count]]:mb-1 [@media(hover:none)]:has-[[data-document-backlink-count]]:max-h-10 [@media(hover:none)]:[&_button]:opacity-100";

// The size class sets the line height. The title textarea grows to its
// `scrollHeight`, which at 36px includes about 2px of Inter's descent below
// the 40px line; the 2px bottom padding holds that space in both the textarea
// and the placeholder, so each is 42px tall.
export const DOCUMENT_EDITOR_TITLE_CLASS_NAME =
  "block w-full break-words p-0 font-bold text-foreground";

export const DOCUMENT_EDITOR_PAGE_TITLE_SIZE_CLASS_NAME =
  "text-3xl md:text-4xl md:pb-0.5";

export const DOCUMENT_EDITOR_DATABASE_TITLE_SIZE_CLASS_NAME = "text-3xl";

export function documentEditorDatabaseRegionClassName() {
  return "shrink-0 min-w-0 w-full max-w-none px-4 pb-8 sm:px-8 lg:px-10";
}

export function documentEditorBodyClassName(
  host: "page" | "preview",
  fullWidth = false,
) {
  return cn(
    "mx-auto w-full flex-1 cursor-text px-4",
    fullWidth && host === "page" ? "max-w-none" : "max-w-3xl",
    host === "preview"
      ? "pb-10 @min-[40rem]/page:px-6"
      : "pb-16 @min-[40rem]/page:px-8 @min-[48rem]/page:px-16",
  );
}

// What sits above the title: the page icon (56px), the "Add icon" button an
// editor sees on a page without one (28px), or nothing for a reader.
export type DocumentEditorIconRow = "icon" | "add" | "none";

// What sits below the title: a page body; a page body beside the review margin
// its open comments and suggestions hold open; or a collection, whose tabs row
// may sit above a row of the view's sorts and filters.
export type DocumentEditorShape =
  | "page"
  | "review"
  | "database"
  | "database-constrained";

// The review margin opens only when the page column is at least this wide.
export const DOCUMENT_EDITOR_INLINE_REVIEW_MIN_WIDTH = 1088;
