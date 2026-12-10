import type { SourceAnchor } from "@shared/app-frames";
import { parseSourceAnchor } from "@shared/source-files";
import { useEffect, useState } from "react";

import {
  interactFrameForMessage,
  interactFrameForScreen,
  postToInteractFrame,
} from "../interact-capture-frames";

const REPLY_TIMEOUT_MS = 5_000;

interface PickRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export function usePickedSourceAnchor({
  enabled,
  screenId,
  pickRect,
}: {
  enabled: boolean;
  screenId: string | null;
  pickRect: PickRect | null;
}): SourceAnchor | null {
  const [anchor, setAnchor] = useState<SourceAnchor | null>(null);
  const left = pickRect?.left;
  const top = pickRect?.top;
  const width = pickRect?.width;
  const height = pickRect?.height;

  useEffect(() => {
    setAnchor(null);
    if (
      !enabled ||
      !screenId ||
      left === undefined ||
      top === undefined ||
      width === undefined ||
      height === undefined
    ) {
      return;
    }
    const frame = interactFrameForScreen(screenId);
    const frameRect = frame?.getBoundingClientRect();
    if (!frame || !frameRect || frameRect.width === 0) return;
    const correlationId = crypto.randomUUID();
    const scale = frame.clientWidth / frameRect.width;
    function onMessage(event: MessageEvent) {
      const data = event.data as {
        type?: string;
        correlationId?: string;
        sourceAnchor?: unknown;
      } | null;
      if (data?.type !== "agent-native:review-anchor-at-point-result") return;
      if (data.correlationId !== correlationId) return;
      if (interactFrameForMessage(event) !== frame) return;
      window.clearTimeout(timer);
      setAnchor(parseSourceAnchor(data.sourceAnchor));
    }
    const timer = window.setTimeout(() => {
      window.removeEventListener("message", onMessage);
    }, REPLY_TIMEOUT_MS);
    window.addEventListener("message", onMessage);
    postToInteractFrame(frame, {
      type: "agent-native:review-anchor-at-point",
      correlationId,
      x: (left + width / 2 - frameRect.left) * scale,
      y: (top + height / 2 - frameRect.top) * scale,
      withSourceAnchor: true,
    });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("message", onMessage);
    };
  }, [enabled, screenId, left, top, width, height]);

  return anchor;
}
