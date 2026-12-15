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
  canEditDesign,
  openInInteract,
  deleteFrame,
}: {
  designId: string | undefined;
  selectedScreenId: string | undefined;
  capturedFrames: readonly CapturedAppFrame[];
  appScreenId: string | null;
  canEditDesign: boolean;
  openInInteract: (frameId: string) => void;
  deleteFrame: () => void;
}): AppFrameOrigin | undefined {
  const frame = capturedFrames.find((item) => item.id === selectedScreenId);
  if (!frame) return undefined;
  return {
    page: frame.page,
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
