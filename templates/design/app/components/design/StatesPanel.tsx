// i18n-raw-literal-disable-file — new Design Studio panel; UI strings are localized when this feature is finalized in the follow-up PR.
import {
  useActionMutation,
  useActionQuery,
} from "@agent-native/core/client/hooks";
import { Badge } from "@agent-native/toolkit/ui/base-ui/badge";
import { Button, IconButton } from "@agent-native/toolkit/ui/base-ui/button";
import { Input } from "@agent-native/toolkit/ui/base-ui/input";
import {
  Item,
  ItemContent,
  ItemTitle,
} from "@agent-native/toolkit/ui/base-ui/item";
import {
  Menu,
  MenuItem,
  MenuPopup,
  MenuSeparator,
  MenuTrigger,
} from "@agent-native/toolkit/ui/base-ui/menu";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@agent-native/toolkit/ui/base-ui/segmented-control";
import { Skeleton } from "@agent-native/toolkit/ui/base-ui/skeleton";
import { Spinner } from "@agent-native/toolkit/ui/base-ui/spinner";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";
import {
  IconCamera,
  IconChevronRight,
  IconDeviceDesktop,
  IconDeviceMobile,
  IconDeviceTablet,
  IconDots,
  IconPlus,
  IconRefresh,
  IconTrash,
} from "@tabler/icons-react";
import { useState } from "react";

import type {
  DesignStateBreakpoint,
  DesignStateKind,
} from "../../../shared/design-state.js";

interface DesignStateRow {
  id: string;
  designId: string;
  name: string;
  kind: DesignStateKind;
  breakpoint: DesignStateBreakpoint;
  sourceRef?: string | null;
  route?: string | null;
  fixtureData?: Record<string, unknown> | null;
  captureData?: Record<string, unknown> | null;
  previewRef?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface StatesPanelProps {
  designId: string;
  activeStateId: string | null;
  activeBreakpointId: string;
  breakpoints: Array<{ id: string; label: string; widthPx: number }>;
  canCapture?: boolean;
  onStateSelect: (stateId: string | null, row?: DesignStateRow) => void;
  onBreakpointSelect: (breakpointId: string) => void;
  onCapture?: () => void;
}

function BreakpointIcon({ widthPx }: { widthPx: number }) {
  if (widthPx >= 1024) return <IconDeviceDesktop aria-hidden="true" />;
  if (widthPx >= 600) return <IconDeviceTablet aria-hidden="true" />;
  return <IconDeviceMobile aria-hidden="true" />;
}

const KIND_LABELS: Record<DesignStateKind, string> = {
  state: "State",
  fixture: "Fixture",
  capture: "Capture",
};

const KIND_COLORS = {
  state: "accent",
  fixture: "warning",
  capture: "success",
} as const satisfies Record<DesignStateKind, "accent" | "warning" | "success">;

function KindBadge({ kind }: { kind: DesignStateKind }) {
  return (
    <Badge variant="soft" color={KIND_COLORS[kind]}>
      {KIND_LABELS[kind]}
    </Badge>
  );
}

function StateRow({
  row,
  isActive,
  onSelect,
  onDelete,
}: {
  row: DesignStateRow;
  isActive: boolean;
  onSelect: () => void;
  onDelete: () => void;
}) {
  return (
    <Item
      role="button"
      tabIndex={0}
      variant={isActive ? "soft" : "ghost"}
      aria-current={isActive ? "true" : undefined}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") onSelect();
      }}
      className="group"
    >
      <ItemContent>
        <ItemTitle>{row.name}</ItemTitle>
      </ItemContent>

      <KindBadge kind={row.kind} />

      <Menu>
        <MenuTrigger
          render={
            <IconButton
              type="button"
              variant="ghost"
              size="sm"
              className="shrink-0"
              onClick={(e) => e.stopPropagation()}
              aria-label={`Options for ${row.name}`}
              color="gray"
            />
          }
        >
          <IconDots />
        </MenuTrigger>
        <MenuPopup size="sm" align="end">
          <MenuItem onClick={onSelect}>Apply state</MenuItem>
          <MenuSeparator />
          <MenuItem
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            color="danger"
          >
            Delete
          </MenuItem>
        </MenuPopup>
      </Menu>
    </Item>
  );
}

export function StatesPanel({
  designId,
  activeStateId,
  activeBreakpointId,
  breakpoints,
  canCapture = false,
  onStateSelect,
  onBreakpointSelect,
  onCapture,
}: StatesPanelProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [newStateName, setNewStateName] = useState("");

  const { data, isLoading, refetch } = useActionQuery<{
    count: number;
    states: DesignStateRow[];
  }>("list-design-states", { designId });

  const createState = useActionMutation("create-design-state");
  const deleteState = useActionMutation("delete-design-state");

  const states = data?.states ?? [];

  const handleBreakpointClick = (id: string) => {
    onBreakpointSelect(id);
  };

  const handleCreateState = async () => {
    const name = newStateName.trim();
    if (!name) return;
    setIsAdding(false);
    setNewStateName("");
    try {
      await createState.mutateAsync({ designId, name, kind: "state" });
    } catch (error) {
      setIsAdding(true);
      setNewStateName(name);
      toast.add({
        type: "error",
        title:
          error instanceof Error && error.message
            ? error.message
            : `Could not create state "${name}".`,
      });
      return;
    }
    await refetch();
  };

  const handleDeleteState = async (id: string) => {
    try {
      await deleteState.mutateAsync({ id, designId });
    } catch (error) {
      toast.add({
        type: "error",
        title:
          error instanceof Error && error.message
            ? error.message
            : "Could not delete the state.",
      });
      return;
    }
    if (activeStateId === id) onStateSelect(null);
    await refetch();
  };

  return (
    <div className="flex flex-col gap-2">
      <section aria-label="Breakpoints">
        <div className="mb-1 flex items-center justify-between">
          <span className="type-label text-fg-muted">Responsive</span>
        </div>

        <SegmentedControl
          size="sm"
          className="w-full"
          value={activeBreakpointId}
          onValueChange={handleBreakpointClick}
        >
          <BreakpointButton id="auto" label="Auto" />

          {breakpoints.map((bp) => (
            <BreakpointButton
              key={bp.id}
              id={bp.id}
              label={bp.label}
              widthPx={bp.widthPx}
            />
          ))}

          {breakpoints.length === 0 && (
            <>
              <BreakpointButton id="bp-mobile" label="Mobile" widthPx={390} />
              <BreakpointButton id="bp-tablet" label="Tablet" widthPx={768} />
              <BreakpointButton
                id="bp-desktop"
                label="Desktop"
                widthPx={1280}
              />
            </>
          )}
        </SegmentedControl>
      </section>

      <section aria-label="Design states">
        <div className="mb-1 flex items-center justify-between">
          <span className="type-label text-fg-muted">States</span>
          <div className="flex items-center gap-0.5">
            {canCapture && onCapture && (
              <Tooltip>
                <TooltipTrigger
                  render={
                    <IconButton
                      type="button"
                      variant="ghost"
                      onClick={onCapture}
                      aria-label="Capture from running app"
                      color="gray"
                    />
                  }
                >
                  <IconCamera />
                </TooltipTrigger>
                <TooltipPopup>Capture from running app</TooltipPopup>
              </Tooltip>
            )}
            <Tooltip>
              <TooltipTrigger render={<span />}>
                <IconButton
                  type="button"
                  variant="ghost"
                  onClick={() => refetch()}
                  aria-label="Refresh states"
                  disabled={isLoading}
                  color="gray"
                >
                  {isLoading ? <Spinner /> : <IconRefresh />}
                </IconButton>
              </TooltipTrigger>
              <TooltipPopup>Refresh</TooltipPopup>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger
                render={
                  <IconButton
                    type="button"
                    variant="ghost"
                    onClick={() => setIsAdding(true)}
                    aria-label="Add state"
                    color="gray"
                  />
                }
              >
                <IconPlus />
              </TooltipTrigger>
              <TooltipPopup>Add state</TooltipPopup>
            </Tooltip>
          </div>
        </div>

        <Item
          role="button"
          tabIndex={0}
          variant={activeStateId === null ? "soft" : "ghost"}
          aria-current={activeStateId === null ? "true" : undefined}
          onClick={() => onStateSelect(null)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") onStateSelect(null);
          }}
        >
          <ItemContent>
            <ItemTitle>Default</ItemTitle>
          </ItemContent>
          <Badge variant="soft" color="gray">
            Live
          </Badge>
        </Item>

        {states.length > 0 && (
          <div className="mt-0.5 flex flex-col gap-0.5">
            {states.map((row) => (
              <StateRow
                key={row.id}
                row={row}
                isActive={activeStateId === row.id}
                onSelect={() => onStateSelect(row.id, row)}
                onDelete={() => handleDeleteState(row.id)}
              />
            ))}
          </div>
        )}

        {isLoading && states.length === 0 && (
          <div className="mt-2 flex flex-col gap-1">
            {[1, 2].map((i) => (
              <div key={i} className="h-6">
                <Skeleton />
              </div>
            ))}
          </div>
        )}

        {!isLoading && states.length === 0 && !isAdding && (
          <p className="type-caption mt-1 px-2 text-fg-subtle">
            No saved states
          </p>
        )}

        {isAdding && (
          <form
            className="mt-1 flex items-center gap-1"
            onSubmit={(e) => {
              e.preventDefault();
              void handleCreateState();
            }}
          >
            <Input
              autoFocus
              size="sm"
              className="min-w-0 flex-1"
              value={newStateName}
              onChange={(e) => setNewStateName(e.target.value)}
              placeholder="State name…"
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  setIsAdding(false);
                  setNewStateName("");
                }
              }}
            />
            <Button
              type="submit"
              size="sm"
              disabled={!newStateName.trim() || createState.isPending}
            >
              Add
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setIsAdding(false);
                setNewStateName("");
              }}
              color="gray"
            >
              Cancel
            </Button>
          </form>
        )}
      </section>
    </div>
  );
}

function BreakpointButton({
  id,
  label,
  widthPx,
}: {
  id: string;
  label: string;
  widthPx?: number;
}) {
  return (
    <SegmentedControlItem
      value={id}
      title={widthPx ? `${label} (${widthPx}px)` : label}
    >
      {widthPx != null && <BreakpointIcon widthPx={widthPx} />}
      {label}
    </SegmentedControlItem>
  );
}
