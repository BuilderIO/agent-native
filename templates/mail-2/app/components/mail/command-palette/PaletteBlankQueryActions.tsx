import { IconBraces, IconCheck, IconTrash } from "@tabler/icons-react";

import { CommandItem as CommandItemPrimitive } from "../../ui/command";
import { CommandMenu } from "./palette-command-menu";

export type PaletteBlankQueryLabels = {
  createSnippet: string;
  createSnippetFromDraft: string;
  discardDraft: string;
  markNotDone: string;
  useSnippet: string;
};

export function PaletteBlankQueryActions({
  labels,
  onUseSnippet,
  onCreateSnippet,
  onCreateSnippetFromDraft,
}: {
  labels: PaletteBlankQueryLabels;
  onUseSnippet: () => void;
  /** Opens the snippet form; absent while snippets cannot be written. */
  onCreateSnippet?: (() => void) | null;
  onCreateSnippetFromDraft?: (() => void) | null;
}) {
  const actions = [
    {
      id: "palette:discard-draft",
      label: labels.discardDraft,
      Icon: IconTrash,
      shortcuts: ["⌘", "shift", ","],
    },
    {
      id: "palette:use-snippet",
      label: labels.useSnippet,
      Icon: IconBraces,
      shortcuts: ["⌘", ";"],
      onSelect: onUseSnippet,
    },
    {
      id: "palette:create-snippet",
      label: labels.createSnippet,
      Icon: IconBraces,
      ...(onCreateSnippet ? { onSelect: onCreateSnippet } : {}),
    },
    {
      id: "palette:create-snippet-from-draft",
      label: labels.createSnippetFromDraft,
      Icon: IconBraces,
      ...(onCreateSnippetFromDraft
        ? { onSelect: onCreateSnippetFromDraft }
        : {}),
    },
    {
      id: "palette:mark-not-done",
      label: labels.markNotDone,
      Icon: IconCheck,
      shortcuts: ["shift", "E"],
    },
  ] as const;

  return (
    <div className="mail-palette-selected-thread-actions mail-palette-blank-query-actions">
      <CommandMenu.Group>
        {actions.map((action) => {
          const Icon = action.Icon;
          const className =
            "mail-command-result-item mail-palette-result-row mail-palette-selected-thread-action mail-palette-candidate-item rounded-none";
          const content = (
            <>
              <span className="mail-palette-selected-thread-action-icon">
                <Icon
                  aria-hidden="true"
                  size={action.id === "palette:mark-not-done" ? 24 : 18}
                  stroke={action.id === "palette:mark-not-done" ? 2 : 1.8}
                />
              </span>
              <span className="mail-palette-selected-thread-action-label">
                {action.label}
              </span>
              {"shortcuts" in action ? (
                <CommandMenu.Shortcut className="mail-palette-selected-thread-shortcuts text-inherit tracking-normal">
                  {action.shortcuts.map((shortcut) => (
                    <kbd key={shortcut}>
                      <span className="mail-palette-key-inner">{shortcut}</span>
                    </kbd>
                  ))}
                </CommandMenu.Shortcut>
              ) : null}
            </>
          );

          return "onSelect" in action ? (
            <CommandMenu.Item
              className={className}
              key={action.id}
              onSelect={action.onSelect}
              value={action.label}
            >
              {content}
            </CommandMenu.Item>
          ) : (
            <CommandItemPrimitive
              className={className}
              data-mail-command-id={action.id}
              disabled
              key={action.id}
              value={action.label}
            >
              {content}
            </CommandItemPrimitive>
          );
        })}
      </CommandMenu.Group>
    </div>
  );
}
