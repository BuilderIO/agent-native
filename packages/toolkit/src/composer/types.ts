export interface FileResult {
  path: string;
  name: string;
  source: "codebase" | "resource";
  type: "file" | "folder";
}

export interface SkillResult {
  name: string;
  description?: string;
  /** The skill's `argument-hint`, such as `[issue-number]`. */
  argumentHint?: string;
  path: string;
  source: "codebase" | "resource";
}

export type MentionItemMedia =
  | {
      type: "text";
      text: string;
      backgroundColor?: string;
    }
  | {
      type: "image";
      src: string;
      fit?: "contain" | "cover";
      backgroundColor?: string;
    }
  | { type: "none" };

export interface MentionItem {
  id: string;
  label: string;
  /** Label stored in the inserted reference when it differs from the menu row. */
  referenceLabel?: string;
  /** Exact case-insensitive names that may commit this item with Space. */
  aliases?: string[];
  /** Replace the existing inline reference of this type instead of adding another. */
  replaceExisting?: boolean;
  description?: string;
  icon?: string;
  media?: MentionItemMedia;
  source: string;
  refType: string;
  refPath?: string;
  refId?: string;
  section?: string;
  slotKey?: string;
  slotLabel?: string;
  metadata?: Record<string, unknown>;
  clearsSlots?: string[];
  relatedReferences?: MentionReferenceInsert[];
}

/** Opt-in tweaks to the @ popover for a host that supplies its own items. */
export interface MentionPopoverOptions {
  /** Draw the host's own sections before the default search's sections. */
  hostSectionsFirst?: boolean;
  /** Shows at most this many rows in each section. */
  maxRowsPerSection?: number;
  /** Shows the move / pick / close keys under the list. */
  showKeyHints?: boolean;
  /** Popover width in px; defaults to the composer's width. */
  width?: number;
  /**
   * Picks and orders the host's items for a query. Defaults to
   * case-insensitive substring matching with an exact name first.
   */
  matchItems?: (items: MentionItem[], query: string) => MentionItem[];
  /** Drops a default-search item, such as an agent the host already lists as its own item. */
  hideDefaultItem?: (item: MentionItem) => boolean;
}

export interface Reference {
  type: "file" | "skill" | "mention" | "agent" | "custom-agent";
  path: string;
  name: string;
  source: string;
  refType?: string;
  refId?: string;
  slotKey?: string;
  slotLabel?: string;
  metadata?: Record<string, unknown>;
}

export interface MentionReferenceInsert {
  label: string;
  icon?: string;
  media?: MentionItemMedia;
  source?: string;
  refType: string;
  refId?: string | null;
  refPath?: string | null;
  slotKey?: string;
  slotLabel?: string;
  metadata?: Record<string, unknown>;
  clearsSlots?: string[];
  relatedReferences?: MentionReferenceInsert[];
}

export interface SlashCommand {
  name: string;
  description: string;
  icon?: string;
}

export type ComposerMode = "skill" | "job" | "automation" | "extension";

export type AgentComposerLayoutVariant = "default" | "compact" | "hero";
