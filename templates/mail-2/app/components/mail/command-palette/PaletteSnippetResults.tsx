import { IconBraces } from "@tabler/icons-react";

import {
  getVisiblePaletteSnippets,
  isPaletteSnippetListQuery,
  type PaletteSnippet,
} from "../command-palette-state";
import { CommandMenu } from "./palette-command-menu";

export type PaletteSnippetResultsProps = {
  actionLabel: string;
  /** Shown when the picker is asked for the saved list and there is none. */
  emptyLabel?: string | undefined;
  onSelectSnippet: (snippet: PaletteSnippet) => void;
  query: string;
  snippets: readonly PaletteSnippet[];
};

export function snippetPreview(body: string) {
  return Array.from(body.replace(/\s+/g, " ").trim()).slice(0, 120).join("");
}

export function PaletteSnippetResults({
  actionLabel,
  emptyLabel,
  onSelectSnippet,
  query,
  snippets,
}: PaletteSnippetResultsProps) {
  const matches = getVisiblePaletteSnippets(snippets, query, actionLabel);
  if (matches.length === 0) {
    if (!emptyLabel || !isPaletteSnippetListQuery(query, actionLabel))
      return null;
    return (
      // Not a Group: cmdk hides a group that has no selectable item.
      <p
        className="mail-palette-snippet-empty px-9 py-4 text-sm text-muted-foreground"
        role="status"
      >
        {emptyLabel}
      </p>
    );
  }

  return (
    <CommandMenu.Group heading={actionLabel}>
      {matches.map((snippet) => (
        <CommandMenu.Item
          className="mail-command-result-item mail-palette-result-row mail-palette-selected-thread-action"
          key={snippet.id}
          onSelect={() => onSelectSnippet(snippet)}
          value={[actionLabel, snippet.name, snippet.body].join(" ")}
        >
          <span className="mail-palette-selected-thread-action-icon">
            <IconBraces aria-hidden="true" size={18} />
          </span>
          <span className="mail-palette-selected-thread-action-label">
            {snippet.name}
          </span>
          <span className="ms-2 min-w-0 flex-1 truncate text-xs text-muted-foreground">
            {snippetPreview(snippet.body)}
          </span>
        </CommandMenu.Item>
      ))}
    </CommandMenu.Group>
  );
}
