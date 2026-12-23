import {
  parseRawSourceMaps,
  sourceFilesFromMaps,
  type SourceFile,
} from "@shared/source-files";
import { useCallback, useEffect, useRef, useState } from "react";

import {
  interactFrameForMessage,
  interactFrameForScreen,
  postToInteractFrame,
} from "../interact-capture-frames";

const REQUEST_TIMEOUT_MS = 15_000;

export type InteractSourceFiles =
  | { status: "idle" | "loading" }
  | {
      status: "ready";
      files: SourceFile[];
      truncated: boolean;
      failed: number;
    }
  | { status: "error"; reason: "timeout" | "unreadable" | "no-frame" };

export function useInteractSourceFiles({
  open,
  screenId,
}: {
  open: boolean;
  screenId: string | null;
}): { state: InteractSourceFiles; refresh: () => void } {
  const [state, setState] = useState<InteractSourceFiles>({ status: "idle" });
  const requestIdRef = useRef(0);
  const [nonce, setNonce] = useState(0);
  const refresh = useCallback(() => setNonce((value) => value + 1), []);

  useEffect(() => {
    if (!open || !screenId) {
      setState({ status: "idle" });
      return;
    }
    const frame = interactFrameForScreen(screenId);
    if (!frame) {
      setState({ status: "error", reason: "no-frame" });
      return;
    }
    requestIdRef.current += 1;
    const requestId = requestIdRef.current;
    setState({ status: "loading" });

    const timer = window.setTimeout(
      () => setState({ status: "error", reason: "timeout" }),
      REQUEST_TIMEOUT_MS,
    );
    function onMessage(event: MessageEvent) {
      const data = event.data as {
        type?: string;
        requestId?: number;
        maps?: unknown;
        failed?: unknown;
        truncated?: unknown;
      } | null;
      if (data?.type !== "agent-native:source-files") return;
      if (data.requestId !== requestId) return;
      if (interactFrameForMessage(event) !== frame) return;
      window.clearTimeout(timer);
      const { maps, invalid } = parseRawSourceMaps(data.maps);
      const failed =
        invalid + (typeof data.failed === "number" ? data.failed : 0);
      if (maps.length === 0 && failed > 0) {
        setState({ status: "error", reason: "unreadable" });
        return;
      }
      const found = sourceFilesFromMaps(maps);
      setState({
        status: "ready",
        files: found.files,
        truncated: found.truncated || data.truncated === true,
        failed,
      });
    }
    window.addEventListener("message", onMessage);
    if (
      !postToInteractFrame(frame, {
        type: "agent-native:list-source-files",
        requestId,
      })
    ) {
      window.clearTimeout(timer);
      setState({ status: "error", reason: "no-frame" });
    }
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("message", onMessage);
    };
  }, [open, screenId, nonce]);

  return { state, refresh };
}
