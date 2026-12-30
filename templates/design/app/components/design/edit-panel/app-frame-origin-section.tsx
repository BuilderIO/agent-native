import { useFormatters, useT } from "@agent-native/core/client/i18n";
import { Button, IconButton } from "@agent-native/toolkit/ui/base-ui/button";
import { Text } from "@agent-native/toolkit/ui/base-ui/text";
import {
  ChatBubbleIcon,
  CursorArrowIcon,
  TrashIcon,
} from "@radix-ui/react-icons";

import { PanelSection } from "./panel-primitives";

export interface AppFrameOrigin {
  page: string;
  live?: boolean;
  differs?: { name: string; count: number; leftOut?: boolean }[];
  width?: number;
  capturedAt?: string;
  onAskAgent?: () => void;
  onOpenInInteract?: () => void;
  onMakeCopy?: () => void;
  onDelete?: () => void;
}

const BUTTON_CLASS = "min-w-0 flex-1";

export function AppFrameOriginSection({ origin }: { origin: AppFrameOrigin }) {
  const t = useT();
  const { formatDate } = useFormatters();
  const details = [
    origin.live ? t("designEditor.liveFrame.inspectorBody") : null,
    origin.width === undefined
      ? null
      : t("designEditor.interactCapture.originWidth", { width: origin.width }),
    origin.capturedAt
      ? `${t("designEditor.liveFrame.made")} ${formatDate(origin.capturedAt, {
          dateStyle: "medium",
          timeStyle: "short",
        })}`
      : null,
  ].filter((detail) => detail !== null);
  return (
    <PanelSection
      title={t(
        origin.live
          ? "designEditor.liveFrame.inspectorTitle"
          : "designEditor.liveFrame.copyOf",
        { route: origin.page },
      )}
    >
      <div data-app-frame-origin className="flex flex-col gap-2">
        <div className="flex flex-col gap-0.5">
          {details.map((detail) => (
            <Text
              key={detail}
              as="p"
              textStyle="caption"
              truncate
              title={detail}
            >
              {detail}
            </Text>
          ))}
        </div>
        {origin.differs?.length ? (
          <div className="flex flex-col gap-0.5">
            <Text as="p" textStyle="caption" weight="medium">
              {t("designEditor.liveFrame.differs")}
            </Text>
            {origin.differs.map((place, index) => (
              <Text
                key={index}
                as="p"
                textStyle="caption"
                truncate
                title={place.name}
              >
                {`${place.name} · ${place.count}`}
                {place.leftOut
                  ? ` · ${t("designEditor.liveFrame.leftOut")}`
                  : ""}
              </Text>
            ))}
          </div>
        ) : null}
        <div className="flex min-w-0 gap-1">
          {origin.onMakeCopy ? (
            <Button
              type="button"
              size="sm"
              className={BUTTON_CLASS}
              onClick={origin.onMakeCopy}
            >
              <span className="truncate">
                {t("designEditor.liveFrame.makeCopy")}
              </span>
            </Button>
          ) : null}
          {origin.onAskAgent ? (
            <Button
              type="button"
              size="sm"
              variant="soft"
              color="gray"
              className={BUTTON_CLASS}
              onClick={origin.onAskAgent}
            >
              <ChatBubbleIcon aria-hidden="true" />
              <span className="truncate">
                {t("designEditor.interactCapture.askAgent")}
              </span>
            </Button>
          ) : null}
          {origin.onOpenInInteract ? (
            <Button
              type="button"
              size="sm"
              variant="soft"
              color="gray"
              className={BUTTON_CLASS}
              onClick={origin.onOpenInInteract}
            >
              <CursorArrowIcon aria-hidden="true" />
              <span className="truncate">
                {t("designEditor.interactCapture.openInInteract")}
              </span>
            </Button>
          ) : null}
          {origin.onDelete ? (
            <IconButton
              type="button"
              size="sm"
              variant="soft"
              color="gray"
              aria-label={t("designEditor.interactCapture.deleteFrame")}
              title={t("designEditor.interactCapture.deleteFrame")}
              onClick={origin.onDelete}
            >
              <TrashIcon aria-hidden="true" />
            </IconButton>
          ) : null}
        </div>
      </div>
    </PanelSection>
  );
}
