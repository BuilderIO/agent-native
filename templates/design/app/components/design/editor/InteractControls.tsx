import { useT } from "@agent-native/core/client/i18n";
import {
  isInteractThemeMode,
  type InteractThemeMode,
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
import { useId, type ReactNode } from "react";

import { ShortcutTooltipContent } from "@/components/design/editor/shortcut-tooltip";
import { DesignToolbarButton } from "@/components/design/editor/toolbar-controls";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import {
  resolveActiveInteractScreen,
  type InteractScreen,
} from "@/pages/design-editor/interact-routes";
import {
  findInteractDevicePreset,
  INTERACT_CUSTOM_DEVICE_NAME,
  SELECTABLE_INTERACT_DEVICE_PRESETS,
  type InteractDeviceCategory,
} from "@/pages/design-editor/responsive-interact";

import { TopBarScreenLabel } from "./top-bar-controls";

const MENU_CONTENT_Z = "z-[100030]";

const SEGMENTED_GROUP_CLASS = "justify-start gap-0.5 rounded-md bg-muted p-0.5";
const SEGMENTED_ITEM_CLASS =
  "h-6 min-w-0 cursor-pointer px-2 text-xs font-normal text-muted-foreground hover:bg-transparent hover:text-foreground data-[state=on]:bg-[var(--design-editor-panel-bg)] data-[state=on]:text-foreground data-[state=on]:shadow-sm";

function DeviceCategoryIcon({
  category,
  className,
}: {
  category: InteractDeviceCategory;
  className?: string;
}) {
  switch (category) {
    case "phone":
      return <IconDeviceMobile className={className} />;
    case "tablet":
      return <IconDeviceTablet className={className} />;
    case "desktop":
      return <IconDeviceLaptop className={className} />;
    case "custom":
      return <IconAspectRatio className={className} />;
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
  mode: InteractThemeMode;
  labelKey: string;
  /** Hover text for an option whose name alone does not say what it does. */
  hintKey?: string;
}> = [
  { mode: "light", labelKey: "designEditor.responsiveInteract.themeLight" },
  { mode: "dark", labelKey: "designEditor.responsiveInteract.themeDark" },
  {
    mode: "system",
    labelKey: "designEditor.responsiveInteract.themeSystem",
    hintKey: "designEditor.responsiveInteract.themeSystemHint",
  },
];

export interface InteractThemeControl {
  mode: InteractThemeMode;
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
      <span id={labelId} className="text-xs text-muted-foreground">
        {label}
      </span>
      <div className="flex min-w-0 items-center gap-1.5">{children}</div>
    </div>
  );
}

function SizeField({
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
    <span className="flex h-6 min-w-0 flex-1 items-center gap-1 rounded-md bg-muted px-2 text-xs">
      <span aria-hidden="true" className="text-muted-foreground">
        {prefix}
      </span>
      <output
        aria-label={label}
        className="min-w-0 flex-1 truncate tabular-nums text-foreground"
      >
        {value}
      </output>
      <span aria-hidden="true" className="text-muted-foreground">
        {t("designEditor.responsiveInteract.pixels")}
      </span>
    </span>
  );
}

/**
 * Light / Dark / System for the preview; System shows the design as authored.
 * With no dark styles in the design Dark is marked unavailable and says why on
 * hover; picking it is still reported, so the editor can ask the agent to add
 * them. A screen that cannot take a theme gets no picker at all: the caller
 * leaves it out rather than rendering a disabled one.
 */
function InteractThemeRow({ theme }: { theme: InteractThemeControl }) {
  const t = useT();
  const labelId = useId();
  return (
    <PanelRow
      label={t("designEditor.responsiveInteract.themeLabel")}
      labelId={labelId}
    >
      <ToggleGroup
        type="single"
        data-design-interact-theme
        aria-labelledby={labelId}
        value={theme.mode}
        onValueChange={(next) => {
          if (isInteractThemeMode(next)) theme.onChange(next);
        }}
        className={SEGMENTED_GROUP_CLASS}
      >
        {THEME_OPTIONS.map((option) => {
          const unavailable = option.mode === "dark" && !theme.darkAvailable;
          const hintKey = unavailable
            ? "designEditor.responsiveInteract.themeNoDarkStyles"
            : option.hintKey;
          const item = (
            <ToggleGroupItem
              key={option.mode}
              value={option.mode}
              data-design-theme-unavailable={unavailable || undefined}
              className={cn(SEGMENTED_ITEM_CLASS, unavailable && "opacity-60")}
            >
              {t(option.labelKey)}
            </ToggleGroupItem>
          );
          if (!hintKey) return item;
          return (
            <Tooltip key={option.mode}>
              <TooltipTrigger asChild>
                <span className="flex">{item}</span>
              </TooltipTrigger>
              <TooltipContent side="top" className="max-w-60">
                {t(hintKey)}
              </TooltipContent>
            </Tooltip>
          );
        })}
      </ToggleGroup>
    </PanelRow>
  );
}

export function InteractDevicePanel({
  deviceName,
  width,
  height,
  onDeviceChange,
  theme,
}: {
  deviceName: string;
  width: number;
  height: number;
  onDeviceChange: (name: string) => void;
  theme: InteractThemeControl | null;
}) {
  const t = useT();
  const deviceLabelId = useId();
  const sizeLabelId = useId();
  const preset = findInteractDevicePreset(deviceName);
  const category = preset?.category ?? "custom";
  const isCustom = category === "custom";
  const customLabel = t("designEditor.responsiveInteract.deviceCustom", {
    width,
    height,
  });
  const sizeLabel = t("designEditor.responsiveInteract.deviceSize", {
    width,
    height,
  });
  const summary = t("designEditor.responsiveInteract.deviceSummary", {
    device: isCustom ? INTERACT_CUSTOM_DEVICE_NAME : deviceName,
    size: sizeLabel,
  });
  return (
    <Popover>
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <button
              type="button"
              data-design-interact-device
              aria-label={t("designEditor.responsiveInteract.deviceScreen")}
              className="flex h-8 shrink-0 cursor-pointer items-center gap-0.5 rounded-lg px-1.5 text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-expanded:bg-accent"
            >
              <span className="flex flex-col items-center leading-none">
                <DeviceCategoryIcon category={category} className="size-3.5" />
                <span className="mt-0.5 text-[10px] tabular-nums text-muted-foreground">
                  {sizeLabel}
                </span>
              </span>
              <IconChevronDown className="size-3 text-muted-foreground" />
            </button>
          </PopoverTrigger>
        </TooltipTrigger>
        <ShortcutTooltipContent
          side="top"
          label={t("designEditor.responsiveInteract.deviceScreen")}
          description={summary}
        />
      </Tooltip>
      <PopoverContent
        side="top"
        align="center"
        sideOffset={12}
        data-design-interact-device-panel
        className={cn("flex w-64 flex-col gap-2 p-3", MENU_CONTENT_Z)}
      >
        <PanelRow
          label={t("designEditor.responsiveInteract.device")}
          labelId={deviceLabelId}
        >
          <ToggleGroup
            type="single"
            data-design-interact-device-kind
            aria-labelledby={deviceLabelId}
            value={isCustom ? "" : category}
            onValueChange={(next) => {
              if (next === "" || next === category) return;
              const first = SELECTABLE_INTERACT_DEVICE_PRESETS.find(
                (option) => option.category === next,
              );
              if (first) onDeviceChange(first.name);
            }}
            className={SEGMENTED_GROUP_CLASS}
          >
            {DEVICE_CATEGORIES.map((option) => (
              <ToggleGroupItem
                key={option.category}
                value={option.category}
                aria-label={t(option.labelKey)}
                className={SEGMENTED_ITEM_CLASS}
              >
                <DeviceCategoryIcon
                  category={option.category}
                  className="size-3.5"
                />
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </PanelRow>
        <PanelRow
          label={t("designEditor.responsiveInteract.size")}
          labelId={sizeLabelId}
        >
          <SizeField
            prefix={t("designEditor.responsiveInteract.widthShort")}
            label={t("designEditor.responsiveInteract.width")}
            value={width}
          />
          <SizeField
            prefix={t("designEditor.responsiveInteract.heightShort")}
            label={t("designEditor.responsiveInteract.height")}
            value={height}
          />
        </PanelRow>
        <div className="ps-[calc(3.5rem+0.5rem)]">
          <Select
            value={isCustom ? INTERACT_CUSTOM_DEVICE_NAME : deviceName}
            onValueChange={onDeviceChange}
          >
            <SelectTrigger
              size="sm"
              data-design-interact-device-preset
              aria-label={t("designEditor.responsiveInteract.devicePreset")}
              className="w-full border-border shadow-none"
            >
              <SelectValue>
                <span className="truncate">
                  {isCustom ? customLabel : deviceName}
                </span>
              </SelectValue>
            </SelectTrigger>
            <SelectContent className={MENU_CONTENT_Z}>
              {isCustom ? (
                <SelectItem value={INTERACT_CUSTOM_DEVICE_NAME} disabled>
                  <span className="flex w-full items-center gap-2">
                    <DeviceCategoryIcon
                      category="custom"
                      className="size-3.5 shrink-0 text-muted-foreground"
                    />
                    <span className="flex-1 truncate">{customLabel}</span>
                  </span>
                </SelectItem>
              ) : null}
              {SELECTABLE_INTERACT_DEVICE_PRESETS.map((option) => (
                <SelectItem key={option.name} value={option.name}>
                  <span className="flex w-full items-center gap-2">
                    <DeviceCategoryIcon
                      category={option.category}
                      className="size-3.5 shrink-0 text-muted-foreground"
                    />
                    <span className="flex-1 truncate">{option.name}</span>
                    <span className="shrink-0 tabular-nums text-muted-foreground/60">
                      {t("designEditor.responsiveInteract.deviceSize", {
                        width: option.width,
                        height: option.height,
                      })}
                    </span>
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {theme ? <InteractThemeRow theme={theme} /> : null}
      </PopoverContent>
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
  const active = resolveActiveInteractScreen(screens, activeScreenId);
  return (
    <div
      data-design-interact-routes
      className="flex min-w-0 items-center gap-0.5"
    >
      <div className="hidden shrink-0 items-center gap-0.5 sm:flex">
        <DesignToolbarButton
          label={t("designEditor.responsiveInteract.back")}
          disabled={!canGoBack}
          onClick={onBack}
          icon={<IconArrowLeft className="size-4 rtl:-scale-x-100" />}
        />
        <DesignToolbarButton
          label={t("designEditor.responsiveInteract.forward")}
          disabled={!canGoForward}
          onClick={onForward}
          icon={<IconArrowRight className="size-4 rtl:-scale-x-100" />}
        />
        <DesignToolbarButton
          label={t("designEditor.responsiveInteract.reload")}
          onClick={onReload}
          icon={<IconRefresh className="size-4" />}
        />
      </div>
      <Select
        value={active?.screenId ?? ""}
        onValueChange={onSelect}
        disabled={!active}
      >
        <Tooltip>
          <TooltipTrigger asChild>
            <SelectTrigger
              size="sm"
              data-design-interact-route
              aria-label={t("designEditor.responsiveInteract.screen")}
              // guard:allow-part-geometry the page dropdown sits among 32px toolbar tools
              className="ms-1 h-8 w-44 min-w-24 max-w-full shrink justify-between gap-1 rounded-lg border-border bg-transparent px-2 text-xs font-normal text-foreground shadow-none"
            >
              <SelectValue>
                {active ? <TopBarScreenLabel title={active.title} /> : null}
              </SelectValue>
            </SelectTrigger>
          </TooltipTrigger>
          <ShortcutTooltipContent
            side="top"
            label={t("designEditor.responsiveInteract.goToPage")}
          />
        </Tooltip>
        <SelectContent className={MENU_CONTENT_Z}>
          <SelectGroup>
            <SelectLabel className="ps-2 text-xs font-normal text-muted-foreground">
              {t("designEditor.responsiveInteract.goTo")}
            </SelectLabel>
            {screens.map((screen) => (
              <SelectItem key={screen.screenId} value={screen.screenId}>
                <TopBarScreenLabel title={screen.title} />
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </div>
  );
}
