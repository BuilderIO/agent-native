import {
  Popover as DesignPopover,
  PopoverPopup,
} from "@/components/ui/base-ui/popover";
import {
  type ComponentProps,
  type RefObject,
  useCallback,
  useRef,
  useState,
} from "react";

import { DropdownMenuContent } from "@/components/ui/dropdown-menu";
import {
  Popover as OriginalPopover,
  PopoverAnchor as OriginalAnchor,
  PopoverContent,
} from "@/components/ui/popover";

import { useCalendarHouseSurface, useIsHouseSkin } from "./house/kit";

import "./CalendarEventEditorLayer.css";

// The editor lives in either surface; both carry this attribute so a layer
// can find the edge it has to clear.
export const EVENT_EDITOR_SURFACE_ATTRIBUTE = "data-event-editor-surface";

// The suggestion popover ends 4px short of the panel edge.
const SURFACE_GAP = 4;
const VIEWPORT_MARGIN = 8;

export interface EditorLayerPlacement {
  side: "left" | "bottom";
  align: "start";
  sideOffset: number;
  collisionPadding: number;
}

/**
 * Suggestions open to the left of the editor and in front of it, top-aligned
 * with the field. When the surface has no room on its left (a phone-width
 * editor), the layer falls back to opening under the field, still in front.
 */
const BELOW_FIELD: EditorLayerPlacement = {
  side: "bottom",
  align: "start",
  sideOffset: 4,
  collisionPadding: VIEWPORT_MARGIN,
};

export function editorLayerPlacement(
  anchor: Element | null | undefined,
  width: number,
): EditorLayerPlacement {
  const surface = anchor?.closest(`[${EVENT_EDITOR_SURFACE_ATTRIBUTE}]`);
  if (!anchor || !surface) return BELOW_FIELD;
  const surfaceRect = surface.getBoundingClientRect();
  if (surfaceRect.left < width + SURFACE_GAP + VIEWPORT_MARGIN)
    return BELOW_FIELD;
  return {
    side: "left",
    align: "start",
    sideOffset:
      anchor.getBoundingClientRect().left - surfaceRect.left + SURFACE_GAP,
    collisionPadding: VIEWPORT_MARGIN,
  };
}

/** A move under a pixel is not a new placement. */
export function sameEditorLayerPlacement(
  current: EditorLayerPlacement,
  next: EditorLayerPlacement,
): boolean {
  return (
    current.side === next.side &&
    Math.abs(current.sideOffset - next.sideOffset) < 1
  );
}

function useOpenPlacement(anchorRef: RefObject<Element | null>, width: number) {
  const [measured, setMeasured] = useState<EditorLayerPlacement | null>(null);
  const placement = measured ?? BELOW_FIELD;
  const measure = useCallback(() => {
    const next = editorLayerPlacement(anchorRef.current, width);
    setMeasured((current) =>
      current && sameEditorLayerPlacement(current, next) ? current : next,
    );
  }, [anchorRef, width]);
  const disconnect = useRef<(() => void) | null>(null);
  const measureOnOpen = useCallback(
    (node: HTMLElement | null) => {
      disconnect.current?.();
      disconnect.current = null;
      if (!node) return;
      measure();
      let frame = 0;
      const measureAfterLayout = () => {
        measure();
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(measure);
      };
      window.addEventListener("resize", measureAfterLayout);
      const surface = anchorRef.current?.closest(
        `[${EVENT_EDITOR_SURFACE_ATTRIBUTE}]`,
      );
      const observer = new ResizeObserver(measure);
      if (surface) observer.observe(surface);
      disconnect.current = () => {
        window.removeEventListener("resize", measureAfterLayout);
        observer.disconnect();
        cancelAnimationFrame(frame);
      };
    },
    [anchorRef, measure],
  );
  return { placement, measureOnOpen };
}

// Text inputs own the open state and the active option. Keeping focus on
// the input lets Calendar handle typed values, navigation and dismissal.
export function FieldPopover(props: {
  open: boolean;
  children: React.ReactNode;
}) {
  return useIsHouseSkin() ? (
    <DesignPopover {...props} />
  ) : (
    <OriginalPopover {...props} />
  );
}
export function FieldAnchor(props: ComponentProps<typeof OriginalAnchor>) {
  return useIsHouseSkin() ? (
    (props.children ?? null)
  ) : (
    <OriginalAnchor {...props} />
  );
}
type PopoverContentProps = ComponentProps<typeof PopoverContent>;

export function EditorPopoverContent({
  anchorRef,
  width,
  className,
  ...props
}: Omit<PopoverContentProps, "side" | "align" | "sideOffset"> & {
  anchorRef: RefObject<Element | null>;
  width: number;
}) {
  const { placement, measureOnOpen } = useOpenPlacement(anchorRef, width);
  const surface = useCalendarHouseSurface("popover", "popover.surface");
  if (useIsHouseSkin())
    return (
      <PopoverPopup
        {...surface}
        data-app-theme="design"
        ref={props.ref}
        anchor={anchorRef}
        align="start"
        sideOffset={4}
        collisionPadding={8}
        width={width}
        padding="1"
        initialFocus={false}
        finalFocus={false}
        role={props.role ?? "presentation"}
        aria-label={props["aria-label"]}
        className={`calendar-editor-layer ${className ?? ""}`}
        onMouseDown={props.onMouseDown}
        onMouseLeave={props.onMouseLeave}
      >
        {props.children}
      </PopoverPopup>
    );
  return (
    <PopoverContent
      {...placement}
      {...props}
      ref={measureOnOpen}
      className={
        className
          ? `calendar-editor-layer ${className}`
          : "calendar-editor-layer"
      }
    />
  );
}

type MenuContentProps = ComponentProps<typeof DropdownMenuContent>;

export function EditorMenuContent({
  anchorRef,
  width,
  className,
  ...props
}: Omit<MenuContentProps, "side" | "align" | "sideOffset"> & {
  anchorRef: RefObject<Element | null>;
  width: number;
}) {
  const { placement, measureOnOpen } = useOpenPlacement(anchorRef, width);
  return (
    <DropdownMenuContent
      {...placement}
      {...props}
      ref={measureOnOpen}
      className={
        className
          ? `calendar-editor-layer ${className}`
          : "calendar-editor-layer"
      }
    />
  );
}
