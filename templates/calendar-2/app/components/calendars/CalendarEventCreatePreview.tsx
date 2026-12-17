import { useT } from "@agent-native/core/client/i18n";
import { Skeleton } from "@/components/ui/skeleton";
import { EVENT_TITLE_MAX_LENGTH } from "@shared/event-title";

import { Button, Input } from "@/components/house/forms";

export function CalendarEventCreatePreview({
  title,
  onTitleChange,
  onConfirm,
  onCancel,
}: {
  title: string;
  onTitleChange: (title: string) => void;
  onConfirm?: (title: string) => void;
  onCancel?: () => void;
}) {
  const t = useT();
  return (
    <div className="calendar-event-editor">
      <div
        className="calendar-event-editor-form"
        data-testid="calendar-event-create-preview"
      >
        <div className="calendar-event-editor-skeleton-header">
          <Skeleton
            className="calendar-event-editor-skeleton-kind"
            aria-hidden="true"
          />
          {onConfirm ? (
            <div className="calendar-event-editor-header-commit">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onCancel}
              >
                {t("calendarStudio.cancel")}
              </Button>
              <Button type="button" size="sm" onClick={() => onConfirm(title)}>
                {t("calendarStudio.create")}
              </Button>
            </div>
          ) : (
            <Skeleton
              className="calendar-event-editor-skeleton-actions"
              aria-hidden="true"
            />
          )}
        </div>
        <div className="calendar-event-editor-title-wrap">
          <Input
            autoFocus
            className="calendar-event-editor-title"
            aria-label={t("calendarStudio.title")}
            placeholder={t("calendarStudio.createTitlePlaceholder")}
            value={title}
            maxLength={EVENT_TITLE_MAX_LENGTH}
            onKeyDown={(event) => {
              if (
                !onConfirm ||
                event.key !== "Enter" ||
                event.shiftKey ||
                event.nativeEvent.isComposing ||
                event.nativeEvent.keyCode === 229
              )
                return;
              event.preventDefault();
              if (!event.repeat) onConfirm(event.currentTarget.value);
            }}
            onChange={(event) => onTitleChange(event.target.value)}
          />
        </div>
        <Skeleton
          className="calendar-event-editor-skeleton-row"
          aria-hidden="true"
        />
        <Skeleton
          className="calendar-event-editor-skeleton-row is-short"
          aria-hidden="true"
        />
        <Skeleton
          className="calendar-event-editor-skeleton-description"
          aria-hidden="true"
        />
      </div>
    </div>
  );
}
