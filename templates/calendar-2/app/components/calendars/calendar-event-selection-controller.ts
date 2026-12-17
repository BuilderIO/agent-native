import type { CalendarEvent, CalendarSource } from "@shared/types";
import type { Dispatch, RefObject, SetStateAction } from "react";

import type {
  EditTarget,
  EventEditorBeforeClose,
  FocusEditorTarget,
} from "@/components/calendar-event-helpers";
import {
  canEditCalendarEvent,
  canOpenCalendarEventEditor,
} from "@/components/calendars/calendar-event-permissions";

/**
 * The event the editor starts from once the popover has saved a rename. The saved title is a real
 * title, so the "(No title)" placeholder flag must not survive it or the pending-changes list diffs
 * the saved title against an empty previous one.
 */
export function eventWithCommittedTitle(
  event: CalendarEvent,
  savedTitle: string | undefined,
): CalendarEvent {
  if (savedTitle === undefined) return event;
  const { titleMissing: _placeholder, ...rest } = event;
  return { ...rest, title: savedTitle };
}

/**
 * Whether a single click on an event opens the EDITOR.
 *
 * Row 598 / Steve 11/12: "there is the read-only version of the details panel/popover and the editable version
 * too that when you click you see". The old rule opened the editor only on a narrow screen or when the grid had
 * lost focus, so a normal click on a writable event showed a read-only surface first and needed a second
 * gesture to edit. A writable event now opens its editor on one click, docked or floating. Only an event the
 * user genuinely cannot edit keeps a read-only view.
 */
export function shouldOpenEditor(input: {
  canEdit: boolean;
  keepGridFocus?: boolean | undefined;
}): boolean {
  return input.canEdit;
}

type PopoverState = { eventId: string; anchor: HTMLElement };
type SelectionContext = {
  editTarget: EditTarget;
  locationKey: string;
  owner: string | null;
  activeTab: "current" | "agent";
  groupSelection?: readonly string[] | null;
};

export function captureCalendarSelectionContext({
  eventSelectionContextRef,
  eventSelectionIntentRef,
  calendarStudioActiveRef,
}: {
  eventSelectionContextRef: RefObject<SelectionContext>;
  eventSelectionIntentRef: RefObject<number>;
  calendarStudioActiveRef: RefObject<boolean>;
}): () => boolean {
  const context = eventSelectionContextRef.current;
  const intent = eventSelectionIntentRef.current;
  const browserUrl =
    typeof window === "undefined" ? null : window.location.href;
  return () =>
    (typeof window === "undefined" ? null : window.location.href) ===
      browserUrl &&
    calendarStudioActiveRef.current &&
    eventSelectionIntentRef.current === intent &&
    eventSelectionContextRef.current.editTarget === context.editTarget &&
    eventSelectionContextRef.current.locationKey === context.locationKey &&
    eventSelectionContextRef.current.owner === context.owner &&
    eventSelectionContextRef.current.activeTab === context.activeTab &&
    eventSelectionContextRef.current.groupSelection === context.groupSelection;
}

export function createCalendarEventSelectionController({
  eventSelectionIntentRef,
  eventSelectionContextRef,
  calendarStudioActiveRef,
  selectedEventAnchorRef,
  eventPopoverRef,
  eventPopoverEditableRef,
  closeEventPopoverRef,
  editorBeforeCloseRef,
  detailsRailVisibleRef,
  detailsRailVisible,
  editTarget,
  calendars,
  commitPopoverTitle,
  setDetailsRailVisible,
  setActiveTab,
  setEditTarget,
  setEventPopover,
  setMobilePanelOpen,
  requestEditorFocus,
  eventSelectionDate,
  updateUrl,
  navigateToSearchEvent,
  ensureSearchEventCalendarVisible,
  captureEditorOpener,
  beforeChangePanel,
}: {
  eventSelectionIntentRef: RefObject<number>;
  eventSelectionContextRef: RefObject<SelectionContext>;
  calendarStudioActiveRef: RefObject<boolean>;
  selectedEventAnchorRef: RefObject<PopoverState | null>;
  eventPopoverRef: RefObject<PopoverState | null>;
  eventPopoverEditableRef: RefObject<boolean>;
  closeEventPopoverRef: RefObject<
    (preserveSelection?: boolean | "replace") => Promise<boolean>
  >;
  editorBeforeCloseRef: RefObject<EventEditorBeforeClose>;
  detailsRailVisibleRef: RefObject<boolean>;
  detailsRailVisible: boolean;
  editTarget: EditTarget;
  calendars: CalendarSource[];
  commitPopoverTitle: (eventId: string) => Promise<string | null | undefined>;
  setDetailsRailVisible: Dispatch<SetStateAction<boolean>>;
  setActiveTab: Dispatch<SetStateAction<"current" | "agent">>;
  setEditTarget: Dispatch<SetStateAction<EditTarget>>;
  setEventPopover: Dispatch<SetStateAction<PopoverState | null>>;
  setMobilePanelOpen: Dispatch<SetStateAction<boolean>>;
  requestEditorFocus: (target: FocusEditorTarget | null) => void;
  eventSelectionDate: (event: CalendarEvent) => string;
  updateUrl: (patch: { date: string; eventId: string }) => void;
  navigateToSearchEvent: (event: CalendarEvent, switchDate: boolean) => void;
  ensureSearchEventCalendarVisible: (event: CalendarEvent) => Promise<boolean>;
  captureEditorOpener?: (() => void) | undefined;
  beforeChangePanel?: (() => Promise<boolean>) | undefined;
}) {
  const captureEventReplacementSelection = (
    eventId: string,
    selected: boolean,
  ) => {
    const isCurrent = captureCalendarSelectionContext({
      eventSelectionContextRef,
      eventSelectionIntentRef,
      calendarStudioActiveRef,
    });
    return (replacement: CalendarEvent) => {
      if (!selected || replacement.id === eventId || !isCurrent()) return;
      eventSelectionIntentRef.current += 1;
      eventPopoverRef.current = null;
      selectedEventAnchorRef.current = null;
      eventPopoverEditableRef.current = false;
      setEventPopover(null);
      setDetailsRailVisible(true);
      setActiveTab("current");
      const canEditReplacement = canEditCalendarEvent(replacement, calendars);
      if (canEditReplacement) captureEditorOpener?.();
      setEditTarget(
        canEditReplacement ? { mode: "edit", event: replacement } : null,
      );
      requestEditorFocus(null);
      setMobilePanelOpen(true);
      updateUrl({
        date: eventSelectionDate(replacement),
        eventId: replacement.id,
      });
    };
  };
  const openEventEditor = async (
    event: CalendarEvent,
    focus: FocusEditorTarget | null = "title",
    options?: { preserveAddress?: boolean },
  ) => {
    if (beforeChangePanel && !(await beforeChangePanel())) return;
    eventSelectionIntentRef.current += 1;
    if (!canOpenCalendarEventEditor(event, calendars)) return;
    const savedTitle = await commitPopoverTitle(event.id);
    if (savedTitle === null) return;
    const editEvent = eventWithCommittedTitle(event, savedTitle);
    if (!(await closeEventPopoverRef.current(true))) return;
    if (
      editTarget &&
      (editTarget.mode !== "edit" || editTarget.event.id !== event.id) &&
      !(await editorBeforeCloseRef.current("switch"))
    ) {
      return;
    }
    setDetailsRailVisible(true);
    setActiveTab("current");
    captureEditorOpener?.();
    setEditTarget((current) =>
      current?.mode === "edit" && current.event.id === editEvent.id
        ? current
        : { mode: "edit", event: editEvent },
    );
    requestEditorFocus(focus);
    setMobilePanelOpen(true);
    if (!options?.preserveAddress) {
      updateUrl({
        date: eventSelectionDate(editEvent),
        eventId: editEvent.id,
      });
    }
  };
  // The day plan replaces its own list, so it has no persistent DOM anchor.
  // Use the grid's inline editor and permission check without anchoring to a
  // button that disappears. Search results still open a preview.
  const activateEvent = (event: CalendarEvent, edit: boolean) => {
    if (edit) captureEditorOpener?.();
    setEditTarget(edit ? { mode: "edit", event } : null);
    requestEditorFocus(null);
  };
  const selectRailEvent = async (
    event: CalendarEvent,
    switchDate: boolean,
    source: "search" | "agenda",
  ) => {
    if (beforeChangePanel && !(await beforeChangePanel())) return;
    eventSelectionIntentRef.current += 1;
    if (!(await closeEventPopoverRef.current(true))) return;
    if (editTarget && !(await editorBeforeCloseRef.current("switch"))) return;
    setActiveTab("current");
    setDetailsRailVisible(true);
    if (source === "agenda") selectedEventAnchorRef.current = null;
    activateEvent(
      event,
      source === "agenda" &&
        shouldOpenEditor({ canEdit: canEditCalendarEvent(event, calendars) }),
    );
    setMobilePanelOpen(true);
    navigateToSearchEvent(event, switchDate);
    void ensureSearchEventCalendarVisible(event);
  };
  const selectSearchEvent = (event: CalendarEvent, switchDate: boolean) =>
    selectRailEvent(event, switchDate, "search");
  const selectAgendaEvent = (event: CalendarEvent) =>
    selectRailEvent(event, true, "agenda");
  const openEventPopover = async (
    event: CalendarEvent,
    anchor: HTMLElement,
    options?: { keepGridFocus?: boolean; anchoredPopover?: boolean },
  ) => {
    if (beforeChangePanel && !(await beforeChangePanel())) return;
    if (event.holdGroupId) {
      await selectSearchEvent(event, true);
      return;
    }
    if (!eventPopoverRef.current && !editTarget) {
      eventSelectionIntentRef.current += 1;
      const canEdit = canEditCalendarEvent(event, calendars);
      const openEditor = shouldOpenEditor({ canEdit });
      if (detailsRailVisible && !options?.anchoredPopover) {
        selectedEventAnchorRef.current = { eventId: event.id, anchor };
        activateEvent(event, openEditor);
        setActiveTab("current");
        setMobilePanelOpen(true);
      } else {
        const next = { eventId: event.id, anchor };
        eventPopoverRef.current = next;
        selectedEventAnchorRef.current = next;
        eventPopoverEditableRef.current = canEdit;
        activateEvent(event, openEditor);
        setEventPopover(next);
        setMobilePanelOpen(false);
      }
      updateUrl({ date: eventSelectionDate(event), eventId: event.id });
      return;
    }
    if (
      eventPopoverRef.current &&
      eventPopoverRef.current.eventId !== event.id
    ) {
      const canEdit = canEditCalendarEvent(event, calendars);
      const next = { eventId: event.id, anchor };
      eventSelectionIntentRef.current += 1;
      eventPopoverRef.current = next;
      selectedEventAnchorRef.current = next;
      eventPopoverEditableRef.current = canEdit;
      activateEvent(event, shouldOpenEditor({ canEdit }));
      setEventPopover(next);
      setMobilePanelOpen(false);
      updateUrl({ date: eventSelectionDate(event), eventId: event.id });
      return;
    }
    const intent = ++eventSelectionIntentRef.current;
    const context = eventSelectionContextRef.current;
    // A month grid has no room for the side panel, so the chip keeps its own
    // anchored popover there even while the rail is open.
    if (
      !eventPopoverRef.current &&
      detailsRailVisible &&
      !options?.anchoredPopover
    ) {
      const editorCanClose =
        !editTarget || (await editorBeforeCloseRef.current("switch"));
      if (!editorCanClose) return;
      if (
        !calendarStudioActiveRef.current ||
        eventSelectionIntentRef.current !== intent ||
        eventSelectionContextRef.current.editTarget !== context.editTarget ||
        eventSelectionContextRef.current.locationKey !== context.locationKey ||
        eventSelectionContextRef.current.owner !== context.owner ||
        eventSelectionContextRef.current.activeTab !== context.activeTab ||
        !detailsRailVisibleRef.current
      )
        return;
      const canEdit = canEditCalendarEvent(event, calendars);
      const openEditor = shouldOpenEditor({ canEdit });
      selectedEventAnchorRef.current = { eventId: event.id, anchor };
      activateEvent(event, openEditor);
      setActiveTab("current");
      setMobilePanelOpen(true);
      updateUrl({ date: eventSelectionDate(event), eventId: event.id });
      return;
    }
    if (eventPopoverRef.current?.eventId === event.id) {
      await closeEventPopoverRef.current();
      return;
    }
    const replacingPopover = eventPopoverRef.current !== null;
    const popoverCanClose = await closeEventPopoverRef.current("replace");
    if (!popoverCanClose) return;
    const editorCanClose =
      replacingPopover ||
      !editTarget ||
      (await editorBeforeCloseRef.current("switch"));
    if (!editorCanClose) return;
    if (eventSelectionIntentRef.current !== intent) return;
    const canEdit = canEditCalendarEvent(event, calendars);
    const openEditor = shouldOpenEditor({ canEdit });
    const next = { eventId: event.id, anchor };
    eventPopoverRef.current = next;
    selectedEventAnchorRef.current = next;
    eventPopoverEditableRef.current = canEdit;
    activateEvent(event, openEditor);
    setEventPopover(next);
    setMobilePanelOpen(false);
    updateUrl({ date: eventSelectionDate(event), eventId: event.id });
  };
  const openEventPopoverEditor = async (
    event: CalendarEvent,
    anchor: HTMLElement,
    focus: FocusEditorTarget | null = "title",
  ) => {
    eventSelectionIntentRef.current += 1;
    if (detailsRailVisible && !eventPopoverRef.current && !editTarget) {
      await openEventEditor(event, focus);
      return;
    }
    if (!canOpenCalendarEventEditor(event, calendars)) return;
    const savedTitle = await commitPopoverTitle(event.id);
    if (savedTitle === null) return;
    const editEvent = eventWithCommittedTitle(event, savedTitle);
    const current = eventPopoverRef.current;
    if (
      current?.eventId === editEvent.id &&
      eventPopoverEditableRef.current &&
      editTarget?.mode === "edit" &&
      editTarget.event.id === editEvent.id
    ) {
      requestEditorFocus(focus);
      return;
    }
    if (current?.eventId !== editEvent.id) {
      if (current && !(await closeEventPopoverRef.current(true))) return;
      if (
        editTarget &&
        (editTarget.mode !== "edit" || editTarget.event.id !== editEvent.id) &&
        !(await editorBeforeCloseRef.current("switch"))
      ) {
        return;
      }
    }
    const next = { eventId: editEvent.id, anchor };
    eventPopoverRef.current = next;
    eventPopoverEditableRef.current = true;
    setEventPopover(next);
    captureEditorOpener?.();
    setEditTarget({ mode: "edit", event: editEvent });
    requestEditorFocus(focus);
    updateUrl({
      date: eventSelectionDate(editEvent),
      eventId: editEvent.id,
    });
  };
  return {
    captureEventReplacementSelection,
    openEventEditor,
    selectAgendaEvent,
    selectSearchEvent,
    openEventPopover,
    openEventPopoverEditor,
  };
}
