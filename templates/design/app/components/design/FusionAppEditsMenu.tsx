import {
  useActionMutation,
  useActionQuery,
} from "@agent-native/core/client/hooks";
import { MagicWandIcon } from "@radix-ui/react-icons";
import { IconWand } from "@tabler/icons-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Spinner } from "@/components/ui/spinner";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useReportAnStudioLimit } from "@/lib/an-studio-limit";

const EDITS_REFETCH_INTERVAL_MS = 10000;

export interface FusionAppEditsMenuProps {
  designId: string;
}

interface FusionEditsResult {
  pendingCount: number;
}

export function FusionAppEditsMenu({ designId }: FusionAppEditsMenuProps) {
  const reportLimit = useReportAnStudioLimit();
  const applyEditsMutation = useActionMutation("apply-builder-edits");
  const { data: editsData } = useActionQuery<FusionEditsResult>(
    "list-builder-edits",
    { designId, status: "pending" },
    { refetchInterval: EDITS_REFETCH_INTERVAL_MS },
  );
  const pendingCount = editsData?.pendingCount ?? 0;
  if (pendingCount === 0) return null;

  const applying = applyEditsMutation.isPending;

  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon-xs"
              className="design-focus-ring relative shrink-0 cursor-pointer text-foreground hover:bg-accent hover:text-foreground [&_svg]:size-[var(--design-icon-size)]"
              aria-label={
                "Queued edits" /* i18n-copy-ignore: flag-gated full-app copy stays English; i18n-ignore */
              }
            >
              {applying ? (
                <Spinner className="design-ui-icon" />
              ) : (
                <MagicWandIcon className="design-ui-icon" aria-hidden="true" />
              )}
              <span
                aria-hidden="true"
                className="absolute end-0.5 top-0.5 size-1.5 rounded-full bg-primary"
              />
            </Button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent>
          {
            "Queued edits" /* i18n-copy-ignore: flag-gated full-app copy stays English; i18n-ignore */
          }
        </TooltipContent>
      </Tooltip>
      <DropdownMenuContent
        align="end"
        sideOffset={8}
        className="design-editor-app-menu-content z-[100010] w-56"
      >
        <DropdownMenuItem
          disabled={applying}
          onSelect={() =>
            applyEditsMutation.mutate(
              { designId },
              { onError: (error) => void reportLimit(error) },
            )
          }
        >
          {applying ? <Spinner /> : <IconWand className="size-4" />}
          {
            `Apply ${pendingCount} queued edit${pendingCount === 1 ? "" : "s"}` /* i18n-copy-ignore: flag-gated full-app copy stays English; i18n-ignore */
          }
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
