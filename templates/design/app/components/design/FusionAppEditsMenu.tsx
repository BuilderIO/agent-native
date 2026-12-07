import {
  useActionMutation,
  useActionQuery,
} from "@agent-native/core/client/hooks";
import { IconButton } from "@agent-native/toolkit/ui/base-ui/button";
import {
  Menu,
  MenuItem,
  MenuPopup,
  MenuTrigger,
} from "@agent-native/toolkit/ui/base-ui/menu";
import { Spinner } from "@agent-native/toolkit/ui/base-ui/spinner";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";
import { MagicWandIcon } from "@radix-ui/react-icons";
import { IconWand } from "@tabler/icons-react";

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
    <Menu>
      <Tooltip>
        <TooltipTrigger
          render={
            <MenuTrigger
              render={
                <IconButton
                  variant="ghost"
                  color="gray"
                  className="design-focus-ring relative shrink-0"
                  aria-label={
                    "Queued edits" /* i18n-copy-ignore: flag-gated full-app copy stays English; i18n-ignore */
                  }
                />
              }
            />
          }
        >
          {applying ? <Spinner /> : <MagicWandIcon aria-hidden="true" />}
          <span
            aria-hidden="true"
            className="absolute end-0.5 top-0.5 size-1.5 rounded-full bg-primary"
          />
        </TooltipTrigger>
        <TooltipPopup>
          {
            "Queued edits" /* i18n-copy-ignore: flag-gated full-app copy stays English; i18n-ignore */
          }
        </TooltipPopup>
      </Tooltip>
      <MenuPopup
        size="sm"
        align="end"
        sideOffset={8}
        className="z-[100010] w-56"
      >
        <MenuItem
          disabled={applying}
          leading={applying ? <Spinner /> : <IconWand />}
          onClick={() =>
            applyEditsMutation.mutate(
              { designId },
              { onError: (error) => void reportLimit(error) },
            )
          }
        >
          {
            `Apply ${pendingCount} queued edit${pendingCount === 1 ? "" : "s"}` /* i18n-copy-ignore: flag-gated full-app copy stays English; i18n-ignore */
          }
        </MenuItem>
      </MenuPopup>
    </Menu>
  );
}
