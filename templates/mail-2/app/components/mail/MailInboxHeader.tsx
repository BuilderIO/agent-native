import {
  housePartProps,
  useHousePart,
  useIsHouseSkin,
} from "@agent-native/toolkit/app/house";
import { useModsOn } from "@agent-native/toolkit/app/house/mods-provider";
import { triggerHapticImpact } from "@agent-native/toolkit/hooks/haptics";
import { IconMenu2, IconPlus, IconSettings, IconX } from "@tabler/icons-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import type { Dispatch, RefObject, SetStateAction } from "react";
import { Link } from "react-router";

import { useTouchOnlyInput } from "../../hooks/use-touch-only-input";
import { useMailExperience } from "../experience/MailExperienceProvider";
import { Button } from "../ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "../ui/tooltip";
import {
  getMailTabSequence,
  writeSelectedMailSplit,
} from "./mail-navigation-state";
import {
  describeAllCountBadge,
  describeSplitCountBadge,
} from "./split-count-badge";
import { revealSplitTab } from "./split-tab-reveal";
import type { InboxSplit } from "./types";
import { usePhoneViewportQuery } from "./use-mail-viewport";

// Header tooltips use the same chip styling as every other tooltip (.mail-source-tooltip in
// mail-workspace.css).
const HEADER_TOOLTIP_CLASS = "mail-source-tooltip";

export const SPLIT_LABEL_KEYS: Partial<Record<string, string>> = {
  inbox: "mail.workspace.folderAllMailBrowserTitle",
  important: "mail.inbox.splitImportant",
  other: "mail.inbox.splitOther",
};

export function MailInboxHeader({
  headerRef,
  lastHeaderControlRef,
  folderTitle,
  listScrolled,
  t,
  onClearSelection,
  onFocusList,
  navigationLabel,
  onOpenNavigation,
  splits: liveSplits,
  activeSplitId,
  splitCountsIncomplete,
  countsUnavailable: liveUnavailable = false,
  allCount: liveCount,
  splitHref,
  onSplitChange,
  toolbar,
  customViewChip,
  setSplitSettingsOpen,
  onAddSplit,
  showAddSplit = false,
  selectionControl,
  demoAccount = false,
  activeFilterLabels,
  onClearFilters,
}: {
  headerRef: RefObject<HTMLElement | null>;
  lastHeaderControlRef: RefObject<HTMLElement | null>;
  folderTitle: string | undefined;
  listScrolled: boolean;
  t: (key: string, options?: Record<string, unknown>) => string;
  onClearSelection: (() => void) | undefined;
  onFocusList: () => boolean;
  navigationLabel: string | undefined;
  onOpenNavigation: () => void;
  splits: InboxSplit[];
  activeSplitId: string;
  splitCountsIncomplete: boolean;
  countsUnavailable?: boolean;
  allCount?: { total: number; complete: boolean } | undefined;
  splitHref: (splitId: string) => {
    pathname: string;
    search: string;
    hash: string;
  };
  onSplitChange: (splitId: string) => void;
  toolbar: ReactNode;
  customViewChip?: ReactNode;
  setSplitSettingsOpen: Dispatch<SetStateAction<boolean>>;
  onAddSplit?: (() => void) | undefined;
  showAddSplit?: boolean | undefined;
  selectionControl?: ReactNode;
  demoAccount?: boolean | undefined;
  activeFilterLabels?: readonly string[] | undefined;
  onClearFilters?: (() => void) | undefined;
}) {
  const native = useMailExperience()?.data?.profile === "agent-native";
  const isHouse = useIsHouseSkin();
  const phone = usePhoneViewportQuery();
  const topbarPart = useHousePart("shell.topbar");
  const segmentedPart = useHousePart("nav.segmented");
  const touchOnlyInput = useTouchOnlyInput();
  const [folderTooltipOpen, setFolderTooltipOpen] = useState(false);
  const keyboardFocusRef = useRef(false);
  const pointerOriginRef = useRef<{ x: number; y: number } | null>(null);
  const pointerMovedRef = useRef(false);
  useEffect(() => {
    const trackPointer = (event: PointerEvent) => {
      const origin = pointerOriginRef.current;
      if (!origin) {
        pointerOriginRef.current = { x: event.clientX, y: event.clientY };
        return;
      }
      if (origin.x !== event.clientX || origin.y !== event.clientY)
        pointerMovedRef.current = true;
    };
    window.addEventListener("pointermove", trackPointer);
    return () => window.removeEventListener("pointermove", trackPointer);
  }, []);
  useEffect(() => {
    const markKeyboardFocus = (event: KeyboardEvent) => {
      if (event.key === "Tab") keyboardFocusRef.current = true;
    };
    const clearKeyboardFocus = () => {
      keyboardFocusRef.current = false;
    };
    window.addEventListener("keydown", markKeyboardFocus);
    window.addEventListener("pointerdown", clearKeyboardFocus);
    return () => {
      window.removeEventListener("keydown", markKeyboardFocus);
      window.removeEventListener("pointerdown", clearKeyboardFocus);
    };
  }, []);
  const tabStripRef = useRef<HTMLDivElement>(null);
  const tabData = {
    splits: liveSplits,
    allCount: liveCount,
    countsUnavailable: liveUnavailable,
  };
  const [pressedTabs, setPressedTabs] = useState<
    (typeof tabData & { pointerId: number }) | null
  >(null);
  if (
    pressedTabs &&
    (folderTitle ||
      pressedTabs.splits.some(
        (tab) => !liveSplits.some((split) => split.id === tab.id),
      ))
  )
    setPressedTabs(null);
  const { splits, allCount, countsUnavailable } = pressedTabs ?? tabData;
  const tabs = getMailTabSequence(splits, useModsOn());
  const splitIds = tabs.map((split) => split.id).join("\u0000");
  const [pendingSplit, setPendingSplit] = useState<{
    from: string;
    to: string;
  } | null>(null);
  if (pendingSplit && pendingSplit.from !== activeSplitId)
    setPendingSplit(null);
  const shownSplitId =
    pendingSplit && pendingSplit.from === activeSplitId
      ? pendingSplit.to
      : activeSplitId;
  const focusCycledSplitRef = useRef(false);
  useEffect(() => {
    const onSplitCycled = () => {
      focusCycledSplitRef.current = true;
    };
    window.addEventListener("mail:split-cycled", onSplitCycled);
    return () => window.removeEventListener("mail:split-cycled", onSplitCycled);
  }, []);
  useEffect(() => {
    const strip = tabStripRef.current;
    if (strip && strip.scrollLeft < 1) strip.scrollLeft = 0;
    const tab = strip?.querySelector<HTMLElement>(
      '[data-split-tab][data-split-active="true"]',
    );
    if (strip && tab) revealSplitTab(strip, tab);
    if (focusCycledSplitRef.current && tab) {
      focusCycledSplitRef.current = false;
      tab.focus({ preventScroll: true });
    }
  }, [shownSplitId, splitIds]);
  const addSplit = showAddSplit ? (
    <button
      aria-label={isHouse ? t("mail.inbox.addSplit") : undefined}
      className="mail-inbox-add-split flex shrink-0 items-center gap-1 rounded-sm px-1.5 py-0.5 text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring max-md:min-h-11"
      data-inbox-add-split
      onClick={() => onAddSplit?.()}
      type="button"
    >
      <IconPlus
        aria-hidden="true"
        className="mail-inbox-add-split-icon"
        size={14}
        stroke={1.75}
      />
      <span className="mail-inbox-add-split-label truncate">
        {t("mail.inbox.addSplit")}
      </span>
    </button>
  ) : null;
  return (
    <nav
      ref={headerRef}
      onFocusCapture={(event) => {
        if (
          event.target instanceof HTMLElement &&
          event.target.matches("a, button")
        ) {
          lastHeaderControlRef.current = event.target;
        }
      }}
      aria-label={folderTitle ?? t("mail.inbox.splitsLabel")}
      data-split-header
      {...topbarPart}
      className="mail-inbox-header relative flex shrink-0 items-center pr-5"
      onKeyDown={(event) => {
        if (
          (event.key !== "ArrowLeft" && event.key !== "ArrowRight") ||
          event.altKey ||
          event.ctrlKey ||
          event.metaKey ||
          event.shiftKey ||
          !(event.target instanceof HTMLElement) ||
          !event.target.matches("a, button")
        )
          return;
        const controls = Array.from(
          event.currentTarget.querySelectorAll<HTMLElement>(
            "a[href], button:not(:disabled)",
          ),
        ).filter((element) => element.getClientRects().length > 0);
        const index = controls.indexOf(event.target);
        const next = controls[index + (event.key === "ArrowRight" ? 1 : -1)];
        if (index >= 0 && next) {
          event.preventDefault();
          next.focus();
        }
      }}
      onClick={(event) => {
        if (
          event.target instanceof Element &&
          event.target.closest(
            "button, a, input, select, textarea, [role='button']",
          )
        ) {
          return;
        }
        onClearSelection?.();
        onFocusList();
      }}
    >
      {selectionControl ? (
        <div className="mail-inbox-selection-slot">{selectionControl}</div>
      ) : (
        <TooltipProvider delayDuration={600} disableHoverableContent>
          <Tooltip
            open={folderTooltipOpen}
            onOpenChange={(next: boolean) => {
              if (!next) setFolderTooltipOpen(false);
            }}
          >
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={
                  navigationLabel ?? t("mail.navigation.switchFolders")
                }
                title={navigationLabel ?? t("mail.navigation.switchFolders")}
                onClick={() => {
                  setFolderTooltipOpen(false);
                  onOpenNavigation();
                }}
                onFocus={(event) => {
                  const fromKeyboard =
                    !demoAccount &&
                    !touchOnlyInput &&
                    keyboardFocusRef.current &&
                    event.currentTarget.matches(":focus-visible");
                  keyboardFocusRef.current = false;
                  if (fromKeyboard) setFolderTooltipOpen(true);
                }}
                onBlur={() => setFolderTooltipOpen(false)}
                onPointerEnter={(event) => {
                  if (event.pointerType === "mouse" && pointerMovedRef.current)
                    setFolderTooltipOpen(true);
                }}
                onPointerLeave={() => setFolderTooltipOpen(false)}
                onPointerDown={() => setFolderTooltipOpen(false)}
                data-split-nav-button
                className={`mail-inbox-nav-button flex shrink-0 items-center justify-center rounded-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring ${native ? "mail-inbox-nav-native" : ""}`}
              >
                <IconMenu2 aria-hidden="true" className="size-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent
              side="bottom"
              sideOffset={6}
              className={`${HEADER_TOOLTIP_CLASS} pointer-events-none`}
            >
              {t("mail.navigation.folders")}
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      )}
      {folderTitle ? (
        <h1
          className="mail-folder-title min-w-0 flex-1 truncate"
          data-folder-title
        >
          {folderTitle}
        </h1>
      ) : (
        <div className="mail-inbox-split-controls">
          <div
            ref={tabStripRef}
            className="mail-inbox-split-tabs flex min-w-0 flex-1 items-center overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            data-split-tabs
            {...segmentedPart}
            onPointerDownCapture={(event) => {
              if (event.pointerType === "touch") {
                setPressedTabs({ ...tabData, pointerId: event.pointerId });
              }
            }}
            onPointerCancelCapture={(event) => {
              if (pressedTabs?.pointerId === event.pointerId)
                setPressedTabs(null);
            }}
            onClick={pressedTabs ? () => setPressedTabs(null) : undefined}
            onPointerUpCapture={(event) => {
              if (pressedTabs?.pointerId !== event.pointerId) return;
              window.setTimeout(() => {
                setPressedTabs((current) =>
                  current === pressedTabs ? null : current,
                );
              }, 1000);
            }}
            data-split-many={splits.length > 2 ? "true" : undefined}
          >
            {tabs.map((entry) => {
              const split: Partial<InboxSplit> & { id: string } = entry;
              const active = split.id === shownSplitId;
              const allBadge =
                split.id === "inbox" && allCount && !countsUnavailable
                  ? describeAllCountBadge(allCount.total, !allCount.complete)
                  : undefined;
              const count = countsUnavailable
                ? undefined
                : (allBadge?.count ?? split.total);
              const badge =
                allBadge === undefined
                  ? describeSplitCountBadge(
                      count,
                      split.complete === false || split.hasMore === true,
                    )
                  : allBadge;
              const showCount = badge !== null;
              const countIncomplete = badge?.incomplete ?? false;
              const countDigits = badge?.digits ?? 0;
              const labelKey = SPLIT_LABEL_KEYS[split.id];
              const splitLabel = labelKey
                ? t(labelKey)
                : (split.name ?? split.id);
              const tab = (
                <Button
                  key={split.id}
                  variant="ghost"
                  asChild
                  className="mail-inbox-split-tab flex shrink-0 items-center justify-start rounded-none whitespace-nowrap font-normal transition-colors hover:bg-transparent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                  <Link
                    to={splitHref(split.id)}
                    aria-current={active ? "page" : undefined}
                    aria-selected={active}
                    data-split-active={active ? "true" : "false"}
                    data-split-tab={split.id}
                    {...housePartProps(isHouse, "nav.segmented-item", {
                      active,
                    })}
                    aria-label={splitLabel}
                    onClick={(event) => {
                      if (
                        event.button !== 0 ||
                        event.metaKey ||
                        event.ctrlKey ||
                        event.shiftKey ||
                        event.altKey
                      ) {
                        return;
                      }
                      event.preventDefault();
                      if (active) return;
                      if (
                        typeof window !== "undefined" &&
                        typeof window.matchMedia === "function" &&
                        window.matchMedia("(pointer: coarse)").matches
                      ) {
                        triggerHapticImpact("light");
                      }
                      setPendingSplit({ from: activeSplitId, to: split.id });
                      try {
                        writeSelectedMailSplit(window.localStorage, split.id);
                      } catch (error) {
                        console.warn(
                          "Mail selected tab could not be saved",
                          error,
                        );
                      }
                      if (
                        split.id === "inbox" ||
                        split.id === "important" ||
                        split.id === "other"
                      ) {
                        try {
                          window.localStorage.setItem(
                            "mail-2.priority-tab",
                            split.id === "inbox" ? "all" : split.id,
                          );
                        } catch (error) {
                          console.warn(
                            "Mail priority tab preference could not be saved",
                            error,
                          );
                        }
                      }
                      onSplitChange(split.id);
                    }}
                  >
                    <div
                      className="Folder-name-label mail-split-label"
                      data-split-label
                    >
                      {splitLabel}
                    </div>
                    {showCount ? (
                      <span
                        data-split-count
                        title={
                          splitCountsIncomplete || countIncomplete
                            ? t("mail.inbox.incompleteCounts")
                            : undefined
                        }
                        data-count-digits={countDigits}
                        data-count-incomplete={
                          countIncomplete ? "true" : undefined
                        }
                        className={[
                          "mail-inbox-split-count",
                          ...badge.classes
                            .filter((name) => name !== "incomplete")
                            .map((name) => `mail-inbox-split-count--${name}`),
                        ].join(" ")}
                      >
                        {count}
                        {countIncomplete ? (
                          <span className="mail-inbox-split-count-plus">+</span>
                        ) : null}
                      </span>
                    ) : null}
                  </Link>
                </Button>
              );
              if (!("name" in entry)) return tab;
              return (
                <div key={split.id} className="flex shrink-0 items-center">
                  {splits.length === 2 && split.id === splits[1]?.id ? (
                    <span
                      aria-hidden="true"
                      className="mail-split-separator px-2 text-base text-muted-foreground"
                    >
                      •
                    </span>
                  ) : null}
                  {split.description ? (
                    <TooltipProvider
                      delayDuration={600}
                      disableHoverableContent
                    >
                      <Tooltip>
                        <TooltipTrigger asChild>{tab}</TooltipTrigger>
                        <TooltipContent
                          align="start"
                          side="bottom"
                          sideOffset={6}
                          className="mail-split-tooltip max-w-[238px] rounded-lg shadow-lg"
                        >
                          <p
                            className="max-h-[50vh] overflow-y-auto break-words text-[14px] leading-5"
                            data-split-tooltip-description
                          >
                            {split.description}
                          </p>
                          {split.shortcut ? (
                            <p className="mt-2 flex w-full items-center justify-between gap-2 text-[13px] leading-5 text-muted-foreground">
                              <span>{split.shortcut.label}</span>
                              <span className="flex items-center gap-1">
                                {split.shortcut.keys.map((key, keyIndex) =>
                                  key.length === 1 ? (
                                    <kbd
                                      key={`${key}:${keyIndex}`}
                                      className="rounded bg-[var(--mail-keyboard-help-keycap-bg)] px-1 py-0.5 leading-none text-[color:var(--mail-keyboard-help-keycap-fg)]"
                                    >
                                      {split.id === "other" && key === "o"
                                        ? "O"
                                        : key}
                                    </kbd>
                                  ) : (
                                    <span key={`${key}:${keyIndex}`}>
                                      {key}
                                    </span>
                                  ),
                                )}
                              </span>
                            </p>
                          ) : null}
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  ) : (
                    tab
                  )}
                </div>
              );
            })}
            {isHouse && phone ? addSplit : null}
          </div>
          {customViewChip}
          {isHouse && phone ? null : addSplit}
          <TooltipProvider delayDuration={600}>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  aria-label={t("mail.workspace.paletteSplitInboxSettings")}
                  className="mail-inbox-settings-button flex size-7 shrink-0 items-center justify-center rounded-sm text-muted-foreground opacity-0 transition-[opacity,colors] hover:bg-accent hover:text-foreground hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  onClick={() => setSplitSettingsOpen(true)}
                  title={t("mail.workspace.paletteSplitInboxSettings")}
                  type="button"
                  variant="ghost"
                  size="icon"
                >
                  <IconSettings aria-hidden="true" className="size-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent
                side="bottom"
                sideOffset={6}
                className={HEADER_TOOLTIP_CLASS}
              >
                {t("mail.workspace.paletteSplitInboxSettings")}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      )}
      {activeFilterLabels?.length && onClearFilters ? (
        <div
          className="mx-2 flex shrink-0 items-center gap-1 rounded-md border border-border bg-muted px-2 text-xs text-muted-foreground"
          data-mail-active-filter="true"
        >
          <span className="max-w-32 truncate">
            {activeFilterLabels.join(", ")}
          </span>
          <Button
            aria-label={t("mail.workspace.clearFilter")}
            className="size-7 shrink-0 p-0"
            onClick={onClearFilters}
            title={t("mail.workspace.clearFilter")}
            type="button"
            variant="ghost"
            size="icon"
          >
            <IconX aria-hidden="true" className="size-3.5" />
          </Button>
        </div>
      ) : null}
      <div className="mail-inbox-toolbar-slot" data-split-toolbar>
        {toolbar}
      </div>
      {listScrolled ? (
        <div
          aria-hidden="true"
          className="mail-inbox-scroll-shadow"
          data-inbox-scroll-shadow
        />
      ) : null}
    </nav>
  );
}
