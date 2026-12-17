import type { CalendarColor } from "@shared/types";
import { useSyncExternalStore } from "react";

export interface AgentTeammateOverlay {
  email: string;
  visible: boolean;
  color: CalendarColor;
  pinned: boolean;
}

export interface AgentTeammateOverlayPatch {
  email: string;
  visible?: boolean;
  color?: CalendarColor;
  pinned?: boolean;
}

export interface AgentTeammateOverlayCommand {
  overlays?: readonly AgentTeammateOverlayPatch[];
}

interface CalendarAgentUiState {
  selectedEventIds: readonly string[];
  teammateOverlayEmails: readonly string[];
  teammateOverlays: readonly AgentTeammateOverlay[];
}

const EMPTY: readonly string[] = [];
const EMPTY_OVERLAYS: readonly AgentTeammateOverlay[] = [];
let state: CalendarAgentUiState = {
  selectedEventIds: EMPTY,
  teammateOverlayEmails: EMPTY,
  teammateOverlays: EMPTY_OVERLAYS,
};
const listeners = new Set<() => void>();

function sameList(left: readonly string[], right: readonly string[]) {
  return (
    left.length === right.length &&
    left.every((value, index) => value === right[index])
  );
}

function overlayKey(overlay: AgentTeammateOverlay) {
  return JSON.stringify([
    overlay.email,
    overlay.visible,
    overlay.color,
    overlay.pinned,
  ]);
}

function sameOverlays(
  left: readonly AgentTeammateOverlay[],
  right: readonly AgentTeammateOverlay[],
) {
  return sameList(left.map(overlayKey), right.map(overlayKey));
}

function publish(patch: Partial<CalendarAgentUiState>) {
  const next = { ...state, ...patch };
  if (
    sameList(next.selectedEventIds, state.selectedEventIds) &&
    sameList(next.teammateOverlayEmails, state.teammateOverlayEmails) &&
    sameOverlays(next.teammateOverlays, state.teammateOverlays)
  ) {
    return;
  }
  state = next;
  for (const listener of listeners) listener();
}

export function publishAgentSelectedEventIds(ids: readonly string[] | null) {
  publish({ selectedEventIds: ids?.length ? [...ids] : EMPTY });
}

export function publishAgentTeammateOverlayEmails(emails: readonly string[]) {
  publish({
    teammateOverlayEmails: emails.length ? [...emails] : EMPTY,
    teammateOverlays: EMPTY_OVERLAYS,
  });
}

export function publishAgentTeammateOverlays(
  overlays: readonly AgentTeammateOverlay[],
) {
  publish({
    teammateOverlays: overlays.length ? [...overlays] : EMPTY_OVERLAYS,
    teammateOverlayEmails: overlays.some((overlay) => overlay.visible)
      ? overlays
          .filter((overlay) => overlay.visible)
          .map((overlay) => overlay.email.toLowerCase())
          .sort()
      : EMPTY,
  });
}

const selectionRequestListeners = new Set<(ids: readonly string[]) => void>();

export function requestAgentSelectedEventIds(ids: readonly string[]) {
  for (const listener of selectionRequestListeners) listener(ids);
}

export function onAgentSelectedEventIds(
  listener: (ids: readonly string[]) => void,
) {
  selectionRequestListeners.add(listener);
  return () => {
    selectionRequestListeners.delete(listener);
  };
}

const clearListeners = new Set<() => void>();

export function requestAgentTeammateOverlayClear() {
  for (const listener of clearListeners) listener();
}

export function onAgentTeammateOverlayClear(listener: () => void) {
  clearListeners.add(listener);
  return () => {
    clearListeners.delete(listener);
  };
}

const overlayRequestListeners = new Set<
  (command: AgentTeammateOverlayCommand) => void
>();

export function requestAgentTeammateOverlays(
  command: AgentTeammateOverlayCommand,
) {
  for (const listener of overlayRequestListeners) listener(command);
}

export function onAgentTeammateOverlays(
  listener: (command: AgentTeammateOverlayCommand) => void,
) {
  overlayRequestListeners.add(listener);
  return () => {
    overlayRequestListeners.delete(listener);
  };
}

const travelTimeZoneListeners = new Set<(zone: string | null) => void>();

export function requestAgentTravelTimeZone(zone: string | null) {
  for (const listener of travelTimeZoneListeners) listener(zone);
}

export function onAgentTravelTimeZone(listener: (zone: string | null) => void) {
  travelTimeZoneListeners.add(listener);
  return () => {
    travelTimeZoneListeners.delete(listener);
  };
}

export function useCalendarAgentUiState(): CalendarAgentUiState {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
    () => state,
  );
}
