import { useT } from "@agent-native/core/client/i18n";
import { useSetReviewStatus } from "@agent-native/core/client/review";
import { reportWriteFailure } from "@agent-native/core/client/write-failure";
import type { ReviewStatus } from "@agent-native/core/review";
import { Badge } from "@agent-native/toolkit/ui/base-ui/badge";
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import {
  Menu,
  MenuItem,
  MenuPopup,
  MenuTrigger,
} from "@agent-native/toolkit/ui/base-ui/menu";
import { ChevronDownIcon } from "@radix-ui/react-icons";

const REVIEW_STATUSES: ReviewStatus[] = [
  "draft",
  "in_review",
  "approved",
  "changes_requested",
];

const STATUS_COLORS = {
  draft: "gray",
  in_review: "info",
  approved: "success",
  changes_requested: "warning",
} as const satisfies Record<ReviewStatus, string>;

export interface ReviewStatusControlProps {
  designId: string;
  status?: ReviewStatus | null;
  editable?: boolean;
}

export function ReviewStatusControl({
  designId,
  status,
  editable = false,
}: ReviewStatusControlProps) {
  const t = useT();
  const setStatus = useSetReviewStatus();
  const currentStatus = status ?? "draft";
  const label = (value: ReviewStatus) => t(`review.status.${value}`);
  const badge = (
    <Badge color={STATUS_COLORS[currentStatus]} className="min-w-0 truncate">
      {label(currentStatus)}
    </Badge>
  );

  if (!editable) {
    return badge;
  }

  return (
    <Menu>
      <MenuTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="min-w-0 max-w-full"
            disabled={setStatus.isPending}
            aria-label={t("review.status.change")}
            color="gray"
          />
        }
      >
        {badge}
        <ChevronDownIcon />
      </MenuTrigger>
      <MenuPopup size="sm" align="end">
        {REVIEW_STATUSES.map((nextStatus) => (
          <MenuItem
            key={nextStatus}
            disabled={setStatus.isPending}
            onClick={() => {
              if (nextStatus === currentStatus || setStatus.isPending) return;
              setStatus.mutate(
                {
                  resourceType: "design",
                  resourceId: designId,
                  status: nextStatus,
                },
                {
                  onError: (error) =>
                    reportWriteFailure(error, {
                      label: t("review.status.saveFailed"),
                    }),
                },
              );
            }}
          >
            {label(nextStatus)}
          </MenuItem>
        ))}
      </MenuPopup>
    </Menu>
  );
}
