import {
  ContextMenuItem,
  ContextMenuShortcut,
} from "@agent-native/toolkit/ui/base-ui/context-menu";
import { Text } from "@agent-native/toolkit/ui/base-ui/text";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";

export function CanvasMenuItem({
  hidden,
  disabled,
  destructive,
  label,
  description,
  disabledReason,
  shortcut,
  onSelect,
}: {
  hidden?: boolean;
  disabled?: boolean;
  destructive?: boolean;
  label: string;
  description?: string;
  disabledReason?: string;
  shortcut?: string;
  onSelect: (event: Event) => void;
}) {
  if (hidden) return null;

  const item = (
    <ContextMenuItem
      disabled={disabled}
      onClick={(event) => onSelect(event.nativeEvent)}
      color={destructive ? "danger" : undefined}
      trailing={
        shortcut ? <ContextMenuShortcut>{shortcut}</ContextMenuShortcut> : null
      }
    >
      {description ? (
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate">{label}</span>
          <Text textStyle="caption" color="gray" truncate>
            {description}
          </Text>
        </span>
      ) : (
        <span className="flex-1 truncate">{label}</span>
      )}
    </ContextMenuItem>
  );

  if (!disabled || !disabledReason) return item;

  return (
    <Tooltip>
      <TooltipTrigger render={<span className="block" />}>
        {item}
      </TooltipTrigger>
      <TooltipPopup side="right">{disabledReason}</TooltipPopup>
    </Tooltip>
  );
}
