import { IconShare } from "@tabler/icons-react";

import {
  getVisibleLocalShareCommands,
  type LocalShareCommandLabels,
  type LocalShareTarget,
  type LocalSharingState,
} from "../local-sharing-state";
import { CommandMenu } from "./palette-command-menu";

export type PaletteLocalSharingResultsProps = {
  labels: LocalShareCommandLabels & { localOnly: string };
  query: string;
  conversationId?: string | null;
  draftId?: string | null;
  state: LocalSharingState;
  onSetShared: (target: LocalShareTarget, shared: boolean) => void;
  allowProviderDrafts?: boolean;
};

export function PaletteLocalSharingResults({
  labels,
  query,
  conversationId,
  draftId,
  state,
  onSetShared,
  allowProviderDrafts = false,
}: PaletteLocalSharingResultsProps) {
  const commands = getVisibleLocalShareCommands({
    query,
    ...(conversationId !== undefined ? { conversationId } : {}),
    ...(draftId !== undefined ? { draftId } : {}),
    state,
    labels,
    allowProviderDrafts,
  });

  if (commands.length === 0) return null;

  return (
    <CommandMenu.Group>
      {commands.map((command) => (
        <CommandMenu.Item
          className="mail-command-result-item mail-palette-result-row mail-palette-selected-thread-action rounded-none"
          key={command.id}
          onSelect={() => onSetShared(command.target, !command.shared)}
          value={`${query} ${command.label}`}
        >
          <span
            aria-hidden="true"
            className="mail-palette-selected-thread-action-icon"
          >
            <IconShare size={18} stroke={1.8} />
          </span>
          <span className="mail-palette-selected-thread-action-label">
            {command.label}
          </span>
        </CommandMenu.Item>
      ))}
      <p
        className="px-4 pb-2 text-xs text-muted-foreground"
        data-testid="sample-sharing-local-notice"
        role="note"
      >
        {labels.localOnly}
      </p>
    </CommandMenu.Group>
  );
}
