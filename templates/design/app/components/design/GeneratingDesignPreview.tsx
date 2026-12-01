import { useT } from "@agent-native/core/client/i18n";
import {
  GeneratingFrame,
  StreamingHtmlFrame,
} from "@agent-native/toolkit/app/generation";
import { MAX_SANE_FRAME_DIMENSION_PX } from "@shared/responsive-frame-layout";
import { useEffect, useMemo, useRef, useState } from "react";

import { contentSizeReportBridge } from "@/components/design/design-canvas/content-size-report";
import { withLocalRuntimes } from "@/components/design/design-canvas/local-runtime";
import type { GeneratingDesignPreview as Preview } from "@/hooks/use-generating-design-preview";

export const GENERATING_PREVIEW_DEFAULT_SIZE = { width: 1440, height: 900 };

// The bridge pins `vh` units to the device viewport, so a full-height hero
// cannot grow with the frame it is measured in.
const CONTENT_SIZE_BRIDGE = contentSizeReportBridge();

/**
 * The screen the agent is writing, at its final size, filling in as the HTML
 * streams. Before any HTML arrives it holds a skeleton at that size. With
 * `canvasScale` it is drawn at the canvas zoom; otherwise it fits its column.
 */
export function GeneratingDesignPreview({
  preview,
  savedHtml,
  settling = false,
  canvasScale,
}: {
  preview: Preview | null;
  /** The screen as saved so far, shown whenever no call is streaming. */
  savedHtml?: string | undefined;
  settling?: boolean | undefined;
  canvasScale?: number;
}) {
  const t = useT();
  const surfaceRef = useRef<HTMLDivElement>(null);
  const [fitScale, setFitScale] = useState(0);
  const scale = canvasScale ?? fitScale;
  const width = preview?.width ?? GENERATING_PREVIEW_DEFAULT_SIZE.width;
  const viewportHeight =
    preview?.height ?? GENERATING_PREVIEW_DEFAULT_SIZE.height;
  // Remembered per tool call, and kept while the finished call settles.
  const [measured, setMeasured] = useState({ key: "", height: 0 });
  const contentHeight =
    preview && measured.key === preview.key ? measured.height : 0;
  const height = Math.max(viewportHeight, contentHeight);
  const callKey = preview?.key;
  // A streaming call shows what it has written; between calls the saved
  // screen shows, so each edit of a skeleton-first build drafts in place.
  const source =
    preview?.status === "streaming" && preview.html
      ? preview.html
      : savedHtml || preview?.html || "";
  const html = useMemo(
    () => (source ? withLocalRuntimes(source) : ""),
    [source],
  );

  useEffect(() => {
    const surface = surfaceRef.current;
    if (!surface || canvasScale !== undefined) return;
    const update = () => setFitScale(surface.clientWidth / width);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(surface);
    return () => observer.disconnect();
  }, [canvasScale, width]);

  useEffect(() => {
    if (callKey === undefined) return;
    const onMessage = (event: MessageEvent) => {
      const frame = surfaceRef.current?.querySelector("iframe");
      if (!frame || event.source !== frame.contentWindow) return;
      const data = event.data as { type?: unknown; height?: unknown } | null;
      if (data?.type !== "agent-native:content-size") return;
      const reported = data.height;
      if (
        typeof reported !== "number" ||
        !Number.isFinite(reported) ||
        reported <= 0 ||
        reported > MAX_SANE_FRAME_DIMENSION_PX
      ) {
        return;
      }
      setMeasured((current) =>
        current.key === callKey && current.height === reported
          ? current
          : { key: callKey, height: reported },
      );
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [callKey]);

  return (
    <div
      ref={surfaceRef}
      className={canvasScale === undefined ? "w-full" : undefined}
      style={
        canvasScale === undefined
          ? {
              maxWidth: `min(960px, calc((100vh - 240px) * ${width / viewportHeight}))`,
            }
          : { width: width * canvasScale }
      }
    >
      <GeneratingFrame
        status={
          // A failed call never reads as finished, even while settling.
          preview?.status === "failed"
            ? "failed"
            : settling
              ? "done"
              : html
                ? "streaming"
                : "pending"
        }
        label={t("designEditor.generating")}
        className="[--agent-native-generating-accent:var(--design-editor-accent-color)]"
        surfaceClassName="rounded-md bg-[var(--design-editor-panel-bg)]"
        surfaceStyle={{ aspectRatio: `${width} / ${height}` }}
      >
        {html && scale > 0 ? (
          <StreamingHtmlFrame
            key={preview?.key ?? "saved"}
            html={html}
            title={t("designEditor.generating")}
            baseHref={window.location.href}
            headMarkup={CONTENT_SIZE_BRIDGE}
            style={{
              width,
              height,
              transform: `scale(${scale})`,
              transformOrigin: "top left",
            }}
          />
        ) : undefined}
      </GeneratingFrame>
    </div>
  );
}
