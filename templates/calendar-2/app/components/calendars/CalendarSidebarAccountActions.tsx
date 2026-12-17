import {
  Popover as DesignPopover,
  PopoverPopup,
} from "@/components/ui/base-ui/popover";
import {
  IconAlertTriangle,
  IconDots,
  IconPencil,
  IconSettings,
  IconUser,
} from "@tabler/icons-react";
import { useRef, useState } from "react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/house/ActionMenu";
import { Input } from "@/components/house/forms";
import {
  useCalendarHouseSurface,
  useIsHouseSkin,
} from "@/components/house/kit";
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
} from "@/components/ui/popover";

export interface CalendarAccountActionLabels {
  accountOptions?: (name: string) => string;
  renameAccount?: string;
  manageAccount?: string;
  accountNeedsAttention?: string;
  showTeammateCalendar?: string;
}

export function CalendarAccountActions({
  groupId,
  label,
  defaultLabel,
  needsAttention,
  labels,
  onRename,
  onManage,
  onShowTeammateCalendar,
  canShowTeammateCalendar = false,
}: {
  groupId: string;
  label: string;
  defaultLabel: string;
  needsAttention: boolean;
  labels: CalendarAccountActionLabels;
  onRename?: (groupId: string, name: string | null) => void;
  onManage?: (groupId: string) => void;
  onShowTeammateCalendar?: () => void;
  canShowTeammateCalendar?: boolean;
}) {
  const house = useIsHouseSkin();
  const surface = useCalendarHouseSurface("popover", "popover.surface");
  const trigger = useRef<HTMLButtonElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const [renaming, setRenaming] = useState(false);
  const [draft, setDraft] = useState("");
  const startingRename = useRef(false);
  const settled = useRef(true);
  const showTeammateAfterClose = useRef(false);
  const canRename = Boolean(onRename && labels.renameAccount);
  const canManage = Boolean(onManage && labels.manageAccount);
  const canShowTeammate = Boolean(
    canShowTeammateCalendar &&
    onShowTeammateCalendar &&
    labels.showTeammateCalendar,
  );

  const finish = (save: boolean) => {
    if (settled.current) return;
    settled.current = true;
    setRenaming(false);
    if (!save) return;
    const name = draft.trim();
    const next = name === "" || name === defaultLabel ? null : name;
    if ((next ?? defaultLabel) !== label) onRename?.(groupId, next);
  };

  const renameField = (
    <Input
      ref={field}
      aria-label={labels.renameAccount}
      maxLength={100}
      onBlur={() => finish(true)}
      onChange={(event) => setDraft(event.target.value)}
      onFocus={(event) => event.currentTarget.select()}
      onKeyDown={(event) => {
        if (event.key !== "Enter") return;
        event.preventDefault();
        finish(true);
      }}
      placeholder={defaultLabel}
      value={draft}
    />
  );
  return (
    <div className="calendar-account-group-actions">
      {house ? (
        <DesignPopover
          open={renaming}
          onOpenChange={(open, details) => {
            if (!open) finish(details.reason !== "escape-key");
          }}
        >
          <PopoverPopup
            {...surface}
            data-app-theme="design"
            className="calendar-account-rename-popover"
            aria-label={labels.renameAccount}
            anchor={trigger}
            side="bottom"
            align="end"
            sideOffset={4}
            collisionPadding={8}
            width={224}
            padding="2"
            initialFocus={field}
            finalFocus={trigger}
          >
            {renameField}
          </PopoverPopup>
        </DesignPopover>
      ) : (
        <Popover
          open={renaming}
          onOpenChange={(open) => {
            if (!open) finish(true);
          }}
        >
          <PopoverAnchor asChild>
            <span
              aria-hidden="true"
              className="calendar-account-rename-anchor"
            />
          </PopoverAnchor>
          <PopoverContent
            align="start"
            className="calendar-account-rename-popover w-56 p-1"
            onFocusOutside={(event) => event.preventDefault()}
            onEscapeKeyDown={(event) => {
              event.preventDefault();
              finish(false);
            }}
            side="right"
            sideOffset={6}
          >
            {renameField}
          </PopoverContent>
        </Popover>
      )}
      {needsAttention && onManage && labels.accountNeedsAttention ? (
        <button
          aria-label={labels.accountNeedsAttention}
          className="calendar-account-warning"
          onClick={() => onManage(groupId)}
          title={labels.accountNeedsAttention}
          type="button"
        >
          <IconAlertTriangle aria-hidden="true" size={12} />
        </button>
      ) : null}
      {canRename || canManage || canShowTeammate ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild ref={trigger}>
            <button
              aria-label={labels.accountOptions?.(label) ?? label}
              className="calendar-account-menu-trigger"
              type="button"
            >
              <IconDots aria-hidden="true" size={15} />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="start"
            className="calendar-account-actions-menu w-[250px]"
            onCloseAutoFocus={(event) => {
              if (showTeammateAfterClose.current) {
                showTeammateAfterClose.current = false;
                event.preventDefault();
                onShowTeammateCalendar?.();
                return;
              }
              if (!startingRename.current) return;
              startingRename.current = false;
              event.preventDefault();
              setRenaming(true);
            }}
            side="right"
            sideOffset={4}
          >
            {canRename ? (
              <DropdownMenuItem
                onSelect={() => {
                  startingRename.current = true;
                  settled.current = false;
                  setDraft(label);
                }}
              >
                <span
                  className="calendar-account-rename-symbol"
                  role="presentation"
                >
                  <IconPencil aria-hidden="true" size={16} strokeWidth={1.5} />
                  <span
                    className="calendar-account-rename-baseline"
                    aria-hidden="true"
                  />
                </span>
                {labels.renameAccount}
              </DropdownMenuItem>
            ) : null}
            {canShowTeammate ? (
              <DropdownMenuItem
                onSelect={() => {
                  showTeammateAfterClose.current = true;
                }}
              >
                <IconUser aria-hidden="true" size={16} strokeWidth={1.5} />
                <span>{labels.showTeammateCalendar}</span>
                <span
                  aria-hidden="true"
                  className="ml-auto text-xs text-muted-foreground"
                >
                  {" "}
                  P
                </span>
              </DropdownMenuItem>
            ) : null}
            {canManage ? (
              <DropdownMenuItem onSelect={() => onManage?.(groupId)}>
                <IconSettings aria-hidden="true" size={16} strokeWidth={1.5} />
                {labels.manageAccount}
              </DropdownMenuItem>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
    </div>
  );
}
