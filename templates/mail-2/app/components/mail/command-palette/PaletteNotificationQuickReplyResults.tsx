import { IconBellRinging } from "@tabler/icons-react";

import {
  isLocalNotificationQuickReplyQuery,
  type LocalNotificationPlatform,
} from "../local-notification-reply-state";
import { CommandMenu } from "./palette-command-menu";

export type PaletteNotificationQuickReplyLabels = {
  ios: string;
  android: string;
};

export type PaletteNotificationQuickReplyResultsProps = {
  labels: PaletteNotificationQuickReplyLabels;
  onOpenNotification: (platform: LocalNotificationPlatform) => void;
  query: string;
};

export function PaletteNotificationQuickReplyResults({
  labels,
  onOpenNotification,
  query,
}: PaletteNotificationQuickReplyResultsProps) {
  if (!isLocalNotificationQuickReplyQuery(query)) return null;

  return (
    <CommandMenu.Group>
      {(["ios", "android"] as const).map((platform) => (
        <CommandMenu.Item
          className="mail-command-result-item mail-palette-result-row mail-palette-selected-thread-action rounded-none"
          key={platform}
          onSelect={() => onOpenNotification(platform)}
          value={`${query} ${labels[platform]}`}
        >
          <span
            aria-hidden="true"
            className="mail-palette-selected-thread-action-icon"
          >
            <IconBellRinging size={18} stroke={1.8} />
          </span>
          <span className="mail-palette-selected-thread-action-label">
            {labels[platform]}
          </span>
        </CommandMenu.Item>
      ))}
    </CommandMenu.Group>
  );
}
