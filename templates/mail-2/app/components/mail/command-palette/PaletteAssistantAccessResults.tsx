import { IconMessageCircle } from "@tabler/icons-react";

import { CommandItem as CommandItemPrimitive } from "../../ui/command";
import {
  getAssistantAccessCommand,
  type AssistantAccessPlatform,
  type LocalAssistantAccessState,
} from "../assistant-access-state";
import { CommandMenu } from "./palette-command-menu";

export type PaletteAssistantAccessLabels = {
  activate: string;
  deactivate: string;
  desktopGuidance: string;
  sampleOnly: string;
};

export type PaletteAssistantAccessResultsProps = {
  labels: PaletteAssistantAccessLabels;
  onSetEnabled: (enabled: boolean) => void;
  platform: AssistantAccessPlatform;
  query: string;
  state: LocalAssistantAccessState;
};

export function PaletteAssistantAccessResults({
  labels,
  onSetEnabled,
  platform,
  query,
  state,
}: PaletteAssistantAccessResultsProps) {
  const command = getAssistantAccessCommand(query, platform, state);
  if (!command) return null;

  const isGuidance = command === "desktop-guidance";
  const isDisabled = isGuidance;
  const label = state.enabled ? labels.deactivate : labels.activate;

  return (
    <CommandMenu.Group>
      {isDisabled ? (
        <CommandItemPrimitive
          className="mail-command-result-item mail-palette-result-row mail-palette-selected-thread-action rounded-none"
          disabled
          value={query + " " + label}
        >
          <span
            aria-hidden="true"
            className="mail-palette-selected-thread-action-icon"
          >
            <IconMessageCircle size={18} stroke={1.8} />
          </span>
          <span className="mail-palette-selected-thread-action-label">
            {label}
          </span>
        </CommandItemPrimitive>
      ) : (
        <CommandMenu.Item
          className="mail-command-result-item mail-palette-result-row mail-palette-selected-thread-action rounded-none"
          onSelect={() => onSetEnabled(!state.enabled)}
          value={query + " " + label}
        >
          <span
            aria-hidden="true"
            className="mail-palette-selected-thread-action-icon"
          >
            <IconMessageCircle size={18} stroke={1.8} />
          </span>
          <span className="mail-palette-selected-thread-action-label">
            {label}
          </span>
        </CommandMenu.Item>
      )}
      {isGuidance ? (
        <p
          className="px-4 pb-2 text-xs text-muted-foreground"
          data-testid="assistant-access-desktop-guidance"
          role="status"
        >
          {labels.desktopGuidance}
        </p>
      ) : (
        <p
          className="px-4 pb-2 text-xs text-muted-foreground"
          data-testid="assistant-access-sample-only"
          role="note"
        >
          {labels.sampleOnly}
        </p>
      )}
    </CommandMenu.Group>
  );
}
