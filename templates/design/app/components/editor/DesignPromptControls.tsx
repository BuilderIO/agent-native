import { useT } from "@agent-native/core/client/i18n";
import {
  LazyChunkErrorBoundary,
  LazyChunkRetryFallback,
} from "@agent-native/toolkit/app/shared";
import { Button, IconButton } from "@agent-native/toolkit/ui/base-ui/button";
import {
  Popover,
  PopoverPopup,
  PopoverTrigger,
} from "@agent-native/toolkit/ui/base-ui/popover";
import { Skeleton } from "@agent-native/toolkit/ui/base-ui/skeleton";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";
import { ChevronDownIcon, ColorWheelIcon } from "@radix-ui/react-icons";
import { IconFlask } from "@tabler/icons-react";
import { lazy, Suspense, useState } from "react";

const StyleList = lazy(() => import("./DesignStyleList"));

export interface DesignPromptSelection {
  experiment?: boolean;
  style?: { id: string; name: string };
}

export function DesignPromptControls({
  value,
  onChange,
  disabled,
  inline,
}: {
  value: DesignPromptSelection;
  onChange: (value: DesignPromptSelection) => void;
  disabled: boolean;
  inline: boolean;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const style = value.style?.name ?? t("promptDialog.style");
  const label = t("promptDialog.selectedStyle", {
    name: value.style?.name ?? t("promptDialog.autoStyle"),
  });
  return (
    <>
      <Tooltip>
        <TooltipTrigger
          render={
            <IconButton
              type="button"
              size="md"
              color={value.experiment ? "accent" : "gray"}
              variant={value.experiment ? "soft" : "ghost"}
              aria-label={t("promptDialog.experiment")}
              aria-pressed={!!value.experiment}
              disabled={disabled}
              onClick={() =>
                onChange({ ...value, experiment: !value.experiment })
              }
            />
          }
        >
          <IconFlask aria-hidden="true" />
        </TooltipTrigger>
        <TooltipPopup>
          <strong>{t("promptDialog.experiment")}</strong> ·{" "}
          {t("promptDialog.experimentHint")}
        </TooltipPopup>
      </Tooltip>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={
            <Button
              type="button"
              size="md"
              color={value.style ? "accent" : "gray"}
              variant={value.style ? "soft" : "ghost"}
              disabled={disabled}
              title={label}
              aria-label={label}
            />
          }
        >
          <ColorWheelIcon aria-hidden="true" />
          {inline && (
            <span className="hidden max-w-28 truncate sm:inline">{style}</span>
          )}
          <ChevronDownIcon aria-hidden="true" />
        </PopoverTrigger>
        <PopoverPopup
          align="start"
          side="top"
          sideOffset={8}
          width={280}
          padding="2"
          data-agent-native-prompt-select
          aria-label={label}
        >
          {open && (
            <LazyChunkErrorBoundary fallback={<LazyChunkRetryFallback />}>
              <Suspense
                fallback={<Skeleton aria-busy="true" className="h-36 w-full" />}
              >
                <StyleList
                  selectedId={value.style?.id}
                  onSelect={(style) => {
                    onChange({
                      ...(value.experiment ? { experiment: true } : {}),
                      ...(style ? { style } : {}),
                    });
                    setOpen(false);
                  }}
                />
              </Suspense>
            </LazyChunkErrorBoundary>
          )}
        </PopoverPopup>
      </Popover>
    </>
  );
}
