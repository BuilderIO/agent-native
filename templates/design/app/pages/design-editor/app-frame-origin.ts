import type { CapturedElement } from "@shared/app-frames";
import type { PendingChange } from "@shared/pending-changes";

import type { AppFrameOrigin } from "@/components/design/edit-panel/app-frame-origin-section";
import { sendToDesignAgentChat } from "@/lib/agent-chat";

export interface CapturedAppFrame {
  id: string;
  name: string;
  page: string;
  route: string;
  state?: string;
  width?: number;
  capturedAt?: string;
}

export function appFrameOriginFor({
  designId,
  selectedScreenId,
  capturedFrames,
  appScreenId,
  liveRoute,
  changes,
  elements,
  canEditDesign,
  openInInteract,
  makeCopy,
  deleteFrame,
}: {
  designId: string | undefined;
  selectedScreenId: string | undefined;
  capturedFrames: readonly CapturedAppFrame[];
  appScreenId: string | null;
  liveRoute: string | undefined;
  changes: readonly PendingChange[];
  elements: Readonly<Record<string, Record<string, CapturedElement>>>;
  canEditDesign: boolean;
  openInInteract: (frameId: string) => void;
  makeCopy: () => void;
  deleteFrame: () => void;
}): AppFrameOrigin | undefined {
  if (appScreenId && selectedScreenId === appScreenId) {
    return {
      live: true,
      page: liveRoute ?? "/",
      onMakeCopy: canEditDesign ? makeCopy : undefined,
      onOpenInInteract: () => openInInteract(appScreenId),
    };
  }
  const frame = capturedFrames.find((item) => item.id === selectedScreenId);
  if (!frame) return undefined;
  return {
    page: frame.page,
    differs: placesChanged(
      changes.filter((change) => change.frameId === frame.id),
      elements[frame.id] ?? {},
    ),
    ...(frame.width === undefined ? {} : { width: frame.width }),
    ...(frame.capturedAt && Number.isFinite(Date.parse(frame.capturedAt))
      ? { capturedAt: frame.capturedAt }
      : {}),
    onAskAgent: () =>
      sendToDesignAgentChat({
        message: "",
        context: JSON.stringify({ designId, capturedAppFrame: frame }),
        contextLabel: frame.name,
        submit: false,
        openSidebar: true,
      }),
    ...(appScreenId
      ? { onOpenInInteract: () => openInInteract(frame.id) }
      : {}),
    ...(canEditDesign ? { onDelete: deleteFrame } : {}),
  };
}

function placesChanged(
  changes: readonly PendingChange[],
  elements: Record<string, CapturedElement>,
): { name: string; count: number; leftOut?: boolean }[] {
  const places = new Map<
    string,
    { name: string; count: number; leftOut?: boolean }
  >();
  for (const change of changes) {
    const place = places.get(change.nodeId);
    if (place) {
      place.count += 1;
      continue;
    }
    const text = elements[change.nodeId]?.text?.trim();
    places.set(change.nodeId, {
      name:
        text ||
        (change.anchor
          ? `${change.anchor.file.split("/").pop()}:${change.anchor.line}`
          : change.nodeId),
      count: 1,
      ...(change.anchor ? {} : { leftOut: true }),
    });
  }
  return [...places.values()];
}
