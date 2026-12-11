export interface SourceAnchor {
  file: string;
  line: number;
  column: number;
}

export interface FrameLocation {
  route: string;
  state?: string;
  width: number;
}

export interface CapturedElement {
  anchor: SourceAnchor;
  dataBound?: string[];
  copies?: number;
  variant?: string;
  tokens?: Record<string, string>;
  text?: string;
}

export type FrameCaptureScope = "page" | "viewport" | { nodeId: string };

export interface AppFrameCapture {
  location: FrameLocation;
  scope: FrameCaptureScope;
  capturedAt: string;
  capturedAfterRunId: string | null;
  elements: Record<string, CapturedElement>;
  sourceScreenId?: string;
  currentCaptureId: string;
  earlierCaptureIds: string[];
}

export type HelperScriptRequest =
  | { type: "agent-native:navigate"; location: Omit<FrameLocation, "width"> }
  | {
      type: "agent-native:review-anchor-at-point";
      correlationId: string;
      x: number;
      y: number;
      withSourceAnchor?: boolean;
    };

export type HelperScriptReply =
  | { type: "agent-native:live-route-path"; routePath: string }
  | {
      type: "agent-native:review-anchor-at-point-result";
      correlationId: string;
      nodeId?: string;
      hitSelector?: string;
      tagName?: string;
      rect?: { left: number; top: number; width: number; height: number };
      sourceAnchor?: SourceAnchor;
    };
