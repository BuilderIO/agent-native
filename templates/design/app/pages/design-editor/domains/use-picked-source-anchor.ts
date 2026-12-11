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

interface Resolved {
  key: string;
  anchor: SourceAnchor | null;
}

export function usePickedSourceAnchor({
  enabled,
  screenId,
  pickRect,
}: {
  enabled: boolean;
  screenId: string | null;
  pickRect: PickRect | null;
}): SourceAnchor | null | undefined {
  const [resolved, setResolved] = useState<Resolved | null>(null);
  const left = pickRect?.left;
  const top = pickRect?.top;
  const width = pickRect?.width;
  const height = pickRect?.height;
  const key =
    enabled && screenId && left !== undefined && top !== undefined
      ? `${screenId}:${left}:${top}:${width}:${height}`
      : null;

  useEffect(() => {
    if (
      !key ||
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
    if (!frame || !frameRect || frameRect.width === 0) {
      setResolved({ key, anchor: null });
      return;
    }
    const correlationId = crypto.randomUUID();
    const requestKey: string = key;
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
      setResolved({
        key: requestKey,
        anchor: parseSourceAnchor(data.sourceAnchor),
      });
    }
    const timer = window.setTimeout(() => {
      window.removeEventListener("message", onMessage);
      setResolved({ key: requestKey, anchor: null });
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
  }, [key, screenId, left, top, width, height]);

  if (key === null) return null;
  return resolved?.key === key ? resolved.anchor : undefined;
}
