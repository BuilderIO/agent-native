import { useT } from "@agent-native/core/client/i18n";
import { Badge } from "@agent-native/toolkit/ui/base-ui/badge";
import { IconButton } from "@agent-native/toolkit/ui/base-ui/button";
import { Input, InputSlot } from "@agent-native/toolkit/ui/base-ui/input";
import {
  Popover,
  PopoverPopup,
  PopoverTrigger,
} from "@agent-native/toolkit/ui/base-ui/popover";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@agent-native/toolkit/ui/base-ui/segmented-control";
import {
  Select,
  SelectGroup,
  SelectGroupLabel,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from "@agent-native/toolkit/ui/base-ui/select";
import {
  ToolbarButton,
  ToolbarGroup,
} from "@agent-native/toolkit/ui/base-ui/toolbar";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";
import { RotateCounterClockwiseIcon, SizeIcon } from "@radix-ui/react-icons";
import {
  isInteractThemeMode,
  type InteractThemeMode,
  type PreviewColorScheme,
} from "@shared/preview-color-scheme";
import {
  IconAspectRatio,
  IconArrowLeft,
  IconArrowRight,
  IconChevronDown,
  IconDeviceLaptop,
  IconDeviceMobile,
  IconDeviceTablet,
  IconRefresh,
} from "@tabler/icons-react";
import { useId, useState, type ReactNode } from "react";

import { ShortcutTooltipContent } from "@/components/design/editor/shortcut-tooltip";
import {
  DesignToolbarButton,
  useDesignToolbarCompact,
} from "@/components/design/editor/toolbar-controls";
import { cn } from "@/lib/utils";
import {
  resolveActiveInteractScreen,
  type InteractScreen,
} from "@/pages/design-editor/interact-routes";
import {
  canRotateInteractDevice,
  findInteractDevicePreset,
  INTERACT_CUSTOM_DEVICE_NAME,
  INTERACT_FIXED_HEIGHT_RANGE,
  INTERACT_FIXED_WIDTH_RANGE,
  SELECTABLE_INTERACT_DEVICE_PRESETS,
  type InteractDeviceCategory,
  type InteractFormat,
} from "@/pages/design-editor/responsive-interact";

import { TopBarScreenLabel } from "./top-bar-controls";

function DeviceCategoryIcon({
  category,
}: {
  category: InteractDeviceCategory;
}) {
  switch (category) {
    case "phone":
      return <IconDeviceMobile />;
    case "tablet":
      return <IconDeviceTablet />;
    case "desktop":
      return <IconDeviceLaptop />;
    case "custom":
      return <IconAspectRatio />;
  }
}

const DEVICE_CATEGORIES: ReadonlyArray<{
  category: Exclude<InteractDeviceCategory, "custom">;
  labelKey: string;
}> = [
  {
    category: "desktop",
    labelKey: "designEditor.responsiveInteract.deviceDesktop",
  },
  {
    category: "tablet",
    labelKey: "designEditor.responsiveInteract.deviceTablet",
  },
  {
    category: "phone",
    labelKey: "designEditor.responsiveInteract.devicePhone",
  },
];

const THEME_OPTIONS: ReadonlyArray<{
  mode: PreviewColorScheme;
  labelKey: string;
}> = [
  { mode: "light", labelKey: "designEditor.responsiveInteract.themeLight" },
  { mode: "dark", labelKey: "designEditor.responsiveInteract.themeDark" },
];

const RESPONSIVE_SCREEN = "responsive";

export interface InteractThemeControl {
  scheme: PreviewColorScheme;
  darkAvailable: boolean;
  onChange: (mode: InteractThemeMode) => void;
}

function PanelRow({
  label,
  labelId,
  children,
}: {
  label: string;
  labelId: string;
  children: ReactNode;
}) {
  return (
    <div className="grid grid-cols-[3.5rem_minmax(0,1fr)] items-center gap-2">
      <span id={labelId} className="type-caption text-fg-muted">
        {label}
      </span>
      <div className="flex min-w-0 items-center gap-1.5">{children}</div>
    </div>
  );
}

function SizeReading({
  prefix,
  label,
  value,
}: {
  prefix: string;
  label: string;
  value: number;
}) {
  const t = useT();
  return (
    <Badge color="gray" className="min-w-0 flex-1 justify-start">
      <span aria-hidden="true">{prefix}</span>
      <output
        aria-label={label}
        className="min-w-0 flex-1 truncate tabular-nums"
      >
        {value}
      </output>
      <span aria-hidden="true">
        {t("designEditor.responsiveInteract.pixels")}
      </span>
    </Badge>
  );
}

function SizeInput({
  prefix,
  label,
  value,
  range,
  onCommit,
}: {
  prefix: string;
  label: string;
  value: number;
  range: { min: number; max: number };
  onCommit: (value: number) => void;
}) {
  const t = useT();
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    if (draft === null) return;
    setDraft(null);
    const next = Number(draft);
    if (draft.trim() !== "" && Number.isFinite(next) && next !== value) {
      onCommit(next);
    }
  };
  return (
    <Input
      className="min-w-0 flex-1"
      type="number"
      inputMode="numeric"
      min={range.min}
      max={range.max}
      step={1}
      aria-label={label}
      value={draft ?? String(value)}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          commit();
        } else if (event.key === "Escape" && draft !== null) {
          event.preventDefault();
          event.stopPropagation();
          setDraft(null);
        }
      }}
    >
      <InputSlot side="left" aria-hidden="true">
        {prefix}
      </InputSlot>
      <InputSlot side="right" aria-hidden="true">
        {t("designEditor.responsiveInteract.pixels")}
      </InputSlot>
    </Input>
  );
}

function InteractThemeRow({ theme }: { theme: InteractThemeControl }) {
  const t = useT();
  const labelId = useId();
  return (
    <PanelRow
      label={t("designEditor.responsiveInteract.themeLabel")}
      labelId={labelId}
    >
      <SegmentedControl
        data-design-interact-theme
        aria-labelledby={labelId}
        value={theme.scheme}
        onValueChange={(next) => {
          if (isInteractThemeMode(next)) theme.onChange(next);
        }}
      >
        {THEME_OPTIONS.map((option) => {
          const unavailable = option.mode === "dark" && !theme.darkAvailable;
          const item = (
            <SegmentedControlItem
              key={option.mode}
              value={option.mode}
              data-design-theme-unavailable={unavailable || undefined}
              className={cn(unavailable && "opacity-60")}
            >
              {t(option.labelKey)}
            </SegmentedControlItem>
          );
          if (!unavailable) return item;
          return (
            <Tooltip key={option.mode}>
              <TooltipTrigger render={item} />
              <TooltipPopup side="top" className="max-w-60">
                {t("designEditor.responsiveInteract.themeNoDarkStyles")}
              </TooltipPopup>
            </Tooltip>
          );
        })}
      </SegmentedControl>
    </PanelRow>
  );
}

export function InteractDevicePanel({
  deviceName,
  format,
  width,
  height,
  onDeviceChange,
  onFormatChange,
  onRotate,
  onFixedSizeChange,
  theme,
}: {
  deviceName: string;
  format: InteractFormat;
  width: number;
  height: number;
  onDeviceChange: (name: string) => void;
  onFormatChange: (format: InteractFormat) => void;
  onRotate: () => void;
  onFixedSizeChange: (size: { width?: number; height?: number }) => void;
  theme: InteractThemeControl | null;
}) {
  const t = useT();
  const compact = useDesignToolbarCompact();
  const screenLabelId = useId();
  const presetLabelId = useId();
  const sizeLabelId = useId();
  const preset = findInteractDevicePreset(deviceName);
  const category = preset?.category ?? "custom";
  const isCustom = category === "custom";
  const fixed = format === "fixed";
  const landscape = width > height;
  const kindPresets = SELECTABLE_INTERACT_DEVICE_PRESETS.filter(
    (option) => option.category === category,
  );
  const orientationPresets = kindPresets.filter(
    (option) => option.width > option.height === landscape,
  );
  const presets = isCustom
    ? SELECTABLE_INTERACT_DEVICE_PRESETS
    : orientationPresets.length > 0
      ? orientationPresets
      : kindPresets;
  const showPresets = fixed;
  const canRotate = fixed && canRotateInteractDevice(category);
  const customLabel = t("designEditor.responsiveInteract.deviceCustom", {
    width,
    height,
  });
  const sizeLabel = t("designEditor.responsiveInteract.deviceSize", {
    width,
    height,
  });
  const summary = t("designEditor.responsiveInteract.deviceSummary", {
    device: !fixed
      ? t("designEditor.responsiveInteract.formatResponsive")
      : isCustom
        ? INTERACT_CUSTOM_DEVICE_NAME
        : deviceName,
    size: sizeLabel,
  });
  const screenValue = !fixed ? RESPONSIVE_SCREEN : isCustom ? "" : category;
  return (
    <Popover>
      <Tooltip>
        <TooltipTrigger
          render={
            <PopoverTrigger
              render={
                <ToolbarButton
                  data-design-interact-device
                  aria-label={t("designEditor.responsiveInteract.deviceScreen")}
                  render={<PopoverTrigger />}
                />
              }
            />
          }
        >
          {fixed ? <DeviceCategoryIcon category={category} /> : <SizeIcon />}
          {compact ? null : (
            <span className="type-caption tabular-nums text-fg-muted">
              {sizeLabel}
            </span>
          )}
          <IconChevronDown />
        </TooltipTrigger>
        <ShortcutTooltipContent
          side="top"
          label={t("designEditor.responsiveInteract.deviceScreen")}
          description={summary}
        />
      </Tooltip>
      <PopoverPopup
        side="top"
        align="center"
        sideOffset={12}
        data-design-interact-device-panel
        className="flex flex-col gap-2"
      >
        <PanelRow
          label={t("designEditor.responsiveInteract.deviceScreen")}
          labelId={screenLabelId}
        >
          <SegmentedControl
            data-design-interact-device-kind
            aria-labelledby={screenLabelId}
            value={screenValue}
            onValueChange={(next) => {
              if (next === screenValue) return;
              if (next === RESPONSIVE_SCREEN) {
                onFormatChange("responsive");
                return;
              }
              if (fixed && next === category) return;
              if (!fixed && next === category) {
                onDeviceChange(deviceName);
                return;
              }
              const first = SELECTABLE_INTERACT_DEVICE_PRESETS.find(
                (option) => option.category === next,
              );
              if (first) onDeviceChange(first.name);
            }}
          >
            <SegmentedControlItem
              value={RESPONSIVE_SCREEN}
              data-design-interact-responsive
            >
              {t("designEditor.responsiveInteract.formatResponsive")}
            </SegmentedControlItem>
            {DEVICE_CATEGORIES.map((option) => (
              <SegmentedControlItem
                key={option.category}
                value={option.category}
                aria-label={t(option.labelKey)}
              >
                <DeviceCategoryIcon category={option.category} />
              </SegmentedControlItem>
            ))}
          </SegmentedControl>
        </PanelRow>
        {showPresets ? (
          <PanelRow
            label={t("designEditor.responsiveInteract.preset")}
            labelId={presetLabelId}
          >
            <Select
              value={isCustom ? INTERACT_CUSTOM_DEVICE_NAME : deviceName}
              onValueChange={(next) => next && onDeviceChange(next)}
              aria-labelledby={presetLabelId}
            >
              <SelectTrigger
                data-design-interact-device-preset
                className="w-full"
              >
                <SelectValue>
                  <span className="truncate">
                    {isCustom ? customLabel : deviceName}
                  </span>
                </SelectValue>
              </SelectTrigger>
              <SelectPopup>
                {isCustom ? (
                  <SelectItem value={INTERACT_CUSTOM_DEVICE_NAME} disabled>
                    <span className="flex w-full items-center gap-2">
                      <DeviceCategoryIcon category="custom" />
                      <span className="flex-1 truncate">{customLabel}</span>
                    </span>
                  </SelectItem>
                ) : null}
                {presets.map((option) => (
                  <SelectItem key={option.name} value={option.name}>
                    <span className="flex w-full items-center gap-2">
                      <DeviceCategoryIcon category={option.category} />
                      <span className="flex-1 truncate">{option.name}</span>
                      <span className="shrink-0 tabular-nums text-fg-subtle">
                        {t("designEditor.responsiveInteract.deviceSize", {
                          width: option.width,
                          height: option.height,
                        })}
                      </span>
                    </span>
                  </SelectItem>
                ))}
              </SelectPopup>
            </Select>
          </PanelRow>
        ) : null}
        <PanelRow
          label={t("designEditor.responsiveInteract.size")}
          labelId={sizeLabelId}
        >
          {fixed ? (
            <>
              <SizeInput
                prefix={t("designEditor.responsiveInteract.widthShort")}
                label={t("designEditor.responsiveInteract.width")}
                value={width}
                range={INTERACT_FIXED_WIDTH_RANGE}
                onCommit={(next) => onFixedSizeChange({ width: next })}
              />
              <SizeInput
                prefix={t("designEditor.responsiveInteract.heightShort")}
                label={t("designEditor.responsiveInteract.height")}
                value={height}
                range={INTERACT_FIXED_HEIGHT_RANGE}
                onCommit={(next) => onFixedSizeChange({ height: next })}
              />
              {canRotate ? (
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <IconButton
                        type="button"
                        size="sm"
                        variant="ghost"
                        color="gray"
                        data-design-interact-rotate
                        aria-label={t("designEditor.responsiveInteract.rotate")}
                        onClick={onRotate}
                      />
                    }
                  >
                    <RotateCounterClockwiseIcon />
                  </TooltipTrigger>
                  <TooltipPopup side="top">
                    {t("designEditor.responsiveInteract.rotate")}
                  </TooltipPopup>
                </Tooltip>
              ) : null}
            </>
          ) : (
            <>
              <SizeReading
                prefix={t("designEditor.responsiveInteract.widthShort")}
                label={t("designEditor.responsiveInteract.width")}
                value={width}
              />
              <SizeReading
                prefix={t("designEditor.responsiveInteract.heightShort")}
                label={t("designEditor.responsiveInteract.height")}
                value={height}
              />
            </>
          )}
        </PanelRow>
        {theme ? <InteractThemeRow theme={theme} /> : null}
      </PopoverPopup>
    </Popover>
  );
}

export interface InteractScreenControlsProps {
  screens: readonly InteractScreen[];
  activeScreenId: string | null;
  canGoBack: boolean;
  canGoForward: boolean;
  onSelect: (screenId: string) => void;
  onBack: () => void;
  onForward: () => void;
  onReload: () => void;
}

/**
 * Back and forward through the screens visited, a screen dropdown over the
 * design's screens, and reload. Below `sm` only the dropdown stays. The
 * dropdown shows the active screen, or the first when none is active, and
 * names screens, never routes. `data-design-interact-route(s)` keep their
 * names: the e2e suite finds Interact by them.
 */
export function InteractScreenControls({
  screens,
  activeScreenId,
  canGoBack,
  canGoForward,
  onSelect,
  onBack,
  onForward,
  onReload,
}: InteractScreenControlsProps) {
  const t = useT();
  const compact = useDesignToolbarCompact();
  const active = resolveActiveInteractScreen(screens, activeScreenId);
  return (
    <ToolbarGroup data-design-interact-routes className="min-w-0">
      <div className="hidden shrink-0 items-center gap-1 sm:flex">
        <DesignToolbarButton
          label={t("designEditor.responsiveInteract.back")}
          disabled={!canGoBack}
          onClick={onBack}
          icon={<IconArrowLeft className="rtl:-scale-x-100" />}
        />
        <DesignToolbarButton
          label={t("designEditor.responsiveInteract.forward")}
          disabled={!canGoForward}
          onClick={onForward}
          icon={<IconArrowRight className="rtl:-scale-x-100" />}
        />
        <DesignToolbarButton
          label={t("designEditor.responsiveInteract.reload")}
          onClick={onReload}
          icon={<IconRefresh />}
        />
      </div>
      <Select
        value={active?.screenId ?? ""}
        onValueChange={(next) => next && onSelect(next)}
        disabled={!active}
        aria-label={t("designEditor.responsiveInteract.screen")}
      >
        <Tooltip>
          <TooltipTrigger
            render={
              <SelectTrigger
                data-design-interact-route
                className={cn(
                  "ms-1 min-w-24 max-w-full shrink",
                  compact ? "w-24" : "w-44",
                )}
              />
            }
          >
            <SelectValue>
              {active ? <TopBarScreenLabel title={active.title} /> : null}
            </SelectValue>
          </TooltipTrigger>
          <ShortcutTooltipContent
            side="top"
            label={t("designEditor.responsiveInteract.goToPage")}
          />
        </Tooltip>
        <SelectPopup>
          <SelectGroup>
            <SelectGroupLabel>
              {t("designEditor.responsiveInteract.goTo")}
            </SelectGroupLabel>
            {screens.map((screen) => (
              <SelectItem key={screen.screenId} value={screen.screenId}>
                <TopBarScreenLabel title={screen.title} />
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectPopup>
      </Select>
    </ToolbarGroup>
  );
}
