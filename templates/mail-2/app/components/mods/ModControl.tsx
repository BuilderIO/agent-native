import { IconCheck } from "@tabler/icons-react";

import { checkModManifest } from "../../../shared/mods";
import { cn } from "../../lib/utils";
import { Button } from "../ui/button";

export function ModControl({
  manifest,
  active = false,
  disabled = false,
  onToggle,
  unavailable,
  className,
}: {
  manifest: unknown;
  active?: boolean;
  disabled?: boolean;
  onToggle?: (() => void) | undefined;
  unavailable: string;
  className?: string;
}) {
  const check = checkModManifest(manifest);
  if (!check.ok)
    return (
      <span role="status" className="text-xs text-muted-foreground">
        {unavailable}
      </span>
    );
  const { ui } = check.manifest;
  const style = cn(
    "h-7 max-w-48 px-2 text-xs font-medium max-md:min-h-11 max-md:px-3",
    className,
  );
  if (ui.type === "Label")
    return (
      <span
        className={cn(
          "inline-flex items-center rounded-md border border-border text-muted-foreground",
          style,
        )}
      >
        <span className="truncate">{ui.label}</span>
      </span>
    );
  return (
    <Button
      type="button"
      size="sm"
      variant={active ? "secondary" : "ghost"}
      aria-pressed={active}
      disabled={disabled}
      onClick={onToggle}
      className={cn("gap-1 border", !active && "border-border", style)}
    >
      {active ? (
        <IconCheck aria-hidden="true" className="size-3.5 shrink-0" />
      ) : null}
      <span className="truncate">{active ? ui.activeLabel : ui.label}</span>
    </Button>
  );
}
