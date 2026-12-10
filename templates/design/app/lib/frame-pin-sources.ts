import type { CapturedElement } from "@shared/app-frames";
import { createContext, useContext } from "react";

export type FrameElements = Readonly<
  Record<string, Readonly<Record<string, CapturedElement>>>
>;

export const FramePinSourcesContext = createContext<FrameElements>({});

export function useFrameElements(
  frameId: string | null,
): Readonly<Record<string, CapturedElement>> | undefined {
  const byFrame = useContext(FramePinSourcesContext);
  return frameId === null ? undefined : byFrame[frameId];
}

export const FramePinRunIdsContext = createContext<
  Readonly<Record<string, string | null>>
>({});

export function useFrameCaptureRunId(frameId: string | null): string | null {
  const byFrame = useContext(FramePinRunIdsContext);
  return frameId === null ? null : (byFrame[frameId] ?? null);
}

export function useAllFrameElements(): FrameElements {
  return useContext(FramePinSourcesContext);
}
