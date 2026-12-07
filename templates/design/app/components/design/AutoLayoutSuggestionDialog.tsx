import { useT } from "@agent-native/core/client/i18n";
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import {
  Callout,
  CalloutIcon,
  CalloutText,
} from "@agent-native/toolkit/ui/base-ui/callout";
import { Card } from "@agent-native/toolkit/ui/base-ui/card";
import {
  DataList,
  DataListItem,
  DataListLabel,
  DataListValue,
} from "@agent-native/toolkit/ui/base-ui/data-list";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPopup,
  DialogTitle,
} from "@agent-native/toolkit/ui/base-ui/dialog";
import {
  IconAlertTriangle,
  IconLayoutColumns,
  IconLayoutRows,
} from "@tabler/icons-react";
import type { ReactNode } from "react";

import type { AutoLayoutSuggestion } from "../../pages/design-editor/auto-layout-suggestion";

export interface AutoLayoutSuggestionDialogProps {
  open: boolean;
  suggestion: AutoLayoutSuggestion | null;
  onOpenChange: (open: boolean) => void;
  onApply: () => void;
}

export function AutoLayoutSuggestionDialog({
  open,
  suggestion,
  onOpenChange,
  onApply,
}: AutoLayoutSuggestionDialogProps) {
  const t = useT();
  const DirectionIcon =
    suggestion?.direction === "row" ? IconLayoutRows : IconLayoutColumns;
  const warningLabels = suggestion?.warnings.map((warning) =>
    t(`designEditor.autoLayoutSuggestion.warnings.${warning}`),
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPopup>
        <DialogHeader>
          <DialogTitle>
            {t("designEditor.autoLayoutSuggestion.title")}
          </DialogTitle>
          <DialogDescription>
            {t("designEditor.autoLayoutSuggestion.description")}
          </DialogDescription>
        </DialogHeader>

        {suggestion ? (
          <div className="flex flex-col gap-4">
            <Card
              aria-label={t("designEditor.autoLayoutSuggestion.preview")}
              className="grid place-items-center overflow-hidden bg-surface-sunken"
            >
              <div
                className="flex max-w-full border-2 border-dashed border-fill-brand bg-surface-app p-3"
                style={{
                  flexDirection: suggestion.direction,
                  gap: Math.min(24, Math.max(4, suggestion.gap / 2)),
                  alignItems: suggestion.alignItems,
                  justifyContent: suggestion.justifyContent,
                }}
              >
                {suggestion.orderedChildIds.map((id, index) => (
                  <div
                    key={id}
                    className="grid min-h-7 min-w-10 place-items-center bg-fill-brand-subtle px-2 type-label text-fg"
                  >
                    {index + 1}
                  </div>
                ))}
              </div>
            </Card>

            <DataList orientation="vertical" className="grid grid-cols-2">
              <PreviewValue
                label={t("editPanel.labels.direction")}
                value={t(`editPanel.flexDirections.${suggestion.direction}`)}
                icon={<DirectionIcon />}
              />
              <PreviewValue
                label={t("editPanel.labels.gap")}
                value={`${suggestion.gap}px`}
              />
              <PreviewValue
                label={t("editPanel.labels.padding")}
                value={`${suggestion.padding.top} / ${suggestion.padding.right} / ${suggestion.padding.bottom} / ${suggestion.padding.left}`}
              />
              <PreviewValue
                label={t("designEditor.autoLayoutSuggestion.sizing")}
                value={`${t(`designEditor.autoLayoutSuggestion.${suggestion.horizontalSizing}`)} × ${t(`designEditor.autoLayoutSuggestion.${suggestion.verticalSizing}`)}`}
              />
              <PreviewValue
                label={t("editPanel.labels.align")}
                value={suggestion.alignItems}
              />
              <PreviewValue
                label={t("editPanel.labels.order")}
                value={suggestion.orderedChildIds
                  .map((_, index) => index + 1)
                  .join(" → ")}
              />
            </DataList>

            {warningLabels && warningLabels.length > 0 ? (
              <Callout color="warning">
                <CalloutIcon>
                  <IconAlertTriangle />
                </CalloutIcon>
                <CalloutText>{warningLabels.join(" ")}</CalloutText>
              </Callout>
            ) : null}
          </div>
        ) : null}

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            color="gray"
          >
            {t("designEditor.autoLayoutSuggestion.cancel")}
          </Button>
          <Button disabled={!suggestion?.safeToApply} onClick={onApply}>
            {t("designEditor.autoLayoutSuggestion.apply")}
          </Button>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}

function PreviewValue({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon?: ReactNode;
}) {
  return (
    <DataListItem>
      <DataListLabel>{label}</DataListLabel>
      <DataListValue className="flex items-center gap-1 min-w-0">
        {icon}
        <span className="truncate">{value}</span>
      </DataListValue>
    </DataListItem>
  );
}
