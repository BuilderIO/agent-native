import { useEffect, useRef } from "react";

export const APP_SELECTION_MESSAGE_TYPE = "agentNative.selection";
export const APP_SELECTION_REQUEST_EVENT = "agentNative.selectionRequest";

const MAX_TITLE_LENGTH = 200;

export interface AppSelection {
  /** Stable id of the selected object, unique within `documentId`. */
  id: string;
  /** Id of the document, design, deck or record that holds the selection. */
  documentId: string;
  /** Short human label for the selected object. */
  title: string;
  /** App-defined noun for the selected object, such as `screen` or `element`. */
  kind: string;
  metadata?: Record<string, string | number | boolean>;
}

let latestSelection: AppSelection | null = null;
let lastPostedKey: string | undefined;
let requestListenerInstalled = false;

function requireText(value: unknown, field: string): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new TypeError(`App selection ${field} must be a non-empty string`);
  }
  return value;
}

export function normalizeAppSelection(
  selection: AppSelection | null,
): AppSelection | null {
  if (selection === null) return null;
  const title = requireText(selection.title, "title");
  const normalized: AppSelection = {
    id: requireText(selection.id, "id"),
    documentId: requireText(selection.documentId, "documentId"),
    title:
      title.length > MAX_TITLE_LENGTH
        ? `${title.slice(0, MAX_TITLE_LENGTH - 3)}...`
        : title,
    kind: requireText(selection.kind, "kind"),
  };
  if (selection.metadata) {
    for (const [key, value] of Object.entries(selection.metadata)) {
      if (
        typeof value !== "string" &&
        typeof value !== "boolean" &&
        !(typeof value === "number" && Number.isFinite(value))
      ) {
        throw new TypeError(
          `App selection metadata "${key}" must be a string, finite number or boolean`,
        );
      }
    }
    normalized.metadata = { ...selection.metadata };
  }
  return normalized;
}

function post(selection: AppSelection | null): void {
  window.postMessage(
    { type: APP_SELECTION_MESSAGE_TYPE, data: selection },
    window.location.origin,
  );
  lastPostedKey = JSON.stringify(selection);
}

function installRequestListener(): void {
  if (requestListenerInstalled) return;
  requestListenerInstalled = true;
  window.addEventListener(APP_SELECTION_REQUEST_EVENT, () => {
    post(latestSelection);
  });
}

/**
 * Tells the host app what the person has selected. Posts to this window only
 * when the selection changes, and again whenever the host dispatches
 * `agentNative.selectionRequest`. Pass `null` when nothing is selected.
 */
export function publishAppSelection(selection: AppSelection | null): void {
  const normalized = normalizeAppSelection(selection);
  if (typeof window === "undefined") return;
  latestSelection = normalized;
  installRequestListener();
  if (lastPostedKey === JSON.stringify(normalized)) return;
  post(normalized);
}

/** Publishes `selection` while the calling component is mounted. */
export function useAppSelection(selection: AppSelection | null): void {
  const latest = useRef(selection);
  latest.current = selection;
  const key = JSON.stringify(selection);
  useEffect(() => {
    publishAppSelection(latest.current);
  }, [key]);
  useEffect(() => () => publishAppSelection(null), []);
}
