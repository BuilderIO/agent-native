import { useActionMutation } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import type { PendingChange } from "@shared/pending-changes";
import { IconX } from "@tabler/icons-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Spinner } from "@/components/ui/spinner";
import type { PendingChangesState } from "@/pages/design-editor/use-pending-changes";

export interface BuildMenuProps {
  designId: string;
  pending: PendingChangesState;
  triggerClassName?: string;
}

function elementTag(html: string): string {
  return /^<([a-z][a-z0-9-]*)/i.exec(html)?.[1] ?? "";
}

export function BuildMenu({
  designId,
  pending,
  triggerClassName,
}: BuildMenuProps) {
  const t = useT();
  const build = useActionMutation("build-frame-changes");
  const runBuild = () =>
    build.mutate(
      { designId },
      {
        onSuccess: () => toast.success(t("designEditor.build.finished")),
        onError: (error) => toast.error(error.message),
      },
    );
  const dismiss = (change: PendingChange) => {
    if (!pending.dismiss(change))
      toast.error(t("designEditor.build.cannotDismiss"));
  };
  const label = (change: PendingChange) =>
    change.property === "text"
      ? t("designEditor.build.text")
      : change.property === "add"
        ? t("designEditor.build.added")
        : change.property === "remove"
          ? t("designEditor.build.removed")
          : change.property;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          size="sm"
          className={triggerClassName}
          data-testid="design-build-menu-trigger"
        >
          {t("designEditor.build.trigger")}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={8}
        className="z-[100010] max-h-80 w-80 overflow-y-auto p-1"
      >
        {pending.status === "error" ? (
          <p className="px-2 py-1.5 text-xs text-destructive" role="alert">
            {t("designEditor.build.loadError")}
          </p>
        ) : null}
        <ul>
          {pending.changes.map((change) => (
            <li
              key={`${change.frameId}:${change.nodeId}:${change.property}`}
              className="flex items-center gap-2 rounded-sm px-2 py-1.5 text-xs hover:bg-accent"
            >
              <span className="w-16 shrink-0 truncate text-muted-foreground">
                {label(change)}
              </span>
              <span className="min-w-0 flex-1 truncate">
                {change.property === "add" || change.property === "remove" ? (
                  elementTag(
                    change.property === "add" ? change.after : change.before,
                  )
                ) : (
                  <>
                    <span className="text-muted-foreground line-through">
                      {change.before}
                    </span>
                    {" → "}
                    {change.after}
                  </>
                )}
              </span>
              <Button
                variant="ghost"
                size="icon-xs"
                className="shrink-0"
                aria-label={t("designEditor.build.dismiss")}
                onClick={() => dismiss(change)}
              >
                <IconX className="size-3" />
              </Button>
            </li>
          ))}
        </ul>
        {pending.truncated ? (
          <p className="px-2 py-1.5 text-xs text-muted-foreground">
            {t("designEditor.build.truncated")}
          </p>
        ) : null}
        <div className="flex justify-end border-t border-border p-1 pt-2">
          <Button
            size="sm"
            disabled={build.isPending || pending.changes.length === 0}
            onClick={runBuild}
          >
            {build.isPending ? <Spinner /> : null}
            {t("designEditor.build.run")}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
