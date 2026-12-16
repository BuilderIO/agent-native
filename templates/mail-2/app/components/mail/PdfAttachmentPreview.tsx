import { useT } from "@agent-native/core/client/i18n";
import { IconDownload, IconMinus, IconPlus } from "@tabler/icons-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { MailCircularLoader } from "./mail-loading";

type PdfPageProxy = {
  getViewport: (options: { scale: number }) => {
    width: number;
    height: number;
  };
  render: (options: {
    canvas: HTMLCanvasElement;
    canvasContext: CanvasRenderingContext2D;
    viewport: { width: number; height: number };
    transform?: readonly [number, number, number, number, number, number];
  }) => { promise: Promise<void>; cancel: () => void };
};

type PdfDocumentProxy = {
  numPages: number;
  getPage: (pageNumber: number) => Promise<PdfPageProxy>;
  destroy: () => Promise<void>;
};

const ZOOM_STEPS = [0.5, 0.75, 1, 1.25, 1.5, 2] as const;
const DEFAULT_ZOOM_INDEX = 2;
const TARGET_PAGE_WIDTH = 820;

let workerConfigured = false;

async function loadPdfDocument(bytes: Uint8Array): Promise<PdfDocumentProxy> {
  const pdfjs = await import("pdfjs-dist");
  if (!workerConfigured) {
    const workerModule =
      await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
    pdfjs.GlobalWorkerOptions.workerSrc = workerModule.default;
    workerConfigured = true;
  }
  const loadingTask = pdfjs.getDocument({
    data: bytes.slice(),
    useSystemFonts: true,
    isEvalSupported: false,
  });
  return loadingTask.promise as unknown as Promise<PdfDocumentProxy>;
}

function PdfPageCanvas({
  pdf,
  pageNumber,
  zoom,
  containerWidth,
}: {
  pdf: PdfDocumentProxy;
  pageNumber: number;
  zoom: number;
  containerWidth: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let cancelled = false;
    let activeRender: { cancel: () => void } | null = null;

    const renderPage = async () => {
      try {
        const page = await pdf.getPage(pageNumber);
        if (cancelled) return;
        const canvas = canvasRef.current;
        if (!canvas) return;
        const context = canvas.getContext("2d");
        if (!context) return;

        const baseViewport = page.getViewport({ scale: 1 });
        const maxLogicalWidth = Math.max(
          280,
          Math.min(TARGET_PAGE_WIDTH, containerWidth - 24),
        );
        const fitScale =
          baseViewport.width > 0 ? maxLogicalWidth / baseViewport.width : 1;
        const scale = fitScale * zoom;
        const viewport = page.getViewport({ scale });
        const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

        canvas.width = Math.max(1, Math.floor(viewport.width * pixelRatio));
        canvas.height = Math.max(1, Math.floor(viewport.height * pixelRatio));
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        const renderTask = page.render({
          canvas,
          canvasContext: context,
          viewport,
          ...(pixelRatio !== 1
            ? { transform: [pixelRatio, 0, 0, pixelRatio, 0, 0] as const }
            : {}),
        });
        activeRender = renderTask;
        await renderTask.promise;
      } catch (error) {
        if (cancelled) return;
        if (
          error instanceof Error &&
          error.name === "RenderingCancelledException"
        ) {
          return;
        }
      }
    };

    void renderPage();
    return () => {
      cancelled = true;
      activeRender?.cancel();
    };
  }, [pdf, pageNumber, zoom, containerWidth]);

  return (
    <div
      className="mail-pdf-preview-page"
      data-pdf-page={pageNumber}
      aria-label={`Page ${pageNumber}`}
    >
      <canvas ref={canvasRef} className="mail-pdf-preview-canvas" />
    </div>
  );
}

export function PdfAttachmentPreview({
  bytes,
  name,
  downloadUrl,
  downloadName,
}: {
  bytes: Uint8Array;
  name: string;
  downloadUrl: string;
  downloadName: string;
}) {
  const t = useT();
  const [pdf, setPdf] = useState<PdfDocumentProxy | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [zoomIndex, setZoomIndex] = useState(DEFAULT_ZOOM_INDEX);
  const [error, setError] = useState(false);
  const [containerWidth, setContainerWidth] = useState(TARGET_PAGE_WIDTH);
  const pagesRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    let loadedDoc: PdfDocumentProxy | null = null;

    void loadPdfDocument(bytes)
      .then((doc) => {
        if (cancelled) {
          void doc.destroy();
          return;
        }
        loadedDoc = doc;
        setPdf(doc);
        setPageCount(doc.numPages);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      });

    return () => {
      cancelled = true;
      if (loadedDoc) void loadedDoc.destroy();
    };
  }, [bytes]);

  useEffect(() => {
    const el = pagesRef.current;
    if (!el) return;
    const updateWidth = () => {
      if (el.clientWidth > 0) setContainerWidth(el.clientWidth);
    };
    updateWidth();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(updateWidth);
    observer.observe(el);
    return () => observer.disconnect();
  }, [pdf]);

  const handleScroll = useCallback(() => {
    const container = pagesRef.current;
    if (!container) return;
    const pages = container.querySelectorAll<HTMLElement>("[data-pdf-page]");
    if (pages.length === 0) return;
    const containerRect = container.getBoundingClientRect();
    const midpoint = containerRect.top + containerRect.height * 0.4;
    let bestPage = 1;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (const page of pages) {
      const rect = page.getBoundingClientRect();
      const pageCenter = rect.top + rect.height / 2;
      const distance = Math.abs(pageCenter - midpoint);
      const pageNum = Number(page.dataset.pdfPage);
      if (distance < bestDistance && Number.isFinite(pageNum) && pageNum > 0) {
        bestDistance = distance;
        bestPage = pageNum;
      }
    }
    setCurrentPage(bestPage);
  }, []);

  const zoom = ZOOM_STEPS[zoomIndex] ?? 1;

  if (error) {
    return (
      <div className="mail-attachment-preview-status">
        <p role="alert">{t("mail.thread.attachmentError")}</p>
        <a
          href={downloadUrl}
          download={downloadName}
          className="mail-pdf-preview-error-cta"
          aria-label={t("mail.thread.downloadAttachment", { name })}
        >
          <IconDownload size={16} aria-hidden="true" />
          <span>{downloadName}</span>
        </a>
      </div>
    );
  }

  if (!pdf || pageCount === 0) {
    return (
      <div
        role="status"
        aria-label={t("org.loading")}
        className="mail-attachment-preview-status"
      >
        <MailCircularLoader size="medium" inherit />
      </div>
    );
  }

  return (
    <div className="mail-pdf-preview" data-pdf-viewer="true">
      <div className="mail-pdf-preview-toolbar">
        <span
          className="mail-pdf-preview-page-status"
          data-testid="pdf-page-status"
        >
          {currentPage} / {pageCount}
        </span>
        <span className="mail-pdf-preview-divider" aria-hidden="true" />
        <button
          type="button"
          className="mail-pdf-preview-tool-button"
          aria-label={t("mail.thread.zoomOut")}
          disabled={zoomIndex <= 0}
          onClick={() => setZoomIndex((index) => Math.max(0, index - 1))}
        >
          <IconMinus size={14} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="mail-pdf-preview-tool-button"
          aria-label={t("mail.thread.resetZoom")}
          onClick={() => setZoomIndex(DEFAULT_ZOOM_INDEX)}
        >
          {Math.round(zoom * 100)}%
        </button>
        <button
          type="button"
          className="mail-pdf-preview-tool-button"
          aria-label={t("mail.thread.zoomIn")}
          disabled={zoomIndex >= ZOOM_STEPS.length - 1}
          onClick={() =>
            setZoomIndex((index) => Math.min(ZOOM_STEPS.length - 1, index + 1))
          }
        >
          <IconPlus size={14} aria-hidden="true" />
        </button>
      </div>
      <div
        ref={pagesRef}
        className="mail-pdf-preview-pages"
        onScroll={handleScroll}
      >
        {Array.from({ length: pageCount }, (_, index) => (
          <PdfPageCanvas
            key={index + 1}
            pdf={pdf}
            pageNumber={index + 1}
            zoom={zoom}
            containerWidth={containerWidth}
          />
        ))}
      </div>
    </div>
  );
}
