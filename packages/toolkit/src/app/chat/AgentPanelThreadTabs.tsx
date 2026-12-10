import { useT } from "@agent-native/core/client/i18n";
import {
  Menu,
  MenuPopup,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from "@agent-native/toolkit/ui/base-ui/menu";
import { cn } from "@agent-native/toolkit/utils";
import { IconCheck, IconChevronDown, IconX } from "@tabler/icons-react";
import React, {
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from "react";

import { Button, IconButton } from "../../ui/base-ui/button.js";
import {
  Tabs,
  TabsList,
  TabsTab,
  TabsTabClose,
} from "../../ui/base-ui/tabs.js";

/** Below this panel width the tab strip becomes one thread switcher. */
export const AGENT_PANEL_TABS_MIN_PANEL_WIDTH = 384;

export type AgentPanelTabLayout = "tabs" | "switcher";

export function resolveAgentPanelTabLayout(
  panelWidth: number | null,
): AgentPanelTabLayout {
  // A panel without layout (hidden, or not yet laid out) has no width to
  // decide from; it keeps the strip until a real width arrives.
  if (panelWidth === null) return "tabs";
  return panelWidth < AGENT_PANEL_TABS_MIN_PANEL_WIDTH ? "switcher" : "tabs";
}

/**
 * The element's own layout width, or `null` while it has none. Uses
 * `offsetWidth` so view-transition and drawer transforms never read as a
 * narrower panel.
 */
export function useElementInlineSize(
  ref: RefObject<HTMLElement | null>,
): number | null {
  const [width, setWidth] = useState<number | null>(null);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) {
      setWidth(null);
      return;
    }
    const read = () => {
      const next = element.offsetWidth;
      setWidth(next > 0 ? next : null);
    };
    read();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(read);
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return width;
}

function moveTabFocus(event: React.KeyboardEvent<HTMLElement>) {
  const keys = ["ArrowLeft", "ArrowRight", "Home", "End"];
  if (!keys.includes(event.key)) return;
  const tabs = Array.from(
    event.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]'),
  );
  const current = tabs.indexOf(document.activeElement as HTMLElement);
  if (current === -1 || tabs.length === 0) return;
  event.preventDefault();
  const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
  const forward = rtl ? "ArrowLeft" : "ArrowRight";
  const next =
    event.key === "Home"
      ? 0
      : event.key === "End"
        ? tabs.length - 1
        : (current + (event.key === forward ? 1 : -1) + tabs.length) %
          tabs.length;
  tabs[next]?.focus();
}

export const AgentPanelTabList = React.forwardRef<
  HTMLDivElement,
  {
    label: string;
    className?: string;
    children: React.ReactNode;
  } & Omit<React.HTMLAttributes<HTMLDivElement>, "role" | "aria-label">
>(function AgentPanelTabList({ label, className, children, ...props }, ref) {
  return (
    <div
      {...props}
      ref={ref}
      role="tablist"
      aria-label={label}
      aria-orientation="horizontal"
      onKeyDown={moveTabFocus}
      className={cn(
        "agent-tabs-scroll flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto",
        className,
      )}
    >
      {children}
    </div>
  );
});

/** Delete or Backspace on a focused tab closes it. */
export function closeAgentPanelTabOnKey(
  event: React.KeyboardEvent<HTMLElement>,
  onClose: (() => void) | undefined,
) {
  if (!onClose || (event.key !== "Delete" && event.key !== "Backspace")) {
    return;
  }
  event.preventDefault();
  onClose();
}

/**
 * The pointer control that closes a tab. A tablist may own only tabs, so it
 * stays out of the accessibility tree and out of the tab order; Delete on the
 * tab (announced through aria-keyshortcuts) is the keyboard and screen reader
 * path.
 */
export function AgentPanelTabCloseButton({
  label,
  onClose,
  className,
}: {
  label: string;
  onClose: () => void;
  className?: string;
}) {
  return (
    <IconButton
      size="sm"
      variant="ghost"
      color="gray"
      type="button"
      tabIndex={-1}
      aria-hidden="true"
      aria-label={label}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }}
      className={className}
    >
      <IconX size={16} aria-hidden="true" />
    </IconButton>
  );
}

function RunningDot() {
  return (
    <span
      aria-hidden="true"
      className="size-1.5 shrink-0 rounded-full bg-fg-muted/50 animate-pulse motion-reduce:animate-none"
    />
  );
}

export function AgentPanelTab({
  label,
  active,
  running = false,
  onSelect,
  onClose,
  closeLabel,
  tabRef,
  size = "default",
}: {
  label: string;
  active: boolean;
  running?: boolean | undefined;
  onSelect: () => void;
  onClose?: (() => void) | undefined;
  closeLabel: string;
  tabRef?: ((el: HTMLElement | null) => void) | undefined;
  size?: "default" | "compact" | "strip";
}) {
  return (
    <div
      className={cn(
        "agent-tab-group relative flex items-center",
        size === "strip"
          ? "min-w-28 grow shrink"
          : size === "compact"
            ? "min-w-12 max-w-36 shrink"
            : "min-w-14 max-w-40 shrink",
      )}
      data-active={active ? "" : undefined}
      data-agent-tab-item=""
    >
      <button
        type="button"
        role="tab"
        aria-selected={active}
        tabIndex={active ? 0 : -1}
        aria-keyshortcuts={onClose ? "Delete Backspace" : undefined}
        ref={tabRef}
        title={label}
        onClick={onSelect}
        onKeyDown={(event) => closeAgentPanelTabOnKey(event, onClose)}
        className={cn(
          "agent-tab relative flex h-6 w-full min-w-0 items-center gap-1 rounded-md ps-2.5 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-line-focus",
          onClose ? "pe-7" : "pe-2.5",
          size === "compact" && "ps-2",
          active
            ? "bg-fill-selected text-fg"
            : "text-fg-muted hover:bg-fill-hover hover:text-fg",
        )}
      >
        <span className="truncate">{label}</span>
        {running && <RunningDot />}
      </button>
      {onClose ? (
        <AgentPanelTabCloseButton
          label={closeLabel}
          onClose={onClose}
          className="agent-tab-close absolute end-0.5 top-1/2 -translate-y-1/2"
        />
      ) : null}
    </div>
  );
}

export interface AgentPanelThreadItem {
  id: string;
  label: string;
  active: boolean;
  running?: boolean;
}

export interface AgentPanelThreadNavProps {
  items: AgentPanelThreadItem[];
  onSelect: (id: string) => void;
  onClose?: (id: string) => void;
  onNew?: () => void;
  newLabel: string;
  closeLabel: string;
  tabListLabel: string;
  activeTabRef?: (el: HTMLElement | null) => void;
}

function AgentPanelThreadMenuContent({
  items,
  onSelect,
  onNew,
  newLabel,
  align,
}: Omit<AgentPanelThreadNavProps, "tabListLabel" | "activeTabRef"> & {
  align: "start" | "end";
}) {
  const t = useT();
  return (
    <MenuPopup
      align={align}
      sideOffset={6}
      aria-label={t("agentChat.tabs.openChats")}
      data-agent-thread-menu=""
      className="max-h-[var(--available-height)] w-64 overflow-y-auto"
    >
      {onNew ? (
        <>
          <MenuItem onClick={onNew}>{newLabel}</MenuItem>
          <MenuSeparator />
        </>
      ) : null}
      {items.map((item) => (
        <MenuItem
          key={item.id}
          data-agent-thread-menu-item={item.id}
          aria-current={item.active ? "true" : undefined}
          trailing={item.active ? <IconCheck aria-hidden="true" /> : undefined}
          onClick={() => onSelect(item.id)}
        >
          <span className="min-w-0 flex-1 truncate" title={item.label}>
            {item.label}
          </span>
          {item.running ? <RunningDot /> : null}
        </MenuItem>
      ))}
    </MenuPopup>
  );
}

export function AgentPanelThreadSwitcher({
  triggerSize,
  ...props
}: AgentPanelThreadNavProps & { triggerSize?: "sm" | "md" | undefined }) {
  const active = props.items.find((item) => item.active) ?? props.items.at(0);
  return (
    <Menu>
      <MenuTrigger
        type="button"
        title={active?.label ?? props.newLabel}
        data-agent-thread-switcher=""
        render={
          <Button
            type="button"
            size={triggerSize ?? "sm"}
            variant="ghost"
            color="gray"
          />
        }
        className="agent-thread-switcher min-w-0 max-w-full"
      >
        <span className="min-w-0 truncate">
          {active?.label ?? props.newLabel}
        </span>
        {active?.running ? <RunningDot /> : null}
        <IconChevronDown
          size={16}
          aria-hidden="true"
          className="shrink-0 text-fg-muted"
        />
      </MenuTrigger>
      <AgentPanelThreadMenuContent {...props} align="start" />
    </Menu>
  );
}

const STRIP_TAB_MIN_WIDTH = 112;
const STRIP_GAP = 2;
const STRIP_MENU_WIDTH = 28;

/**
 * The tabs that fit whole in `width`, always including the active one, in their
 * original order. A tab is never drawn cut off: whatever does not fit moves
 * into the chats menu.
 */
export function fitAgentPanelTabs(
  items: AgentPanelThreadItem[],
  width: number | null,
): { visible: AgentPanelThreadItem[]; overflowing: boolean } {
  if (width === null) return { visible: items, overflowing: false };
  const slot = STRIP_TAB_MIN_WIDTH + STRIP_GAP;
  if (items.length * slot - STRIP_GAP <= width) {
    return { visible: items, overflowing: false };
  }
  const capacity = Math.max(1, Math.floor((width - STRIP_MENU_WIDTH) / slot));
  const keep = new Set<string>();
  const active = items.find((item) => item.active) ?? items.at(0);
  if (active) keep.add(active.id);
  for (const item of items) {
    if (keep.size >= capacity) break;
    keep.add(item.id);
  }
  return {
    visible: items.filter((item) => keep.has(item.id)),
    overflowing: true,
  };
}

export function AgentPanelThreadTabStrip(props: AgentPanelThreadNavProps) {
  const t = useT();
  const rootRef = useRef<HTMLDivElement>(null);
  const width = useElementInlineSize(rootRef);
  const { visible, overflowing } = fitAgentPanelTabs(props.items, width);

  return (
    <div ref={rootRef} className="flex min-w-0 flex-1 items-center gap-0.5">
      <Tabs
        value={props.items.find((item) => item.active)?.id ?? null}
        onValueChange={(id) => props.onSelect(String(id))}
        variant="pill"
        className="min-w-0"
      >
        <TabsList aria-label={props.tabListLabel} className="min-w-0">
          {visible.map((item) => {
            const close =
              item.active && props.onClose
                ? () => props.onClose?.(item.id)
                : undefined;
            return (
              <React.Fragment key={item.id}>
                <TabsTab
                  value={item.id}
                  ref={item.active ? props.activeTabRef : undefined}
                  title={item.label}
                  aria-keyshortcuts={
                    props.onClose ? "Delete Backspace" : undefined
                  }
                  data-agent-tab-item=""
                  onKeyDown={(event) =>
                    closeAgentPanelTabOnKey(
                      event,
                      props.onClose
                        ? () => props.onClose?.(item.id)
                        : undefined,
                    )
                  }
                  className="min-w-0 max-w-28"
                >
                  <span className="truncate">{item.label}</span>
                  {item.running ? <RunningDot /> : null}
                </TabsTab>
                {close ? (
                  <TabsTabClose
                    tabIndex={-1}
                    aria-hidden="true"
                    aria-label={props.closeLabel}
                    onClick={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      close();
                    }}
                  >
                    <IconX size={16} aria-hidden="true" />
                  </TabsTabClose>
                ) : null}
              </React.Fragment>
            );
          })}
        </TabsList>
      </Tabs>
      {overflowing ? (
        <Menu>
          <MenuTrigger
            data-agent-tabs-more=""
            render={
              <IconButton
                type="button"
                size="sm"
                variant="ghost"
                color="gray"
                aria-label={t("agentChat.tabs.openChats")}
              />
            }
          >
            <IconChevronDown size={16} aria-hidden="true" />
          </MenuTrigger>
          <AgentPanelThreadMenuContent {...props} align="end" />
        </Menu>
      ) : null}
    </div>
  );
}

export function AgentPanelThreadNav({
  layout,
  triggerSize,
  ...props
}: AgentPanelThreadNavProps & {
  layout: AgentPanelTabLayout;
  triggerSize?: "sm" | "md" | undefined;
}) {
  return layout === "switcher" ? (
    <AgentPanelThreadSwitcher {...props} triggerSize={triggerSize} />
  ) : (
    <AgentPanelThreadTabStrip {...props} />
  );
}
