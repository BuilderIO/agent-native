import { CheckIcon, DotsHorizontalIcon } from "@radix-ui/react-icons";
import { IconChevronDown } from "@tabler/icons-react";
import { createContext, Fragment, useContext, type ReactNode } from "react";

import { ShortcutTooltipContent } from "@/components/design/editor/shortcut-tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrailing,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export type DesignToolbarOption = {
  key: string;
  label: string;
  icon: ReactNode;
  shortcut?: string;
  /** The variant the group's main button currently arms. */
  active?: boolean;
  disabled?: boolean;
  /**
   * Looks unavailable but still takes the click, for an item whose click is the
   * way to make it available (Image/video asking to connect storage).
   */
  dimmed?: boolean;
  /** Draw a divider above this item. */
  separatorBefore?: boolean;
  onSelect: () => void;
};

export type DesignToolbarOverflowEntry = {
  key: string;
  label: string;
  icon: ReactNode;
  shortcut?: string | undefined;
  active?: boolean;
  disabled?: boolean | undefined;
  disabledReason?: string | undefined;
  onSelect?: () => void;
  options?: DesignToolbarOption[];
};

const DesignToolbarCompactContext = createContext(false);

export const DesignToolbarCompactProvider =
  DesignToolbarCompactContext.Provider;

export function useDesignToolbarCompact() {
  return useContext(DesignToolbarCompactContext);
}

export function DesignPenToolIcon({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      focusable="false"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
    >
      <path d="M15.707 21.293a1 1 0 0 1-1.414 0l-1.586-1.586a1 1 0 0 1 0-1.414l5.586-5.586a1 1 0 0 1 1.414 0l1.586 1.586a1 1 0 0 1 0 1.414z" />
      <path d="m18 13-1.375-6.874a1 1 0 0 0-.746-.776L3.235 2.028a1 1 0 0 0-1.207 1.207L5.35 15.879a1 1 0 0 0 .776.746L13 18" />
      <path d="m2.3 2.3 7.286 7.286" />
      <circle cx="11" cy="11" r="2" />
    </svg>
  );
}

const MENU_CONTENT_CLASS =
  "min-w-[151px] border-border bg-popover text-popover-foreground shadow-md";

function DesignToolbarOptionRows({
  options,
}: {
  options: DesignToolbarOption[];
}) {
  return options.map((option) => (
    <Fragment key={option.key}>
      {option.separatorBefore ? <DropdownMenuSeparator /> : null}
      <DropdownMenuItem
        disabled={option.disabled ?? false}
        aria-disabled={option.dimmed ? true : undefined}
        aria-current={option.active ? "true" : undefined}
        data-option={option.key}
        onSelect={option.onSelect}
        className={cn(
          "text-popover-foreground data-[disabled]:text-muted-foreground",
          option.dimmed && "opacity-50",
        )}
      >
        <span className="flex w-5 shrink-0 items-center justify-center p-0.5">
          {option.icon}
        </span>
        <span className="min-w-0 flex-1 truncate">{option.label}</span>
        {option.shortcut ? (
          <DropdownMenuShortcut className="tracking-normal text-muted-foreground opacity-100">
            {option.shortcut}
          </DropdownMenuShortcut>
        ) : null}
      </DropdownMenuItem>
    </Fragment>
  ));
}

function withDisabledReason(
  row: ReactNode,
  disabledReason: string | undefined,
): ReactNode {
  if (!disabledReason) return row;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="block">{row}</span>
      </TooltipTrigger>
      <TooltipContent side="left">{disabledReason}</TooltipContent>
    </Tooltip>
  );
}

const TOOL_BUTTON_CLASS =
  "flex size-8 cursor-pointer items-center justify-center rounded-lg text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const TOOL_BUTTON_IDLE_CLASS =
  "hover:bg-accent hover:text-accent-foreground aria-expanded:bg-accent";

export function DesignToolbarButton({
  label,
  description,
  disabled,
  icon,
  onClick,
}: {
  label: string;
  description?: string | undefined;
  disabled?: boolean;
  icon: ReactNode;
  onClick: () => void;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          aria-label={label}
          onClick={onClick}
          className={cn(
            TOOL_BUTTON_CLASS,
            TOOL_BUTTON_IDLE_CLASS,
            "disabled:pointer-events-none disabled:opacity-35",
          )}
        >
          {icon}
        </button>
      </TooltipTrigger>
      <ShortcutTooltipContent
        side="top"
        label={label}
        description={description}
      />
    </Tooltip>
  );
}

export function DesignToolbarMenuTool({
  groupId,
  label,
  description,
  disabled,
  disabledReason,
  icon,
  heading,
  options,
}: {
  groupId: string;
  label: string;
  description?: string | undefined;
  disabled?: boolean | undefined;
  disabledReason?: string | undefined;
  icon: ReactNode;
  heading: string;
  options: DesignToolbarOption[];
}) {
  const explainDisabled = Boolean(disabled && disabledReason);
  const trigger = (
    <DropdownMenuTrigger asChild>
      <button
        type="button"
        disabled={disabled}
        aria-label={label}
        className={cn(
          TOOL_BUTTON_CLASS,
          TOOL_BUTTON_IDLE_CLASS,
          "disabled:pointer-events-none disabled:opacity-35",
        )}
      >
        {icon}
      </button>
    </DropdownMenuTrigger>
  );
  return (
    <div data-design-toolbar-group={groupId} className="flex h-8 items-center">
      <DropdownMenu>
        <Tooltip>
          <TooltipTrigger asChild>
            {explainDisabled ? (
              <span className="flex">{trigger}</span>
            ) : (
              trigger
            )}
          </TooltipTrigger>
          <ShortcutTooltipContent
            side="top"
            label={label}
            description={explainDisabled ? disabledReason : description}
          />
        </Tooltip>
        <DropdownMenuContent
          side="top"
          align="center"
          sideOffset={12}
          className={MENU_CONTENT_CLASS}
        >
          <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
            {heading}
          </DropdownMenuLabel>
          <DesignToolbarOptionRows options={options} />
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

/**
 * One toolbar group as a split button: the 32px tool, a 1px seam and a 16px
 * chevron that opens the group's menu. A group with a single item has no
 * chevron. The tool fills with the accent while it is armed.
 */
export function DesignToolbarTool({
  groupId,
  active,
  label,
  icon,
  optionsLabel,
  options,
  onPrimary,
  primaryShortcut,
  description,
  disabled,
  disabledReason,
}: {
  groupId: string;
  active: boolean;
  label: string;
  icon: ReactNode;
  /** Accessible name of the chevron; the group's name, not the armed variant's. */
  optionsLabel: string;
  options: DesignToolbarOption[];
  onPrimary: () => void;
  /** Shown in the tooltip beside the label. */
  primaryShortcut?: string | undefined;
  description?: string | undefined;
  disabled?: boolean | undefined;
  disabledReason?: string | undefined;
}) {
  const hasOptionsMenu = options.length > 1;
  const explainDisabled = Boolean(disabled && disabledReason);
  const tool = (
    <button
      type="button"
      disabled={disabled}
      className={cn(
        TOOL_BUTTON_CLASS,
        active
          ? "bg-[var(--design-editor-accent-color)] text-[var(--design-editor-accent-contrast-color)] hover:bg-[var(--design-editor-accent-hover-color)]"
          : TOOL_BUTTON_IDLE_CLASS,
        "disabled:pointer-events-none disabled:opacity-35",
      )}
      onClick={onPrimary}
      aria-label={label}
      aria-pressed={active}
    >
      {icon}
    </button>
  );
  return (
    <div
      data-design-toolbar-group={groupId}
      className="flex h-8 items-center gap-px"
    >
      <Tooltip>
        <TooltipTrigger asChild>
          {explainDisabled ? <span className="flex">{tool}</span> : tool}
        </TooltipTrigger>
        <ShortcutTooltipContent
          side="top"
          label={label}
          shortcut={primaryShortcut}
          description={explainDisabled ? disabledReason : description}
        />
      </Tooltip>

      {hasOptionsMenu ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex h-8 w-4 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:bg-accent data-[state=open]:text-foreground"
              aria-label={optionsLabel}
            >
              <IconChevronDown className="size-3" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            side="top"
            align="center"
            sideOffset={12}
            className={MENU_CONTENT_CLASS}
          >
            <DesignToolbarOptionRows options={options} />
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
    </div>
  );
}

export function DesignToolbarOverflowMenu({
  label,
  entries,
}: {
  label: string;
  entries: DesignToolbarOverflowEntry[];
}) {
  return (
    <div data-design-toolbar-overflow className="flex h-8 items-center">
      <DropdownMenu>
        <Tooltip>
          <TooltipTrigger asChild>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label={label}
                className={cn(TOOL_BUTTON_CLASS, TOOL_BUTTON_IDLE_CLASS)}
              >
                <DotsHorizontalIcon className="size-4" />
              </button>
            </DropdownMenuTrigger>
          </TooltipTrigger>
          <ShortcutTooltipContent side="top" label={label} />
        </Tooltip>
        <DropdownMenuContent
          side="top"
          align="center"
          sideOffset={12}
          className={MENU_CONTENT_CLASS}
        >
          {entries.map((entry) => {
            const icon = (
              <span className="flex w-5 shrink-0 items-center justify-center p-0.5">
                {entry.icon}
              </span>
            );
            if (entry.options && entry.options.length > 1) {
              return (
                <DropdownMenuSub key={entry.key}>
                  {withDisabledReason(
                    <DropdownMenuSubTrigger
                      data-overflow-entry={entry.key}
                      disabled={entry.disabled ?? false}
                      aria-current={entry.active ? "true" : undefined}
                      className="text-popover-foreground"
                    >
                      {icon}
                      <span className="min-w-0 flex-1 truncate">
                        {entry.label}
                      </span>
                    </DropdownMenuSubTrigger>,
                    entry.disabled ? entry.disabledReason : undefined,
                  )}
                  <DropdownMenuSubContent className={MENU_CONTENT_CLASS}>
                    <DesignToolbarOptionRows options={entry.options} />
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
              );
            }
            return (
              <Fragment key={entry.key}>
                {withDisabledReason(
                  <DropdownMenuItem
                    data-overflow-entry={entry.key}
                    disabled={entry.disabled ?? false}
                    aria-current={entry.active ? "true" : undefined}
                    {...(entry.onSelect ? { onSelect: entry.onSelect } : {})}
                    className="text-popover-foreground"
                  >
                    {icon}
                    <span className="min-w-0 flex-1 truncate">
                      {entry.label}
                    </span>
                    {entry.shortcut ? (
                      <DropdownMenuShortcut className="tracking-normal text-muted-foreground opacity-100">
                        {entry.shortcut}
                      </DropdownMenuShortcut>
                    ) : null}
                    {entry.active ? (
                      <DropdownMenuTrailing>
                        <CheckIcon className="size-3.5" />
                      </DropdownMenuTrailing>
                    ) : null}
                  </DropdownMenuItem>,
                  entry.disabled ? entry.disabledReason : undefined,
                )}
              </Fragment>
            );
          })}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

export function DesignModeTab({
  active,
  disabled,
  label,
  description,
  icon,
  onClick,
}: {
  active: boolean;
  disabled?: boolean;
  label: string;
  description?: string | undefined;
  icon: ReactNode;
  onClick: () => void;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          aria-label={label}
          aria-pressed={active}
          onClick={onClick}
          className={cn(
            "flex size-8 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground disabled:pointer-events-none disabled:opacity-40",
            active &&
              "bg-[var(--design-editor-panel-bg)] text-[var(--design-editor-accent-color)] shadow-sm hover:text-[var(--design-editor-accent-color)]",
          )}
        >
          {icon}
        </button>
      </TooltipTrigger>
      <ShortcutTooltipContent
        side="top"
        label={label}
        description={description}
      />
    </Tooltip>
  );
}
