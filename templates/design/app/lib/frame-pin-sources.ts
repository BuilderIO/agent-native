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

export function useAllFrameElements(): FrameElements {
  return useContext(FramePinSourcesContext);
}
