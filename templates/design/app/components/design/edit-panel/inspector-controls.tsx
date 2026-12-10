import { IconButton } from "@agent-native/toolkit/ui/base-ui/button";
import { Toggle } from "@agent-native/toolkit/ui/base-ui/toggle";
import { ToggleGroup } from "@agent-native/toolkit/ui/base-ui/toggle-group";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";
import { DragHandleDots2Icon } from "@radix-ui/react-icons";
import { useRef, useState, type DragEvent, type ReactNode } from "react";

import { cn } from "@/lib/utils";

export function SectionIconButton({
  label,
  onClick,
  children,
  activateOnPointerDown = false,
  disabled = false,
  className,
}: {
  label: string;
  onClick?: (() => void) | undefined;
  children: ReactNode;
  activateOnPointerDown?: boolean;
  disabled?: boolean;
  className?: string;
}) {
  const pointerActivatedRef = useRef(false);

  return (
    <Tooltip>
      <TooltipTrigger
        render={<span className="flex shrink-0" />}
        disabled={false}
      >
        <IconButton
          type="button"
          variant="ghost"
          color="gray"
          className={className}
          disabled={disabled}
          onPointerDown={(event) => {
            if (!activateOnPointerDown || disabled || event.button !== 0) {
              return;
            }
            pointerActivatedRef.current = true;
            event.preventDefault();
            event.stopPropagation();
            onClick?.();
          }}
          onClick={() => {
            if (pointerActivatedRef.current) {
              pointerActivatedRef.current = false;
              return;
            }
            onClick?.();
          }}
          aria-label={label}
        >
          {children}
        </IconButton>
      </TooltipTrigger>
      <TooltipPopup>{label}</TooltipPopup>
    </Tooltip>
  );
}

export function SectionIconToggle({
  label,
  active = false,
  mixed = false,
  disabled = false,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  mixed?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  children: ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Toggle
            type="button"
            variant={mixed ? "soft" : "ghost"}
            color={active || mixed ? "accent" : "gray"}
            aria-label={label}
            pressed={!mixed && active}
            {...(mixed ? { "aria-pressed": "mixed" as const } : {})}
            disabled={disabled}
            onPressedChange={onClick}
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipPopup>{label}</TooltipPopup>
    </Tooltip>
  );
}

export function nextRowDragOverIndex(
  hoverIndex: number,
  dragIndex: number,
): number | null {
  return hoverIndex === dragIndex ? null : hoverIndex;
}

export function resolveRowDrop(
  from: number | null,
  to: number,
  count: number,
): { from: number; to: number } | null {
  if (from == null || from === to) return null;
  if (from < 0 || from >= count || to < 0 || to >= count) return null;
  return { from, to };
}

export function useRowDragReorder(
  count: number,
  onReorder: (from: number, to: number) => void,
) {
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);
  const liveRef = useRef({ count, onReorder });
  liveRef.current = { count, onReorder };

  const getRowProps = (index: number) => ({
    onDragOver: (event: DragEvent<HTMLDivElement>) => {
      if (dragIndex == null) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
      const next = nextRowDragOverIndex(index, dragIndex);
      if (next !== overIndex) setOverIndex(next);
    },
    onDrop: (event: DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      const from = dragIndex;
      setDragIndex(null);
      setOverIndex(null);
      const resolved = resolveRowDrop(from, index, liveRef.current.count);
      if (!resolved) return;
      liveRef.current.onReorder(resolved.from, resolved.to);
    },
  });

  const getHandleProps = (index: number) => ({
    draggable: true,
    onDragStart: (event: DragEvent<HTMLSpanElement>) => {
      event.dataTransfer.setData("text/plain", String(index));
      event.dataTransfer.effectAllowed = "move";
      setDragIndex(index);
    },
    onDragEnd: () => {
      setDragIndex(null);
      setOverIndex(null);
    },
  });

  return {
    dragIndex,
    overIndex,
    getRowProps,
    getHandleProps,
  };
}

export function RowDragHandle({
  label,
  dropIndicator,
  draggable,
  onDragStart,
  onDragEnd,
}: {
  label: string;
  dropIndicator?: "before" | "after" | null;
  draggable: boolean;
  onDragStart: (event: DragEvent<HTMLSpanElement>) => void;
  onDragEnd: () => void;
}) {
  return (
    <>
      <IconButton
        render={<span />}
        nativeButton={false}
        variant="ghost"
        color="gray"
        size="sm"
        draggable={draggable}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        aria-label={label}
        className="cursor-grab opacity-0 group-hover:opacity-100 focus-visible:opacity-100 active:cursor-grabbing"
      >
        <DragHandleDots2Icon className="pointer-events-none" />
      </IconButton>
      {dropIndicator ? (
        <span
          className={cn(
            "pointer-events-none absolute inset-x-0 h-px bg-fill-brand",
            dropIndicator === "before" ? "-top-0.75" : "-bottom-0.75",
          )}
        />
      ) : null}
    </>
  );
}

export function InspectorIconButton({
  label,
  active,
  disabled,
  disabledReason,
  onClick,
  children,
  shortcut,
}: {
  label: string;
  active?: boolean;
  disabled?: boolean;
  /** Shown in place of the label while disabled, so the user learns why. */
  disabledReason?: string | undefined;
  onClick?: () => void;
  children: ReactNode;
  shortcut?: string;
}) {
  const explainDisabled = Boolean(disabled && disabledReason);
  const button = (
    <IconButton
      type="button"
      variant={active ? "soft" : "ghost"}
      {...(active ? {} : { color: "gray" as const })}
      disabled={disabled}
      onClick={onClick}
      aria-label={label}
    >
      {children}
    </IconButton>
  );
  return (
    <Tooltip>
      <TooltipTrigger
        render={explainDisabled ? <span className="flex" /> : button}
      >
        {explainDisabled ? button : null}
      </TooltipTrigger>
      <TooltipPopup>
        {explainDisabled
          ? disabledReason
          : shortcut
            ? `${label}  ${shortcut}`
            : label}
      </TooltipPopup>
    </Tooltip>
  );
}

export function InspectorSegment({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <ToggleGroup multiple className={className}>
      {children}
    </ToggleGroup>
  );
}
