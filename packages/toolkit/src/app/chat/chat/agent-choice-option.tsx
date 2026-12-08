import { useT } from "@agent-native/core/client/i18n";
import { IconCheck } from "@tabler/icons-react";

import { Badge } from "../../../ui/base-ui/badge.js";
import { Item } from "../../../ui/base-ui/item.js";
import { cn } from "../../../utils.js";

export function AgentChoiceOptionButton({
  option,
  selected,
  multiSelect,
  onClick,
}: {
  option: {
    label: string;
    value: string;
    description?: string;
    preview?: string;
    recommended?: boolean;
  };
  selected: boolean;
  multiSelect?: boolean;
  onClick: () => void;
}) {
  const t = useT();
  return (
    <Item
      size="xs"
      variant={selected ? "soft" : "outline"}
      render={
        <button type="button" onClick={onClick} aria-pressed={selected} />
      }
    >
      <span
        className={cn(
          "grid size-4 place-items-center border",
          multiSelect ? "rounded-control" : "rounded-full",
          selected
            ? "border-fill-brand bg-fill-brand text-fg-on-brand"
            : "border-line-strong bg-surface-canvas",
        )}
        aria-hidden="true"
      >
        {selected && <IconCheck className="size-3" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-1.5 text-sm font-medium leading-5">
          {option.label}
          {option.recommended && (
            <Badge color="gray" variant="surface">
              {t("agentChat.guided.recommended")}
            </Badge>
          )}
        </span>
        {option.description && (
          <span className="mt-0.5 block text-xs leading-4 text-fg-muted">
            {option.description}
          </span>
        )}
        {option.preview && (
          <span className="mt-1.5 block max-h-40 overflow-auto whitespace-pre-wrap rounded border border-line bg-surface-canvas/60 px-2 py-1.5 font-mono text-[11px] leading-4 text-fg-muted">
            {option.preview}
          </span>
        )}
      </span>
    </Item>
  );
}
