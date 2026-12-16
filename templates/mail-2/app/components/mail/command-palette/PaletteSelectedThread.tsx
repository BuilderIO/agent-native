import { IconArrowsMove, IconBolt, IconCheck } from "@tabler/icons-react";
import type { ReactNode } from "react";

import { CommandItem as CommandItemPrimitive } from "../../ui/command";
import type { InboxThreadItem } from "../types";
import { CommandMenu } from "./palette-command-menu";

import "./palette-results.css";

export type PaletteSelectedThreadAction = {
  id: string;
  label: string;
  icon: ReactNode;
  disabled?: boolean;
  shortcuts?: readonly string[];
  onSelect?: () => void;
};

export function sampleMarkNotDoneAction(
  label: string,
  threadId: string,
  isArchived: boolean,
  updateThreadTriage: (
    patch: { isArchived: boolean },
    threadId: string,
  ) => void,
  close: () => void,
): PaletteSelectedThreadAction {
  return {
    id: isArchived ? "thread:mark-not-done" : "thread:mark-done",
    label,
    icon: <IconCheck aria-hidden="true" size={16} />,
    shortcuts: isArchived ? ["Shift", "E"] : ["E"],
    onSelect: () => {
      updateThreadTriage({ isArchived: !isArchived }, threadId);
      close();
    },
  };
}

export function sampleMoveThreadAction(
  label: string,
  thread: InboxThreadItem,
  openMoveDialog: (thread: InboxThreadItem) => void,
  close: () => void,
): PaletteSelectedThreadAction {
  return {
    id: "thread:move",
    label,
    icon: <IconArrowsMove aria-hidden="true" size={16} />,
    shortcuts: ["V"],
    onSelect: () => {
      openMoveDialog(thread);
      close();
    },
  };
}

export function PaletteCommandHeader({
  title,
  productName = false,
  icon: Icon = IconBolt,
}: {
  title: string;
  productName?: boolean;
  icon?: typeof IconBolt;
}) {
  return (
    <div className="mail-palette-command-header">
      <Icon aria-hidden="true" size={18} stroke={1.8} />
      <div data-scoring-mask={productName ? "product-name" : undefined}>
        {title}
      </div>
    </div>
  );
}

export const PaletteSelectedThreadHeader = PaletteCommandHeader;

export function PaletteSelectedThreadActions({
  actions,
}: {
  actions: readonly PaletteSelectedThreadAction[];
}) {
  return (
    <div className="mail-palette-selected-thread-actions">
      <CommandMenu.Group>
        {actions.map((action) => {
          const className =
            "mail-command-result-item mail-palette-result-row mail-palette-selected-thread-action";
          const shortcut =
            action.shortcuts?.length === 1 && action.shortcuts[0]?.length === 1
              ? action.shortcuts[0].toLocaleLowerCase()
              : undefined;
          const content = (
            <>
              <span
                aria-hidden="true"
                className="mail-palette-selected-thread-action-icon"
              >
                {action.icon}
              </span>
              <span className="mail-palette-selected-thread-action-label">
                {action.label}
              </span>
              {action.shortcuts?.length ? (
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

          return action.disabled || !action.onSelect ? (
            <CommandItemPrimitive
              className={className}
              {...(action.disabled !== undefined
                ? { disabled: action.disabled }
                : {})}
              key={action.id}
              {...(!action.disabled && action.onSelect
                ? { onSelect: action.onSelect }
                : {})}
              {...(shortcut ? { "data-mail-command-shortcut": shortcut } : {})}
              value={action.label}
            >
              {content}
            </CommandItemPrimitive>
          ) : (
            <CommandMenu.Item
              className={className}
              key={action.id}
              onSelect={action.onSelect}
              {...(shortcut ? { "data-mail-command-shortcut": shortcut } : {})}
              value={action.label}
            >
              {content}
            </CommandMenu.Item>
          );
        })}
      </CommandMenu.Group>
    </div>
  );
}
