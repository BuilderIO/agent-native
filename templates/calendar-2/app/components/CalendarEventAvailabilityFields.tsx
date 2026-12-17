import { useT } from "@agent-native/core/client/i18n";
import { MenuRadioItem } from "@/components/ui/base-ui/menu";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  IconCalendarTime,
  IconEye,
  IconCheck,
  IconChevronDown,
  IconHelpCircle,
} from "@tabler/icons-react";
import { Fragment, type ReactNode, useEffect, useRef } from "react";

import {
  EditorMenu,
  EditorChoices,
  EditorMenuSeparator,
} from "@/components/house/EditorMenu";
import { Button } from "@/components/house/forms";
import { useIsHouseSkin } from "@/components/house/kit";
import { ButtonBase } from "@/components/ui/button";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";

import { EventPickerTrigger } from "./CalendarEventPickerTrigger";

import "./CalendarEventEditorHeader.css";

// Radix sizes the menu to its content; placement only needs a width that fits left of the editor.
const MENU_LAYER_WIDTH = 200;

export type EventTransparency = "opaque" | "transparent";
export type EventVisibility = "default" | "public" | "private" | "confidential";

const offeredVisibilities = ["default", "public", "private"] as const;

function InfoTip({ text }: { text: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="calendar-event-editor-menu-info" aria-label={text}>
          <IconHelpCircle size={12} aria-hidden="true" />
        </span>
      </TooltipTrigger>
      <TooltipContent side="top">{text}</TooltipContent>
    </Tooltip>
  );
}

function ChoiceItem({
  value,
  selected,
  tip,
  onSelect,
  children,
}: {
  value: string;
  selected: boolean;
  tip: string;
  onSelect: () => void;
  children: ReactNode;
}) {
  const house = useIsHouseSkin();
  const item = useRef<HTMLDivElement>(null);
  // Focus the selected row after the initial menu focus settles.
  useEffect(() => {
    if (!selected) return;
    const frame = requestAnimationFrame(() => item.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, []);
  if (house)
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <MenuRadioItem
            ref={item}
            indicator="check"
            closeOnClick
            value={value}
            onClick={onSelect}
            aria-description={tip}
          >
            {children}
          </MenuRadioItem>
        </TooltipTrigger>
        <TooltipContent side="top">{tip}</TooltipContent>
      </Tooltip>
    );
  return (
    <DropdownMenuItem
      ref={item}
      className="calendar-event-editor-type-item calendar-event-editor-repeat-item calendar-event-editor-choice-item"
      role="menuitemradio"
      aria-checked={selected}
      onSelect={onSelect}
    >
      {selected ? (
        <IconCheck size={14} aria-hidden="true" />
      ) : (
        <span aria-hidden="true" />
      )}
      {children}
      <InfoTip text={tip} />
    </DropdownMenuItem>
  );
}

function Label({ children }: { children: ReactNode }) {
  return <span className="sr-only">{children}</span>;
}

export function EventAvailabilityFields({
  className,
  transparency,
  visibility,
  availabilityDisabled,
  visibilityDisabled,
  onTransparencyChange,
  onVisibilityChange,
}: {
  className?: string;
  transparency: EventTransparency;
  visibility: EventVisibility;
  availabilityDisabled: boolean;
  visibilityDisabled: boolean;
  onTransparencyChange: (value: EventTransparency) => void;
  onVisibilityChange: (value: EventVisibility) => void;
}) {
  const t = useT();
  const house = useIsHouseSkin();
  const Trigger = house ? Button : ButtonBase;
  const busyRef = useRef<HTMLButtonElement>(null);
  const visibilityRef = useRef<HTMLButtonElement>(null);
  const visibilityLabel: Record<EventVisibility, string> = {
    default: t("calendarStudio.defaultVisibilityLabel"),
    public: t("calendarStudio.publicVisibility"),
    private: t("calendarStudio.privateVisibility"),
    confidential: t("calendarStudio.confidentialVisibility"),
  };
  const visibilityTip: Partial<Record<EventVisibility, string>> = {
    default: t("calendarStudio.defaultVisibilityTooltip"),
    public: t("calendarStudio.publicVisibilityTooltip"),
    private: t("calendarStudio.privateVisibilityTooltip"),
  };
  return (
    <div
      className={["calendar-dialog-row", className].filter(Boolean).join(" ")}
    >
      <div className="calendar-dialog-field">
        <Label>{t("calendarStudio.availability")}</Label>
        <EditorMenu
          trigger={
            <Trigger
              ref={busyRef}
              className="calendar-event-editor-availability-trigger"
              type="button"
              variant={house ? "ghost" : "outline"}
              size="sm"
              aria-label={t("calendarStudio.availability")}
              disabled={availabilityDisabled}
            >
              {house && <IconCalendarTime size={16} aria-hidden="true" />}
              <div>
                {transparency === "opaque"
                  ? t("calendarStudio.busy")
                  : t("calendarStudio.free")}
              </div>
              <IconChevronDown size={13} aria-hidden="true" />
            </Trigger>
          }
          anchorRef={busyRef}
          width={MENU_LAYER_WIDTH}
          style={{ width: MENU_LAYER_WIDTH }}
        >
          <TooltipProvider delayDuration={0}>
            <EditorChoices value={transparency}>
              <ChoiceItem
                value="opaque"
                selected={transparency === "opaque"}
                tip={t("calendarStudio.showAsBusyTooltip")}
                onSelect={() => onTransparencyChange("opaque")}
              >
                {t("calendarStudio.busy")}
              </ChoiceItem>
              <ChoiceItem
                value="transparent"
                selected={transparency === "transparent"}
                tip={t("calendarStudio.showAsFreeTooltip")}
                onSelect={() => onTransparencyChange("transparent")}
              >
                {t("calendarStudio.free")}
              </ChoiceItem>
            </EditorChoices>
          </TooltipProvider>
        </EditorMenu>
      </div>
      <div className="calendar-dialog-field">
        <Label>{t("calendarStudio.visibility")}</Label>
        <EditorMenu
          trigger={
            <EventPickerTrigger
              ref={visibilityRef}
              role="combobox"
              aria-label={t("calendarStudio.visibility")}
              disabled={visibilityDisabled}
            >
              {house && <IconEye size={16} aria-hidden="true" />}
              <div className="line-clamp-1">{visibilityLabel[visibility]}</div>
            </EventPickerTrigger>
          }
          anchorRef={visibilityRef}
          width={MENU_LAYER_WIDTH}
          style={{ width: MENU_LAYER_WIDTH }}
        >
          <TooltipProvider delayDuration={0}>
            <EditorChoices value={visibility}>
              {offeredVisibilities.map((value) => (
                <Fragment key={value}>
                  <ChoiceItem
                    value={value}
                    selected={visibility === value}
                    tip={visibilityTip[value] ?? ""}
                    onSelect={() => onVisibilityChange(value)}
                  >
                    {visibilityLabel[value]}
                  </ChoiceItem>
                  {value === "default" ? <EditorMenuSeparator /> : null}
                </Fragment>
              ))}
            </EditorChoices>
          </TooltipProvider>
        </EditorMenu>
      </div>
    </div>
  );
}
