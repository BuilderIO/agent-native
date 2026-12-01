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
}

export type FrameCaptureScope = "page" | "viewport" | { nodeId: string };

export interface AppFrameCapture {
  location: FrameLocation;
  scope: FrameCaptureScope;
  capturedAt: string;
  capturedAfterRunId: string | null;
  elements: Record<string, CapturedElement>;
  currentCaptureId: string;
  earlierCaptureIds: string[];
}

export type HelperScriptRequest =
  | {
      type: "request-runtime-layer-snapshot";
      readinessRequestId?: number;
      capture?: { scope: "page" | "viewport" | "pick" };
    }
  | {
      type: "grant-runtime-layer-snapshot-reservation";
      requestId: number;
      documentId?: string;
      reservationToken?: string;
    }
  | { type: "agent-native:navigate"; location: Omit<FrameLocation, "width"> }
  | { type: "agent-native:review-anchor-at-point"; x: number; y: number };

export type HelperScriptReply =
  | {
      type: "agent-native:runtime-layer-snapshot-reservation-request";
      requestId: number;
      documentId?: string;
    }
  | {
      type: "agent-native:runtime-layer-snapshot";
      requestId: number;
      capture?: {
        html: string;
        route: string;
        width: number;
        elements: AppFrameCapture["elements"];
      };
    }
  | { type: "agent-native:runtime-layer-snapshot-error"; requestId: number }
  | { type: "agent-native:live-route-path"; routePath: string };
